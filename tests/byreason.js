/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the Dresser's colour list sorted by reason (1.55): node tests/byreason.js. Exits 1 on failure.
   byReason (js/dress.js) puts the library in groups: Works here, one group for each rule that colours would bend, and
   Would break a rule. On random outfits and three invented colourings, for each piece:
     - every library colour is in one group, once, and in the group that wearing it gives: it is worn here, the whole
       outfit checked, and what E.fitFor says of it compared;
     - Works here is first, even when empty; then the notes, the largest first; then the colours that break a rule;
       inside a group the library's order stands;
     - a colour's place depends on the rest of the outfit only: with other colours worn in the piece itself, plain or
       patterned, every list is the same.
   And the page's sentence on such a colour (How it works, What still works here) is true of the same lists: no rule fails
   or bends enough for a mark where another colour does better, and some bring a small note that another would not (1.56).
   Mutation checks: six faults must each be caught. */
'use strict';
const list = require('./list'), size = require('./size');
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'body', 'proportion', 'dress']);
const E = window.VENGINE, D = window.VDATA, O = window.VOUTFIT, X = window.VDRESS, G = window.VGARM, VP = window.VPAT;
let seed = 1955; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const nameOf = h => (D.colours.find(q => q.hex.toLowerCase() === String(h).toLowerCase()) || { name: String(h).toUpperCase() }).name;
const by = (skin, hair, eyes, more) => Object.assign({ samples: { skin, hair, eyes }, manual: { skin: true, hair: true, eyes: true }, named: {}, hairStyle: 'short', season: 'winter' }, more);
const PROFILES = [by('#ddad98', '#6a4c39', '#6e818d'), by('#5b3a29', '#1c1614', '#2a1c14', { season: 'summer' }), by('#e8c4b0', '#b98a5a', '#7f97a8', { redness: 'some' })];
const calm = ['White', 'Light blue', 'Navy', 'Mid grey', 'Chocolate', 'Burgundy', 'Camel', 'Olive', 'Stone'];
function outfit(i) {
  const o = O.normOutfit(null);
  G.POSITIONS.forEach(pos => {
    const x = o[pos.key], kd = pick(pos.kinds); x.on = !pos.optional || rnd() < 0.4; x.kind = kd.id; x.pat = { type: 'solid' };
    const colour = i % 2 ? pick(D.colours).name : pick(calm); x.hex = D.colours.find(c => c.name === colour).hex;
    if (kd.cloths && kd.cloths.length) x.cloth = pick(kd.cloths);
    const t = pick(kd.pats.filter(t => t === 'solid' || !x.cloth || G.patOK(x.cloth, t)));
    if (t !== 'solid' && rnd() < 0.3) { const ty = VP.byId[t]; x.pat = { type: t, scale: +(ty.min + (ty.max - ty.min) * rnd()).toFixed(2), hex2: pick(D.colours).hex }; }
  });
  return O.normOutfit(o);
}
const cases = [];
for (let i = 0; i < size.n(16, 120); i++) { const p = PROFILES[i % 3], a = E.analyseProfile(E.seasonProfile(p)), o = O.engineOutfit(outfit(i), p, nameOf); ['shirt', 'tie', 'jacket', 'trousers', 'shoes'].filter(k => o[k]).slice(i % 2, i % 2 + 3).forEach(k => cases.push({ i, k, o, a, fit: E.fitFor(o, a, k) })); }
const text = gs => gs.map(g => g.id + ': ' + g.colours.map(c => c.name).join(', ')).join(' | ');
// the same list with other colours worn in the piece: worked out once, the faults are put in byReason
const others = cases.filter((c, n) => n % 3 === 0).map(c => ({ c, at: [0, 1].map(() => { const h = pick(D.colours); return { name: h.name, fit: E.fitFor(E.withPiece(c.o, c.k, h.hex, h.name), c.a, c.k), worn: h.hex }; }) }));

function problems(byReason, whole) {
  const bad = [], n = { lists: 0, none: 0, notes: 0, out: 0, others: 0 };
  cases.forEach(c => {
    const gs = byReason(c.fit, D.colours, c.o[c.k].hex), say = t => bad.push('outfit ' + c.i + ', ' + c.k + ': ' + t), seen = {}; n.lists++;
    if (gs[0].id !== 'ok') say('Works here is not first');
    if (!gs[0].colours.length) n.none++;
    gs.forEach((g, j) => {
      const at = g.colours.map(q => D.colours.indexOf(q)); if (at.some((x, m) => m && x < at[m - 1])) say(g.title + ': not in the library\'s order');
      if (g.id === 'out') { n.out++; if (j !== gs.length - 1) say('the colours that break a rule are not last'); }
      if (/^care-/.test(g.id)) { n.notes++; if (j > 1 && gs[j - 1].colours.length < g.colours.length) say(g.title + ' is larger than the group before it'); }
      if (j && !g.colours.length) say(g.title + ' is empty');
      if (g.title !== (g.id === 'ok' ? 'Works here' : g.id === 'out' ? 'Would break a rule' : 'With a note: ' + E.RULES[g.id.slice(5)].name)) say('"' + g.title + '" is not the name of ' + g.id);
      g.colours.forEach(q => { if (seen[q.name]) say(q.name + ' is in two groups'); seen[q.name] = g.id; });
    });
    D.colours.forEach(q => {
      const s = c.fit.judge(q.hex, q.name), want = s.state === 'care' ? 'care-' + s.id : s.state;
      if (seen[q.name] !== want) say(q.name + ' is under ' + seen[q.name] + ', not ' + want);
      // from the checks themselves: a colour that works leaves nothing against it that a colour of the same list avoids
      if (whole && seen[q.name] === 'out' && !E.checkOutfit(E.withPiece(c.o, c.k, q.hex, q.name), c.a).some(x => x.score < 0.5)) say(q.name + ' breaks no rule when it is worn');
    });
  });
  others.forEach(({ c, at }) => { const now = text(byReason(c.fit, D.colours, c.o[c.k].hex)); at.forEach(z => { n.others++; if (text(byReason(z.fit, D.colours, z.worn)) !== now) bad.push('outfit ' + c.i + ', ' + c.k + ': the list changes when ' + z.name + ' is worn there'); }); });
  return { bad, n };
}
const { bad, n } = problems(X.byReason, true);
['none', 'notes', 'out', 'others'].forEach(k => { if (!n[k]) bad.push('no case of "' + k + '": this proves nothing about it'); });
const again = f => (fit, cs, worn) => f(X.byReason(fit, cs).map(g => Object.assign({}, g, { colours: g.colours.slice() })), worn);
const MUT = [
  ['the colour worn put first', again((gs, worn) => { gs.forEach(g => g.colours.sort((a, b) => (b.hex === worn ? 1 : 0) - (a.hex === worn ? 1 : 0))); return gs; })],
  ['a colour that bends a rule put with those that work', again(gs => { const g = gs.find(x => /^care-/.test(x.id)); if (g) gs[0].colours = gs[0].colours.concat(g.colours.splice(0, 1)).sort((a, b) => D.colours.indexOf(a) - D.colours.indexOf(b)); return gs.filter((x, j) => !j || x.colours.length); })],
  ['the notes in no order', again(gs => { const c = gs.filter(x => /^care-/.test(x.id)).reverse(); return [gs[0]].concat(c, gs.filter(x => x.id === 'out')); })],
  ['an empty Works here left out', again(gs => gs.filter(g => g.colours.length))]
];
/* The sentence, from the checks themselves: every colour of the library worn in the piece, on some of the lists. */
const HTML = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8'), context = c => E.kindOf(c) === 'context';
const lists = cases.filter((c, i) => i % 4 === 0).map(c => {
  const all = D.colours.map(q => ({ q, ch: E.checkOutfit(E.withPiece(c.o, c.k, q.hex, q.name), c.a).filter(x => !context(x)) }));
  const short = (ch, id) => ch.filter(x => x.id === id && x.score < 0.7).reduce((s, x) => s + (1 - x.score) * (x.n || 1), 0), small = (ch, id) => ch.some(x => x.id === id && x.score >= 0.7 && x.score < 0.85);
  return { c, all, ids: [...new Set(all.flatMap(z => z.ch.map(x => x.id)))], short, small };
});
function sentence(html, byReason) {
  const out = []; let works = 0, notes = 0;
  const li = (html.match(/<li><strong>Unmarked[\s\S]*?<\/li>/) || [''])[0].replace(/<[^>]*>/g, '');
  lists.forEach(z => { const ok = new Set(byReason(z.c.fit, D.colours, z.c.o[z.c.k].hex)[0].colours.map(q => q.name));
    z.ids.forEach(id => { const best = Math.min(...z.all.map(x => z.short(x.ch, id))), free = z.all.some(x => !z.small(x.ch, id));
      z.all.forEach(x => { if (!ok.has(x.q.name)) return; works++; if (z.short(x.ch, id) > best + 0.05 && x.ch.some(y => y.id === id && y.score < 0.7 && !z.all.every(v => v.ch.some(u => u.id === id && u.text === y.text)))) out.push('outfit ' + z.c.i + ', ' + z.c.k + ': ' + x.q.name + ' is under Works here, and ' + id + ' bends where another colour does better'); if (free && z.small(x.ch, id)) notes++; }); }); });
  if (!works) out.push('the sentence: no colour works in any list, so this proves nothing');
  if (!/makes no rule fail, and bends none enough for a mark, where another colour would do better/.test(li)) out.push('the page does not say what Works here keeps');
  if (notes && !/can still bring a small note in the verdict that another colour would not/.test(li)) out.push('the page does not say that a colour that works can bring a small note: ' + notes + ' do');
  if (!notes) out.push('the page speaks of small notes, and no colour brings one');
  return { out, notes };
}
const told = sentence(HTML, X.byReason); told.out.forEach(x => bad.push(x));
[['the sentence as it stood until 1.56', HTML.replace(/<li><strong>Unmarked[\s\S]*?<\/li>/, '<li><strong>Unmarked:</strong> it keeps every rule as well as any colour could.</li>'), X.byReason],
  ['a colour that bends a rule under Works here, for the sentence', HTML, MUT[1][1]]].forEach(([w, h, f]) => MUT.push([w, null, () => sentence(h, f).out.length]));
let caught = 0; MUT.forEach(([what, f, own]) => { if (own ? own() : problems(f).bad.length) caught++; else bad.push('mutation check: "' + what + '" is not caught'); });
console.log('byreason: ' + n.lists + ' lists of ' + D.colours.length + ' colours, ' + n.notes + ' groups with a note, ' + n.out + ' that break a rule, ' + n.none + ' lists where nothing works; ' + n.others + ' with another colour worn there, the same; ' + caught + ' of ' + MUT.length + ' faults caught; ' + bad.length + ' problems');
if (bad.length) { list.show('the colour list by reason', bad, 12); process.exit(1); }
