/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — all tests. Node.js only, no other dependencies. Exits 1 if any fails.
     node tests/run.js            the pre-commit set (tools/hooks/pre-commit): every file, one after another, the
                                  slowest at the start of their seeded sets (tests/size.js)
     node tests/run.js --release  the release run: every file at full size, several at once across the cores.
                                  Run it on the release commit, before tagging (MAINTAINING.md). When every file
                                  passes on a clean tree it records the commit in .git/valet-release-passed, and
                                  tools/hooks/pre-push refuses to push a v* tag on any commit not recorded there. */
'use strict';
const { execFileSync, spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const FILES = ['version.js', 'scripts.js', 'units.js', 'outfit.js', 'closet.js', 'rules.js', 'why.js', 'boundaries.js', 'margin.js', 'tier4.js', 'tier4weights.js', 'seasondoubt.js', 'vivid.js', 'neutralcache.js', 'skinexact.js', 'scenarios.js', 'canon.js', 'stress.js', 'regression.js', 'taste.js', 'shared.js', 'continuity.js', 'agree.js', 'consistency.js', 'verdicts.js', 'fitcheck.js', 'palette.js', 'fixes.js'];
const release = process.argv.indexOf('--release') >= 0;
const ROOT = path.join(__dirname, '..');
const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

if (!release) {
  let failed = 0;
  FILES.forEach(function (f) {
    try { process.stdout.write(execFileSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8', env: Object.assign({}, process.env, { VALET_RELEASE: '' }) })); }
    catch (e) { failed++; process.stdout.write((e.stdout || '') + (e.stderr || '')); console.log('FAILED: ' + f); }
  });
  console.log(failed ? failed + ' test file(s) failed' : 'all tests pass (the pre-commit set; before a tag: node tests/run.js --release)');
  process.exit(failed ? 1 : 0);
}

// The release run. The commit is read before and after: a run whose tree changed under it records nothing.
const commitOf = () => { try { return git(['rev-parse', 'HEAD']); } catch (e) { return null; } };
const dirty = () => { try { return git(['status', '--porcelain', '--untracked-files=no']); } catch (e) { return 'no git'; } };
const head = commitOf(), dirtyAtStart = dirty(), t0 = Date.now();
// the slowest first, so the run takes about as long as its slowest file
const SLOW = ['consistency.js', 'skinexact.js', 'stress.js', 'regression.js', 'fixes.js', 'verdicts.js', 'palette.js'];
const queue = SLOW.concat(FILES.filter(f => SLOW.indexOf(f) < 0));
const out = {}, width = Math.max(1, Math.min(os.cpus().length, queue.length));
let next = 0, running = 0, failed = [];
console.log('release run: ' + FILES.length + ' files at full size, ' + width + ' at a time' + (head ? ', on ' + head.slice(0, 7) : ''));
function start() {
  while (running < width && next < queue.length) {
    const f = queue[next++], t = Date.now();
    running++;
    const ch = spawn(process.execPath, [path.join(__dirname, f)], { env: Object.assign({}, process.env, { VALET_RELEASE: '1' }) });
    let text = '';
    ch.stdout.on('data', d => { text += d; }); ch.stderr.on('data', d => { text += d; });
    ch.on('close', code => {
      running--;
      out[f] = { text, code, s: (Date.now() - t) / 1000 };
      if (code !== 0) failed.push(f);
      console.log((code === 0 ? '  ✓ ' : '  ✗ ') + f + ' (' + Math.round(out[f].s) + ' s)');
      if (running === 0 && next >= queue.length) finish(); else start();
    });
  }
}
function finish() {
  console.log('');
  FILES.forEach(f => { process.stdout.write(out[f].text); if (out[f].code !== 0) console.log('FAILED: ' + f); });
  const mins = ((Date.now() - t0) / 60000).toFixed(1);
  if (failed.length) { console.log(failed.length + ' test file(s) failed at release size (' + mins + ' min)'); process.exit(1); }
  const tail = 'all tests pass at release size (' + mins + ' min)';
  if (!head) { console.log(tail + '; not recorded: no git commit to record'); return; }
  if (dirtyAtStart || dirty()) { console.log(tail + '; NOT recorded for a tag: tracked files differ from commit ' + head.slice(0, 7) + ' (commit them, then run this again)'); return; }
  if (commitOf() !== head) { console.log(tail + '; NOT recorded: the commit changed during the run'); return; }
  const stamp = path.resolve(ROOT, git(['rev-parse', '--git-path', 'valet-release-passed']));
  fs.appendFileSync(stamp, head + '\n');
  console.log(tail + '; recorded: commit ' + head.slice(0, 7) + ' may be tagged (' + path.relative(ROOT, stamp) + ')');
}
start();
