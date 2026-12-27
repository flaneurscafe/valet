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
const list = require('./list');
const fs = require('fs'), path = require('path');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, ST = window.VSTUDY;
const rec = JSON.parse(fs.readFileSync(path.join(__dirname, 'palette.json'), 'utf8'));
const nameOf = h => { const c = D.colours.find(x => x.hex.toLowerCase() === String(h).toLowerCase()); return c ? c.name : String(h).toUpperCase(); };
let n = 0; const diffs = [];
const same = (where, mine, page) => { n++; if (JSON.stringify(mine) !== JSON.stringify(page)) diffs.push(where + ': ' + list.cut(JSON.stringify(mine), 220) + ' | page ' + list.cut(JSON.stringify(page), 220)); };

Object.keys(rec).forEach(name => {
  const r = rec[name], st = r.state, pg = r.page;
  // a photo's range judged whole, as the page has it once its background check is done (tools/palette.py waits for it)
  E.exactSkin.settle(E.seasonProfile(st));
  const a = E.analyseProfile(E.seasonProfile(st));
  // every colour's tier and score, and its mark against the study (the swatch's title and class)
  const fit = ST.fitMarks(st.study, a, nameOf);
  // as the page draws them (1.26): by tier, in its groups, colours alike on cloth folded into one swatch (mergeNear)
  const tiers = [];
  const scored = D.colours.map(c => Object.assign({ name: c.name }, E.scoreColour(c.hex, a)));
  [1, 2, 3, 4].forEach(t => {
    const items = scored.filter(s => s.tier === t).sort((x, y) => y.score - x.score);
    ST.tierGroups(t, items).filter(g => g[1].length).forEach(g => ST.mergeNear(g[1]).forEach(m => {
      const s = m.s, j = fit.byHex[s.hex.toLowerCase()];
      const also = m.also.length ? ' (also ' + m.also.map(x => x.name).join(', ').toLowerCase() + ': alike on cloth)' : '';
      const d = ST.doubt(s, a);   // what it still hangs on, in a word (1.53; until then the whole of dayNote)
      tiers.push(s.name + also + ': tier ' + s.tier + (d ? ', ' + d.word : '') + (j && j.state === 'out' ? ' | out' : j && j.state === 'care' ? ' | care' : ''));
    }));
  });
  same(name + ', tiers and marks', tiers.slice().sort(), pg.tiers.slice().sort());
  // the palette card: the key to the words, and what the other end of the year changes, grouped and in full
  const key = ST.doubtKey(scored.map(s => ST.doubt(s, a))).map(x => x.word + ' ' + x.says).join(' · ');
  same(name + ', card: the key to the words', key ? pg.card.indexOf(key + '.') >= 0 : !/(test it|try it on) (a daylight|only your)/.test(pg.card), true);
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
if (diffs.length) { list.show('palette: ' + diffs.length + ' of ' + n + ' parts differ from the page', diffs, 12); process.exit(1); }
console.log('palette: every part of the Palette as the page shows it (' + Object.keys(rec).length + ' colourings, ' + n + ' parts)');
