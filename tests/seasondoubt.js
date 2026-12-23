/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — a summer or autumn skin worked out from winter keeps winter's doubt (1.45): node tests/seasondoubt.js
   [--profile file.json ...] [--all]. Exits 1 on failure.

   1. "Same as winter": in summer and autumn every tier and mark equals winter's, for every profile of the grid
      (verify/skins.js: 288), the demo and any --profile given. Compared for every library colour: the whole result
      of scoreColour (tier, the tier against the skin's range at its worst and best, the accent tiers, where the
      worst falls, every rule score), and the face as read (analyseProfile) apart from the season, the record of
      where the skin came from (tanFrom) and the key both are part of. A photo's range is judged here at its
      points (skinPointsFor, as the page does before the background has judged it whole). At release three
      photo ranges are also judged whole (exactSkin), in winter, summer and autumn, and compared:
        - the demo: the only photo with a sheet of paper (the grid's 228 photos have none), so it covers a skin
          corrected by its paper, and the paper setting a worked-out skin must keep or drop;
        - the lightest and the deepest grid photo (L* 92 and 20): the ends of the lightness ladder, where the
          ranges differ most in shape (the light one reaches the hue opposite its own, across CIEDE2000's jump;
          the deep one is cut by black), and both photos without paper.
      Why only three: a range judged whole took 22, 14 and 12 s on these three (one core, 1.45), so about 2.4 min
      for three seasons; all 229 photos would take about 2.5 hours. --all judges every photo range whole (the
      grid's, the demo and any --profile), for a full check by hand.
   2. An estimate (a light tan, autumn's half) is judged as the winter skin is: from a photo when winter's was read
      from one, with a range made of the same kinds of region; as a word otherwise.
   The mutation check: with 1.44's handling put back (a worked-out skin counted as set by hand, its word dropped),
   both checks must fail on the grid's photo skins, so they guard the change and are not a formality. */
'use strict';
const list = require('./list');
const path = require('path'), fs = require('fs');
if (!global.window) global.window = {};
require(path.join(__dirname, 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA, size = require('./size');
const { skins } = require(path.join(__dirname, '..', 'verify', 'skins'));

const files = [], all = process.argv.indexOf('--all') >= 0;
for (let i = 2; i < process.argv.length; i++) if (process.argv[i] === '--profile') files.push(process.argv[++i]);

// the grid in a fixed shuffled order (words and photos mixed), so a sample is the start of the whole set
function seeded(list) {
  let x = 20261219;
  const rnd = function () { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}
const grid = seeded(skins());
const n = size.n(60, grid.length);
const profiles = [{ name: 'demo', profile: D.demo }].concat(files.map(function (f, i) { return { name: 'profile ' + (i + 1), profile: JSON.parse(fs.readFileSync(f, 'utf8')) }; }))
  .concat(grid.slice(0, n));

const LEAVE = { season: 1, tanFrom: 1, skinKey: 1 };
// the face as read, without what is meant to differ between seasons
function bare(v) {
  if (Array.isArray(v)) return v.map(bare);
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(function (k) { if (!LEAVE[k] && v[k] !== undefined) o[k] = bare(v[k]); }); return o; }
  return v;
}
const withMode = function (st, mode) { return Object.assign({}, st, { summer: { mode: mode, samples: {}, manual: {}, named: {} } }); };

/** The differences "same as winter" makes, and the estimates judged otherwise than winter, under a seasonProfile. */
function check(seasonProfile, list, whole) {
  const out = { same: [], est: [] };
  list.forEach(function (x) {
    const st = withMode(x.profile, 'same'), w = seasonProfile(st, 'winter'), aw = E.analyseProfile(w);
    if (!aw) return;
    const tw = whole && aw.skinFrom === 'photo' ? JSON.stringify(E.exactSkin.tiers(w)) : null;
    const sw = JSON.stringify(bare(aw)), cw = D.colours.map(function (c) { return JSON.stringify(E.scoreColour(c.hex, aw)); });
    ['summer', 'autumn'].forEach(function (season) {
      const p = seasonProfile(st, season), a = E.analyseProfile(p);
      if (JSON.stringify(bare(a)) !== sw) out.same.push(x.name + ', ' + season + ': the face as read differs');
      D.colours.forEach(function (c, i) {
        if (JSON.stringify(E.scoreColour(c.hex, a)) !== cw[i]) out.same.push(x.name + ', ' + season + ', ' + c.name + ': ' + E.scoreColour(c.hex, a).tierSkin + ' against ' + JSON.parse(cw[i]).tierSkin);
      });
      if (tw !== null && JSON.stringify(E.exactSkin.tiers(p)) !== tw) out.same.push(x.name + ', ' + season + ': the range judged whole differs');
      const e = E.analyseProfile(seasonProfile(withMode(x.profile, 'estimate'), season));
      const kinds = function (r) { return r.skinAim.regions.map(function (g) { return g.kind; }).join('+'); };
      if (e.skinFrom !== aw.skinFrom || kinds(e) !== kinds(aw)) out.est.push(x.name + ', ' + season + ': estimate judged from ' + e.skinFrom + ' (' + kinds(e) + '), winter from ' + aw.skinFrom + ' (' + kinds(aw) + ')');
    });
  });
  return out;
}

// 1.44's handling, for the mutation check: a worked-out skin counted as set by hand, its word dropped
function old(st, season) {
  const p = E.seasonProfile(st, season);
  if (season === 'winter' || season === 'spring') return p;
  const a = E.analyseProfile(p), q = Object.assign({}, p, { samples: Object.assign({}, p.samples), manual: Object.assign({}, p.manual, { skin: true }), named: Object.assign({}, p.named) });
  q.samples.skin = a.hex.skin; delete q.named.skin;
  return q;
}

const problems = [], t0 = Date.now();
const r = check(E.seasonProfile, profiles, false);
r.same.forEach(function (s) { problems.push('same as winter: ' + s); });
r.est.forEach(function (s) { problems.push('estimate: ' + s); });
// the ranges judged whole: the three above at release, every photo with --all
const photos = grid.filter(function (g) { return g.kind === 'photo'; });
const lightOf = function (g) { return window.VC.hexToLab(g.profile.samples.skin)[0]; };
const ends = photos.length ? [photos.reduce(function (a, b) { return lightOf(b) > lightOf(a) ? b : a; }), photos.reduce(function (a, b) { return lightOf(b) < lightOf(a) ? b : a; })] : [];
const wholeSet = all ? [{ name: 'demo', profile: D.demo }].concat(files.map(function (f, i) { return { name: 'profile ' + (i + 1), profile: JSON.parse(fs.readFileSync(f, 'utf8')) }; }), photos)
  : size.release ? [{ name: 'demo', profile: D.demo }].concat(ends) : [];
const tw0 = Date.now();
check(E.seasonProfile, wholeSet, true).same.forEach(function (s) { problems.push('same as winter, whole: ' + s); });
const wholeS = Math.round((Date.now() - tw0) / 1000);
// the mutation check, on the first ten photo skins of the set
const mut = check(old, grid.filter(function (g) { return g.kind === 'photo'; }).slice(0, 10), false);
if (!mut.same.length) problems.push('mutation check: 1.44\'s handling put back, "same as winter" still matched winter: the check guards nothing');
if (!mut.est.length) problems.push('mutation check: 1.44\'s handling put back, every estimate was still judged as its winter skin');

if (problems.length) { list.show('seasondoubt.js: ' + problems.length + ' problem(s): ' + r.same.length + ' on "same as winter", ' + r.est.length + ' on the estimates, ' + (problems.length - r.same.length - r.est.length) + ' other', problems, 40); process.exit(1); }
console.log('seasondoubt.js: "same as winter" equals winter in summer and autumn for ' + profiles.length + ' profiles × ' + D.colours.length +
  ' colours, every estimate judged as its winter skin' + (wholeSet.length ? ', ' + wholeSet.length + ' range' + (wholeSet.length > 1 ? 's' : '') + ' judged whole in three seasons (' + wholeS + ' s)' : '') +
  '; the mutation check fails as it should (' + mut.same.length + ' and ' + mut.est.length + ' differences); ' + Math.round((Date.now() - t0) / 1000) + ' s' +
  size.note([[n, grid.length, 'grid profiles'], [wholeSet.length, 3, 'ranges judged whole']]));
