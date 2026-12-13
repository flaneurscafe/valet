/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — "tier 4 only when the chroma rule fails", by property-based testing (fast-check): node tests/tier4.js.

   Tier 4 says "too vivid for your colouring" (TIER_TEXT, js/engine.js). The property: on random skins (a word,
   or a photo's colour) and colours (the library's and random ones), a colour in tier 4 has a chroma rule that
   fails, as verify/tiers.js defines it (under tier2Floor, or its shortfall alone keeps the score under
   tier2Score). Until 1.39 Valet did not keep it: tierOf gave tier 4 to any failing colour whose chroma score
   was under 0.99, and a warm colour too close to a warm skin (merge) was called too vivid; this test then
   expected the property to fail (EXPECT 'fails'). Since 1.39 tier 4 is given only when the chroma rule's own
   score is under tier2Floor, and the property holds. verify/tier4.js counts the cases. A second property
   checks that verify/tiers.js rebuilds Valet's own tier (its 'floor' rule).

   fast-check is not part of Valet: install it once with (cd verify && npm install). Without it this file
   says so and is skipped. */
'use strict';
const path = require('path');
let fc;
for (const from of ['fast-check', path.join(__dirname, '..', 'verify', 'node_modules', 'fast-check')]) {
  try { fc = require(from); break; } catch (e) { /* try the next place */ }
}
if (!fc) { console.log('tier4: SKIPPED, fast-check is not installed (cd verify && npm install)'); process.exit(0); }

// 'holds' since 1.39, when tier 4 became the chroma rule's own failing (until then 'fails')
const EXPECT = 'holds';

if (!global.window) global.window = {};
require(path.join(__dirname, 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, P = E.PARAMS;
const T = require(path.join(__dirname, '..', 'verify', 'tiers'));
const seed = process.env.FC_SEED ? Number(process.env.FC_SEED) : 20261213, numRuns = Number(process.env.FC_RUNS || 600);

const num = (lo, hi) => fc.integer({ min: lo * 100, max: hi * 100 }).map(i => i / 100);
const hexOfLch = (L, C, h) => VC.labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
const hair = fc.constantFrom(D.demo.samples.hair, '#231a15', '#b08a5a');
const depths = D.features.skin.depths, tones = D.features.skin.tones;
const wordSkin = fc.tuple(fc.integer({ min: 0, max: depths.length - 1 }), fc.integer({ min: 0, max: tones.length - 1 }), hair).map(([i, j, h]) => {
  const dep = depths[i], tone = tones[j];
  return { samples: { white: null, skin: hexOfLch(dep.L, dep.C, P.neutralHue + tone.dh), hair: h, eyes: D.demo.samples.eyes }, manual: { skin: true }, named: { skin: { id: dep.id, tone: tone.id } }, useWhite: false, hairStyle: 'short' };
});
const photoSkin = fc.tuple(num(20, 92), num(4, 30), num(P.neutralHue - 12, P.neutralHue + 12), hair).map(([L, C, h, hr]) =>
  ({ samples: { white: null, skin: hexOfLch(L, C, h), hair: hr, eyes: D.demo.samples.eyes }, manual: {}, named: {}, useWhite: false, hairStyle: 'short' }));
const skin = fc.oneof(wordSkin, photoSkin);
const colour = fc.oneof(fc.constantFrom(...D.colours.map(c => c.hex)), fc.tuple(num(5, 95), num(0, 70), num(0, 360)).map(([L, C, h]) => hexOfLch(L, C, h)));

const judge = (profile, hex) => { const a = Object.assign({}, E.analyseProfile(profile), { skinRange: null }), s = E.scoreColour(hex, a); return { s, q: T.parts(s, a) }; };
const show = ([profile, hex]) => { const { s, q } = judge(profile, hex); return 'skin ' + profile.samples.skin + (profile.named.skin ? ' (' + profile.named.skin.id + '/' + profile.named.skin.tone + ')' : ' (photo)') + ', colour ' + hex + ': tier ' + s.tier + ', chroma ' + q.sc.chroma.toFixed(3) + ', failing: ' + (s.tier >= 3 ? T.failingRule(q) : '-'); };

let fails = 0, count = 0;
const pair = fc.tuple(skin, colour);

// expected to hold: the rebuilt tier is Valet's
count++;
try { fc.assert(fc.property(pair, ([p, h]) => { const { s, q } = judge(p, h); return T.tierFrom(q, 'floor') === s.tier; }), { seed, numRuns }); }
catch (e) { fails++; console.log('✗ verify/tiers.js rebuilds Valet\'s tier\n ', e.message.split('\n').slice(0, 4).join('\n  ')); }

// the invariant, expected to fail for now
count++;
const r = fc.check(fc.property(pair, ([p, h]) => { const { s, q } = judge(p, h); return s.tier !== 4 || T.chromaFails(q); }), { seed, numRuns });
const holds = !r.failed;
if ((EXPECT === 'fails') === holds) {
  fails++;
  console.log(holds ? '✗ tier 4 only when the chroma rule fails: now holds; set EXPECT to \'holds\' in tests/tier4.js'
    : '✗ tier 4 only when the chroma rule fails\n  counterexample: ' + show(r.counterexample[0]));
} else if (!holds) console.log('tier4: tier 4 only when the chroma rule fails: fails, as expected until the fix (' + show(r.counterexample[0]) + ')');

console.log('tier4: ' + (count - fails) + '/' + count + ' as expected (fast-check, seed ' + seed + ', ' + numRuns + ' runs each)');
process.exit(fails ? 1 : 0);
