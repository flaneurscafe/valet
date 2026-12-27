/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — every number that decides something is in PARAMS (js/rules.js) or in the register, with its letter.
   verify/register.json has three lists: params (PARAMS, name by name), numbers (a bare number, by the line of code
   it stands in) and passages (a table or a whole passage under one letter). For each: the letter (A measured or a
   definition, B a published convention, W a working value, A/W a measured quantity with a working threshold), what
   it is for, its source and population, and the words of How it works that state it (false: the page does not).
   Checked here:
     1. PARAMS and the register hold the same names, the same values and the same letters (the comment's);
     2. every piece of code the register quotes is still there, as many times as it says;
     3. every number in the decision files is in the register, or in the list of numbers not counted, below;
     4. the words quoted from How it works are on the page;
     5. A, B and A/W name a source, or are open;
     6. verify/register.md, the same register to read, is the one node tools/register.js writes.
   An entry marked "open" is one whose letter is in doubt, or where the page or a comment says another. It passes,
   and is counted and printed: node tests/letters.js --open lists them.
   It cannot tell that a letter is right, that a 0, 1 or 2 is a threshold in disguise, or that a number changed
   inside a passage (only that the passage is there). Files under js/ui/ draw the page and are not searched.
   Mutation checks: in verify/README.md, Part A. */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const FILES = ['engine', 'suggest', 'dress', 'study', 'closet', 'outfit', 'colour', 'vision', 'patterns', 'garments', 'proportion', 'body', 'fit', 'chart', 'data', 'rules']
  .map(f => 'js/' + f + '.js').concat(fs.readdirSync(path.join(ROOT, 'js/checks')).sort().map(f => 'js/checks/' + f));
// not searched: js/measure-art.js (drawings) and js/skinworker.js (no numbers); a new file in js/ has to be put in one list
const NOT_SEARCHED = ['js/measure-art.js', 'js/skinworker.js'];

/* Numbers not counted, each with its reason. [what, reason, (number, file) => is it one] */
const beforeEnds = re => x => re.test(x.before), KIND = [
  ['0, 1 and 2', 'nothing, a whole, a half or a pair; an index; tiers 1 and 2', x => x.value === 0 || x.value === 1 || x.value === 2],
  ['180 and 360', 'degrees of a circle', x => x.value === 180 || x.value === 360],
  ['rounding', '10, 100 or 1000 multiplied and divided again, or a percentage', x => [10, 100, 1000].includes(x.value) && (/[*/] ?$/.test(x.before) || /^ ?\*/.test(x.after))],
  ['100', 'the top of the L* scale, or all of something', x => x.value === 100],
  ['tiers 3 and 4', 'names of tiers', x => (x.value === 3 || x.value === 4) && (/tier\w*(\[| [<>=!]=*| \?) ?$/i.test(x.before) || /sc\.tier === $/.test(x.before) || /[sS][ab]\.tier [<>=]+ $/.test(x.before))],
  ['milliseconds', 'how long a search runs before the page draws again', beforeEnds(/Date\.now\(\) \+ \(ms \|\| $/)],
  ['1e9, 1e-9 and the like', 'larger or smaller than anything: a start value or a guard', x => /e-?\d/i.test(x.raw) && (x.value >= 1e8 || x.value <= 1e-3)],
  ['the chart', 'where a line, a circle or a text is drawn', (x, f) => f === 'js/chart.js' && /^\s*(if \(r\.two\) r\.two\.forEach\(function \(h\) \{ )?s\.push\(/.test(x.line)],
  ['list lengths', 'how much of a list or a text is kept', beforeEnds(/\.(slice|padStart|toString|toFixed)\((-?\w+, )?$/)]
];
/* A check's own score, under one letter: how bad a failing is, not where it starts. The lines a score is judged by
   (0.5 a failure, 0.85 a note, 0.7 a mark in the list) are in the register. */
const SCORE = /(score: (over\.some\(function \(k\) \{ return F\[k\] - r\[1\] >= 2; \}\) \? )?[^,;]*|carry\('\w+', |notes\.push\(\[)$/;
/* Code not counted, by its text: from its first words to the end of its last. */
const METHOD = 'how finely a range is searched: a numerical method, checked against a finer one in tests/skinexact.js', LIMIT = 'a limit of what can be entered, listed or kept', DRAW = 'a drawing: sizes in pixels', TO_END = null;
const CODE = [
  ['js/engine.js', 'clamp(lab[0] + dl, 1, 99)', '', 'keeps a colour off black and white'],
  ['js/engine.js', 'let lo = 0, hi = 40;', 'i < (steps || 30)', METHOD],
  ['js/engine.js', 'const k = 1 / Math.sqrt(3)', '', 'a direction of unit length'],
  ['js/engine.js', 'PARAMS.contrastHigh], N = 12, out = [];', 'seen.has(n.join())', METHOD],
  ['js/engine.js', 'function sideOf(face, skin)', ': 4; }', 'names of sides, a power of 2 each'],
  ['js/engine.js', 'WORD_FACES.size > 8', '', LIMIT],
  ['js/engine.js', 'x[4][s.tier] =', 'x[4][x[0]]', 'a place in a list'],
  ['js/engine.js', 'round(r, 3), note: pc', '', 'digits shown'],
  ['js/engine.js', 'ch < PARAMS.tier2Floor ? 4 : 3;', '', 'names of tiers'],
  ['js/engine.js', 'const p = Math.pow(10, d || 0)', '', 'rounding'],
  ['js/engine.js', 'if (wx) {', 'where[tier] = 4;', 'names of tiers and a place in a list'],
  ['js/engine.js', "3: { title: 'Tier 3", "4: { title: 'Tier 4", 'names of tiers'],
  ['js/engine.js', 'NC.wn.size > 200000', 'NC.free.size > 200000', LIMIT],
  ['js/engine.js', 'out.reads = { 1:', 'out.reads[3].state', 'the distances of js/vision.js, in metres'],
  ['js/engine.js', 'xs.length < 3 ?', '', 'words: a list of two needs no comma'],
  ['js/suggest.js', 'pick.length < (n || 8)', '', LIMIT],
  ['js/suggest.js', 'let step = 0; step < 6', '', 'how many times Choose the best colours goes round'],
  ['js/suggest.js', 'suggest(cur, p, k, 3)', '', LIMIT],
  ['js/suggest.js', 'suggest(seed, p, slot, 3)', '', LIMIT],
  ['js/suggest.js', "suggest(cur, p, 'shirt', 3)", '', LIMIT],
  ['js/study.js', 'w & 4', '', 'a sign that a word applies, a power of 2'],
  ['js/closet.js', 'const MAX = 300;', '', LIMIT],
  ['js/closet.js', 'bad: 3 };', '', 'an order'],
  ['js/closet.js', 'const SAMPLE = 150;', '', 'how many outfits a screening tries at first'],
  ['js/closet.js', 'n = n || 12;', '', LIMIT],
  ['js/closet.js', 'Math.ceil(m / 3)', '', 'how often one garment may stand in a list'],
  ['js/closet.js', "r.level === 'fix'; }), 6)", "r.level === 'bad'; }), 3)", LIMIT],
  ['js/vision.js', 'cm / 200 / m', '', 'half a size in cm, in metres'],
  ['js/vision.js', 'const X0 = Math.max(0.5', 'Math.max(0.2, f)', 'the range Barten\'s model is used in'],
  ['js/vision.js', 'let lo = 2, hi = 80;', 'i < 40', METHOD],
  ['js/garments.js', "label: 'Case diameter', min: 26, max: 50", '', LIMIT],
  ['js/garments.js', "label: 'Face width', min: 8, max: 30", '', LIMIT],
  ['js/garments.js', "label: 'Length', min: 25, max: 90", '', LIMIT],
  ['js/garments.js', "label: 'Face width', min: 2, max: 30", '', LIMIT],
  ['js/body.js', 'if (v >= t[t.length - 1]) return 99;', '? REF[key][4]', 'the last percentile, and the middle one of nine'],
  ['js/fit.js', 'text: b[3], alter: b[4]', '', 'a place in a list'],
  ['js/fit.js', 'bad: 3 };', '', 'an order'],
  ['js/fit.js', 'const MAX_SIZES = 4', 'n < 1000', LIMIT],
  ['js/chart.js', 'const W = 330', 'X1 = 284;', DRAW],
  ['js/chart.js', "3: '#8a6a16'", "4: '#8f2f2f'", 'names of tiers'],
  ['js/chart.js', 'label.length > 13', '', DRAW],
  ['js/chart.js', 'const top = 44', 'rowH = 40', DRAW],
  ['js/chart.js', '[0, 25, 50, 75, 100].forEach', '', DRAW],
  ['js/chart.js', 'let lastX = -99', '< 26', DRAW],
  ['js/chart.js', 'if (l1 - l0 > 0.5)', '', DRAW],
  ['js/chart.js', 'const xm = X1 + 38', '', DRAW],
  ['js/chart.js', 'let ny = chartBot + 22;', '', DRAW],
  ['js/chart.js', 'ny += 20;', '', DRAW],
  ['js/chart.js', 'wrap(nt.text, 60)', '', DRAW],
  ['js/chart.js', 'ny += 12.5 *', '+ 17;', DRAW],
  ['js/chart.js', 'h: ny + 6', '', DRAW],
  ['js/chart.js', 'function shadeLine', 'l[2] * 1.2]', 'a darker shade for a line in the chart'],
  ['js/data.js', 'measurements: { height: 180, chest: 100 }', '', 'an example'],
  ['js/data.js', 'height: 188,', 'faceLength: 12', 'an example: the demo'],
  ['js/patterns.js', 'const HT = [', TO_END, 'the drawings themselves'],
  ['js/patterns.js', 't.min || 0.1, hi = t.max || 25', '', LIMIT],
  ['js/checks/pattern.js', 'L[k].reads[3]', '', 'the distance of js/vision.js, in metres'],
];

/* Every number in a file outside comments, texts, regular expressions and hex colours. */
function numbers(t) {
  const out = [], n = t.length, tpl = [];
  let i = 0, prev = '';
  while (i < n) {
    const c = t[i];
    if (c === '/' && t[i + 1] === '/') { i = t.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && t[i + 1] === '*') { i = t.indexOf('*/', i) + 2; continue; }
    if (c === '\'' || c === '"') { let j = i + 1; while (t[j] !== c) j += t[j] === '\\' ? 2 : 1; i = j + 1; prev = 's'; continue; }
    if (c === '`' || (c === '}' && tpl.length && tpl[tpl.length - 1] === 0)) {   // a template: only what is inside ${ } is code
      if (c === '}') tpl.pop();
      let j = i + 1;
      for (;;) { if (t[j] === '\\') j += 2; else if (t[j] === '`') { j++; break; } else if (t[j] === '$' && t[j + 1] === '{') { tpl.push(0); j += 2; break; } else j++; }
      i = j; prev = t[j - 1] === '{' ? '{' : 's'; continue;
    }
    if (tpl.length && c === '{') tpl[tpl.length - 1]++;
    if (tpl.length && c === '}') tpl[tpl.length - 1]--;
    if (c === '/' && !/[\w$)\]]/.test(prev)) {   // a regular expression
      let j = i + 1, set = false;
      for (; ; j++) { if (t[j] === '\\') j++; else if (t[j] === '[') set = true; else if (t[j] === ']') set = false; else if (t[j] === '/' && !set) break; }
      i = j + 1; while (/[a-z]/.test(t[i])) i++;
      prev = 's'; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(t[i + 1]))) {
      const start = t.lastIndexOf('\n', i) + 1, raw = /^(0x[0-9a-f]+|(\d+\.?\d*|\.\d+)(e[+-]?\d+)?)/i.exec(t.slice(i, i + 40))[0];
      out.push({ at: i, value: Number(raw), raw: raw, line: t.slice(start, t.indexOf('\n', i)), before: t.slice(Math.max(0, i - 120), i), after: t.slice(i + raw.length, i + raw.length + 40) });
      i += raw.length; prev = '0'; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (/[\w$]/.test(t[j] || '')) j++;
      prev = /^(return|typeof|case|in|of|new|void|delete|throw|yield)$/.test(t.slice(i, j)) ? '(' : 'a'; i = j; continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}

const REG = JSON.parse(read('verify/register.json')), LETTERS = ['A', 'B', 'W', 'A/W'];
const problems = [], bad = m => problems.push(m);
const same = s => s.replace(/[’‘]/g, '\'').toLowerCase();
const PAGE = same(read('index.html').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' '));
const all = REG.params.concat(REG.numbers, REG.passages), nameOf = e => e.name || e.file + ': ' + (e.code || e.from).split('\n')[0].slice(0, 70);

// 1. PARAMS: names, values, letters
global.window = {};
require('../js/rules.js');
const PARAMS = window.VRULES.PARAMS, rules = read('js/rules.js'), block = rules.slice(rules.indexOf('const PARAMS = {'), rules.indexOf('\n  };'));
const letterOf = {};
block.split('\n').forEach(function (line) {
  const m = /^(.*?)\/\/ (A\/W|A|B|W) §/.exec(line);
  if (m) Object.keys(PARAMS).forEach(k => { if (new RegExp('(^|[ ,{])' + k + ':').test(m[1])) letterOf[k] = m[2]; });
});
const inReg = {};
REG.params.forEach(function (e) {
  if (inReg[e.name]) bad(e.name + ' is in the register twice');
  inReg[e.name] = true;
  if (!(e.name in PARAMS)) return bad(e.name + ' is in the register and not in PARAMS');
  if (JSON.stringify(PARAMS[e.name]) !== JSON.stringify(e.value)) bad(e.name + ' is ' + JSON.stringify(PARAMS[e.name]) + ' in PARAMS and ' + JSON.stringify(e.value) + ' in the register');
  if (letterOf[e.name] !== e.letter) bad(e.name + ' has the letter ' + (letterOf[e.name] || 'none') + ' in PARAMS and ' + e.letter + ' in the register');
});
Object.keys(PARAMS).forEach(k => { if (!inReg[k]) bad(k + ' is in PARAMS and not in the register'); });

// 2. the code quoted, and where it stands
const text = {}, spans = {};
FILES.forEach(f => { text[f] = read(f); spans[f] = []; });
const fileOf = f => text[f] || (text[f] = read(f));
REG.numbers.forEach(function (e) {
  const t = fileOf(e.file); let i = -1, n = 0;
  while ((i = t.indexOf(e.code, i + 1)) >= 0) { n++; (spans[e.file] = spans[e.file] || []).push([i, i + e.code.length]); }
  if (n !== (e.n || 1)) bad(nameOf(e) + ': found ' + n + ' times, not ' + (e.n || 1));
});
const passage = function (file, from, to, name) {
  const t = fileOf(file), a = t.indexOf(from), b = to ? t.indexOf(to, a) : t.length;
  if (a < 0 || t.indexOf(from, a + 1) >= 0) return bad(name + ': its first words are ' + (a < 0 ? 'gone' : 'there twice'));
  if (b < 0) return bad(name + ': its last words are gone');
  spans[file].push([a, b + to.length]);
};
REG.passages.forEach(e => passage(e.file, e.from, e.to, nameOf(e)));
CODE.forEach(c => passage(c[0], c[1], c[2] === TO_END ? '' : c[2] || c[1], 'not counted, ' + c[0] + ': ' + c[1].slice(0, 50)));
// PARAMS itself is covered by its names
spans['js/rules.js'].push([rules.indexOf('const PARAMS = {'), rules.indexOf('\n  };')]);

// 3. every number has a place
const listed = FILES.concat(NOT_SEARCHED);
fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).forEach(f => { if (!listed.includes('js/' + f)) bad('js/' + f + ' is a new file: add it to FILES or NOT_SEARCHED in tests/letters.js'); });
let total = 0, scores = 0, trivial = 0;
FILES.forEach(function (f) {
  numbers(text[f]).forEach(function (x) {
    total++;
    if (spans[f].some(s => x.at >= s[0] && x.at < s[1])) return;
    if (KIND.some(k => k[2](x, f))) { trivial++; return; }
    if (SCORE.test(x.before)) { scores++; return; }
    const from = text[f].lastIndexOf('\n', x.at) + 1, line = text[f].slice(0, x.at).split('\n').length;
    bad(f + ':' + line + ': ' + x.raw + ' is neither in PARAMS nor in the register: ' + text[f].slice(from, text[f].indexOf('\n', from)).trim().slice(0, 100));
  });
});

// 4 and 5. what the page says, letters and sources
all.forEach(function (e) {
  if (!LETTERS.includes(e.letter)) bad(nameOf(e) + ': no such letter, ' + e.letter);
  if (e.page && !PAGE.includes(same(e.page))) bad(nameOf(e) + ': How it works does not say "' + e.page + '"');
  if (e.letter !== 'W' && !e.source && !e.open) bad(nameOf(e) + ': ' + e.letter + ' without a source');
});

if (read('verify/register.md') !== require('../tools/register.js')(REG)) bad('verify/register.md is not written from the register as it is now: node tools/register.js');

const open = all.filter(e => e.open);
if (process.argv.includes('--open')) open.forEach(e => console.log('  open  ' + nameOf(e) + ' [' + e.letter + ']: ' + e.open));
problems.slice(0, 40).forEach(p => console.log('  ' + p));
if (problems.length > 40) console.log('  and ' + (problems.length - 40) + ' more');
console.log('letters: ' + total + ' numbers in ' + FILES.length + ' files; ' + REG.params.length + ' thresholds in PARAMS, ' + REG.numbers.length + ' bare and ' + REG.passages.length + ' passages in the register; ' +
  scores + ' scores of checks; ' + trivial + ' not counted; ' + open.length + ' open (--open lists them); ' + problems.length + ' problems');
process.exit(problems.length ? 1 : 0);
