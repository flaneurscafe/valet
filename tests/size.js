/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — how much a test file checks: the pre-commit set (node tests/run.js) or the release run
   (node tests/run.js --release, which sets VALET_RELEASE=1). A file with a seeded set too slow for every commit
   checks the first part of the same set before a commit and all of it at release: the sample is always the
   start of the full set, so nothing the pre-commit set checks goes unchecked at release, and nothing is
   checked only at release that the full set did not check before. Run a file alone at full size with
   VALET_RELEASE=1 node tests/<file>. */
'use strict';
const release = process.env.VALET_RELEASE === '1';
module.exports = {
  release: release,
  /** the size to check: quick before a commit, full at release */
  n: function (quick, full) { return release ? full : Math.min(quick, full); },
  /** a note for the file's last line, saying what a sample left out */
  note: function (parts) {
    const cut = parts.filter(function (p) { return !release && p[0] < p[1]; });
    return cut.length ? '; a sample: ' + cut.map(function (p) { return p[0] + ' of ' + p[1] + ' ' + p[2]; }).join(', ') + ', all of them at release, node tests/run.js --release' : '';
  }
};
