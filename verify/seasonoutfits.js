/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the Dresser's verdicts in summer and autumn: the 800 outfits of tests/regression.js (the same seeded
   generator, read from that file so the two cannot drift apart) judged on the demo and any --profile given, with
   the summer skin estimated and with it "same as winter", the photo's range judged whole as the page does.
   Run once per tree and compare: node verify/seasonoutfits.js --root <a v1.44 tree> --json a.json, then
   node verify/seasonoutfits.js --json b.json --against a.json. A profile file is read, never written or copied.
   Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs');
const args = process.argv.slice(2), files = [];
let root = path.join(__dirname, '..'), jsonOut = null, against = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root') root = path.resolve(args[++i]);
  else if (args[i] === '--profile') files.push(args[++i]);
  else if (args[i] === '--json') jsonOut = args[++i];
  else if (args[i] === '--against') against = args[++i];
}
global.window = {};
require(path.join(root, 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion']);
const E = window.VENGINE, G = window.VGARM, VP = window.VPAT, D = window.VDATA;
// the generator of tests/regression.js (this tree's), without its profiles
const src = fs.readFileSync(path.join(__dirname, '..', 'tests', 'regression.js'), 'utf8');
const gen = src.slice(src.indexOf('let seed'), src.indexOf('const r4')).replace(/const A = \[[\s\S]*?\]\.map\([^\n]*\n/, '');
const outfit = new Function('E', 'G', 'VP', 'D', gen + '\nreturn outfit;')(E, G, VP, D);
const outfits = []; for (let i = 0; i < 800; i++) outfits.push(outfit());

const people = [{ name: 'demo', profile: D.demo }].concat(files.map((f, i) => ({ name: 'profile ' + (i + 1), profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
const CASES = [['summer', 'estimate'], ['autumn', 'estimate'], ['summer', 'same'], ['autumn', 'same']];
const res = {};
people.forEach(pp => CASES.forEach(([season, mode]) => {
  const p = E.seasonProfile(Object.assign({}, pp.profile, { summer: { mode: mode, samples: {}, manual: {}, named: {} } }), season);
  E.exactSkin.settle(p);
  const a = E.analyseProfile(p);
  res[pp.name + ' | ' + season + ', ' + mode] = outfits.map(o => { const ch = E.checkOutfit(o, a), v = E.verdict(ch); return [v.title, v.fails, v.warns, ch.map(c => c.id + ':' + Math.round(c.score * 1e4)).join(' ')]; });
}));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(res));
if (against) {
  const old = JSON.parse(fs.readFileSync(against, 'utf8'));
  Object.keys(res).forEach(k => {
    let v = 0, c = 0; const ex = [];
    res[k].forEach((y, i) => { const x = old[k][i]; if (x[0] !== y[0] || x[1] !== y[1] || x[2] !== y[2]) { v++; if (ex.length < 3) ex.push(i + ': ' + x.slice(0, 3).join('/') + ' → ' + y.slice(0, 3).join('/')); } if (x[3] !== y[3]) c++; });
    // which checks move, on how many outfits, and from what to what (scores ×10⁴ in the record)
    const moved = {};
    res[k].forEach((y, i) => {
      // a check id can appear more than once in an outfit (one per piece): keyed by id and its occurrence
      const keyed = str => { const seen = {}, o = {}; str.split(' ').forEach(t => { const j = t.lastIndexOf(':'), id = t.slice(0, j); seen[id] = (seen[id] || 0) + 1; o[id + '#' + seen[id]] = Number(t.slice(j + 1)); }); return o; };
      const xs = keyed(old[k][i][3]), ys = keyed(y[3]);
      Object.keys(ys).forEach(kk => { const id = kk.split('#')[0], b = ys[kk], a = xs[kk];
        if (a !== b) { const m = moved[id] = moved[id] || { n: 0, pairs: {} }; m.n++; const key = (a === undefined ? '—' : a / 1e4) + ' → ' + b / 1e4; m.pairs[key] = (m.pairs[key] || 0) + 1; } });
    });
    const mv = Object.keys(moved).map(id => id + ' on ' + moved[id].n + ' (' + Object.keys(moved[id].pairs).map(q => q + ' ×' + moved[id].pairs[q]).join(', ') + ')');
    console.log(k + ': verdict changed on ' + v + ' of 800 outfits, any check\'s score on ' + c + (ex.length ? ' (' + ex.join('; ') + ')' : '') + (mv.length ? '; checks moved: ' + mv.join('; ') : ''));
  });
} else console.log('seasonoutfits: ' + Object.keys(res).length + ' cases × 800 outfits judged');
