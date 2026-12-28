/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — regression: fixed random outfits through the engine, compared with a stored record: every check (id, score,
   badge, section, and a fingerprint of its text), the verdict, the penalty, the suggestions and Choose the best colours.
   Two sets of 800, each on three colourings:
     random  tests/regression.json: the first 800 draws of the generator. 686 of them are not possible as set (a tie bar
             without a tie, say), and nothing but that can be their verdict, so they show moved checks, seldom a moved verdict;
     worn    tests/worn.json (since 1.56): 800 draws that can be worn. The record keeps the number of each draw, so the
             outfits stay the same ones whatever the rules become; --pick chooses them again, and nothing else does.
   Any difference fails, listing the first ones. After a change made on purpose, record the new behaviour with:
   node tests/regression.js --update   (the changed record then shows in the same commit as the change).
   Checked besides: the summer colouring is judged by its summer skin, as on the page (until 1.56 it had winter's), and
   nine faults planted in the records are each found. */
'use strict';
const list = require('./list');
const fs = require('fs'), path = require('path');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion']);
const E = window.VENGINE, G = window.VGARM, VP = window.VPAT, D = window.VDATA;
let seed = 20261120; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; const pick = a => a[Math.floor(rnd() * a.length)];
const hexes = D.colours.map(c => c.hex);
const A = [D.demo, Object.assign({}, D.demo, { season: 'summer', redness: 'marked', underEye: 'deep' }),
  { samples: { skin: '#5b3a29', hair: '#1c1614', eyes: '#2a1c14' }, manual: { skin: true, hair: true, eyes: true }, named: {}, hairStyle: 'none' }].map(q => { const p = E.seasonProfile(q); E.exactSkin.settle(p); return E.analyseProfile(p); });   // a photo's range judged whole (1.41), as on the page
function outfit() {
  const o = {};
  G.POSITIONS.forEach(pos => {
    if (pos.optional && rnd() < 0.5) { o[pos.key] = null; return; }
    const kd = pick(pos.kinds), cloth = kd.cloths && kd.cloths.length ? pick(kd.cloths) : undefined;
    let pat = { type: 'solid' }; const t = pick(kd.pats.filter(t => t === 'solid' || !cloth || G.patOK(cloth, t)));
    if (t !== 'solid') { const ty = VP.byId[t]; pat = { type: t, scale: +(ty.min + (ty.max - ty.min) * rnd()).toFixed(2), hex2: pick(hexes) }; }
    o[pos.key] = { hex: pick(hexes), name: 'X', kind: kd.id, cloth, pat, rise: pick(['high', 'mid', 'low']), length: pick(['short', 'regular', 'long']),
      hex2: kd.twoTone ? '#f2efe6' : undefined, buttons: kd.buttons ? pick(G.BUTTONS.map(b => b[0])) : undefined, metal: kd.metal ? 'gold' : undefined };
  });
  o.occasion = pick(G.OCCASIONS.map(x => x.id)); o.propOn = rnd() < 0.5;
  o.body = { legRatio: Math.floor(rnd() * 100), faceClass: pick(['broad', 'long', 'middle']), stomach: pick(['flat', 'full']) }; o.shape = {}; o.hairStyle = pick(['short', 'none']); o.m = {};
  o.acc = {}; G.ACCESSORIES.forEach(d => { o.acc[d.key] = { on: rnd() < 0.4, metal: d.metals && d.metals.length ? pick(d.metals) : undefined, frame: pick(['gold', 'silver', 'acetate']), hex: '#5b3a24',
    size: d.size ? Math.round(d.size.min + (d.size.max - d.size.min) * rnd() * 1.4) : undefined, strap: 'leather', display: pick(['analogue', 'digital']) }; });
  return o;
}
const r4 = x => Math.round(x * 1e4) / 1e4;
// a short fingerprint of a text (FNV-1a), so the record stays small; any change of wording still shows
const fp = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const SETS = [{ name: 'random', file: 'regression.json' }, { name: 'worn', file: 'worn.json' }], IMPOSSIBLE = 'Not possible as set';
function judge(o, i) {
  const a = A[i % A.length], ch = E.checkOutfit(o, a), v = E.verdict(ch);
  const rec = { checks: ch.map(c => [c.id, r4(c.score), c.level || '', E.sectionOf(c), fp(c.text)]), verdict: [v.title, v.fails, v.warns], penalty: r4(E.penalty(ch)) };
  if (i < 40) {
    const slot = ['shirt', 'trousers', 'jacket', 'shoes'].find(k => o[k]);
    rec.suggest = E.suggest(o, a, slot, 5).map(s => [s.name, fp(s.why)]);
    const c = E.complete(o, a, {}); rec.complete = Object.keys(c).filter(k => c[k] && c[k].hex).map(k => k + ':' + c[k].hex).join(' ');
  }
  return rec;
}
const has = f => fs.existsSync(path.join(__dirname, f)), read = f => has(f) ? JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')) : null;
const UPDATE = process.argv.includes('--update'), PICK = process.argv.includes('--pick'), stored = { random: read('regression.json'), worn: read('worn.json') };
if (!UPDATE && !PICK) SETS.forEach(t => { if (!stored[t.name]) { console.log('regression: no record in tests/' + t.file + '; run node tests/regression.js --update' + (t.name === 'worn' ? ' --pick' : '')); process.exit(1); } });
const now = { random: [], worn: [] };
for (let i = 0; i < 800; i++) now.random.push(judge(outfit(), i));
// the draws after those: the ones the record names, or with --pick the first 800 that can be worn
const wanted = PICK || !stored.worn ? null : stored.worn.map(x => x.draw);
for (let n = 800; wanted ? now.worn.length < wanted.length : now.worn.length < 800; n++) {
  const o = outfit(); if (wanted ? n !== wanted[now.worn.length] : E.verdict(E.checkOutfit(o, A[now.worn.length % A.length])).title === IMPOSSIBLE) continue;
  now.worn.push(Object.assign({ draw: n }, judge(o, now.worn.length)));
  if (n > 1e6) { console.log('regression: the draws of tests/worn.json are not in order'); process.exit(1); }
}
if (UPDATE || PICK) {
  SETS.forEach(t => { const r = now[t.name]; fs.writeFileSync(path.join(__dirname, t.file), JSON.stringify(r)); console.log('regression: tests/' + t.file + ' written (' + r.length + ' outfits, ' + r.reduce((s, x) => s + x.checks.length, 0) + ' checks)'); });
  process.exit(0);
}
// Every outfit is compared (an earlier version stopped at the first eight differences, which hid how many
// outfits a change touched): the first differences are listed in full, then a summary of all of them.
function compare(name, old, record) {
  const diffs = [], verdicts = {}, byCheck = {}; let differ = 0;
  if (old.length !== record.length) diffs.push(name + ': the record holds ' + old.length + ' outfits, not ' + record.length);
  for (let i = 0; i < record.length; i++) {
    const x = old[i], y = record[i], at = name + ' outfit ' + i;
    if (!x) { diffs.push(at + ': not in the record'); differ++; continue; }
    const lines = [];
    ['draw', 'verdict', 'penalty', 'suggest', 'complete'].forEach(k => { if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) lines.push(at + ', ' + k + ': ' + list.cut(JSON.stringify(x[k]), 90) + ' → ' + list.cut(JSON.stringify(y[k]), 90)); });
    const a = x.checks.map(c => JSON.stringify(c)), b = y.checks.map(c => JSON.stringify(c));
    const gone = a.filter(c => b.indexOf(c) < 0), added = b.filter(c => a.indexOf(c) < 0);
    list.first(gone, 2).forEach(c => lines.push(at + ', check gone or changed: ' + list.cut(c, 140)));
    list.first(added, 2).forEach(c => lines.push(at + ', check new or changed: ' + list.cut(c, 140)));
    if (!lines.length) continue;
    differ++; diffs.push.apply(diffs, lines);
    if (x.verdict[0] !== y.verdict[0]) { const k = x.verdict[0] + ' → ' + y.verdict[0]; verdicts[k] = (verdicts[k] || 0) + 1; }
    gone.forEach(c => { const j = JSON.parse(c), k = j[0] + ' ' + j[1] + ' gone'; byCheck[k] = (byCheck[k] || 0) + 1; });
    added.forEach(c => { const j = JSON.parse(c), k = j[0] + ' ' + j[1] + ' new'; byCheck[k] = (byCheck[k] || 0) + 1; });
  }
  return { diffs, verdicts, byCheck, differ, of: record.length };
}
let failed = 0;
SETS.forEach(t => {
  const { diffs, verdicts, byCheck, differ, of } = compare(t.name, stored[t.name], now[t.name]); if (!diffs.length) return; failed++;
  const top = Object.keys(byCheck).sort((p, q) => byCheck[q] - byCheck[p]);
  list.show('regression, ' + t.name + ': behaviour differs from the record in ' + differ + ' of ' + of + ' outfits', diffs, 8);
  console.log('  Verdicts changed: ' + (Object.keys(verdicts).length ? Object.keys(verdicts).map(k => verdicts[k] + ' × ' + k).join('; ') : 'none') +
    '\n  Checks (id score, how many): ' + list.first(top.map(k => k + ' ' + byCheck[k]), 16).join('; ') +
    '\n  Read every line: each should be a change you meant. If so, run node tests/regression.js --update');
});
const say = t => { failed++; console.log('regression: ' + t); };
// what the sets are for: worn outfits can be worn, on every colouring; the summer colouring has a summer skin
const cannot = now.worn.filter(x => x.verdict[0] === IMPOSSIBLE).length; if (cannot) say(cannot + ' of the worn outfits are not possible as set: they no longer show a moved verdict');
const skinOf = a => a.lab.skin.join(), winter = E.analyseProfile(E.seasonProfile(D.demo, 'winter')), summer = E.analyseProfile(E.seasonProfile(D.demo, 'summer'));
if (skinOf(winter) === skinOf(summer)) say('the demo has the same skin in summer as in winter, so the summer colouring proves nothing');
const summerOk = a => skinOf(a) === skinOf(summer); if (!summerOk(A[1])) say('the summer colouring is not judged by its summer skin');
if (summerOk(E.analyseProfile(Object.assign({}, D.demo, { season: 'summer' })))) say('mutation check: the summer colouring as it was until 1.56, with the winter skin, is not caught');
// faults planted in a copy of each record, one at a time
const plant = [x => { x[7].verdict[0] = 'Good outfit!'; }, x => { x[400].checks[3][1] += 0.05; }, x => { x[799].checks.pop(); }, x => { x[3].complete += ' '; }];
let caught = 0; SETS.forEach(t => plant.concat(t.name === 'worn' ? [x => { x[9].draw++; }] : []).forEach((f, i) => {
  const copy = JSON.parse(JSON.stringify(now[t.name])); f(copy); if (compare(t.name, copy, now[t.name]).differ === 1) caught++; else say('mutation check: fault ' + (i + 1) + ' in ' + t.name + ' is not caught'); }));
if (failed) process.exit(1);
const titles = {}; now.worn.forEach(x => { titles[x.verdict[0]] = (titles[x.verdict[0]] || 0) + 1; });
console.log('regression: 800 random outfits and ' + now.worn.length + ' that can be worn behave exactly as recorded (worn: ' + Object.keys(titles).sort().map(k => titles[k] + ' ' + k).join(', ') + '); ' + caught + ' of 9 planted faults caught');
