/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — writes verify/register.md, the register in tables to read, from verify/register.json. Run it after a
   change to the JSON: node tools/register.js. tests/letters.js fails when the two differ. */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
function markdown(reg) {
  const all = reg.params.concat(reg.numbers, reg.passages), n = l => all.filter(e => e.letter === l).length;
  const esc = s => String(s).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' '), code = s => '`` ' + esc(s) + ' ``';
  const about = e => [e.what, e.source && 'Source: ' + e.source, e.population && 'Population: ' + e.population,
    e.range && 'Range: ' + e.range.from + ' to ' + e.range.to + ' (' + e.range.source + '); outfits of ' + e.range.outfits + ' that get the note: ' + Object.keys(e.range.notes).map(k => k + ' → ' + e.range.notes[k]).join(', '),
    e.copies && 'The same number again in ' + e.copies, e.note && 'Note: ' + e.note, e.open && '**Open:** ' + e.open].filter(Boolean).map(esc).join('. ');
  const row = (a, e) => '| ' + a + ' | ' + e.letter + ' | ' + about(e) + ' | ' + (e.page ? '“' + esc(e.page) + '”' : e.page === false ? 'not stated' : '') + ' |';
  const table = (head, rows) => ['| ' + head + ' | Letter | What it is | How it works |', '|---|---|---|---|'].concat(rows, ['']);
  const files = list => list.map(e => e.file).filter((f, i, a) => a.indexOf(f) === i);
  const out = ['<!--', 'SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>', 'SPDX-License-Identifier: CC-BY-SA-4.0', '-->', '',
    '# The register of thresholds', '',
    'Written by `node tools/register.js` from `register.json`: change that, not this. `tests/letters.js` checks both against the code at each commit.', '',
    '**A** is measured or a definition, **B** a published convention, **W** a working value of Valet\'s own, **A/W** a measured quantity with a working value as its threshold. **Open** means that the letter is in doubt, or that the page or a comment says another.', '',
    all.length + ' entries: ' + ['A', 'B', 'W', 'A/W'].map(l => n(l) + ' ' + l).join(', ') + '. ' + all.filter(e => e.open).length + ' are open. ' + all.filter(e => e.page === false).length + ' are not stated in How it works.', '',
    '## Named, in PARAMS (`js/rules.js`)', '', 'What each is for is in its comment there.', ''].concat(table('Name and value', reg.params.map(e => row('`' + e.name + '` ' + code(JSON.stringify(e.value)), e))),
    ['## Bare numbers in the code', ''], ...files(reg.numbers).map(f => ['### `' + f + '`', ''].concat(table('Code', reg.numbers.filter(e => e.file === f).map(e => row(code(e.code) + (e.n ? ' (' + e.n + ' times)' : ''), e))))),
    ['## Tables and whole passages, each under one letter', ''], table('From, and to', reg.passages.map(e => row('`' + e.file + '`: ' + code(e.from) + ' … ' + (e.to ? code(e.to) : 'the end'), e))));
  return out.join('\n').replace(/\n+$/, '\n');
}
module.exports = markdown;
if (require.main === module) fs.writeFileSync(path.join(ROOT, 'verify/register.md'), markdown(JSON.parse(fs.readFileSync(path.join(ROOT, 'verify/register.json'), 'utf8'))));
