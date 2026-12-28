/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — all tests. Node.js only, no other dependencies. Exits 1 if any fails.
     node tests/run.js            the pre-commit set (tools/hooks/pre-commit): every file, one after another, the
                                  slowest at the start of their seeded sets (tests/size.js)
     node tests/run.js --release  the release run: every file at full size and the four browser tools (smoke, flows,
                                  palette and fixes, in tools/), several at once across the cores.
                                  Run it on the release commit, before tagging (MAINTAINING.md). When every file
                                  passes on a clean tree it records the commit in .git/valet-release-passed, and
                                  tools/hooks/pre-push refuses to push a v* tag on any commit not recorded there.
     node tests/run.js --release --only=flows.py,units.js   some of them, to look into a failure; records nothing
   The pre-commit set needs Node.js only. The release run also needs Python 3 with Playwright and its Chromium: the
   Python named in VALET_PYTHON, else ~/.local/share/valet-pw/bin/python, else python3. Without it the run fails. */
'use strict';
const { execFileSync, spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const FILES = ['version.js', 'scripts.js', 'stored.js', 'profile.js', 'units.js', 'outfit.js', 'closet.js', 'rules.js', 'letters.js', 'why.js', 'boundaries.js', 'margin.js', 'tier4.js', 'tier4weights.js', 'seasondoubt.js', 'vivid.js', 'neutralcache.js', 'skinexact.js', 'scenarios.js', 'canon.js', 'stress.js', 'regression.js', 'taste.js', 'shared.js', 'continuity.js', 'agree.js', 'consistency.js', 'verdicts.js', 'fitcheck.js', 'headline.js', 'offers.js', 'byreason.js', 'keep.js', 'palette.js', 'pairface.js', 'slices.js', 'fixes.js'];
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

/* The browser tools (23 December 2026; until then no release step ran them, and tests/flows.json went sixteen releases
   without a look). Each is judged twice: by its own exit code, and by the counts on its total line, which must say
   nothing differs and that it compared as many as its record holds, so a run that stopped early or compared part of
   the record fails too. smoke.py has no record: it must have checked all its parts. */
const record = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')), sum = a => a.reduce((x, y) => x + y, 0);
const BROWSER = {
  'fixes.py': { unit: 'cases', holds: () => record('fixes.json').cases.length },
  'palette.py': { unit: 'parts', holds: () => sum(Object.values(record('palette.json')).map(c => 1 + Object.keys(c.page).length)) },   // each colouring's parts, and its profile
  'flows.py': { unit: 'steps', holds: () => sum(Object.values(record('flows.json')).map(v => v.length)) },
  'smoke.py': { unit: 'parts', holds: () => 69 }   // 13 on each of two windows, 35 on the wide one only and 8 on the phone's only: a part added there is added here
};
/** What is wrong with a browser tool's run, or null. */
function wrong(f, code, text) {
  const tool = f.replace('.py', ''), b = BROWSER[f], bad = [];
  if (code !== 0) bad.push('exit code ' + code);
  const m = text.match(new RegExp('^' + tool + ': (\\d+) (?:difference|problem)s? in (?:\\d+ of )?(\\d+) ' + b.unit + '(?:; (\\d+) page errors?)?', 'm'));
  if (!m) return bad.concat('no total line').join(', ');
  if (m[1] !== '0') bad.push(m[1] + ' differences or problems');
  if (m[3] && m[3] !== '0') bad.push(m[3] + ' page errors');
  if (Number(m[2]) !== b.holds()) bad.push('compared ' + m[2] + ' ' + b.unit + ', not ' + b.holds());
  return bad.length ? bad.join(', ') : null;
}
// a missing Playwright fails the run at once, not after the rest has passed
const own = path.join(os.homedir(), '.local', 'share', 'valet-pw', 'bin', 'python');
const PYTHON = process.env.VALET_PYTHON || (fs.existsSync(own) ? own : 'python3');
// the slowest first, so the run takes about as long as its slowest file
const SLOW = ['fixes.py', 'consistency.js', 'skinexact.js', 'stress.js', 'palette.py', 'keep.js', 'regression.js', 'smoke.py', 'fixes.js', 'verdicts.js', 'palette.js', 'pairface.js', 'slices.js'];
const only = (process.argv.find(x => x.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const ALL = SLOW.concat(FILES.filter(f => SLOW.indexOf(f) < 0), Object.keys(BROWSER).filter(f => SLOW.indexOf(f) < 0));
only.forEach(f => { if (ALL.indexOf(f) < 0) { console.log('--only: no test file ' + f); process.exit(1); } });
const queue = only.length ? ALL.filter(f => only.indexOf(f) >= 0) : ALL;
if (queue.some(f => BROWSER[f])) {
  try { execFileSync(PYTHON, ['-c', 'from playwright.sync_api import sync_playwright as s\nwith s() as p: p.chromium.launch().close()'], { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' }); }
  catch (e) {
    console.log('release run FAILED before it began: the browser tools need Playwright and its Chromium, and ' + PYTHON.replace(os.homedir(), '~') + ' cannot start it.\n  ' + String(e.stderr || e.message).trim().split('\n').pop() +
      '\n  Set it up:  python3 -m venv ~/.local/share/valet-pw && ~/.local/share/valet-pw/bin/pip install playwright && ~/.local/share/valet-pw/bin/python -m playwright install chromium');
    process.exit(1);
  }
}
const load = () => os.loadavg()[0].toFixed(1), load0 = load();
const out = {}, width = Math.max(1, Math.min(os.cpus().length, queue.length));
let next = 0, running = 0, failed = [];
const nb = queue.filter(f => BROWSER[f]).length;
console.log('release run: ' + (queue.length - nb) + ' files at full size and ' + nb + ' browser tools, ' + width + ' at a time' + (head ? ', on ' + head.slice(0, 7) : '') + ', load ' + load0);
function start() {
  while (running < width && next < queue.length) {
    const f = queue[next++], t = Date.now();
    running++;
    const env = Object.assign({}, process.env, { VALET_RELEASE: '1', PYTHONDONTWRITEBYTECODE: '1', PYTHONUNBUFFERED: '1' }), py = !!BROWSER[f];
    const ch = spawn(py ? PYTHON : process.execPath, [py ? path.join(ROOT, 'tools', f) : path.join(__dirname, f)], { env: env });
    let text = '';
    ch.stdout.on('data', d => { text += d; }); ch.stderr.on('data', d => { text += d; });
    ch.on('close', code => {
      running--;
      out[f] = { text, code, s: (Date.now() - t) / 1000 };
      const why = py ? wrong(f, code, text) : code !== 0 ? 'exit code ' + code : null;
      if (why) { failed.push(f); out[f].why = why; }
      console.log((why ? '  ✗ ' : '  ✓ ') + f + ' (' + Math.round(out[f].s) + ' s)' + (why ? ': ' + why : ''));
      if (running === 0 && next >= queue.length) finish(); else start();
    });
  }
}
function finish() {
  console.log('');
  FILES.concat(Object.keys(BROWSER)).filter(f => out[f]).forEach(f => { process.stdout.write(out[f].text); if (out[f].why) console.log('FAILED: ' + f + ' (' + out[f].why + ')'); });
  const mins = ((Date.now() - t0) / 60000).toFixed(1) + ' min, load ' + load0 + ' to ' + load();
  if (failed.length) { console.log(failed.length + ' of ' + queue.length + ' failed at release size (' + mins + ')'); process.exit(1); }
  if (only.length) { console.log('the ' + queue.length + ' asked for pass at release size (' + mins + '); NOT recorded: only part of the release run'); return; }
  const tail = 'all tests pass at release size (' + mins + ')';
  if (!head) { console.log(tail + '; not recorded: no git commit to record'); return; }
  if (dirtyAtStart || dirty()) { console.log(tail + '; NOT recorded for a tag: tracked files differ from commit ' + head.slice(0, 7) + ' (commit them, then run this again)'); return; }
  if (commitOf() !== head) { console.log(tail + '; NOT recorded: the commit changed during the run'); return; }
  const stamp = path.resolve(ROOT, git(['rev-parse', '--git-path', 'valet-release-passed']));
  fs.appendFileSync(stamp, head + '\n');
  console.log(tail + '; recorded: commit ' + head.slice(0, 7) + ' may be tagged (' + path.relative(ROOT, stamp) + ')');
}
start();
