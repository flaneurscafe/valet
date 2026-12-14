/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the neutral answers kept per colour (after 1.41, engine.js neutralCache): node tests/neutralcache.js.
   Exits 1 on failure.

   Since the speed-up after 1.41, whether a colour is a neutral (wardrobeNeutral) or free (freeColour) is kept by hex, with the
   thresholds it was read under and the library it was read from. A speed-up only: nothing may change. On random
   colours (fast-check) this checks that the kept answers equal the answers worked out afresh
     1. for wardrobeNeutral and freeColour, on any colour, a library colour nudged a little, and a library code
        in capitals, under random neutralSnapDE and freeC (the kept answers must follow each change);
     2. when the library changes (a colour added, then taken away again) the kept answers follow it;
     3. for scoreColour, whole, on random colourings (a skin typed in, judged at every hex colour of its range)
        and the demo (a photo), under the thresholds as set;
     4. the promise the kept answers rest on, that the library is never edited in place, is enforced in every
        run (tests/load.js): an edit in place, even one undone, and a library replaced and not put back fail.
   fast-check is not part of Valet: install it once with (cd verify && npm install). Without it the test is
   skipped. */
'use strict';
const path = require('path');
let fc;
for (const from of ['fast-check', path.join(__dirname, '..', 'verify', 'node_modules', 'fast-check')]) {
  try { fc = require(from); break; } catch (e) { /* try the next place */ }
}
if (!fc) { console.log('neutralcache: SKIPPED, fast-check is not installed (cd verify && npm install)'); process.exit(0); }
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, PARAMS = E.PARAMS, NC = E.neutralCache;
const seed = process.env.FC_SEED ? Number(process.env.FC_SEED) : 20261214, numRuns = Number(process.env.FC_RUNS || 200);
const SNAP = PARAMS.neutralSnapDE, FREE = PARAMS.freeC;
const hex6 = n => '#' + n.toString(16).padStart(6, '0');
const lch = (L, C, h) => VC.labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
const fresh = f => { NC.enabled = false; try { return f(); } finally { NC.enabled = true; } };
const fails = [];
const check = (name, prop, runs) => { try { fc.assert(prop, { seed, numRuns: runs || numRuns }); } catch (e) { fails.push(name + ': ' + String(e.message).split('\n').slice(0, 6).join('\n    ')); } };

// a colour: any of the 16.7 million, or a library colour nudged up to 8 steps per channel, or a library code in capitals
const lib = D.colours;
const anyHex = fc.integer({ min: 0, max: 0xffffff }).map(hex6);
const nudged = fc.tuple(fc.integer({ min: 0, max: lib.length - 1 }), fc.integer({ min: -8, max: 8 }), fc.integer({ min: -8, max: 8 }), fc.integer({ min: -8, max: 8 }))
  .map(([i, r, g, b]) => { const x = VC.hexToRgb(lib[i].hex); return VC.rgbToHex([x[0] + r, x[1] + g, x[2] + b].map(v => Math.max(0, Math.min(255, v)))); });
const capital = fc.integer({ min: 0, max: lib.length - 1 }).map(i => lib[i].hex.toUpperCase());
const colour = fc.oneof(anyHex, nudged, capital);
const both = hex => [E.freeColour(hex), E.wardrobeNeutral(hex)];

// 1. the answers: the same colours asked under several thresholds in turn, so an answer kept from other
//    thresholds would show, one threshold changed alone included
// each from a few values, so that a step often changes one threshold alone
const threshold = fc.tuple(fc.constantFrom(SNAP, 2, 4.5, 12), fc.constantFrom(FREE, 0.02, 0.045, 0.1));
check('wardrobeNeutral and freeColour under random thresholds', fc.property(fc.array(colour, { minLength: 1, maxLength: 4 }), fc.array(threshold, { minLength: 2, maxLength: 6 }), (hs, ts) => {
  try {
    return ts.every(([snap, free]) => {
      PARAMS.neutralSnapDE = snap; PARAMS.freeC = free;
      return hs.every(h => JSON.stringify(both(h)) === JSON.stringify(fresh(() => both(h))));
    });
  } finally { PARAMS.neutralSnapDE = SNAP; PARAMS.freeC = FREE; }
}));

// 2. the library changes: a colour added (a neutral or not), then taken away. The library is never edited in
//    place (tests/load.js freezes it): a changed library is a new array on VDATA, which is how the engine sees it
check('the kept answers follow the library', fc.property(colour, fc.boolean(), fc.integer({ min: -3, max: 3 }), (h, neutral, dr) => {
  const x = VC.hexToRgb(h), near = VC.rgbToHex([Math.max(0, Math.min(255, x[0] + dr)), x[1], x[2]]);
  const before = both(h);
  D.colours = lib.concat([{ name: 'Test colour', hex: near, family: neutral ? 'Neutral' : 'Test' }]);
  let ok;
  try { ok = JSON.stringify(both(h)) === JSON.stringify(fresh(() => both(h))); } finally { D.colours = lib; }
  return ok && JSON.stringify(both(h)) === JSON.stringify(before) && JSON.stringify(before) === JSON.stringify(fresh(() => both(h)));
}));

// 3. scoreColour whole: a fresh analysis each way, so nothing kept on the analysis is shared
const typed = fc.record({ sL: fc.double({ min: 25, max: 92, noNaN: true }), sh: fc.double({ min: 50, max: 64, noNaN: true }), hL: fc.double({ min: 6, max: 86, noNaN: true }),
  ey: fc.constantFrom(...D.features.eyes.map(e => e.id)), ut: fc.constantFrom(null, 'cool', 'warm', 'neutral'), cl: fc.constantFrom(null, 'soft', 'clear', 'neither'), red: fc.constantFrom('none', 'mild', 'marked') })
  .map(o => ({ samples: { white: null, skin: lch(o.sL, Math.max(8, 28 - Math.abs(o.sL - 62) * 0.4), o.sh), hair: lch(o.hL, Math.min(25, o.hL * 0.4), 55), eyes: D.features.eyes.find(e => e.id === o.ey).hex },
    manual: { skin: true, hair: true, eyes: true }, named: {}, useWhite: true, hairStyle: 'short', grey: 0, season: 'winter', redness: o.red, underEye: 'none',
    undertone: o.ut, clarity: o.cl, paleTest: null, eyeName: o.ey, measurements: {} }));
const profile = fc.oneof({ weight: 3, arbitrary: typed }, { weight: 1, arbitrary: fc.constant(D.demo) });
let scored = 0;
check('scoreColour with kept and fresh answers', fc.property(profile, fc.array(colour, { minLength: 1, maxLength: 4 }), (p, hs) => hs.every(h => {
  scored++;
  NC.clear();
  const kept = JSON.stringify(E.scoreColour(h, E.analyseProfile(p)));
  const now = fresh(() => JSON.stringify(E.scoreColour(h, E.analyseProfile(p))));
  return kept === now;
})), Number(process.env.FC_RUNS_SCORE || 40));

// 4. the library is never edited in place (tests/load.js): an edit throws at once, a library replaced and not
//    put back fails the run at exit, and one put back passes. Each in a Node of its own, as a test file runs.
const { spawnSync } = require('child_process');
const LOAD = JSON.stringify(path.join(__dirname, 'load'));
const guardCases = [
  ['a colour edited in place', "D.colours[0].family = 'Test';", false],
  ['a colour edited and put back', "const f = D.colours[3].family; D.colours[3].family = 'Test'; D.colours[3].family = f;", false],
  ['a colour swapped in the array and put back', "const c = D.colours[0]; D.colours[0] = Object.assign({}, c, { family: 'Test' }); D.colours[0] = c;", false],
  ['a colour added in place', "D.colours.push({ name: 'Test', hex: '#123456', family: 'Neutral' });", false],
  ['the library replaced and not put back', "D.colours = D.colours.concat([{ name: 'Test', hex: '#123456', family: 'Neutral' }]);", false],
  ['the library replaced and not put back, the run ending with exit 0', "D.colours = D.colours.concat([]); process.exit(0);", false],
  ['the library replaced, then put back', "const l = D.colours; D.colours = l.concat([{ name: 'Test', hex: '#123456', family: 'Neutral' }]); D.colours = l;", true],
  ['the library read only', "D.colours.forEach(c => c.hex.toLowerCase());", true]];
guardCases.forEach(([what, code, passes]) => {
  const r = spawnSync(process.execPath, ['-e', "'use strict'; global.window = {}; require(" + LOAD + ")(['colour', 'data']); const D = window.VDATA; " + code], { encoding: 'utf8' });
  if ((r.status === 0) !== passes) fails.push('the library guard (tests/load.js): ' + what + ' should ' + (passes ? 'pass' : 'fail') + ', but exits ' + r.status + ' ' + (r.stdout + r.stderr).trim().split('\n')[0]);
});

if (fails.length) { fails.forEach(f => console.log('✗ ' + f)); console.log('neutralcache: ' + fails.length + ' propert' + (fails.length > 1 ? 'ies' : 'y') + ' broken'); process.exit(1); }
console.log('neutralcache: the kept neutral answers equal the fresh ones (fast-check, seed ' + seed + '; ' + numRuns + ' runs of colours under random thresholds, ' + numRuns + ' of a changed library, ' + scored + ' whole scores; the library guard catches ' + guardCases.filter(g => !g[2]).length + ' kinds of edit and passes ' + guardCases.filter(g => g[2]).length + ' uses)');
