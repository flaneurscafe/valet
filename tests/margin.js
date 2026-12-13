/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the light-dark step under a margin on the face's contrast, by property-based testing
   (fast-check): node tests/margin.js. Exits 1 on failure.

   A margin is how far the contrast reading may be off (as PARAMS.contrastDoubt is for the colours at the
   face). A verdict is confident at margin m when the step's verdict (its branch: framed, soft, stark, flat,
   or one of the muted face's two) is the same at both ends of the margin as at the contrast read, which is
   how Valet checks it. Two properties, on random shirts, jackets, skins, contrasts and margins:
     1. widening the margin never makes a verdict more confident;
     2. checking the two ends is enough: a verdict confident at m holds at every contrast within m.
   verify/prove.py proves both with Z3 on a copy of the rule; this checks Valet's own code.

   fast-check is not part of Valet, which needs no packages: install it once with
   (cd verify && npm install). Without it this file says so and is skipped. */
'use strict';
const path = require('path');
let fc;
for (const from of ['fast-check', path.join(__dirname, '..', 'verify', 'node_modules', 'fast-check')]) {
  try { fc = require(from); break; } catch (e) { /* try the next place */ }
}
if (!fc) { console.log('margin: SKIPPED, fast-check is not installed (cd verify && npm install)'); process.exit(0); }

const S = require(path.join(__dirname, '..', 'verify', 'steprule'));
const seed = process.env.FC_SEED ? Number(process.env.FC_SEED) : 20261213, numRuns = Number(process.env.FC_RUNS || 600);
let fails = 0, count = 0;

// numbers in hundredths: fc.double crowds its draws at the ends of the range and near zero, and missed
// cases a spread of values finds at once
const num = (lo, hi) => fc.integer({ min: lo * 100, max: hi * 100 }).map(i => i / 100);
const lab = (L, a, b) => fc.tuple(num(L[0], L[1]), num(a[0], a[1]), num(b[0], b[1]));
const cloth = lab([0, 100], [-30, 30], [-30, 30]).map(x => S.VC.labToHex(x));
const skin = lab([30, 90], [0, 25], [0, 30]);
const contrast = num(0, 80);
const margins = fc.tuple(num(0, 40), num(0, 40)).map(m => m[0] <= m[1] ? m : [m[1], m[0]]);

const V = (sh, jh, sk, c) => S.verdict(sh, jh, S.faceAt(c, sk));
const endsAgree = (sh, jh, sk, c, m) => { const v = V(sh, jh, sk, c); return V(sh, jh, sk, Math.max(0, c - m)) === v && V(sh, jh, sk, Math.min(100, c + m)) === v; };

function prop(name, p) {
  count++;
  try { fc.assert(p, { seed, numRuns }); if (process.env.VERBOSE) console.log('✓', name); }
  catch (e) { fails++; console.log('✗', name, '\n', e.message.split('\n').slice(0, 6).join('\n ')); }
}

prop('widening the margin on the contrast never makes the light-dark step\'s verdict more confident',
  fc.property(cloth, cloth, skin, contrast, margins, (sh, jh, sk, c, [m1, m2]) =>
    !endsAgree(sh, jh, sk, c, m2) || endsAgree(sh, jh, sk, c, m1)));

prop('a verdict confident at a margin holds at every contrast inside it (checking the two ends is enough)',
  fc.property(cloth, cloth, skin, contrast, margins, num(0, 1), (sh, jh, sk, c, [, m], u) => {
    if (!endsAgree(sh, jh, sk, c, m)) return true;
    const a = Math.max(0, c - m), b = Math.min(100, c + m);
    return V(sh, jh, sk, a + (b - a) * u) === V(sh, jh, sk, c);
  }));

// the generators reach every branch, so the properties are not passing on framed outfits alone
{
  const seen = new Set();
  fc.sample(fc.tuple(cloth, cloth, skin, contrast), { seed, numRuns: 4000 }).forEach(([sh, jh, sk, c]) => seen.add(V(sh, jh, sk, c)));
  count++;
  if (seen.size !== S.BRANCHES.length) { fails++; console.log('✗ the generators reach every branch of the step; missing:', S.BRANCHES.filter((b, i) => !seen.has(i)).join(', ')); }
}

console.log('margin: ' + (count - fails) + '/' + count + ' pass' + (fails ? '' : ' (fast-check, seed ' + seed + ', ' + numRuns + ' runs each)'));
process.exit(fails ? 1 : 0);
