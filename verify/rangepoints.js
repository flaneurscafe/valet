/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — how many of Valet's own points of the skin's range lie outside it once rounded to a hex colour, how many
   "depends on your exact skin" marks exist only because of them, and what rounding inward would change
   (verify/rangepoints-preload.js). Over the 288 skins of verify/skins.js, the demo and any profile file given, and the
   82 colours; every point Valet scores (skinRangeOf's, the contrast's turns, the points aimed at each colour).

   Run: node verify/rangepoints.js [--profile file.json ...]     Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const args = process.argv.slice(2);
if (args[0] === '--dump') {
  if (!global.window) global.window = {};
  require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study']);
  const E = window.VENGINE, D = window.VDATA;
  const named = [{ name: 'demo', kind: 'demo', profile: D.demo }].concat(args.slice(1).map(f => ({ name: 'profile ' + path.basename(f), kind: 'file', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
  const rows = [];
  require('./skins').skins().concat(named).forEach(pr => {
    const a = E.analyseProfile(pr.profile);
    D.colours.forEach(c => { const s = E.scoreColour(c.hex, a); rows.push([pr.name, pr.kind, c.name, s.tier, s.tierSkin, s.tierSkinBest, E.dependsOnSkin(s) ? 1 : 0, s.checkSkin ? 1 : 0]); });
  });
  fs.writeSync(1, JSON.stringify({ rows, points: globalThis.__rangePoints || { photo: 0, photoOut: 0, word: 0, wordOut: 0, moved: 0, gaveUp: 0 }, exact: !!E.exactSkin }));
  process.exit(0);
}
const files = []; for (let i = 0; i < args.length; i++) if (args[i] === '--profile') files.push(args[++i]);
const run = mode => JSON.parse(cp.execFileSync(process.execPath, ['-r', path.join(__dirname, 'rangepoints-preload.js'), __filename, '--dump'].concat(files),
  { env: Object.assign({}, process.env, { RANGE_MODE: mode }), maxBuffer: 1 << 28 }).toString());
const t0 = Date.now(), R = { none: run('none'), drop: run('drop'), inward: run('inward') };
const p = R.none.points;
// since 1.41 a skin word is judged over every hex colour of its range (engine.js, exactSkin) and has no points to
// count, and a photo's points stand in only until its range has been judged whole (this script does not judge it)
const exact = R.none.exact;
console.log('Valet\'s points scored: photo ' + p.photo + ', of them outside once rounded ' + p.photoOut + ' (' + (100 * p.photoOut / p.photo).toFixed(1) + '%)' +
  (exact ? ' by a hex colour\'s own value; by its cell, the range\'s definition since 1.41, none (AUDIT-1.40.md, C11). Since 1.41 these points stand in only until a photo\'s range is judged whole' : '') + '; word ' +
  (p.word ? p.word + ', outside ' + p.wordOut + ' (' + (100 * p.wordOut / p.word).toFixed(1) + '%)' : exact ? 'none: since 1.41 a skin word is judged over every hex colour of its range and has no fixed points' : '0') +
  '  [' + ((Date.now() - t0) / 1000).toFixed(0) + 's for three runs]');
console.log('rounding inward: ' + R.inward.points.moved + ' points backed off inside, ' + R.inward.points.gaveUp + ' read as the skin itself (still outside half-way)');
const col = { tier: 3, tierSkin: 4, tierSkinBest: 5, depends: 6, checkSkin: 7 };
function compare(mode) {
  const b = R[mode].rows, out = { depends: [], checkSkin: [], tierSkin: [], tierSkinBest: [] };
  R.none.rows.forEach((r, i) => Object.keys(out).forEach(k => { if (r[col[k]] !== b[i][col[k]]) out[k].push([r[0], r[1], r[2], r[col.tier], r[col[k]], b[i][col[k]]]); }));
  return out;
}
const grid = r => r[1] === 'word' || r[1] === 'photo';
['drop', 'inward'].forEach(mode => {
  const d = compare(mode), dep = R.none.rows.filter(r => grid(r) && r[col.depends]).length;
  console.log('\n' + (mode === 'drop' ? 'leaving out the points outside the range' : 'rounding inward') + ', against Valet as it is (grid pairs only, then the named profiles):');
  console.log('  "depends on your exact skin" marks on the grid: ' + dep + '; lost: ' + d.depends.filter(x => grid(x) && x[4] === 1).length + ', gained: ' + d.depends.filter(x => grid(x) && x[4] === 0).length +
    ' (word ' + d.depends.filter(x => x[1] === 'word').length + ', photo ' + d.depends.filter(x => x[1] === 'photo').length + ')');
  console.log('  any exact-skin mark (checkSkin, a move within the face included): changed ' + d.checkSkin.filter(grid).length + '; worst tier changed ' + d.tierSkin.filter(grid).length + '; best tier changed ' + d.tierSkinBest.filter(grid).length);
  ['demo', 'file'].forEach(k => { const n = Object.keys(d).map(f => d[f].filter(x => x[1] === k)); console.log('  ' + k + ': ' + Object.keys(d).map((f, j) => f + ' ' + n[j].length).join(', ') + (n.flat().length ? ' — ' + n.flat().slice(0, 6).map(x => x[2] + ' ' + x[4] + '→' + x[5]).join('; ') : '')); });
  console.log('  examples: ' + d.depends.filter(grid).slice(0, 6).map(x => x[0] + ' · ' + x[2] + ' (tier ' + x[3] + ')').join('; '));
});
