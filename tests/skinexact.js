/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the skin's range judged whole (1.41, engine.js exactSkin): node tests/skinexact.js. Exits 1 on failure.

   Since 1.41 a colour is judged against every hex colour of the skin's range: a word's on the page, a photo's in
   the background (js/skinworker.js). This checks the list and the marks against verify/skinall.js, which lists
   the range its own way (a fine grid for a word, a lattice in each cell for a photo):
     The range is every hex colour whose cell (the sRGB values that round to it) the range reaches: Valet and
     the check use that one definition, each its own way of deciding it.
     1. on random skin words (fast-check): Valet's list holds every colour the range surely reaches and none it
        cannot, and every colour's worst and best tier, and best in a small piece at the neck, are those over the
        whole range (where the grid settles them: nearly always);
     2. the worker reads only the profile's key: the face read from the key alone is the face read from the profile,
        including a summer photo with no paper of its own (skinWhite null, 1.44), with a mutation check;
     3. two photos (the demo, and a deep skin), settled as the page settles them: the same, against the check's
        lattice and search; only a cell within 0.002 of the radius may be listed one way by Valet and the other
        by the check, and those are counted;
     4. across CIEDE2000's jump (since 1.42): on a light skin whose range reaches the hue opposite its own, the
        cells within the radius only just across the jump, where the distance drops by about 0.3, are in Valet's
        list; each is checked by a lattice of 41 points a side. Until the fix the search could not cross it.
   fast-check is not part of Valet: install it once with (cd verify && npm install). Without it part 1 is skipped. */
'use strict';
const list = require('./list');
const path = require('path');
let fc;
for (const from of ['fast-check', path.join(__dirname, '..', 'verify', 'node_modules', 'fast-check')]) {
  try { fc = require(from); break; } catch (e) { /* try the next place */ }
}
if (!global.window) global.window = {};
const V = require(path.join(__dirname, '..', 'verify', 'skinall.js'));
const E = window.VENGINE, D = window.VDATA, VC = window.VC, PARAMS = E.PARAMS;
const seed = process.env.FC_SEED ? Number(process.env.FC_SEED) : 20261213, numRuns = Number(process.env.FC_RUNS_EXACT || require('./size').n(3, 24));   // skin words: the first 3 of the same seeded 24 before a commit, all at release (tests/size.js)
const fails = [];
const hexOfLch = (L, C, h) => VC.labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
const depths = D.features.skin.depths, tones = D.features.skin.tones;
const hairs = [D.demo.samples.hair, '#231a15', '#b08a5a', '#0e0c0b'];

/** A profile's check: no colour of the range missed, none outside it, the marks those of the whole range. */
function agrees(profile, where) {
  const r = V.checkProfile(profile), bad = [];
  if (r.missing) bad.push(r.missing + ' colours of the range missing from Valet\'s list');
  if (r.outside) bad.push(r.outside + ' colours in Valet\'s list outside the range');
  r.rows.forEach(x => { if (x.S.join() === x.R.join() && x.valet.join() !== x.S.join()) bad.push(x.colour + ': Valet ' + x.valet.join('/') + ', the range ' + x.S.join('/')); });
  if (bad.length) fails.push(where + ': ' + bad.length + ' differences: ' + list.first(bad, 4).join('; '));
  return { ok: !bad.length, r };
}
let words = 0, settledPairs = 0, pairs = 0;
// 1. skin words
if (fc) {
  const word = fc.tuple(fc.integer({ min: 0, max: depths.length - 1 }), fc.integer({ min: 0, max: tones.length - 1 }), fc.integer({ min: -30, max: 30 }), fc.constantFrom(...hairs)).map(([i, j, dl, h]) => {
    const dep = depths[i], tone = tones[j], L = Math.max(8, Math.min(95, dep.L + dl / 10));
    return { samples: { white: null, skin: hexOfLch(L, dep.C, PARAMS.neutralHue + tone.dh), hair: h, eyes: D.demo.samples.eyes }, manual: { skin: true }, named: { skin: { id: dep.id, tone: tone.id } }, useWhite: false, hairStyle: 'short' };
  });
  try {
    fc.assert(fc.property(word, pr => { words++; const x = agrees(pr, 'word ' + pr.samples.skin); x.r.rows.forEach(y => { pairs++; if (y.S.join() === y.R.join()) settledPairs++; }); return x.ok; }), { seed, numRuns });
  } catch (e) { fails.push('words: ' + String(e.message).split('\n').slice(0, 3).join(' ')); }
}
// 2. the key holds everything the face is read from. ownSummer: a summer photo with no sheet of paper of its own, so
// skinWhite null (no correction), where a missing skinWhite means the winter photo's paper (whiteFor); until 1.44
// the key left the null out and the background judged the range around #d7b3a7 instead of #d9b3a3
const ownSummer = Object.assign({}, D.demo, { season: 'summer', summer: { mode: 'own', samples: { skin: '#d9b3a3' } } });
const strip = a => JSON.stringify(Object.assign({}, a, { skinRange: null, skinAim: null, skinKey: null }));
[D.demo, Object.assign({}, D.demo, { season: 'summer', redness: 'marked', underEye: 'deep', clarity: 'soft', paleTest: 'blends' }),
  { samples: { skin: '#5b3a29', hair: '#1c1614', eyes: '#2a1c14' }, manual: { skin: true, hair: true, eyes: true }, named: {}, hairStyle: 'none', outfit: { x: 1 }, wardrobe: [1] },
  ownSummer].forEach((pr, i) => {
  const p = E.seasonProfile(pr);
  if (strip(E.analyseProfile(JSON.parse(E.exactSkin.key(p)))) !== strip(E.analyseProfile(p))) fails.push('profile ' + i + ': the face read from its key differs from the face read from the profile');
});
// the mutation check: the key as it was until 1.44, which left out skinWhite when null, must fail on the own summer photo
{
  const p = E.seasonProfile(ownSummer), old = JSON.parse(E.exactSkin.key(p));
  if (old.skinWhite !== null) fails.push('the own summer photo no longer has skinWhite null; part 2 needs another case');
  delete old.skinWhite;
  if (strip(E.analyseProfile(old)) === strip(E.analyseProfile(p))) fails.push('the mutation check: the key without its null skinWhite still gives the same face; part 2 would not catch it');
}
// 3. photos, settled
const deep = { samples: { white: null, skin: hexOfLch(32, 16, PARAMS.neutralHue + 4), hair: '#0e0c0b', eyes: '#2a1c14' }, manual: {}, named: {}, useWhite: false, hairStyle: 'short' };
const photos = [['the demo', D.demo], ['a deep skin', deep]];
let cells = 0, edge = 0;
photos.forEach(([n, pr]) => { const x = agrees(pr, n); cells += x.r.cells; edge += x.r.edge; });
// 4. across the jump: the 8 cells verify/skinall.js found missing at radius 10.2 on this test-grid skin
const light = { samples: { white: null, skin: '#ebd9d2', hair: D.demo.samples.hair, eyes: D.demo.samples.eyes }, manual: {}, named: {}, useWhite: false, hairStyle: 'short' };
const jumpCells = ['#dee3e5', '#dfe4e6', '#e0e5e7', '#e1e6e8', '#d4d9db', '#d3d8da', '#d2d7d9', '#d1d6d8'];
{
  const lab = E.analyseProfile(light).skinAim.regions.find(r => r.kind === 'photo').lab, listed = new Set(E.exactSkin.cells(light));
  jumpCells.forEach(h => {
    const c = VC.hexToRgb(h), N = 40; let m = Infinity;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let k = 0; k <= N; k++) m = Math.min(m, VC.deltaE2000(lab, VC.rgbToLab([c[0] - 0.5 + i / N, c[1] - 0.5 + j / N, c[2] - 0.5 + k / N])));
    if (!(m < PARAMS.photoSkinErr)) fails.push('the jump: ' + h + ' no longer within the radius (' + m.toFixed(3) + '); the test needs other cells');
    else if (!listed.has(h)) fails.push('the jump: ' + h + ' is within ' + m.toFixed(3) + ' of the reading but missing from Valet\'s list');
  });
}
if (fails.length) { console.log('skinexact: ' + fails.length + ' problem(s)'); fails.forEach(f => console.log('  ' + f)); process.exit(1); }
console.log('skinexact: the range judged whole agrees with verify/skinall.js (' + (fc ? words + ' skin words, fast-check, seed ' + seed + ', ' + settledPairs + ' of ' + pairs + ' marks settled by the grid; ' : 'words SKIPPED, no fast-check; ') + '4 profiles read from their key (the mutation check fails as it should); 2 photos, ' + cells + ' colours, ' + edge + ' within 0.002 of the radius listed one way by Valet and the other by the check; ' + jumpCells.length + ' cells across CIEDE2000\'s jump listed' + (fc && !process.env.FC_RUNS_EXACT ? require('./size').note([[numRuns, 24, 'skin words']]) : '') + ')');
