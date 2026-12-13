/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — "vivid below the belt" (1.40, js/checks/feet.js) by property-based testing (fast-check):
   node tests/vivid.js. Exits 1 on failure.

   On random colourings (a skin word, or a photo's colour, with a hair) and random outfits (the trousers in a
   library colour or a random one; a tie, scarf or pocket square sometimes in the trousers' colour):
     1. the note depends on the trousers' colour alone: it is there exactly when their OKLCH chroma is at least
        PARAMS.trouserLoudC, and the same outfit gets the same note on every colouring;
     2. crimson and royal blue trousers are treated alike, in any outfit, on any colouring;
     3. it is never a failure: a note (0.7), or advice (0.9) when the colour is repeated at the neck;
     4. a repeat at the neck only softens it: adding one never makes the note stronger;
     5. the fix search never earns that softening: Keep the trousers and Choose the best colours pick the same
        outfit whether the outfit they start from could earn it or not (o.searching set from the start). Valet
        takes a repeat you chose as intended; it never adds one for you.
   fast-check is not part of Valet: install it once with (cd verify && npm install). Without it this file
   says so and is skipped. */
'use strict';
const path = require('path');
let fc;
for (const from of ['fast-check', path.join(__dirname, '..', 'verify', 'node_modules', 'fast-check')]) {
  try { fc = require(from); break; } catch (e) { /* try the next place */ }
}
if (!fc) { console.log('vivid: SKIPPED, fast-check is not installed (cd verify && npm install)'); process.exit(0); }

if (!global.window) global.window = {};
require(path.join(__dirname, 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, PARAMS = E.PARAMS;
const seed = process.env.FC_SEED ? Number(process.env.FC_SEED) : 20261213, numRuns = Number(process.env.FC_RUNS || 300);

const col = n => D.colours.find(c => c.name === n).hex;
const okc = h => VC.rgbToOklch(VC.hexToRgb(h));
const num = (lo, hi) => fc.integer({ min: lo * 100, max: hi * 100 }).map(i => i / 100);
const hexOfLch = (L, C, h) => VC.labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
const P = (hex, kind, cloth, extra) => Object.assign({ hex, name: hex, kind, cloth, pat: { type: 'solid' } }, extra || {});

const hair = fc.constantFrom(D.demo.samples.hair, '#231a15', '#b08a5a');
const depths = D.features.skin.depths, tones = D.features.skin.tones;
const wordSkin = fc.tuple(fc.integer({ min: 0, max: depths.length - 1 }), fc.integer({ min: 0, max: tones.length - 1 }), hair).map(([i, j, h]) => {
  const dep = depths[i], tone = tones[j];
  return { samples: { white: null, skin: hexOfLch(dep.L, dep.C, P0() + tone.dh), hair: h, eyes: D.demo.samples.eyes }, manual: { skin: true }, named: { skin: { id: dep.id, tone: tone.id } }, useWhite: false, hairStyle: 'short' };
});
function P0() { return PARAMS.neutralHue; }
const photoSkin = fc.tuple(num(20, 92), num(4, 30), num(PARAMS.neutralHue - 12, PARAMS.neutralHue + 12), hair).map(([L, C, h, hr]) =>
  ({ samples: { white: null, skin: hexOfLch(L, C, h), hair: hr, eyes: D.demo.samples.eyes }, manual: {}, named: {}, useWhite: false, hairStyle: 'short' }));
const skin = fc.oneof(wordSkin, photoSkin);
const analysed = new Map();
const analyse = pr => { const k = JSON.stringify(pr); if (!analysed.has(k)) analysed.set(k, Object.assign({}, E.analyseProfile(pr), { skinRange: null })); return analysed.get(k); };

const library = fc.constantFrom(...D.colours.map(c => c.hex));
const trousers = fc.oneof(library, fc.tuple(num(10, 90), num(0, 75), num(0, 360)).map(([L, C, h]) => hexOfLch(L, C, h)));
const top = fc.record({ shirt: library, jacket: fc.option(library, { nil: null }), occasion: fc.constantFrom('casual', 'smart', 'business') });
// where the trousers' colour is repeated at the neck, if anywhere
const repeat = fc.constantFrom(null, 'tie', 'scarf', 'square');

function outfit(t, tp, rep) {
  const o = { shirt: P(tp.shirt, 'shirt', 'oxford'), trousers: P(t, 'trousers', 'cottontwill'), socks: P(col('Navy'), 'socks'), shoes: P(col('Chocolate'), 'loafer', 'calf'),
    occasion: tp.occasion, propOn: false, body: {}, shape: {}, m: {}, acc: {} };
  if (tp.jacket) o.jacket = P(tp.jacket, 'jacket', 'hopsack');
  if (rep === 'tie') o.tie = P(t, 'tie', 'grenadine');
  if (rep === 'scarf') o.scarf = P(t, 'scarf', 'cashmere');
  if (rep === 'square') { o.jacket = o.jacket || P(col('Navy'), 'jacket', 'hopsack'); o.square = P(t, 'square', 'silk'); }
  return o;
}
const boldOf = (o, a) => { const c = E.checkOutfit(o, a).find(x => x.id === 'bold'); return c ? c.score : null; };

let fails = 0, count = 0;
function prop(name, p, runs) {
  count++;
  try { fc.assert(p, { seed, numRuns: runs || numRuns }); if (process.env.VERBOSE) console.log('✓', name); }
  catch (e) { fails++; console.log('✗', name, '\n', e.message.split('\n').slice(0, 6).join('\n ')); }
}

prop('the note is there exactly when the trousers\' chroma reaches the line, the same on every colouring',
  fc.property(trousers, top, skin, skin, (t, tp, s1, s2) => {
    const o = outfit(t, tp, null), b1 = boldOf(o, analyse(s1)), b2 = boldOf(o, analyse(s2));
    return b1 === b2 && (b1 != null) === (okc(E.look(o.trousers).mean)[1] >= PARAMS.trouserLoudC);
  }));

prop('crimson and royal blue trousers are treated alike',
  fc.property(top, skin, repeat, (tp, s, rep) => {
    const a = analyse(s), cr = boldOf(outfit(col('Crimson'), tp, rep), a), rb = boldOf(outfit(col('Royal blue'), tp, rep), a);
    return cr != null && cr === rb;
  }));

prop('never a failure: a note, or advice when repeated at the neck',
  fc.property(trousers, top, skin, repeat, (t, tp, s, rep) => { const b = boldOf(outfit(t, tp, rep), analyse(s)); return b == null || b === 0.7 || b === 0.9; }));

prop('a repeat at the neck only softens the note, and a vivid colour repeated there is advice',
  fc.property(trousers, top, skin, fc.constantFrom('tie', 'scarf', 'square'), (t, tp, s, rep) => {
    const a = analyse(s), plain = boldOf(outfit(t, tp, null), a), echoed = boldOf(outfit(t, tp, rep), a);
    return plain == null ? echoed == null : echoed === 0.9;
  }));

// 5. the search picks the same with the echo credit possible and ruled out. A vivid library colour for the trousers,
// a jacket (so a pocket square can be added), and sometimes a tie in the trousers' colour already; each search is a
// few hundred outfits, so fewer runs
const vivid = D.colours.filter(c => okc(c.hex)[1] >= PARAMS.trouserLoudC).map(c => c.hex);
const strip = o => JSON.stringify(o, (k, v) => k === 'searching' ? undefined : v);
prop('the fix search picks the same with and without the echo credit',
  fc.property(fc.constantFrom(...vivid), top, skin, fc.boolean(), (t, tp, s, tieToo) => {
    const a = analyse(s), o = outfit(t, Object.assign({}, tp, { jacket: tp.jacket || col('Navy') }), tieToo ? 'tie' : null), off = Object.assign({}, o, { searching: true });
    return strip(E.rescue(o, a, 'trousers').outfit) === strip(E.rescue(off, a, 'trousers').outfit)
      && strip(E.complete(o, a, { trousers: true })) === strip(E.complete(off, a, { trousers: true }));
  }), Number(process.env.FC_RUNS_SEARCH || 12));

// the generators reach both sides of the line, and the repeat
{
  count++;
  const sides = new Set();
  fc.sample(trousers, { seed, numRuns: 2000 }).forEach(t => sides.add(okc(t)[1] >= PARAMS.trouserLoudC));
  if (sides.size !== 2) { fails++; console.log('✗ the trousers generator reaches both sides of the line'); }
}

console.log('vivid: ' + (count - fails) + '/' + count + ' pass' + (fails ? '' : ' (fast-check, seed ' + seed + ', ' + numRuns + ' runs each)'));
process.exit(fails ? 1 : 0);
