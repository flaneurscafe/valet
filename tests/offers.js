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
       that another colour would keep (the new colour may when fewer rules fail);
     - a contrast collar that clashes with the skin (1.58): what mends it is a colour for the collar, one with which it no
       longer clashes and the verdict is no worse, and the shirt's body stays; no colour only when none does that. The body gets
       a colour only when it clashes too;
     - the light-dark step read from a contrast collar (1.59): the same, and the step must pass with the new collar; never a
       colour for the shirt's body, which leaves the step as it is.
   Mutation checks: the code of 1.53 put back at each place, that of 1.57 for the collar, that of 1.58 for the step, and twelve smaller faults, must each be caught. */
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

/* Contrast collars: every library colour as the collar of three shirts in turn, on the three colourings and occasions, at the
   full size; a part of them before a commit. Every colour a collar may have is tried: the library's and the shirt's own. */
const collars = []; for (let i = 0, m = size.n(41, 738); i < m; i++) {
  const p = PROFILES[i % 3], o = O.normOutfit(null), c = D.colours[(i * 5 + Math.floor(i / 82)) % 82]; o.locks = {}; o.occasion = ['smart', 'casual', 'business'][Math.floor(i / 3) % 3];
  o.shirt.kind = 'shirt'; o.shirt.pat = { type: 'solid' }; o.shirt.hex = D.colours.find(q => q.name === ['White', 'Sky blue', 'Orange'][Math.floor(i / 9) % 3]).hex; o.shirt.collarHex = c.hex; o.jacket.on = i % 2 === 0; o.tie.on = i % 4 === 0;
  collars.push({ i, name: c.name, o, p, a: E.analyseProfile(E.seasonProfile(p)) });
}
const LIB = D.colours;
function collarProblems(use) {
  const r = collarPass(use, collars);
  /* The whole library always holds a collar that mends it, so "nothing to offer" is met with a library of the colours that
     do not (those that clash too, or leave more against the outfit), on a shirt whose own colour clashes as well. */
  try {
    collars.slice(0, size.n(41, 246)).forEach((c, i) => {
      const o = JSON.parse(JSON.stringify(c.o)); o.shirt.hex = LIB.find(q => q.name === ['Orange', 'Tomato', 'Cobalt'][i % 3]).hex;
      const eo = O.engineOutfit(o, c.p, nameOf), was = E.checkOutfit(eo, c.a), v0 = E.verdict(was); if (!E.skinClashes(eo, c.a, was).some(x => x.collar)) return;
      D.colours = LIB.filter(q => { const t = E.withPiece(eo, 'collar', q.hex, q.name), ch = E.checkOutfit(t, c.a), v = E.verdict(ch); return E.skinClashes(t, c.a, ch).some(x => x.collar) || v.fails > v0.fails || v.fails === v0.fails && v.warns > v0.warns; });
      const s = collarPass(use, [Object.assign({}, c, { o })]); D.colours = LIB; s.bad.forEach(b => r.bad.push('a small library, ' + b)); r.n.few = (r.n.few || 0) + s.n.collar; r.n.none += s.n.none;
    });
  } finally { D.colours = LIB; }
  return r;
}
function collarPass(use, of) {
  const bad = [], n = { collar: 0, both: 0, own: 0, white: 0, other: 0, bends: 0, none: 0 };
  of.forEach(c => {
    const say = t => bad.push('collar ' + c.i + ', ' + c.name + ': ' + t), eo = O.engineOutfit(c.o, c.p, nameOf), checks = E.checkOutfit(eo, c.a), cl = E.skinClashes(eo, c.a, checks), now = E.verdict(checks);
    if (!cl.some(x => x.collar)) return;
    n.collar++; const body = cl.some(x => x.slot === 'shirt' && !x.collar), b = use.collarFor(eo, c.a); if (body) n.both++;
    const f = E.fitFor(eo, c.a, 'collar'), mends = h => { const t = E.withPiece(eo, 'collar', h, nameOf(h)), v = E.verdict(E.checkOutfit(t, c.a)); return f.judge(h, nameOf(h)).state !== 'out' && !E.skinClashes(t, c.a).some(x => x.collar) && (v.fails < now.fails || v.fails === now.fails && v.warns <= now.warns); };
    if (!b) { n.none++; const w = D.colours.map(q => q.hex).concat(eo.shirt.hex).find(mends); if (w) say('no collar offered, though ' + nameOf(w) + ' works'); }
    else { if (!mends(b.hex)) say(b.name + ' is offered, and does not mend it'); if (f.judge(b.hex, b.name).state !== 'ok') { n.bends++; const w = D.colours.map(q => q.hex).concat(eo.shirt.hex).find(h => mends(h) && f.judge(h, nameOf(h)).state === 'ok'); if (w) say(b.name + ' bends a rule, though ' + nameOf(w) + ' keeps every one'); } if (!!b.own !== same(b.hex, eo.shirt.hex)) say('the shirt\'s own colour is not said as that'); n[b.own ? 'own' : b.name === 'White' ? 'white' : 'other']++; }
    const fixes = use.fixesFor(checks.find(x => x.id === 'face'), { o: c.o, a: c.a, nameOf, profile: c.p }), forBody = fixes.filter(x => /^Try .* shirt$/.test(x.label));
    if (!body && forBody.length) say('"' + forBody[0].label + '" for a clash of the collar alone');
    if (b) {
      const o2 = JSON.parse(JSON.stringify(c.o)), was = o2.shirt.hex; if (!fixes[0]) { say('no fix under the check'); return; }
      fixes[0].apply(o2); const e2 = O.engineOutfit(o2, c.p, nameOf);
      if (o2.shirt.hex !== was) say('the fix changes the shirt'); if (E.skinClashes(e2, c.a).some(x => x.collar)) say('the fix leaves the collar clashing: ' + fixes[0].label);
      if (b.own && o2.shirt.collarHex) say('a collar in the shirt\'s own colour is kept as a contrast collar');
    }
  });
  return { bad, n };
}
/* The light-dark step under a contrast collar: the same outfits, all with a jacket, and the jacket's colour near the collar's in
   every third, where the step fails. Then a library of only the collars that do not mend it, where there must be no offer. */
const steps = collars.map((c, i) => { const o = JSON.parse(JSON.stringify(c.o)); o.jacket.on = true; if (i % 3 === 0) o.jacket.hex = o.shirt.collarHex; return Object.assign({}, c, { o }); });
function stepProblems(use) {
  const bad = [], n = { step: 0, fail: 0, none: 0, white: 0, own: 0, other: 0, few: 0 }, passes = ch => !ch.some(x => x.id === 'step' && x.score < 0.85);
  const mends = (eo, a, now, f) => q => { const t = E.withPiece(eo, 'collar', q.hex, q.name), ch = E.checkOutfit(t, a), v = E.verdict(ch); return f.judge(q.hex, q.name).state !== 'out' && passes(ch) && !E.skinClashes(t, a, ch).some(x => x.collar) && (v.fails < now.fails || v.fails === now.fails && v.warns <= now.warns); };
  const one = (c, small) => {
    const eo = O.engineOutfit(c.o, c.p, nameOf), checks = E.checkOutfit(eo, c.a), st = checks.find(x => x.id === 'step' && x.score < 0.85); if (!st || !eo.shirt.collarHex || same(eo.shirt.collarHex, eo.shirt.hex)) return;
    const say = t => bad.push((small ? 'a small library, ' : '') + 'step ' + c.i + ', ' + c.name + ': ' + t), own = { hex: eo.shirt.hex, name: eo.shirt.name }, now = E.verdict(checks);
    small ? n.few++ : n.step++; if (!small && st.score < 0.5) n.fail++;
    const works = mends(eo, c.a, now, E.fitFor(eo, c.a, 'collar')), got = use.fixesFor(st, { o: c.o, a: c.a, nameOf, profile: c.p }), b = got.find(x => x.slot === 'shirt'), any = D.colours.concat([own]).find(works);
    if (!b) { n.none++; if (any) say('no collar offered, though ' + any.name + ' mends the step'); return; }
    if (!/ collar$|^A collar /.test(b.label)) say('"' + b.label + '" for a step read from the collar');
    const o2 = JSON.parse(JSON.stringify(c.o)); b.apply(o2); const e2 = O.engineOutfit(o2, c.p, nameOf), ch2 = E.checkOutfit(e2, c.a), v2 = E.verdict(ch2);
    if (o2.shirt.hex !== c.o.shirt.hex) say(b.label + ' changes the shirt'); if (!passes(ch2)) say(b.label + ' leaves the step as it was'); if (E.skinClashes(e2, c.a, ch2).some(x => x.collar)) say(b.label + ' clashes with the skin');
    if (v2.fails > now.fails || v2.fails === now.fails && v2.warns > now.warns) say(b.label + ' makes the verdict worse');
    if (!small) n[!o2.shirt.collarHex ? 'own' : / White /.test(b.label) ? 'white' : 'other']++;
  };
  steps.forEach(c => one(c, false));
  try {
    steps.slice(0, size.n(41, 246)).forEach((c, i) => {   // the shirt in the jacket's colour, so its own collar does not mend the step either
      const o = JSON.parse(JSON.stringify(c.o)); o.shirt.hex = o.jacket.hex; const eo = O.engineOutfit(o, c.p, nameOf), ch = E.checkOutfit(eo, c.a); if (passes(ch) || same(o.shirt.collarHex, o.shirt.hex)) return;
      const works = mends(eo, c.a, E.verdict(ch), E.fitFor(eo, c.a, 'collar')); D.colours = LIB.filter(q => !works(q)); one(Object.assign({}, c, { o }), true); D.colours = LIB;
    });
  } finally { D.colours = LIB; }
  return { bad, n };
}
const REAL = { collarFor: X.collarFor, fixesFor: X.fixesFor, editorList, offerFor: X.offerFor, lowerFor: X.lowerFor };
const { bad, n } = problems({ try: 1, list: 1, swap: 1, lower: 1 }, REAL), col = collarProblems(REAL), stp = stepProblems(REAL); bad.push(...col.bad, ...stp.bad);
['step', 'fail', 'none', 'white', 'own', 'few'].forEach(k => { if (!stp.n[k]) bad.push('no light-dark step under a contrast collar of "' + k + '": this proves nothing about it'); });
['collar', 'both', 'own', 'white', 'none'].forEach(k => { if (!col.n[k]) bad.push('no contrast collar of "' + k + '": this proves nothing about it'); });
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
const COLLAR = [
  ['a body colour for the collar, as until 1.57', () => ({ collarFor: (eo, a) => X.offerFor(eo, a, 'shirt'), fixesFor: dressWith("mine.some(function (x) { return x.collar; })", 'false').fixesFor })],
  ['the collar not asked whether it still clashes', () => { const w = dressWith(" || E.skinClashes(t, a, checks).some(function (x) { return x.collar; })", '').collarFor; return { collarFor: (eo, a) => { const x = w(eo, a); return x && x.own ? { hex: eo.shirt.hex, name: eo.shirt.name, own: true } : x; } }; }],
  ['a collar that bends a rule before one that keeps them all', () => ({ collarFor: dressWith("[st === 'ok' ? 0 : 1, v.fails, v.warns,", "[st === 'ok' ? 1 : 0, v.fails, v.warns,").collarFor })],
  ['a collar with more notes', () => ({ collarFor: dressWith(' || v.fails === now.fails && v.warns > now.warns', '').collarFor })],
  ['never a collar', () => ({ collarFor: () => null })],
  ["the shirt's own colour kept as a contrast", () => ({ fixesFor: dressWith('if (c.own) delete o.shirt.collarHex; else o.shirt.collarHex = c.hex;', 'o.shirt.collarHex = c.hex;').fixesFor })]
];
const STEP = [
  ['a body colour for the step, as until 1.58', dressWith("const step = c.id === 'step'", "const step = false && c.id === 'step'")],
  ['a collar that leaves the step as it was', dressWith("step ? 'step' : null", 'null')],
  ['a collar that clashes with the skin', dressWith(" || E.skinClashes(t, a, checks).some(function (x) { return x.collar; })", '')],
  ['never a collar for the step', dressWith("if (cb) out.push({ label: cb.own", "if (cb && !step) out.push({ label: cb.own")]
];
let caught = 0;
STEP.forEach(([what, w]) => { const r = stepProblems({ fixesFor: w.fixesFor }); if (process.env.SHOW) console.log(what, r.bad.length, r.bad[0]); if (r.bad.length) caught++; else bad.push('mutation check: "' + what + '" is not caught'); });
COLLAR.forEach(([what, make]) => { const r = collarProblems(Object.assign({}, REAL, make())); if (process.env.SHOW) console.log(what, r.bad.length, r.bad[0]); if (r.bad.length) caught++; else bad.push('mutation check: "' + what + '" is not caught'); });
MUT.forEach(([what, which, make]) => { const r = problems(which, Object.assign({}, REAL, make())); if (r.bad.length) caught++; else bad.push('mutation check: "' + what + '" is not caught'); });
console.log('offers: ' + cases.length + ' outfits; Try ' + n.try + ' (none works: ' + n.none + '); ' + n.lists + ' lists of suggestions (' + n.short + ' under eight); Swap for ' + n.swap + ' that work, ' + n.bends + ' that bend a rule, ' + n.fewer + ' with fewer failures, ' + n.noswap + ' none; as trousers ' + n.lower + ' (none: ' + n.nolower + '); ' + col.n.collar + ' contrast collars that clash (the shirt too: ' + col.n.both + '), mended by ' + col.n.white + ' white, ' + col.n.own + ' in the shirt\'s own colour, ' + col.n.other + ' other (' + col.n.bends + ' bend a rule where none keeps them all); ' + col.n.few + ' more with a small library, ' + col.n.none + ' of them with none to offer; ' + stp.n.step + ' light-dark steps read from a contrast collar (' + stp.n.fail + ' fail), mended by ' + stp.n.white + ' white, ' + stp.n.own + ' in the shirt\'s own colour, ' + stp.n.other + ' other, with ' + stp.n.few + ' more in a small library, ' + stp.n.none + ' in all with none to offer; ' + caught + ' of ' + (MUT.length + COLLAR.length + STEP.length) + ' faults caught; ' + bad.length + ' problems');
if (bad.length) { list.show('the colours offered', bad, 12); process.exit(1); }
