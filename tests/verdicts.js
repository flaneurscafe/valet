/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the Dresser's verdicts hold their promises across colourings (1.29). Run: node tests/verdicts.js.
   Written after an outside review of the Dresser (December 2026), with its outfits, on 250 colourings typed
   in, drawn as tests/consistency.js draws them (seeded, so every run is the same):
   V1  the classics never fail: a navy suit with a white shirt and burgundy tie, a charcoal suit with light
       blue and navy, a navy blazer with grey flannels, a navy crew over white, and the Style Guide's navy
       jacket over a light grey knit and a white shirt are "Good outfit" or "Works" for every colouring;
   V2  three colours that fight never read as working: an orange shirt, an emerald tie and a purple blazer;
   V3  a standard casual outfit is not failed: a light blue shirt, stone chinos and white trainers;
   V4  a colour the Palette marks "depends" at the face is said to depend, naming what settles it; and (1.30)
       it reads "Good outfit" only where the other reading could add no more than a note: never when it
       depends on the vivid-against-greyed comparison, the one test whose result can fail a colour here;
   V5  clear mistakes are caught: all beige, and chunky trainers with a suit, fail;
   V6  the verdict never promises more than it knows: "One fix away" says nothing fails once it is fixed,
       never that it becomes a good outfit. */
'use strict';
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'body', 'proportion', 'outfit']);
const E = window.VENGINE, D = window.VDATA, O = window.VOUTFIT, VC = window.VC;
const lch = (L, C, h) => VC.labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const pick = a => a[Math.floor(rnd() * a.length)];
const EYES = D.features.eyes.map(e => e.id);
const profile = o => ({ samples: { white: null, skin: lch(o.sL, Math.max(8, 28 - Math.abs(o.sL - 62) * 0.4), o.sh), hair: lch(o.hL, Math.min(25, o.hL * 0.4), 55), eyes: D.features.eyes.find(e => e.id === o.ey).hex },
  manual: { skin: true, hair: true, eyes: true }, named: {}, useWhite: true, hairStyle: o.hs, grey: 0, season: 'winter', redness: o.red, underEye: 'none',
  undertone: o.ut, clarity: o.cl, paleTest: null, eyeName: o.ey, measurements: {} });
const colourings = [];
// before a commit the first 25 colourings of the same seeded set, at release all 250 (tests/size.js)
const SIZE = require('./size'), N_COL = SIZE.n(25, 250);
for (let i = 0; i < N_COL; i++) {
  const p = profile({ sL: 25 + rnd() * 67, sh: 50 + rnd() * 14, hL: 6 + rnd() * 80, hs: pick(['none', 'short', 'short', 'long']), ey: pick(EYES),
    ut: pick([null, null, 'cool', 'warm', 'neutral']), cl: pick([null, null, 'soft', 'clear', 'neither']), red: pick(['none', 'none', 'mild', 'marked']) });
  colourings.push({ p, a: E.analyseProfile(p) });
}
const pc = (kind, hex, cloth, more) => Object.assign({ kind, hex, cloth, pat: { type: 'solid' } }, more || {});
const W = '#f7f6f2', NAVY = '#1d2a44', CHAR = '#3d4045', GREY = '#8e9196', LGREY = '#c9cbcd', LBLUE = '#c3d7ee', DBROWN = '#4a3326', BLACK = '#161616';
const OFF = ['hat', 'tie', 'scarf', 'mid', 'jacket', 'coat', 'square', 'boutonniere', 'socks', 'gloves'];
function judge(pieces, occasion, c) {
  const raw = { occasion: occasion || 'smart', acc: {} };
  OFF.forEach(k => { raw[k] = { on: false }; });
  Object.keys(pieces).forEach(k => { raw[k] = Object.assign({ on: true }, pieces[k]); });
  const checks = E.checkOutfit(O.engineOutfit(O.normOutfit(raw), c.p, h => h), c.a);
  return { checks, v: E.verdict(checks) };
}
const CLASSICS = {
  'navy suit, white shirt, burgundy tie': { shirt: pc('shirt', W, 'poplin'), tie: pc('tie', '#5e1f2c', 'silktwill'), jacket: pc('jacket', NAVY, 'worsted'), trousers: pc('trousers', NAVY, 'worsted'), shoes: pc('oxford', BLACK, 'calf') },
  'charcoal suit, light blue shirt, navy tie': { shirt: pc('shirt', LBLUE, 'poplin'), tie: pc('tie', NAVY, 'silktwill'), jacket: pc('jacket', CHAR, 'worsted'), trousers: pc('trousers', CHAR, 'worsted'), shoes: pc('oxford', BLACK, 'calf') },
  'navy blazer, white shirt, grey flannels': { shirt: pc('shirt', W, 'oxford'), jacket: pc('blazer', NAVY, 'hopsack'), trousers: pc('trousers', GREY, 'flannel'), shoes: pc('loafer', DBROWN, 'suede') },
  'navy crew over a white shirt': { shirt: pc('shirt', W, 'oxford'), mid: pc('crew', NAVY, 'lambswool'), trousers: pc('trousers', GREY, 'flannel'), shoes: pc('derby', DBROWN, 'suede') },
  'navy jacket, light grey knit, white shirt (Style Guide, rule 4)': { shirt: pc('shirt', W, 'poplin'), mid: pc('vneck', LGREY, 'merino'), jacket: pc('blazer', NAVY, 'hopsack'), trousers: pc('trousers', CHAR, 'flannel'), shoes: pc('derby', DBROWN, 'calf') }
};
const FIGHT = { shirt: pc('shirt', '#e07a2e', 'poplin'), tie: pc('tie', '#1f7a52', 'silktwill'), jacket: pc('blazer', '#5b2d7a', 'hopsack'), trousers: pc('trousers', CHAR, 'flannel'), shoes: pc('derby', DBROWN, 'calf') };
const CASUAL = { shirt: pc('shirt', LBLUE, 'oxford'), trousers: pc('trousers', '#c9bfa8', 'twill'), shoes: pc('trainer', W, 'calf') };
const BEIGE = { shirt: pc('shirt', '#d9c7a7', 'poplin'), jacket: pc('jacket', '#c8b28e', 'hopsack'), trousers: pc('trousers', '#cdbb97', 'twill'), shoes: pc('loafer', '#c4a57c', 'suede') };
const CHUNKY = { shirt: pc('shirt', W, 'poplin'), jacket: pc('jacket', NAVY, 'worsted'), trousers: pc('trousers', NAVY, 'worsted'), shoes: pc('chunky', W, 'canvas') };
const RUST = hex => ({ shirt: pc('shirt', W, 'oxford'), mid: pc('crew', hex, 'lambswool'), trousers: pc('trousers', GREY, 'flannel'), shoes: pc('derby', DBROWN, 'suede') });

const fails = {}; let n = 0;
const bad = (k, ex) => { (fails[k] = fails[k] || []).push(ex); };
const desc = c => 'skin L ' + Math.round(c.a.lab.skin[0]) + ', contrast ' + Math.round(c.a.contrast);
const MARKED = D.colours.filter(c => !E.freeColour(c.hex)).map(c => c.hex);
colourings.forEach(c => {
  Object.keys(CLASSICS).forEach(name => { n++; const r = judge(CLASSICS[name], 'smart', c); if (r.v.level !== 'good' && r.v.level !== 'ok') bad('V1', name + ': ' + r.v.title + ' (' + r.v.text + '; ' + desc(c) + ')'); });
  n++; { const r = judge(FIGHT, 'smart', c); if (r.v.level === 'good' || r.v.level === 'ok') bad('V2', r.v.title + ' (' + desc(c) + ')'); }
  n++; { const r = judge(CASUAL, 'casual', c); if (r.v.level !== 'good' && r.v.level !== 'ok') bad('V3', r.v.title + ': ' + r.v.text + ' (' + desc(c) + ')'); }
  // V4: every chromatic library colour the Palette marks "depends" at the face for this colouring, as a knit
  MARKED.filter(h => E.dependsAtFace(E.scoreColour(h, c.a))).forEach(dep => {
    n++; const s = E.scoreColour(dep, c.a), r = judge(RUST(dep), 'smart', c), f = r.checks.find(x => x.id === 'face');
    if (!f || !f.depOnly && !/Depends on a check/.test(f.text)) bad('V4', dep + ' knit: the Dresser does not say it depends (' + desc(c) + ')');
    else if (E.dependsFails(s) && r.v.level === 'good') bad('V4', dep + ' knit reads "Good outfit", though the vivid-against-greyed comparison could take it from the face (' + desc(c) + ')');
  });
  n++; { const r = judge(BEIGE, 'smart', c), r2 = judge(CHUNKY, 'smart', c); if (r.v.level !== 'fix' && r.v.level !== 'bad') bad('V5', 'all beige: ' + r.v.title + ' (' + desc(c) + ')'); if (r2.v.level !== 'fix' && r2.v.level !== 'bad') bad('V5', 'chunky trainers with a suit: ' + r2.v.title + ' (' + desc(c) + ')'); }
});
// V6: the verdict's own words
n++; { const v = E.verdict([{ id: 'shoes', score: 0.3, text: 'x.' }, { id: 'temp', score: 0.6, text: 'y.' }]); if (v.level !== 'fix' || /good outfit/i.test(v.text) || !/nothing fails/.test(v.text)) bad('V6', v.text); }

const NAMES = { V1: 'the classics never fail', V2: 'three colours that fight never read as working', V3: 'a standard casual outfit is not failed',
  V4: 'a colour marked "depends" is said to depend, and blocks "Good outfit" only where a test could fail it', V5: 'clear mistakes are caught', V6: '"One fix away" promises only that nothing fails' };
const broken = Object.keys(fails);
broken.forEach(k => { console.log('✗ ' + k + ' ' + NAMES[k] + ': ' + fails[k].length + ' case(s), e.g.'); fails[k].slice(0, 3).forEach(x => console.log('    ' + x)); });
console.log(broken.length ? 'verdicts: ' + broken.length + ' of 6 promises broken' : 'verdicts: the Dresser keeps its 6 promises (' + colourings.length + ' colourings, ' + n + ' checks' + SIZE.note([[N_COL, 250, 'colourings']]) + ')');
process.exit(broken.length ? 1 : 0);
