/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the skin's range checked whole, by Valet's definition of it but not Valet's way of listing it
   (engine.js, exactSkin; 1.41). A skin is entered as a hex colour, and each stands for its cell of sRGB values
   (those within half a step of it, which round to it). The range is every hex colour whose cell it reaches: the
   colour value some skin in the range would be entered as. This lists them another way and judges the 82
   colours at every one:
   - a word's range (its rectangle of lightness and undertone): sampled on a 2400 × 600 grid. The cells the
     samples fall in are surely in it (S); those within half a step plus the grid's spacing of a sample may be (R).
   - a photo's (the cells whose nearest point is within ΔE2000 photoSkinErr of the reading, a cell on the screen's
     gamut reaching out to everything that clips into it): each cell near the edge is searched on a lattice and
     from its eight nearest points (S); a cell whose nearest point
     is within EDGE (0.002) of the radius may go either way, at the precision of either search (R).
   Valet's list must hold all of S and nothing outside R; its marks (tierSkin, tierSkinBest, tierAccentBest),
   read with a photo's range settled as after the page's background check, must be those over the whole range
   wherever S and R give the same marks. tests/skinexact.js fails if either does not hold. Changes nothing in Valet.

   Run: node verify/skinall.js [--shard i/n] [--profile file.json ...] [--json out.json]
   The 228 photo skins take about an hour on one core: --shard i/n runs every n-th skin from the i-th. */
'use strict';
const path = require('path'), fs = require('fs');
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, P = E.PARAMS;
const { ladderC } = require('./skins');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hexOf = c => '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
function skinDoubtL(L) { const d = P.skinDoubtL; return d.light + (d.deep - d.light) * clamp((d.lightL - L) / (d.lightL - d.deepL), 0, 1); }
function wordPoint(lab, dl, dh) { const lch = VC.labToLch(lab), h = (lch[2] + dh) * Math.PI / 180, L = clamp(lab[0] + dl, 1, 99), C = Math.max(0, lch[1] + ladderC(L) - ladderC(lab[0])); return [L, C * Math.cos(h), C * Math.sin(h)]; }
/** A word's range: S, the cells its samples fall in; R, the cells within half a step plus the spacing of one. */
function wordSets(lab, NL, NH) {
  NL = NL || 2400; NH = NH || 600;
  const d = skinDoubtL(lab[0]), t = P.skinToneDoubt, S = new Set(), R = new Set(), g = [];
  let gap = 0;
  for (let i = 0; i <= NL; i++) { const row = []; for (let j = 0; j <= NH; j++) row.push(VC.labToRgbF(wordPoint(lab, -d + 2 * d * i / NL, -t + 2 * t * j / NH))); g.push(row); }
  for (let i = 0; i <= NL; i++) for (let j = 0; j <= NH; j++) { const q = g[i][j];
    if (i < NL) gap = Math.max(gap, ...[0, 1, 2].map(k => Math.abs(g[i + 1][j][k] - q[k])));
    if (j < NH) gap = Math.max(gap, ...[0, 1, 2].map(k => Math.abs(g[i][j + 1][k] - q[k]))); }
  const tol = 0.5 + gap;
  for (const row of g) for (const q of row) {
    S.add(hexOf(q.map(v => clamp(Math.round(v), 0, 255))));
    const lo = q.map(v => Math.ceil(v - tol)), hi = q.map(v => Math.floor(v + tol));
    for (let r = lo[0]; r <= hi[0]; r++) for (let gg = lo[1]; gg <= hi[1]; gg++) for (let b = lo[2]; b <= hi[2]; b++) if (r >= 0 && gg >= 0 && b >= 0 && r <= 255 && gg <= 255 && b <= 255) R.add(hexOf([r, gg, b]));
  }
  return { S, R, gap };
}
/** A photo's range, by the same definition as Valet's (a hex colour is in when the nearest point of its cell is
    within ΔE2000 photoSkinErr of the reading; a skin beyond the screen's gamut is entered clipped, so a cell on
    the gamut's edge reaches out to everything that clips into it, and distances are unclipped) found another way:
    the cell's nearest point is sought on a lattice of it (9 points a side; on the gamut's edge, 12 reaching out
    to 200 steps beyond) and then by a search from the lattice's eight nearest points, for every cell whose centre
    is within 1 of the edge (a cell spans at most about 0.6 there) or on the gamut's edge, shell by shell outwards.
    Returns each cell with its nearest distance found. */
function photoSet(skin, rad) {
  rad = rad || P.photoSkinErr;
  const de = x => VC.deltaE2000(skin, VC.rgbToLab(x)), c0 = VC.hexToRgb(VC.labToHex(skin)), out = new Map();
  const search = (x, lo, hi, st0) => { let fx = de(x), st = st0.slice(); while (Math.max(...st) > 1e-4) { let moved = false; for (let k = 0; k < 3; k++) for (const sg of [-1, 1]) { const y = x.slice(); y[k] = clamp(y[k] + sg * st[k], lo[k], hi[k]); const fy = de(y); if (fy < fx) { x = y; fx = fy; moved = true; } } if (!moved) st = st.map(v => v / 2); } return fx; };
  for (let s = 0; ; s++) {
    let any = false;
    for (let r = c0[0] - s; r <= c0[0] + s; r++) for (let g = c0[1] - s; g <= c0[1] + s; g++) for (let b = c0[2] - s; b <= c0[2] + s; b++) {
      if (Math.max(Math.abs(r - c0[0]), Math.abs(g - c0[1]), Math.abs(b - c0[2])) !== s || r < 0 || g < 0 || b < 0 || r > 255 || g > 255 || b > 255) continue;
      const c = [r, g, b], dc = de(c), edge = c.some(v => v === 0 || v === 255);
      if (dc < rad + 2) any = true;
      if (dc < rad - 1) { out.set(hexOf(c), dc); continue; }
      if (dc >= rad + 1 && !edge) continue;
      const ticks = c.map(v => v === 0 ? [0.5, 0.25, 0, -0.25, -0.5, -1, -2, -4, -10, -25, -60, -200] : v === 255 ? [254.5, 254.75, 255, 255.25, 255.5, 256, 257, 259, 265, 280, 315, 455] : [...Array(9)].map((_, i) => v - 0.5 + i / 8));
      const pts = [];
      ticks[0].forEach(x0 => ticks[1].forEach(x1 => ticks[2].forEach(x2 => { const x = [x0, x1, x2]; pts.push([de(x), x]); })));
      pts.sort((u, v) => u[0] - v[0]);
      const lo = c.map(v => v === 0 ? -400 : v - 0.5), hi = c.map(v => v === 255 ? 655 : v + 0.5), st = c.map(v => v === 0 || v === 255 ? 4 : 1 / 16);
      const m = pts[0][0] < rad ? pts[0][0] : Math.min(...pts.slice(0, 8).map(q => search(q[1], lo, hi, st)));
      if (m < rad + 0.01) out.set(hexOf(c), m);
    }
    if (!any && s > 2) break;
  }
  return out;
}
/* Where Valet's list and this one may differ: a cell whose nearest point is within EDGE of the radius could go
   either way at the precision of either search; any other difference is a fault. */
const EDGE = 0.002;
/** The marks over a set of hex colours (a Map of each to 'photo' or 'word'): per library colour, the worst and
    best tier and the best in a small piece at the neck. A photo's skin moves the features with it; a word's does not. */
function marksOver(profile, a, hexes) {
  const skin = a.lab.skin, worst = {}, best = {}, acc = {};
  D.colours.forEach(c => { const s = E.scoreColour(c.hex, Object.assign({}, a, { skinRange: null })); worst[c.hex] = best[c.hex] = s.tier; acc[c.hex] = s.tierAccent; });
  hexes.forEach((kind, hex) => {
    const lab = VC.hexToLab(hex), f = E.analyseProfile(Object.assign({}, profile, { _skinVariant: kind === 'photo' ? { lab, shift: lab.map((x, i) => x - skin[i]) } : { lab } }));
    D.colours.forEach(c => { const s = E.scoreColour(c.hex, f); if (s.tier > worst[c.hex]) worst[c.hex] = s.tier; if (s.tier < best[c.hex]) best[c.hex] = s.tier; if (s.tierAccent < acc[c.hex]) acc[c.hex] = s.tierAccent; });
  });
  return D.colours.map(c => [worst[c.hex], best[c.hex], acc[c.hex]]);
}
/** One profile checked: Valet's list against this one, and Valet's marks against the marks over the range. */
function checkProfile(profile) {
  const a = E.analyseProfile(profile);
  if (a.skinFrom === 'photo') E.exactSkin.settle(profile);
  const valetCells = new Set(E.exactSkin.cells(profile)), regions = a.skinAim.regions, rows = [];
  // a photo's cells first, then a differing word's beside it, as Valet lists them
  const S = new Map(), R = new Map(), put = (m, h, k) => { if (!m.has(h)) m.set(h, k); };
  let edge = 0, edgeAll = [];
  regions.forEach(r => {
    if (r.kind === 'photo') photoSet(r.lab).forEach((m, h) => {
      if (m < P.photoSkinErr) { put(S, h, 'photo'); put(R, h, 'photo'); }
      if (Math.abs(m - P.photoSkinErr) < EDGE) { put(R, h, 'photo'); edgeAll.push(h); }
    });
    else { const w = wordSets(r.lab); w.S.forEach(h => put(S, h, 'word')); w.R.forEach(h => put(R, h, 'word')); }
  });
  const missing = [...S.keys()].filter(h => !valetCells.has(h) && edgeAll.indexOf(h) < 0).length, outside = [...valetCells].filter(h => !R.has(h)).length;
  edge = edgeAll.filter(h => valetCells.has(h) !== S.has(h)).length;
  const now = D.colours.map(c => E.scoreColour(c.hex, E.analyseProfile(profile)));
  const mS = marksOver(profile, a, S), mR = S.size === R.size ? mS : marksOver(profile, a, R);
  D.colours.forEach((c, j) => { const s = now[j]; rows.push({ colour: c.name, tier: s.tier, valet: [s.tierSkin, s.tierSkinBest, s.tierAccentBest], S: mS[j], R: mR[j] }); });
  return { from: a.skinFrom, cells: valetCells.size, S: S.size, R: R.size, missing, outside, edge, rows };
}
module.exports = { wordSets, photoSet, marksOver, checkProfile };

if (require.main === module) {
  const { skins } = require('./skins');
  const args = process.argv.slice(2), files = []; let shard = [0, 1], jsonOut = null;
  for (let i = 0; i < args.length; i++) { if (args[i] === '--shard') shard = args[++i].split('/').map(Number); else if (args[i] === '--profile') files.push(args[++i]); else if (args[i] === '--json') jsonOut = args[++i]; }
  const named = [{ name: 'demo', kind: 'demo', profile: D.demo }].concat(files.map(f => ({ name: 'your profile', kind: 'file', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
  const all = skins().filter((s, i) => i % shard[1] === shard[0]).concat(shard[0] === 0 ? named : []);
  const out = [], t0 = Date.now();
  all.forEach(pr => { const r = checkProfile(pr.profile); out.push(Object.assign({ skin: pr.name, kind: pr.kind }, r)); });
  process.stderr.write('skinall: ' + all.length + ' skins, ' + ((Date.now() - t0) / 1000).toFixed(0) + 's\n');
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out));
  else {
    const eq = (x, y) => x.join() === y.join();
    let pairs = 0, undetermined = 0, wrong = 0, miss = 0, outside = 0;
    out.forEach(p => { miss += p.missing; outside += p.outside; p.rows.forEach(r => { pairs++; if (!eq(r.S, r.R)) undetermined++; else if (!eq(r.valet, r.S)) { wrong++; if (wrong <= 20) console.log('  ' + p.skin + ' | ' + r.colour + ' | Valet ' + r.valet.join('/') + ', the range ' + r.S.join('/')); } }); });
    console.log('skinall: ' + out.length + ' skins; Valet\'s list misses ' + miss + ' sure colours and holds ' + outside + ' outside the range; ' + pairs + ' skins and colours, ' + wrong + ' with other marks than the whole range, ' + undetermined + ' within the sampling\'s precision');
  }
}
