/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the weights that keep tier 4's rule what it was (1.43): node tests/tier4weights.js. Exits 1 on failure.

   Since 1.43 tier 4 is coded as "vividness alone fails the colour" (tierOf, js/engine.js): tier 4 when the colour
   would miss tier 2 with every other rule passing, or when the chroma rule's own score is under tier2Floor.
   verify/tier4proof.py proves with Z3 that this gives 1.42's tier (the floor rule alone) for every input, as long as
   the four colourWeights are non-negative and add up to 1 and tier2Score <= 1 - colourWeights.chroma. This file
   checks those conditions on PARAMS, so that a change of weights or of tier2Score that would let the first clause
   fire is caught here, before it changes tiers unannounced.

   The mutation check: with each condition broken in turn (tier2Score at 0.9; the contrast weight at 0.05, the
   weights adding up to 0.75), the check must say so, and the engine must then give, on the demo and the library,
   at least one tier that the floor rule alone would not (verify/tiers.js rebuilds that one from the colour's
   rule scores). So the check guards a real effect, not a formality. PARAMS are restored after each. */
'use strict';
const path = require('path');
if (!global.window) global.window = {};
require(path.join(__dirname, 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA, P = E.PARAMS;
const T = require(path.join(__dirname, '..', 'verify', 'tiers'));
const fails = [];

/** The conditions under which the floor rule and "vividness alone" agree; the list of those broken. */
function broken(p) {
  const w = p.colourWeights, sum = w.contrast + w.merge + w.temp + w.chroma, out = [];
  if ([w.contrast, w.merge, w.temp, w.chroma].some(x => !(x >= 0))) out.push('a colour weight is negative');
  if (Math.abs(sum - 1) > 1e-9) out.push('the colour weights add up to ' + sum + ', not 1');
  if (!(p.tier2Score <= 1 - w.chroma + 1e-12)) out.push('tier2Score ' + p.tier2Score + ' is above 1 - colourWeights.chroma = ' + (1 - w.chroma));
  return out;
}
/** Pairs of the demo (and two other skins) and library colours whose tier is not the floor rule's. */
function offFloor() {
  const skins = [D.demo, { samples: { white: null, skin: '#5b3a29', hair: '#1c1614', eyes: '#2a1c14' }, manual: { skin: true }, named: {}, useWhite: false, hairStyle: 'short' },
    { samples: { white: null, skin: '#f1d9cc', hair: '#b08a5a', eyes: D.demo.samples.eyes }, manual: { skin: true }, named: {}, useWhite: false, hairStyle: 'short' }];
  const out = [];
  skins.forEach(pr => {
    const a = Object.assign({}, E.analyseProfile(pr), { skinRange: null });
    D.colours.forEach(c => { const s = E.scoreColour(c.hex, a); if (s.tier !== T.tierFrom(T.parts(s, a), 'floor')) out.push(pr.samples.skin + ' ' + c.name + ': tier ' + s.tier); });
  });
  return out;
}

// 1. today's PARAMS keep the conditions, and the engine's tiers are the floor rule's
const now = broken(P);
if (now.length) fails.push('PARAMS: ' + now.join('; ') + ': tier 4 may now differ from 1.42 (verify/tier4proof.py)');
const off = offFloor();
if (off.length) fails.push('today, ' + off.length + ' tiers differ from the floor rule, e.g. ' + off.slice(0, 3).join(', '));

// 2. the mutation check: each condition broken in turn is caught, and changes tiers
const keep = { tier2Score: P.tier2Score, colourWeights: Object.assign({}, P.colourWeights) };
const mutants = [
  ['tier2Score 0.9', () => { P.tier2Score = 0.9; }],
  ['contrast weight 0.05', () => { P.colourWeights = Object.assign({}, keep.colourWeights, { contrast: 0.05 }); }]
];
const seen = [];
mutants.forEach(([name, set]) => {
  set();
  try {
    const b = broken(P), o = offFloor();
    if (!b.length) fails.push('mutation "' + name + '": the check did not catch it');
    if (!o.length) fails.push('mutation "' + name + '": no tier changed, so the check would guard nothing here');
    seen.push(name + ' (' + o.length + (o.length === 1 ? ' tier' : ' tiers') + ' changed)');
  } finally { P.tier2Score = keep.tier2Score; P.colourWeights = keep.colourWeights; }
});
if (broken(P).length || offFloor().length) fails.push('PARAMS not restored after the mutations');

if (fails.length) { console.log('tier4weights: ' + fails.length + ' problem(s)'); fails.forEach(f => console.log('  ' + f)); process.exit(1); }
console.log('tier4weights: the colour weights add up to 1 and tier2Score <= 1 - colourWeights.chroma, so tier 4 is the floor rule\'s on every input (verify/tier4proof.py); ' + (3 * D.colours.length) + ' tiers on 3 skins agree with it; each condition broken is caught and changes tiers: ' + seen.join(', '));
