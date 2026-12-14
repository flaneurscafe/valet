/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — a photo's skin range judged whole, in the background (1.41). The page (js/ui/main.js) sends the
   profile's key and the fields the face is read from; this reads the face at every hex colour of the range
   and returns, for each library colour, the worst and best tier there (engine.js, exactSkin). Some fifty
   thousand faces take several seconds, which on the page itself would stop it. */
'use strict';
self.window = self;
const v = self.location.search;
importScripts.apply(null, ['colour', 'vision', 'patterns', 'data', 'garments', 'rules', 'engine'].map(function (f) { return f + '.js' + v; }));
self.onmessage = function (e) {
  const t0 = Date.now(), tiers = self.VENGINE.exactSkin.tiers(e.data.profile);
  self.postMessage({ key: e.data.key, tiers: tiers, ms: Date.now() - t0 });
};
