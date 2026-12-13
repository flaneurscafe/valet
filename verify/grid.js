/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — runs the light-dark step rule on a dense grid of shirts, jackets, skins and contrasts, and writes
   one JSON line per point: the five inputs the rule reads and the branch Valet chose. The first line is
   the PARAMS the rule uses, so verify/check_grid.py can check its copy. Run by check_grid.py. */
'use strict';
const S = require('./steprule');
const out = process.stdout;
const P = S.PARAMS;
out.write(JSON.stringify({ params: { contrastMedium: P.contrastMedium, contrastHigh: P.contrastHigh, bandLoMin: P.bandLoMin, bandLoFactor: P.bandLoFactor,
  bandHiFactor: P.bandHiFactor, bandHiAdd: P.bandHiAdd, stepOne: P.stepOne, columnL: P.columnL } }) + '\n');

const range = (a, b, s) => { const r = []; for (let v = a; v <= b + 1e-9; v += s) r.push(Math.round(v * 1000) / 1000); return r; };
// shirts: lightness every 6, neutral and two tints; jackets: lightness every 2, neutral and three tints
const shirtL = range(4, 100, 6), shirtAB = [[0, 0], [-3, -12], [8, 18]];
const jacketL = range(0, 100, 2), jacketAB = [[0, 0], [2, -18], [-14, 10], [20, 6]];
// contrasts: every 2.5, and both sides of each threshold the rule's band turns at (16 is where 0.5 c passes 8)
const cs = range(0, 80, 2.5).concat([15.99, 16.01, 24.99, 25.01, 34.99, 35.01, 44.99, 45.01]);
// skins: fair, the demo's, deep
const skins = [[86, 6, 12], S.demo.lab.skin, [38, 14, 22]];

let n = 0;
const seen = new Set();
for (const sL of shirtL) for (const [sa, sb] of shirtAB) {
  const sh = S.VC.labToHex([sL, sa, sb]);
  for (const jL of jacketL) for (const [ja, jb] of jacketAB) {
    const jh = S.VC.labToHex([jL, ja, jb]);
    const key = sh + jh;
    if (seen.has(key)) continue;   // colours out of gamut clip to the same hex
    seen.add(key);
    for (const skin of skins) for (const c of cs) {
      const face = S.faceAt(c, skin);
      out.write(JSON.stringify([S.inputsOf(sh, jh, face), S.verdict(sh, jh, face), sh, jh]) + '\n');
      n++;
    }
  }
}
process.stderr.write(n + ' points\n');
