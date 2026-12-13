/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the sampling of the skin's range that would find the worst and best tier to within a tolerance, from the
   slopes verify/skinslope.js measures, and its time on the Palette (the 82 colours) for the demo and any profile.

   If every point of the range lies within r (ΔE2000) of a sampled point, and a rule's score moves at most S per
   ΔE2000 of skin, the true extreme of that rule lies within S·r of the sampled one. Tier 1 and 2 are drawn on the
   score (tier1Score, tier2Score) and on the weakest rule (tier1Floor, tier2Floor), so the worst and best tier found
   are exact unless the true extreme lies within the tolerance t of a threshold when
       r = min(t / S_score, t / S_weakest).
   A lattice of spacing h covers within r for h = r·√2 (a word's rectangle, 2-D) and h = r·2/√3 (a photo's solid,
   3-D). The slopes hold only where the rules move smoothly: the jumps skinslope.js lists (the white exception, the
   simultaneous-contrast notes, CIEDE2000's own hue discontinuity) are not bounded by any spacing.

   Run: node verify/skinspacing.js [--profile file.json] [--tol t ...]     Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs');
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, P = E.PARAMS;
const { ladderC } = require('./skins');
// skinslope.js, 288 skins × 200 points, steps of 0.05 and 0.01: score 0.115, weakest (the contrast rule) 0.382; with a
// margin of a third
const S = { score: 0.115 * 4 / 3, weakest: 0.382 * 4 / 3 };
const args = process.argv.slice(2), files = [], tols = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--profile') files.push(args[++i]); if (args[i] === '--tol') tols.push(Number(args[++i])); }
if (!tols.length) tols.push(0.005, 0.02, 0.05, 0.1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function skinDoubtL(L) { const d = P.skinDoubtL; return d.light + (d.deep - d.light) * clamp((d.lightL - L) / (d.lightL - d.deepL), 0, 1); }
function wordPoint(lab, dl, dh) { const lch = VC.labToLch(lab), h = (lch[2] + dh) * Math.PI / 180, L = clamp(lab[0] + dl, 1, 99), C = Math.max(0, lch[1] + ladderC(L) - ladderC(lab[0])); return { lab: [L, C * Math.cos(h), C * Math.sin(h)] }; }

const named = [{ name: 'demo', profile: D.demo }].concat(files.map(f => ({ name: 'your profile', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
console.log('slopes used (skinslope.js, with a margin of a third): score ' + S.score.toFixed(3) + ', weakest rule ' + S.weakest.toFixed(3) + ' per ΔE2000 of skin');
named.forEach(pr => {
  const a = E.analyseProfile(pr.profile), skin = a.lab.skin, word = a.skinFrom !== 'photo';
  // the lattice in the range's own coordinates, its spacing in ΔE2000 taken at the steepest place (the largest ΔE2000
  // per unit of each coordinate over the range), so no cell is wider than h anywhere
  let pts;
  const d = skinDoubtL(skin[0]), t = P.skinToneDoubt;
  const per = word
    ? [0, 1].map(k => { let m = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const u = [d * i / 4, t * j / 4], v = u.slice(); v[k] += 1e-3; m = Math.max(m, VC.deltaE2000(wordPoint(skin, u[0], u[1]).lab, wordPoint(skin, v[0], v[1]).lab) / 1e-3); } return m; })
    : [0, 1, 2].map(k => { let m = 0; for (let i = 0; i < 400; i++) { const u = [0, 0, 0].map(() => (Math.random() * 2 - 1) * 10), v = u.slice(); v[k] += 1e-3; if (VC.deltaE2000(skin, u.map((x, j) => skin[j] + x)) >= P.photoSkinErr) continue; m = Math.max(m, VC.deltaE2000(u.map((x, j) => skin[j] + x), v.map((x, j) => skin[j] + x)) / 1e-3); } return m; });
  // one face and 82 colours: the time per point, measured on 200 points of the range
  const face = u => E.analyseProfile(Object.assign({}, pr.profile, { _skinVariant: word ? wordPoint(skin, u[0], u[1]) : { lab: u.map((x, j) => skin[j] + x), shift: u } }));
  const t0 = process.hrtime.bigint(); let n = 0;
  for (let i = 0; i < 200; i++) { const u = word ? [d * (i % 20 / 10 - 1), t * (Math.floor(i / 20) / 5 - 1)] : [((i % 7) - 3), ((i % 5) - 2), ((i % 3) - 1)]; const f = face(u); D.colours.forEach(c => E.scoreColour(c.hex, f)); n++; }
  const msPer = Number(process.hrtime.bigint() - t0) / 1e6 / n;
  const pal = (() => { const t1 = process.hrtime.bigint(); const a2 = E.analyseProfile(pr.profile); D.colours.forEach(c => E.scoreColour(c.hex, a2)); return Number(process.hrtime.bigint() - t1) / 1e6; })();
  console.log('\n' + pr.name + ': skin from ' + (word ? 'a word (rectangle ±' + d.toFixed(1) + ' L*, ±' + t + '°)' : 'a photo (solid of ΔE2000 ' + P.photoSkinErr + ')') +
    '; ΔE2000 per unit of each coordinate, at most ' + per.map(x => x.toFixed(2)).join(', ') + '; one point of the range with all 82 colours: ' + msPer.toFixed(2) + ' ms; the Palette as Valet scores it now (its own points included): ' + pal.toFixed(0) + ' ms');
  tols.forEach(tol => {
    const r = Math.min(tol / S.score, tol / S.weakest), h = word ? r * Math.SQRT2 : r * 2 / Math.sqrt(3);
    if (word) { const nL = Math.ceil(2 * d * per[0] / h) + 1, nH = Math.ceil(2 * t * per[1] / h) + 1; pts = nL * nH; }
    else { const rad = [0, 1, 2].map(k => { let lo = 0, hi = 40; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, x = skin.slice(); x[k] += m; if (VC.deltaE2000(skin, x) < P.photoSkinErr) lo = m; else hi = m; } return lo; });
      // points of the lattice inside the solid: its volume in lattice cells (an ellipsoid of the half-axes along L*, a*, b*)
      pts = Math.ceil(4 / 3 * Math.PI * rad.reduce((m, x, k) => m * x * per[k] / h, 1)); }
    const sec = pts * msPer / 1000;
    console.log('  tolerance ' + tol + ': covering radius ' + r.toFixed(4) + ' ΔE2000, spacing ' + h.toFixed(4) + '; ' + pts.toLocaleString('en') + ' points; ' + (sec < 120 ? sec.toFixed(1) + ' s' : (sec / 60).toFixed(0) + ' min') + ' on the Palette');
  });
});
