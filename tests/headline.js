/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the Dresser's headline agrees with its own check (1.53). Until 1.53 the headline and the list under it
   decided for themselves whether a colour at the face was a failure, and called most notes "Clashes with your skin.
   Swap the … and the rest can stay".
   Every library colour is worn as a shirt, a striped shirt, a jacket, a tie, a square and a tie with a coloured
   shirt, by invented colourings, with the piece kept and not kept. What the headline must say is read from the
   check's score and words and from the verdict's counts, not from the code that writes the headline. Every case is met
   (CASES: the reasons a colour at the face counts, alone and beside a failure, with nothing else failing and with
   another rule failing), or the test fails. Mutation checks: the headline of 1.52 put back, and five smaller faults,
   must each be caught. */
'use strict';
const list = require('./list');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'body', 'proportion', 'outfit']);
const E = window.VENGINE, D = window.VDATA, O = window.VOUTFIT, VC = window.VC;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const lch = (L, C, h) => VC.labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
const nameOf = h => (D.colours.find(q => q.hex.toLowerCase() === h.toLowerCase()) || { name: h.toUpperCase() }).name;

// the check's own words for each reason (js/checks/skin.js), and the headline's
const NOTE = { skin: 'Depends on your exact skin: ', temp: 'Temperature only, at the face: ', close: 'Close to your skin: ', heavy: 'Heavier than your face carries: ', small: 'A small accent, to note: ' };
const SAYS = { skin: /may not suit your exact skin/, temp: /(warm|cool) for your colouring, which on its own is only a note/, close: /close to your skin colour, which is a matter of taste/, heavy: /heavier than your face carries, which is a matter of degree/ };
const LISTED = c => c.name + ' ' + c.piece;

/* What is wrong with a headline, given the checks and the verdict's counts; [] when it agrees. */
function wrong(hd, v, checks, clashes, locks) {
  const bad = [], f = checks.find(c => c.id === 'face' && !c.depOnly && c.score < 0.85), all = hd.title + '. ' + hd.text;
  if (v.impossible) return hd.title === v.title && hd.text === v.text ? [] : ['an outfit that cannot be worn is not said first'];
  const fails = !!f && f.score < 0.5, note = !!f && !fails;
  if (/Clashes with your skin/.test(all) !== fails) bad.push(fails ? 'the check fails and the headline does not say it clashes' : 'says it clashes, and the check does not fail');
  if (!fails && (hd.title !== v.title || hd.level !== v.level)) bad.push('the title or colour is not the verdict\'s own');
  if (!fails && /\b[Ss]wap\b|not for you near the face|can stay/.test(hd.text.replace(v.text, ''))) bad.push('asks for a swap over a note');
  if (/(^|[.;] )[Nn]othing fails\.$/.test(hd.text) !== (note && v.fails === 0 && clashes.some(c => c.kind !== 'small'))) bad.push('"nothing fails" does not match ' + v.fails + ' failing');
  if (fails) {
    const m = hd.text.match(/ (\d+) other rules? fails? too/), kept = clashes.some(c => c.kind === 'fail' && locks[c.slot]);
    if ((m ? +m[1] : 0) !== v.fails - 1) bad.push('counts ' + (m ? m[1] : 'no') + ' other failures, not ' + (v.fails - 1));
    if (/the rest can stay/.test(hd.text) !== (v.fails === 1 && !kept)) bad.push(v.fails === 1 ? 'does not say the rest can stay, and nothing else fails' : 'says the rest can stay, and ' + (v.fails - 1) + ' more fail');
    if (/^You are keeping/.test(hd.text) !== kept) bad.push(kept ? 'does not say a failing piece is kept' : 'says a piece is kept that is not');
  } else if (note && v.fails === 0) {
    const m = hd.text.match(/(\d+) other things? to be aware of/), soft = clashes.some(c => c.kind !== 'small');
    if (soft && (m ? +m[1] : 0) !== v.warns - 1) bad.push('counts ' + (m ? m[1] : 'no') + ' other notes, not ' + (v.warns - 1));
  }
  // the list under it holds what the check holds against you, no more, each for the reason the check gives
  if (!f && clashes.length) bad.push('lists a piece the check does not');
  if (f) {
    if (!clashes.length) bad.push('the check names a piece and the list is empty');
    f.slots.forEach(k => { if (!clashes.some(c => c.slot === k)) bad.push('the list leaves out the ' + k); });
    clashes.forEach(c => {
      const what = LISTED(c), named = hd.text.indexOf(what) >= 0;
      if (c.piece !== 'shirt collar' && f.text.toLowerCase().indexOf(what.toLowerCase()) < 0) bad.push('lists the ' + what + ', which the check does not name');
      if (!fails && c.kind === 'fail') bad.push('lists the ' + what + ' as a failure over a note');
      if (!fails && f.text.indexOf(NOTE[c.kind]) < 0) bad.push('the list says ' + c.kind + ', the check does not');
      if (!fails && c.kind !== 'small' && !(named && SAYS[c.kind].test(hd.text))) bad.push('does not name the ' + what + ' for its reason, ' + c.kind);
      if (fails && named !== (c.kind === 'fail' && (!clashes.some(x => x.kind === 'fail' && locks[x.slot]) || !!locks[c.slot]))) bad.push((named ? 'names' : 'does not name') + ' the ' + what + ' (' + c.kind + ')');
    });
    if (fails && !clashes.some(c => c.kind === 'fail')) bad.push('the check fails and the list has only notes');
    if (note && /Clashes with your skin|Swap it/.test(f.text)) bad.push('the check itself asks for a swap over a note');
  }
  return bad;
}

/* The headline of 1.52, as js/ui/dresser.js had it: its list took only a pocket square and a flower for notes. */
function old(v, clashes, locks) {
  if (v.impossible) return { level: v.level, title: v.title, text: v.text };
  const and = xs => xs.length < 3 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
  const hard = clashes.filter(c => c.kind !== 'small'), kept = hard.filter(c => locks[c.slot]), others = Math.max(0, v.fails - 1);
  if (!hard.length) return { level: v.level, title: v.title, text: v.text };
  return { level: kept.length || v.level === 'bad' ? 'bad' : 'fix', title: 'Clashes with your skin',
    text: (kept.length ? 'You are keeping the ' + and(kept.map(LISTED)) + ', and ' + (kept.length > 1 ? 'they are' : 'it is') + ' not for you near the face. Changing the other pieces cannot fix that.'
      : 'Swap the ' + and(hard.map(LISTED)) + ' and the rest can stay.') + (others ? ' ' + others + ' other rule' + (others > 1 ? 's' : '') + ' fail' + (others > 1 ? '' : 's') + ' too.' : '') };
}
const MUTATIONS = {
  'the headline of 1.52 put back': old,
  // 1.53 as first drawn: "Swap the … and the rest can stay. 1 other rule fails too."
  'the rest can stay, beside another failure': (v, c, l) => { const h = E.headline(v, c, l); return Object.assign({}, h, { text: h.text.replace(/^(Swap the .*?)\. (?=\d+ other)/, '$1 and the rest can stay. ') }); },
  'the other failures not counted': (v, c, l) => { const h = E.headline(v, c, l); return Object.assign({}, h, { text: h.text.replace(/ \d+ other rules? fails? too\./, '') }); },
  'the first note taken for a failure': (v, c, l) => E.headline(v, c.map((x, i) => i ? x : Object.assign({}, x, { kind: 'fail' })), l),
  'a note left unsaid': (v, c, l) => E.headline(v, c.filter(x => x.kind === 'fail'), l),
  'the reasons exchanged': (v, c, l) => E.headline(v, c.map(x => Object.assign({}, x, { kind: { skin: 'close', close: 'skin', temp: 'heavy', heavy: 'temp' }[x.kind] || x.kind })), l)
};

const CASES = {}; ['skin', 'temp', 'close', 'heavy', 'small', 'fail'].forEach(k => { CASES[k + ', nothing else fails'] = 0; CASES[k + ', another rule fails'] = 0; });
['two reasons, all notes', 'a failure beside a note', 'a failing piece kept', 'cannot be worn'].forEach(k => { CASES[k] = 0; });
const faults = {}, caught = {}, first = {}; let n = 0;
Object.keys(MUTATIONS).forEach(k => { caught[k] = 0; });
function judge(o, a, locks, where) {
  const checks = E.checkOutfit(o, a), v = E.verdict(checks), clashes = E.skinClashes(o, a, checks), kinds = [...new Set(clashes.map(c => c.kind))];
  n++;
  if (v.impossible) CASES['cannot be worn']++;
  else {
    const hard = kinds.includes('fail'), others = v.fails - (hard ? 1 : 0);
    if (kinds.length === 1) CASES[kinds[0] + (others ? ', another rule fails' : ', nothing else fails')]++;
    if (kinds.length > 1) CASES[hard ? 'a failure beside a note' : 'two reasons, all notes']++;
    if (hard && clashes.some(c => c.kind === 'fail' && locks[c.slot])) CASES['a failing piece kept']++;
  }
  wrong(E.headline(v, clashes, locks), v, checks, clashes, locks).forEach(b => { const k = b.replace(/the [A-Z].*? (?=for|which|\(|as)/, 'a piece '); faults[k] = (faults[k] || 0) + 1; first[k] = first[k] || b + ' (' + where + ')'; });
  Object.keys(MUTATIONS).forEach(k => { if (wrong(MUTATIONS[k](v, clashes, locks), v, checks, clashes, locks).length) caught[k]++; });
}

for (let i = 0; i < 16; i++) {
  const L = 25 + rnd() * 67, ey = pick(D.features.eyes);
  const p = { samples: { white: null, skin: lch(L, Math.max(8, 28 - Math.abs(L - 62) * 0.4), 50 + rnd() * 14), hair: lch(6 + rnd() * 80, 15, 55), eyes: ey.hex }, manual: { skin: true, hair: true, eyes: true }, named: {}, useWhite: true,
    hairStyle: pick(['none', 'short', 'long']), grey: 0, season: 'winter', redness: pick(['none', 'none', 'mild']), underEye: 'none', undertone: pick([null, null, 'cool', 'warm']), clarity: pick([null, null, 'soft', 'clear']), paleTest: null, eyeName: ey.id, measurements: {} };
  const a = E.analyseProfile(p), pc = (kind, hex, cloth, pat) => ({ on: true, kind, hex, cloth, pat: pat || { type: 'solid' } });
  ['shirt', 'stripe', 'jacket', 'tie', 'square', 'two', 'collar', 'barefoot'].forEach(S => D.colours.forEach((c, ci) => {
    if (S === 'barefoot' && ci % 20) return;
    const raw = { occasion: S === 'tie' ? 'business' : 'smart', acc: {} };
    ['hat', 'tie', 'scarf', 'mid', 'jacket', 'coat', 'square', 'boutonniere', 'socks', 'gloves'].forEach(k => { raw[k] = { on: false }; });
    // every third colour is worn with trousers a near match of the jacket, so that another rule fails too
    Object.assign(raw, { shirt: pc('shirt', '#f7f6f2', 'poplin'), jacket: pc('blazer', '#1d2a44', 'hopsack'), trousers: pc('trousers', ci % 3 ? '#8e9196' : '#22304e', 'flannel'), shoes: pc('derby', '#4a3326', 'calf') });
    if (S === 'shirt' || S === 'two') raw.shirt.hex = c.hex;
    if (S === 'stripe') raw.shirt.pat = { type: 'stripe', hex2: c.hex };
    if (S === 'collar') { raw.shirt.hex = pick(D.colours).hex; raw.shirt.collarHex = c.hex; }
    if (S === 'jacket') raw.jacket.hex = c.hex;
    if (S === 'tie' || S === 'two') raw.tie = pc('tie', S === 'two' ? pick(D.colours).hex : c.hex, 'silktwill');
    if (S === 'square') raw.square = pc('square', c.hex, 'silktwill');
    const o = O.engineOutfit(O.normOutfit(raw), p, nameOf);
    if (S === 'barefoot') { o.shirt = Object.assign({}, o.shirt, { hex: c.hex, name: c.name, kind: 'tee' }); o.tie = { hex: '#5e1f2c', name: 'Burgundy', kind: 'tie', cloth: 'silktwill', pat: { type: 'solid' } }; }   // a tie with no collar cannot be worn
    const slot = S === 'jacket' || S === 'tie' || S === 'square' ? S : 'shirt';
    [{}, { [slot]: true }].forEach(locks => judge(o, a, locks, 'colouring ' + i + ', ' + S + ' ' + c.name));
  }));
}
const out = Object.keys(faults).map(k => faults[k] + ' × ' + first[k]);
Object.keys(CASES).forEach(k => { if (!CASES[k]) out.push('never met, so nothing is proved of it: ' + k); });
Object.keys(caught).forEach(k => { if (!caught[k]) out.push('mutation check: not caught: ' + k); });
if (process.argv.includes('--cases')) console.log(CASES, caught);
if (out.length) { list.show('headline: ' + out.length + ' problems in ' + n + ' outfits', out, 20); process.exit(1); }
console.log('headline: the Dresser\'s headline agrees with its check in ' + n + ' outfits (' + Object.keys(CASES).length + ' cases, each met; ' + Object.keys(MUTATIONS).length + ' faults put back, each caught)');
