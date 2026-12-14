/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — all tests: node tests/run.js. Node.js only, no other dependencies. Exits 1 if any fails. */
'use strict';
const { execFileSync } = require('child_process'), path = require('path');
let failed = 0;
['version.js', 'scripts.js', 'units.js', 'outfit.js', 'closet.js', 'rules.js', 'why.js', 'boundaries.js', 'margin.js', 'tier4.js', 'vivid.js', 'neutralcache.js', 'skinexact.js', 'scenarios.js', 'canon.js', 'stress.js', 'regression.js', 'taste.js', 'shared.js', 'continuity.js', 'agree.js', 'consistency.js', 'verdicts.js', 'fitcheck.js', 'palette.js', 'fixes.js'].forEach(function (f) {
  try { process.stdout.write(execFileSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' })); }
  catch (e) { failed++; process.stdout.write((e.stdout || '') + (e.stderr || '')); console.log('FAILED: ' + f); }
});
console.log(failed ? failed + ' test file(s) failed' : 'all tests pass');
process.exit(failed ? 1 : 0);
