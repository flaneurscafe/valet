/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — a prototype of "tier 4 when vividness alone makes the colour fail", loaded with node -r before any
   script that loads Valet: js/engine.js is compiled with tierOf's last line replaced, in memory only. The rule:
   tier 4 when the score with every other rule set to pass (contrast, merge, temperature at 1, no simultaneous-
   contrast or redness penalty) is under tier2Score, or chroma's own score is under tier2Floor. Without this
   preload Valet runs as it is. Used by verify/tier4alone.js. Changes nothing in Valet. */
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module');
const target = path.join(__dirname, '..', 'js', 'engine.js');
const LINE = 'return ch < PARAMS.tier2Floor ? 4 : 3;';
const ALONE = 'return clamp(CW.contrast + CW.merge + CW.temp + CW.chroma * ch, 0, 1) < PARAMS.tier2Score || ch < PARAMS.tier2Floor ? 4 : 3;';
const orig = Module._extensions['.js'];
Module._extensions['.js'] = function (m, file) {
  if (path.resolve(file) !== target) return orig(m, file);
  const src = fs.readFileSync(file, 'utf8');
  if (src.split(LINE).length !== 2) throw new Error('tier4alone: tierOf\'s last line not found once in js/engine.js');
  m._compile(src.replace(LINE, ALONE), file);
};
