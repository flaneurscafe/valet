/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the Palette and the Dresser agree. Run: node tests/agree.js. Exits 1 on failure.
   For the seven colourings recorded from the page (tests/palette.json) and every library colour: a plain
   shirt in a colour the Palette puts at the face (tier 1 or 2) raises no clash with the skin in the
   Dresser, and one it keeps from the face (tier 3 or 4) does; the Dresser's suggestions for the shirt are
   never kept from the face; a colour the Palette marks "depends" gets the Dresser's depends note, and only such a colour (1.29); and Choose the best colours never puts such a colour at the face. */
'use strict';
const path = require('path');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'outfit']);
const E = window.VENGINE, D = window.VDATA;
const rec = require(path.join(__dirname, 'palette.json'));
const P = (hex, kind, cloth) => ({ hex, name: hex, kind, cloth, pat: { type: 'solid' } });
const outfit = shirt => ({ hat: null, shirt: P(shirt, 'shirt', 'poplin'), tie: null, scarf: null, mid: null, jacket: null, coat: null, square: null,
  trousers: P('#8e9196', 'trousers', 'flannel'), socks: P('#8e9196', 'socks'), shoes: P('#4a3326', 'loafer', 'calf'), gloves: null,
  occasion: 'smart', propOn: false, body: {}, shape: {}, m: {}, acc: { watch: { on: false }, buckle: { on: false }, cufflinks: { on: false }, tiebar: { on: false }, ring: { on: false } } });
const problems = []; let n = 0;
for (const [name, entry] of Object.entries(rec)) {
  const st = JSON.parse(JSON.stringify(entry.state)); const se = entry.profile.season || st.season || 'winter';
  const a = E.analyseProfile(E.seasonProfile(Object.assign(st, { season: se }), se));
  const tierOf = {}; D.colours.forEach(c => { tierOf[c.hex.toLowerCase()] = E.scoreColour(c.hex, a).tier; });
  D.colours.forEach(c => {
    n++;
    const face = E.checkOutfit(outfit(c.hex), a).find(x => x.id === 'face');
    const flagged = !!(face && face.slots && face.slots.indexOf('shirt') >= 0 && face.score < 1 && !face.depOnly);
    if ((tierOf[c.hex.toLowerCase()] > 2) !== flagged) problems.push(name + ': ' + c.name + ' is tier ' + tierOf[c.hex.toLowerCase()] + ' on the Palette, but the Dresser ' + (flagged ? 'flags' : 'passes') + ' it at the face');
    // a colour the Palette marks "depends" is said to depend in the Dresser too, and one it does not mark is not (1.29)
    n++;
    const marked = tierOf[c.hex.toLowerCase()] <= 2 && E.dependsAtFace(E.scoreColour(c.hex, a)), said = !!(face && face.depOnly && face.slots.indexOf('shirt') >= 0);
    if (marked !== said) problems.push(name + ': ' + c.name + (marked ? ' is marked "depends" on the Palette, but the Dresser says nothing' : ' is not marked on the Palette, but the Dresser says it depends'));
  });
  ['#f7f6f2', '#1d2a44', '#c19a6b'].forEach(h => {
    n++;
    const bad = E.suggest(outfit(h), a, 'shirt', 14).filter(q => tierOf[String(q.hex).toLowerCase()] > 2);
    if (bad.length) problems.push(name + ': the Dresser suggests ' + bad.map(q => q.name).join(', ') + ' for the shirt, which the Palette keeps from the face');
    n++;
    const done = E.complete(outfit(h), a, {});
    const sh = done.shirt && tierOf[String(done.shirt.hex).toLowerCase()];
    if (sh > 2) problems.push(name + ': Choose the best colours puts a tier ' + sh + ' shirt at the face');
  });
}
if (problems.length) { console.log('agree: ' + problems.length + ' disagreement(s) between the Palette and the Dresser'); problems.slice(0, 20).forEach(p => console.log('  ' + p)); process.exit(1); }
console.log('agree: the Palette and the Dresser agree at the face (' + Object.keys(rec).length + ' colourings, ' + n + ' checks)');
