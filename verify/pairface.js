/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet, What goes together: how often the colour it opens on near the face is left over from the season
   shown before. node verify/pairface.js [--profile file.json] (read, never written or copied; counts only).
   Changes nothing in Valet.

   renderPairs (js/ui/palette.js) opens on the first colour of the core palette and keeps it in the variable that
   also holds a colour the person picked. After a season switch it is kept if the new core palette has it. For
   every profile of the grid (verify/skins.js: 288), the demo and any --profile, and each of the 12 switches
   between two seasons with nothing picked and the study empty, this counts:
     same      the colour kept is the one a fresh load opens on, or the old one is gone, so it opens as a fresh load does
     left over the colour kept is another than a fresh load opens on
   Then the same for one profile replaced by another (the demo opened, a file loaded, a new photo), in winter:
   every ordered pair of the grid's profiles and the demo.
   It uses the page's own core palette (js/study.js, coreSets) with the skin's range as the page first shows it,
   before the background check has judged the whole of a photo's range. */
'use strict';
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..'), files = [];
for (let i = 2; i < process.argv.length; i++) if (process.argv[i] === '--profile') files.push(process.argv[++i]);
require(path.join(root, 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'study']);
const E = window.VENGINE, D = window.VDATA, ST = window.VSTUDY;
const { skins } = require('./skins');
const SEASONS = ['winter', 'spring', 'summer', 'autumn'];
const groups = [['grid, words', skins().filter(s => s.kind === 'word').map(s => s.profile)], ['grid, photos', skins().filter(s => s.kind === 'photo').map(s => s.profile)], ['demo', [D.demo]]]
  .concat(files.map((f, i) => ['your profile' + (files.length > 1 ? ' ' + (i + 1) : ''), [JSON.parse(fs.readFileSync(f, 'utf8'))]]));
console.log('pairface: season switches, nothing picked, the study empty');
groups.forEach(([label, list]) => {
  let left = 0, n = 0, people = 0;
  list.forEach(p => {
    const face = {}; let any = false;
    SEASONS.forEach(s => { face[s] = ST.coreSets(E.analyseProfile(E.seasonProfile(p, s))).face.map(c => c.hex); });
    SEASONS.forEach(a => SEASONS.forEach(b => {
      if (a === b) return;
      n++; const kept = face[a][0];
      if (kept !== face[b][0] && face[b].includes(kept)) { left++; any = true; if (label === 'demo') console.log('  demo, ' + a + ' to ' + b + ': stays on ' + kept + ', a fresh load opens on ' + face[b][0]); }
    }));
    if (any) people++;
  });
  console.log(label + ': left over in ' + left + ' of ' + n + ' switches (' + people + ' of ' + list.length + ' profiles)');
});
{
  const first = skins().map(s => s.profile).concat([D.demo]).map(p => ST.coreSets(E.analyseProfile(E.seasonProfile(p, 'winter'))).face.map(c => c.hex));
  let left = 0, n = 0;
  first.forEach((a, i) => first.forEach((b, j) => { if (i !== j) { n++; if (a[0] !== b[0] && b.includes(a[0])) left++; } }));
  console.log('one profile replaced by another, winter: left over in ' + left + ' of ' + n + ' ordered pairs');
}
