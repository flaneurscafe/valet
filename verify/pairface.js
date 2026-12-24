/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet, What goes together: how often the colour it opens on near the face is left over from the season or the
   profile shown before. node verify/pairface.js [--old] [--profile file.json] (read, never written or copied; counts
   only). Changes nothing in Valet.

   Until 1.48 renderPairs (js/ui/palette.js) opened on the first colour of the core palette and kept it in the variable
   that also held a colour the person picked, so after a change it stayed if the new core palette had it. Since 1.48
   the page's rule is js/study.js, newPick, keepPick and faceFor, which this runs; --old runs 1.47's line instead, for
   the count before. For every profile of the grid (verify/skins.js: 288), the demo and any --profile, and each of the
   12 switches between two seasons with nothing picked and the study empty, it counts how often the colour shown is
   another than a fresh load opens on. Then the same for one profile replaced by another (the demo opened, a file
   loaded), in winter: every ordered pair of the grid's profiles and the demo.
   It uses the page's own core palette (js/study.js, coreSets) with the skin's range as the page first shows it,
   before the background check has judged the whole of a photo's range. */
'use strict';
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..'), files = [];
for (let i = 2; i < process.argv.length; i++) if (process.argv[i] === '--profile') files.push(process.argv[++i]);
require(path.join(root, 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'study']);
const OLD = process.argv.includes('--old');
const E = window.VENGINE, D = window.VDATA, ST = window.VSTUDY;
const { skins } = require('./skins');
const faces = a => ST.coreSets(a).face.map(c => c.hex);
const fresh = a => OLD ? faces(a)[0] : ST.faceFor(ST.newPick(), null, a);
/* what b opens on after a was shown with nothing picked; replaced: the whole profile is another (main.js, applyState) */
function after(a, b, fa, fb, replaced) {
  if (OLD) return fb.includes(fa[0]) ? fa[0] : fb[0];
  let pick = ST.newPick(); ST.faceFor(pick, null, a);
  if (replaced) pick = ST.newPick();
  ST.keepPick(pick, b); return ST.faceFor(pick, null, b);
}
const SEASONS = ['winter', 'spring', 'summer', 'autumn'];
const groups = [['grid, words', skins().filter(s => s.kind === 'word').map(s => s.profile)], ['grid, photos', skins().filter(s => s.kind === 'photo').map(s => s.profile)], ['demo', [D.demo]]]
  .concat(files.map((f, i) => ['your profile' + (files.length > 1 ? ' ' + (i + 1) : ''), [JSON.parse(fs.readFileSync(f, 'utf8'))]]));
console.log('pairface: season switches, nothing picked, the study empty' + (OLD ? ' (1.47\'s line)' : ''));
groups.forEach(([label, list]) => {
  let left = 0, n = 0, people = 0;
  list.forEach(p => {
    const at = {}, face = {}; let any = false;
    SEASONS.forEach(s => { at[s] = E.analyseProfile(E.seasonProfile(p, s)); face[s] = faces(at[s]); });
    SEASONS.forEach(a => SEASONS.forEach(b => {
      if (a === b) return;
      n++;
      if (after(at[a], at[b], face[a], face[b], false) !== fresh(at[b])) { left++; any = true; }
    }));
    if (any) people++;
  });
  console.log(label + ': left over in ' + left + ' of ' + n + ' switches (' + people + ' of ' + list.length + ' profiles)');
});
{
  const all = skins().map(s => s.profile).concat([D.demo]).map(p => { const a = E.analyseProfile(E.seasonProfile(p, 'winter')); return { a: a, f: faces(a), open: fresh(a) }; });
  let left = 0, n = 0;
  all.forEach((x, i) => all.forEach((y, j) => { if (i !== j) { n++; if (after(x.a, y.a, x.f, y.f, true) !== y.open) left++; } }));
  console.log('one profile replaced by another, winter: left over in ' + left + ' of ' + n + ' ordered pairs');
}
