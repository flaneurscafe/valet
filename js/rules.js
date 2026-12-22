/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the rule registry: every named threshold (PARAMS) and every rule the checks can emit
   (RULES), with the Outfit Check card's sections. Data only; the checks that use them are in
   js/engine.js, and tests/rules.js and tests/boundaries.js check that the two agree. window.VRULES. */
// @ts-check
(function () {
  'use strict';
  /* ---------- Thresholds, named ----------
     The numbers How it works states, in one place: each is a starting value, written down so it can be
     argued with (section 1). A = from measurement or a definition, B = a published convention (or the
     owner's Style Guide), W = a working value of Valet's own, a number no source gives (1.32); A/W = a
     measured quantity with a working value as its threshold. The section is where How it works explains it. Change a threshold here, and the text with it. */
  const PARAMS = {
    neutralHue: 57, leanSpan: 12,                  // W §3  the skin-hue scale the named skin tones are built on (pink 57 − 7, golden 57 + 7); since 1.24 it no longer sets warm or cool
    clearLean: 0.8,                                // W §3, §7  the lean that light or dark eyes give, and the least a cool or warm daylight comparison sets
    eyeDarkL: 40,                                  // W §3  brown eyes darker than this are dark (Perrett 2023 compared dark brown with blue-grey); light brown, amber, hazel and green are between
    eyeLeanMinL: 50,                               // A/W §3  the eyes set a lean only on skin at least this light: the faces tested had skin of about 51–57 (Perrett 2023, p. 9), and below about 50 melanin and yellowness part ways (Perrett and Sprengelmeyer 2021, p. 17)
    tempWeight: { low: 0, medium: 0.5, confirmed: 1 },   // W §3, §8  how much the temperature rule counts: nothing without a reading, half from the eyes (no study tested men's faces), in full once the daylight comparison confirms it; it caps a tier only once confirmed
    chromaStart: { light: 16.5, between: 19, dark: 21.5 },   // W §3  where a colouring's chroma starts, by the eyes: dark eyes drew more vivid colours, light eyes softer (Perrett 2023, pp. 20–23); inside the moderate band, as the effect is moderate
    chromaHair: 1, hairDarkL: 25, hairLightL: 55,  // W §3  dark hair or brows (L* under 25) add 1, light or grey (over 55) take 1 (Perrett 2023, p. 23: a small effect)
    contrastMedium: 25, contrastHigh: 45,          // W §3  low under 25, medium to 45, high above
    bandLoMin: 8, bandLoFactor: 0.5,               // W §4  lower bound = max(8, 0.5 × contrast)
    bandHiFactor: 1.5, bandHiAdd: 15,              // W §4  upper bound = 1.5 × contrast + 15
    mergeFrom: 10, mergeTo: 20,                    // W §5  ΔE2000 from no separation to full
    whiteC: 0.02, whiteAboveL: 5, whiteMergeFloor: 0.6,  // W §5  a white (OKLCH chroma under 0.02, 5 L* or more above the skin) is at worst tier 2 for separation, never failed
    chromaMuted: 14, chromaClear: 24,              // W §3  a colouring's chroma: muted under 14, clear from 24 (and what the vivid-against-greyed comparison sets)
    chromaExcess: 25,                              // W §7  C* above your own colouring that arrives before you (35 until 1.28: tier 4 was almost always empty; 25 is the lowest value that keeps every colour the owner's Style Guide keeps at the face)
    colourWeights: { contrast: 0.3, merge: 0.2, temp: 0.25, chroma: 0.25 },   // W §8  how the four rules of a colour at the face add up to its score
    tier1Score: 0.8, tier1Floor: 0.7,              // W §8  tier 1: score, and weakest rule
    tier2Score: 0.62, tier2Floor: 0.45,            // W §8  tier 2
    nearFrom: 1.5, nearTo: 7,                      // A/W §10  ΔE2000: a match below 1.5, a near miss up to 7 (leather shoes are not compared with the trousers)
    stepOne: 7,                                    // W §10  ΔE2000: a shirt and the layer at its neck closer than this read as one on cloth and fail the light-dark step (1.29; until then a lightness step under 80% of the face's lower bound failed, and a white shirt under a light grey knit failed on most faces); short of the face's bound above it is a note
    clashNotes: 3,                                 // W §9  colour rules noting the same outfit (face, temperature, colour families, statements) that add up to a clash (1.29)
    halvesL: 12,                                   // W §13  top and trousers closer than this in L* are one long line (judged by build: Flusser pp. 52–54)
    halvesStrong: 30,                              // W §13  a strong light-dark step between top and trousers, which cuts a short figure (Flusser p. 53) and marks where the legs start
    patternMajor: 0.35,                            // W §11  a pattern that reads at 3 m is judged at the face by each colour covering at least this share of the cloth
    echoC: 0.03, echoL: 30,                        // W §4  a colour of the hair or eyes is echoed by one of its hue (familyHue), with OKLCH chroma 0.03 or more and within 30 L* (Flusser pp. 23–24)
    tieL: 12,                                      // W §10  L* between tie and shirt
    sockDeepL: 40, sockDeepC: 0.12,                // W §10  a deep sock colour: L* under 40, OKLCH chroma 0.12 at most
    trouserLoudC: 0.145,                           // W §10  vivid below the belt (1.40): trousers of OKLCH chroma 0.145 or more get a note, whatever the colouring; set from the author's judgement of comparison images, midway between royal blue (0.163, judged as loud as crimson in trousers) and purple (0.127, judged a step quieter)
    sockFamilyHue: 35, sockLoudC: 0.2,             // W §10  socks in the trousers' colour family: hue within 35°; electric or neon from OKLCH chroma 0.2 (royal blue, 0.16, is strong but not electric); neutral below 0.025
    columnL: 15,                                   // A/W §13  a tonal column: top layer, trousers and shoes within 15 L*; and since 1.26 the least step a garment near the face needs from the skin (§4)
    freeC: 0.06,                                   // W §9  a colour greyed below this OKLCH chroma reads as a neutral: free in the colour rule, and tier 1 can hold it
    skinDoubtL: { light: 5, deep: 8, lightL: 60, deepL: 40 },   // W §2  how far a skin word or a colour set by hand can be off in lightness: about one step of the skin ladder where it is finest (Reeder 2010: adjacent words overlap), widening on deep skin, where the steps are twice as wide and words matched less well (1.27)
    skinToneDoubt: 8,                              // W §2  and in undertone: one step of the skin ladder (pink, neutral, golden are 7° apart), plus about 1° for the rounding of a colour value on deep skin, so the neighbouring word is inside the range
    photoSkinErr: 10.2,                            // W §2  a phone photo's skin error, ΔE2000: the upper quartile of absolute error in a laboratory set-up, three photos averaged (Niakan et al. 2025, Table 1, p. 606: 10.20 and 10.26; medians 7.59 and 7.65), so about three quarters of readings there fall within it; the error is measured, taking its upper quartile is Valet's choice (7.6, the median, until 1.42)
    tan: [-2.55, 0.70, 0.40],                      // A §3  the summer skin estimate's light tan, ΔL* Δa* Δb*: the mean change on the forehead and cheek after two weeks of outdoor sun in late summer (Jiang et al. 2022, Table 2, p. 10, the two sites averaged), measured on 103 students in north-east China with no very light skin among them, so on lighter skin it is used beyond its population; in js/engine.js as TAN until 1.46, then the mean over all four sites (-2.7, +0.9, +0.3)
    tanStudyITA: { veryLight: 55, light: 41 },   // B §3  the usual ITA° skin categories that Jiang et al. 2022 sort their readings by (Table 5, p. 14): above 55° very light, of which the study had none, and 41–55° light, of which it had 3. Only the Summer skin control's wording reads it: a winter skin above 55° is outside the study's population, one from 41 to 55° at its edge (1.47)
    contrastDoubt: 8,                              // W §4  how far a contrast reading can be off: about one named hair level (10 L*) at the brows' weight (0.8); a colour that would change tier a step lower is marked "depends on your contrast"
    trousers: ['Mid grey', 'Charcoal', 'Navy', 'Stone', 'Khaki', 'Tan', 'Mid brown', 'Olive', 'Écru'],   // B §10  the trouser colours the Palette suggests (Flusser p. 114 and the classic odd-trouser colours)
    formalWide: 3, formalMistake: 4,               // W §10  formality steps apart: a wide mix, and a mistake
    coatSteps: 5,                                  // W §10  a coat this far below what it covers
    neutralSnapDE: 6,                              // W §10  a colour this close to a library colour is that colour (a picker step, a photo's drift)
    familyHue: 35,                                 // W §9–10  colours within 35° of hue are one family
    squareSetDE: 5,                                // W §10  a pocket square this close to the tie, same pattern: bought as a set
    patternShareDE: 10,                            // W §11  two patterns share a colour when two of their colours are this close
    shortLegsPct: 30,                              // W §13  legs shorter than most: under the 30th percentile for the height
    ankleBridgeL: 15,                              // W §13  socks within 15 L* of the trousers bridge them to the shoes
    frameTall: 185, frameShort: 170,               // W §13  height (cm) that makes a frame large or small
    frameBroad: 48, frameNarrow: 43,               // W §13  shoulder width (cm) that makes a frame large or small
    watchByWrist: [[15.5, 34, 38], [17, 36, 40], [18.5, 38, 42], [Infinity, 40, 44]],   // B §10  wrist under (cm): case range (mm)
    watchOver: 4,                                  // W §10  mm over the range: large; more than this, far over
    cufflinksMax: 18, cufflinksFar: 24,            // B §10  classic up to 18 mm; past 24 nothing makes up for it
    ringMax: 15, ringFar: 20                       // W §10  a classic face up to 15 mm
  };

  /* ---------- The rules, one entry each ----------
     Every rule the checks can emit has one entry here, and only here: what it is called in a verdict
     ("Fails on …"), how much it weighs when outfits are compared, what a suggested colour is said to do
     when it mends the rule (null: a colour cannot change it, as with a watch's size), and the section of
     the Outfit Check card it belongs to (otherwise its group decides), and its kind:
       perceptual  the eye's response, measured (badge A or A/B in How it works): graded. The kind
                   follows what is measured; a B note on its threshold in PARAMS (face, step) says only
                   where the number comes from, which is what the A/B badge means, not a contradiction;
       convention  a tailoring or colour convention (B): graded, and labelled so;
       possibility a combination that cannot be worn (a pocket square with no breast pocket): the
                   editor and the suggestions prevent it, and if one gets through (an imported file)
                   the verdict says "Not possible as set" rather than judging the outfit's looks;
       context     advice about what does not change with the outfit (your frames, your face, your
                   build): shown as information, never counted in a verdict or a comparison.
     how: the id of the passage in How it works that explains the rule; the Dresser's "?" shows it. The rule itself, with its
     evidence badge and its thresholds, is written where it is checked. tests/rules.js fails if a rule
     is emitted without an entry, and checkOutfit warns once in the console. */
  const RULES = {
    acc: { name: 'an accessory without what it needs', weight: 1, reason: null, kind: 'possibility', how: 'r-size' },
    anchor: { name: 'no plain layer', weight: 1, reason: 'gives the patterns a plain anchor', kind: 'convention', how: 'r-pnear' },
    asize: { name: 'the size of an accessory', weight: 0.6, reason: null, kind: 'convention', how: 'r-size' },
    band: { name: 'the hat band', weight: 1, reason: null, section: 'skin', kind: 'convention', how: 'r-pgarment' },
    halves: { name: 'top and trousers by build', weight: 0.8, reason: null, section: 'contrast', kind: 'context', how: 'r-halves' },
    phalves: { name: 'top and trousers for your build', weight: 0.8, reason: 'suits your build', kind: 'convention', how: 'r-halves' },
    ocontrast: { name: "the outfit's contrast", weight: 0.8, reason: "matches your face's contrast", section: 'contrast', kind: 'convention', how: 'r-ocontrast' },
    sqmatch: { name: 'a pocket square matching the tie', weight: 1, reason: 'no longer matches the tie', section: 'colour', kind: 'convention', how: 'r-square' },
    beltvest: { name: 'a belt with a waistcoat', weight: 1, reason: null, section: 'metal', kind: 'convention', how: 'r-belt' },
    beltbraces: { name: 'a belt with braces', weight: 1, reason: null, section: 'metal', kind: 'convention', how: 'r-belt' },
    hank: { name: 'the pocket square with the tie', weight: 0.5, reason: 'suits the tie', section: 'colour', kind: 'convention', how: 'r-square' },
    accentmatch: { name: 'a flower matching the tie exactly', weight: 0.4, reason: null, section: 'colour', kind: 'convention', how: 'r-near' },
    echo: { name: 'your own colours echoed', weight: 0.3, reason: 'echoes your hair or eyes', section: 'skin', kind: 'convention', how: 'r-echo' },
    bold: { name: 'vivid below the belt', weight: 0.5, reason: 'quieter below the belt', section: 'colour', kind: 'convention', how: 'r-below' },
    bout: { name: 'a buttonhole without lapels', weight: 1, reason: null, kind: 'possibility', how: 'r-buttonhole' },
    brim: { name: 'the brim for the frame', weight: 1, reason: null, section: 'frame', kind: 'convention', how: 'r-pgarment' },
    budget: { name: 'too many statements', weight: 0.8, reason: 'leaves one deliberate colour', section: 'colour', kind: 'convention', how: 'r-statement' },
    clash: { name: 'colour notes that add up', weight: 1, reason: 'keeps the colours from fighting', section: 'colour', kind: 'convention', how: 'r-clash' },
    coat: { name: 'a coat far from the occasion', weight: 1, reason: null, kind: 'convention', how: 'r-outer' },
    dose: { name: 'one colour head to toe', weight: 1, reason: 'keeps the colour to one piece', section: 'colour', kind: 'convention', how: 'r-dose' },
    face: { name: 'a colour at the face', weight: 1.6, reason: 'suits your face', section: 'skin', kind: 'perceptual', how: 'r-face' },
    formal: { name: 'pieces of different formality', weight: 1, reason: null, section: 'formality', kind: 'convention', how: 'r-formality' },
    tiebare: { name: 'a shirt and tie with nothing over them', weight: 0.6, reason: null, section: 'formality', kind: 'convention', how: 'r-formality' },
    frame: { name: 'nothing frames the face', weight: 0.8, reason: 'frames the face', section: 'frame', kind: 'convention', how: 'r-frame' },
    glasses: { name: 'a second warm or cool note beside the frames', weight: 1, reason: 'agrees with the frames', section: 'temperature', kind: 'convention', how: 'r-frames-temp' },
    gloves: { name: 'gloves for the occasion', weight: 1, reason: null, kind: 'convention', how: 'r-outer' },
    gweight: { name: 'the frames against the face', weight: 1, reason: null, kind: 'context', how: 'r-glasses' },
    harmony: { name: 'colours that compete', weight: 1, reason: 'sits with the other colours', section: 'colour', kind: 'convention', how: 'r-harmony' },
    hatf: { name: 'a hat far from the occasion', weight: 1, reason: null, kind: 'convention', how: 'r-outer' },
    layer: { name: 'a knit that does not suit the layer under it', weight: 0.6, reason: 'suits the layer under it', section: 'frame', kind: 'convention', how: 'r-frame' },
    metal: { name: 'the metal', weight: 0.6, reason: null, kind: 'convention', how: 'r-metal' },
    near: { name: 'a near match', weight: 1, reason: 'avoids a near match', section: 'colour', kind: 'perceptual', how: 'r-near' },
    neck: { name: 'a tie with no collar', weight: 1.5, reason: null, section: 'frame', kind: 'possibility', how: 'r-frame' },
    occasion: { name: 'the occasion', weight: 1, reason: null, section: 'formality', kind: 'convention', how: 'r-formality' },
    orphan: { name: 'a suit jacket with the wrong trousers', weight: 0.9, reason: 'no longer a suit jacket with the wrong trousers', section: 'formality', kind: 'convention', how: 'r-formality' },
    pankle: { name: 'a strong step at the ankle', weight: 1, reason: 'continues the leg into the shoe', kind: 'convention', how: 'r-lines' },
    pbusy: { name: 'too busy', weight: 0.6, reason: null, kind: 'convention', how: 'r-pnear' },
    pcollar: { name: 'the collar for the face', weight: 1, reason: null, kind: 'context', how: 'r-collar' },
    collarface: { name: 'the collar against the face', weight: 0.8, reason: 'balances your face', section: 'frame', kind: 'convention', how: 'r-collar' },
    collaropen: { name: 'a collar worn open under a jacket', weight: 0.8, reason: 'stands up round the neck', section: 'frame', kind: 'convention', how: 'r-collar' },
    collartie: { name: 'a collar and the tie', weight: 1, reason: null, section: 'frame', kind: 'convention', how: 'r-collar' },
    collarformal: { name: 'the collar for the occasion', weight: 0.8, reason: null, section: 'formality', kind: 'convention', how: 'r-collar' },
    collarhint: { name: 'what Valet cannot see of the collar', weight: 1, reason: null, section: 'frame', kind: 'context', how: 'r-collar' },
    pcolumn: { name: 'a tonal column', weight: 1, reason: 'keeps the tonal column', kind: 'perceptual', how: 'r-lines' },
    pcontrast: { name: 'a pattern louder than the face', weight: 0.7, reason: 'a quieter pattern for the face', kind: 'perceptual', how: 'r-pcontrast' },
    pcount: { name: 'too many patterns', weight: 1.2, reason: 'one fewer visible pattern', kind: 'convention', how: 'r-pnear' },
    phip: { name: 'jacket and trouser patterns at the same scale', weight: 0.8, reason: null, kind: 'perceptual', how: 'r-pscale' },
    pline: { name: 'where the legs appear to start', weight: 1, reason: 'starts the legs at the waist', kind: 'convention', how: 'r-lines' },
    pmed: { name: 'two medium patterns', weight: 0.8, reason: null, kind: 'convention', how: 'r-pgarment' },
    pperiod: { name: 'cuts from different periods', weight: 1, reason: null, kind: 'convention', how: 'r-lines' },
    pscale: { name: 'patterns at the same scale', weight: 1, reason: null, kind: 'perceptual', how: 'r-pscale' },
    pseat: { name: 'low rise with a prominent seat', weight: 1, reason: null, kind: 'context', how: 'r-lines' },
    pecho: { name: "a pattern's colour picked up elsewhere", weight: 0.3, reason: 'picks up a colour from a pattern', kind: 'convention', how: 'r-pnear' },
    psize: { name: 'pattern size', weight: 0.8, reason: null, kind: 'convention', how: 'r-pgarment' },
    pstomach: { name: 'the rise and the stomach', weight: 1, reason: null, kind: 'context', how: 'r-lines' },
    ptie: { name: 'a tie past a high waistband', weight: 1, reason: null, kind: 'convention', how: 'r-lines' },
    ptype: { name: 'a pattern its cloth cannot carry', weight: 0.6, reason: null, kind: 'possibility', how: 'r-pcloth' },
    season: { name: 'the season', weight: 0.8, reason: null, section: 'season', kind: 'convention', how: 'r-season' },
    sheen: { name: 'a shiny cloth', weight: 1.1, reason: null, section: 'sheen', kind: 'convention', how: 'r-sheen' },
    shoe: { name: 'the shoes', weight: 0.9, reason: null, section: 'feet', kind: 'convention', how: 'r-formality' },
    shoes: { name: 'shoes against the trousers', weight: 0.6, reason: 'right depth for the trousers', section: 'feet', kind: 'convention', how: 'r-below' },
    socks: { name: 'the socks', weight: 0.6, reason: 'takes the trousers\' colour family', section: 'feet', kind: 'convention', how: 'r-socks' },
    denimtie: { name: 'neckwear with jeans', weight: 1, reason: null, section: 'formality', kind: 'convention', how: 'r-formality' },
    square: { name: 'the pocket square', weight: 0.5, reason: null, section: 'colour', kind: 'possibility', how: 'r-square' },
    step: { name: 'the light-dark step', weight: 1.2, reason: 'gives the face a clear frame', section: 'contrast', kind: 'perceptual', how: 'r-step' },
    stone: { name: 'a stone that echoes nothing', weight: 0.3, reason: 'echoes the stone', kind: 'convention', how: 'r-metal' },
    suit: { name: 'jacket and trousers read as a suit', weight: 1, reason: 'reads as a deliberate suit', section: 'colour', kind: 'convention', how: 'r-near' },
    temp: { name: 'mixed temperature', weight: 1, reason: 'keeps one temperature above the waist', section: 'temperature', kind: 'convention', how: 'r-temp' },
    tie: { name: 'tie against shirt', weight: 0.8, reason: 'stands clear of the shirt', section: 'colour', kind: 'convention', how: 'r-tie' },
    wstyle: { name: 'a sports watch with dressed-up clothes', weight: 1, reason: null, kind: 'convention', how: 'r-watch' }
  };

  const SECTIONS = [
    { id: 'skin', title: '1. Against your skin', q: 'Does every colour near the face suit your skin (tier 1 or 2)?' },
    { id: 'temperature', title: 'Temperature', q: 'One temperature near the face?' },
    { id: 'contrast', title: '2. Contrast', q: 'Is there a clear light-dark step at the face, and between top and bottom?' },
    { id: 'frame', title: '3. Frame', q: 'What frames the face?' },
    { id: 'sheen', title: '4. Sheen', q: 'Is anything glossy?' },
    { id: 'pattern', title: '5. Pattern', q: 'Two patterns at most near the face, at different scales, with one plain layer?', group: 'pattern' },
    { id: 'metal', title: '6. Metal and accessories', q: 'One metal, accessories of the right size?', group: 'accessory' },
    { id: 'feet', title: 'Feet', q: 'Shoes the trousers\' depth or darker, socks taken from the trousers?' },
    { id: 'colour', title: 'Colours together', q: 'Two neutrals and one colour; no near misses; one statement?' },
    { id: 'proportion', title: 'Proportion', q: 'Where do the outfit\'s lines fall on your body, and do the cuts belong together?', group: 'proportion' },
    { id: 'formality', title: 'Formality', q: 'Do the pieces belong to one register, and to the occasion?' },
    { id: 'season', title: 'Season', q: 'Do the cloths suit the time of year?' }
  ];
  function sectionOf(c) {
    const r = RULES[c.id];
    if (r && r.section) return r.section;
    const s = SECTIONS.find(function (x) { return x.group && x.group === c.group; });
    return s ? s.id : 'colour';
  }
  const ruleOf = function (id) { return RULES[id] || null; };
  let warned = {};
  function checkRules(checks) {            // a rule emitted without an entry is a bug: say so once
    checks.forEach(function (c) { if (!RULES[c.id] && !warned[c.id] && typeof console !== 'undefined') { warned[c.id] = true; console.warn('Valet: rule "' + c.id + '" has no entry in RULES (engine.js)'); } });
    return checks;
  }

  window.VRULES = { PARAMS: PARAMS, RULES: RULES, SECTIONS: SECTIONS, sectionOf: sectionOf, ruleOf: ruleOf, checkRules: checkRules };
})();
