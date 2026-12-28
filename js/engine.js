/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — rules engine for the profile, the Palette tab, the Dresser and the lightness chart.
   Every rule returns a verdict plus the reason and its evidence level:
   A = perception science, B = tailoring/colour convention, C = popular system. */
// @ts-check
(function () {
  'use strict';
  const VC = window.VC;

  const clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  const round = function (x, d) { const p = Math.pow(10, d || 0); return Math.round(x * p) / p; };

  /* ---------- Profile ---------- */

  /* The white reference a sample was taken with. In summer the skin may come from a second
     photo, with its own sheet of paper; hair and eyes keep the first. */
  function whiteFor(profile, key) {
    return key === 'skin' && profile.skinWhite !== undefined ? profile.skinWhite : profile.samples.white;
  }
  function corrected(profile, key) {
    const raw = profile.samples[key];
    if (!raw) return null;
    // A colour set by hand is already meant as the true colour; only photo samples are corrected.
    if (profile.manual && profile.manual[key]) return raw;
    const white = whiteFor(profile, key);
    // paper blown out to pure white has lost the cast it should measure, and paper in shadow would
    // brighten everything by the shadow's depth: neither is used (How it works, section 2)
    if (profile.useWhite && white && !whiteUnusable(white)) {
      return VC.rgbToHex(VC.whiteBalance(VC.hexToRgb(raw), VC.hexToRgb(white)));
    }
    return raw;
  }

  function whiteUnusable(hex) {
    const rgb = VC.hexToRgb(hex);
    return Math.max(rgb[0], rgb[1], rgb[2]) >= 252 || VC.labToLch(VC.hexToLab(hex))[0] < 55;
  }

  /* The four seasons. Skin is the one feature that changes with the time of year. Winter is the
     base profile. Summer uses its own skin if one is set; otherwise it is estimated from winter:
     either the same (for people who hardly tan) or a light tan (A): the mean change measured on the
     forehead and cheek after two weeks of outdoor sun in late summer (Jiang et al. 2022, Table 2,
     p. 10, the two sites averaged): L* -2.55, a* +0.70, b* +0.40. Until 1.46 it was the mean over all
     four sites, the back of the hand included (-2.7, +0.9, +0.3), and the comment said face and neck.
     The study measured 103 first-year students in Anshan, China, after two weeks of outdoor training
     at the end of August or early September; no very light skin and 3 light readings among them
     (Table 5, p. 14), so on lighter skin the figure is used beyond its population. A longer or deeper
     tan should be set by name.
     A tan peaks in August and has faded by late winter (Lock-Andersen and Wulf 1997; Olivarius et
     al.; the Austrian farming families, 2025), so spring keeps the winter skin and autumn takes
     the skin halfway between winter and summer. The half is a working value (B): no study gives
     autumn's figure. SKIN_OF says which skin each season uses.
     Since 1.45 a skin worked out from another keeps the doubt of the skin it comes from, never a
     narrower one: "same as winter" is the winter skin itself, and an estimate (a light tan, or autumn's
     half) is judged as the winter skin is, with a photo's range when that was read from a photo
     (keeping any word picked beside it) and a word's otherwise. Before, every such skin counted as set
     by hand and had a word's range, far narrower than a photo's. */
  const TAN = window.VRULES.PARAMS.tan;   // A  forehead and cheek, Jiang et al. 2022 (js/rules.js; 1.46)
  const SEASONS4 = window.VGARM.SEASONS4;   // garments.js: the one list of seasons
  const SKIN_OF = { winter: 'winter', spring: 'winter', summer: 'summer', autumn: 'autumn' };
  function tanned(hex) { const l = VC.hexToLab(hex); return VC.labToHex([l[0] + TAN[0], l[1] + TAN[1], l[2] + TAN[2]]); }
  function halfway(a, b) { const x = VC.hexToLab(a), y = VC.hexToLab(b); return VC.labToHex([(x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2]); }
  function seasonProfile(st, season) {
    season = SEASONS4.indexOf(season) >= 0 ? season : SEASONS4.indexOf(st.season) >= 0 ? st.season : 'winter';
    if (SKIN_OF[season] === 'winter') return st.season === season ? st : Object.assign({}, st, { season: season });
    const su = st.summer || {};
    const p = Object.assign({}, st, {
      season: season,
      samples: Object.assign({}, st.samples), manual: Object.assign({}, st.manual), named: Object.assign({}, st.named || {})
    });
    if (su.mode === 'own' && su.samples && su.samples.skin) {
      p.samples.skin = su.samples.skin;
      p.manual.skin = !!(su.manual && su.manual.skin);
      p.skinWhite = su.samples.white || null;
      if (su.named && su.named.skin) p.named.skin = su.named.skin; else delete p.named.skin;
      if (season === 'autumn') {
        const w = corrected(st, 'skin'), s2 = corrected(p, 'skin');
        if (w && s2) {
          // judged as a photo if either skin was read from one (its word kept), as set by hand otherwise
          const from = skinFromPhoto(st) ? st : skinFromPhoto(p) ? p : null;
          p.samples.skin = halfway(w, s2); p.skinWhite = null; p.manual.skin = !from;
          if (from && from.named && from.named.skin) p.named.skin = from.named.skin; else delete p.named.skin;
          p.tanFrom = { manual: !!(st.manual && st.manual.skin), white: st.samples.white, estimate: true, half: true };
        }
      }
    } else {
      const w = corrected(st, 'skin');
      if (!w) return p;
      // Whether the skin counts as measured follows the winter reading it was derived from.
      const tanFrom = { manual: !!(st.manual && st.manual.skin), white: st.samples.white, estimate: su.mode !== 'same', half: season === 'autumn' };
      if (su.mode === 'same') return Object.assign({}, st, { season: season, tanFrom: tanFrom });
      p.samples.skin = season === 'autumn' ? halfway(w, tanned(w)) : tanned(w);   // already a true colour
      p.skinWhite = null;            // nothing left to correct
      if (skinFromPhoto(st)) p.manual.skin = false;   // the photo's range, and the word beside it, as in winter
      else { p.manual.skin = true; delete p.named.skin; }
      p.tanFrom = tanFrom;
    }
    return p;
  }

  /* How much each feature counts. Working values (B), not measurements.
     edge:  weight of the hair-or-brow edge in the contrast reading. Hair frames the face, so it
            counts in full; brows alone are a thin line, so the same lightness step counts for less.
     area:  rough share of the head that the hair colour covers, used for depth. */
  const HAIR = {
    none: { label: 'no hair', edge: 0.8, area: 0.08, feature: 'brows' },
    short: { label: 'short hair', edge: 1, area: 0.45, feature: 'hair' },
    long: { label: 'long hair', edge: 1, area: 0.85, feature: 'hair' }
  };
  const EYE_AREA = 0.08;
  /* The results the daylight tests can record; anything else is "not done".
     undertone: a cool against a warm piece of the same depth. clarity: a vivid against a greyed piece. paleTest: a colour at the skin's own
     lightness against white (does a colour told from the skin by hue alone blend into the face?). */
  const UNDERTONES = ['cool', 'warm', 'neutral'];
  const CLARITIES = ['clear', 'soft', 'neither'];
  const PALE_TESTS = ['blends', 'holds'];
  /* The iris is the smallest feature of the face. At talking distance it spans well under a degree
     of visual angle, so its edge with the skin lies at higher spatial frequencies than the hairline's,
     where the eye's contrast sensitivity falls (Campbell and Robson 1968): the same lightness step
     counts for less there (A for the mechanism). How much less is a working value (B). Counting the
     iris step in full made white hair over dark eyes read as high contrast, which it does not look. */

  const EYE_EDGE = 0.6;
  /* The white of the eye is not sampled; a typical in-photo lightness is assumed. It only matters
     for deeper skin, where it is the strongest light-dark step in the face. */
  const SCLERA_L = 80, SMALL_FEATURE = EYE_EDGE;   // the whites of the eyes are as small as the iris, so they count alike

  function hairStyleOf(profile) { return HAIR[profile.hairStyle] ? profile.hairStyle : 'short'; }

  /* Grey hair. A head of greying hair is pigmented strands and white strands side by side, far
     too fine to resolve at talking distance, so the eye sees one blended colour (A). How light
     that blend is, is less certain (B): flat patches would average in linear light, but hair is
     a translucent mass in which dark strands shadow the white ones, and plain averaging makes a
     quarter-grey head look far lighter than it does. Valet blends in CIELAB, which falls between
     the two. The sampled or named colour is the pigmented hair; grey is the share of white
     strands, 0 to 100. */
  function greyOf(profile) { return clamp(+profile.grey || 0, 0, 100); }
  function mixLab(hexA, hexB, t) {
    const a = VC.hexToLab(hexA), b = VC.hexToLab(hexB);
    return VC.labToHex(a.map(function (v, i) { return v * (1 - t) + b[i] * t; }));
  }
  function hairShown(baseHex, grey) {
    if (!baseHex || !grey) return baseHex;
    return mixLab(baseHex, window.VDATA.features.whiteHair, grey / 100);
  }

  /* Light or dark eyes, the distinction the experiments tested (Perrett 2023: blue or grey against dark
     brown). Light: blue or grey, read as b* below 0 (towards blue) or almost no colour at all. Dark: brown
     (red-yellow hue, some colour) and darker than PARAMS.eyeDarkL. Everything else, green, hazel, amber,
     light brown, is between, which the experiments did not test. Read from the colour, so a name, a colour
     set by hand and a photo sample are judged alike; checked against every named eye colour (tests/scenarios.js). */
  function eyeClassOf(lab) {
    if (!lab) return 'unknown';
    const lch = VC.labToLch(lab), L = lab[0], C = lch[1], hue = lch[2];
    if (lab[2] < 0 || (C < 6 && L >= 25)) return 'light';
    if (lab[1] > 0 && hue >= 20 && hue <= 80 && C >= 5 && L < PARAMS.eyeDarkL) return 'dark';
    return 'between';
  }

  /* The eye colour a person has confirmed by name: the name they picked for their eyes, or eyeName, set when
     they confirm a photo's eyes (and only while the eyes still come from a photo); null if neither. eyeHexOf: that name's colour in the library (data.js). */
  function eyeNameOf(profile) {
    const ok = function (id) { return id && window.VDATA.features.eyes.some(function (e) { return e.id === id; }) ? id : null; };
    const named = ok(profile.named && profile.named.eyes && profile.named.eyes.id);
    if (named) return named;
    // the confirmation belongs to a photo's sample: eyes set by hand are judged by the colour set
    return profile.samples && profile.samples.eyes && !(profile.manual && profile.manual.eyes) ? ok(profile.eyeName) : null;
  }
  function eyeHexOf(id) { return window.VDATA.features.eyes.find(function (e) { return e.id === id; }).hex; }
  /* The named eye colour closest to a sample: the photo's guess, which the person confirms or corrects. */
  function nearestEye(hex) {
    const lab = VC.hexToLab(hex);
    let best = null, d = Infinity;
    window.VDATA.features.eyes.forEach(function (e) { const x = VC.deltaE2000(lab, VC.hexToLab(e.hex)); if (x < d) { d = x; best = e.id; } });
    return best;
  }

  /* The difference between two hue angles in degrees, 0 to 180. */
  function hueDist(a, b) { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }

  /** @returns {ValetAnalysis | null} */
  function analyseProfile(profile) {
    const grey = greyOf(profile), hairBase = corrected(profile, 'hair');
    const hex = {
      skin: corrected(profile, 'skin'),
      hair: hairShown(hairBase, grey),
      eyes: corrected(profile, 'eyes')
    };
    if (!hex.skin) return null;
    const lab = /** @type {{ [feature: string]: number[] }} */ ({});
    Object.keys(hex).forEach(function (k) { if (hex[k]) lab[k] = VC.hexToLab(hex[k]); });
    // one point of the skin's range (skinRangeOf, below): the skin read a little differently
    const variant = profile._skinVariant || null;
    // through a colour value and back, as a skin typed in or sampled would be: so a point out of the screen's
    // gamut is clipped as it would be in practice, and the range is exactly what a person could enter
    if (variant) { hex.skin = VC.labToHex([clamp(variant.lab[0], 0, 100), variant.lab[1], variant.lab[2]]); lab.skin = VC.hexToLab(hex.skin); }
    // a photo's error moves the whole picture: the features sampled from it move with the skin (skinRangeOf)
    if (variant && variant.shift) ['hair', 'eyes'].forEach(function (k) {
      if (!lab[k] || (profile.manual && profile.manual[k])) return;
      hex[k] = VC.labToHex([clamp(lab[k][0] + variant.shift[0], 0, 100), lab[k][1] + variant.shift[1], lab[k][2] + variant.shift[2]]); lab[k] = VC.hexToLab(hex[k]);
    });
    const feats = Object.keys(lab);
    const style = hairStyleOf(profile), H = HAIR[style], Ls = lab.skin[0];

    // Face contrast: the strongest weighted lightness step between the skin and a feature.
    /** @type {{ key?: string, pair: string, L: number, dL: number, w: number, assumed?: boolean, value?: number }[]} */
    const edges = [];
    if (lab.hair) edges.push({ key: 'hair', pair: 'skin – ' + H.feature, L: lab.hair[0], dL: Math.abs(Ls - lab.hair[0]), w: H.edge });
    if (lab.eyes) edges.push({ key: 'eyes', pair: 'skin – eyes', L: lab.eyes[0], dL: Math.abs(Ls - lab.eyes[0]), w: EYE_EDGE });
    edges.push({ pair: 'skin – whites of the eyes', L: SCLERA_L, dL: Math.abs(Ls - SCLERA_L), w: SMALL_FEATURE, assumed: true });
    let contrast = 0, contrastPair = '', contrastEdge = null;
    edges.forEach(function (e) { e.value = e.dL * e.w; if (e.value > contrast) { contrast = e.value; contrastPair = e.pair; contrastEdge = e; } });
    const contrastLevel = contrast < PARAMS.contrastMedium ? 'low' : contrast < PARAMS.contrastHigh ? 'medium' : 'high';

    // Depth: lightness averaged by how much of the head each colour covers.
    let wSum = 1, depth = Ls;
    if (lab.hair) { depth += lab.hair[0] * H.area; wSum += H.area; }
    if (lab.eyes) { depth += lab.eyes[0] * EYE_AREA; wSum += EYE_AREA; }
    depth /= wSum;
    const depthLevel = depth > 62 ? 'light' : depth > 45 ? 'medium' : 'deep';

    const skinLch = VC.labToLch(lab.skin);
    const h = skinLch[2];   // shown on the You tab; it no longer sets warm or cool (below)

    // Warm or cool, from the eyes (How it works, section 3). In the only experiments that test clothing
    // colour against complexion, changing the skin's colour alone did not change which colours observers
    // chose for a face; changing only the eyes did: dark eyes drew warmer colours, light eyes cooler ones
    // (Perrett 2023, pp. 13, 20; Perrett and Sprengelmeyer 2021, p. 10). Until 1.24 Valet read the lean from
    // the skin's hue angle, which barely differs between faces that look warm and cool (26° against 28°,
    // Perrett and Sprengelmeyer 2021, p. 8) and which a photo reads least reliably. Those studies used
    // young White women's faces only; no study has tested men's, so the lean counts half (medium) and is
    // never enough on its own to keep a colour from the face. It counts only on skin at least as light as
    // the faces tested (PARAMS.eyeLeanMinL), and not for eyes between light and dark, which were not tested.
    // The eyes count by the name you confirm (eyeNameOf). A photo's sample is one point of the iris: it
    // often catches the ring round the pupil or the shadow of the brow and reads darker or browner than the
    // eyes look (1.25, after a hazel iris read as dark brown), so until a name is confirmed a photo's eyes
    // give no lean. The sample still sets the light-dark step between iris and skin, which a photo measures well.
    const eyeName = eyeNameOf(profile);
    const eyesFromPhoto = !!(profile.samples.eyes && !(profile.manual && profile.manual.eyes));
    const eyeClass = eyeName ? eyeClassOf(VC.hexToLab(eyeHexOf(eyeName))) : !lab.eyes ? 'unknown' : eyesFromPhoto ? 'unconfirmed' : eyeClassOf(lab.eyes);
    const eyesCount = (eyeClass === 'light' || eyeClass === 'dark') && Ls >= PARAMS.eyeLeanMinL;
    const leanRead = eyesCount ? (eyeClass === 'light' ? -1 : 1) * PARAMS.clearLean : 0;   // -1 cool .. +1 warm
    const levelOf = function (l) { return l < -0.35 ? 'cool' : l > 0.35 ? 'warm' : 'neutral'; };
    const tempRead = levelOf(leanRead);
    let confidence = eyesCount ? 'medium' : 'low';
    // The daylight comparison (a cool and a warm piece of the same depth at the jaw, by a window), recorded
    // on the You tab, overrides the eyes: it is seen on the person. A cool or warm result is a difference
    // seen in daylight, so it is a clear lean: at least PARAMS.clearLean. Neutral is neutral.
    const undertone = UNDERTONES.indexOf(profile.undertone) >= 0 ? profile.undertone : null;
    let lean = leanRead;
    if (undertone) {
      confidence = 'confirmed';
      if (undertone === 'neutral') lean = 0;
      else { const sg = undertone === 'cool' ? -1 : 1; lean = sg * Math.max(sg * leanRead, PARAMS.clearLean); }
    }
    const tempLevel = levelOf(lean);

    // How vivid a colouring is. Until 1.24 this was the mean chroma of skin, hair and eyes as photographed,
    // but a phone raises it (three photos of one face, paper and all, read 32-35; a spectrophotometer finds
    // about 19 on Caucasian cheeks: Xiao et al. 2017, Table 2). It now starts from the eyes and hair, which
    // is what observers followed: dark eyes drew more vivid colours, light eyes softer ones, and dark hair
    // and brows slightly more vivid ones (Perrett 2023, pp. 20-23). The effect is moderate, so the start stays
    // inside the moderate band (PARAMS.chromaStart). The daylight comparison (a vivid and a greyed piece of
    // the same colour and depth), when recorded, decides instead: soft, at most the top of the muted band;
    // clear, at least the start of the clear band; neither, moderate. The bands are the ones below.
    const hairL = lab.hair ? lab.hair[0] : null;
    // the same limits as the lean: light or dark eyes, confirmed, on skin as light as the faces tested
    const chromaRead = clamp(PARAMS.chromaStart[eyesCount ? eyeClass : 'between'] +
      (hairL == null ? 0 : hairL < PARAMS.hairDarkL ? PARAMS.chromaHair : hairL > PARAMS.hairLightL ? -PARAMS.chromaHair : 0),
      PARAMS.chromaMuted, PARAMS.chromaClear - 0.5);
    const chromaPhoto = feats.reduce(function (s, k) { return s + VC.labToLch(lab[k])[1]; }, 0) / feats.length;
    const clarity = CLARITIES.indexOf(profile.clarity) >= 0 ? profile.clarity : null;
    const chroma = clarity === 'soft' ? Math.min(chromaRead, PARAMS.chromaMuted)
      : clarity === 'clear' ? Math.max(chromaRead, PARAMS.chromaClear)
        : clarity === 'neither' ? clamp(chromaRead, PARAMS.chromaMuted, PARAMS.chromaClear) : chromaRead;
    const chromaLevel = clarity ? { soft: 'muted', clear: 'clear', neither: 'moderate' }[clarity]
      : chroma < PARAMS.chromaMuted ? 'muted' : chroma < PARAMS.chromaClear ? 'moderate' : 'clear';

    // What the grey has changed, for the explanation on the You tab.
    let noGrey = null;
    if (grey > 0 && hairBase && !profile._noGrey && !variant) {
      const q = analyseProfile(Object.assign({}, profile, { grey: 0, _noGrey: true }));
      noGrey = { contrast: q.contrast, contrastLevel: q.contrastLevel, depth: q.depth, depthLevel: q.depthLevel, chroma: q.chroma, chromaLevel: q.chromaLevel,
        hairStep: q.lab.hair ? Math.abs(q.lab.skin[0] - q.lab.hair[0]) : 0 };
    }

    const out = {
      hex: hex, lab: lab, grey: grey, hairBase: hairBase, noGrey: noGrey, season: profile.season || 'winter', tanFrom: profile.tanFrom || null,
      contrast: contrast, contrastPair: contrastPair, contrastLevel: contrastLevel, edges: edges, contrastEdge: contrastEdge,
      band: [Math.max(PARAMS.bandLoMin, contrast * PARAMS.bandLoFactor), contrast * PARAMS.bandHiFactor + PARAMS.bandHiAdd],
      // what a garment near the face needs against the skin (section 4, since 1.26): at least columnL apart,
      // and no further than the outfit's own ceiling, which only a muted face has (outfitRange)
      frame: [PARAMS.columnL, ceilingFor(contrast)],
      depth: depth, depthLevel: depthLevel,
      skinHue: h, lean: lean, tempLevel: tempLevel, confidence: confidence, eyeClass: eyeClass, eyeName: eyeName, eyeGuess: eyesFromPhoto && lab.eyes ? nearestEye(hex.eyes) : null,
      // what the eyes give, before any daylight comparison; and how much temperature counts (rules.js)
      leanRead: leanRead, tempRead: tempRead, undertone: undertone, tempWeight: PARAMS.tempWeight[confidence],
      // chromaRead: where vividness starts without a daylight comparison; chromaPhoto: the photo's mean, shown only
      chroma: chroma, chromaLevel: chromaLevel, chromaRead: chromaRead, chromaPhoto: chromaPhoto, clarity: clarity,
      paleTest: PALE_TESTS.indexOf(profile.paleTest) >= 0 ? profile.paleTest : null,
      hairStyle: style, hairLabel: H.label,
      redness: profile.redness || 'none', underEye: profile.underEye || 'none'
    };
    // The skin as a range (1.27): the colour rules judge each colour against points of it, and a colour that
    // leaves the face anywhere in it is marked "depends on your exact skin" (scoreColour, tierSkin). The points
    // every colour is judged against are here: skinRangeOf's, and since 1.38 the points where the face read
    // there crosses a contrast threshold (contrastTurns). The points aimed at each colour are found when it is
    // first scored (skinPointsFor), from out.skinAim: the regions of the range, and the profile as read now.
    // Since 1.41 a word's range is judged at every hex colour of it (wordFaces), and the points are kept for a
    // photo's until its range has been judged whole (exactSkin).
    if (!variant && !profile._noGrey) {
      const regions = skinRegions(profile, lab.skin), snap = JSON.parse(JSON.stringify(profile));
      out.skinKey = skinKey(profile);
      out.skinExact = !skinFromPhoto(profile);
      out.skinRange = out.skinExact ? [] : skinRangeOf(profile, lab.skin).concat(contrastTurns(snap, regions)).map(function (v) { return skinAt(snap, v); });
      out.skinAim = { profile: snap, regions: regions };
    } else out.skinRange = null;
    out.skinFrom = skinFromPhoto(profile) ? 'photo' : 'words';
    return out;
  }

  /* How far the skin as read can be from the skin as it is (How it works, section 2; 1.27).
     Words: people describe their skin well but not exactly; adjacent words overlap (Reeder et al. 2010,
     p. 1170), and the match was weaker for non-Europeans (p. 1167). So a word or a colour set by hand stands for
     a range: lightness ± PARAMS.skinDoubtL (5 on light skin, widening to 8 on deep skin, where the ladder's
     steps are twice as wide and the match weaker), with the change of chroma the skin ladder has over that step, and the undertone one step either way (PARAMS.skinToneDoubt: the
     7° between pink, neutral and golden, plus a degree for rounding), with the corners. Symmetric: people describe themselves darker
     than their inner arm measures, but they judge from face and hands (p. 1172), which is the skin Valet needs.
     A photo: its absolute error, even in a laboratory set-up with three photos averaged, had a median of ΔE2000
     7.6 and an upper quartile of 10.2 (Niakan et al. 2025, Table 1, p. 606); since 1.42 the range is the upper
     quartile (PARAMS.photoSkinErr), which about three quarters of readings there fall within. It reaches that far
     in each direction of lightness, red-green and yellow-blue, and in the eight directions between them. The error moves the
     whole picture, the features sampled with the skin, so the contrast the photo measured stands, except where
     the shift runs into white or black and clips. If a skin word was
     also picked and differs, its range is added: the range widens rather than trusting the photo. */
  function skinDoubtL(L) { const d = PARAMS.skinDoubtL; return d.light + (d.deep - d.light) * clamp((d.lightL - L) / (d.lightL - d.deepL), 0, 1); }
  function skinFromPhoto(profile) { return !!(profile.samples && profile.samples.skin && !(profile.manual && profile.manual.skin)); }
  // the skin ladder's chroma at a lightness (data.js): lighter and darker skin differ in chroma too, so a step
  // in lightness carries the ladder's change of chroma with it
  function ladderC(L) {
    const d = window.VDATA.features.skin.depths;
    if (L >= d[0].L) return d[0].C;
    for (let i = 1; i < d.length; i++) if (L >= d[i].L) return d[i].C + (d[i - 1].C - d[i].C) * (L - d[i].L) / (d[i - 1].L - d[i].L);
    return d[d.length - 1].C;
  }
  // a point of a word's range: lightness dl and hue dh (degrees) from the word, with the ladder's change of chroma
  function wordPoint(lab, dl, dh) {
    const lch = VC.labToLch(lab), h = (lch[2] + dh) * Math.PI / 180, L = clamp(lab[0] + dl, 1, 99), C = Math.max(0, lch[1] + ladderC(L) - ladderC(lab[0]));
    return { lab: [L, C * Math.cos(h), C * Math.sin(h)] };
  }
  function wordRange(lab) {
    const d = skinDoubtL(lab[0]), t = PARAMS.skinToneDoubt, out = [];
    [-d, 0, d].forEach(function (dl) { [-t, 0, t].forEach(function (dh) { if (dl || dh) out.push(wordPoint(lab, dl, dh)); }); });
    return out;
  }
  // the step along a unit direction of Lab that is ΔE2000 PARAMS.photoSkinErr from the reading, and the point there
  function photoStep(skin, dir, steps) {
    let lo = 0, hi = 40;
    for (let i = 0; i < (steps || 30); i++) {
      const m = (lo + hi) / 2, x = [skin[0] + dir[0] * m, skin[1] + dir[1] * m, skin[2] + dir[2] * m];
      if (VC.deltaE2000(skin, x) < PARAMS.photoSkinErr) lo = m; else hi = m;
    }
    return lo;
  }
  function photoPoint(skin, s) { return { lab: [skin[0] + s[0], skin[1] + s[1], skin[2] + s[2]], shift: s }; }
  // the skin word picked beside a photo, when it differs from the photo by more than the photo's error
  function wordBesidePhoto(profile, skin) {
    const n = profile.named && profile.named.skin, D = window.VDATA.features.skin;
    const dep = n && D.depths.find(function (x) { return x.id === n.id; });
    if (!dep) return null;
    const tone = D.tones.find(function (x) { return x.id === n.tone; }) || D.tones[1], h = (PARAMS.neutralHue + tone.dh) * Math.PI / 180;
    const word = [dep.L, dep.C * Math.cos(h), dep.C * Math.sin(h)];
    return VC.deltaE2000(word, skin) > PARAMS.photoSkinErr ? word : null;
  }
  /* The regions the range is made of: a word's rectangle (lightness and undertone), or a photo's solid
     (everything within its error), with a differing word's rectangle beside it. */
  function skinRegions(profile, skin) {
    if (!skinFromPhoto(profile)) return [{ kind: 'word', lab: skin }];
    const word = wordBesidePhoto(profile, skin);
    return [{ kind: 'photo', lab: skin }].concat(word ? [{ kind: 'word', lab: word }] : []);
  }
  /* The points every colour is judged against: a word's edges and corners; a photo's error in the six
     directions along the axes and the eight between them (the corners), and a differing word with its range. */
  function skinRangeOf(profile, skin) {
    if (!skinFromPhoto(profile)) return wordRange(skin);
    const k = 1 / Math.sqrt(3);   // a corner direction of unit length
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    [-1, 1].forEach(function (x) { [-1, 1].forEach(function (y) { [-1, 1].forEach(function (z) { dirs.push([x * k, y * k, z * k]); }); }); });
    const out = dirs.map(function (dir) { const m = photoStep(skin, dir); return photoPoint(skin, [dir[0] * m, dir[1] * m, dir[2] * m]); });
    const word = wordBesidePhoto(profile, skin);
    if (word) out.push.apply(out, [{ lab: word }].concat(wordRange(word)));
    return out;
  }
  // the face read at one point of the range
  function skinAt(profile, v) { return analyseProfile(Object.assign({}, profile, { _skinVariant: v })); }

  /* Where the face's own contrast turns (1.38). Read at another skin, the face's contrast changes, and the
     ceiling a colour is held to (ceilingFor) bends where the contrast crosses contrastMedium, the middle of the
     band and contrastHigh. A colour's score can dip there, between the range's edges: on a deep-brown, pink
     skin word, white was tier 1 at the skin as read and at every edge, and tier 2 a little lighter, where the
     contrast crossed 25. So the range takes both sides of each crossing along its lightness. */
  function contrastTurns(profile, regions) {
    const T = [PARAMS.contrastMedium, (PARAMS.contrastMedium + PARAMS.contrastHigh) / 2, PARAMS.contrastHigh], N = 12, out = [];
    regions.forEach(function (r) {
      const lo = r.kind === 'word' ? -skinDoubtL(r.lab[0]) : -photoStep(r.lab, [-1, 0, 0]), hi = r.kind === 'word' ? -lo : photoStep(r.lab, [1, 0, 0]);
      const at = function (x) { return r.kind === 'word' ? wordPoint(r.lab, x, 0) : photoPoint(r.lab, [x, 0, 0]); };
      const c = function (x) { return skinAt(profile, at(x)).contrast; };
      const xs = [], cs = [];
      for (let i = 0; i <= N; i++) { xs.push(lo + (hi - lo) * i / N); cs.push(c(xs[i])); }
      for (let i = 0; i < N; i++) T.forEach(function (th) {
        if ((cs[i] - th) * (cs[i + 1] - th) > 0) return;
        let a = xs[i], b = xs[i + 1], ca = cs[i];
        for (let k = 0; k < 20; k++) { const m = (a + b) / 2, cm = c(m); if ((ca - th) * (cm - th) <= 0) b = m; else { a = m; ca = cm; } }
        out.push(at(a), at(b));
      });
    });
    return out;
  }

  /* The points of the range aimed at one colour (1.38): the nearest to it and the farthest from it. How close a
     colour stands to the skin (the merge rule, and the lower side of separation) is worst where the range comes
     nearest the colour and best where it is farthest, and those lie in the colour's own direction, which fixed
     points miss: Valet's 8 and 14 missed the worst or best tier of 1 skin and colour in 30 (verify/skinrange.js).
     A word's rectangle is searched from the best of a 9 × 9 grid; a photo's surface from the colour's direction,
     and a colour inside the photo's error is its own nearest point. Each found once per face and colour. */
  function patternSearch(f, x0, lo, hi, step0) {
    let x = x0.slice(), fx = f(x), step = step0.slice();
    for (let it = 0; it < 8; it++) {
      let moved = true;
      while (moved) {
        moved = false;
        for (let k = 0; k < x.length; k++) for (let sg = -1; sg <= 1; sg += 2) {
          const y = x.slice(); y[k] = clamp(y[k] + sg * step[k], lo[k], hi[k]);
          const fy = f(y);
          if (fy < fx - 1e-12) { x = y; fx = fy; moved = true; }
        }
      }
      step = step.map(function (v) { return v / 2; });
    }
    return x;
  }
  function aimedPoints(r, cl) {
    const out = [];
    if (r.kind === 'word') {
      const d = skinDoubtL(r.lab[0]), t = PARAMS.skinToneDoubt;
      [1, -1].forEach(function (sg) {
        const f = function (x) { return sg * VC.deltaE2000(cl, wordPoint(r.lab, x[0], x[1]).lab); };
        let best = [0, 0], fb = Infinity;
        for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = [-d + d * i / 4, -t + t * j / 4], fx = f(x); if (fx < fb) { fb = fx; best = x; } }
        const x = patternSearch(f, best, [-d, -t], [d, t], [d / 4, t / 4]);
        out.push(wordPoint(r.lab, x[0], x[1]));
      });
      return out;
    }
    const skin = r.lab, to = [cl[0] - skin[0], cl[1] - skin[1], cl[2] - skin[2]], n = Math.hypot(to[0], to[1], to[2]) || 1;
    if (VC.deltaE2000(skin, cl) < PARAMS.photoSkinErr) out.push(photoPoint(skin, to));
    // a direction as two angles: from the lightness axis (0 to π), and around it; the search finds the surface to
    // 1/1000 of a ΔE2000 step (16 halvings), the point found to the full precision
    const dirOf = function (q) { return [Math.cos(q[0]), Math.sin(q[0]) * Math.cos(q[1]), Math.sin(q[0]) * Math.sin(q[1])]; };
    const surf = function (q, steps) { const dir = dirOf(q), s = photoStep(skin, dir, steps); return [dir[0] * s, dir[1] * s, dir[2] * s]; };
    [1, -1].forEach(function (sg) {
      const u = [sg * to[0] / n, sg * to[1] / n, sg * to[2] / n], q0 = [Math.acos(clamp(u[0], -1, 1)), Math.atan2(u[2], u[1])];
      const f = function (q) { return sg * VC.deltaE2000(cl, photoPoint(skin, surf(q, 16)).lab); };
      out.push(photoPoint(skin, surf(patternSearch(f, q0, [0, -2 * Math.PI], [Math.PI, 2 * Math.PI], [0.3, 0.3]))));
    });
    return out;
  }
  const AIMED = new WeakMap();   // the face's skinRange → { colour: the faces read at its aimed points }
  /** The faces a colour is judged against for "your exact skin": the range's points and those aimed at it. */
  function skinPointsFor(hex, p) {
    if (!p.skinRange) return [];
    if (p.skinExact) return wordFaces(p);
    if (!p.skinAim) return p.skinRange;
    let m = AIMED.get(p.skinRange);
    if (!m) { m = {}; AIMED.set(p.skinRange, m); }
    const key = String(hex).toLowerCase();
    if (!m[key]) {
      const cl = VC.hexToLab(hex), pts = [];
      p.skinAim.regions.forEach(function (r) { pts.push.apply(pts, aimedPoints(r, cl)); });
      m[key] = pts.map(function (v) { return skinAt(p.skinAim.profile, v); });
    }
    return p.skinRange.concat(m[key]);
  }

  /* ---------- The skin's range, every hex colour of it (1.41) ----------
     A skin is entered as a hex colour, and a point of the range is read through one (analyseProfile), so the
     range is exactly the hex colours a skin in it would be entered as. Each hex colour stands for its cell: the
     sRGB values within half a step of it, which round to it (colour.js labToRgbF). A hex colour is in the range
     when its cell reaches into the range, not only when its own value lies in it. How that is decided:
     - a word's range, a surface (its rectangle of lightness and undertone): cut into triangles of sRGB values,
       each spanning at most an eighth of a step, and each triangle tested against the cells it could meet by the
       separating-axis test (wordCellSteps). The error is the triangles' departure from the curved surface: on the
       test grid's 48 skin words and a profile (48,392 cells), against a 2400 × 600 grid of the surface, no
       sampled cell is missed and no cell listed lies more than 0.007 of a step beyond the surface, the grid's
       own spacing included (verify/skinall.js, tests/skinexact.js).
     - a photo's range, a solid (within ΔE2000 photoSkinErr of the reading): a cell is in when its nearest point
       is within the radius. Its centre and corners are tried first; when none is within but the nearest corner is
       nearer the edge than the corners are apart, the nearest point is searched for, from the nearest corner and
       from the nearest point of a 4 × 4 × 4 lattice of the cell, since near grey CIEDE2000's hue term bends the
       distance within a cell (photoCells). A skin beyond the screen's gamut is entered clipped, so a cell on the
       gamut's edge reaches out to every colour that clips into it, and distances are measured unclipped.
       Checked against verify/skinall.js (a lattice of each cell near the edge, and a search from its eight
       nearest points) on all 228 photo skins of the test grid and the demo: the two lists agree on every cell.
       At the radius of 1.42 a light skin's range reaches the hue opposite its own, where CIEDE2000 jumps (the hue
       difference passes 180°) and the distance drops by about 0.3; a cell straddling that half-plane is searched
       on each side of it (straddles), without which 9 cells of 2 test skins were missed.
     Until 1.41 Valet judged each colour at points of the range (skinRangeOf, contrastTurns, aimedPoints),
     which gave another worst or best tier for about 1 skin and colour in 56. A word's range, a few hundred to
     about a thousand colours, is judged whole on the page; a photo's, some 66,000 to 248,000 since 1.42 (28,000 to 102,000 before), in the background
     (js/skinworker.js), the points standing in until it is done. */
  // the separating-axis test: whether a triangle of sRGB values meets the cell around the integer point c
  function triMeetsCell(t, c) {
    const v = t.map(function (q) { return [q[0] - c[0], q[1] - c[1], q[2] - c[2]]; });
    for (let k = 0; k < 3; k++) if (Math.min(v[0][k], v[1][k], v[2][k]) > 0.5 || Math.max(v[0][k], v[1][k], v[2][k]) < -0.5) return false;
    const sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
    const cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
    const dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
    const sep = function (ax) {
      const r = 0.5 * (Math.abs(ax[0]) + Math.abs(ax[1]) + Math.abs(ax[2])), p = v.map(function (q) { return dot(ax, q); });
      return Math.min(p[0], p[1], p[2]) > r || Math.max(p[0], p[1], p[2]) < -r;
    };
    const e = [sub(v[1], v[0]), sub(v[2], v[1]), sub(v[0], v[2])];
    if (sep(cross(e[0], e[1]))) return false;
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const u = [0, 0, 0]; u[k] = 1; if (sep(cross(u, e[i]))) return false; }
    return true;
  }
  /** Every hex colour of a word's range: its rectangle of lightness and undertone (wordPoint) as triangles of
      sRGB values, each spanning at most an eighth of a step, and the cells each meets. */
  /* The next three are written as steps (yield) so that the page can read a word's range a little at a time in idle time
     (js/study.js, scoreSteps; 1.51); inOne runs them to the end, for everything that needs the answer at once. */
  function inOne(steps) { let r = steps.next(); while (!r.done) r = steps.next(); return r.value; }
  function* wordCellSteps(lab) {
    const d = skinDoubtL(lab[0]), t = PARAMS.skinToneDoubt;
    const at = function (x, y) { return VC.labToRgbF(wordPoint(lab, x, y).lab); };
    const span = function (a, b) { return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])); };
    let sL = 0, sH = 0;
    for (let i = 0; i < 8; i++) {
      sL = Math.max(sL, span(at(-d + 2 * d * i / 8, 0), at(-d + 2 * d * (i + 1) / 8, 0)) * 8);
      sH = Math.max(sH, span(at(0, -t + 2 * t * i / 8), at(0, -t + 2 * t * (i + 1) / 8)) * 8);
    }
    const NL = Math.max(8, Math.ceil(8 * sL)), NH = Math.max(8, Math.ceil(8 * sH)), g = [];
    for (let i = 0; i <= NL; i++) { g.push([]); for (let j = 0; j <= NH; j++) g[i].push(at(-d + 2 * d * i / NL, -t + 2 * t * j / NH)); }
    const out = new Set();
    const tri = function (T) {
      const lo = [0, 1, 2].map(function (k) { return Math.round(Math.max(0, Math.min(T[0][k], T[1][k], T[2][k]))); });
      const hi = [0, 1, 2].map(function (k) { return Math.round(Math.min(255, Math.max(T[0][k], T[1][k], T[2][k]))); });
      for (let r = lo[0]; r <= hi[0]; r++) for (let gg = lo[1]; gg <= hi[1]; gg++) for (let b = lo[2]; b <= hi[2]; b++) {
        const c = [r, gg, b], h = VC.rgbToHex(c);
        if (!out.has(h) && triMeetsCell(T, c)) out.add(h);
      }
    };
    for (let i = 0; i < NL; i++) { yield; for (let j = 0; j < NH; j++) { tri([g[i][j], g[i + 1][j], g[i + 1][j + 1]]); tri([g[i][j], g[i + 1][j + 1], g[i][j + 1]]); } }
    return Array.from(out);
  }
  /** Every hex colour of a photo's range: the cells that come within ΔE2000 photoSkinErr of the reading. A cell
      is in when its centre or a corner is; when none is but the corners are nearer the edge than they are
      apart, the nearest point of the cell is searched for, from its nearest corner and from the nearest point
      of a lattice in it. Grown cell by cell from the reading's own. */
  function photoCells(skin, rad) {
    rad = rad || PARAMS.photoSkinErr;
    // a colour beyond the screen's gamut is entered clipped (labToHex), so the distance is measured without
    // clipping, and a cell on the gamut's edge (a channel at 0 or 255) reaches out to everything that clips into it
    const de = function (x) { return VC.deltaE2000(skin, VC.rgbToLab(x)); };
    const corners = new Map(), cornerDe = function (x, y, z) {
      const k = x + ',' + y + ',' + z;
      if (!corners.has(k)) corners.set(k, de([x / 2, y / 2, z / 2]));
      return corners.get(k);
    };
    // which side of the skin's opposite hue a colour lies on: 1 or -1 in the half-plane of a and b opposite the
    // skin's, where CIEDE2000's hue difference passes 180° and the distance jumps; 0 elsewhere. The jump does not
    // depend on CIEDE2000's chroma correction, which scales a and b of both colours alike
    const sa = skin[1], sb = skin[2];
    const side = function (x) {
      const q = VC.rgbToLab(x);
      if (q[1] * sa + q[2] * sb >= 0) return 0;
      return sa * q[2] - sb * q[1] >= 0 ? 1 : -1;
    };
    const straddles = function (c) {
      let pos = false, neg = false;
      for (let i = 0; i < 9; i++) {
        const x = i === 8 ? c : [c[0] + (i & 1 ? 0.5 : -0.5), c[1] + (i & 2 ? 0.5 : -0.5), c[2] + (i & 4 ? 0.5 : -0.5)], sd = side(x);
        if (sd > 0) pos = true; else if (sd < 0) neg = true;
      }
      return pos && neg;
    };
    const inside = function (c) {
      if (de(c) < rad) return true;
      let mn = Infinity, mx = -Infinity, at = null;
      for (let i = 0; i < 8; i++) {
        const x = 2 * c[0] + (i & 1 ? 1 : -1), y = 2 * c[1] + (i & 2 ? 1 : -1), z = 2 * c[2] + (i & 4 ? 1 : -1), v = cornerDe(x, y, z);
        if (v < mn) { mn = v; at = [x / 2, y / 2, z / 2]; }
        if (v > mx) mx = v;
      }
      if (mn < rad) return true;
      const edge = c.some(function (v) { return v === 0 || v === 255; });
      // CIEDE2000 jumps where a colour's hue is opposite the skin's (its hue difference passes 180°): a cell that
      // straddles that half-plane is searched on each side of it, from a finer lattice, since the nearest point
      // may lie just across the jump, where no search from the other side can reach (since 1.42)
      if (straddles(c)) {
        const tk = c.map(function (v) {
          if (v === 0) return [0.5, 0, -0.5, -2, -8, -32, -128];
          if (v === 255) return [254.5, 255, 255.5, 257, 263, 287, 383];
          return [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return v - 0.5 + i / 7; });
        });
        const lo = c.map(function (v) { return v === 0 ? -255 : v - 0.5; }), hi = c.map(function (v) { return v === 255 ? 510 : v + 0.5; });
        const step = c.map(function (v) { return v === 0 || v === 255 ? 8 : 1 / 16; });
        for (let s = -1; s <= 1; s += 2) {
          const f = function (x) { const sd = side(x); return sd === -s ? Infinity : de(x); };
          let b = null, bv = Infinity;
          tk[0].forEach(function (x0) { tk[1].forEach(function (x1) { tk[2].forEach(function (x2) { const x = [x0, x1, x2], v = f(x); if (v < bv) { bv = v; b = x; } }); }); });
          if (b && (bv < rad || f(patternSearch(f, b, lo, hi, step)) < rad)) return true;
        }
      } else if (!edge && mn - rad > mx - mn) return false;
      // near grey, CIEDE2000's hue term bends the distance within a cell, so the search starts from the nearest
      // corner and from the nearest point of a lattice of the cell (4 points a side; on the gamut's edge, 8
      // reaching outwards to 128 steps beyond it)
      const ticks = c.map(function (v) {
        if (v === 0) return [0.5, 0, -0.5, -2, -8, -32, -128];
        if (v === 255) return [254.5, 255, 255.5, 257, 263, 287, 383];
        return [v - 0.5, v - 1 / 6, v + 1 / 6, v + 0.5];
      });
      let lat = null, lv = Infinity;
      ticks[0].forEach(function (x0) { ticks[1].forEach(function (x1) { ticks[2].forEach(function (x2) { const x = [x0, x1, x2], v = de(x); if (v < lv) { lv = v; lat = x; } }); }); });
      if (lv < rad) return true;
      const lo = c.map(function (v) { return v === 0 ? -255 : v - 0.5; }), hi = c.map(function (v) { return v === 255 ? 510 : v + 0.5; });
      const step = c.map(function (v) { return v === 0 || v === 255 ? 8 : 0.25; });
      return de(patternSearch(de, at, lo, hi, step)) < rad || de(patternSearch(de, lat, lo, hi, step)) < rad;
    };
    const start = VC.hexToRgb(VC.labToHex(skin)), seen = new Set([start.join()]), out = [], queue = [start];
    while (queue.length) {
      const c = queue.pop();
      if (!inside(c)) continue;
      out.push(VC.rgbToHex(c));
      for (let k = 0; k < 3; k++) for (let s = -1; s <= 1; s += 2) {
        const n = c.slice(); n[k] += s;
        if (n[k] < 0 || n[k] > 255 || seen.has(n.join())) continue;
        seen.add(n.join()); queue.push(n);
      }
    }
    return out;
  }
  /** The range as points to read the face at, one per hex colour: a photo's (the features moved with the skin,
      by the same step) and a differing word's beside it, or a word's. */
  function rangeVariants(regions) { return inOne(variantSteps(regions)); }
  function* variantSteps(regions) {
    const seen = new Set(), out = [];
    for (const r of regions) {
      const hexes = r.kind === 'photo' ? photoCells(r.lab) : yield* wordCellSteps(r.lab);
      hexes.forEach(function (h) {
        if (seen.has(h)) return;
        seen.add(h);
        const lab = VC.hexToLab(h);
        out.push(r.kind === 'photo' ? { lab: lab, shift: [lab[0] - r.lab[0], lab[1] - r.lab[1], lab[2] - r.lab[2]] } : { lab: lab });
      });
    }
    return out;
  }
  /* The profile's fields the face is read from (analyseProfile): what the range's results are kept by. */
  const SKIN_KEY = ['samples', 'manual', 'named', 'season', 'clarity', 'eyeName', 'grey', 'hairStyle', 'paleTest', 'redness', 'skinWhite', 'tanFrom', 'underEye', 'undertone', 'useWhite'];
  function skinKey(profile) {
    const o = {};
    // skinWhite null is kept: it means the skin needs no correction, where leaving it out means the first
    // photo's paper (whiteFor), and the background reads the face from the key (1.44)
    SKIN_KEY.forEach(function (k) { if (profile[k] !== undefined && (profile[k] !== null || k === 'skinWhite')) o[k] = profile[k]; });
    return JSON.stringify(o);
  }
  // which side of the skin as read a face is: lighter (1), darker (2), or within a step of its lightness (4)
  function sideOf(face, skin) { const d = face.lab.skin[0] - skin[0]; return d > 1 ? 1 : d < -1 ? 2 : 4; }
  const WORD_FACES = new Map();   // a word profile's key → the faces read at every hex colour of its range (the last 8)
  function wordFaces(p) { return WORD_FACES.get(p.skinKey) || inOne(wordFaceSteps(p)); }
  function* wordFaceSteps(p) {
    let f = WORD_FACES.get(p.skinKey);
    if (!f) {
      f = [];
      for (const v of yield* variantSteps(p.skinAim.regions)) { yield; f.push(skinAt(p.skinAim.profile, v)); }
      WORD_FACES.set(p.skinKey, f);
      if (WORD_FACES.size > 8) WORD_FACES.delete(WORD_FACES.keys().next().value);
    }
    return f;
  }
  /* A photo's range, judged whole (js/skinworker.js, or settleSkin): for each library colour the worst and
     best tier over every hex colour of it, the best in a small piece at the neck, and the sides of the skin
     where the worst falls. Kept by the profile's key until the page is closed; the page keeps the last few. */
  const EXACT = new Map();
  function exactTiers(profile) {
    const a = analyseProfile(profile), out = {};
    if (!a || !a.skinAim) return out;
    const cols = window.VDATA.colours.map(function (c) { return String(c.hex).toLowerCase(); });
    cols.forEach(function (h) { const s = scoreColour(h, Object.assign({}, a, { skinRange: null })); out[h] = [s.tier, s.tier, s.tierAccent, 0, {}]; });
    rangeVariants(a.skinAim.regions).forEach(function (v) {
      const f = skinAt(a.skinAim.profile, v), side = sideOf(f, a.lab.skin);
      cols.forEach(function (h) {
        const s = scoreColour(h, f), x = out[h];
        if (s.tier > x[0]) x[0] = s.tier;
        if (s.tier < x[1]) x[1] = s.tier;
        if (s.tierAccent < x[2]) x[2] = s.tierAccent;
        x[4][s.tier] = (x[4][s.tier] || 0) | side;
      });
    });
    cols.forEach(function (h) { const x = out[h]; out[h] = [x[0], x[1], x[2], x[4][x[0]] || 0]; });
    return out;
  }
  const exactSkin = {
    key: skinKey,
    has: function (key) { return EXACT.has(key); },
    get: function (key) { return EXACT.get(key) || null; },
    set: function (key, tiers) { EXACT.set(key, tiers); },
    /** Forget every profile's result: the profile was erased or replaced (js/ui/main.js, 1.49). */
    clear: function () { EXACT.clear(); WORD_FACES.clear(); },
    tiers: exactTiers,
    /** Node and the tests: judge a photo's range whole at once, as the page does in the background. */
    settle: function (profile) {
      const a = analyseProfile(profile);
      if (!a || a.skinFrom !== 'photo' || !a.skinKey) return null;
      if (!EXACT.has(a.skinKey)) EXACT.set(a.skinKey, exactTiers(profile));
      return EXACT.get(a.skinKey);
    },
    /** Whether a face read from a photo still waits for its range to be judged whole. */
    pending: function (p) { return !!(p && p.skinFrom === 'photo' && p.skinRange && p.skinKey && !EXACT.has(p.skinKey)); },
    cells: function (profile) { const a = analyseProfile(profile); return a && a.skinAim ? rangeVariants(a.skinAim.regions).map(function (v) { return VC.labToHex(v.lab); }) : []; }
  };

  /* Body ratios for the profile card, placed among the survey's men (ANSUR II, body.js) in neutral
     words. The shoulder is not compared: Valet measures it along the back, the survey straight across. */
  function bodyRatios(m, from) {
    if (!m) return [];
    // a chest worked out from a jacket is an estimate (body.js, fromGarment): no percentile for its drop
    const chestEst = !!(from && from.chest > 0);
    const B = window.VBODY, out = [];
    if (m.inseam && m.height) {
      const r = m.inseam / m.height, pc = B ? B.percentile('legRatio', r) : null;
      out.push({ label: 'Leg to height', value: round(r, 3), note: pc != null ? 'inside leg ' + B.words(pc) + ' for the height (percentile ' + pc + ')' : '' });
    }
    if (m.chest && m.waist) {
      const d = m.chest - m.waist, pc = B && !chestEst ? B.percentile('drop', d) : null;
      out.push({ label: 'Chest–waist drop', value: d + ' cm', note: chestEst ? 'the chest is estimated from a jacket, so no percentile' : pc != null ? B.words(pc) + ' (percentile ' + pc + ')' : '' });
    }
    if (m.backNeckFloor && m.height) out.push({ label: 'Jacket length guide', value: round(m.backNeckFloor / 2, 1) + ' cm', note: 'half of back-neck to floor' });
    return out;
  }

  /* The named thresholds and the table of rules are in js/rules.js (window.VRULES). */
  const R = window.VRULES, PARAMS = R.PARAMS, RULES = R.RULES, SECTIONS = R.SECTIONS, sectionOf = R.sectionOf, ruleOf = R.ruleOf, checkRules = R.checkRules;

  /* ---------- Colour scoring near the face ---------- */

  function falloff(x, lo, hi, soft) {
    if (x >= lo && x <= hi) return 1;
    const d = x < lo ? lo - x : x - hi;
    return clamp(1 - d / soft, 0, 1);
  }

  function scoreColour(hex, p) {
    const lab = VC.hexToLab(hex);
    const lch = VC.labToLch(lab);
    const ok = VC.rgbToOklch(VC.hexToRgb(hex));
    const C = lch[1];
    const neutral = ok[1] < 0.04;
    const rules = [];

    // 1. Separation from the skin (A/B)
    //    Definition (lower bound) can come from lightness or hue, so it uses the overall
    //    colour difference; heaviness (upper bound) is a matter of lightness alone.
    //    Since 1.26 the lower bound is the same for every face: columnL, the 15 L* within which two surfaces
    //    read as one tone (section 13). Until then it was half the face's contrast, which asked a single piece
    //    to match the face, the outfit's job (Flusser p. 20, the outfit rule of section 9), and so marked white
    //    down on the faces that carry it best. The upper bound is the outfit's own ceiling (outfitRange): only a
    //    muted face has one, so the colour rule and the outfit rule can no longer disagree about a dark piece.
    const dL = Math.abs(lab[0] - p.lab.skin[0]);
    const dE = VC.deltaE2000(lab, p.lab.skin);
    const sep = Math.max(dL, dE * 1.2);
    const lo = PARAMS.columnL;
    const hi = p.frame ? p.frame[1] : ceilingFor(p.contrast);
    // A white or near-white lighter than the skin is the exception (B), here and in merging below: a white
    // collar is the classic frame of the face [Flusser p. 123], so too little separation from fair skin is
    // a note for it, never a failing. Both rules measure the same closeness, so the exception holds for
    // both (until 1.23 it lifted merging only, and the contrast rule failed white on fair skin anyway).
    const whiteish = ok[1] < PARAMS.whiteC && lab[0] >= p.lab.skin[0] + PARAMS.whiteAboveL;
    // A colour close to the skin both in colour (within the merging zone, below) and in lightness is told
    // from the face by hue alone, and an edge of hue alone is softer than one of light against dark
    // (Anstis, Vergeer and Van Lier 2012; Gregory 1977). How much that matters differs from face to face, so
    // the daylight test decides: a colour at your skin's lightness held at the jaw against white. If it
    // blends into the face, only lightness counts as definition for such colours (sepPale); if it holds, or
    // until the test is done, hue counts as before, and the colours it would move are marked.
    const hueOnly = !whiteish && dE < PARAMS.mergeTo && dL < lo;
    const sepPale = hueOnly ? dL : sep;
    const contrastOf = function (sp, h) {
      let v = sp < lo ? falloff(sp, lo, 999, 20) : falloff(dL, 0, h == null ? hi : h, 20);
      if (whiteish && sp < lo) v = Math.max(v, PARAMS.whiteMergeFloor);
      return v;
    };
    const paleBlends = p.paleTest === 'blends' && hueOnly;
    const sContrast = contrastOf(paleBlends ? sepPale : sep), sContrastPale = contrastOf(sepPale);
    // which side of the band it misses, for the reasons and the season moves (skinReasons, study.js):
    // read from here, never from the sentence, so rewording a sentence cannot change a reason
    rules.push({
      id: 'contrast', level: 'A/B', score: sContrast, side: (paleBlends ? sepPale : sep) < lo ? 'under' : dL > hi ? 'over' : null,
      text: sContrast >= 0.99
        ? 'Stands clear of your skin, and no heavier than your face carries: it frames the face.'
        : paleBlends && sepPale < lo
          ? 'At your skin\'s lightness and told from it by hue alone, and your daylight test showed such a colour blending into your face: little definition at the face.'
        : sep < lo && whiteish
          ? 'Close to your skin, but a white lighter than the skin still frames the face: best as the light half of a step under a darker layer.'
          : sep < lo
          ? 'Too close to your skin: the face has little definition against it.'
          : 'Heavier contrast against your skin than your own features have: the clothes can dominate the face.'
    });

    // 2. Merging (A)
    let sMerge = dE < PARAMS.mergeFrom ? 0 : dE < PARAMS.mergeTo ? (dE - PARAMS.mergeFrom) / (PARAMS.mergeTo - PARAMS.mergeFrom) : 1;
    // The white exception (above): CIEDE2000 weighs lightness differences less near white, so white
    // comes out "close" to fair skin, yet a white collar is the classic frame of the face. A white at least
    // columnL lighter than the skin does not read as one tone with it (section 13), so it is not close at
    // all; within that, it is at worst tier 2, the light half of a step under a darker layer (1.26).
    if (whiteish) sMerge = Math.max(sMerge, lab[0] - p.lab.skin[0] >= PARAMS.columnL ? 1 : PARAMS.whiteMergeFloor);
    if (sMerge < 1) {
      rules.push({
        id: 'merge', level: 'A/B', score: sMerge,   // the distance is measured (A); 10 and 20 are where Valet draws the line (B)
        text: whiteish
          ? 'Close to your skin colour by the formula, but a white lighter than the skin still frames the face; best as the light half of a step under a darker layer.'
          : 'Close to your skin colour: the face tends to blend into the garment.'
      });
    }

    // 3. Temperature (B)
    const tColour = neutral ? VC.hueTemperature(lch[2]) * Math.min(1, C / 25) * 0.6
      : VC.hueTemperature(lch[2]) * Math.min(1, C / 25);
    // How far the colour pulls against the lean (sTempFull, as if the reading were confirmed), and how
    // much of that counts: the reading's confidence sets the weight (PARAMS.tempWeight). Eyes between
    // light and dark, or none, give no lean, and it counts for nothing; light or dark eyes, half. Either
    // way temperature caps a tier (the weakest rule, below) only once a daylight comparison has
    // confirmed the lean: until then it is one rule of four in the score, as How it works (section 8) says.
    // Two things lower the score: the pull of a colour against the lean, and, for a neutral undertone, any
    // strong temperature at all (0.25 of it at a lean of 0). The second fades out as the lean grows to the
    // edge of the neutral band (0.35), where the pull takes over, so the score has no step there. Until
    // 1.23 the rule switched formulas at ±0.35: a lean of -0.33 penalised cool colours that one of -0.38
    // did not, and nine colours changed tier on a hair's difference in the reading.
    const tempScore = function (lean) {
      const neutralPull = Math.abs(tColour) * 0.25 * Math.max(0, 1 - Math.abs(lean) / 0.35);
      return clamp(1 - Math.max(Math.max(0, -tColour * lean), neutralPull), 0, 1);
    };
    const sTempFull = tempScore(p.lean);
    // confirming a cool or warm reading makes it a clear one (analyseProfile): the lean that would give
    const sTempConf = p.tempLevel === 'neutral' ? sTempFull : tempScore((p.lean < 0 ? -1 : 1) * Math.max(Math.abs(p.lean), PARAMS.clearLean));
    const tw = p.tempWeight != null ? p.tempWeight : 1;
    const sTemp = 1 - tw * (1 - sTempFull);
    const tGate = p.confidence === 'confirmed';
    // the words follow the score: a colour that lowers it is never called neutral
    const tWord = tColour > 0.3 ? 'warm' : tColour < -0.3 ? 'cool' : tColour > 0.1 ? 'slightly warm' : tColour < -0.1 ? 'slightly cool' : 'temperature-neutral';
    const TEMP_SO = {
      low: ' Valet has no clear warm or cool lean for you (it comes from the eyes), so this does not count; a daylight comparison on the You tab can settle it.',
      medium: ' Your lean comes from your eyes, so this counts half until a daylight comparison on the You tab confirms it.'
    };
    rules.push({
      id: 'temp', level: 'B', score: sTemp, full: sTempFull,
      text: sTempFull >= 0.85
        ? 'A ' + tWord + ' colour that sits easily with your ' + p.tempLevel + ' colouring.'
        : 'A ' + tWord + ' colour against your ' + p.tempLevel + ' colouring: the temperatures pull against each other at the face.' + (TEMP_SO[p.confidence] || '')
    });

    // 4. Chroma (B)
    const chromaScore = function (ch) { const ex = C - (ch + PARAMS.chromaExcess); return ex > 0 ? clamp(1 - ex / 40, 0, 1) : 1; };
    const sChroma = chromaScore(p.chroma);
    // until the vivid-against-greyed comparison is recorded: the score if it showed a soft colouring
    const sChromaSoft = p.clarity || p.chromaRead == null ? sChroma : chromaScore(Math.min(p.chromaRead, PARAMS.chromaMuted));
    // and the score if it showed a clear colouring (1.30): a colour too vivid as read could come back to the face
    const sChromaClear = p.clarity || p.chromaRead == null ? sChroma : chromaScore(Math.max(p.chromaRead, PARAMS.chromaClear));
    rules.push({
      id: 'chroma', level: 'B', score: sChroma,
      text: sChroma >= 0.99
        ? 'No more vivid than your colouring carries.'
        : (C >= 2 * Math.max(p.chroma, 1) ? 'Far more vivid' : 'More vivid') + ' than your own colouring: the colour arrives before you do.'
    });

    // 5. Simultaneous contrast (A) — induced shift of the skin's appearance
    let simPenalty = 0;
    if (!neutral || C > 8) {
      const k = 0.1;
      const da = -k * lab[1], db = -k * lab[2];
      const skin = p.lab.skin;
      if (da > 2 && skin[1] > 14 && !(p.redness && p.redness !== 'none')) {   // with redness set, the redness rule below judges this push
        simPenalty += 0.1;
        rules.push({ id: 'sim', level: 'A/B', score: 0.6,
          text: 'Simultaneous contrast: this green/cyan side pushes your skin toward red, so ruddiness reads stronger.' });
      } else if (db < -2.5 && skin[0] > 62) {
        simPenalty += 0.08;
        rules.push({ id: 'sim', level: 'A/B', score: 0.6,
          text: 'Simultaneous contrast: a yellow/orange neighbour pushes fair skin toward blue-grey, which can look washed out.' });
      } else if (da < -2 && skin[1] < 10) {
        simPenalty += 0.08;
        rules.push({ id: 'sim', level: 'A/B', score: 0.6,
          text: 'Simultaneous contrast: a red neighbour pulls colour out of low-pink skin, which can read sallow.' });
      } else if (db > 2.5 && skin[2] > 20) {
        simPenalty += 0.06;
        rules.push({ id: 'sim', level: 'A/B', score: 0.7,
          text: 'Simultaneous contrast: a blue/violet neighbour pushes already-yellow skin further toward yellow.' });
      } else if (db > 2.5) {
        rules.push({ id: 'sim', level: 'A/B', score: 1,
          text: 'Simultaneous contrast: a blue/violet neighbour adds a little warmth to your skin, a flattering push.' });
      }
    }

    // Redness (rosacea, a ruddy or flushing skin), B with an A mechanism. Two effects at the face:
    // a red or pink beside the skin is echoed by the red in it and picks it out, and green, the
    // complement of red, pushes the skin toward red by simultaneous contrast (Chevreul; the same
    // rule colour analysts give as "avoid the complement of what you want to play down"). Both
    // grow with the garment's saturation; a dark colour reflects less light onto the face.
    // Both also grow with area. In a small piece at the neck (a tie, a scarf, a square) Flusser uses the
    // echo on purpose: a burgundy or pink tie picks up a slightly ruddy skin [p. 31], and where he and a
    // rule of Valet's disagree he decides. So a red there is not held against the redness (tierAccent,
    // below); a shirt, knit or jacket in red is (1.26). Green keeps its push in any size.
    let redPen = 0;
    if (p.redness && p.redness !== 'none') {
      const ok = VC.rgbToOklch(VC.hexToRgb(hex)), oh = ok[2], oC = ok[1], oL = ok[0];
      const amt = p.redness === 'marked' ? 1 : 0.5;
      const redHue = hueDist(oh, 15) <= 35, greenHue = hueDist(oh, 160) <= 40;
      if (redHue && oC > 0.03) {
        const pen = amt * Math.min(1, (oC - 0.03) / 0.08) * (oL > 0.45 ? 0.2 : 0.1);
        simPenalty += pen; redPen = pen;
        rules.push({ id: 'red', level: 'A/B', echo: true, score: clamp(1 - pen * 4, 0.4, 1),
          text: 'Redness: a red or pink beside the face is echoed by the red in your skin and picks it out' + (oL > 0.45 ? '.' : '; dark as this is, the effect is mild.') });
      } else if (greenHue && oC > 0.03) {
        const pen = amt * Math.min(1, (oC - 0.03) / 0.08) * (oL > 0.45 ? 0.12 : 0.07);
        simPenalty += pen;
        rules.push({ id: 'red', level: 'A/B', score: clamp(1 - pen * 4, 0.5, 1),
          text: 'Redness: green is the complement of red, so beside the face it makes the skin look redder (simultaneous contrast).' + (oC < 0.07 || oL < 0.42 ? ' Muted and dark as this is, the push is small.' : '') });
      } else if (oC > 0.04 && hueDist(oh, 250) <= 50) {
        rules.push({ id: 'red', level: 'A/B', score: 1, text: 'Redness: a blue neither echoes the red in your skin nor pushes it; the calm choice for a ruddy skin.' });
      }
    }

    const CW = PARAMS.colourWeights;
    const raw = CW.contrast * sContrast + CW.merge * sMerge + CW.temp * sTemp + CW.chroma * sChroma - simPenalty;
    const score = clamp(raw, 0, 1);
    // Weakest rule: a colour is only as good at the face as its worst failing. Redness counts here
    // too, as it is a fact of the skin the person has told us: a strong red or green beside a
    // marked redness cannot be a face colour however well it does otherwise. (The general
    // simultaneous-contrast notes stay in the score only: they are small pushes, not failings.)
    const sRed = rules.filter(function (r) { return r.id === 'red'; }).reduce(function (m, r) { return Math.min(m, r.score); }, 1);
    const sRedSmall = rules.filter(function (r) { return r.id === 'red' && !r.echo; }).reduce(function (m, r) { return Math.min(m, r.score); }, 1);
    // Temperature joins the weakest rule only once the undertone is confirmed (above).
    const othersMin = Math.min(sContrast, sMerge, sChroma, sRed);
    const weakest = tGate ? Math.min(othersMin, sTemp) : othersMin;

    const free = freeColour(hex);
    const tierOf = function (sc, wk, o) {
      const ch = o && o.sChroma != null ? o.sChroma : sChroma;
      // Tier 1 is the base of the wardrobe: only a colour the colour rule counts as free (freeColour: a
      // menswear neutral or a greyed colour), so "two neutrals and one colour" reads straight off the tiers.
      // Any other colour that passes is tier 2, the one deliberate colour (1.26; until then a vivid colour
      // that passed was tier 1 too, so emerald and purple stood among the base).
      if (sc >= PARAMS.tier1Score && wk >= PARAMS.tier1Floor && free) return 1;
      if (sc >= PARAMS.tier2Score && wk >= PARAMS.tier2Floor) return 2;
      // Tier 4 is "too vivid for your colouring": the chroma rule says so, and such a colour is loud below
      // the belt too. Any other colour that fails at the face is fine below the belt, a colour too heavy for
      // a muted face included: navy trousers are right whatever the face (until 1.26 those were tier 4).
      // The chroma rule says so when it fails: its own score is under tier 2's floor. Until 1.39 any failing
      // colour with a chroma score under 0.99 was tier 4, so a rust or terracotta too close to a warm skin (the
      // merge rule) was called too vivid: 406 of 1,270 tier-4 colours over verify/'s 288 skins (verify/tier4.js).
      // Only the chroma's own score decides, so a reading that makes another rule fail (more redness, a
      // confirmed lean) never moves a colour from tier 4 to 3 (tests/consistency.js, P5 and P7).
      // Since 1.43 it is coded as "vividness alone fails the colour": tier 4 when the colour would miss tier 2
      // even with every other rule passing (contrast, merge and temperature at 1, no penalty), or when the
      // chroma rule's own score is under tier 2's floor. With the weights adding up to 1 and tier2Score at most
      // 1 - colourWeights.chroma, the first clause never fires and the tier is 1.42's for every input
      // (verify/tier4proof.py proves it with Z3; tests/tier4weights.js keeps the weights to it).
      return clamp(CW.contrast + CW.merge + CW.temp + CW.chroma * ch, 0, 1) < PARAMS.tier2Score || ch < PARAMS.tier2Floor ? 4 : 3;
    };
    // The tier with one rule's score replaced, for the marks of the daylight tests not yet done.
    const tierWith = function (rule, v, extra) {
      const r2 = raw + (rule === 'contrast' ? CW.contrast * (v - sContrast) : CW.chroma * (v - sChroma));
      const others = Math.min(rule === 'contrast' ? v : sContrast, sMerge, rule === 'chroma' ? v : sChroma, sRed);
      const o = rule === 'contrast' ? { sContrast: v } : { sChroma: v };
      return tierOf(clamp(r2, 0, 1), tGate ? Math.min(others, sTemp) : others, o);
    };
    const tier = tierOf(score, weakest);
    // Temperature alone keeps the colour from the face when, with temperature counted as met, it would be
    // tier 1 or 2, and temperature is also its weakest rule (a colour that is weaker on another rule is not
    // a clash of temperature alone, even if temperature tips it). A low-confidence temperature reading
    // makes such a clash a note (checkOutfit).
    const tierNoTemp = sTemp >= 1 ? tier : tierOf(clamp(raw + CW.temp * (1 - sTemp), 0, 1), othersMin);
    // Closeness alone (1.28): kept from the face only by standing too close to the skin, the merge rule and the
    // lower side of separation. Their numbers are Valet's own (B, section 5), and in the Gentleman's Gazette set
    // they failed as many looks GG approves (tone on tone: an ecru shirt, a camel jacket) as looks it crosses out,
    // at the same closeness, so such a clash is a note in the Dresser, as temperature alone is. The Palette
    // still keeps the colour from the face (tier 3), so the advice before buying stands.
    // Heavier than the face alone (1.29): kept from the face only by the upper side of separation, the outfit's
    // ceiling that only a muted face has. It is a matter of degree (Flusser pp. 20-22: "the same degree of
    // contrast"), and the outfit's contrast and the light-dark step already note it for the whole outfit, so
    // as a failure it counted one thing twice and failed the navy suit on 13% of colourings. A note in the
    // Dresser, as closeness is; the Palette still keeps the colour from the face.
    const sepNow = paleBlends ? sepPale : sep, under = sepNow < lo;
    const sClose = Math.min(sMerge, sContrast);
    const othersNoClose = Math.min(sChroma, sRed);
    const tierNoClose = sClose >= 1 ? tier : tierOf(clamp(raw + CW.merge * (1 - sMerge) + CW.contrast * (1 - sContrast), 0, 1), tGate ? Math.min(othersNoClose, sTemp) : othersNoClose);
    const sepOnly = tier > 2 && tierNoClose <= 2 && sClose <= (tGate ? Math.min(othersNoClose, sTemp) : othersNoClose);
    const closeOnly = sepOnly && (under || sMerge < 1), heavyOnly = sepOnly && !closeOnly;
    // Until the daylight test is recorded: the tier this colour would have if it confirmed the reading
    // (temperature in full, and able to cap the tier). A colour at the face that would drop is marked
    // on the palette, "against your lean: check it in daylight".
    const tierPale = p.paleTest || !hueOnly ? tier : tierWith('contrast', sContrastPale, sepPale);
    const tierSoft = sChromaSoft === sChroma ? tier : tierWith('chroma', sChromaSoft);
    // No lean yet (1.27): eyes between light and dark, or skin darker than the faces tested, give no lean, and
    // until 1.27 that read as settled. The warm-or-cool comparison could still come out either way, so the
    // tier is worked out both ways, and a colour that either result would move is marked for that test.
    const noLean = !tGate && p.tempLevel === 'neutral';
    const tierAs = function (sg) { const sc = tempScore(sg * PARAMS.clearLean); return tierOf(clamp(raw + CW.temp * (sc - sTemp), 0, 1), Math.min(othersMin, sc)); };
    const tierCool = noLean ? tierAs(-1) : tier, tierWarm = noLean ? tierAs(1) : tier;
    const tierConfirmed = tGate ? tier : noLean ? Math.max(tierCool, tierWarm) : tierOf(clamp(raw + CW.temp * (sTempConf - sTemp), 0, 1), Math.min(othersMin, sTempConf));
    // The other way round (1.30): a colour kept from the face that a test not yet done could bring back. Until
    // 1.30 the marks named only colours a test could take away, so a fair man with cobalt in tier 4 was not told
    // that the vivid-against-greyed comparison, coming out clear, would put it at his face. Two tests can: that
    // one (tierClear), and the warm-or-cool comparison coming out against the lean read from the eyes, or
    // either way with no lean (tierOpp). The other tests can only take a colour away.
    const tierClear = sChromaClear === sChroma ? tier : tierWith('chroma', sChromaClear);
    const sTempOpp = tGate || noLean || p.tempLevel === 'neutral' ? sTemp : tempScore((p.lean < 0 ? 1 : -1) * Math.max(Math.abs(p.lean), PARAMS.clearLean));
    const tierOpp = tGate ? tier : noLean ? Math.min(tierCool, tierWarm) : sTempOpp === sTemp ? tier : tierOf(clamp(raw + CW.temp * (sTempOpp - sTemp), 0, 1), Math.min(othersMin, sTempOpp));
    // In a tie, scarf or square, a red is not held against the redness (above): the tier there.
    const tierAccent = redPen ? tierOf(clamp(raw + redPen, 0, 1), (function (m) { return tGate ? Math.min(m, sTemp) : m; })(Math.min(sContrast, sMerge, sChroma, sRedSmall))) : tier;
    // Safe or depends (1.26): your contrast is read from a photo or a word, and neither is exact. The tier
    // if it were one named step lower (PARAMS.contrastDoubt): only the ceiling moves with contrast, and only
    // downwards can it make a colour worse, so this is the colour's worst case.
    // The hair or brows are read with the same doubt, and lighter hair also starts the colouring's chroma one
    // step lower (analyseProfile), so unless the vivid-against-greyed test has fixed it (soft or clear) that step counts too.
    const hiDoubt = ceilingFor(Math.max(0, p.contrast - PARAMS.contrastDoubt));
    const sChromaDoubt = p.clarity === 'soft' || p.clarity === 'clear' || p.chromaRead == null ? sChroma : chromaScore(p.chroma - PARAMS.chromaHair);
    const tierDoubt = Math.max(hiDoubt >= hi ? tier : tierWith('contrast', contrastOf(paleBlends ? sepPale : sep, hiDoubt)),
      sChromaDoubt === sChroma ? tier : tierWith('chroma', sChromaDoubt));

    // Your exact skin (1.27): the tier against the points of the skin's range (analyseProfile, skinRangeOf,
    // and since 1.38 the contrast's turns and the points aimed at this colour: skinPointsFor).
    // tierSkin is the worst, tierSkinBest the best: a clash that holds across the whole range is certain,
    // one that holds only somewhere in it depends on your exact skin, which no test at home settles.
    // Since 1.41 every hex colour of the range (exactSkin): a word's here, a photo's from the background once
    // judged; skinWhere is the sides of the skin where the worst tier falls (sideOf), for the Palette's words.
    let tierSkin = tier, tierSkinBest = tier, tierAccentBest = tierAccent, skinWhere = 0;
    const whole = p.skinRange && p.skinKey && !p.skinExact ? EXACT.get(p.skinKey) : null, wx = whole && whole[String(hex).toLowerCase()];
    if (wx) { tierSkin = Math.max(tier, wx[0]); tierSkinBest = Math.min(tier, wx[1]); tierAccentBest = Math.min(tierAccent, wx[2]); skinWhere = tierSkin === wx[0] ? wx[3] : 4; }
    else if (p.skinRange) {
      const where = {};
      where[tier] = 4;
      skinPointsFor(hex, p).forEach(function (v) {
        const sv = scoreColour(hex, v);
        tierSkin = Math.max(tierSkin, sv.tier); tierSkinBest = Math.min(tierSkinBest, sv.tier); tierAccentBest = Math.min(tierAccentBest, sv.tierAccent);
        where[sv.tier] = (where[sv.tier] || 0) | sideOf(v, p.lab.skin);
      });
      skinWhere = where[tierSkin];
    }

    return {
      hex: hex, lab: lab, lch: lch, oklch: ok, neutral: neutral,
      temperature: tColour, score: score, tier: tier, tempOnly: tier > 2 && tierNoTemp <= 2 && sTemp <= othersMin, closeOnly: closeOnly, heavyOnly: heavyOnly,
      tierConfirmed: tierConfirmed, checkDaylight: tier <= 2 && tierConfirmed > tier,
      // with no lean yet: the tier if the warm-or-cool comparison comes out cool, or warm
      noLean: noLean, tierCool: tierCool, tierWarm: tierWarm,
      tierClear: tierClear, gainClarity: tier > 2 && tierClear <= 2, tierOpp: tierOpp, gainDaylight: tier > 2 && tierOpp <= 2,
      tierSkin: tierSkin, tierSkinBest: tierSkinBest, tierAccentBest: tierAccentBest, skinWhere: skinWhere, checkSkin: tier <= 2 && tierSkin > tier,
      // the other two daylight tests, not yet done: the tier the colour would drop to at the face
      tierPale: tierPale, checkPale: tier <= 2 && tierPale > tier,
      tierSoft: tierSoft, checkClarity: tier <= 2 && tierSoft > tier,
      // your contrast read a step lower, and the tier in a small piece at the neck
      tierDoubt: tierDoubt, checkContrast: tier <= 2 && tierDoubt > tier, tierAccent: tierAccent, free: free, rules: rules
    };
  }

  const TIER_TEXT = {
    1: { title: 'Tier 1 — the base', note: 'Neutrals and greyed colours that suit you at the face: wear them freely, two or three at a time.' },
    2: { title: 'Tier 2 — deliberate colour', note: 'Colours that suit you at the face as the one chosen colour of an outfit; a tie or square may add a second.' },
    3: { title: 'Tier 3 — below the belt', note: 'Not at the face (too close to your skin, against your warm or cool lean, too heavy for a muted face, or brings out redness in your skin), but right for trousers, shoes and belts.' },
    4: { title: 'Tier 4 — away from the face', note: 'Too vivid for your colouring near the face, and loud below the belt too; small accents at most.' }
  };

  /* ---------- The outfit as a whole: verification, suggestions, completion ----------
     An outfit has one entry per position in garments.js (hat, shirt, tie, mid, jacket, square,
     trousers, socks, shoes); each piece is { hex, name, pat, kind }, and an optional position
     that is not worn is null. All rules here are convention (B) unless badged otherwise; each
     check names the slots it is about. */

  /* Positions and garment types come from garments.js: a position is where a piece sits (next
     to the neck, neckwear, mid layer, outer layer, trousers, shoes); the type says what it is
     (a shirt or a roll neck, a jacket or a coat) and carries what the rules need. Only the two
     mandatory positions must be filled, so a summer outfit can be a shirt and trousers. */
  const G = window.VGARM;
  const SLOTS = G.SLOTS;
  const FACE = G.FACE;
  // the small pieces at the neck, where a red echoes a ruddy skin (scoreColour, tierAccent) and a second colour is an accent
  const SMALL_AT_NECK = ['tie', 'scarf', 'square', 'boutonniere'];
  const SCALE_TEXT = { small: 'small scale (a repeat under 3 cm)', medium: 'up to medium scale (9 cm)', large: 'up to coat scale (15 cm)' };
  const P = function () { return window.VPAT; };

  function scoreCached(hex, p) {
    if (!p._sc) Object.defineProperty(p, '_sc', { value: {}, enumerable: false });
    return p._sc[hex] || (p._sc[hex] = scoreColour(hex, p));
  }
  function okc(hex) { return VC.rgbToOklch(VC.hexToRgb(hex)); }
  function isNeutral(hex) { return okc(hex)[1] < 0.06; }
  /* A wardrobe neutral in the menswear sense: the library's Neutral family (navy, greys, black,
     white, the creams and browns) or anything nearly grey. Forest or bottle green can be as muted
     as navy and still count as a colour: the Style Guide lists them as Tier 2 colour. */
  /* A free colour (1.26): one the colour rule does not count as a colour (section 9): a menswear neutral, or a
     colour greyed below OKLCH chroma 0.06, which reads as a neutral (slate, forest, light blue). The one
     definition, used by the tiers (tier 1 is free), the colour rule and the statements rule; until 1.26 the
     tiers, the colour rule and the study each had their own. */
  /* Whether a colour at the face could leave it on a check not yet done (1.26): a daylight test, the contrast
     read a step lower, or (1.27) another point of your skin's range (scoreColour). A move within the face
     (tier 1 to 2) keeps its mark but is safe. */
  function dependsAtFace(s) {
    return dependsOnTest(s) || dependsOnSkin(s);
  }
  /* The two kinds of "depends" (1.27), by what settles them. A test settles it: the warm-or-cool, vivid-or-soft
     or pale-colours comparison, or a photo with white paper for the contrast. Your exact skin: no test at home
     settles it, so the mark stays. */
  function dependsOnTest(s) {
    return s.tier <= 2 && ((s.checkDaylight && s.tierConfirmed > 2) || (s.checkClarity && s.tierSoft > 2) || (s.checkPale && s.tierPale > 2) || (s.checkContrast && s.tierDoubt > 2));
  }
  function dependsOnSkin(s) {
    return s.tier <= 2 && !!s.checkSkin && s.tierSkin > 2;
  }
  /* What would settle a "depends" (1.29), in words, for the Dresser and the suggestions: the tests first, in
     the order the Palette's settled line names them, then the exact skin, which no test settles. */
  function dependsWhy(s) {
    const w = [];
    if (s.tier > 2) return w;
    if (s.checkDaylight && s.tierConfirmed > 2) w.push('the warm-against-cool comparison');
    if (s.checkClarity && s.tierSoft > 2) w.push('the vivid-against-greyed comparison');
    if (s.checkPale && s.tierPale > 2) w.push('the pale-colours comparison');
    if (s.checkContrast && s.tierDoubt > 2) w.push('a photo with white paper, to check your contrast');
    if (dependsOnSkin(s)) w.push('your exact skin');
    return w;
  }
  /* Whether a "depends" could turn into a failure in the Dresser (1.30). Each test moves one rule: the
     warm-or-cool comparison temperature, the pale-colours comparison closeness, a photo with white paper the
     ceiling of a muted face. A clash on any of those alone is a note in the Dresser (sections 3 and 10), so if
     the test goes the other way the outfit gains a note at most. Only the vivid-against-greyed comparison
     moves the chroma rule, and a colour too vivid fails. The exact skin has no test (dependsOnSkin). */
  function dependsFails(s) { return s.tier <= 2 && !!s.checkClarity && s.tierSoft > 2; }
  /* What a test not yet done could bring back to the face (1.30), in words. */
  function gainsWith(s) {
    const w = [];
    if (s.gainClarity) w.push('the vivid-against-greyed comparison, if it shows you carry clear colour');
    if (s.gainDaylight) w.push(s.noLean ? 'the warm-against-cool comparison, if it comes out ' + (s.tierCool <= 2 ? 'cool' : 'warm') : 'the warm-against-cool comparison, if it comes out against the lean read from your eyes');
    return w;
  }
  /* Kept per colour (after 1.41, a speed-up that changes no result). Whether a colour is a neutral (wardrobeNeutral) or free (freeColour) depends
     only on the colour, the library and two thresholds, yet scoreColour asks again at every skin colour of the
     range (since 1.41 a word's 600 to 1,150), each time matching a colour outside the library against every
     library colour by CIEDE2000. The answers are kept by hex with the thresholds they were read under
     (neutralSnapDE, freeC) and the library they were read from (the same array, the same length), and all
     thrown away when any of those changes; the library's Lab is read once per library. Nothing in Valet edits
     a library colour in place (call neutralCache.clear() after doing so). With neutralCache.enabled false every
     answer is worked out afresh, as before: tests/neutralcache.js checks that the two always agree. */
  const NC = { enabled: true, lib: null, n: -1, snap: NaN, freeC: NaN, lower: null, labs: null, wn: new Map(), free: new Map() };
  function ncReady() {
    const lib = window.VDATA.colours;
    if (NC.lib !== lib || NC.n !== lib.length) {
      NC.lib = lib; NC.n = lib.length;
      NC.lower = lib.map(function (c) { return c.hex.toLowerCase(); });
      NC.labs = lib.map(function (c) { return VC.hexToLab(c.hex); });
      NC.wn.clear(); NC.free.clear();
    }
    if (NC.snap !== PARAMS.neutralSnapDE || NC.freeC !== PARAMS.freeC) {
      NC.snap = PARAMS.neutralSnapDE; NC.freeC = PARAMS.freeC;
      NC.wn.clear(); NC.free.clear();
    }
    if (NC.wn.size > 200000) NC.wn.clear();
    if (NC.free.size > 200000) NC.free.clear();
  }
  const neutralCache = {
    get enabled() { return NC.enabled; },
    set enabled(v) { NC.enabled = !!v; },   // off only bypasses the kept answers: on again, they are still checked against the thresholds and library
    clear: function () { NC.lib = null; }
  };
  function freeColour(hex) {
    if (!NC.enabled) return wardrobeNeutralNow(hex, null) || okc(hex)[1] < PARAMS.freeC;
    ncReady();
    let f = NC.free.get(hex);
    if (f === undefined) { f = wardrobeNeutral(hex) || okc(hex)[1] < PARAMS.freeC; NC.free.set(hex, f); }
    return f;
  }
  function wardrobeNeutral(hex) {
    if (!NC.enabled) return wardrobeNeutralNow(hex, null);
    ncReady();
    let w = NC.wn.get(hex);
    if (w === undefined) { w = wardrobeNeutralNow(hex, NC); NC.wn.set(hex, w); }
    return w;
  }
  // the answer worked out afresh; with the kept library (nc) its lowercase codes and Lab are read, not recomputed
  function wardrobeNeutralNow(hex, nc) {
    const h = hex.toLowerCase(), lib = window.VDATA.colours;
    let hit = nc ? lib[nc.lower.indexOf(h)] : lib.find(function (c) { return c.hex.toLowerCase() === h; });
    // the nearest library colour within neutralSnapDE is that colour: a picker nudged a step, or a colour
    // sampled from a photo that has drifted a little, keeps its name (and whether it is a neutral)
    if (!hit) {
      const lab = VC.hexToLab(hex); let d = PARAMS.neutralSnapDE;
      lib.forEach(function (c, i) { const e = VC.deltaE2000(lab, nc ? nc.labs[i] : VC.hexToLab(c.hex)); if (e < d) { d = e; hit = c; } });
    }
    if (hit) return hit.family === 'Neutral';
    const c = okc(hex);
    return c[1] < 0.035 || (c[0] < 0.4 && c[1] < 0.1 && hueDist(c[2], 262) < 22);   // nearly grey, or navy
  }

  /* What a piece looks like: its colours, the colour it adds up to, and whether its pattern
     reads as pattern or as texture. */
  /** @param {ValetPiece} piece @returns {ValetLook} */
  function look(piece) {
    const pat = P() ? P().norm(piece.pat) : { type: 'solid' };
    const out = { hex: piece.hex, name: piece.name || piece.hex, pat: pat, mean: piece.hex, colours: [piece.hex], visible: false, texture: false };
    // A two-tone shoe (spectator): toe cap, heel and lace panel in a second colour, about 40% of what
    // shows. Read from a distance as the mix of the two, and never as a pattern.
    if (piece.hex2 && piece.kind === 'spectator') {
      const a = VC.hexToLab(piece.hex), b = VC.hexToLab(piece.hex2);
      out.mean = VC.labToHex([a[0] * 0.6 + b[0] * 0.4, a[1] * 0.6 + b[1] * 0.4, a[2] * 0.6 + b[2] * 0.4]);
      out.colours = [piece.hex, piece.hex2]; out.twoTone = true;
      return out;
    }
    if (pat.type === 'solid') return out;
    const t = P().byId[pat.type], cls = P().scaleClass(pat.scale);
    const dE = VC.deltaE2000(VC.hexToLab(piece.hex), VC.hexToLab(pat.hex2));
    out.mean = P().mean(piece.hex, pat); out.colours = [piece.hex, pat.hex2];
    out.cls = cls; out.typeName = t.name; out.family = t.family;
    out.dL = Math.abs(VC.hexToLab(piece.hex)[0] - VC.hexToLab(pat.hex2)[0]);
    // What it reads as across a room (3 m, the distance the Style Guide judges at), from the
    // visibility model in patterns.js (A, with B words). There is no separate rule for tonal
    // patterns: a low-contrast pattern counts as texture exactly when the model says the eye
    // cannot read it at 3 m, and as a pattern when it can.
    out.reads = { 1: P().reads(piece.hex, pat, 1), 3: P().reads(piece.hex, pat, 3) };
    out.texture = out.reads[3].state !== 'pattern';   // the measured model decides; a low-contrast (tonal) pattern is texture when the eye cannot read it
    out.visible = !out.texture;
    if (out.visible && cls.id === 'semi') out.cls = { id: 'small', label: 'small', hand: cls.hand };
    out.label = t.name + ', ' + (Math.round(pat.scale * 10) / 10) + ' cm';
    return out;
  }

  /* What the eye sees of a piece at the face (Flusser, Dressing the Man, pp. 21-24; How it works,
     section 11). A pattern that reads as a pattern at 3 m is resolved into its colours, so it is
     judged by them: each colour that covers a fair share of the cloth (PARAMS.patternMajor). A plain
     piece, a two-tone shoe, or a pattern that reads only as texture is seen as the one colour it adds
     up to. x: a piece as look() returns it. */
  function seenColours(x) {
    if (!x) return [];
    if (!x.visible || x.twoTone || !x.pat || x.pat.type === 'solid') return [x.mean];
    const c = P().coverOf(x.pat), out = [];
    if (1 - c >= PARAMS.patternMajor) out.push(x.hex);
    if (c >= PARAMS.patternMajor) out.push(x.pat.hex2);
    return out.length ? out : [x.mean];
  }
  /* Of those colours, the one that sits best at the face: the lowest tier, then the highest score. */
  function bestAtFace(x, p) {
    return seenColours(x).map(function (h) { return { hex: h, s: scoreCached(h, p) }; })
      .sort(function (a, b) { return a.s.tier - b.s.tier || b.s.score - a.s.score; })[0];
  }

  /* The layer the shirt is judged against for the light-dark step at the face: the first worn of a
     scarf, a knit or waistcoat, the jacket, a coat worn straight over the shirt, a tie; a scarf is
     narrow, so when the layer beside it makes the stronger step over the shirt, that one counts.
     has(k): whether the piece is worn; light(k): its lightness L*. Used by checkOutfit and the chart. */
  function stepOver(has, light) {
    let over = ['scarf', 'mid', 'jacket', 'coat', 'tie'].find(has);
    if (over === 'scarf' && has('shirt')) {
      const next = ['mid', 'jacket', 'coat'].find(has);
      if (next && Math.abs(light('shirt') - light(next)) > Math.abs(light('shirt') - light('scarf'))) over = next;
    }
    // A knit under a jacket (1.29): the jacket's lapels lie beside the shirt collar too, so the stronger of the
    // two steps frames the face, as with a scarf. Until 1.29 the knit alone counted, and the Style Guide's
    // navy jacket over a light grey knit and a white shirt went "flat". A coat over a jacket still does not count.
    if (over === 'mid' && has('shirt') && has('jacket') && Math.abs(light('shirt') - light('jacket')) > Math.abs(light('shirt') - light('mid'))) over = 'jacket';
    return over || null;
  }

  /* The checks, in the order they run and are listed. Each name is a file in js/checks/ that calls
     part(name, fn) when it loads; index.html loads them after this file, and tests/load.js does the
     same for the tests. A missing file stops checkOutfit with its name rather than silently skipping. */
  const ORDER = ['skin', 'contrast', 'frame', 'colours', 'feet', 'square', 'accents', 'pattern', 'hat', 'whole', 'collar', 'lines', 'accessories'];
  const PARTS = {};
  /** @param {string} name @param {(ctx: ValetCtx) => void} fn */
  function part(name, fn) {
    if (ORDER.indexOf(name) < 0) throw new Error('Valet: unknown check part ' + name);
    PARTS[name] = fn;
  }

  /** @param {{ [slot: string]: any }} o the outfit (engineOutfit) @param {ValetAnalysis} p @returns {ValetCheck[]} */
  function checkOutfit(o, p) {
    const L = {}, worn = SLOTS.filter(function (k) { return o[k]; });
    worn.forEach(function (k) { L[k] = look(o[k]); });
    // A contrast (Winchester) collar: the collar is another colour from the body, almost always white.
    // It is what sits against the neck, so the light-dark step at the face is read from it; the body
    // still shows in the V of the jacket, so the skin is checked against both (section 10).
    const collarHex = L.shirt ? G.contrastCollar('shirt', o.shirt) : null;
    const LC = collarHex ? look({ hex: collarHex, name: o.shirt.collarName || collarHex.toUpperCase(), pat: { type: 'solid' } }) : null;
    const face = FACE.filter(function (k) { return L[k]; });
    // the face layers, the pocket square and a buttonhole flower; a lapel pin is metal, judged with the metals
    const near = G.NEAR.filter(function (k) { return L[k] && !(k === 'boutonniere' && o[k].kind === 'pin'); });
    const out = [];
    const add = /** @param {ValetCheck} c */ function (c) { c.group = c.group || 'colour'; c.level = c.level || 'B'; out.push(c); return c; };
    // Every position has a type, worn or not, so a rule can ask what is (or would be) there.
    // Pieces may be missing: the palette's study checks two or three colours on their own.
    const K = {}; SLOTS.forEach(function (k) { K[k] = G.kind(k, o[k]); });
    // In the Palette's study the pieces are places the user chose, not garments, so they are named so
    const STUDY_AT = { shirt: 'near the face', scarf: 'as the accent', trousers: 'below the belt' };
    const nm = function (k) { return L[k].name + ' ' + (o.study && STUDY_AT[k] ? STUDY_AT[k] : K[k].name.toLowerCase()); };
    const lum = function (hex) { return VC.hexToLab(hex)[0]; };
    const lo = p.band[0], hi = p.band[1];      // the face's contrast band (section 4), the same as for a colour against the skin

    // The checks themselves are in js/checks/, one classic script per question of the card (or per
    // group of rules); each registered itself with part(). They run here in ORDER, each adding its
    // findings to out, so the order of the findings is the order of ORDER.
    const ctx = { o: o, p: p, L: L, K: K, LC: LC, collarHex: collarHex, face: face, near: near, out: out, add: add, nm: nm, lum: lum, lo: lo, hi: hi, worn: worn };
    ORDER.forEach(function (n) {
      if (!PARTS[n]) throw new Error('Valet: js/checks/' + n + '.js is not loaded');
      PARTS[n](ctx);
    });
    return checkRules(out);
  }

  /* One cloth's pattern on two pieces: the same type, at the same repeat. */
  function colourName(hex) {
    const lab = VC.hexToLab(hex); let best = /** @type {any} */ (null), d = 1e9;
    window.VDATA.colours.forEach(function (c) { const e = VC.deltaE2000(lab, VC.hexToLab(c.hex)); if (e < d) { d = e; best = c; } });
    return best ? best.name.toLowerCase() : 'colour';
  }
  function samePattern(pj, pt) { return pj.type === pt.type && (pj.type === 'solid' || Math.abs(pj.scale - pt.scale) < 0.3); }
  function suitWorn(o, L, K, C) {
    return !!(L.jacket && L.trousers && K.jacket.suit && C.jacket && C.trousers && C.jacket.id === C.trousers.id &&
      samePattern(L.jacket.pat, L.trousers.pat) && VC.deltaE2000(VC.hexToLab(L.jacket.mean), VC.hexToLab(L.trousers.mean)) < 1.5);
  }

  /* The Outfit Check card's order: six questions, then the feet, then what this tool adds. Each
     check belongs to one section by its id. */
  /* Why a colour kept from the face counts there as it does (1.53). 'fail': it clashes for every skin yours could be.
     Anything else is only a note, by its reason: a small accent; temperature alone; your exact skin; closeness to it
     alone; heaviness alone. One answer for the check (js/checks/skin.js, which gives the sources), the verdict's
     headline, the list under it and the chart; until 1.53 the headline and the list had their own, which took most
     notes for failures. k: the position; s: the colour scored at the face (scoreColour). */
  function clashKind(k, s) {
    if (k === 'square' || k === 'boutonniere') return 'small';
    if (s.tempOnly) return 'temp';
    if ((SMALL_AT_NECK.indexOf(k) >= 0 ? s.tierAccentBest : s.tierSkinBest) <= 2) return 'skin';
    return s.closeOnly ? 'close' : s.heavyOnly ? 'heavy' : 'fail';
  }
  /* ---------- Clashes with your skin ----------
     The colour rules already say why a colour is weak at the face; these turn the weakest one or
     two into a short reason, and list every piece near the face that clashes. Shared by the
     Dresser's warning and the chart, so both name the same pieces for the same reasons. */
  function skinReasons(hex, p) {
    const s = scoreCached(hex, p);
    const failing = s.rules.filter(function (r) { return r.score < 0.7; }).sort(function (x, y) { return x.score - y.score; });
    const list = failing.length ? failing : s.rules.slice().sort(function (x, y) { return x.score - y.score; }).slice(0, 1);
    const out = [];
    list.forEach(function (r) {
      let t;
      if (r.id === 'temp') t = (s.temperature > 0 ? 'too warm' : 'too cool') + ' for your ' + (p.tempLevel === 'neutral' ? '' : p.tempLevel + ' ') + 'colouring';
      else if (r.id === 'merge') t = 'too close to your skin colour, so the face blends into it';
      else if (r.id === 'contrast') t = r.side === 'under' ? 'too little light-dark separation from your skin' : 'heavier than the contrast your face carries';
      else if (r.id === 'chroma') t = 'more vivid than your own colouring';
      else if (r.id === 'sim') t = 'shifts how your skin looks beside it (Chevreul)';
      else if (r.id === 'red') t = 'brings out redness in your skin';
      else if (r.id === 'glasses') t = 'a second warm or cool note beside your frames';
      else t = r.text.replace(/\.$/, '').toLowerCase();
      if (out.indexOf(t) < 0) out.push(t);
    });
    return out.slice(0, 2);
  }
  /* checks: the outfit's, when they are worked out already. The pieces are the ones the check itself holds against
     you, each with its kind (clashKind), so what is listed always agrees with the check. */
  function skinClashes(o, p, checks) {
    if (!p) return [];
    const face = (checks || checkOutfit(o, p)).find(function (c) { return c.id === 'face' && c.parts; });
    return !face ? [] : face.parts.map(function (x) {
      const L = look(o[x.slot]), collar = !!x.collar;
      return { slot: x.slot, name: collar ? o.shirt.collarName || x.hex.toUpperCase() : L.name, piece: collar ? 'shirt collar' : G.kind(x.slot, o[x.slot]).name.toLowerCase(),
        tier: x.tier, hex: x.hex, collar: collar, reasons: skinReasons(x.hex, p), patterned: !collar && L.pat.type !== 'solid', summed: x.hex === L.mean, kind: x.kind, warm: scoreCached(x.hex, p).temperature > 0 };
    });
  }

  /* ---------- Glasses: the frame's weight against the face (A/B) ----------
     Section 4's rule applied to the one dark line that is always at the face. A thick acetate
     frame is a solid light-dark edge across the face; its lightness step against the skin is
     compared with the upper bound of the face's own contrast band (contrast × 1.5 + 15), the same
     bound that judges a jacket or tie. Above it, the frame is the strongest edge at the face and
     is seen before the face (A: the step is measured; B: where it becomes too much is the
     convention of section 4). Metal frames are thin lines and clear frames show the skin through
     them, so only acetate is judged. Frame lightness by material is Valet's working value. */
  /* The range of lightness the pieces of an outfit near the face should span for this face: [at least, at
     most], on the 0-100 lightness scale. hi is the top of the face's band (section 4), and the face's own
     minimum step, its band's bottom (p.band[0]), is the floor for every face: an outfit whose colours all
     lie closer together than that has no clear light-dark step in any layering, so it is flat whatever
     is worn over what. A medium face has the most latitude (Flusser, p. 26), so the middle of the medium
     band asks for nothing more; towards each end the bound of that end phases in, reaching it at the band's
     edge: the floor rises to contrastHigh at the start of the high band, and the ceiling falls from none
     at the middle to hi at the top of the low band. Until 1.23 both jumped at the band's edges. */
  function outfitRange(p, hi) {
    const lo = PARAMS.contrastMedium, top = PARAMS.contrastHigh, mid = (lo + top) / 2;
    const up = Math.max(0, Math.min(1, (p.contrast - mid) / (top - mid))), down = Math.max(0, Math.min(1, (mid - p.contrast) / (mid - lo)));
    return [Math.max(top * up, p.band ? p.band[0] : 0), 100 - (100 - hi) * down];
  }
  /* The ceiling alone, from a contrast: the one heavy bound, used by the outfit, the step at the collar, a
     colour against the skin, a pattern near the face and an acetate frame alike (1.26). */
  function ceilingFor(contrast) { return outfitRange({ contrast: contrast }, contrast * PARAMS.bandHiFactor + PARAMS.bandHiAdd)[1]; }

  /* Any other judgement against the undertone (the metal worn, frames beside a colour) weighs it as
     the colour rule does (section 7): base is the score it has against a confirmed undertone; the
     reading's confidence scales how far below 1 it goes (PARAMS.tempWeight: nothing at low, half at
     medium), and until the daylight test confirms the undertone it is at most a note, never a
     failure. tempSays(p) is the clause the text adds, saying so, or ''. */
  function tempWeigh(p, base) {
    const w = p.tempWeight != null ? p.tempWeight : 1;
    const capped = p.confidence === 'confirmed' ? base : Math.max(base, 0.5);
    return Math.round((1 - w * (1 - capped)) * 1000) / 1000;   // 0.45 stays 0.45
  }
  function tempSays(p) {
    return p.confidence === 'confirmed' ? ''
      : p.confidence === 'medium' ? ' Your lean comes from your eyes, so this counts half, and only as a note, until a daylight comparison on the You tab confirms it.'
        : ' Until a daylight comparison on the You tab confirms a lean, this is a note, not a failure.';
  }

  /* The frame's own temperature: gold warm, silver cool; an acetate frame by its hue, scaled down
     for low chroma as any colour is (section 7), so black and grey frames are neutral. */
  /* The glasses worn with an outfit (o.acc.glasses), or null. */
  function framesOf(o) {
    const g = o && o.acc && o.acc.glasses;
    if (!g || !g.on) return null;
    const frame = ['gold', 'silver', 'acetate', 'clear'].indexOf(g.frame) >= 0 ? g.frame : 'gold';
    return { frame: frame, hex: frame === 'acetate' ? (/^#[0-9a-f]{6}$/i.test(g.hex || '') ? g.hex : '#161616') : null };
  }
  function frameTemp(g) {
    if (!g) return null;
    if (g.frame === 'gold') return 'warm';
    if (g.frame === 'silver') return 'cool';
    if (g.frame !== 'acetate' || !g.hex) return null;
    const lch = VC.labToLch(VC.hexToLab(g.hex)), t = VC.hueTemperature(lch[2]) * Math.min(1, lch[1] / 25);
    return t > 0.35 ? 'warm' : t < -0.35 ? 'cool' : null;
  }
  function frameWeight(p, g) {
    if (!p || !g || g.frame !== 'acetate' || !g.hex || !p.lab || !p.lab.skin) return null;
    const fL = VC.hexToLab(g.hex)[0];
    const step = Math.abs(p.lab.skin[0] - fL), hi = ceilingFor(p.contrast);   // the one heavy bound (1.26): only a muted face has one
    const name = 'acetate';
    if (step <= hi) return { score: 1, step: step, hi: hi,
      text: 'Glasses: your acetate frame against your skin (lightness step ' + round(step) + ') is within the contrast your face carries' + (hi < 100 ? ' (up to ' + round(hi) + ')' : '') + ', so it reads as part of the face.' };
    const lighter = fL < p.lab.skin[0] ? 'A lighter frame (honey tortoiseshell, grey or clear) or a thin metal one' : 'A darker frame or a thin metal one';
    return { score: 0.75, step: step, hi: hi,
      text: 'Glasses: your ' + name + ' frame against your skin (lightness step ' + round(step) + ') is stronger than the contrast your face carries (up to ' + round(hi) + '), so it is seen before the face. ' + lighter + ' would sit with the face rather than over it.' };
  }

  function watchRange(wrist) {
    if (!wrist) return [36, 40];
    const r = PARAMS.watchByWrist.find(function (w) { return wrist < w[0]; }); return [r[1], r[2]];
  }

  /* One number for comparing outfits: the sum of shortfalls, weighted. */
  function kindOf(c) { return (RULES[c.id] && RULES[c.id].kind) || 'convention'; }
  function penalty(checks) { return checks.reduce(function (s, c) { return kindOf(c) === 'context' ? s : s + (1 - c.score) * ((RULES[c.id] && RULES[c.id].weight) || 1); }, 0); }

  function verdict(checks) {
    checks = checks.filter(function (c) { return kindOf(c) !== 'context'; });   // advice about you, not about the outfit
    const fails = checks.filter(function (c) { return c.score < 0.5; }).length, warns = checks.filter(function (c) { return c.score >= 0.5 && c.score < 0.85; }).length;
    const impossible = checks.filter(function (c) { return c.score < 0.5 && kindOf(c) === 'possibility'; });
    // the first sentence of each (no lookbehind: Safari before 16.4 cannot parse one)
    const first = function (t) { const m = String(t).match(/^.*?\.(?=\s|$)/); return m ? m[0] : String(t); };
    if (impossible.length) return { level: 'bad', title: 'Not possible as set', impossible: impossible.length,
      text: impossible.map(function (c) { return first(c.text); }).join(' ') + ' Mend this first; the outfit is judged once it can be worn.', fails: fails, warns: warns };
    const what = checks.filter(function (c) { return c.score < 0.5; }).map(function (c) { return (RULES[c.id] && RULES[c.id].name) || c.id; })
      .filter(function (x, i, arr) { return arr.indexOf(x) === i; });
    if (fails >= 2) return { level: 'bad', title: 'Start again', text: 'Fails on ' + what.join(', ') + '. Fix the first one below; the others often follow.', fails: fails, warns: warns };
    if (fails === 1) return { level: 'fix', title: 'One fix away', text: 'Fails on ' + what[0] + '. Apply its fix and nothing fails.', fails: fails, warns: warns };
    if (warns) return { level: 'ok', title: 'Works', text: warns + ' thing' + (warns > 1 ? 's' : '') + ' to be aware of, nothing that fails.', fails: 0, warns: warns };
    return { level: 'good', title: 'Good outfit', text: 'Every rule passes.', fails: 0, warns: 0 };
  }

  /* The verdict with a colour at the face taken into account: what the Dresser, the printed card and the saved
     outfits say first. v: verdict(checks); clashes: skinClashes(o, p, checks); locks: the pieces being kept.
     It follows the check: only a piece that fails there makes it "Clashes with your skin". One that is a note keeps
     the verdict's own title and is named after it (1.53; until then a note could say "Clashes ... Swap it"). */
  const CLASH_SAY = {
    skin: function (x, many) { return 'The ' + x + ' may not suit your exact skin: try ' + (many ? 'them' : 'it') + ' on in daylight.'; },
    close: function (x, many) { return 'The ' + x + (many ? ' are' : ' is') + ' close to your skin colour, which is a matter of taste: check ' + (many ? 'them' : 'it') + ' in daylight.'; },
    warm: function (x, many) { return 'The ' + x + (many ? ' are' : ' is') + ' warm for your colouring, which on its own is only a note.'; },
    cool: function (x, many) { return 'The ' + x + (many ? ' are' : ' is') + ' cool for your colouring, which on its own is only a note.'; },
    heavy: function (x, many) { return 'The ' + x + (many ? ' are' : ' is') + ' heavier than your face carries, which is a matter of degree.'; }
  };
  function headline(v, clashes, locks) {
    const plain = { level: v.level, title: v.title, text: v.text };
    if (v.impossible) return plain;   // what cannot be worn comes before how it looks
    const list = function (xs) { return xs.length < 3 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]; };
    const what = function (c) { return c.name + ' ' + c.piece; };
    const hard = (clashes || []).filter(function (c) { return c.kind === 'fail'; });
    if (hard.length) {
      const kept = hard.filter(function (c) { return locks && locks[c.slot]; }), others = Math.max(0, v.fails - 1);
      return { level: kept.length || v.level === 'bad' ? 'bad' : 'fix', title: 'Clashes with your skin',
        text: (kept.length
          ? 'You are keeping the ' + list(kept.map(what)) + ', and ' + (kept.length > 1 ? 'they are' : 'it is') + ' not for you near the face. Changing the other pieces cannot fix that.'
          : 'Swap the ' + list(hard.map(what)) + (others ? '.' : ' and the rest can stay.')) +   // not said beside another failure, which it would deny
          (others ? ' ' + others + ' other rule' + (others > 1 ? 's' : '') + ' fail' + (others > 1 ? '' : 's') + ' too.' : '') };
    }
    /** @type {{ [kind: string]: any[] }} */
    const by = {};
    (clashes || []).forEach(function (c) {
      const k = c.kind === 'temp' ? (c.warm ? 'warm' : 'cool') : c.kind;
      if (CLASH_SAY[k]) (by[k] = by[k] || []).push(what(c));   // a small accent has no sentence: the verdict's own count says enough
    });
    const say = Object.keys(by).map(function (k) { return CLASH_SAY[k](list(by[k]), by[k].length > 1); }).join(' ');
    if (!say) return plain;
    const more = v.warns - 1;   // the check itself is one of the notes
    return { level: v.level, title: v.title, text: v.fails ? v.text + ' ' + say
      : say + (more > 0 ? ' ' + more + ' other thing' + (more > 1 ? 's' : '') + ' to be aware of; nothing fails.' : ' Nothing fails.') };
  }

  /* How well a colour suits a slot on its own, before the outfit is considered. */
  /* Usual roles of each slot (B): light shirts, darker ties and jackets, neutral trousers, shoes in
     leather colours. These only break ties between outfits that pass the same rules. */

  /* Suggestions, Choose the best colours, Keep this and the theme palettes are in js/suggest.js,
     which adds them to window.VENGINE. */

  /* A profile summary: the palette at a glance and the daylight tests that would firm it up. */
  /* The colour for the pale-colours daylight test: the library neutral closest to the skin's own lightness
     among those told from the skin by hue alone (close in colour and lightness, not white), so the test
     asks exactly the question it settles. null when no such colour exists for this skin. */
  function paleProbe(p) {
    const skin = p.lab.skin, lo = PARAMS.columnL;   // the same bound as scoreColour's
    let best = null;
    window.VDATA.colours.forEach(function (c) {
      const lab = VC.hexToLab(c.hex), dL = Math.abs(lab[0] - skin[0]), ok = VC.rgbToOklch(VC.hexToRgb(c.hex));
      if (!wardrobeNeutral(c.hex) || ok[1] < PARAMS.whiteC || dL >= lo || VC.deltaE2000(lab, skin) >= PARAMS.mergeTo) return;
      if (!best || dL < best.dL) best = { name: c.name, hex: c.hex, dL: dL };
    });
    return best;
  }

  function summary(p) {
    const all = window.VDATA.colours.map(function (c) { return Object.assign({ name: c.name }, scoreCached(c.hex, p)); });
    const spread = function (list, n) {
      const out = [];
      list.forEach(function (c) { if (out.length < n && out.every(function (q) { return VC.deltaE2000(q.lab, c.lab) > 12; })) out.push(c); });
      return out;
    };
    // The core palette is what to buy first, so it leads with colours that hold whichever way the daylight
    // test goes: one marked "check in daylight" (scoreColour, checkDaylight) only fills a place no
    // unmarked colour can. The tiers themselves are unchanged; this is the order of choice.
    const byScore = function (a, b) { return Number(dependsAtFace(a)) - Number(dependsAtFace(b)) || b.score - a.score; };
    const neutrals = spread(all.filter(function (c) { return c.tier === 1 && wardrobeNeutral(c.hex); }).sort(byScore), 6);
    const colours = spread(all.filter(function (c) { return c.tier === 1 && !wardrobeNeutral(c.hex); }).sort(byScore), 8);
    const deliberate = spread(all.filter(function (c) { return c.tier === 2 && !wardrobeNeutral(c.hex); }).sort(byScore), 6);
    // Below the belt, the trouser colours of the conventions (1.26): grey first, then tan, cords and chinos
    // [Flusser p. 114], with navy, charcoal, brown, olive, stone and écru, the other classic odd-trouser
    // colours. Until 1.26 this listed the colours that fail at the face, which is permission, not advice.
    // Trousers are not judged against the skin; the outfit rules judge them with the top.
    const below = PARAMS.trousers.map(function (n) { return all.find(function (c) { return c.name === n; }); }).filter(Boolean);
    const tests = [];
    // the three daylight tests recorded on the You tab: listed until done, each with what it settles
    const moved = function (k) { return all.filter(function (c) { return c[k]; }).length; };
    // what a test could take from the face and what it could bring back (1.30)
    const dependsOn = function (k, g) {
      const a = moved(k), b = moved(g);
      return (a ? a + ' colour' + (a === 1 ? '' : 's') + ' near the face depend' + (a === 1 ? 's' : '') + ' on it' : '') + (a && b ? ', and ' : '') +
        (b ? b + ' colour' + (b === 1 ? '' : 's') + ' kept from the face could come back to it' : '') + '.';
    };
    // the first two are offered only while they would move a colour: the eyes already give a start
    const EYE_WORD = { light: 'light (blue or grey)', dark: 'dark brown', between: 'between light and dark', unknown: 'not set', unconfirmed: 'from a photo, not yet confirmed' };
    if (p.confidence !== 'confirmed' && (moved('checkDaylight') || moved('gainDaylight'))) tests.push({ title: 'Warm or cool: navy against chocolate', pair: ['#1d2a44', '#4a3326'], undertone: true, record: 'undertone',
      text: 'Hold a cool piece, then a warm one of the same depth, under your chin facing a window: navy and dark brown, or a white shirt and a cream one. Keep the two equally dark: a dark piece against a light one shows lightness, not warmth. If the cool one makes your face look clearer, you are cool; the warm one, warm; if neither wins, neutral. ' +
        (p.confidence === 'medium' ? 'Your eyes (' + EYE_WORD[p.eyeClass] + ') give a ' + p.tempRead + ' lean, which counts half until you confirm it.' : 'Your eyes (' + EYE_WORD[p.eyeClass] + ') give no clear lean, so temperature does not count until you record one.') +
        ' Record what you saw on the You tab, under Daylight tests. ' + dependsOn('checkDaylight', 'gainDaylight') });
    if (!p.clarity && (moved('checkClarity') || moved('gainClarity'))) tests.push({ title: 'Clear or soft: a vivid piece against a greyed one', pair: ['#2a52be', '#5a6f8c'], record: 'clarity',
      text: 'Hold a vivid piece, then a greyed one of about the same colour and depth, under your chin facing a window: a bright blue and a slate blue, an emerald and a sage, a red and a brick. If the vivid one makes the skin look clearer and the eyes brighter, you carry clear colour; if it wears you and the greyed one looks natural, soft; if neither wins, in between. Until then Valet starts from your eyes and hair: ' + p.chromaLevel + '. Record what you saw on the You tab, under Daylight tests. ' + dependsOn('checkClarity', 'gainClarity') });
    const probe = paleProbe(p);
    if (!p.paleTest && probe) tests.push({ title: 'Pale colours: ' + probe.name.toLowerCase() + ' against white', pair: [probe.hex, '#f7f6f2'], record: 'paleTest',
      text: probe.name + ' is about as light as your skin, so only its hue tells it from your face. Hold it, then something white, under your chin facing a window. If ' + probe.name.toLowerCase() + ' makes the face look flat or blurred where white keeps it defined, it blends; if both keep the face defined, it holds. Record what you saw on the You tab, under Daylight tests.' +
        (moved('checkPale') ? ' ' + dependsOn('checkPale', 'gainPale') : '') });
    if (Math.abs(p.contrast - 25) < 6 || Math.abs(p.contrast - 45) < 6) tests.push({ title: 'Contrast: optic white against écru', pair: ['#f7f6f2', '#ece4d2'],
      text: 'Your contrast (' + round(p.contrast) + ') sits near a boundary. If white sharpens the face, you are at the higher end; if it looks harsh and écru looks right, the lower.' });
    if (p.hairStyle === 'none') tests.push({ title: 'Brows', pair: [p.hex.hair || '#5a4636', p.hex.skin],
      text: 'With no hair the brows set your contrast. Sample them in daylight; a groomed, defined brow reads darker than a sparse one.' });
    if (p.underEye === 'deep') tests.push({ title: 'If you wear glasses: the bottom rim', pair: ['#1b1b1e', p.hex.skin],
      text: 'With deep-set eyes the frames are the one thing at the height of the shadow. In a mirror by a window, check that the bottom rim does not sit on the shadow and double it; a browline or a frame with its weight at the top avoids that.' });
    if (p.redness !== 'none') tests.push({ title: 'Redness: navy against bottle green', pair: ['#1d2a44', '#1f4d3a'],
      text: 'Hold both at the jaw in daylight. Navy should leave the skin calm; if the green makes the cheeks look redder, keep greens below the collar or in dark, muted versions.' });
    return { neutrals: neutrals, colours: colours, deliberate: deliberate, below: below, tests: tests };
  }

  /* Echo (B): the menswear writers' second technique after contrast is to repeat one of your own
     colours, eyes or hair, somewhere in the outfit. For each feature, the library colours of the
     same hue, best tier first. A feature with almost no colour (grey eyes, black hair) is echoed
     by a neutral of similar depth. */
  function echoes(p) {
    const all = window.VDATA.colours.map(function (c) { return Object.assign({ name: c.name }, scoreCached(c.hex, p)); });
    const out = [];
    [['eyes', 'eyes'], ['hair', p.hairStyle === 'none' ? 'brows' : 'hair']].forEach(function (f) {
      const hex = p.hex[f[0]]; if (!hex) return;
      const o = okc(hex), lab = VC.hexToLab(hex);
      const list = all.filter(function (c) {
        if (o[1] < 0.03) return c.oklch[1] < 0.03 && Math.abs(c.lab[0] - lab[0]) < 18;
        return c.oklch[1] >= 0.03 && hueDist(c.oklch[2], o[2]) <= 28;
      }).map(function (c) { return Object.assign({ d: VC.deltaE2000(c.lab, lab) }, c); })
        .sort(function (a, b) { return Number(a.tier > 2) - Number(b.tier > 2) || a.d - b.d; }).slice(0, 2);
      list.forEach(function (c) { out.push({ name: c.name, hex: c.hex, tier: c.tier, of: f[1] }); });
    });
    return out;
  }

  window.VENGINE = {
    ORDER: ORDER, part: part,
    // the helpers the files in js/checks/ share with this one
    kit: { SMALL_AT_NECK: SMALL_AT_NECK, freeColour: freeColour, dependsWhy: dependsWhy, dependsFails: dependsFails, ceilingFor: ceilingFor, VC: VC, G: G, PARAMS: PARAMS, FACE: FACE, SLOTS: SLOTS, P: P, SCALE_TEXT: SCALE_TEXT, round: round, look: look, seenColours: seenColours, bestAtFace: bestAtFace, skinReasons: skinReasons, clashKind: clashKind, stepOver: stepOver, scoreCached: scoreCached, okc: okc, wardrobeNeutral: wardrobeNeutral, hueDist: hueDist, samePattern: samePattern, suitWorn: suitWorn, colourName: colourName, framesOf: framesOf, frameWeight: frameWeight, frameTemp: frameTemp, watchRange: watchRange, isNeutral: isNeutral, tempWeigh: tempWeigh, tempSays: tempSays, outfitRange: outfitRange },
    analyseProfile: analyseProfile, bodyRatios: bodyRatios, scoreColour: scoreColour,
    freeColour: freeColour, nearestEye: nearestEye, neutralCache: neutralCache, ceilingFor: ceilingFor, dependsAtFace: dependsAtFace, dependsOnTest: dependsOnTest, dependsOnSkin: dependsOnSkin, skinPointsFor: skinPointsFor, wordFaceSteps: wordFaceSteps, exactSkin: exactSkin, dependsWhy: dependsWhy, dependsFails: dependsFails, gainsWith: gainsWith, RULES: RULES, PARAMS: PARAMS, stepOver: stepOver, seenColours: seenColours, bestAtFace: bestAtFace, ruleOf: ruleOf, kindOf: kindOf, wardrobeNeutral: wardrobeNeutral, checkOutfit: checkOutfit, verdict: verdict, penalty: penalty, SECTIONS: SECTIONS, sectionOf: sectionOf, watchRange: watchRange, summary: summary, look: look, SLOTS: SLOTS, FACE: FACE, TIER_TEXT: TIER_TEXT, corrected: corrected, HAIR: HAIR, UNDERTONES: UNDERTONES, CLARITIES: CLARITIES, PALE_TESTS: PALE_TESTS, paleProbe: paleProbe,
    okc: okc, hueDist: hueDist, scoreCached: scoreCached, round: round, G: G,
    echoes: echoes, outfitRange: outfitRange, tempWeigh: tempWeigh, tempSays: tempSays, hairShown: hairShown, frameWeight: frameWeight, frameTemp: frameTemp, framesOf: framesOf, skinClashes: skinClashes, clashKind: clashKind, headline: headline, SMALL_AT_NECK: SMALL_AT_NECK, skinReasons: skinReasons, seasonProfile: seasonProfile, TAN: TAN, SEASONS4: SEASONS4, SKIN_OF: SKIN_OF
  };
})();
