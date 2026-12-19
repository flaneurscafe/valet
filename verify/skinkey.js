/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet 1.44, the skin's key (engine.js skinKey): what keeping a null skinWhite changes. node verify/skinkey.js
   [--profile file.json] (read, never written or copied). Changes nothing in Valet.

   The page's background reads the face from the key alone (js/ui/main.js, profile: JSON.parse(key)). Until 1.44
   the key left out every null field, and skinWhite null (no correction) then read as a missing skinWhite (the
   first photo's paper, whiteFor). For every profile of the grid (verify/skins.js: 288), the demo and any
   --profile, in each season as the profile stands and in summer and autumn with an estimate and with "same as
   winter", this counts the keys that change and the faces read from the old key that differ from the page's.
   Then, on each photo of the grid and the demo given a summer photo of its own with no paper (the case the bug
   was found on), the same counts; and on the demo's own summer photo #d9b3a3 the marks of all 82 colours
   from the old key against the page's. */
'use strict';
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..');
const files = [];
for (let i = 2; i < process.argv.length; i++) if (process.argv[i] === '--profile') files.push(process.argv[++i]);
require(path.join(root, 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA;
const { skins } = require(path.join(root, 'verify', 'skins'));
const version = (fs.readFileSync(path.join(root, 'js', 'ui', 'main.js'), 'utf8').match(/VERSION\s*=\s*'([^']+)'/) || [])[1] || '?';

const all = skins().map(s => ({ name: s.name, kind: s.kind, profile: s.profile }))
  .concat([{ name: 'demo', kind: 'demo', profile: D.demo }])
  .concat(files.map((f, i) => ({ name: 'profile ' + (i + 1), kind: 'file', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
const strip = a => JSON.stringify(Object.assign({}, a, { skinRange: null, skinAim: null, skinKey: null }));
const oldKey = p => { const o = JSON.parse(E.exactSkin.key(p)); if (o.skinWhite === null) delete o.skinWhite; return JSON.stringify(o); };

function count(label, list) {
  let n = 0, keys = 0, faces = 0;
  list.forEach(p => {
    n++;
    if (oldKey(p) !== E.exactSkin.key(p)) keys++;
    if (strip(E.analyseProfile(JSON.parse(oldKey(p)))) !== strip(E.analyseProfile(p))) faces++;
  });
  console.log('  ' + label + ': ' + n + ' profiles, key changed ' + keys + ', face from the old key differs from the page\'s ' + faces);
}
console.log('skinkey: Valet ' + version + ', ' + all.length + ' profiles');
const groups = [['grid', x => x.kind === 'word' || x.kind === 'photo'], ['demo', x => x.kind === 'demo'], ['your profile', x => x.kind === 'file']];
groups.forEach(([g, f]) => {
  const rs = all.filter(f);
  if (!rs.length) return;
  console.log(g + ':');
  ['winter', 'spring', 'summer', 'autumn'].forEach(s => count(s + ', as it stands', rs.map(r => E.seasonProfile(r.profile, s))));
  [['summer', 'estimate'], ['autumn', 'estimate'], ['summer', 'same'], ['autumn', 'same']].forEach(([s, m]) =>
    count(s + ', ' + m, rs.map(r => E.seasonProfile(Object.assign({}, r.profile, { summer: { mode: m, samples: {}, manual: {}, named: {} } }), s))));
});
// a summer photo of its own with no paper: the winter photo's own reading used again, so only the paper differs
const photos = all.filter(x => x.kind === 'photo' || x.kind === 'demo');
const own = (st, skin) => Object.assign({}, st, { summer: { mode: 'own', samples: { skin: skin }, manual: {}, named: {} } });
console.log('a summer photo of its own with no paper (' + photos.length + ' photos: the grid\'s and the demo):');
['summer', 'autumn'].forEach(s => count(s, photos.map(r => E.seasonProfile(own(r.profile, r.profile.samples.skin), s))));
// the demo's case, marks over the whole range
{
  const p = E.seasonProfile(own(D.demo, '#d9b3a3'), 'summer'), q = JSON.parse(oldKey(p));
  const a = E.analyseProfile(p), b = E.analyseProfile(q);
  const tp = E.exactSkin.tiers(p), tq = E.exactSkin.tiers(q), asRead = Object.assign({}, a, { skinRange: null });
  let dep = [0, 0], suit = [0, 0], best = 0, tierAsRead = 0; const moved = [];
  D.colours.forEach(c => {
    const h = String(c.hex).toLowerCase(), t = E.scoreColour(h, asRead).tier, x = tp[h], y = tq[h];
    const tb = E.scoreColour(h, Object.assign({}, b, { skinRange: null })).tier;
    if (t !== tb) tierAsRead++;
    if (t <= 2 && x[0] > 2) dep[0]++;
    if (t <= 2 && y[0] > 2) dep[1]++;
    if (t >= 3 && x[1] <= 2) suit[0]++;
    if (t >= 3 && y[1] <= 2) suit[1]++;
    if (x[2] !== y[2]) best++;
    if ((t <= 2 && x[0] > 2) !== (t <= 2 && y[0] > 2) || (t >= 3 && x[1] <= 2) !== (t >= 3 && y[1] <= 2)) moved.push(c.name + ' (tier ' + t + ', worst ' + y[0] + ' → ' + x[0] + ', best ' + y[1] + ' → ' + x[1] + ')');
  });
  console.log('the demo with its own summer photo #d9b3a3, no paper: the page reads ' + a.hex.skin + ', the old key ' + b.hex.skin +
    '; of ' + D.colours.length + ' colours, "depends on your exact skin" ' + dep[1] + ' from the old key, ' + dep[0] + ' from the page\'s; clash that suits somewhere ' +
    suit[1] + ' → ' + suit[0] + '; best at the neck differs ' + best + '; tier as read from the old key\'s face differs ' + tierAsRead + ' (the page never shows that face)' +
    (moved.length ? '; marks that change: ' + moved.join(', ') : ''));
}
