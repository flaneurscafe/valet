/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the grid of skins the checks in verify/ share: 288 profiles, each with the demo's eyes and one of
   two hairs (the demo's and a dark one).
     word   every skin word: 10 depths × 3 undertones, picked by hand as the You tab picks them.
     photo  a skin sampled from a photo, no word picked: lightness 20 to 92 in steps of 4, the hue of a neutral
            undertone and 7° either side, and the chroma of the word ladder at that lightness ± 5.
   Needs Valet loaded (tests/load.js). Changes nothing in Valet. */
'use strict';

/** The chroma of the skin-word ladder at lightness L (the depths' own L and C, joined by straight lines). */
function ladderC(L) {
  const d = window.VDATA.features.skin.depths;
  if (L >= d[0].L) return d[0].C;
  for (let i = 1; i < d.length; i++) if (L >= d[i].L) return d[i].C + (d[i - 1].C - d[i].C) * (L - d[i].L) / (d[i - 1].L - d[i].L);
  return d[d.length - 1].C;
}

/** The 288 profiles: { name, kind: 'word' | 'photo', profile } in a fixed order. */
function skins() {
  const D = window.VDATA, VC = window.VC, P = window.VENGINE.PARAMS;
  const demo = D.demo, hairs = { 'demo hair': demo.samples.hair, 'dark hair': '#231a15' }, H0 = P.neutralHue;
  const lchHex = (L, C, h) => { const r = h * Math.PI / 180; return VC.labToHex([L, C * Math.cos(r), C * Math.sin(r)]); };
  const out = [];
  Object.keys(hairs).forEach(hn => {
    D.features.skin.depths.forEach(dep => D.features.skin.tones.forEach(tone => {
      const hex = lchHex(dep.L, dep.C, H0 + tone.dh);
      out.push({ name: 'word ' + dep.id + '/' + tone.id + ', ' + hn, kind: 'word',
        profile: { samples: { white: null, skin: hex, hair: hairs[hn], eyes: demo.samples.eyes }, manual: { skin: true }, named: { skin: { id: dep.id, tone: tone.id } }, useWhite: false, hairStyle: 'short' } });
    }));
    for (let L = 20; L <= 92; L += 4) [-7, 0, 7].forEach(dh => [-5, 5].forEach(dc => {
      const hex = lchHex(L, Math.max(2, ladderC(L) + dc), H0 + dh);
      out.push({ name: 'photo ' + hex + ' (L ' + L + ', hue ' + (H0 + dh) + ', C ladder' + (dc > 0 ? '+' : '') + dc + '), ' + hn, kind: 'photo',
        profile: { samples: { white: null, skin: hex, hair: hairs[hn], eyes: demo.samples.eyes }, manual: {}, named: {}, useWhite: false, hairStyle: 'short' } });
    }));
  });
  return out;
}

module.exports = { skins, ladderC };
