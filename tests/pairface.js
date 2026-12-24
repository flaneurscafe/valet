/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the colour near the face What goes together opens on (js/study.js, newPick, keepPick, faceFor; 1.48).
   One case for each line of the rule, on the demo and a photo of the grid:
     1. with nothing chosen, the first of the core palette, worked out again after every change;
     2. a colour chosen by hand is kept through an edit and a season switch while the palette has it;
     3. once the palette loses it, back to the automatic pick, and it does not come back by itself;
     4. when the whole profile is replaced, a chosen colour is dropped;
     5. a colour put near the face in the study is followed;
     6. the end of the background skin check is a change like any other.
   Then, over a sample of the grid (all of it at release: tests/size.js), a season switch and a replaced profile with
   nothing chosen open on what a fresh load opens on. Mutation check: the same cases with 1.47's line, which kept its
   own pick as if it had been chosen, must fail. That the page calls these at the right moments is checked by
   tools/smoke.py (--pairs), in a browser. */
'use strict';
const path = require('path');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, ST = window.VSTUDY;
const { skins } = require(path.join(__dirname, '..', 'verify', 'skins'));
const release = process.env.VALET_RELEASE === '1';
const at = (p, s) => E.analyseProfile(E.seasonProfile(p, s)), core = a => ST.coreSets(a).face.map(c => c.hex);
const photo = { samples: { white: null, skin: '#eebba5', hair: '#7b5c48', eyes: '#6f8290' }, manual: {}, named: {}, useWhite: false, hairStyle: 'short' };

/* The page, as far as this colour goes: update() after a change, applyState() for a new profile, the lists drawn. */
const NOW = { page: () => {
  let pick = ST.newPick(), a = null, study = null;
  const me = { change: x => { a = x; ST.keepPick(pick, a); return me; }, replace: x => { pick = ST.newPick(); return me.change(x); },
    study: hex => { study = hex; return me; }, click: hex => { pick.hex = hex; return me; }, face: () => ST.faceFor(pick, study, a) };
  return me;
} };
/* 1.47: js/ui/palette.js, renderPairs, its two lines as they were. */
const OLD = { page: () => {
  let pairFace = null, pairStudyFace, a = null, study = null;
  const me = { change: x => { a = x; return me; }, replace: x => me.change(x), study: hex => { study = hex; return me; }, click: hex => { pairFace = hex; return me; },
    face: () => { const S = core(a), sf = study, sfCore = sf && S.includes(sf);
      if (sf !== pairStudyFace) { pairStudyFace = sf; if (sfCore) pairFace = sf; }
      if (!pairFace || !S.includes(pairFace)) pairFace = sfCore ? sf : S[0];
      return pairFace; } };
  return me;
} };

const W = at(D.demo, 'winter'), S = at(D.demo, 'summer'), RED = at(Object.assign({}, D.demo, { redness: 'some' }), 'winter'), PW = at(photo, 'winter'), PS = at(photo, 'summer');
const both = core(W).slice(1).find(h => core(S).includes(h) && core(RED).includes(h) && core(PW).includes(h)), lost = core(W).find(h => !core(S).includes(h));
/* Case 6 without waiting for a real check: two colourings of one profile whose palettes open on different colours, the
   first standing for the interim range and the second for the whole one. smoke.py runs a real one. */
function cases(P) {
  const bad = []; let n = 0;
  const is = (what, got, want) => { n++; if (got !== want) bad.push(what + ': opens on ' + got + ', not ' + want); };
  let p = P.page().replace(PW); is('1. a fresh load', p.face(), core(PW)[0]);
  is('1. nothing chosen, winter to summer', p.change(PS).face(), core(PS)[0]);
  is('1. and back', p.change(PW).face(), core(PW)[0]);
  p = P.page().replace(W); p.face(); p.click(both); is('2. chosen by hand', p.face(), both);
  is('2. kept through an edit', p.change(RED).face(), both); is('2. and a season switch', p.change(S).face(), both);
  p = P.page().replace(W); p.face(); p.click(lost); is('3. chosen by hand', p.face(), lost);
  is('3. the palette loses it', p.change(S).face(), core(S)[0]); is('3. the palette has it again', p.change(W).face(), core(W)[0]);
  p = P.page().replace(W); p.face(); p.click(lost); p.change(S); is('3. lost and found while the lists were not drawn', p.change(W).face(), core(W)[0]);
  p = P.page().replace(W); p.face(); is('4. replaced, nothing chosen', p.replace(PW).face(), core(PW)[0]);
  p = P.page().replace(W); p.face(); p.click(both); p.face(); is('4. replaced, one chosen by hand', p.replace(PW).face(), core(PW)[0]);
  p = P.page().replace(W); p.face(); p.study(both); is('5. put in the study', p.face(), both);
  p.study(lost); is('5. another put in the study', p.face(), lost);
  is('5. the palette loses the study\'s colour', p.change(S).face(), core(S)[0]); is('5. and has it again: the study still says it', p.change(W).face(), lost);
  p.click(both); is('5. then one chosen by hand', p.face(), both);
  p = P.page().replace(PW); p.face(); is('6. the skin check ends', p.change(PS).face(), core(PS)[0]);
  return { n: n, bad: bad };
}
const fail = m => { console.log('pairface: ' + m); process.exitCode = 1; };
if (!both || !lost || core(PW)[0] === core(PS)[0] || !core(PS).includes(core(PW)[0]) || core(W)[0] === core(PW)[0] || !core(PW).includes(core(W)[0])) fail('the cases no longer tell the rules apart: choose others');
const now = cases(NOW), old = cases(OLD);
if (now.bad.length) fail(now.bad.length + ' of ' + now.n + ' cases fail\n  ' + now.bad.join('\n  '));
['1.', '3.', '4.', '6.'].forEach(k => { if (!old.bad.some(b => b.startsWith(k))) fail('mutation check: with 1.47\'s line, case ' + k + ' does not fail'); });

// the grid: whatever was shown before, with nothing chosen the page opens as a fresh load does
const grid = skins().filter((s, i) => release || i % 8 === 0), SEASONS = ['winter', 'spring', 'summer', 'autumn'];
const all = grid.map(s => SEASONS.map(x => at(s.profile, x)));
const count = P => { let sw = 0, rep = 0, n = 0, m = 0;
  all.forEach(r => r.forEach(a => r.forEach(b => { if (a === b) return; n++; const p = P.page().replace(a); p.face(); if (p.change(b).face() !== P.page().replace(b).face()) sw++; })));
  // every profile replaced by each of the next ten
  all.forEach((r, i) => { for (let k = 1; k <= 10; k++) { const b = all[(i + k) % all.length][0]; m++; const p = P.page().replace(r[0]); p.face(); if (p.replace(b).face() !== P.page().replace(b).face()) rep++; } });
  return { sw, rep, n, m }; };
const g = count(NOW), go = count(OLD);
if (g.sw || g.rep) fail('left over from what was shown before: ' + g.sw + ' of ' + g.n + ' season switches, ' + g.rep + ' of ' + g.m + ' replaced profiles');
if (!go.sw || !go.rep) fail('mutation check: with 1.47\'s line the grid shows nothing left over (' + go.sw + ' switches, ' + go.rep + ' replaced)');
if (!process.exitCode) console.log('pairface: What goes together opens as a fresh load does, unless a colour was chosen (' + now.n + ' cases; ' + grid.length + ' of 288 grid profiles, ' + g.n + ' season switches and ' + g.m + ' replaced profiles); with 1.47\'s line ' + old.bad.length + ' cases, ' + go.sw + ' switches and ' + go.rep + ' replacements fail');
