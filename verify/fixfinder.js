/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the fix buttons' colour (js/dress.js, fixesFor): "Try <colour> <garment>" takes the first of the
   suggestions (js/suggest.js, suggest) that fits the garment where it is (fitFor, "ok"). Until 1.53 only the top six
   were asked, cut before that filter, so a colour that fits but ranks lower was never offered; 1.54 asks them all. For the outfits and seasons of
   tests/fixes.json (60 × 3), on the tree given (--root, default this one), with the demo's photo range judged whole
   as tools/fixes.py waits for it, this counts every piece the fix finder looks at for a colour:
   - offered: one of the six fits;
   - none offered although a library colour fits that piece ("ok"): the finding;
   - none fits at all.
   --json out.json writes every fix of every check in the record's shape (labels only), for verify/fixesdiff.js:
   run it on two trees to see what a change to the fix finder does to the record.
   --all lists every piece missed (otherwise the first six a season).
   node verify/fixfinder.js [--root dir] [--json out.json] [--all]. Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs');
const args = process.argv.slice(2);
let root = path.join(__dirname, '..'), jsonOut = null, listAll = false;
for (let i = 0; i < args.length; i++) { if (args[i] === '--root') root = path.resolve(args[++i]); else if (args[i] === '--json') jsonOut = args[++i]; else if (args[i] === '--all') listAll = true; }
if (!global.window) global.window = {};
require(path.join(root, 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'body', 'proportion', 'dress']);
const E = window.VENGINE, O = window.VOUTFIT, D = window.VDATA, X = window.VDRESS;
const rec = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'fixes.json'), 'utf8'));
const clone = x => JSON.parse(JSON.stringify(x));
const nameOf = h => { const c = D.colours.find(x => x.hex.toLowerCase() === String(h).toLowerCase()); return c ? c.name : String(h).toUpperCase(); };
const t0 = Date.now(), out = { state: rec.state, outfits: rec.outfits, cases: [] }, tally = {};
['winter', 'summer', 'autumn'].forEach(season => {
  const state = Object.assign(clone(rec.state), { season: season });
  E.exactSkin.settle(E.seasonProfile(state));
  const a = E.analyseProfile(E.seasonProfile(state));
  const t = tally[season] = { looked: 0, offered: 0, missed: 0, noneFits: 0, checks: new Set(), outfits: new Set(), ex: [] };
  rec.outfits.forEach((src, i) => {
    const o = O.normOutfit(clone(src)), eo = O.engineOutfit(o, state, nameOf), checks = E.checkOutfit(eo, a), rows = [];
    checks.forEach((c, ci) => {
      const fixes = X.fixesFor(c, { o, a, nameOf, profile: state });
      if (fixes.length) rows.push({ ci, fixes: fixes.map(f => ({ label: f.label })) });
      // the pieces the colour branch looked at, returning where fixesFor returns before it (a passing check, a fix the
      // check carries, the hat's band and brim, accessories, the whole-outfit and pattern groups, a neck fix that is
      // not a colour), then its slots in order, up to two fixes, skipping locked, missing or unworn pieces
      if (c.score >= 0.85 && !(c.id === 'pecho' && c.score < 1)) return;
      if (c.fixes || ((c.id === 'band' || c.id === 'brim') && !(o.locks || {}).hat)) return;
      if (fixes.some(f => !/^Try /.test(f.label)) && !fixes.some(f => /^Try /.test(f.label))) return;
      if (c.group === 'accessory' || c.group === 'sheen' || c.group === 'formality' || c.group === 'season' || c.group === 'pattern' || c.id === 'shoe') return;
      let n = fixes.filter(f => !/^Try /.test(f.label)).length;
      (c.slots || []).forEach(k => {
        if (n >= 2 || !o[k] || (o.locks || {})[k] || !(o[k].on !== false)) return;
        const fit = E.fitFor(eo, a, k), got = fixes.find(f => f.slot === k && /^Try /.test(f.label));   // the button itself (until 1.54, a copy of its rule)
        t.looked++;
        if (got) { t.offered++; n++; return; }
        const any = D.colours.find(x => x.hex.toLowerCase() !== String(o[k].hex).toLowerCase() && fit.judge(x.hex, x.name).state === 'ok');
        if (!any) { t.noneFits++; return; }
        t.missed++; t.checks.add(i + '|' + ci); t.outfits.add(i);
        if (listAll || t.ex.length < 6) t.ex.push('outfit ' + i + ', check ' + ci + ' (' + c.id + '), ' + k + ': none of ' + E.suggest(eo, a, k, 6).map(q => q.name).join(', ') + ' fits; ' + any.name + ' would');
      });
    });
    out.cases.push({ i, season, rows });
  });
});
console.log('fixfinder: ' + (fs.readFileSync(path.join(root, 'js', 'ui', 'main.js'), 'utf8').match(/VERSION = '([^']+)'/) || [, '?'])[1] + ', ' + rec.outfits.length + ' outfits × 3 seasons; ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
let all = { checks: 0, outfits: new Set() };
Object.keys(tally).forEach(s => {
  const t = tally[s];
  console.log(s + ': pieces looked at for a colour ' + t.looked + '; offered ' + t.offered + '; none offered although a colour fits ' + t.missed + ' (' + t.checks.size + ' checks, ' + t.outfits.size + ' outfits); none fits at all ' + t.noneFits);
  t.ex.forEach(e => console.log('  ' + e));
  all.checks += t.checks.size; t.outfits.forEach(i => all.outfits.add(i));
});
console.log('in all: ' + all.checks + ' checks in ' + all.outfits.size + ' different outfits');
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out));
