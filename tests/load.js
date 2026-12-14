/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — loads the app's classic scripts into Node the way index.html loads them into the page:
   each name is a file in js/, and 'engine' also brings the files of js/checks/, in the engine's
   ORDER. Every test and tool loads the scripts through this, so a new file is added in one place.

   It also holds the colour library (js/data.js, VDATA.colours) to a promise the engine relies on: the library
   is never edited in place. The engine keeps whether a colour is a neutral by the library it was read from
   (engine.js, neutralCache), and sees a new library only as a new array or a new length. So once data.js is
   loaded the library and every colour in it are frozen: an edit in place throws (the app's files and the tests
   are strict code), at once, even one undone later in the same run. A library replaced as a whole (a new array
   on VDATA, as tests/neutralcache.js does) is allowed, and must be put back: at exit the library is compared
   with a copy taken when it was loaded, and any difference fails the run. */
'use strict';
const path = require('path');
let guarded = false;
function freeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.keys(x).forEach(function (k) { freeze(x[k]); }); }
  return x;
}
function guardLibrary() {
  if (guarded || !window.VDATA || !Array.isArray(window.VDATA.colours)) return;
  guarded = true;
  const lib = window.VDATA.colours, copy = JSON.stringify(lib);
  freeze(lib);
  process.on('exit', function () {
    const now = window.VDATA && window.VDATA.colours;
    if (now === lib && JSON.stringify(now) === copy) return;
    console.log('✗ the colour library (js/data.js, VDATA.colours) was ' + (now === lib ? 'edited' : 'replaced and not put back') +
      ' during this run: the engine keeps neutral answers by the library (engine.js, neutralCache), so it must never be edited in place');
    process.exitCode = 1;
  });
}
module.exports = function load(names) {
  if (!global.window) global.window = {};
  names.forEach(function (n) {
    require(path.join(__dirname, '..', 'js', n + '.js'));
    if (n === 'engine') window.VENGINE.ORDER.forEach(function (c) { require(path.join(__dirname, '..', 'js', 'checks', c + '.js')); });
  });
  guardLibrary();
};
module.exports.guardLibrary = guardLibrary;
