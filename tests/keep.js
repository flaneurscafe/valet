/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — Keep this, fix the rest (js/suggest.js, rescue), since 1.57: node tests/keep.js. Exits 1 on failure.
   On quiet outfits with nothing against them, on vivid trousers with their colour repeated at the neck, and on random
   outfits that can be worn, on three invented colourings, each of the main pieces is kept in turn:
     - an outfit without a note comes back as it was;
     - the kept piece and the locked ones are as they were;
     - what the verdict says is never worse than before: not more that is impossible, then fails, then notes;
     - every piece changed, added or taken off mends a note: put back alone, the verdict is worse;
     - a piece in the kept piece's colour is as it was, unless it fails a rule or a note is about the two together.
   Mutation checks: five faults must each be caught, the code as it was until 1.56 among them. */
'use strict';
const fs = require('fs'), path = require('path'), list = require('./list'), size = require('./size');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'body', 'proportion', 'dress']);
const E = window.VENGINE, D = window.VDATA, G = window.VGARM, VC = window.VC, O = window.VOUTFIT, VP = window.VPAT;
let seed = 1957; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const by = (skin, hair, eyes, more) => Object.assign({ samples: { skin, hair, eyes }, manual: { skin: true, hair: true, eyes: true }, named: {}, hairStyle: 'short', season: 'winter' }, more);
const FACES = [by('#ddad98', '#6a4c39', '#6e818d'), by('#5b3a29', '#1c1614', '#2a1c14', { season: 'summer' }), by('#e8c4b0', '#b98a5a', '#7f97a8', { redness: 'some' })].map(p => ({ p, a: E.analyseProfile(E.seasonProfile(p)) }));
const nameOf = h => (D.colours.find(q => q.hex.toLowerCase() === String(h).toLowerCase()) || { name: String(h).toUpperCase() }).name;
const col = n => D.colours.find(c => c.name === n).hex, P = (n, kind, cloth) => ({ hex: col(n), name: n, kind, cloth, pat: { type: 'solid' } });
const verdictOf = (o, a) => E.verdict(E.checkOutfit(o, a));
const cases = [];
const put = (what, o, f, keeps) => keeps.forEach(k => { if (o[k]) cases.push({ what, o, a: FACES[f].a, k, locks: {} }); });
const QUIET = []; ['Mid grey', 'Charcoal', 'Navy', 'Stone'].forEach(t => ['Navy', 'Mid grey', 'Charcoal'].forEach(j => ['Navy', 'Burgundy', 'Forest'].forEach(n => { if (t !== j) QUIET.push([t, j, n]); })));
for (let i = 0; i < size.n(9, QUIET.length); i++) { const [t, j, n] = QUIET[(i * 5) % QUIET.length]; put('quiet', { occasion: i % 3 === 2 ? 'business' : 'smart', shirt: P('White', 'shirt', 'poplin'), trousers: P(t, 'trousers', 'flannel'), jacket: P(j, 'blazer', 'hopsack'), tie: P(n, 'tie', 'silktwill'), shoes: P('Chocolate', 'derby', 'calf') }, i % 3 === 1 ? 0 : i % 3, ['trousers', 'jacket'].slice(0, 1 + i % 2)); }
const VIVID = []; ['Crimson', 'Royal blue', 'Orange', 'Cobalt', 'Raspberry'].forEach(t => ['tie', 'scarf', 'square'].forEach(s => VIVID.push([t, s])));
for (let i = 0; i < size.n(12, 45); i++) { const [t, s] = VIVID[i % 15], o = { occasion: 'smart', shirt: P('White', 'shirt', 'poplin'), trousers: P(t, 'trousers', 'cotton'), jacket: P(i % 2 ? 'Navy' : 'Mid grey', 'blazer', 'hopsack'), shoes: P('Chocolate', 'derby', 'calf') }; o[s] = P(t, s, s === 'tie' ? 'silktwill' : 'linen'); put('vivid', o, Math.floor(i / 5) % 3, ['trousers']); }
function random() {
  const o = O.normOutfit(null);
  G.POSITIONS.forEach(pos => { const x = o[pos.key], kd = pick(pos.kinds); x.on = !pos.optional || rnd() < 0.35; x.kind = kd.id; x.pat = { type: 'solid' }; x.hex = pick(D.colours).hex; if (kd.cloths && kd.cloths.length) x.cloth = pick(kd.cloths);
    const t = pick(kd.pats.filter(t => t === 'solid' || !x.cloth || G.patOK(x.cloth, t))); if (t !== 'solid' && rnd() < 0.3) { const ty = VP.byId[t]; x.pat = { type: t, scale: +(ty.min + (ty.max - ty.min) * rnd()).toFixed(2), hex2: pick(D.colours).hex }; } });
  // sometimes the tie, or the scarf, in the trousers' colour
  if (rnd() < 0.4) { const k = pick(['tie', 'scarf']); o[k].on = true; o[k].hex = o.trousers.hex; o[k].pat = { type: 'solid' }; }
  return O.normOutfit(o);
}
for (let i = 0, tries = 0; i < size.n(15, 90) && tries < 5000; tries++) {
  const f = i % 3, o = O.engineOutfit(random(), FACES[f].p, nameOf); if (verdictOf(o, FACES[f].a).impossible) continue;
  put('random', o, f, [['trousers', 'shirt', 'jacket'][i % 3] in o ? ['trousers', 'shirt', 'jacket'][i % 3] : 'trousers']);
  if (i % 4 === 3) cases[cases.length - 1].locks = { shoes: true, shirt: true };
  i++;
}

const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
// what the verdict says, worst first; then how much the notes weigh
const says = (o, a) => { const ch = E.checkOutfit(o, a), v = E.verdict(ch); return [v.impossible || 0, v.fails, v.warns, Math.round(1e6 * E.penalty(ch.filter(c => c.score < 0.85)))]; };
const worse = (x, y) => { for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 1) return x[i] > y[i]; else if (i < 3 && x[i] !== y[i]) return x[i] > y[i]; return false; };
const near = (x, hex) => [x.hex].concat(x.pat && x.pat.type !== 'solid' && x.pat.hex2 ? [x.pat.hex2] : []).some(h => VC.deltaE2000(VC.hexToLab(h), VC.hexToLab(hex)) <= E.PARAMS.nearTo);
function problems(rescue) {
  const bad = [], n = { clean: 0, mended: 0, changed: 0, repeats: 0, freed: 0 };
  cases.forEach((c, i) => {
    const { o, a, k } = c, r = rescue(o, a, k, c.locks).outfit, was = says(o, a), is = says(r, a), say = t => bad.push('case ' + i + ' (' + c.what + ', keep the ' + k + '): ' + t);
    const moved = G.POSITIONS.map(p => p.key).filter(q => !same(o[q], r[q]));
    if (!was[0] && !was[1] && !was[2]) { n.clean++; if (moved.length) say('nothing was wrong, and it changes the ' + moved.join(', ')); return; }
    if (moved.some(q => q === k || c.locks[q])) say('it changes a piece that is kept or locked');
    if (worse(is, was)) say('the verdict goes from ' + was + ' to ' + is); else if (worse(was, is)) n.mended++;
    moved.forEach(q => { n.changed++; const t = Object.assign({}, r); t[q] = o[q]; if (!worse(says(t, a), is)) say('the ' + q + ' is ' + (!r[q] ? 'taken off' : !o[q] ? 'added' : 'changed') + ' for nothing the verdict says'); });
    const against = E.checkOutfit(o, a).filter(x => x.score < 0.85 && E.kindOf(x) !== 'context');
    G.POSITIONS.forEach(p => {
      const q = p.key; if (q === k || !o[q] || !near(o[q], o[k].hex)) return;
      const free = against.some(x => (x.slots || []).includes(q) && (x.score < 0.5 || (x.slots || []).includes(k)));
      if (!free) { n.repeats++; if (moved.includes(q)) say('the ' + q + ' repeats its colour, and is ' + (r[q] ? 'changed' : 'taken off')); } else if (moved.includes(q)) n.freed++;
    });
  });
  return { bad, n };
}
const { bad, n } = problems(E.rescue);
Object.keys(n).forEach(k => { if (!n[k]) bad.push('no case of "' + k + '": this proves nothing about it'); });

/* js/suggest.js with a fault put back, beside the real one. */
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'suggest.js'), 'utf8');
function rescueWith(...prs) {
  let src = SRC; prs.forEach(([from, to]) => { if (src.split(from).length !== 2) bad.push('mutation check: nothing to change for ' + to); src = src.replace(from, () => to); });
  const w = Object.assign({}, window, { VENGINE: Object.assign({}, E) }); new Function('window', src)(w); return w.VENGINE.rescue;
}
const HOLD = ['repeatsOf(o, p, keep).forEach(function (k) { lock[k] = true; });', ''], IDLE = ['cur = undoIdle(cur, o, p);', ''], FINE = ['fine = !start[0] && !start[1] && !start[2];', 'fine = false;'], GUARD = ['if (!better(standing(cur, p), start)) cur = o;', ''];
const MUT = [
  ['as it was until 1.56', [HOLD, FINE, IDLE, GUARD]],
  ['an outfit without a note searched, and the cheapest taken', [FINE, IDLE, GUARD]],
  ['changes that mend no note kept', [IDLE]],
  ['repeats not kept', [HOLD]],
  ['a repeat kept though it fails a rule', [['(c.score < 0.5 || s.indexOf(keep) >= 0)', 'false']]]
];
let caught = 0; MUT.forEach(([what, prs]) => { const r = problems(rescueWith(...prs)); if (r.bad.length || !r.n.freed) caught++; else bad.push('mutation check: "' + what + '" is not caught'); if (process.env.SHOW) console.log(what, r.bad.length, r.n, r.bad.slice(0, 2)); });
console.log('keep: ' + cases.length + ' cases; ' + n.clean + ' with nothing wrong, left as they are; ' + n.mended + ' mended with ' + n.changed + ' changes, each of which mends a note; ' + n.repeats + ' repeats kept, ' + n.freed + ' that fail or clash with the piece changed; ' + caught + ' of ' + MUT.length + ' faults caught' + size.note([[size.n(9, QUIET.length) + size.n(12, 45) + size.n(15, 90), QUIET.length + 135, 'outfits']]) + '; ' + bad.length + ' problems');
if (bad.length) { list.show('Keep this, fix the rest', bad, 12); process.exit(1); }
