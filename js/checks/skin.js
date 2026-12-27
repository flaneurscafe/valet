/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — checks: question 1, against your skin: each colour near the face judged by the colour it shows there.
   One of the classic scripts in js/checks/, loaded after engine.js. engine.js runs them in the order of
   its ORDER list, giving each the outfit being checked (ctx; see checkOutfit in engine.js), and they
   add their findings to ctx.out. Shared helpers come from engine.js (window.VENGINE.kit). The rules'
   sources and reasons are in How it works; their names, weights and kinds in rules.js. */
// @ts-check
(function () {
  'use strict';
  const E = window.VENGINE, X = E.kit;
  const bestAtFace = X.bestAtFace, seenColours = X.seenColours, skinReasons = X.skinReasons, clashKind = X.clashKind;

  E.part('skin', /** @param {ValetCtx} ctx */ function (ctx) {
    const p = ctx.p, L = ctx.L, LC = ctx.LC, face = ctx.face, near = ctx.near, add = ctx.add, nm = ctx.nm;
    /* --- colour --- */
    // Each piece is judged by the colour it shows best at the face: its one colour, or for a pattern
    // that reads at 3 m, the better of its main colours (seenColours).
    const best = {}; near.forEach(function (k) { best[k] = bestAtFace(L[k], p); });
    let other = null;   // the shirt or its contrast collar, whichever the check does not go by
    if (LC && best.shirt) {
      const bc = bestAtFace(LC, p), body = best.shirt;
      other = Object.assign({ collar: true }, bc);
      if (bc.s.tier > best.shirt.s.tier || (bc.s.tier === best.shirt.s.tier && bc.s.score < best.shirt.s.score)) { best.shirt = other; other = body; }
    }
    // in a tie, scarf or square a red is not held against a ruddy skin (scoreColour, tierAccent; Flusser p. 31)
    const tierAt = function (k) { return X.SMALL_AT_NECK.indexOf(k) >= 0 ? best[k].s.tierAccent : best[k].s.tier; };
    const weak = !near.length ? [] : near.filter(function (k) { return tierAt(k) > 2; });
    // A small accent (square, flower) is a note. So is a colour kept from the face by temperature alone:
    // the warm-cool lean is the least certain thing Valet reads from a face, and the sources that use
    // it give no measurement for it (section 3), so on its own it never fails an outfit.
    // So is a colour kept from the face by closeness to the skin alone (scoreColour, closeOnly; 1.28): tone on
    // tone near the face is a matter of taste the sources do not settle, and the Gentleman's Gazette approves it
    // as often as it crosses it out (How it works, section 10)
    // A clash fails only if it holds across the whole range of your skin, as Valet allows for how it was
    // read (analyseProfile, skinRangeOf; 1.27; since 1.41 at every hex colour of it, exactSkin). One that holds only somewhere in that range depends on your
    // exact skin and is a note. Until 1.27 a skin typed in made every clash a note and a skin from a photo with
    // white paper made every clash count, but a photo reads skin less reliably than words (section 2), so
    // the source no longer decides: the range does, the same for both.
    // So is a colour heavier than a muted face carries, and only that (scoreColour, heavyOnly; 1.29): the outfit's
    // contrast and the light-dark step say the same for the whole outfit, as notes (section 9)
    // All of these are clashKind (engine.js), which the headline, the list under it and the chart read too.
    const kindAt = function (k) { return clashKind(k, best[k].s); };
    const allSoft = weak.length && weak.every(function (k) { return kindAt(k) !== 'fail'; });
    const showColour = function (k) { const x = L[k]; if (best[k].collar) return ', its ' + LC.name.toLowerCase() + ' collar'; return x.visible && seenColours(x).length > 1 && best[k].hex !== x.hex ? ' at its best colour, ' + best[k].hex.toUpperCase() : ''; };
    // A colour that suits the face as Valet read it, but leaves it under another reading (1.29): a test not yet
    // done or another point of your skin's range (dependsAtFace, the Palette's "depends" marks). Until 1.29 it
    // passed without a word. Since 1.30 it lowers the verdict only where the other reading would fail it here:
    // a test that moves temperature, closeness or the ceiling of a muted face could at most add a note
    // (dependsFails), and your exact skin has no test to settle it, so a note would never go away. Those are
    // said as advice (i), and "Good outfit" stays possible; the vivid-against-greyed comparison is a note.
    // In the Palette's study it is said by the marks, not here.
    const dep = ctx.o.study ? [] : near.filter(function (k) { return weak.indexOf(k) < 0 && k !== 'square' && k !== 'boutonniere' && X.dependsWhy(best[k].s).length; });
    const depFails = dep.filter(function (k) { return X.dependsFails(best[k].s); });
    const depList = function (ks) { return ks.map(function (k) { return nm(k) + ' (' + X.dependsWhy(best[k].s).join(' or ') + ')'; }).join(' and '); };
    const depText = dep.length ? ' Depends on a check: ' + depList(dep) + '.' + (depFails.length
      ? ' It suits your face as read; if the comparison shows you suit soft colour, it leaves your face.'
      : ' It suits your face as read; whichever way that goes, it would at most be a note here, so this is advice.') : '';
    if (near.length && !weak.length && dep.length) add({ id: 'face', level: 'A/B', score: depFails.length ? 0.8 : 0.9, hint: !depFails.length, depOnly: true, n: dep.length, slots: dep, text: depText.slice(1) });
    // Each piece in a note stands under its own reason, in the words the chart uses; only a check that fails says
    // "Clashes" and "Swap it" (1.53; until then a note began that way too).
    // (in the Palette's study what a note means is said once, above its lists, not in every note: palette.js)
    const study = !!ctx.o.study, first = function (k) { const x = skinReasons(best[k].hex, p); return x.length ? ', ' + x[0] : ''; };
    /** @type {[string, string, (many: boolean) => string][]} */
    const NOTE = [
      ['skin', 'Depends on your exact skin: ', function (many) { return study ? ' Try ' + (many ? 'them' : 'it') + ' on in daylight.' : ' For a skin a little different from the one Valet read ' + (many ? 'they suit' : 'it suits') + ' you, so this is a note: try ' + (many ? 'them' : 'it') + ' on in daylight.'; }],
      ['temp', 'Temperature only, at the face: ', function () { return ' A clash of temperature alone is a note, not a failure (section 3).'; }],
      ['close', 'Close to your skin: ', function () { return ' Closeness alone is a note, not a failure: tone on tone near the face is a matter of taste, so check it in daylight (section 10).'; }],
      ['heavy', 'Heavier than your face carries: ', function () { return ' Heaviness alone is a note, not a failure: how much contrast suits a muted face is a matter of degree (section 10).'; }],
      ['small', 'A small accent, to note: ', function () { return ' So small a piece never fails an outfit by its colour at the face.'; }]
    ];
    const WHY_NOTE = { temp: 'temperature only', skin: 'only for some skins close to yours', close: 'closeness only', heavy: 'too heavy only', small: 'a small accent' };
    const piece = function (k) { return nm(k) + ' (tier ' + tierAt(k) + showColour(k) + first(k) + (!allSoft && kindAt(k) !== 'fail' ? '; ' + WHY_NOTE[kindAt(k)] + ', a note on its own' : '') + ')'; };
    const noteText = function () {
      return NOTE.map(function (n) {
        const ks = weak.filter(function (k) { return kindAt(k) === n[0]; });
        return ks.length ? n[1] + ks.map(piece).join(' and ') + '.' + n[2](ks.length > 1) : '';
      }).filter(Boolean).join(' ');
    };
    // What is listed under the verdict (skinClashes): the pieces above. A shirt and its contrast collar are one
    // piece here, judged by the weaker; the other is listed too unless a note would then give a reason the check does not.
    const parts = weak.map(function (k) { return { slot: k, hex: best[k].hex, tier: tierAt(k), collar: best[k].collar, kind: kindAt(k) }; });
    if (other && other.s.tier > 2 && weak.indexOf('shirt') >= 0 && (!allSoft || clashKind('shirt', other.s) === kindAt('shirt'))) parts.push({ slot: 'shirt', hex: other.hex, tier: other.s.tier, collar: other.collar, kind: clashKind('shirt', other.s) });
    if (near.length && !weak.length && dep.length) { /* said above */ }
    else if (near.length) add(weak.length
      ? { id: 'face', level: 'A/B', score: allSoft ? 0.6 : 0.3, n: weak.length, slots: weak, parts: parts, text: (allSoft ? noteText() : 'Clashes with your skin: ' + weak.map(piece).join(' and ') + '. Swap it, or move that colour below the belt.') + depText }
      : { id: 'face', level: 'A/B', score: 1, slots: face, text: 'Against your skin: everything near the face is tier 1 or 2 for you.' });
  });
})();
