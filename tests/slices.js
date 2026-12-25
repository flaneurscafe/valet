/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — What goes together worked out a little at a time (js/study.js, the ...Steps functions; 1.50).
     1. One step holds no more than one piece of real work: one fitFor, or one check of an outfit. The page's slices
        (js/ui/palette.js) are made of these, so this is what keeps them short, without a clock.
        Mutation check: the same work in one step, as until 1.49, must fail.
     2. Stopped after any step, the lists' work leaves nothing wrong behind: another colour near the face finished with
        the same cache, and another season with its own, are what a fresh start gives, and every verdict kept is whole.
        Mutation check: a verdict kept before its last step must fail.
     3. The same for the tested combinations, stopped at some of their steps (more at release), then finished.
   That the page stops and starts them at the right moments is checked by tools/smoke.py (--slices), in a browser. */
'use strict';
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine', 'suggest', 'outfit', 'study']);
const E = window.VENGINE, D = window.VDATA, ST = window.VSTUDY, size = require('./size');
const nameOf = h => { const c = D.colours.find(x => x.hex.toLowerCase() === String(h).toLowerCase()); return c ? c.name : String(h).toUpperCase(); };
const at = s => E.analyseProfile(E.seasonProfile(D.demo, s)), W = at('winter'), S = at('summer');
const fail = m => { console.log('slices: ' + m); process.exitCode = 1; }, text = x => JSON.stringify(x);

// 1. the work in each step: calls of fitFor, and of checkOutfit outside one
const heavy = ['fitFor', 'checkOutfit'], was = {}; let calls = 0, inside = 0;
heavy.forEach(k => { was[k] = E[k]; E[k] = function () { if (!inside) calls++; inside++; try { return was[k].apply(this, arguments); } finally { inside--; } }; });
function steps(gen) { let n = 0, most = 0, all = 0, r; do { calls = 0; r = gen.next(); n++; all += calls; most = Math.max(most, calls); } while (!r.done); return { n, most, all, value: r.value }; }
const faces = ST.coreSets(W).face.map(c => c.hex), full = ST.newCache();
const lists = steps(ST.bothSteps(faces[0], null, W, nameOf, full)), trios = steps(ST.testedSteps(W, nameOf, full));
heavy.forEach(k => { E[k] = was[k]; });
[['the two lists', lists], ['the tested combinations', trios]].forEach(x => { if (x[1].most !== 1) fail('a step of ' + x[0] + ' does ' + x[1].most + ' pieces of work, not 1'); });
if (lists.all < 50 || trios.all < 300) fail('hardly any work was counted (' + lists.all + ', ' + trios.all + '): the count proves nothing');
heavy.forEach(k => { E[k] = function () { if (!inside) calls++; inside++; try { return was[k].apply(this, arguments); } finally { inside--; } }; });
const lump = steps((function* () { yield; return ST.pairList('accent', faces[0], null, W, nameOf, ST.newCache()); })());
heavy.forEach(k => { E[k] = was[k]; });
if (lump.most < 2) fail('mutation check: a whole list in one step was not noticed');

// slices: at least one step, and no more once the time is up
let t = 0; const five = (function* () { for (let i = 0; i < 5; i++) { t += 10; yield; } return 'end'; })();
const a1 = ST.slice(five, 25, () => t), t1 = t, a2 = ST.slice(five, 0, () => t), t2 = t, a3 = ST.slice(five, 1000, () => t);
if (a1.done || t1 !== 30 || a2.done || t2 !== 40 || !a3.done || a3.value !== 'end') fail('slice does not stop at its time: ' + [t1, t2, a3.value]);

// 2. the lists, stopped after every step
const want = {}, fresh = (a, f) => ST.finish(ST.bothSteps(f, null, a, nameOf, ST.newCache()));
want.other = text(fresh(W, faces[1])); want.summer = text(fresh(S, ST.coreSets(S).face[0].hex));
const verdicts = full.v;   // every verdict the whole work asked for
function stopped(make, k, cache) { const g = make(cache); for (let i = 0; i < k; i++) if (g.next().done) return false; return true; }
let stops = 0, wrong = 0;
const whole = cache => Object.keys(cache.v).every(x => !(x in verdicts) || text(cache.v[x]) === text(verdicts[x]));
const first = c => ST.bothSteps(faces[0], null, W, nameOf, c);
for (let k = 1; ; k++) {
  const c = ST.newCache(); if (!stopped(first, k, c)) break;
  stops++;
  if (!whole(c)) wrong++;
  // at every stop the cache; at every eighth the work that follows it, which costs a whole list each time
  if (stops % 8 === 1 && (text(ST.finish(ST.bothSteps(faces[1], null, W, nameOf, c))) !== want.other || text(ST.finish(first(c))) !== text(lists.value) || text(fresh(S, ST.coreSets(S).face[0].hex)) !== want.summer)) wrong++;
}
if (wrong) fail(wrong + ' of ' + stops + ' stops of the lists change an answer');
// mutation: the verdict is put in the cache at its first step and filled in at its last
const bad = ST.newCache(), early = (function* () { const k = [faces[0], ST.coreSets(W).accent[1].hex, ''].join('|'); bad.v[k] = { st: 'ok' }; yield; })();
early.next(); if (whole(bad)) fail('mutation check: a verdict kept before its last step was not noticed');

// 3. the tested combinations, stopped, their lists asked for in between, then finished from where they were
const n3 = size.n(3, 25); let wrong3 = 0;
for (let i = 1; i <= n3; i++) {
  const c = ST.newCache(), g = ST.testedSteps(W, nameOf, c), k = Math.round(trios.n * i / (n3 + 1));
  for (let j = 0; j < k; j++) g.next();
  const early2 = c.trios !== null; ST.finish(ST.bothSteps(faces[2], null, W, nameOf, c));
  if (early2 || text(ST.finish(g)) !== text(trios.value) || text(c.trios) !== text(trios.value) || !whole(c)) wrong3++;
}
if (wrong3) fail(wrong3 + ' of ' + n3 + ' stops of the tested combinations change an answer');
if (!process.exitCode) console.log('slices: What goes together in steps of one piece of work (' + lists.n + ' for the lists, ' + trios.n + ' for the tested combinations), the same wherever it is stopped (' + stops + ' stops of the lists, ' + n3 + ' of the combinations)' + size.note([[n3, 25, 'stops of the combinations']]));
