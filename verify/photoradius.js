/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the photo range's radius (PARAMS.photoSkinErr) replayed: what a larger radius changes, judged as Valet
   judges a photo once its range is settled (engine.js exactSkin, the whole range; since 1.41).

   For every photo skin of the test grid (verify/skins.js: 228), the demo, and any --profile given, at each radius:
   - the range's size (hex colours) and the time to judge it whole on one core of this machine;
   - "depends on your exact skin": a colour that suits as read (tier 1 or 2) and fails somewhere in the range;
   - a clash that suits somewhere in the range (tier 3 as read, tier 1 or 2 somewhere): a note, not a failure;
   - the best in a small piece at the neck (tierAccentBest), where it changes.
   Then what each larger radius gains and loses against the first, per profile and in all.

   Niakan et al. 2025, Table 1 (p. 606): a phone app's absolute skin error, ΔE2000, median 7.59 and 7.65, upper
   quartile 10.20 and 10.26, maximum 12.26 and 12.80 (Color Grab, Color Picker), three photos averaged, in a
   laboratory set-up. The default radii are those: 7.6 (1.41) and 10.2.

   Run: node verify/photoradius.js [--radii 7.6,10.2] [--jobs n] [--profile file.json ...] [--json out.json]
   The grid takes about 34 minutes on 12 cores. A profile file is read, never written or copied.
   Changes nothing in Valet: the radius is set in memory, for this script's own processes. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');
if (!global.window) global.window = {};
require(path.join(__dirname, '..', 'tests', 'load'))(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine']);
const E = window.VENGINE, D = window.VDATA, P = E.PARAMS;
const { skins } = require('./skins');

const args = process.argv.slice(2), files = [];
let radii = [7.6, 10.2], jobs = Math.max(1, os.cpus().length), jsonOut = null, child = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--radii') radii = args[++i].split(',').map(Number);
  else if (args[i] === '--jobs') jobs = Number(args[++i]);
  else if (args[i] === '--profile') files.push(args[++i]);
  else if (args[i] === '--json') jsonOut = args[++i];
  else if (args[i] === '--child') child = args[++i].split('/').map(Number);
}

function profiles() {
  const named = [{ name: 'demo', kind: 'demo', profile: D.demo }]
    .concat(files.map((f, i) => ({ name: 'profile ' + (i + 1), kind: 'file', profile: JSON.parse(fs.readFileSync(f, 'utf8')) })));
  return skins().filter(s => s.kind === 'photo').concat(named);
}

/** One profile at one radius: the whole range's marks, as exactSkin.settle leaves them. */
function judge(pr, rad) {
  P.photoSkinErr = rad;
  const a = E.analyseProfile(pr.profile);
  if (!a || a.skinFrom !== 'photo') return { photo: false };
  const t0 = process.hrtime.bigint();
  const tiers = E.exactSkin.tiers(pr.profile);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const cells = E.exactSkin.cells(pr.profile).length;
  const asRead = Object.assign({}, a, { skinRange: null }), rows = {};
  D.colours.forEach(c => {
    const h = String(c.hex).toLowerCase(), s = E.scoreColour(h, asRead), x = tiers[h];
    rows[c.name] = { tier: s.tier, worst: x[0], best: x[1], acc: x[2] };
  });
  return { photo: true, cells, ms, rows };
}

if (child) {
  // a shard: every n-th profile from the i-th, at every radius; JSON on stdout
  const out = [];
  profiles().forEach((pr, i) => {
    if (i % child[1] !== child[0]) return;
    out.push({ i, name: pr.name, kind: pr.kind, at: radii.map(r => judge(pr, r)) });
  });
  process.stdout.write(JSON.stringify(out));   // no process.exit: on a pipe it would cut the output short
} else {

const t0 = Date.now(), all = profiles(), n = Math.min(jobs, all.length);
const shards = [...Array(n)].map((_, k) => new Promise((ok, no) => {
  const a = [__filename, '--child', k + '/' + n, '--radii', radii.join(',')];
  files.forEach(f => a.push('--profile', f));
  const p = cp.spawn(process.execPath, a, { stdio: ['ignore', 'pipe', 'inherit'] });
  let s = ''; p.stdout.on('data', d => { s += d; });
  p.on('close', code => code === 0 ? ok(JSON.parse(s)) : no(new Error('shard ' + k + ' exited ' + code)));
}));
Promise.all(shards).then(parts => {
  const res = [].concat(...parts).sort((x, y) => x.i - y.i).filter(r => r.at[0].photo);
  const dep = r => r.tier <= 2 && r.worst > 2, note = r => r.tier === 3 && r.best <= 2;
  const groups = [['grid', res.filter(r => r.kind === 'photo')], ['demo', res.filter(r => r.kind === 'demo')], ['profiles', res.filter(r => r.kind === 'file')]];
  const lines = [];
  lines.push('photoradius: ' + res.length + ' photo profiles × ' + D.colours.length + ' colours, radii ' + radii.join(', ') + '; ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min on ' + n + ' processes');
  groups.forEach(([g, rs]) => {
    if (!rs.length) return;
    lines.push('\n' + g + ' (' + rs.length + ' profile' + (rs.length > 1 ? 's' : '') + ', ' + rs.length * D.colours.length + ' colours):');
    radii.forEach((rad, k) => {
      const cells = rs.map(r => r.at[k].cells).sort((x, y) => x - y), ms = rs.map(r => r.at[k].ms).sort((x, y) => x - y);
      let d = 0, nt = 0, w = 0;
      rs.forEach(r => Object.values(r.at[k].rows).forEach(x => { if (dep(x)) d++; if (note(x)) nt++; }));
      const med = v => v[Math.floor(v.length / 2)];
      lines.push('  ΔE2000 ' + rad + ': range ' + cells[0] + '–' + cells[cells.length - 1] + ' colours (median ' + med(cells) + '), judged in ' + (ms[0] / 1000).toFixed(1) + '–' + (ms[ms.length - 1] / 1000).toFixed(1) + ' s (median ' + (med(ms) / 1000).toFixed(1) + ' s) on one core; "depends on your exact skin" ' + d + '; a clash that suits somewhere ' + nt);
      if (k === 0) return;
      let gd = 0, ld = 0, gn = 0, ln = 0, wch = 0, bch = 0, ach = 0, profs = 0;
      const ex = [];
      rs.forEach(r => {
        let any = false;
        Object.keys(r.at[0].rows).forEach(c => {
          const x = r.at[0].rows[c], y = r.at[k].rows[c];
          if (dep(y) && !dep(x)) { gd++; any = true; if (ex.length < 12) ex.push(r.name + ' | ' + c + ' tier ' + y.tier + ', worst ' + x.worst + ' → ' + y.worst); }
          if (dep(x) && !dep(y)) ld++;
          if (note(y) && !note(x)) gn++;
          if (note(x) && !note(y)) ln++;
          if (x.worst !== y.worst) wch++;
          if (x.best !== y.best) bch++;
          if (x.acc !== y.acc) ach++;
        });
        if (any) profs++;
      });
      lines.push('    against ' + radii[0] + ': "depends" +' + gd + ' −' + ld + ' (on ' + profs + ' profiles); clash-suits notes +' + gn + ' −' + ln + '; worst tier changed ' + wch + ', best ' + bch + ', best at the neck ' + ach);
      if (g !== 'profiles') ex.forEach(e => lines.push('      ' + e));
    });
  });
  console.log(lines.join('\n'));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(res));
}).catch(e => { console.error(e.message); process.exit(1); });
}
