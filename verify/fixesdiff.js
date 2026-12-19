/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — two records of tools/fixes.py compared in full (the tool itself lists only its first ten differences).
   For each season: the fixes in each, the checks whose fixes are the same garments in another colour, and every
   check whose fixes differ otherwise, with both lists; then which colours left the fix buttons and which came.
   node verify/fixesdiff.js older.json newer.json   (e.g. git show v1.44:tests/fixes.json > old.json)
   Exit 1 if the seeded outfits or the profile differ, as the records are then not comparable. Changes nothing. */
'use strict';
const fs = require('fs');
const [fa, fb] = process.argv.slice(2);
if (!fa || !fb) { console.error('usage: node verify/fixesdiff.js older.json newer.json'); process.exit(2); }
const a = JSON.parse(fs.readFileSync(fa, 'utf8')), b = JSON.parse(fs.readFileSync(fb, 'utf8'));
if (JSON.stringify(a.outfits) !== JSON.stringify(b.outfits) || JSON.stringify(a.state) !== JSON.stringify(b.state)) { console.error('the outfits or the profile differ'); process.exit(1); }
const rows = r => { const m = new Map(); r.cases.forEach(c => c.rows.forEach(row => m.set(c.i + '|' + c.season + '|' + row.ci, row.fixes.map(f => f.label)))); return m; };
const A = rows(a), B = rows(b);
if (!global.window) global.window = {};
require(require('path').join(__dirname, '..', 'tests', 'load'))(['colour', 'data']);
// "Try <colour> <garment>": the colour is a library colour's name (the demo has no colours of its own)
const colours = window.VDATA.colours.map(c => c.name).sort((p, q) => q.length - p.length);
const colourOf = l => /^Try /.test(l) ? colours.find(c => l.startsWith('Try ' + c + ' ')) || null : null;
const garment = l => { const c = colourOf(l); return c ? 'Try * ' + l.slice(5 + c.length) : l; };
['winter', 'summer', 'autumn'].forEach(season => {
  let na = 0, nb = 0, same = 0, recolour = 0; const other = [], gone = {}, came = {};
  const keys = new Set([...A.keys(), ...B.keys()].filter(k => k.split('|')[1] === season));
  keys.forEach(k => {
    const x = A.get(k) || [], y = B.get(k) || [];
    na += x.length; nb += y.length;
    if (x.join('|') === y.join('|')) { same++; return; }
    x.filter(l => y.indexOf(l) < 0).forEach(l => { const c = colourOf(l); if (c) gone[c] = (gone[c] || 0) + 1; });
    y.filter(l => x.indexOf(l) < 0).forEach(l => { const c = colourOf(l); if (c) came[c] = (came[c] || 0) + 1; });
    const gx = x.map(garment).sort().join('|'), gy = y.map(garment).sort().join('|');
    if (x.length === y.length && gx === gy) recolour++;
    else other.push(k + ': ' + JSON.stringify(x) + ' → ' + JSON.stringify(y));
  });
  const list = o => Object.keys(o).sort((p, q) => o[q] - o[p]).map(c => c + ' ' + o[c]).join(', ') || 'none';
  console.log(season + ': fixes ' + na + ' → ' + nb + '; checks with fixes, unchanged ' + same + ', the same garments in another colour ' + recolour + ', otherwise different ' + other.length);
  other.forEach(s => console.log('  outfit|season|check ' + s));
  if (recolour || other.length) console.log('  colours offered less: ' + list(gone) + '; more: ' + list(came));
});
