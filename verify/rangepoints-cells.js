/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — 1.40's own points of the skin's range, judged by the definition of the range since 1.41 (AUDIT-1.40.md,
   C11). Until 1.41 a hex colour was in the range when its own value lay in it; since 1.41 when its cell (the sRGB
   values that round to it) reaches into it (js/engine.js, exactSkin; verify/skinall.js). verify/rangepoints.js
   counted 1.40's points outside the range under the first definition. This counts them under the second, and
   checks the "depends on your exact skin" marks that rounding inward took away on 1.40 against 1.41's whole range.

     1. In a tree of an older Valet (--old, a worktree at v1.40), every point Valet scores is recorded as the hex
        colour it is entered as (verify/rangepoints-preload.js, RANGE_ENGINE), for every profile of the grid
        (verify/skins.js), the demo and any --profile, with the marks as Valet gives them and with its points
        rounded inward (RANGE_MODE=inward).
     2. Here (Valet as it is now): each profile's range as hex colours (exactSkin.cells), and how many of the old
        points lie outside it; then each mark rounding inward took away, against the whole range (a photo's
        settled as the page settles it).

   Run: git worktree add --detach /tmp/valet-v1.40 v1.40
        node verify/rangepoints-cells.js --old /tmp/valet-v1.40 [--profile file.json ...]
        git worktree remove --force /tmp/valet-v1.40
   20 to 30 minutes. Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const args = process.argv.slice(2);
const NAMES = ['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study'];
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const files = []; for (let i = 0; i < args.length; i++) if (args[i] === '--profile') files.push(args[++i]);
const profilesOf = (D, files) => require('./skins').skins().concat([{ name: 'demo', kind: 'demo', profile: D.demo }])
  .concat(files.map(f => ({ name: 'profile ' + path.basename(f), kind: 'file', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));

if (args[0] === '--dump') {
  // in the old tree, under the preload
  global.window = {};
  require(path.join(opt('--old'), 'tests', 'load'))(NAMES);
  const E = window.VENGINE, D = window.VDATA, out = [];
  profilesOf(D, files).forEach(pr => {
    const m = globalThis.__rangeHexes = new Map(), a = E.analyseProfile(pr.profile);
    const marks = D.colours.map(c => E.dependsOnSkin(E.scoreColour(c.hex, a)) ? 1 : 0);
    globalThis.__rangeHexes = null;
    out.push({ name: pr.name, kind: pr.kind, marks, hexes: [...m.entries()] });
  });
  fs.writeSync(1, JSON.stringify({ version: window.VRULES && window.VRULES.VERSION || null, profiles: out }));
  process.exit(0);
}

const old = opt('--old');
if (!old || !fs.existsSync(path.join(old, 'js', 'engine.js'))) { console.log('rangepoints-cells: give --old, a tree of the older Valet (see the header)'); process.exit(2); }
const t0 = Date.now();
const run = mode => JSON.parse(cp.execFileSync(process.execPath, ['-r', path.join(__dirname, 'rangepoints-preload.js'), __filename, '--dump', '--old', path.resolve(old)].concat(files.flatMap(f => ['--profile', f])),
  { env: Object.assign({}, process.env, { RANGE_MODE: mode, RANGE_ENGINE: path.join(path.resolve(old), 'js', 'engine.js') }), maxBuffer: 1 << 30 }).toString());
const R = { none: run('none'), inward: run('inward') };

global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(NAMES);
const E = window.VENGINE, D = window.VDATA;
const prs = profilesOf(D, files);
// counted as verify/rangepoints.js counts them: the grid, the demo and any profile file, by how the skin was read
const T = () => ({ pts: 0, out: 0, hex: 0, hexOut: 0 });
const tally = { word: T(), photo: T() }, named = { word: T(), photo: T() };
const sizes = {}, outside = [];
prs.forEach((pr, i) => {
  const cells = new Set(E.exactSkin.cells(pr.profile).map(h => h.toLowerCase()));
  sizes[pr.name] = cells.size;
  const k = pr.kind === 'word' || pr.kind === 'photo' ? pr.kind : E.analyseProfile(pr.profile).skinFrom === 'photo' ? 'photo' : 'word';
  const into = pr.kind === 'word' || pr.kind === 'photo' ? tally : named;
  R.none.profiles[i].hexes.forEach(([h, n]) => {
    const inside = cells.has(h.toLowerCase());
    if (!inside) outside.push(pr.name + ': ' + h);
    into[k].pts += n; into[k].hex++;
    if (!inside) { into[k].out += n; into[k].hexOut++; }
  });
});
console.log('1.40\'s points (' + R.none.profiles.length + ' profiles), judged by the range since 1.41 (a hex colour whose cell reaches into it):');
['word', 'photo'].forEach(k => console.log('  ' + k + ': ' + (tally[k].pts + named[k].pts) + ' points scored (the grid ' + tally[k].pts + ', the demo and profile files ' + named[k].pts + '), ' +
  (tally[k].out + named[k].out) + ' outside; on the grid ' + tally[k].hex + ' distinct hex colours, ' + tally[k].hexOut + ' outside'));
if (outside.length) console.log('  outside, e.g. ' + outside.slice(0, 6).join('; '));
console.log('  the range: demo ' + sizes.demo + ' hex colours' + files.map(f => ', ' + 'profile ' + path.basename(f) + ' ' + sizes['profile ' + path.basename(f)]).join(''));

// the marks rounding inward took away on 1.40, against 1.41's whole range
const grid = k => k === 'word' || k === 'photo';
const lost = [];
R.none.profiles.forEach((p, i) => p.marks.forEach((m, j) => { if (m && !R.inward.profiles[i].marks[j]) lost.push([i, j]); }));
const gained = []; R.none.profiles.forEach((p, i) => p.marks.forEach((m, j) => { if (!m && R.inward.profiles[i].marks[j]) gained.push([i, j]); }));
const analyses = {};
const now = ([i, j]) => {
  if (!analyses[i]) { E.exactSkin.settle(prs[i].profile); analyses[i] = E.analyseProfile(prs[i].profile); }
  return E.dependsOnSkin(E.scoreColour(D.colours[j].hex, analyses[i])) ? 1 : 0;
};
const lostGrid = lost.filter(x => grid(prs[x[0]].kind)), kept = lostGrid.filter(x => now(x));
const marks140 = R.none.profiles.reduce((s, p, i) => s + (grid(prs[i].kind) ? p.marks.reduce((a, b) => a + b, 0) : 0), 0);
console.log('\nRounding inward on 1.40 took away ' + lostGrid.length + ' of ' + marks140 + ' "depends on your exact skin" marks on the grid (word ' + lostGrid.filter(x => prs[x[0]].kind === 'word').length +
  ', photo ' + lostGrid.filter(x => prs[x[0]].kind === 'photo').length + ') and added ' + gained.filter(x => grid(prs[x[0]].kind)).length + '.');
console.log('  of those, 1.41 (the whole range) keeps ' + kept.length + ' and drops ' + (lostGrid.length - kept.length) +
  (lostGrid.length - kept.length ? '; dropped: ' + lostGrid.filter(x => !now(x)).slice(0, 8).map(x => prs[x[0]].name + ' · ' + D.colours[x[1]].name).join('; ') : ''));
const lostNamed = lost.filter(x => !grid(prs[x[0]].kind));
if (lostNamed.length) console.log('  on the demo or a profile file: ' + lostNamed.map(x => prs[x[0]].name + ' · ' + D.colours[x[1]].name + ' (1.41: ' + (now(x) ? 'kept' : 'dropped') + ')').join('; '));
console.log('(' + Math.round((Date.now() - t0) / 1000) + ' s)');
