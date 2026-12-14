/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — Valet's own points of the skin's range, rounded: loaded with node -r before Valet, it compiles js/engine.js
   in memory with a hook where analyseProfile reads a point of the range (_skinVariant). The hook counts the points and
   how many the rounding to a hex colour puts outside the range (a photo's: ΔE2000 photoSkinErr or more from the
   reading; a word's: a lightness or hue step past the rectangle), and with RANGE_MODE
     drop    reads such a point as the skin itself (so it adds nothing to the worst or best tier), or
     inward  backs it off toward the reading in steps of 1% until its rounded skin is inside (verify/skinrange.js
             does the same for its dense points), and reads the skin itself if half-way is still outside.
   Without RANGE_MODE (or 'none') Valet's points are read as they are. With RANGE_ENGINE it hooks that engine.js
   instead of this tree's (an older Valet, for verify/rangepoints-cells.js), and while globalThis.__rangeHexes is a
   Map it counts there the hex colour each point read is entered as. Changes nothing in Valet. */
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module');
const target = path.resolve(process.env.RANGE_ENGINE || path.join(__dirname, '..', 'js', 'engine.js'));
const EDITS = [
  // a word point keeps where it came from, so it can be backed off
  ['return { lab: [L, C * Math.cos(h), C * Math.sin(h)] };', 'return { lab: [L, C * Math.cos(h), C * Math.sin(h)], base: lab, at: [dl, dh] };'],
  ['const variant = profile._skinVariant || null;', 'const variant = (' + function (v) {
    if (!v) return v;
    const MODE = process.env.RANGE_MODE || 'none', C = globalThis.__rangePoints = globalThis.__rangePoints || { photo: 0, photoOut: 0, word: 0, wordOut: 0, moved: 0, gaveUp: 0 };
    const hx = function (lab) { return VC.labToHex([clamp(lab[0], 0, 100), lab[1], lab[2]]); };
    const rd = function (lab) { return VC.hexToLab(hx(lab)); };
    const seen = function (p) { const m = globalThis.__rangeHexes; if (m) { const h = hx(p.lab); m.set(h, (m.get(h) || 0) + 1); } return p; };
    let make, inside, kind;
    if (v.shift) {
      const base = [v.lab[0] - v.shift[0], v.lab[1] - v.shift[1], v.lab[2] - v.shift[2]];
      kind = 'photo'; make = function (f) { return photoPoint(base, [v.shift[0] * f, v.shift[1] * f, v.shift[2] * f]); };
      inside = function (p) { return VC.deltaE2000(base, rd(p.lab)) < PARAMS.photoSkinErr; };
    } else if (v.base) {
      const base = v.base, a = VC.labToLch(base);
      kind = 'word'; make = function (f) { return wordPoint(base, v.at[0] * f, v.at[1] * f); };
      inside = function (p) { const r = rd(p.lab), b = VC.labToLch(r), dh = ((b[2] - a[2] + 540) % 360) - 180; return Math.abs(r[0] - base[0]) <= skinDoubtL(base[0]) + 1e-9 && Math.abs(dh) <= PARAMS.skinToneDoubt + 1e-9; };
    } else return v;
    C[kind]++;
    if (inside(v)) return seen(v);
    C[kind + 'Out']++;
    if (MODE === 'none') return seen(v);
    if (MODE === 'inward') for (let f = 0.99; f >= 0.5; f -= 0.01) { const p = make(f); if (inside(p)) { C.moved++; return seen(p); } }
    if (MODE === 'inward') C.gaveUp++;
    return seen(make(0));
  }.toString() + ')(profile._skinVariant || null);']
];
const orig = Module._extensions['.js'];
Module._extensions['.js'] = function (m, file) {
  if (path.resolve(file) !== target) return orig(m, file);
  let src = fs.readFileSync(file, 'utf8');
  EDITS.forEach(function (e) { if (src.split(e[0]).length !== 2) throw new Error('rangepoints: not found once in js/engine.js: ' + e[0]); src = src.replace(e[0], function () { return e[1]; }); });
  m._compile(src, file);
};
