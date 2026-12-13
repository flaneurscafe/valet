/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — is tier 4 given only when the chroma rule fails? tierOf (js/engine.js) says tier 4 is "too vivid
   for your colouring: the chroma rule says so". Until 1.39 it gave tier 4 to any colour that failed at the
   face with a chroma score under 0.99, whatever rule failed; since 1.39 only when the chroma rule's own score
   is under tier2Floor. This counts, over the 288 skins of verify/skins.js (and the demo, and any profile file
   given), how often a colour is tier 4 while the chroma rule does not fail (verify/tiers.js says when it
   does), the tier and rule it would have instead, and the colours most affected. Run on v1.38 it finds 406.

   Run: node verify/tier4.js [--profile file.json ...] [--json out.json]
   A profile file is one saved from the You tab (Save profile). Exits 1 if any tier 4 is given without the
   chroma rule failing, or if the rebuilt tier ever differs from Valet's. Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs');
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA;
const T = require('./tiers'), { skins } = require('./skins');

const args = process.argv.slice(2), files = [];
let jsonOut = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--profile') files.push(args[++i]);
  else if (args[i] === '--json') jsonOut = args[++i];
  else { console.error('usage: node verify/tier4.js [--profile file.json ...] [--json out.json]'); process.exit(2); }
}

const grid = skins();
const named = [{ name: 'demo', kind: 'demo', profile: D.demo }].concat(files.map(f => ({ name: path.basename(f), kind: 'file', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));

function judge(pr) {
  // the tier at the face does not read the skin's range: leaving it out makes this 15 to 20 times faster
  const a = Object.assign({}, E.analyseProfile(pr.profile), { skinRange: null });
  return D.colours.map(col => {
    const s = E.scoreColour(col.hex, a), q = T.parts(s, a), rebuilt = { any: T.tierFrom(q, 'any'), floor: T.tierFrom(q, 'floor') };
    return { skin: pr.name, kind: pr.kind, colour: col.name, hex: col.hex, tier: s.tier, rebuilt, fixed: T.tierFrom(q, 'chroma'),
      chroma: +q.sc.chroma.toFixed(3), how: T.chromaHow(q), rule: s.tier >= 3 ? T.failingRule(q) : null,
      scores: Object.fromEntries(Object.entries(q.sc).map(([k, v]) => [k, +v.toFixed(3)])), score: +q.score.toFixed(3) };
  });
}

const rows = grid.flatMap(judge), mine = named.map(pr => ({ pr, rows: judge(pr) }));
const all = rows.concat(...mine.map(m => m.rows));
// which tierOf this is: 'any' until 1.38, 'floor' since 1.39 (verify/tiers.js); the one that gives Valet's tier everywhere
const rule = ['floor', 'any'].find(k => all.every(r => r.rebuilt[k] === r.tier)) || 'floor';
const mismatch = all.filter(r => r.rebuilt[rule] !== r.tier);
const count = (xs, key) => { const m = new Map(); xs.forEach(x => m.set(key(x), (m.get(key(x)) || 0) + 1)); return [...m].sort((x, y) => y[1] - x[1]); };

console.log('skins: ' + grid.length + ' (verify/skins.js); colours: ' + D.colours.length + '; pairs: ' + rows.length);
console.log('the tier rebuilt from scoreColour\'s rules equals Valet\'s: ' + (all.length - mismatch.length) + ' of ' + all.length + ' (tierOf as ' + { any: 'until 1.38: tier 4 for any failing colour with chroma under 0.99', floor: 'since 1.39: tier 4 when chroma is under tier2Floor' }[rule] + ')');
const t4 = rows.filter(r => r.tier === 4), wrong = t4.filter(r => !r.how), up = rows.filter(r => r.tier === 3 && r.fixed === 4);
console.log('\ntier 4: ' + t4.length + ' pairs; the chroma rule fails in ' + (t4.length - wrong.length) +
  ' (' + count(t4.filter(r => r.how), r => r.how).map(([k, n]) => n + ' ' + k).join(', ') + '), and does not in ' + wrong.length + ' (' + (100 * wrong.length / t4.length).toFixed(0) + '%)');
console.log('tier 3 where the chroma rule fails (tier 4 under "tier 4 only when the chroma rule fails"): ' + up.length);
console.log('\ntier 4 without the chroma rule failing, by the rule that does fail (all would be tier 3):');
count(wrong, r => r.rule).forEach(([k, n]) => console.log('  ' + String(n).padStart(5) + '  ' + k));
console.log('\n... by skin kind: ' + count(wrong, r => r.kind).map(([k, n]) => n + ' ' + k).join(', '));
console.log('\nthe colours most affected (skins of 288 where the colour is tier 4 without the chroma rule failing):');
count(wrong, r => r.colour + ' ' + r.hex).slice(0, 15).forEach(([k, n]) => console.log('  ' + String(n).padStart(4) + '  ' + k));

mine.forEach(({ pr, rows: rs }) => {
  const w = rs.filter(r => r.tier === 4 && !r.how), u = rs.filter(r => r.tier === 3 && r.fixed === 4);
  console.log('\n' + pr.name + ': tier 4 ' + rs.filter(r => r.tier === 4).length + ', of them without the chroma rule failing ' + w.length + (u.length ? '; tier 3 that would be 4: ' + u.length : ''));
  rs.filter(r => r.tier === 4 && r.how).forEach(r => console.log('  ' + r.colour.padEnd(16) + r.hex + '  tier 4, chroma ' + r.chroma.toFixed(3) + ' (' + r.how + ')'));
  w.concat(u).forEach(r => console.log('  ' + r.colour.padEnd(16) + r.hex + '  tier ' + r.tier + ' → ' + r.fixed + '  chroma ' + r.chroma.toFixed(3) + '  failing: ' + r.rule +
    '  (' + Object.entries(r.scores).map(([k, v]) => k + ' ' + v).join(', ') + '; score ' + r.score + ')'));
});

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(all.filter(r => (r.tier === 4 && !r.how) || r.fixed !== r.tier), null, 1));
process.exit(mismatch.length || wrong.length || mine.some(m => m.rows.some(r => r.tier === 4 && !r.how)) ? 1 : 0);
