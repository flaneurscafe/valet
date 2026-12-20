/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — what 1.45 changes: a summer or autumn skin worked out from winter (an estimate, or "same as winter")
   keeps winter's doubt. For every profile of the grid (verify/skins.js: 288), the demo and any --profile given, in
   summer and in autumn, with the summer skin estimated and with it "same as winter", each library colour's marks as
   Valet gives them once the range is judged whole (a photo's by exactSkin, as the page's background does; a word's
   at every hex colour of it):
   - the tier as read (should not change: the skin as read is the same);
   - "depends on your exact skin": tier 1 or 2 as read, worse than 2 somewhere in the range;
   - a clash that suits somewhere: tier 3 or 4 as read, tier 1 or 2 somewhere in the range (a note);
   - the best tier in a small piece at the neck.
   Run once per tree and compare: node verify/seasondoubt.js --root <a v1.44 tree> --json a.json, then
   node verify/seasondoubt.js --json b.json --against a.json. A v1.44 tree: git archive v1.44 | tar -x -C <dir>.
   Options: --jobs n, --profile file.json (read, never written or copied), --estimate (only the two estimate cases;
   1.46 changed only the tan the estimate adds). Changes nothing in Valet. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');
const args = process.argv.slice(2), files = [];
let root = path.join(__dirname, '..'), jobs = Math.max(1, os.cpus().length), jsonOut = null, against = null, child = null, estimateOnly = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root') root = path.resolve(args[++i]);
  else if (args[i] === '--jobs') jobs = Number(args[++i]);
  else if (args[i] === '--profile') files.push(args[++i]);
  else if (args[i] === '--json') jsonOut = args[++i];
  else if (args[i] === '--against') against = args[++i];
  else if (args[i] === '--child') child = args[++i].split('/').map(Number);
  else if (args[i] === '--estimate') estimateOnly = true;
}
if (!global.window) global.window = {};
require(path.join(root, 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA;
const { skins } = require(path.join(root, 'verify', 'skins'));
const version = (String(fs.readFileSync(path.join(root, 'js', 'ui', 'main.js'), 'utf8')).match(/VERSION = '([^']+)'/) || ['', '?'])[1] + (root === path.join(__dirname, '..') ? ' (this tree)' : ' (' + root + ')');

function profiles() {
  return skins().map(s => ({ name: s.name, kind: s.kind, profile: s.profile }))
    .concat([{ name: 'demo', kind: 'demo', profile: D.demo }])
    .concat(files.map((f, i) => ({ name: 'profile ' + (i + 1), kind: 'file', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
}
const CASES = [['summer', 'estimate'], ['autumn', 'estimate'], ['summer', 'same'], ['autumn', 'same'], ['winter', 'same']].slice(0, estimateOnly ? 2 : 5);   // the last: winter itself, for the equality check; --estimate: the first two only (1.46: only the estimate changes)

function judge(st, season, mode) {
  const p = E.seasonProfile(Object.assign({}, st, { summer: { mode: mode, samples: {}, manual: {}, named: {} } }), season);
  const a = E.analyseProfile(p), rows = {};
  if (!a) return null;
  const photo = a.skinFrom === 'photo', tiers = photo ? E.exactSkin.tiers(p) : null, asRead = Object.assign({}, a, { skinRange: null });
  D.colours.forEach(c => {
    const h = String(c.hex).toLowerCase();
    if (photo) { const s = E.scoreColour(h, asRead), x = tiers[h]; rows[c.name] = [s.tier, x[0], x[1], x[2]]; }
    else { const s = E.scoreColour(h, a); rows[c.name] = [s.tier, s.tierSkin, s.tierSkinBest, s.tierAccentBest]; }
  });
  return { from: a.skinFrom, cells: E.exactSkin.cells(p).length, rows };
}

if (child) {
  const out = [];
  profiles().forEach((pr, i) => {
    if (i % child[1] !== child[0]) return;
    out.push({ i, name: pr.name, kind: pr.kind, at: CASES.map(c => judge(pr.profile, c[0], c[1])) });
  });
  process.stdout.write(JSON.stringify(out));
} else {
  const t0 = Date.now(), all = profiles(), n = Math.min(jobs, all.length);
  const shards = [...Array(n)].map((_, k) => new Promise((ok, no) => {
    const a = [__filename, '--child', k + '/' + n, '--root', root].concat(estimateOnly ? ['--estimate'] : []);
    files.forEach(f => a.push('--profile', f));
    const p = cp.spawn(process.execPath, a, { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = ''; p.stdout.on('data', d => { s += d; });
    p.on('close', code => code === 0 ? ok(JSON.parse(s)) : no(new Error('shard ' + k + ' exited ' + code)));
  }));
  Promise.all(shards).then(parts => {
    const res = { version, cases: CASES.map(c => c.join(' ')), profiles: [].concat(...parts).sort((x, y) => x.i - y.i) };
    console.log('seasondoubt: Valet ' + version + ', ' + res.profiles.length + ' profiles × ' + CASES.length + ' cases × ' + D.colours.length + ' colours; ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min on ' + n + ' processes');
    if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(res));
    if (!against) return;
    const old = JSON.parse(fs.readFileSync(against, 'utf8'));
    if ((old.cases || ['summer estimate', 'autumn estimate', 'summer same', 'autumn same', 'winter same']).slice(0, CASES.length).join() !== CASES.map(c => c.join(' ')).join()) { console.error('the two runs judged different cases'); process.exit(1); }
    const dep = r => r[0] <= 2 && r[1] > 2, note = r => r[0] >= 3 && r[2] <= 2;
    const groups = [['grid, words', p => p.kind === 'word'], ['grid, photos', p => p.kind === 'photo'], ['demo', p => p.kind === 'demo'], ['your profile', p => p.kind === 'file']];
    console.log('against Valet ' + old.version + ':');
    groups.forEach(([g, f]) => {
      const rs = res.profiles.filter(f);
      if (!rs.length) return;
      console.log('\n' + g + ' (' + rs.length + ' profile' + (rs.length > 1 ? 's' : '') + '):');
      CASES.forEach((c, k) => {
        let tier = 0, gd = 0, ld = 0, gn = 0, ln = 0, acc = 0, profs = 0, d0 = 0, d1 = 0, n0 = 0, n1 = 0;
        const from0 = {}, from1 = {}, cells0 = [], cells1 = [];
        rs.forEach(r => {
          const o = old.profiles.find(x => x.name === r.name && x.kind === r.kind);
          const x = o.at[k], y = r.at[k];
          if (!x || !y) return;
          from0[x.from] = (from0[x.from] || 0) + 1; from1[y.from] = (from1[y.from] || 0) + 1; cells0.push(x.cells); cells1.push(y.cells);
          let any = false;
          Object.keys(y.rows).forEach(name => {
            const a = x.rows[name], b = y.rows[name];
            if (a[0] !== b[0]) tier++;
            if (dep(a)) d0++; if (dep(b)) d1++; if (note(a)) n0++; if (note(b)) n1++;
            if (dep(b) && !dep(a)) { gd++; any = true; } if (dep(a) && !dep(b)) { ld++; any = true; }
            if (note(b) && !note(a)) { gn++; any = true; } if (note(a) && !note(b)) { ln++; any = true; }
            if (a[3] !== b[3]) { acc++; any = true; }
          });
          if (any) profs++;
        });
        const med = v => v.slice().sort((p, q) => p - q)[Math.floor(v.length / 2)], fr = o => Object.keys(o).map(k2 => o[k2] + ' ' + k2).join(', ');
        console.log('  ' + c[0] + ', ' + c[1] + ': judged as ' + fr(from0) + ' → ' + fr(from1) + '; range median ' + med(cells0) + ' → ' + med(cells1) + ' hex colours');
        if (c[0] === 'winter') { console.log('    (winter itself)'); }
        console.log('    tier as read changed ' + tier + '; "depends on your exact skin" ' + d0 + ' → ' + d1 + ' (+' + gd + ' −' + ld + '); clash that suits somewhere ' + n0 + ' → ' + n1 + ' (+' + gn + ' −' + ln + '); best at the neck changed ' + acc + '; profiles with any change ' + profs + ' of ' + rs.length);
      });
      // "same as winter" against winter itself, on this tree: every row must be equal
      const wk = CASES.findIndex(c => c[0] === 'winter');
      CASES.forEach((c, k) => {
        if (c[1] !== 'same' || c[0] === 'winter') return;
        let rows = 0, diff = 0, d = 0, nn = 0, dw = 0, nw = 0;
        rs.forEach(r => {
          const y = r.at[k], w = r.at[wk];
          if (!y || !w) return;
          Object.keys(w.rows).forEach(name => { rows++; if (y.rows[name].join() !== w.rows[name].join()) diff++; if (dep(y.rows[name])) d++; if (note(y.rows[name])) nn++; if (dep(w.rows[name])) dw++; if (note(w.rows[name])) nw++; });
        });
        console.log('  ' + c[0] + ', same as winter against winter itself: ' + diff + ' of ' + rows + ' rows differ; "depends" ' + d + ' (winter ' + dw + '), clash that suits ' + nn + ' (winter ' + nw + ')');
      });
    });
  }).catch(e => { console.error(e.message); process.exit(1); });
}
