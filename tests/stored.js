/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — every name a script stores under in the browser is in V.STORED (js/ui/core.js), the list Erase everything
   removes (1.49). A new entry left out of it would survive that button. Nothing may empty the whole storage or use
   another kind: other pages share the address. Mutation checks: a name taken out of the list, a new name stored, and
   a call that empties the storage must each be caught. That the page removes them is checked by tools/smoke.py. */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.js') ? [d + '/' + e.name] : []);
const files = walk('js').concat('index.html').map(f => [f, fs.readFileSync(path.join(root, f), 'utf8')]);

function problems(files) {
  const out = [], used = new Set(), core = files.find(f => f[0] === 'js/ui/core.js')[1];
  // a name written out, or a constant of the same file that holds one
  const value = (text, x) => { const q = /^'([^']*)'$/.exec(x); if (q) return q[1]; const m = new RegExp('const ' + x.replace(/\$/g, '\\$') + " = '([^']*)'").exec(text); return m ? m[1] : null; };
  const list = (/V\.STORED = \[([^\]]*)\]/.exec(core) || [])[1];
  if (!list) return { out: ['js/ui/core.js: V.STORED not found'], names: [] };
  const names = list.split(',').map(x => value(core, x.trim()));
  files.forEach(([f, text]) => {
    for (const m of text.matchAll(/localStorage\s*(?:\.\s*(\w+)\s*(?:\(\s*([^,)]*))?|\[)/g)) {
      if (m[1] === 'removeItem' && f === 'js/ui/main.js' && m[2] === 'k') continue;   // Erase everything, over the list itself
      if (!['getItem', 'setItem', 'removeItem'].includes(m[1])) { out.push(f + ': ' + m[0] + ' (only getItem, setItem and removeItem, by name)'); continue; }
      const name = value(text, m[2].trim());
      if (!name) out.push(f + ': ' + m[0] + ': the name is not a constant of the file');
      else { used.add(name); if (!names.includes(name)) out.push(f + ' stores under ' + name + ', which V.STORED does not have'); }
    }
    const other = f === 'index.html' ? null : /\b(sessionStorage|indexedDB|document\.cookie|caches\.open)\b/.exec(text);
    if (other) out.push(f + ': ' + other[0] + ' is not covered by Erase everything');
  });
  names.forEach(n => { if (!used.has(n)) out.push('V.STORED has ' + n + ', which no script uses'); });
  return { out, names };
}
const now = problems(files);
const change = (f, a, b) => files.map(x => { if (x[0] !== f) return x; const t = x[1].replace(a, b); if (t === x[1]) now.out.push('mutation check: nothing to change in ' + f); return [f, t]; });
[['a name taken out of the list', change('js/ui/core.js', ", 'valet.photos.v1'", '')],
  ['a new name stored', change('js/ui/core.js', 'function save() {', "function save() { localStorage.setItem('valet.new', '1');")],
  ['the whole storage emptied', change('js/ui/core.js', 'function save() {', 'function save() { localStorage.clear();')]
].forEach(([what, fs2]) => { if (!problems(fs2).out.length) now.out.push('mutation check: ' + what + ' is not caught'); });
if (now.out.length) { console.log('stored: ' + now.out.length + ' problem(s)'); now.out.forEach(p => console.log('  ' + p)); process.exit(1); }
console.log('stored: the ' + now.names.length + ' names Valet stores under are all in the list Erase everything removes, and nothing empties the whole storage (3 mutations caught)');
