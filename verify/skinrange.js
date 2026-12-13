/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — does "your exact skin" (tierSkin and tierSkinBest in scoreColour, js/engine.js) find the worst
   and the best tier over the whole skin range, or only over the points it samples? Until 1.38 those were
   skinRangeOf's (8 for a skin word, 14 for a photo), which missed 607 of 23,616 skins and colours; since
   1.38 also the contrast's turns and the points aimed at each colour (skinPointsFor), which --proposal
   prototyped here. For a grid of skins, as words and as photos, and every colour in the library,
   this samples each range densely, re-reads the face at each point the way Valet does (analyseProfile
   with _skinVariant), and compares the tiers.

   The range, as skinRangeOf describes it:
     word   lightness ± skinDoubtL and hue ± skinToneDoubt, with the ladder's change of chroma: a
            rectangle in (lightness step, hue step), of which Valet takes the 8 edges and corners.
            Sampled here on a WORD_N × WORD_N grid.
     photo  every colour within ΔE2000 photoSkinErr of the reading, the features moving with it: a
            solid, of which Valet takes 14 points on its surface. Sampled here on a PHOTO_N³ lattice over
            its bounding box (the points inside it), plus SURFACE_N directions on its surface.
   Valet's own points are included, so the dense worst is never better than Valet's, nor the dense best worse.

   Rounding. Valet re-reads the face at a point through an 8-bit colour value (analyseProfile clips the point to
   the screen's gamut and rounds it to a hex colour), which moves it by a median 0.23 ΔE2000 and, where the point
   is out of gamut, by up to 15. A photo point is kept here only if the skin Valet re-reads there is still within
   photoSkinErr of the reading, and a word point only if its lightness and hue steps are still within the rectangle:
   a skin a person could enter, inside the range. A point on the edge backs off toward the reading in steps of 1%
   until its rounded point is inside. Valet's own points are not filtered (they are its, rounded or not); a point of
   Valet's outside the range can only make it more cautious, which this check does not count.

   Photo profiles here have no skin word picked (a word that differs adds its own range; not covered).

   Run: node verify/skinrange.js [--json file] [--proposal]      Exits 1 if any tier differs. Changes nothing in Valet.
   With --proposal, "Valet's" tiers are those the fix proposed below would give (a prototype, in this file only). */
'use strict';
const path = require('path'), fs = require('fs');
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, VC = window.VC, P = E.PARAMS;

const WORD_N = Number(process.env.WORD_N || 41), PHOTO_N = Number(process.env.PHOTO_N || 13), SURFACE_N = Number(process.env.SURFACE_N || 300);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- the range, as skinRangeOf builds it (copied, and checked against Valet's own points) ---------- */
function skinDoubtL(L) { const d = P.skinDoubtL; return d.light + (d.deep - d.light) * clamp((d.lightL - L) / (d.lightL - d.deepL), 0, 1); }
function ladderC(L) {
  const d = D.features.skin.depths;
  if (L >= d[0].L) return d[0].C;
  for (let i = 1; i < d.length; i++) if (L >= d[i].L) return d[i].C + (d[i - 1].C - d[i].C) * (L - d[i].L) / (d[i - 1].L - d[i].L);
  return d[d.length - 1].C;
}
/** The word range's point at lightness step dl and hue step dh (degrees), as wordRange makes its 8. */
function wordPoint(lab, dl, dh) {
  const lch = VC.labToLch(lab), h = (lch[2] + dh) * Math.PI / 180, L = clamp(lab[0] + dl, 1, 99), C = Math.max(0, lch[1] + ladderC(L) - ladderC(lab[0]));
  return { lab: [L, C * Math.cos(h), C * Math.sin(h)] };
}
/** The step along a unit direction to ΔE2000 photoSkinErr, found as skinRangeOf finds it. */
function radius(skin, dir) {
  let lo = 0, hi = 40;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (VC.deltaE2000(skin, [skin[0] + dir[0] * m, skin[1] + dir[1] * m, skin[2] + dir[2] * m]) < P.photoSkinErr) lo = m; else hi = m;
  }
  return lo;
}
const photoPoint = (skin, s) => ({ lab: [skin[0] + s[0], skin[1] + s[1], skin[2] + s[2]], shift: s });

function wordDense(lab) {
  const d = skinDoubtL(lab[0]), t = P.skinToneDoubt, out = [];
  for (let i = 0; i < WORD_N; i++) for (let j = 0; j < WORD_N; j++) {
    const dl = -d + 2 * d * i / (WORD_N - 1), dh = -t + 2 * t * j / (WORD_N - 1);
    if (!(dl || dh)) continue;
    // back off toward the reading until the point, rounded as Valet re-reads it, is inside the rectangle
    let f = 1;
    for (; f > 0.5; f -= 0.01) { const p = wordPoint(lab, dl * f, dh * f); if (!wordOutside(lab, rounded(p.lab))) break; dropped.word++; }
    if (f > 0.5) out.push(Object.assign(wordPoint(lab, dl * f, dh * f), { at: [dl * f, dh * f] }));
  }
  return out;
}
function photoDense(skin) {
  const out = [], dirs = [];
  // surface: a Fibonacci sphere of directions
  for (let i = 0; i < SURFACE_N; i++) {
    const z = 1 - 2 * (i + 0.5) / SURFACE_N, r = Math.sqrt(1 - z * z), a = i * Math.PI * (3 - Math.sqrt(5));
    dirs.push([z, r * Math.cos(a), r * Math.sin(a)]);   // lightness first
  }
  const box = [0, 0, 0];
  dirs.forEach(dir => {
    const m = radius(skin, dir); dir.forEach((v, k) => { box[k] = Math.max(box[k], Math.abs(v * m) * 1.05); });
    // back off until the point, rounded as Valet re-reads it, is inside the range
    for (let f = 1; f > 0.5; f -= 0.01) { const p = photoPoint(skin, dir.map(v => v * m * f)); if (inRange(skin, p)) { out.push(p); break; } dropped.photo++; }
  });
  // inside: the lattice over the bounding box, kept where it is within photoSkinErr, before and after rounding
  for (let i = 0; i < PHOTO_N; i++) for (let j = 0; j < PHOTO_N; j++) for (let k = 0; k < PHOTO_N; k++) {
    const s = [i, j, k].map((v, n) => -box[n] + 2 * box[n] * v / (PHOTO_N - 1));
    if (!(s[0] || s[1] || s[2]) || VC.deltaE2000(skin, [skin[0] + s[0], skin[1] + s[1], skin[2] + s[2]]) >= P.photoSkinErr) continue;
    const p = photoPoint(skin, s);
    if (inRange(skin, p)) out.push(p); else dropped.photo++;
  }
  return out;
}
/** The skin as Valet re-reads it at a point: clipped to the screen's gamut and rounded to a hex colour (analyseProfile). */
const rounded = lab => VC.hexToLab(VC.labToHex([clamp(lab[0], 0, 100), lab[1], lab[2]]));
/** A photo point is in the range if the skin Valet re-reads there is within photoSkinErr of the reading. */
const inRange = (skin, p) => VC.deltaE2000(skin, rounded(p.lab)) < P.photoSkinErr;
/** A word point rounds outside its rectangle if the re-read skin's lightness or hue step leaves it. */
function wordOutside(lab, at) {
  const a = VC.labToLch(lab), b = VC.labToLch(at), dh = ((b[2] - a[2] + 540) % 360) - 180;
  return Math.abs(at[0] - lab[0]) > skinDoubtL(lab[0]) + 1e-9 || Math.abs(dh) > P.skinToneDoubt + 1e-9;
}
const dropped = { word: 0, photo: 0 };

/* ---------- --proposal: what a fix would add to skinRangeOf (a prototype here, not Valet's code) ----------
   For each colour, the range's point nearest the colour and the one farthest from it (the merge rule's worst
   and best, as it grows with the distance from colour to skin); and once per face, the points where the face
   read there crosses a contrast threshold (contrastMedium, the middle of the band, contrastHigh), where the
   ceiling turns, so a score that dips between two of Valet's points is caught at the dip. */
const PROPOSAL = process.argv.some(a => a.startsWith('--proposal'));
// --proposal=grid: a denser fixed set only (words 9 × 9; photos 26 directions at the full and at half the
// radius); --proposal=aimed: the colour's nearest and farthest points and the contrast turns only; --proposal: both
const PROP = (process.argv.find(a => a.startsWith('--proposal')) || '').split('=')[1] || 'both';
function fixedPoints(kind, skin) {
  if (kind === 'word') {
    const d = skinDoubtL(skin[0]), t = P.skinToneDoubt, out = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if (i !== 4 || j !== 4) out.push(wordPoint(skin, -d + d * i / 4, -t + t * j / 4));
    return out;
  }
  const out = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (!x && !y && !z) continue;
    const m = Math.hypot(x, y, z), dir = [x / m, y / m, z / m], r = radius(skin, dir);
    [1, 0.5].forEach(f => out.push(photoPoint(skin, dir.map(v => v * r * f))));
  }
  return out;
}
function patternSearch(f, x0, lo, hi, step0) {   // minimise f in a box, by steps along each axis that halve
  let x = x0.slice(), fx = f(x), step = step0.slice();
  for (let it = 0; it < 12; it++) {
    let moved = true;
    while (moved) {
      moved = false;
      for (let k = 0; k < x.length; k++) for (const sg of [-1, 1]) {
        const y = x.slice(); y[k] = clamp(y[k] + sg * step[k], lo[k], hi[k]);
        const fy = f(y);
        if (fy < fx - 1e-12) { x = y; fx = fy; moved = true; }
      }
    }
    step = step.map(v => v / 2);
  }
  return x;
}
function colourPoints(kind, skin, cl) {
  if (kind === 'word') {
    const d = skinDoubtL(skin[0]), t = P.skinToneDoubt, at = x => wordPoint(skin, x[0], x[1]);
    const out = [];
    for (const sg of [1, -1]) {
      const f = x => sg * VC.deltaE2000(cl, at(x).lab);
      let best = null, fb = Infinity;   // start from the best of a 9 × 9 grid, so a far local minimum is not taken
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = [-d + d * i / 4, -t + t * j / 4], fx = f(x); if (fx < fb) { fb = fx; best = x; } }
      const x = patternSearch(f, best, [-d, -t], [d, t], [d / 4, t / 4]);
      out.push(Object.assign(at(x), { at: x }));
    }
    return out;
  }
  // a photo: inside the range the nearest point is the colour itself; else on the surface, near the colour's direction
  const out = [], to = [0, 1, 2].map(i => cl[i] - skin[i]), n = Math.hypot(...to) || 1;
  if (VC.deltaE2000(skin, cl) < P.photoSkinErr) out.push(photoPoint(skin, to));
  const surf = u => { const m = Math.hypot(...u) || 1, dir = u.map(v => v / m), r = radius(skin, dir); return dir.map(v => v * r); };
  for (const sg of [1, -1]) {
    const f = u => sg * VC.deltaE2000(cl, photoPoint(skin, surf(u)).lab);
    const u = patternSearch(f, to.map(v => sg * v / n), [-1, -1, -1], [1, 1, 1], [0.25, 0.25, 0.25]);
    out.push(photoPoint(skin, surf(u)));
  }
  return out;
}
function contrastPoints(pr, skin) {
  const out = [], T = [P.contrastMedium, (P.contrastMedium + P.contrastHigh) / 2, P.contrastHigh];
  const d = pr.kind === 'word' ? skinDoubtL(skin[0]) : radius(skin, [1, 0, 0]), dr = pr.kind === 'word' ? null : radius(skin, [-1, 0, 0]);
  const at = x => pr.kind === 'word' ? wordPoint(skin, x, 0) : photoPoint(skin, [x, 0, 0]);
  const c = x => E.analyseProfile(Object.assign({}, pr.profile, { _skinVariant: at(x) })).contrast;
  const lo = pr.kind === 'word' ? -d : -dr, N = 24, xs = [], cs = [];
  for (let i = 0; i <= N; i++) { xs.push(lo + (d - lo) * i / N); cs.push(c(xs[i])); }
  for (let i = 0; i < N; i++) T.forEach(th => {
    if ((cs[i] - th) * (cs[i + 1] - th) > 0) return;
    let a = xs[i], b = xs[i + 1];
    for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if ((c(a) - th) * (c(m) - th) <= 0) b = m; else a = m; }
    [a, b].forEach(x => out.push(at(x)));   // both sides of the turn
  });
  return out;
}

/* ---------- the skins ---------- */
const demo = D.demo, hairs = { 'demo hair': demo.samples.hair, 'dark hair': '#231a15' };
const H0 = P.neutralHue;
function lchHex(L, C, h) { const r = h * Math.PI / 180; return VC.labToHex([L, C * Math.cos(r), C * Math.sin(r)]); }
const profiles = [];
Object.keys(hairs).forEach(hn => {
  D.features.skin.depths.forEach(dep => D.features.skin.tones.forEach(tone => {
    const hex = lchHex(dep.L, dep.C, H0 + tone.dh);
    profiles.push({ name: 'word ' + dep.id + '/' + tone.id + ', ' + hn, kind: 'word',
      profile: { samples: { white: null, skin: hex, hair: hairs[hn], eyes: demo.samples.eyes }, manual: { skin: true }, named: { skin: { id: dep.id, tone: tone.id } }, useWhite: false, hairStyle: 'short' } });
  }));
  for (let L = 20; L <= 92; L += 4) [-7, 0, 7].forEach(dh => [-5, 5].forEach(dc => {
    const hex = lchHex(L, Math.max(2, ladderC(L) + dc), H0 + dh);
    profiles.push({ name: 'photo ' + hex + ' (L ' + L + ', hue ' + (H0 + dh) + ', C ladder' + (dc > 0 ? '+' : '') + dc + '), ' + hn, kind: 'photo',
      profile: { samples: { white: null, skin: hex, hair: hairs[hn], eyes: demo.samples.eyes }, manual: {}, named: {}, useWhite: false, hairStyle: 'short' } });
  }));
});

/* How close a colour's tier is to turning at a point: the distance of its score from tier1Score and tier2Score,
   and of its weakest counted rule from tier1Floor and tier2Floor (tierOf in js/engine.js). A difference found
   within the rounding of a colour value (a skin read through a hex colour moves by up to about 0.5 ΔE2000,
   a rule's score by up to about 0.005) is a knife edge, not a point the sample missed by much. */
function edgeOf(sv) {
  const counted = sv.rules.filter(r => ['contrast', 'merge', 'chroma', 'temp', 'red'].includes(r.id)).map(r => r.score);
  const wk = Math.min(1, ...counted);
  return Math.min(...[P.tier1Score, P.tier2Score].map(t => Math.abs(sv.score - t)), ...[P.tier1Floor, P.tier2Floor].map(t => Math.abs(wk - t)));
}
const KNIFE = 0.005;

/* ---------- compare ---------- */
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
const diffs = [];
let pairs = 0, points = 0, rangeChecked = 0;
const t0 = Date.now();
profiles.forEach(pr => {
  const a = E.analyseProfile(pr.profile), skin = a.lab.skin;
  if (!a.skinRange || a.skinFrom !== { word: 'words', photo: 'photo' }[pr.kind]) throw new Error(pr.name + ': read as ' + a.skinFrom);
  // Valet's own points, as skinRangeOf made them, and the check that the copy above builds the same range
  const valetPts = pr.kind === 'word'
    ? [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [i, j])).filter(([i, j]) => i || j).map(([i, j]) => wordPoint(skin, i * skinDoubtL(skin[0]), j * P.skinToneDoubt))
    : null;
  if (valetPts) {
    // the variant profiles keep no lab of their own, so compare what Valet read at each: its skin
    // (since 1.38 skinRange goes on with the points where the contrast turns; the first 8 are skinRangeOf's)
    const theirs = a.skinRange.slice(0, 8).map(v => v.lab.skin), mine = valetPts.map(v => VC.hexToLab(VC.labToHex([clamp(v.lab[0], 0, 100), v.lab[1], v.lab[2]])));
    if (theirs.length !== mine.length || !theirs.every((x, i) => near(x, mine[i]))) throw new Error(pr.name + ': the copied word range does not match skinRangeOf');
    rangeChecked++;
  }
  const dense = (pr.kind === 'word' ? wordDense(skin) : photoDense(skin)).map(v => ({ v, a: E.analyseProfile(Object.assign({}, pr.profile, { _skinVariant: v })) }));
  points += dense.length;
  if (dense.some(d => pr.kind === 'word' ? wordOutside(skin, d.a.lab.skin) : VC.deltaE2000(skin, d.a.lab.skin) >= P.photoSkinErr)) throw new Error(pr.name + ': a dense point lies outside the range');
  const turns = !PROPOSAL ? [] : (PROP !== 'grid' ? contrastPoints(pr, skin) : []).concat(PROP !== 'aimed' ? fixedPoints(pr.kind, skin) : [])
    .map(v => E.analyseProfile(Object.assign({}, pr.profile, { _skinVariant: v })));
  D.colours.forEach(col => {
    pairs++;
    const s = Object.assign({}, E.scoreColour(col.hex, a));
    if (PROPOSAL) turns.concat((PROP === 'grid' ? [] : colourPoints(pr.kind, skin, VC.hexToLab(col.hex))).map(v => E.analyseProfile(Object.assign({}, pr.profile, { _skinVariant: v })))).forEach(av => {
      const t = E.scoreColour(col.hex, av).tier;
      s.tierSkin = Math.max(s.tierSkin, t); s.tierSkinBest = Math.min(s.tierSkinBest, t);
    });
    let worst = s.tierSkin, best = s.tierSkinBest, wAt = null, bAt = null;
    dense.forEach(d => {
      const t = E.scoreColour(col.hex, d.a).tier;
      if (t > worst) { worst = t; wAt = d; }
      if (t < best) { best = t; bAt = d; }
    });
    const add = (which, valet, densely, d) => {
      const v = d.v, at = d.a.lab.skin, sv = E.scoreColour(col.hex, d.a), cl = VC.hexToLab(col.hex);
      // what moved the tier there: the rule whose score moved most from the reading, down for the worst tier and
      // up for the best (a rule not listed scores 1), its side, and whether the face itself read differently
      const sc = rs => { const o = {}; rs.forEach(r => { o[r.id + (r.side ? ' (' + r.side + ')' : '')] = Math.min(o[r.id] == null ? 1 : o[r.id], r.score); }); return o; };
      const r0 = sc(s.rules), r1 = sc(sv.rules), dir = which[0] === 'w' ? -1 : 1;
      const weak = Object.keys(Object.assign({}, r0, r1)).map(id => ({ id, d: ((r1[id] == null ? 1 : r1[id]) - (r0[id] == null ? 1 : r0[id])) * dir, score: r1[id] == null ? 1 : r1[id] }))
        .sort((x, y) => y.d - x.d)[0] || { id: '-', score: 1, d: 0 };
      const toward = [0, 1, 2].map(i => at[i] - skin[i]), tc = [0, 1, 2].map(i => cl[i] - skin[i]);
      const cos = toward.reduce((s2, x, i) => s2 + x * tc[i], 0) / (Math.hypot(...toward) * Math.hypot(...tc) || 1);
      const levels = ['contrastLevel', 'chromaLevel', 'tempLevel', 'confidence'].filter(k => d.a[k] !== a[k]).map(k => k + ' ' + a[k] + '→' + d.a[k]);
      diffs.push({ skin: pr.name, kind: pr.kind, colour: col.name, hex: col.hex, which, tierRead: s.tier, valet, dense: densely,
        skinRead: skin.map(x => +x.toFixed(3)), skinAt: at.map(x => +x.toFixed(3)), dE: +VC.deltaE2000(skin, at).toFixed(2),
        step: v.at || v.shift, moved: weak.id + ' ' + (r0[weak.id] == null ? 1 : r0[weak.id]).toFixed(3) + '→' + weak.score.toFixed(3),
        towardColour: +cos.toFixed(2), contrast: [+a.contrast.toFixed(2), +d.a.contrast.toFixed(2)], levels, edge: +edgeOf(sv).toFixed(4) });
    };
    if (worst !== s.tierSkin) add('worst (tierSkin)', s.tierSkin, worst, wAt);
    if (best !== s.tierSkinBest) add('best (tierSkinBest)', s.tierSkinBest, best, bAt);
  });
});

/* ---------- report ---------- */
const kinds = ['word', 'photo'];
console.log('skins: ' + profiles.length + ' (' + kinds.map(k => profiles.filter(p => p.kind === k).length + ' ' + k).join(', ') + '); colours: ' + D.colours.length +
  '; skin-colour pairs: ' + pairs + '; dense points: ' + points + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + 's)');
if (PROPOSAL) console.log('--proposal=' + PROP + ': Valet\'s points plus ' + { grid: 'a denser fixed set', aimed: 'each colour\'s nearest and farthest points and the contrast turns', both: 'a denser fixed set, each colour\'s nearest and farthest points and the contrast turns' }[PROP]);
console.log('word ranges built here equal skinRangeOf\'s 8 points: ' + rangeChecked + ' of ' + profiles.filter(p => p.kind === 'word').length);
console.log('points moved or left out because the skin Valet re-reads there, rounded to a hex colour, lies outside the range: ' + dropped.word + ' word, ' + dropped.photo + ' photo');
kinds.forEach(k => {
  const d = diffs.filter(x => x.kind === k), pr = new Set(d.map(x => x.skin + '|' + x.colour));
  console.log(k + ': ' + pr.size + ' skin-colour pairs differ (' + d.filter(x => x.which[0] === 'w').length + ' in the worst tier, ' + d.filter(x => x.which[0] === 'b').length + ' in the best; ' +
    d.filter(x => x.edge < KNIFE).length + ' of them within ' + KNIFE + ' of a tier threshold at the point that differs)');
});
// a colour whose worst tier, as Valet finds it, is its tier as read carries no "depends on your exact skin" mark;
// if the dense worst is worse, the mark was due and is missing
const unmarked = new Set(diffs.filter(x => x.which[0] === 'w' && x.valet === x.tierRead && x.dense > x.tierRead).map(x => x.skin + '|' + x.colour));
console.log('"depends on your exact skin" missing (Valet\'s worst tier is the tier as read, the dense worst is worse): ' + unmarked.size + ' skin-colour pairs');
if (diffs.length) {
  const order = diffs.slice().sort((x, y) => Math.abs(y.dense - y.valet) - Math.abs(x.dense - x.valet) || x.dE - y.dE);
  const small = diffs.slice().sort((x, y) => x.dE - y.dE)[0];
  console.log('\nsmallest example (the point that differs nearest the skin as read):');
  console.log('  ' + JSON.stringify(small));
  // what decided the differing tier, counted
  const by = {};
  diffs.forEach(x => { const k = x.which.split(' ')[0] + ': ' + x.moved.replace(/ [\d.→]+$/, '') + (x.levels.length ? ', face re-read (' + x.levels.map(l => l.split(' ')[0]).join(', ') + ')' : ''); by[k] = (by[k] || 0) + 1; });
  console.log('\nthe rule that moved most between the reading and the point that differs (count):');
  Object.keys(by).sort((p, q) => by[q] - by[p]).forEach(k => console.log('  ' + by[k] + '  ' + k));
  console.log('\nevery difference (skin | colour | which | tier as read | Valet | dense | ΔE2000 from the reading | rule that moved most there | toward the colour (cos) | contrast read→there | levels changed | distance to a tier threshold there):');
  order.forEach(x => console.log('  ' + [x.skin, x.colour + ' ' + x.hex, x.which, x.tierRead, x.valet, x.dense, x.dE, x.moved, x.towardColour, x.contrast.join('→'), x.levels.join('; ') || '-', x.edge].join(' | ')));
}
const j = process.argv.indexOf('--json');
if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify(diffs, null, 1));
process.exit(diffs.length ? 1 : 0);
