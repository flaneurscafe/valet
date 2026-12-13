/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the light-dark step rule driven from outside, for verify/ and tests/margin.js. Loads Valet's
   own scripts as the tests do and changes none of them. An outfit is a solid shirt under a solid jacket
   (nothing else at the neck, so the jacket is the layer over the shirt); a face is the demo face with its
   contrast and skin set, its band worked out as analyseProfile works it out (js/engine.js), and without the
   skin's range: the step rule never reads it, and the colour checks would score every colour 15 times. */
'use strict';
const path = require('path');
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, PARAMS = E.PARAMS;

const demo = E.analyseProfile(Object.assign({}, D.demo, { season: 'winter' }));

/** The demo face with contrast c and skin (CIELAB) skin. */
function faceAt(c, skin) {
  return Object.assign({}, demo, {
    contrast: c,
    band: [Math.max(PARAMS.bandLoMin, c * PARAMS.bandLoFactor), c * PARAMS.bandHiFactor + PARAMS.bandHiAdd],
    lab: Object.assign({}, demo.lab, { skin: skin }),
    skinRange: null
  });
}

const piece = (hex, kind, cloth) => ({ hex, name: hex, kind, cloth, pat: { type: 'solid' } });
/** A shirt of colour shirtHex under a jacket of colour jacketHex, the rest of the outfit fixed. */
function outfitOf(shirtHex, jacketHex) {
  return {
    hat: null, shirt: piece(shirtHex, 'shirt', 'poplin'), tie: null, scarf: null, mid: null, jacket: piece(jacketHex, 'jacket', 'hopsack'),
    coat: null, square: null, trousers: piece('#8e9196', 'trousers', 'flannel'), socks: piece('#1d2a44', 'socks'), shoes: piece('#4a3326', 'loafer', 'calf'),
    gloves: null, occasion: 'smart', propOn: false, body: {}, shape: {}, m: {},
    acc: { watch: { on: false }, buckle: { on: false }, cufflinks: { on: false }, tiebar: { on: false }, ring: { on: false } }
  };
}

/** The five numbers the rule reads from the colour maths, worked out as js/checks/contrast.js does. */
function inputsOf(shirtHex, jacketHex, face) {
  const n = VC.hexToLab(shirtHex), j = VC.hexToLab(jacketHex), s = face.lab.skin;
  return { c: face.contrast, dL: Math.abs(n[0] - j[0]), dE: VC.deltaE2000(n, j), skinStep: Math.abs(n[0] - s[0]), dEskin: VC.deltaE2000(n, s) };
}

/* The rule's branches, numbered as verify/step_rule.py numbers them. Two branches share a score, so
   the text tells them apart. */
const BRANCHES = ['muted-one', 'muted-heavy', 'flat', 'soft', 'stark', 'framed'];
function branchOf(check) {
  if (!check) throw new Error('no light-dark step judged');
  const s = check.score, t = check.text;
  if (s === 1) return 5;
  if (s === 0.6) return 4;
  if (s === 0.65 && /is a soft frame/.test(t)) return 3;
  if (s === 0.65 && /On a muted face like yours/.test(t)) return 0;
  if (s === 0.35 && /starker than your muted face carries/.test(t)) return 1;
  if (s === 0.35 && /The frame goes flat/.test(t)) return 2;
  throw new Error('a light-dark step this file does not know: ' + s + ' ' + t);
}

/** Valet's verdict (the branch) for a shirt, a jacket and a face. */
function verdict(shirtHex, jacketHex, face) {
  return branchOf(E.checkOutfit(outfitOf(shirtHex, jacketHex), face).find(c => c.id === 'step'));
}

module.exports = { E, VC, PARAMS, demo, faceAt, outfitOf, inputsOf, branchOf, verdict, BRANCHES };
