/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the profile the page stores now is the one the browser records were made for (after 1.52).
   tests/fixes.json and tests/palette.json hold the demo profile as the page held it. A field added to the profile,
   taken away or filled differently stops tools/fixes.py and tools/palette.py, but those run only at release: 1.52's
   first release run stopped after 20 minutes at a field added to one record and not to the other. This finds it in
   a few seconds. All the page's scripts are loaded in Node, in index.html's order, on a stand-in for the page that
   shows nothing; the demo button's own code is run, and what it puts in localStorage is compared with both records,
   field by field, names and values. Pieces a record leaves out (the outfit, the wardrobe, the garments, the study)
   are only checked to be there. The colour the Palette is built around (theme) and any field
   stored only after a choice of the person's are not compared: the demo makes none.
   If the change was meant: python tools/fixes.py --update and python tools/palette.py --update, then read what else
   changed. Mutation checks: a field added, one taken away, one inside another added and a value changed are caught. */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SCRIPTS = [...read('index.html').matchAll(/<script src="([^"?]+)/g)].map(m => [m[1], read(m[1])]);

/* An element that accepts everything and shows nothing; it keeps what is set on it and its click
   listener. No tab is open (classList), so nothing is drawn or judged and it stays quick. */
function element() {
  const own = { value: '', textContent: '', innerHTML: '', id: '', length: 0, clientWidth: 0, offsetTop: 0, hidden: false, checked: false, dataset: {}, classList: { contains: () => false, add: () => {}, remove: () => {}, toggle: () => {} }, parentNode: null };
  let click = null;
  const el = new Proxy(function () {}, {
    get: function (t, k) {
      if (k in own) return own[k];
      if (k === Symbol.toPrimitive) return () => '';
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then') return undefined;
      if (k === 'closest') return () => null;
      if (k === 'forEach') return () => {};
      if (k === 'addEventListener') return (name, f) => { if (name === 'click') click = f; };
      if (k === 'click') return () => click({ currentTarget: el, preventDefault: () => {} });
      return own[k] = element();
    },
    set: (t, k, v) => { own[k] = v; return true; },
    apply: () => element()
  });
  return el;
}
/* The demo opened by the page's own code: what it stores. changes: for the mutation checks, below. */
function stored(changes) {
  const els = {}, kept = {}, no = () => {}, byName = s => els[s] = els[s] || element();
  const w = { console, URL, performance, setTimeout: () => 0, clearTimeout: no, setInterval: () => 0, clearInterval: no, requestAnimationFrame: () => 0, requestIdleCallback: () => 0, cancelIdleCallback: no,
    document: { querySelector: byName, getElementById: s => byName('#' + s), querySelectorAll: () => [], createElement: element, createElementNS: element, addEventListener: no, dispatchEvent: no, body: element(), documentElement: element(), head: element(), title: '' },
    localStorage: { getItem: k => k in kept ? kept[k] : null, setItem: (k, v) => { kept[k] = String(v); }, removeItem: k => { delete kept[k]; } },
    matchMedia: () => ({ matches: false, addEventListener: no }), addEventListener: no, removeEventListener: no, dispatchEvent: no, getComputedStyle: element, scrollTo: no,
    location: { hash: '', protocol: 'http:', href: 'http://localhost/', pathname: '/', search: '' }, history: { replaceState: no, pushState: no }, navigator: { userAgent: 'node' },
    CustomEvent: function () {}, Event: function () {}, Image: element, MessageChannel: function () { this.port1 = {}; this.port2 = { postMessage: no }; }, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 900 };
  w.window = w.self = w;
  const page = vm.createContext(w);
  SCRIPTS.forEach(([f, text]) => {
    (changes || []).filter(m => m[2] === f).forEach(m => { if (!text.includes(m[3])) throw new Error('mutation check: ' + f + ' has no ' + m[3]); text = text.replace(m[3], m[4]); });
    vm.runInContext(text, page, { filename: f });
  });
  byName('#loadDemo').click();
  if (!kept['valet.profile.v1']) throw new Error('the demo stored nothing');
  return JSON.parse(kept['valet.profile.v1']);
}

const LEFT_OUT = ['outfit', 'wardrobe', 'garments', 'study'];
const RECORDS = { 'tests/fixes.json': JSON.parse(read('tests/fixes.json')).state, 'tests/palette.json, demo winter': JSON.parse(read('tests/palette.json'))['demo winter'].state };
// what palette.py itself puts on the demo before it records it (its study and its 40 combinations)
const SET_BY_TOOL = { 'tests/palette.json, demo winter': ['combos'] };
// stored only once the Palette has been drawn, which the tools do and this does not
const LATER = ['theme'];
const sorted = x => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, k) => { o[k] = sorted(x[k]); return o; }, {}) : x;
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
function problems(now) {
  const out = [];
  LEFT_OUT.forEach(k => { if (!(k in now)) out.push('the page no longer stores ' + k); });
  Object.keys(RECORDS).forEach(r => {
    const rec = RECORDS[r], skip = SET_BY_TOOL[r] || [];
    Object.keys(now).forEach(k => { if (LEFT_OUT.indexOf(k) < 0 && !(k in rec)) out.push(k + ': stored by the page, missing from ' + r); });
    Object.keys(rec).forEach(k => {
      if (LEFT_OUT.indexOf(k) >= 0) return;
      if (!(k in now)) { if (LATER.indexOf(k) < 0) out.push(k + ': in ' + r + ', no longer stored by the page'); }
      else if (skip.indexOf(k) < 0 && !same(rec[k], now[k])) out.push(k + ': ' + JSON.stringify(now[k]).slice(0, 80) + ' on the page, ' + JSON.stringify(rec[k]).slice(0, 80) + ' in ' + r);
    });
  });
  return out;
}
const now = stored(), bad = problems(now);
// all in one load, and each must be named: [what, the field it is found by, file, from, to]
const MAIN = 'js/ui/main.js', MUTATIONS = [
  ['a field added', 'extra', MAIN, "name: s.name || '',", "name: s.name || '', extra: [],"],
  ['a field taken away', 'underEye', MAIN, " underEye: s.underEye || 'none',", ''],
  ['a field added inside another', 'summer', 'js/ui/core.js', '{ white: null, skin: null }, su.samples', '{ white: null, skin: null, brows: null }, su.samples'],
  ['a value changed', 'redness', MAIN, "s.redness || 'none'", 's.redness || null']
];
const caught = problems(stored(MUTATIONS));
MUTATIONS.forEach(m => Object.keys(RECORDS).forEach(r => { if (!caught.some(p => p.startsWith(m[1] + ':') && p.includes(r))) bad.push('mutation check: ' + m[0] + ' is not caught against ' + r); }));
if (bad.length) {
  console.log('profile: ' + bad.length + ' difference(s) between the profile the page stores and the browser records');
  bad.forEach(p => console.log('  ' + p));
  console.log('  If the change was meant: python tools/fixes.py --update and python tools/palette.py --update');
  process.exit(1);
}
console.log('profile: the ' + Object.keys(now).length + ' fields the page stores are those of tests/fixes.json and tests/palette.json, with the same values (' + MUTATIONS.length + ' mutations caught)');
