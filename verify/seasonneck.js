/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — what "best at the neck changed" in verify/seasondoubt.js is, and where it shows.
   Reads two outputs of verify/seasondoubt.js --json (an older tree's, then this tree's) and, for the photo grid
   and the demo, takes every row (one profile, one library colour) whose best tier at the neck changed: the best
   tier a tie, scarf or square of that colour gets anywhere in the skin's range (scoreColour, tierAccentBest).
   It says which way each moved, and whether the face check could show it: that tier is read only for a piece at
   the neck that clashes there as read (tierAccent above 2), and only decides something when that clash is not
   already a note for temperature, closeness or heaviness (js/checks/skin.js, skinSoft). The tier at the neck as
   read and those three notes come from the skin as read, which 1.45 does not change, so they are worked out here
   on this tree without judging any range again.
   node verify/seasonneck.js a.json b.json. Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs');
const [fa, fb] = process.argv.slice(2);
if (!fa || !fb) { console.error('usage: node verify/seasonneck.js older.json newer.json'); process.exit(2); }
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA;
const { skins } = require('./skins');
const a = JSON.parse(fs.readFileSync(fa, 'utf8')), b = JSON.parse(fs.readFileSync(fb, 'utf8'));
const CASES = [['summer', 'estimate'], ['autumn', 'estimate'], ['summer', 'same'], ['autumn', 'same']];   // seasondoubt.js's first four
const all = skins().concat([{ name: 'demo', kind: 'demo', profile: D.demo }]);
const hexOf = {}; D.colours.forEach(c => { hexOf[c.name] = c.hex; });
console.log('seasonneck: ' + a.version + ' → ' + b.version);
[['grid, photos', 'photo'], ['demo', 'demo']].forEach(([label, kind]) => {
  console.log('\n' + label + ':');
  CASES.forEach(([season, mode], k) => {
    const t = { changed: 0, better: 0, worse: 0, moves: {}, notWeak: 0, weak: 0, close: 0, temp: 0, heavy: 0, failToNote: 0, crosses: 0, bestAlso: 0 }, ex = [];
    b.profiles.filter(r => r.kind === kind).forEach(r => {
      const o = a.profiles.find(x => x.name === r.name && x.kind === r.kind), x = o.at[k], y = r.at[k];
      if (!x || !y) return;
      let asRead = null;
      Object.keys(y.rows).forEach(c => {
        const p = x.rows[c], q = y.rows[c];
        if (p[3] === q[3]) return;
        t.changed++; if (q[3] < p[3]) t.better++; else t.worse++;
        const mv = p[3] + '→' + q[3]; t.moves[mv] = (t.moves[mv] || 0) + 1;
        if (p[2] !== q[2]) t.bestAlso++;
        if ((p[3] <= 2) !== (q[3] <= 2)) t.crosses++;
        if (!asRead) {
          const pr = all.find(s => s.name === r.name && (s.kind || 'demo') === kind).profile;
          asRead = Object.assign({}, E.analyseProfile(E.seasonProfile(Object.assign({}, pr, { summer: { mode: mode, samples: {}, manual: {}, named: {} } }), season)), { skinRange: null });
        }
        const s = E.scoreColour(hexOf[c], asRead);
        if (s.tierAccent <= 2) { t.notWeak++; return; }
        t.weak++;
        if (s.tempOnly) t.temp++; else if (s.closeOnly) t.close++; else if (s.heavyOnly) t.heavy++;
        else if (p[3] > 2 && q[3] <= 2) t.failToNote++;
        if (ex.length < 3 && (ex.length === 0 || ex[ex.length - 1][0] !== r.name)) ex.push([r.name, c, s.tier, s.tierAccent, mv]);
      });
    });
    const mv = Object.keys(t.moves).map(m => m + ' ' + t.moves[m]).join(', ');
    console.log('  ' + season + ', ' + mode + ': best at the neck changed ' + t.changed + ' (better ' + t.better + ', worse ' + t.worse + (mv ? ': ' + mv : '') + '); the best tier over the range changed with it ' + t.bestAlso + '; crossed into tier 1 or 2 ' + t.crosses);
    console.log('    at the neck as read: tier 1 or 2 (not read by the face check) ' + t.notWeak + '; tier 3 or 4 ' + t.weak + ', of which already a note for closeness ' + t.close + ', temperature ' + t.temp + ', heaviness ' + t.heavy + '; a failure that becomes a note ' + t.failToNote);
    ex.forEach(e => console.log('    e.g. ' + e[0] + ': ' + e[1] + ', tier ' + e[2] + ' as read, ' + e[3] + ' at the neck, best at the neck ' + e[4]));
  });
});
