/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — consistency: the colour rules must never contradict each other, and a colour shown as safe must
   stay safe when a reading is a little off (How it works, section 1, "Safe choices, and rules that agree").
   Over a fixed set of random colourings (skin, hair or brows, eyes, the daylight tests, redness) and every
   library colour, plus colour ramps, each property below must hold. Version 1.25 broke six of them (P2, P3,
   P4, P8, P9, P10); 1.26 fixed the rules, not the test. 1.27 added P11 to P14 after an outside review: the
   skin as a range, a photo's error, no lean yet, and a limit on marking, so that the easy way to pass the
   others (mark everything) fails. A failure here is a contradiction between rules,
   never a matter of taste: find which rule is wrong before changing either. */
'use strict';
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, PAR = window.VRULES.PARAMS;
// before a commit the start of each set, at release all of it (tests/size.js)
const SIZE = require('./size'), N_ALL = SIZE.n(60, 600), N_RANGE = SIZE.n(6, 150), N_RAMP = SIZE.n(12, 120);
const lch = (L, C, h) => VC.labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const pick = a => a[Math.floor(rnd() * a.length)];
const EYES = D.features.eyes.map(e => e.id), lib = D.colours;
// a colouring typed in: skin chroma highest at medium depth, as real skin; hair chroma rising with lightness
function profile(o) {
  return { samples: { white: null, skin: lch(o.sL, Math.max(8, 28 - Math.abs(o.sL - 62) * 0.4), o.sh), hair: lch(o.hL, Math.min(25, o.hL * 0.4), 55), eyes: D.features.eyes.find(e => e.id === o.ey).hex },
    manual: { skin: true, hair: true, eyes: true }, named: {}, useWhite: true, hairStyle: o.hs, grey: 0, season: 'winter', redness: o.red, underEye: 'none',
    undertone: o.ut, clarity: o.cl, paleTest: null, eyeName: o.ey, measurements: {} };
}
const base = [];
for (let i = 0; i < 600; i++) base.push({ sL: 25 + rnd() * 67, sh: 50 + rnd() * 14, hL: 6 + rnd() * 80, hs: pick(['none', 'short', 'short', 'long']), ey: pick(EYES),
  ut: pick([null, null, 'cool', 'warm', 'neutral']), cl: pick([null, null, 'soft', 'clear', 'neither']), red: pick(['none', 'none', 'mild', 'marked']) });
const A = o => E.analyseProfile(profile(o)), T = (hex, a) => E.scoreColour(hex, a).tier, with_ = (o, x) => Object.assign({}, o, x);
const marked = s => E.dependsAtFace(s);   // what the Palette shows as "depends"
const fails = {}; let n = 0;
const bad = (k, ex) => { (fails[k] = fails[k] || []).push(ex); };
const say = o => 'skin ' + o.sL.toFixed(0) + ', hair ' + o.hL.toFixed(0) + ' ' + o.hs + ', eyes ' + o.ey + ', undertone ' + o.ut + ', clarity ' + o.cl + ', redness ' + o.red;
const P = {
  P1: 'the Palette and the Dresser agree at the face',
  P2: 'no piece is called too heavy where the outfit rule accepts the step',
  P3: 'more face contrast never makes a colour worse at the face',
  P4: 'a more vivid colour (same hue and lightness, well apart from the skin) is never better at the face',
  P5: 'more redness never makes a colour better',
  P6: 'a recorded "clear" is never stricter than none, "soft" never more lenient',
  P7: 'confirming cool or warm never helps a colour of the other temperature, nor hurts one of its own',
  P8: 'a white 15 or more above the skin, within the ceiling, is tier 1',
  P9: 'tier 1 holds only free colours (the colour rule\'s neutrals)',
  P10: 'a colour shown as safe stays at the face when the hair or brows read 3 points lighter',
  P11: 'a colour shown as safe stays at the face for a skin word a step lighter or darker, or a tone a step pinker or more golden',
  P12: 'a colour shown as safe from a photo stays at the face when the whole photo is off by ΔE2000 10.2 (7.6 until 1.42) along any axis of Lab or between them',
  P13: 'a palette keeps what an outfit needs (two safe base neutrals and one more safe colour), and no more than half of its face colours depend on the exact skin',
  P14: 'with no warm or cool lean yet, a colour shown as safe stays at the face whichever way the comparison comes out'
};
const shiftLab = (hex, d) => { const l = VC.hexToLab(hex); return VC.labToHex([Math.max(0, Math.min(100, l[0] + d[0])), l[1] + d[1], l[2] + d[2]]); };   // a photo clips at black and white
// the skin ladder's chroma at a lightness, read from data.js here: a step in lightness carries the ladder's change of chroma
const ladderC = L => { const d = D.features.skin.depths; if (L >= d[0].L) return d[0].C; for (let i = 1; i < d.length; i++) if (L >= d[i].L) return d[i].C + (d[i - 1].C - d[i].C) * (L - d[i].L) / (d[i - 1].L - d[i].L); return d[d.length - 1].C; };
const rotLch = (hex, dL, dh) => { const l = VC.labToLch(VC.hexToLab(hex)), L = Math.max(1, Math.min(99, l[0] + dL)); return lch(L, Math.max(0, l[1] + ladderC(L) - ladderC(l[0])), l[2] + dh); };
// the offset along one direction of Lab that is ΔE2000 10.2 from the reading (the photo range since 1.42), found here, not taken from the engine
const atErr = (hex, dir) => { const l = VC.hexToLab(hex); let lo = 0, hi = 40; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (VC.deltaE2000(l, [l[0] + dir[0] * m, l[1] + dir[1] * m, l[2] + dir[2] * m]) < 10.2) lo = m; else hi = m; } return dir.map(x => x * lo); };
const safeAt = (a) => lib.filter(c => { const s = E.scoreColour(c.hex, a); return s.tier <= 2 && !marked(s); });
base.slice(0, N_ALL).forEach(o => {
  const a = A(o);
  lib.forEach(c => {
    n++;
    const s = E.scoreColour(c.hex, a);
    // P1: a shirt in this colour passes the face check exactly when the Palette puts it at the face; one the
    // Palette marks "depends" gets the depends note and nothing else (1.29)
    const out = E.checkOutfit({ shirt: { hex: c.hex, name: c.name, kind: 'shirt', pat: { type: 'solid' } }, trousers: { hex: '#8e9196', name: 'Mid grey', kind: 'trousers', pat: { type: 'solid' } } }, a);
    const face = out.find(x => x.id === 'face'), dep = s.tier <= 2 && E.dependsAtFace(s);
    if ((s.tier <= 2) !== (face.score === 1 || !!face.depOnly) || dep !== !!face.depOnly) bad('P1', c.name + ' tier ' + s.tier + (dep ? ' (depends)' : '') + ', face check ' + face.score + (face.depOnly ? ' (depends note)' : '') + ' (' + say(o) + ')');
    // P2
    const r = s.rules.find(x => x.id === 'contrast'), dL = Math.abs(s.lab[0] - a.lab.skin[0]), ceil = E.outfitRange(a, a.contrast * PAR.bandHiFactor + PAR.bandHiAdd)[1];
    if (r.side === 'over' && r.score < 1 && dL <= ceil) bad('P2', c.name + ': ' + dL.toFixed(0) + ' from the skin, ceiling ' + ceil.toFixed(0) + ' (' + say(o) + ')');
    // P9
    if (s.tier === 1 && !E.freeColour(c.hex)) bad('P9', c.name + ' (' + say(o) + ')');
  });
  // P8
  const w = lib.find(x => x.name === 'White'), wL = VC.hexToLab(w.hex)[0], ceil = E.outfitRange(a, a.contrast * PAR.bandHiFactor + PAR.bandHiAdd)[1];
  if (wL >= a.lab.skin[0] + 15 && wL - a.lab.skin[0] <= ceil && T(w.hex, a) !== 1) bad('P8', 'White tier ' + T(w.hex, a) + ' (' + say(o) + ')');
  // P3: darker hair, below the skin, raises the contrast
  if (o.hL + 8 < a.lab.skin[0] - 5) {
    const a2 = A(with_(o, { hL: Math.max(4, o.hL - 8) }));
    if (a2.contrast > a.contrast) lib.forEach(c => { const t1 = T(c.hex, a), t2 = T(c.hex, a2); if (t1 <= 2 && t2 > t1) bad('P3', c.name + ' tier ' + t1 + ' → ' + t2 + ' as contrast rises ' + a.contrast.toFixed(0) + ' → ' + a2.contrast.toFixed(0)); });
  }
  // P5
  const reds = ['none', 'mild', 'marked'], i = reds.indexOf(o.red);
  if (i < 2) { const a2 = A(with_(o, { red: reds[i + 1] })); lib.forEach(c => { if (T(c.hex, a2) < T(c.hex, a)) bad('P5', c.name + ' (' + say(o) + ')'); }); }
  // P6
  if (o.cl === null) {
    const ac = A(with_(o, { cl: 'clear' })), as = A(with_(o, { cl: 'soft' }));
    lib.forEach(c => { const t = T(c.hex, a); if (T(c.hex, ac) > t) bad('P6', c.name + ': clear stricter'); if (T(c.hex, as) < t) bad('P6', c.name + ': soft more lenient'); });
  }
  // P7
  if (o.ut === null) ['cool', 'warm'].forEach(u => {
    const au = A(with_(o, { ut: u })), sg = u === 'cool' ? -1 : 1;
    lib.forEach(c => {
      const s = E.scoreColour(c.hex, a), su = E.scoreColour(c.hex, au);
      if (Math.abs(s.temperature) < 0.1) return;
      const own = Math.sign(s.temperature) === sg;
      if (own && su.tier > s.tier) bad('P7', 'confirming ' + u + ' hurts ' + c.name);
      if (!own && su.tier < s.tier) bad('P7', 'confirming ' + u + ' helps ' + c.name);
    });
  });
  // P10: safe means safe
  const aL = A(with_(o, { hL: Math.min(95, o.hL + 3) }));
  if (aL.contrast < a.contrast) lib.forEach(c => { const s = E.scoreColour(c.hex, a); if (s.tier <= 2 && !marked(s) && T(c.hex, aL) > 2) bad('P10', c.name + ' tier ' + s.tier + ' → ' + T(c.hex, aL) + ' (' + say(o) + ')'); });
});
// P11 to P14 on the first 150 colourings (6 before a commit) (each judges every colour against a range of skins)
base.slice(0, N_RANGE).forEach(o => {
  const p = profile(o), a = E.analyseProfile(p), safe = safeAt(a);
  // P11: the skin word a step off in lightness (5 on light skin, 8 on deep), the tone a step off, and the corners
  const dl = PAR.skinDoubtL.light + (PAR.skinDoubtL.deep - PAR.skinDoubtL.light) * Math.max(0, Math.min(1, (PAR.skinDoubtL.lightL - a.lab.skin[0]) / (PAR.skinDoubtL.lightL - PAR.skinDoubtL.deepL)));
  [-dl, 0, dl].forEach(x => [-7, 0, 7].forEach(h => {   // the tone step itself, 7°: the range (8°) must cover it
    if (!x && !h) return;
    const a2 = E.analyseProfile(Object.assign({}, p, { samples: Object.assign({}, p.samples, { skin: rotLch(p.samples.skin, x, h) }) }));
    safe.forEach(c => { if (T(c.hex, a2) > 2) bad('P11', c.name + ' leaves the face for skin ' + (x ? (x > 0 ? 'lighter' : 'darker') : '') + (h ? (h > 0 ? ' more golden' : ' pinker') : '') + ' (' + say(o) + ')'); });
  }));
  // P12: the same colouring from a photo (skin and hair sampled, eyes named); the error moves the whole picture
  const ph = Object.assign({}, p, { manual: { skin: false, hair: false, eyes: true } }), ap = E.analyseProfile(ph), safeP = safeAt(ap);
  const q = 1 / Math.sqrt(3), dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  [-q, q].forEach(x => [-q, q].forEach(y => [-q, q].forEach(z => dirs.push([x, y, z]))));   // and the corners between the axes
  dirs.forEach(dir => {
    const d = atErr(ph.samples.skin, dir);
    const a2 = E.analyseProfile(Object.assign({}, ph, { samples: Object.assign({}, ph.samples, { skin: shiftLab(ph.samples.skin, d), hair: shiftLab(ph.samples.hair, d) }) }));
    safeP.forEach(c => { if (T(c.hex, a2) > 2) bad('P12', c.name + ' leaves the face with the photo off by ' + d.map(x => x.toFixed(1)).join('/') + ' (' + say(o) + ')'); });
  });
  // P13
  const scored = lib.map(c => E.scoreColour(c.hex, a)), atFace = scored.filter(s => s.tier <= 2);
  const safeNeutrals = scored.filter(s => s.tier === 1 && !marked(s) && E.wardrobeNeutral(s.hex)).length, safeAll = scored.filter(s => s.tier <= 2 && !marked(s)).length;
  const bySkin = atFace.filter(E.dependsOnSkin).length;
  if (safeNeutrals < 2 || safeAll < 3) bad('P13', safeNeutrals + ' safe base neutrals, ' + safeAll + ' safe colours in all (' + say(o) + ')');
  if (bySkin > atFace.length / 2) bad('P13', bySkin + ' of ' + atFace.length + ' face colours depend on the exact skin (' + say(o) + ')');
  // P14
  if (!o.ut && a.tempLevel === 'neutral') ['cool', 'warm'].forEach(u => {
    const a2 = E.analyseProfile(Object.assign({}, p, { undertone: u }));
    safe.forEach(c => { if (T(c.hex, a2) > 2) bad('P14', c.name + ' leaves the face if the comparison comes out ' + u + ' (' + say(o) + ')'); });
  });
});
// P4: along a ramp of chroma at fixed hue and lightness; a change within 0.01 of a threshold is the hex's rounding
base.slice(0, N_RAMP).forEach(o => {
  const a = A(o);
  for (let L = 20; L <= 90; L += 10) for (let h = 0; h < 360; h += 30) {
    let prev = null;
    for (let C = 0; C <= 70; C += 5) {
      const hex = lch(L, C, h), lab = VC.hexToLab(hex);
      if (Math.abs(lab[0] - L) > 1 || Math.abs(Math.hypot(lab[1], lab[2]) - C) > 1.5 || VC.deltaE2000(lab, a.lab.skin) < 25 || (prev && Math.abs(lab[0] - prev.L) > 0.02)) { prev = null; continue; }
      const s = E.scoreColour(hex, a), wk = Math.min.apply(null, s.rules.map(x => x.score));
      if (prev && s.tier < prev.tier && !(prev.tier === 4 && s.tier === 3) && (Math.abs(s.score - prev.score) > 0.01 || Math.abs(wk - prev.wk) > 0.01))
        bad('P4', 'L ' + L + ', hue ' + h + ': chroma ' + (C - 5) + ' → ' + C + ' moves tier ' + prev.tier + ' → ' + s.tier + ' (' + say(o) + ')');
      prev = { tier: s.tier, L: lab[0], score: s.score, wk: wk };
    }
  }
});
let failed = 0;
Object.keys(P).forEach(k => { const f = fails[k] || []; if (f.length) { failed++; console.log('✗ ' + k + ' ' + P[k] + ': ' + f.length + ' cases, e.g.\n    ' + f.slice(0, 3).join('\n    ')); } else if (process.env.VERBOSE) console.log('✓ ' + k + ' ' + P[k]); });
if (failed) { console.log('consistency: ' + failed + ' of ' + Object.keys(P).length + ' properties broken'); process.exit(1); }
console.log('consistency: the colour rules agree (' + Object.keys(P).length + ' properties, ' + N_ALL + ' colourings, ' + n + ' colour judgements' + SIZE.note([[N_ALL, 600, 'colourings'], [N_RANGE, 150, 'colourings against a range of skins (P11 to P14)'], [N_RAMP, 120, 'colourings along ramps']]) + ')');
