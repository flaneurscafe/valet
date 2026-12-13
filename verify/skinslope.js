/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — how fast each colour rule's score moves as the skin moves within its range: the largest change per
   ΔE2000 step of skin, and the steps (jumps) where it moves at once. Over the 288 skins of verify/skins.js and the
   82 colours, from random points inside each range (a photo's solid; a word's rectangle, along its lightness and hue
   steps), a small step in a random direction is scored before and after. To see the rules' own slope and not the
   rounding of a colour value, js/engine.js is compiled here, in memory, reading a point of the range without
   rounding it to a hex colour; Valet as the page runs it is not changed.

   A change that does not shrink with the step is a jump: the step is bisected to 1e-6 ΔE2000, and a change still
   over 1e-3 there is counted as a jump, at that point, with the rule's value on both sides.

   Run: node verify/skinslope.js [--bases N] [--step d]     Changes nothing in Valet. */
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module');
const target = path.join(__dirname, '..', 'js', 'engine.js');
const EDITS = [
  ['lab.skin = VC.hexToLab(hex.skin); }', 'lab.skin = [clamp(variant.lab[0], 0, 100), variant.lab[1], variant.lab[2]]; }'],
  ['hex[k] = VC.labToHex([clamp(lab[k][0] + variant.shift[0], 0, 100), lab[k][1] + variant.shift[1], lab[k][2] + variant.shift[2]]); lab[k] = VC.hexToLab(hex[k]);',
   'hex[k] = VC.labToHex([clamp(lab[k][0] + variant.shift[0], 0, 100), lab[k][1] + variant.shift[1], lab[k][2] + variant.shift[2]]); lab[k] = [clamp(lab[k][0] + variant.shift[0], 0, 100), lab[k][1] + variant.shift[1], lab[k][2] + variant.shift[2]];']
];
const orig = Module._extensions['.js'];
Module._extensions['.js'] = function (m, file) {
  if (path.resolve(file) !== target) return orig(m, file);
  let src = fs.readFileSync(file, 'utf8');
  EDITS.forEach(e => { if (src.split(e[0]).length !== 2) throw new Error('skinslope: not found once in js/engine.js: ' + e[0]); src = src.replace(e[0], () => e[1]); });
  m._compile(src, file);
};
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, P = E.PARAMS;
const { skins, ladderC } = require('./skins');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const BASES = arg('--bases', 24), STEP = arg('--step', 0.05);
let seed = 20261213; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function skinDoubtL(L) { const d = P.skinDoubtL; return d.light + (d.deep - d.light) * clamp((d.lightL - L) / (d.lightL - d.deepL), 0, 1); }
function wordPoint(lab, dl, dh) { const lch = VC.labToLch(lab), h = (lch[2] + dh) * Math.PI / 180, L = clamp(lab[0] + dl, 1, 99), C = Math.max(0, lch[1] + ladderC(L) - ladderC(lab[0])); return { lab: [L, C * Math.cos(h), C * Math.sin(h)] }; }
const RULES = ['contrast', 'merge', 'temp', 'chroma', 'red', 'sim'];
function vals(s) { const o = { score: s.score }; RULES.forEach(id => { o[id] = s.rules.filter(r => r.id === id).reduce((m, r) => Math.min(m, r.score), 1); });
  o.weakest = Math.min(o.contrast, o.merge, o.chroma, o.red); return o; }
const KEYS = RULES.concat(['score', 'weakest']);
const slope = Object.fromEntries(KEYS.map(k => [k, { max: 0, at: null, n: 0 }])), jumps = {};
let samples = 0; const t0 = Date.now();
skins().forEach(pr => {
  const a = E.analyseProfile(pr.profile), skin = a.lab.skin, word = pr.kind === 'word';
  const d = skinDoubtL(skin[0]), t = P.skinToneDoubt;
  // a point of the range, from coordinates u (word: [dl, dh]; photo: a Lab shift), and a random point inside it
  const pt = u => word ? wordPoint(skin, u[0], u[1]) : { lab: [skin[0] + u[0], skin[1] + u[1], skin[2] + u[2]], shift: u.slice() };
  const inside = u => word ? Math.abs(u[0]) <= d && Math.abs(u[1]) <= t : VC.deltaE2000(skin, pt(u).lab) < P.photoSkinErr;
  const face = u => E.analyseProfile(Object.assign({}, pr.profile, { _skinVariant: pt(u) }));
  for (let b = 0; b < BASES; b++) {
    let u;
    do { u = word ? [(2 * rnd() - 1) * d, (2 * rnd() - 1) * t] : [0, 0, 0].map(() => (2 * rnd() - 1) * 11); } while (!inside(u));
    // a direction, scaled so the step is STEP ΔE2000 of skin
    let dir = word ? [2 * rnd() - 1, 2 * rnd() - 1] : [2 * rnd() - 1, 2 * rnd() - 1, 2 * rnd() - 1];
    const de = VC.deltaE2000(pt(u).lab, pt(u.map((x, i) => x + dir[i] * 1e-3)).lab) / 1e-3;
    if (!(de > 0)) continue;
    dir = dir.map(x => x * STEP / de);
    const u1 = u.map((x, i) => x + dir[i]);
    if (!inside(u1)) continue;
    const f0 = face(u), f1 = face(u1), dE = VC.deltaE2000(f0.lab.skin, f1.lab.skin);
    D.colours.forEach(c => {
      samples++;
      const v0 = vals(E.scoreColour(c.hex, f0)), v1 = vals(E.scoreColour(c.hex, f1));
      KEYS.forEach(k => {
        const ch = Math.abs(v1[k] - v0[k]);
        if (ch < 1e-9) return;
        // bisect: does the change shrink with the step?
        let lo = 0, hi = 1, vlo = v0[k], vhi = v1[k];
        for (let i = 0; i < 30 && Math.abs(vhi - vlo) > 1e-3 && (hi - lo) * dE > 1e-6; i++) {
          const m = (lo + hi) / 2, vm = vals(E.scoreColour(c.hex, face(u.map((x, j) => x + dir[j] * m))))[k];
          if (Math.abs(vm - vlo) >= Math.abs(vhi - vm)) { hi = m; vhi = vm; } else { lo = m; vlo = vm; }
        }
        if (Math.abs(vhi - vlo) > 1e-3) {
          const key = k + ' at ' + c.name + (c.name.length ? '' : '');
          const j = jumps[k] = jumps[k] || { n: 0, size: 0, ex: [] };
          j.n++; j.size = Math.max(j.size, Math.abs(vhi - vlo));
          if (j.ex.length < 6) j.ex.push(pr.name.replace(/, (demo|dark) hair$/, '') + ' · ' + c.name + ' ' + vlo.toFixed(3) + '→' + vhi.toFixed(3));
          return;
        }
        const r = ch / dE, s = slope[k]; s.n++;
        if (r > s.max) { s.max = r; s.at = pr.name.replace(/, (demo|dark) hair$/, '') + ' · ' + c.name; }
      });
    });
  }
});
console.log('samples: ' + samples + ' (288 skins × ' + BASES + ' points × 82 colours, steps of ' + STEP + ' ΔE2000 of skin, unrounded; ' + ((Date.now() - t0) / 1000).toFixed(0) + 's)');
console.log('\nlargest change of the score per ΔE2000 of skin, where it moves smoothly (rule: max, where):');
KEYS.forEach(k => console.log('  ' + k.padEnd(9) + slope[k].max.toFixed(4) + '   ' + (slope[k].at || '-') + '   (' + slope[k].n + ' moving samples)'));
console.log('\njumps (a change that does not shrink with the step; rule: count, largest, examples):');
Object.keys(jumps).forEach(k => console.log('  ' + k.padEnd(9) + jumps[k].n + ', up to ' + jumps[k].size.toFixed(3) + ': ' + jumps[k].ex.join('; ')));
