/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — "tier 4 when vividness alone makes the colour fail" (verify/tier4alone-preload.js), against 1.39's rule
   (tier 4 when chroma's own score is under tier2Floor). Runs itself twice, with and without the preload, over the
   288 skins of verify/skins.js, the demo and any profile file given, and compares every tier and every mark
   scoreColour returns (the tier, the daylight tests' tiers, the exact-skin worst and best, the accent tier). Then
   runs tests/consistency.js with the preload, for P5 and P7.

   Run: node verify/tier4alone.js [--profile file.json ...]     Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const FIELDS = ['tier', 'tierConfirmed', 'tierCool', 'tierWarm', 'tierClear', 'tierOpp', 'tierSkin', 'tierSkinBest', 'tierAccent', 'tierAccentBest', 'tierPale', 'tierSoft', 'tierDoubt'];
const args = process.argv.slice(2);

if (args[0] === '--dump') {
  if (!global.window) global.window = {};
  require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'body', 'proportion', 'chart', 'outfit', 'study']);
  const E = window.VENGINE, D = window.VDATA;
  const named = [{ name: 'demo', profile: D.demo }].concat(args.slice(1).map(f => ({ name: 'profile ' + path.basename(f), profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
  const all = require('./skins').skins().concat(named), out = [];
  all.forEach(pr => {
    const a = E.analyseProfile(pr.profile);
    D.colours.forEach(c => { const s = E.scoreColour(c.hex, a); out.push([pr.name, c.name].concat(FIELDS.map(k => s[k] == null ? null : s[k]))); });
  });
  fs.writeSync(1, JSON.stringify(out));   // synchronously: an exit right after a write to a pipe can cut it short
  process.exit(0);
}

const files = []; for (let i = 0; i < args.length; i++) if (args[i] === '--profile') files.push(args[++i]);
const run = pre => JSON.parse(cp.execFileSync(process.execPath, (pre ? ['-r', path.join(__dirname, 'tier4alone-preload.js')] : []).concat([__filename, '--dump'], files), { maxBuffer: 1 << 28 }).toString());
const t0 = Date.now(), a = run(false), b = run(true);
const diffs = [];
a.forEach((r, i) => FIELDS.forEach((k, j) => { if (r[j + 2] !== b[i][j + 2]) diffs.push([r[0], r[1], k, r[j + 2], b[i][j + 2]]); }));
console.log('pairs: ' + a.length + ' (288 skins and ' + (1 + files.length) + ' named, × 82 colours); fields compared: ' + FIELDS.length + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + 's)');
console.log('tiers or marks that differ between 1.39\'s rule and "vividness alone": ' + diffs.length);
diffs.slice(0, 20).forEach(d => console.log('  ' + d.join(' | ')));
let cons;
try { cons = cp.execFileSync(process.execPath, ['-r', path.join(__dirname, 'tier4alone-preload.js'), path.join(__dirname, '..', 'tests', 'consistency.js')]).toString(); }
catch (e) { cons = String(e.stdout) + '\n(exit ' + e.status + ')'; }
console.log('\ntests/consistency.js under "vividness alone":\n' + cons.trim().split('\n').map(l => '  ' + l).join('\n'));
process.exit(diffs.length ? 1 : 0);
