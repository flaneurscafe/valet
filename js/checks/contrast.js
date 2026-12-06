/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — checks: question 2, contrast: the light-dark step at the neck, and the outfit's contrast against the face's.
   One of the classic scripts in js/checks/, loaded after engine.js. engine.js runs them in the order of
   its ORDER list, giving each the outfit being checked (ctx; see checkOutfit in engine.js), and they
   add their findings to ctx.out. Shared helpers come from engine.js (window.VENGINE.kit). The rules'
   sources and reasons are in How it works; their names, weights and kinds in rules.js. */
// @ts-check
(function () {
  'use strict';
  const E = window.VENGINE, X = E.kit;
  const stepOver = X.stepOver, PARAMS = X.PARAMS, VC = X.VC, round = X.round, seenColours = X.seenColours;

  const outfitRange = X.outfitRange;   // engine.js: the range of lightness an outfit near the face should span
  // A measure and the bound it misses, shown so they never read the same: the side that falls short is rounded
  // away from the bound (7.9 against 8.2 reads "7 … 9", not "8 … 8"). Display only; the rule compares exact values.
  const dn = Math.floor, up = Math.ceil;

  E.part('contrast', /** @param {ValetCtx} ctx */ function (ctx) {
    const p = ctx.p, L = ctx.L, K = ctx.K, LC = ctx.LC, out = ctx.out, add = ctx.add, nm = ctx.nm, lum = ctx.lum, lo = ctx.lo, hi = ctx.hi;
    // A light-dark step at the face (Outfit Check, question 2), in proportion to the face: the layer
    // next to the neck against the one that meets it at the neck. In the order they sit there: a
    // scarf, which lies against the collar whatever is worn over the shirt; else a knit or waistcoat,
    // which is put on before the jacket; else the jacket; else a coat worn straight over the shirt;
    // else a tie. A hat, or a coat over a jacket, is further out, so it neither rescues a flat shirt
    // and jacket nor is blamed for a strong step.
    // with a contrast collar, the collar is what meets the next layer at the neck
    const neckMean = LC ? LC.mean : L.shirt ? L.shirt.mean : null;
    const nmNeck = function () { return LC ? nm('shirt') + ' (' + LC.name.toLowerCase() + ' collar)' : nm('shirt'); };
    // The Palette's study (o.study) says what colour sits near the face, not what is layered at the collar:
    // its accent stands for a tie, a scarf or a pocket square, and its piece near the face for a shirt, a
    // knit or a jacket. So the collar's step is not judged there (until 1.23 the accent was taken as the
    // layer over the shirt, and a navy jacket with a petrol pocket square "went flat"); the outfit's
    // contrast, below, still judges the colours together.
    const o = ctx.o;
    const over = o.study ? null : stepOver(function (k) { return !!L[k]; }, function (k) { return lum(k === 'shirt' && LC ? LC.mean : L[k].mean); });
    if (L.shirt && over) {
      // Lightness first, as the step is a light-dark frame (Flusser pp. 26, 123), but hue counted as the skin
      // rule counts it (scoreColour: the larger of the lightness step and 1.2 × ΔE2000), so the two rules judge
      // separation alike (1.29). It fails only when the two read as one on cloth (ΔE2000 under stepOne, the
      // figure at which the Palette folds two colours into one); short of the face's own bound it is a note,
      // since that bound is a working value (B).
      const neckHex = LC ? LC.mean : L.shirt.mean;
      const dL = Math.abs(lum(neckHex) - lum(L[over].mean)), dE = VC.deltaE2000(VC.hexToLab(neckHex), VC.hexToLab(L[over].mean));
      const best = Math.max(dL, dE * 1.2), pair = ['shirt', over];
      // A muted face is the exception (1.35). Flusser fails a grey shirt under a grey suit on a medium-contrast
      // face (p. 26), but gives a muted face a softer, more monotoned format (p. 21), a frame that recedes yet
      // still defines the borders (p. 25), and shows a lower-contrast face in a sport jacket and matching
      // T-shirt that "harmonize gracefully" (p. 33). There the frame is the layer at the neck against the skin,
      // so where that edge is clear (the columnL every colour near the face needs, as scoreColour measures it)
      // two layers that read as one are a note; where it is not, the frame is flat and it fails as before.
      const skin = p.lab.skin, neckLab = VC.hexToLab(neckHex);
      const skinEdge = Math.max(Math.abs(neckLab[0] - skin[0]), VC.deltaE2000(neckLab, skin) * 1.2);
      // and no starker than the face carries (the muted face's ceiling, as below): black against fair skin is
      // the starkness that bullies John's muted face on p. 28, so a black roll neck under black still fails there
      const mutedOne = p.contrast < PARAMS.contrastMedium && skinEdge >= PARAMS.columnL &&
        Math.abs(neckLab[0] - skin[0]) <= outfitRange(p, hi)[1];
      if (dE < PARAMS.stepOne && mutedOne) add({ id: 'step', score: 0.65, slots: [over, 'shirt'], level: 'A/B',
        text: 'Light-dark step: ' + nmNeck() + ' and ' + nm(over) + ' read as one on cloth (' + dn(dE) + ' apart in colour). On a muted face like yours that can work: the ' + (LC ? 'collar' : nm('shirt')) + ' stands clear of your skin (' + round(skinEdge) + ' apart), so it still frames the face, as Flusser\'s matching jacket and T-shirt do on a lower-contrast face (Dressing the Man, p. 33). A step between the two layers would frame it more.' });
      else if (dE < PARAMS.stepOne && p.contrast < PARAMS.contrastMedium && skinEdge >= PARAMS.columnL) add({ id: 'step', score: 0.35, slots: [over, 'shirt'], level: 'A/B',
        text: 'Light-dark step: ' + nmNeck() + ' and ' + nm(over) + ' read as one on cloth (' + dn(dE) + ' apart in colour), and together they stand ' + up(Math.abs(neckLab[0] - skin[0])) + ' points of lightness from your skin, starker than your muted face carries (' + dn(outfitRange(p, hi)[1]) + ' at most). A matching top half can suit a muted face in softer, mid-depth shades (Flusser, Dressing the Man, pp. 28, 33); this one is too dark.' });
      else if (dE < PARAMS.stepOne) add({ id: 'step', score: 0.35, slots: [over, 'shirt'], level: 'A/B',
        text: 'Light-dark step: ' + nmNeck() + ' and ' + nm(over) + ' read as one on cloth (' + dn(dE) + ' apart in colour, under ' + PARAMS.stepOne + '). The frame goes flat: make one clearly lighter or darker.' });
      else if (best < lo) add({ id: 'step', score: 0.65, slots: [over, 'shirt'], level: 'A/B',
        text: 'Light-dark step: ' + nmNeck() + ' against ' + nm(over) + ' (' + dn(best) + ' apart) is a soft frame; for your face a step of ' + up(lo) + ' or more frames it clearly. A slightly lighter shirt or darker layer frames it more.' });
      // the same ceiling as the outfit's contrast (engine.js, outfitRange), so the two never disagree; until
      // 1.23 it applied to a face labelled low only, and a face of 24.9 got the note that one of 25.1 did not
      else if (dL > outfitRange(p, hi)[1]) add({ id: 'step', score: 0.6, slots: pair, level: 'A/B',
        text: 'Light-dark step: ' + nmNeck() + ' against ' + nm(over) + ' (' + up(dL) + ' points of lightness apart) is far stronger than your own muted contrast (' + dn(outfitRange(p, hi)[1]) + ' at most). Stark light-dark contrast takes the eye from the face; a softer step suits it (Flusser).' });
      // framed: said as the lightness step where light alone frames it, the familiar number; as the measure with
      // hue counted only where hue is what carries it
      else add({ id: 'step', score: 1, slots: pair, level: 'A/B', text: 'Light-dark step: ' + nmNeck() + ' against ' + nm(over) + (dL >= lo ? ' (' + round(dL) + ' points of lightness apart)' : ' (' + round(best) + ' apart, counting the difference in colour)') + ' gives the face a frame.' });
    } else if (L.shirt && K.shirt.frame && !o.study) {
      add({ id: 'step', score: 0.75, slots: ['shirt'], oneLayer: true,
        text: 'One layer at the face: ' + (K.shirt.frame === 'neck' ? 'the roll neck' : 'the collar of the ' + K.shirt.name.toLowerCase()) + ' is the only frame. Fine on a warm day; a jacket, a knit or a tie adds a second (rule 8).' });
    }

    // The outfit's contrast against the face's (Flusser, Dressing the Man, pp. 20-22, 26-29): the colours of
    // an outfit should show about as much light-dark contrast as the face shows between skin and hair, "the
    // same degree of contrast". A muted face is overwhelmed by a stark outfit, and a high-contrast face is
    // dampened by a tonal one; a medium face carries the widest range. Measured over the main pieces and the
    // colours a pattern shows (seenColours), as the lightness range from darkest to lightest. Where the
    // light-dark step at the collar has already said the same, it is not said twice.
    // How much is asked moves with the face (1.23). A high-contrast face (PARAMS.contrastHigh or more) asks
    // for an outfit that reads high-contrast itself, a range of contrastHigh; a low-contrast face (under
    // contrastMedium) has a ceiling instead, the top of its band (hi). The middle of the medium band is free
    // both ways, and each bound phases in towards its end (outfitRange). Until 1.23 they jumped at the band's
    // edges: a face of 44 was asked for nothing and one of 46 for 45.
    {
      // at the face, as in Flusser's examples (the tie's stripes, the shirt against the suit): the trousers are
      // far from it, and a dark pair under a pale top does not give the face the contrast it carries
      let pieces = ['shirt', 'tie', 'scarf', 'mid', 'jacket', 'coat'].filter(function (k) { return L[k]; });
      // with a single top the outfit is that top and the trousers, seen together, so they count
      if (pieces.length < 2 && L.trousers) pieces = pieces.concat(['trousers']);
      const Ls = []; pieces.forEach(function (k) { seenColours(L[k]).forEach(function (h) { Ls.push(lum(h)); }); });
      if (LC && pieces.indexOf('shirt') >= 0) Ls.push(lum(LC.mean));   // a contrast collar is a colour at the face too
      const stepSaid = out.some(function (c) { return c.id === 'step' && c.score < 0.85 && !c.oneLayer; });   // not the one-layer note
      if (Ls.length >= 2 && !stepSaid) {
        const range = Math.max.apply(null, Ls) - Math.min.apply(null, Ls);
        // In the Palette's study two pieces are not an outfit: a pair is judged only on the floor every face has
        // (p.band[0]) and the muted face's ceiling; a high-contrast face's ask is for the whole outfit, and a
        // complete combination of three is judged on it as the Dresser does (1.26)
        const bounds = outfitRange(p, hi), need = ctx.o.study && !(L.shirt && L.scarf && L.trousers) ? p.band[0] : bounds[0], most = bounds[1];
        // lightness, said once per sentence in the reader's terms: 0 is black, 100 white
        const span = function (v) { return v + ' points of lightness (0 is black, 100 white)'; };
        if (range > most) add({ id: 'ocontrast', level: 'B', score: 0.65, slots: [],
          text: 'Outfit contrast: from darkest to lightest the outfit spans ' + span(up(range)) + ', more than your muted colouring carries (' + dn(most) + ' at most). Stark light-dark contrast takes the eye from the face; softer steps suit it (Flusser).' });
        else if (range < need && need > p.band[0]) add({ id: 'ocontrast', level: 'B', score: 0.65, slots: [],
          text: 'Outfit contrast: from darkest to lightest the outfit spans only ' + span(dn(range)) + ', less than a face of your contrast asks for (' + up(need) + ' or more). A tonal outfit dampens it; a clearly lighter or darker piece near the face livens it (Flusser).' });
        else if (range < need) add({ id: 'ocontrast', level: 'B', score: 0.65, slots: [],
          text: 'Flat: from darkest to lightest the colours near the face span only ' + span(dn(range)) + ', less than your own features differ (' + up(need) + '), so nothing stands clearly lighter or darker in any layering. Add a piece that does.' });
        else add({ id: 'ocontrast', level: 'B', score: 1, slots: [],
          text: 'Outfit contrast: from darkest to lightest the outfit spans ' + span(round(range)) + ', in keeping with your colouring.' });
      }
    }
  });
})();
