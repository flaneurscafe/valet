/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — a colour's tier at the face taken apart, from outside: which rule fails, and whether the chroma
   rule is one of them. Reads only what scoreColour returns (its rules, score and free) and the analysis
   (whether the warm-or-cool reading is confirmed), and rebuilds tierOf (js/engine.js) from them; tierFrom
   gives Valet's own tier back, which verify/tier4.js checks for every colour. Changes nothing in Valet.

   A colour fails at the face (tier 3 or 4) when its score is under tier2Score or its weakest counted rule
   is under tier2Floor. The counted rules are contrast, merge, chroma and redness, and temperature once a
   daylight comparison has confirmed the lean. The chroma rule fails when
     - its own score is under tier2Floor (it alone sinks the weakest rule), or
     - with chroma counted as met, the colour would pass (its shortfall is what keeps the score under).
   Tier 4 says "too vivid for your colouring". tierOf gives it to any failing colour whose chroma score is
   under 0.99, whichever rule fails. */
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COUNTED = ['contrast', 'merge', 'chroma', 'red', 'temp'];

/** The scores tierOf reads, from scoreColour's result s and the analysis a. */
function parts(s, a) {
  const P = window.VENGINE.PARAMS, of = id => s.rules.filter(r => r.id === id).reduce((m, r) => Math.min(m, r.score), 1);
  const sc = { contrast: of('contrast'), merge: of('merge'), chroma: of('chroma'), red: of('red'), temp: of('temp') };
  const tGate = a.confidence === 'confirmed';
  const counted = COUNTED.filter(id => id !== 'temp' || tGate);
  const weakest = Math.min(...counted.map(id => sc[id]));
  return { P, sc, tGate, counted, weakest, score: s.score, free: s.free };
}

/** tierOf, rebuilt. tier4: 'any' as Valet gave it until 1.38 (any failing colour with chroma under 0.99), 'chroma'
    when the chroma rule fails as defined above, 'floor' as Valet gives it since 1.39 (chroma's own score under
    tier2Floor: the first half of the definition, which keeps tests/consistency.js's P5 and P7). */
function tierFrom(q, tier4) {
  const P = q.P;
  if (q.score >= P.tier1Score && q.weakest >= P.tier1Floor && q.free) return 1;
  if (q.score >= P.tier2Score && q.weakest >= P.tier2Floor) return 2;
  if (tier4 === 'chroma') return chromaFails(q) ? 4 : 3;
  if (tier4 === 'floor') return q.sc.chroma < P.tier2Floor ? 4 : 3;
  return q.sc.chroma < 0.99 ? 4 : 3;
}

/** Whether the chroma rule fails (see above), and how. */
function chromaHow(q) {
  const P = q.P, CW = P.colourWeights;
  if (q.sc.chroma < P.tier2Floor) return 'below the floor';
  if (q.sc.chroma >= 1) return null;
  const score = clamp(q.score + CW.chroma * (1 - q.sc.chroma), 0, 1);
  const weakest = Math.min(...q.counted.filter(id => id !== 'chroma').map(id => q.sc[id]));
  return score >= P.tier2Score && weakest >= P.tier2Floor ? 'decisive in the score' : null;
}
const chromaFails = q => !!chromaHow(q);

/** The rule that keeps a failing colour from the face: the counted rules under tier2Floor, weakest first; if none
    is, the score is under tier2Score, and the rule whose shortfall costs the score most (its weight × (1 − score)). */
function failingRule(q) {
  const P = q.P, CW = P.colourWeights;
  const under = q.counted.filter(id => q.sc[id] < P.tier2Floor).sort((x, y) => q.sc[x] - q.sc[y]);
  if (under.length) return under.join(' + ');
  const cost = ['contrast', 'merge', 'temp', 'chroma'].map(id => [id, CW[id] * (1 - q.sc[id])]).sort((x, y) => y[1] - x[1]);
  return 'score (' + cost[0][0] + ' costs most)';
}

module.exports = { parts, tierFrom, chromaHow, chromaFails, failingRule };
