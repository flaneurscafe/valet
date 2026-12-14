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
  const bestAtFace = X.bestAtFace, seenColours = X.seenColours, skinReasons = X.skinReasons;

  E.part('skin', /** @param {ValetCtx} ctx */ function (ctx) {
    const p = ctx.p, L = ctx.L, LC = ctx.LC, face = ctx.face, near = ctx.near, add = ctx.add, nm = ctx.nm;
    /* --- colour --- */
    // Each piece is judged by the colour it shows best at the face: its one colour, or for a pattern
    // that reads at 3 m, the better of its main colours (seenColours).
    const best = {}; near.forEach(function (k) { best[k] = bestAtFace(L[k], p); });
    if (LC && best.shirt) {
      const bc = bestAtFace(LC, p);
      if (bc.s.tier > best.shirt.s.tier || (bc.s.tier === best.shirt.s.tier && bc.s.score < best.shirt.s.score)) best.shirt = Object.assign({ collar: true }, bc);
    }
    // in a tie, scarf or square a red is not held against a ruddy skin (scoreColour, tierAccent; Flusser p. 31)
    const tierAt = function (k) { return X.SMALL_AT_NECK.indexOf(k) >= 0 ? best[k].s.tierAccent : best[k].s.tier; };
    const weak = !near.length ? [] : near.filter(function (k) { return tierAt(k) > 2; });
    // A small accent (square, flower) is a note. So is a colour kept from the face by temperature alone:
    // the warm-cool lean is the least certain thing Valet reads from a face, and the sources that use
    // it give no measurement for it (section 3), so on its own it never fails an outfit.
    const tempSoft = function (k) { return best[k].s.tempOnly; };
    // So is a colour kept from the face by closeness to the skin alone (scoreColour, closeOnly; 1.28): tone on
    // tone near the face is a matter of taste the sources do not settle, and the Gentleman's Gazette approves it
    // as often as it crosses it out (How it works, section 10)
    const closeSoft = function (k) { return !!best[k].s.closeOnly; };
    // A clash fails only if it holds across the whole range of your skin, as Valet allows for how it was
    // read (analyseProfile, skinRangeOf; 1.27; since 1.41 at every hex colour of it, exactSkin). One that holds only somewhere in that range depends on your
    // exact skin and is a note. Until 1.27 a skin typed in made every clash a note and a skin from a photo with
    // white paper made every clash count, but a photo reads skin less reliably than words (section 2), so
    // the source no longer decides: the range does, the same for both.
    // So is a colour heavier than a muted face carries, and only that (scoreColour, heavyOnly; 1.29): the outfit's
    // contrast and the light-dark step say the same for the whole outfit, as notes (section 9)
    const heavySoft = function (k) { return !!best[k].s.heavyOnly; };
    const skinSoft = function (k) { return (X.SMALL_AT_NECK.indexOf(k) >= 0 ? best[k].s.tierAccentBest : best[k].s.tierSkinBest) <= 2; };
    const softFace = function (k) { return k === 'square' || k === 'boutonniere' || tempSoft(k) || closeSoft(k) || heavySoft(k) || skinSoft(k); };
    const allSoft = weak.length && weak.every(softFace);
    // When the whole check is a note because of temperature, the sentence says so; when it fails anyway,
    // each piece that would only be a note is marked as such, so the reason is not misread.
    // (in the Palette's study this is said once, above its lists, not in every note: palette.js)
    const tempOnlyNote = allSoft && !ctx.o.study && weak.some(function (k) { return k !== 'square' && k !== 'boutonniere' && !tempSoft(k) && skinSoft(k); })
      ? ' It depends on your exact skin: for a skin a little different from the one Valet read, it suits you, so this is a note. Try it on in daylight.'
      : allSoft && weak.some(tempSoft) ? ' A clash of temperature alone is a note, not a failure (section 3).'
        : allSoft && weak.some(closeSoft) ? ' Close to your skin alone is a note, not a failure: tone on tone near the face is a matter of taste, so check it in daylight (section 10).'
          : allSoft && weak.some(heavySoft) ? ' Heavier than your face carries is a note, not a failure: how much contrast suits a muted face is a matter of degree (section 10).' : '';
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
    else if (near.length) add(weak.length
      ? { id: 'face', level: 'A/B', score: allSoft ? 0.6 : 0.3, n: weak.length, slots: weak, text: 'Clashes with your skin: ' + weak.map(function (k) { const r = skinReasons(best[k].hex, p); return nm(k) + ' (tier ' + tierAt(k) + showColour(k) + (r.length ? ', ' + r[0] : '') + (!allSoft && tempSoft(k) ? '; temperature only, a note on its own' : !allSoft && closeSoft(k) ? '; closeness only, a note on its own' : !allSoft && heavySoft(k) ? '; too heavy only, a note on its own' : '') + ')'; }).join(' and ') + '. Swap it, or move that colour below the belt.' + tempOnlyNote + depText }
      : { id: 'face', level: 'A/B', score: 1, slots: face, text: 'Against your skin: everything near the face is tier 1 or 2 for you.' });
  });
})();
