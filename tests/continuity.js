/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — no cliffs. A reading is an estimate: a few points of contrast or a degree of skin hue lie within
   what two photos of the same face give. So no score may jump where a reading crosses a boundary that is
   only a name (cool or neutral, low or medium or high contrast): the rules must move smoothly across it.
   This sweeps the two readings every rule leans on, in small steps, across every boundary, and fails if
   a score or a bound jumps. Until 1.23 there were three such jumps (the temperature rule at the edge of
   neutral, and the outfit's and the collar step's contrast bounds at the edges of the medium band).
   What it checks:
   - the temperature score of every library colour, against the undertone lean from -1 to 1;
   - every colour's score at the face, against the face's contrast from 10 to 70;
   - the outfit-contrast bounds (engine.js, outfitRange), which the outfit check, the collar step and
     the colour chart share, against the same contrast;
   - and that the floor is never above the ceiling. */
'use strict';
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, P = E.PARAMS;
let count = 0, fails = 0;
const chk = function (name, ok, why) { count++; if (!ok) { fails++; console.log('✗', name, why ? '\n   ' + why : ''); } };

const base = E.analyseProfile(D.demo);
const levelOf = function (l) { return l < -0.35 ? 'cool' : l > 0.35 ? 'warm' : 'neutral'; };
const at = function (over) { return Object.assign({}, base, over); };

// 1. temperature against the lean: a confirmed reading, so temperature counts in full
{
  let worst = { d: 0 };
  const step = 0.002;
  let prev = null;
  for (let l = -1; l <= 1 + 1e-9; l += step) {
    const a = at({ lean: l, leanRead: l, tempLevel: levelOf(l), tempRead: levelOf(l), confidence: 'confirmed', tempWeight: 1, undertone: levelOf(l) });
    const now = D.colours.map(function (c) { return E.scoreColour(c.hex, a).rules.find(function (r) { return r.id === 'temp'; }).score; });
    if (prev) now.forEach(function (v, i) { const d = Math.abs(v - prev[i]); if (d > worst.d) worst = { d: d, name: D.colours[i].name, l: l }; });
    prev = now;
  }
  chk('temperature: no colour\'s score jumps as the lean moves (steps of ' + step + ')', worst.d < 0.01,
    worst.name + ' jumps ' + worst.d.toFixed(3) + ' at a lean of ' + (worst.l || 0).toFixed(3));
}

// 2. every colour's score at the face against the face's contrast; 3. the outfit's bounds
{
  let worstC = { d: 0 }, worstR = { d: 0 }, order = true;
  const step = 0.05;
  let prev = null, prevR = null;
  for (let c = 10; c <= 70 + 1e-9; c += step) {
    const band = [Math.max(P.bandLoMin, c * P.bandLoFactor), c * P.bandHiFactor + P.bandHiAdd];
    const a = at({ contrast: c, band: band, contrastLevel: c < P.contrastMedium ? 'low' : c < P.contrastHigh ? 'medium' : 'high' });
    const now = D.colours.map(function (col) { return E.scoreColour(col.hex, a).score; });
    const r = E.outfitRange(a, band[1]);
    if (r[0] > r[1]) order = false;
    if (prev) now.forEach(function (v, i) { const d = Math.abs(v - prev[i]); if (d > worstC.d) worstC = { d: d, name: D.colours[i].name, c: c }; });
    if (prevR) [0, 1].forEach(function (i) { const d = Math.abs(r[i] - prevR[i]); if (d > worstR.d) worstR = { d: d, which: i ? 'ceiling' : 'floor', c: c }; });
    prev = now; prevR = r;
  }
  chk('contrast: no colour\'s score at the face jumps as the face\'s contrast moves (steps of ' + step + ')', worstC.d < 0.01,
    worstC.name + ' jumps ' + worstC.d.toFixed(3) + ' at a contrast of ' + (worstC.c || 0).toFixed(2));
  // the floor rises at most contrastHigh over half the medium band, so 0.05 of contrast moves it about 0.23
  chk('contrast: the outfit\'s floor and ceiling move smoothly (no jump at 25, 35 or 45)', worstR.d < 0.5,
    'the ' + worstR.which + ' jumps ' + (worstR.d || 0).toFixed(2) + ' at a contrast of ' + (worstR.c || 0).toFixed(2));
  chk('contrast: the floor is never above the ceiling', order);
}

// the Dresser's collar step and the colour chart use the outfit's ceiling, not a level's name
{
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'checks', 'contrast.js'), 'utf8') +
    require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'chart.js'), 'utf8');
  chk('no contrast rule branches on the name of a contrast level', !/contrastLevel\s*===/.test(src), 'contrast.js or chart.js tests contrastLevel ===');
}

if (fails) { console.log('continuity: ' + fails + ' of ' + count + ' checks failed'); process.exit(1); }
console.log('continuity: no score or bound jumps across the boundaries between levels (' + count + ' checks)');
