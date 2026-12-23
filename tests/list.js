/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — how a test that compares many things lists what differs. The total goes on its first line, and that line
   says so when the list under it is cut ("showing 12 of 118"); --every prints everything. (Until 23 December 2026
   some lists were cut without saying so. tools/report.py does the same for the browser tools.) */
'use strict';
const every = process.argv.includes('--every');
module.exports = {
  every: every,
  /** a long value, cut unless --every, saying how much is left out */
  cut: function (s, n) { s = String(s); return every || s.length <= n ? s : s.slice(0, n) + '… (' + (s.length - n) + ' more characters)'; },
  /** the first items of a list, and one more line for the rest */
  first: function (a, n) { return every || a.length <= n ? a : a.slice(0, n).concat('… ' + (a.length - n) + ' more (--every prints them)'); },
  /** the total, then the list */
  show: function (head, items, n) {
    const some = every ? items : items.slice(0, n);
    console.log(head + (some.length < items.length ? ' (showing ' + some.length + ' of ' + items.length + '; --every prints them all)' : ''));
    some.forEach(function (x) { console.log('  ' + x); });
  }
};
