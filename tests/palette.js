/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the Palette in Node: tests/palette.json, recorded from the page by tools/palette.py, replayed
   through the engine and js/study.js. For seven colourings (the demo in four seasons, a skin set by
   hand, warm, deep, fair with light hair) every library colour's tier and score, the marks against
   the study, the core palette, what goes with the colour near the face, the tested combinations of
   three and forty saved combinations' verdicts must be what the page showed. A difference means the
   page and the modules disagree: if the change was meant, record the page again with
   python tools/palette.py --update. (The printed card and the profile card are drawn by the page
   alone; tools/palette.py compares those.) */
'use strict';
const fs = require('fs'), path = require('path');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, ST = window.VSTUDY;
const rec = JSON.parse(fs.readFileSync(path.join(__dirname, 'palette.json'), 'utf8'));
const nameOf = h => { const c = D.colours.find(x => x.hex.toLowerCase() === String(h).toLowerCase()); return c ? c.name : String(h).toUpperCase(); };
let n = 0; const diffs = [];
const same = (where, mine, page) => { n++; if (JSON.stringify(mine) !== JSON.stringify(page)) diffs.push(where + ': ' + JSON.stringify(mine).slice(0, 220) + ' | page ' + JSON.stringify(page).slice(0, 220)); };

Object.keys(rec).forEach(name => {
  const r = rec[name], st = r.state, pg = r.page;
  const a = E.analyseProfile(E.seasonProfile(st));
  // every colour's tier and score, and its mark against the study (the swatch's title and class)
  const fit = ST.fitMarks(st.study, a, nameOf);
  const tiers = {};
  D.colours.forEach(c => {
    const s = E.scoreColour(c.hex, a), j = fit.byHex[c.hex.toLowerCase()];
    tiers[c.name] = c.name + ': tier ' + s.tier + ', score ' + s.score.toFixed(2) + ST.dayNote(s, a) + (j && j.state === 'out' ? ' | out' : j && j.state === 'care' ? ' | care' : '');
  });
  same(name + ', tiers and marks', Object.keys(tiers).sort().map(k => tiers[k]), pg.tiers.slice().sort());
  // the palette card: the daylight legend's count, and what the other end of the year changes, grouped and in full
  const nDay = D.colours.filter(c => E.scoreColour(c.hex, a).checkDaylight).length;
  same(name + ', card: colours marked to check in daylight', nDay ? (pg.card.match(/(\d+) colours? near the face carr/) || [])[1] : undefined, nDay ? String(nDay) : undefined);
  const now = E.SKIN_OF[st.season] || 'winter', otherName = now === 'winter' ? 'summer' : 'winter';
  const other = E.analyseProfile(E.seasonProfile(st, otherName));
  const moves = ST.tierMoves(a, other, D.colours, { a: st.season, b: otherName });
  const movesText = moves.length ? 'In ' + otherName + 'Only what changes near the face; a move between T3 and T4 changes nothing you wear there.' +
    moves.map(g => g.title + ' (' + g.items.length + '; ' + g.note + ')' + g.items.map(x => x.name + ' T' + x.a + ' → T' + x.b + ' ' + x.why.short).join('')).join('') : '';
  same(name + ', card: what changes in ' + otherName, movesText ? pg.card.indexOf(movesText) >= 0 : /Only what changes near the face/.test(pg.card), !!movesText);
  // the core palette, in its rows: base, colour, deliberate, below the belt, echo
  const sm = E.summary(a), core = sm.neutrals.concat(sm.colours, sm.deliberate, sm.below, E.echoes(a)).map(c => c.hex);
  same(name + ', core palette', core, pg.core.map(x => x.split(' ')[0]));
  // what goes with the colour near the face: accent, then below the belt, each ✓ then ! then ✕
  const cache = ST.newCache(), lists = [];
  ['accent', 'below'].forEach(place => {
    const l = ST.pairList(place, pg.pairFace, st.study, a, nameOf, cache);
    ['ok', 'meh', 'no'].forEach(v => l.filter(x => x.v.st === v).forEach(x => lists.push(place + ' pk-' + v + ' ' + x.c.hex + ' ' + x.v.why)));
  });
  same(name + ', what goes together', lists, pg.pairLists);
  // and with every other core colour near the face, as the page shows when that colour is chosen
  Object.keys(pg.pairsByFace || {}).forEach(face => {
    const l2 = [];
    ['accent', 'below'].forEach(place => {
      const l = ST.pairList(place, face, st.study, a, nameOf, cache);
      ['ok', 'meh', 'no'].forEach(v => l.filter(x => x.v.st === v).forEach(x => l2.push(place + ' pk-' + v + ' ' + x.c.hex + ' ' + x.v.why)));
    });
    same(name + ', what goes with ' + nameOf(face), l2, pg.pairsByFace[face]);
  });
  // built a step at a time: the study's colour below the belt kept in every accent pair
  if (pg.pairsWithStudy) {
    const w = pg.pairsWithStudy, l3 = [];
    ['accent', 'below'].forEach(place => {
      const l = ST.pairList(place, w.study.face, w.study, a, nameOf, cache);
      ['ok', 'meh', 'no'].forEach(v => l.filter(x => x.v.st === v).forEach(x => l3.push(place + ' pk-' + v + ' ' + x.c.hex + ' ' + x.v.why)));
    });
    same(name + ', what goes together with the study', l3, w.lists);
  }
  same(name + ', tested combinations', ST.tested(a, nameOf, cache).map(t => t.face.name + ', ' + t.accent.name + ' accent, ' + t.below.name + ' below'), pg.trios);
  // saved combinations: the mark and the reason
  same(name + ', saved combinations', st.combos.map(c => { const v = ST.comboVerdict(c, a, nameOf); return v.mark + ' ' + v.why; }), pg.combos);
});
diffs.slice(0, 12).forEach(d => console.log('  ' + d));
if (diffs.length) { console.log('palette: ' + diffs.length + ' of ' + n + ' parts differ from the page'); process.exit(1); }
console.log('palette: every part of the Palette as the page shows it (' + Object.keys(rec).length + ' colourings, ' + n + ' parts)');
