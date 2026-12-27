/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the colours a button offers (1.54): node tests/offers.js. Exits 1 on failure.
   Until 1.54 three places cut the ranked colours (js/suggest.js, suggest) to a few before asking whether they fit, or
   did not ask: "Try …" under a check (js/dress.js, fixesFor), "Suggested for this outfit" (js/ui/dresser-editor.js) and
   "Swap for …" and "… as trousers instead" in the verdict (js/ui/dresser.js; since 1.54 offerFor and lowerFor in
   js/dress.js). On random outfits and three invented colourings, what each may offer is worked out here by trying every
   library colour, and the answers must agree:
     - Try: a piece gets no colour only when no library colour works there, and what it gets works;
     - the suggestions: none breaks a rule, and there are fewer than eight only when every colour left out breaks one
       or is within ΔE2000 6 of one shown;
     - Swap for: a colour that works when there is one, else one that only bends a rule, else one with which fewer
       rules fail, else no button;
     - as trousers: no more rules fail than now, and neither the trousers nor the new colour above them breaks a rule
       that another colour would keep (the new colour may when fewer rules fail).
   Mutation checks: the code of 1.53 put back at each place, and four smaller faults, must each be caught. */
'use strict';
const list = require('./list'), fs = require('fs'), path = require('path');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'body', 'proportion', 'dress']);
const E = window.VENGINE, D = window.VDATA, O = window.VOUTFIT, X = window.VDRESS, G = window.VGARM, VP = window.VPAT, VC = window.VC, size = require('./size');
let seed = 19542; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const nameOf = h => (D.colours.find(q => q.hex.toLowerCase() === String(h).toLowerCase()) || { name: String(h).toUpperCase() }).name;
const by = (skin, hair, eyes, more) => Object.assign({ samples: { skin, hair, eyes }, manual: { skin: true, hair: true, eyes: true }, named: {}, hairStyle: 'short', season: 'winter' }, more);
const PROFILES = [by('#ddad98', '#6a4c39', '#6e818d'), by('#5b3a29', '#1c1614', '#2a1c14', { season: 'summer' }), by('#e8c4b0', '#b98a5a', '#7f97a8', { redness: 'some' })];
const lab = h => VC.hexToLab(h), same = (a, b) => a.toLowerCase() === b.toLowerCase();
const failsOf = (o, a) => E.verdict(E.checkOutfit(o, a)).fails;

function outfit() {
  const o = O.normOutfit(null);
  G.POSITIONS.forEach(pos => {
    const x = o[pos.key], kd = pick(pos.kinds); x.on = !pos.optional || rnd() < 0.5; x.kind = kd.id; x.hex = pick(D.colours).hex; x.pat = { type: 'solid' };
    if (kd.cloths && kd.cloths.length) x.cloth = pick(kd.cloths);
    const t = pick(kd.pats.filter(t => t === 'solid' || !x.cloth || G.patOK(x.cloth, t)));
    if (t !== 'solid' && rnd() < 0.4) { const ty = VP.byId[t]; x.pat = { type: t, scale: +(ty.min + (ty.max - ty.min) * rnd()).toFixed(2), hex2: pick(D.colours).hex }; }
  });
  o.locks = {};
  return O.normOutfit(o);
}
const cases = [], add = n => { for (let j = 0; j < n; j++) { const p = PROFILES[j % 3]; cases.push({ i: cases.length, o: outfit(), p, a: E.analyseProfile(E.seasonProfile(p)) }); } };
add(size.n(24, 200));
seed = 1954; add(3);   // these hold the shirt that becomes trousers while every colour above them breaks a rule: seen while this was written
const SLOTS = ['shirt', 'tie', 'jacket', 'trousers', 'shoes', 'mid'];
const FITS = new Map(), fitOf = (id, eo, a, k) => { const key = id + '|' + k; if (!FITS.has(key)) FITS.set(key, E.fitFor(eo, a, k)); return FITS.get(key); };

/* What the editor asks for, as js/ui/dresser-editor.js does; the page check (tools/smoke.py, "The colours offered") holds the page to it. */
const editorList = (eo, a, k, f) => E.suggest(eo, a, k, 8, q => f.judge(q.hex, q.name).state !== 'out');

function problems(which, use) {
  const bad = [], n = { try: 0, none: 0, lists: 0, short: 0, swap: 0, noswap: 0, lower: 0, nolower: 0, bends: 0, fewer: 0 }, say = (c, t) => bad.push('outfit ' + c.i + ', ' + t);
  cases.forEach(c => {
    const o = c.o, a = c.a, eo = O.engineOutfit(o, c.p, nameOf), checks = E.checkOutfit(eo, a);
    if (which.try) checks.forEach(ch => {
      const fixes = use.fixesFor(ch, { o, a, nameOf, profile: c.p }), tries = fixes.filter(f => /^Try /.test(f.label));
      // only the checks whose fixes come from the colour step
      if (ch.score >= 0.85 || ch.fixes || ['accessory', 'sheen', 'formality', 'season', 'pattern'].indexOf(ch.group) >= 0 || ['shoe', 'band', 'brim'].indexOf(ch.id) >= 0 || fixes.length > tries.length) return;
      (ch.slots || []).filter(k => o[k] && o[k].on !== false).forEach(k => {
        const f = fitOf(c.i, eo, a, k), t = tries.find(x => x.slot === k);
        if (t) { n.try++; if (f.judge(t.hex, nameOf(t.hex)).state !== 'ok') say(c, ch.id + ': ' + t.label + ' does not work'); return; }
        if (fixes.length >= 2) return;
        n.none++;
        const w = D.colours.find(q => !same(q.hex, o[k].hex) && f.byHex[q.hex.toLowerCase()].state === 'ok');
        if (w) say(c, ch.id + ': no colour for the ' + k + ', though ' + w.name + ' works');
      });
    });
    SLOTS.filter(k => eo[k]).forEach((k, j) => {
      const f = fitOf(c.i, eo, a, k), st = h => f.byHex[h.toLowerCase()].state, any = s => D.colours.some(q => !same(q.hex, eo[k].hex) && st(q.hex) === s);
      if (which.list) {
        const got = use.editorList(eo, a, k, f); n.lists++;
        got.forEach(q => { if (st(q.hex) === 'out') say(c, k + ': suggests ' + q.name + ', which breaks a rule'); });
        if (got.length < 8) { n.short++; const w = D.colours.find(q => !same(q.hex, eo[k].hex) && st(q.hex) !== 'out' && got.every(g => VC.deltaE2000(lab(g.hex), lab(q.hex)) > 6)); if (w) say(c, k + ': ' + got.length + ' suggestions, though ' + w.name + ' could be the next'); }
      }
      if (which.swap) {
        const b = use.offerFor(eo, a, k, f), now = failsOf(eo, a), after = b && failsOf(E.withPiece(eo, k, b.hex, b.name), a);
        if (!b) { n.noswap++; if (any('ok') || any('care')) say(c, k + ': nothing to swap for, though a colour ' + (any('ok') ? 'works' : 'only bends a rule')); }
        else if (st(b.hex) === 'ok') n.swap++;
        else if (st(b.hex) === 'care') { n.bends++; if (any('ok')) say(c, k + ': swaps for ' + b.name + ', which bends a rule, though another works'); }
        else { n.fewer++; if (any('ok') || any('care') || after >= now) say(c, k + ': swaps for ' + b.name + ', which breaks a rule (' + now + ' fail now, ' + after + ' after)'); }
      }
      if (which.lower && eo.trousers && k !== 'trousers' && j === c.i % 2) {
        const b = use.lowerFor(eo, a, k);
        if (!b) { n.nolower++; return; }
        n.lower++;
        const low = Object.assign({}, eo, { trousers: Object.assign({}, eo.trousers, { hex: eo[k].hex, name: eo[k].name, pat: { type: 'solid' } }) }), then = E.withPiece(low, k, b.hex, b.name), now = failsOf(eo, a), after = failsOf(then, a);
        if (after > now) say(c, k + ' as trousers: ' + now + ' fail now, ' + after + ' after');
        if (E.fitFor(then, a, 'trousers').judge(eo[k].hex, eo[k].name).state === 'out') say(c, k + ' as trousers: the trousers break a rule');
        const lf = E.fitFor(low, a, k), s = lf.judge(b.hex, b.name).state;
        if (s === 'out' && after >= now || s !== 'ok' && lf.n.ok > (lf.judge(eo[k].hex, eo[k].name).state === 'ok' ? 1 : 0)) say(c, k + ' as trousers: ' + b.name + ' above them does not work, and another would');
      }
    });
  });
  return { bad, n };
}
const REAL = { fixesFor: X.fixesFor, editorList, offerFor: X.offerFor, lowerFor: X.lowerFor };
const { bad, n } = problems({ try: 1, list: 1, swap: 1, lower: 1 }, REAL);
['try', 'none', 'short', 'swap', 'noswap', 'bends', 'fewer', 'lower', 'nolower'].forEach(k => { if (!n[k]) bad.push('no case of "' + k + '": this proves nothing about it'); });

/* js/dress.js with a fault put back, run beside the real one. */
function dressWith(from, to) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'dress.js'), 'utf8');
  if (src.split(from).length !== 2) { bad.push('mutation check: nothing to change for ' + to); return X; }
  const w = Object.assign({}, window); new Function('window', src.replace(from, () => to))(w); return w.VDRESS;
}
const MUT = [
  ['Try: the six cut before the fit, as until 1.53', { try: 1 }, () => ({ fixesFor: dressWith("E.suggest(eo, ctx.a, k, 1, function (q) { return fitK.judge(q.hex, q.name).state === 'ok'; })[0]", "E.suggest(eo, ctx.a, k, 6).find(function (q) { return fitK.judge(q.hex, q.name).state === 'ok'; })").fixesFor })],
  ['the suggestions: fourteen cut before the fit, as until 1.53', { list: 1 }, () => ({ editorList: (eo, a, k, f) => E.suggest(eo, a, k, 14).filter(q => f.judge(q.hex, q.name).state !== 'out').slice(0, 8) })],
  ['Swap for: the first of the ranking, as until 1.53', { swap: 1 }, () => ({ offerFor: (eo, a, k) => E.suggest(eo, a, k, 1)[0] })],
  ['Swap for: a colour that breaks a rule, whatever fails after', { swap: 1 }, () => ({ offerFor: dressWith('return top && failsOf(E.withPiece(eo, k, top.hex, top.name), a) < (now == null ? failsOf(eo, a) : now) ? top : null;', 'return top;').offerFor })],
  ['Swap for: a colour that bends a rule before one that works', { swap: 1 }, () => ({ offerFor: dressWith('if (ok || care) return ok || care;', 'if (ok || care) return care || ok;').offerFor })],
  ['as trousers: the colour chosen with the old trousers, as until 1.53', { lower: 1 }, () => ({ lowerFor: (eo, a, k) => E.suggest(eo, a, k, 1)[0] })],
  ['as trousers: a colour that breaks a rule, counted against the outfit half changed', { lower: 1 }, () => ({ lowerFor: dressWith('best = offerFor(low, a, k, null, now);', 'best = offerFor(low, a, k);').lowerFor })],
  ['as trousers: the trousers not asked about', { lower: 1 }, () => ({ lowerFor: dressWith(" || E.fitFor(then, a, 'trousers').judge(x.hex, x.name).state === 'out'", '').lowerFor })]
];
let caught = 0;
MUT.forEach(([what, which, make]) => { const r = problems(which, Object.assign({}, REAL, make())); if (r.bad.length) caught++; else bad.push('mutation check: "' + what + '" is not caught'); });
console.log('offers: ' + cases.length + ' outfits; Try ' + n.try + ' (none works: ' + n.none + '); ' + n.lists + ' lists of suggestions (' + n.short + ' under eight); Swap for ' + n.swap + ' that work, ' + n.bends + ' that bend a rule, ' + n.fewer + ' with fewer failures, ' + n.noswap + ' none; as trousers ' + n.lower + ' (none: ' + n.nolower + '); ' + caught + ' of ' + MUT.length + ' faults caught; ' + bad.length + ' problems');
if (bad.length) { list.show('the colours offered', bad, 12); process.exit(1); }
