<!--
SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# The register of thresholds

Written by `node tools/register.js` from `register.json`: change that, not this. `tests/letters.js` checks both against the code at each commit.

**A** is measured or a definition, **B** a published convention, **W** a working value of Valet's own, **A/W** a measured quantity with a working value as its threshold. **Open** means that the letter is in doubt, or that the page or a comment says another.

305 entries: 9 A, 26 B, 263 W, 7 A/W. 27 are open. 184 are not stated in How it works.

## Named, in PARAMS (`js/rules.js`)

What each is for is in its comment there.

| Name and value | Letter | What it is | How it works |
|---|---|---|---|
| `neutralHue` `` 57 `` | W | Note: the page explains the named tones without the number | not stated |
| `leanSpan` `` 12 `` | W | Note: nothing on the page; since 1.24 it no longer sets warm or cool | not stated |
| `clearLean` `` 0.8 `` | W |  | “0.8 of the scale” |
| `eyeDarkL` `` 40 `` | W | Source: Perrett 2023 for dark brown against blue-grey; the line itself is Valet's. Population: young White women's faces, judged on a screen. Note: the page describes dark brown eyes without the number | not stated |
| `eyeLeanMinL` `` 50 `` | A/W | Source: Perrett 2023, p. 9 (faces of about 51 to 57); Perrett and Sprengelmeyer 2021, p. 17. Population: young White women's faces, judged on a screen; Perrett and Sprengelmeyer 2021: 12 White women | “L* 50” |
| `tempWeight` `` {"low":0,"medium":0.5,"confirmed":1} `` | W |  | “in full once confirmed” |
| `chromaStart` `` {"light":16.5,"between":19,"dark":21.5} `` | W | Source: Perrett 2023, pp. 20-23, for the direction. Population: young White women's faces, judged on a screen | “16.5 for light eyes, 19 for eyes in between, 21.5 for dark brown” |
| `chromaHair` `` 1 `` | W | Source: Perrett 2023, p. 23, for the direction. Population: young White women's faces, judged on a screen | “(L* under 25) add 1, light or grey hair (over 55) takes 1” |
| `hairDarkL` `` 25 `` | W |  | “(L* under 25) add 1” |
| `hairLightL` `` 55 `` | W |  | “hair (over 55) takes 1” |
| `contrastMedium` `` 25 `` | W |  | “25–45 medium” |
| `contrastHigh` `` 45 `` | W |  | “above 45 high” |
| `bandLoMin` `` 8 `` | W |  | “max(8, 0.5 × contrast)” |
| `bandLoFactor` `` 0.5 `` | W |  | “max(8, 0.5 × contrast)” |
| `bandHiFactor` `` 1.5 `` | W |  | “1.5 × contrast + 15” |
| `bandHiAdd` `` 15 `` | W | **Open:** js/checks/contrast.js letters the bound B in a comment | “1.5 × contrast + 15” |
| `mergeFrom` `` 10 `` | W | **Open:** js/engine.js letters it B in a comment ("where Valet draws the line"); the page and PARAMS say W | “from 0 at ΔE 10 to full at ΔE 20” |
| `mergeTo` `` 20 `` | W | **Open:** as mergeFrom: a comment letters it B | “from 0 at ΔE 10 to full at ΔE 20” |
| `whiteC` `` 0.02 `` | W |  | “OKLCH chroma under 0.02” |
| `whiteAboveL` `` 5 `` | W | Note: the page says "lighter than your skin", not by how much | not stated |
| `whiteMergeFloor` `` 0.6 `` | W | Note: the page gives the effect (never a failure), not the number | not stated |
| `chromaMuted` `` 14 `` | W | **Open:** section 3's Chroma passage has the badges A and B, while the lines are working values | “the moderate band (14 to 24)” |
| `chromaClear` `` 24 `` | W | **Open:** the badges, as chromaMuted | “the moderate band (14 to 24)” |
| `chromaExcess` `` 25 `` | W | **Open:** the passage's badge is B, while its text says that the 25 is a working value | “more than about 25 C* above it” |
| `colourWeights` `` {"contrast":0.3,"merge":0.2,"temp":0.25,"chroma":0.25} `` | W |  | “0.30 contrast + 0.20 separation + 0.25 temperature + 0.25 chroma” |
| `tier1Score` `` 0.8 `` | W |  | “score ≥ 0.80” |
| `tier1Floor` `` 0.7 `` | W |  | “no rule below 0.70” |
| `tier2Score` `` 0.62 `` | W |  | “score ≥ 0.62” |
| `tier2Floor` `` 0.45 `` | W |  | “no rule below 0.45” |
| `nearFrom` `` 1.5 `` | A/W | Source: the distance: CIEDE2000 [15]; the lines are Valet's. **Open:** the passage's badges are A and B, the threshold is A/W | “Two pieces between ΔE2000 1.5 and 7 apart” |
| `nearTo` `` 7 `` | A/W | Source: as nearFrom. **Open:** the badges, as nearFrom | “Two pieces between ΔE2000 1.5 and 7 apart” |
| `stepOne` `` 7 `` | W |  | “under ΔE2000 7” |
| `clashNotes` `` 3 `` | W |  | “When three of them note the same outfit” |
| `halvesL` `` 12 `` | W |  | “12 L*” |
| `halvesStrong` `` 30 `` | W |  | “a strong step (30 L*” |
| `patternMajor` `` 0.35 `` | W |  | “at least a third of the cloth (35%” |
| `echoC` `` 0.03 `` | W |  | “OKLCH chroma 0.03 or more” |
| `echoL` `` 30 `` | W |  | “within 30 L*” |
| `tieL` `` 12 `` | W |  | “(12 L*, or a clear colour difference)” |
| `sockDeepL` `` 40 `` | W | Note: the page says "a deep colour", without the numbers | not stated |
| `sockDeepC` `` 0.12 `` | W | Note: as sockDeepL | not stated |
| `trouserLoudC` `` 0.145 `` | W | Source: the author's judgement of comparison images, midway between royal blue (0.163) and purple (0.127). Population: one judge, the author. Range: 0.125 to 0.165 (the author's judgement of the same images); outfits of 800 that get the note: 0.125 → 91, 0.135 → 64, 0.145 → 47, 0.155 → 32, 0.165 → 23 | “OKLCH chroma 0.145 or more” |
| `sockFamilyHue` `` 35 `` | W | Note: the page does not state the socks' own hue line | not stated |
| `sockLoudC` `` 0.2 `` | W |  | “a stricter line of their own (0.2)” |
| `columnL` `` 15 `` | A/W | Source: one colour head to toe adds to the height people estimate [64]; the 15 is Valet's | “within 15 L* of each other” |
| `freeC` `` 0.06 `` | W |  | “OKLCH chroma 0.06” |
| `skinDoubtL` `` {"light":5,"deep":8,"lightL":60,"deepL":40} `` | W | Source: Reeder and others 2010, for how adjacent words overlap: not opened in the second audit. Note: the source was not opened (refused) | “lightness 5 either way on light skin, widening to 8 on deep skin” |
| `skinToneDoubt` `` 8 `` | W |  | “the range takes 8°” |
| `photoSkinErr` `` 10.2 `` | W | Source: Niakan and others 2025, Table 1, p. 606. Population: a laboratory set-up, three photos averaged. **Open:** a measured upper quartile used as Valet's line: by the definitions A/W rather than W. The source was not opened again in the second audit | “ΔE2000 10.2” |
| `tan` `` [-2.55,0.7,0.4] `` | A | Source: Jiang and others 2022, Table 2, p. 10. Population: 103 students in Anshan, north-east China; no very light skin, 3 light readings before the sun | “L* −2.55, a* +0.70, b* +0.40” |
| `tanStudyITA` `` {"veryLight":55,"light":41} `` | B | Source: the usual ITA° classes, as Jiang and others 2022 use them, Table 5, p. 14 | “(ITA° above 55)” |
| `contrastDoubt` `` 8 `` | W |  | “one step lower (8 points” |
| `trousers` `` ["Mid grey","Charcoal","Navy","Stone","Khaki","Tan","Mid brown","Olive","Écru"] `` | B | Source: Flusser [50, p. 114] and the classic odd-trouser colours | “grey first, then tan, cords and chinos [50, p. 114]” |
| `formalWide` `` 3 `` | W |  | “three apart is a deliberate mix at best” |
| `formalMistake` `` 4 `` | W |  | “Pieces four steps apart” |
| `coatSteps` `` 5 `` | W |  | “a coat five steps” |
| `neutralSnapDE` `` 6 `` | W |  | “within ΔE2000 6” |
| `familyHue` `` 35 `` | W |  | “within about 35° of hue” |
| `squareSetDE` `` 5 `` | W | Note: not stated on the page | not stated |
| `patternShareDE` `` 10 `` | W | Note: not stated on the page | not stated |
| `shortLegsPct` `` 30 `` | W | Note: the page says "shorter than most", not the 30th percentile | not stated |
| `ankleBridgeL` `` 15 `` | W | Note: not stated on the page | not stated |
| `frameTall` `` 185 `` | W |  | “185 cm or more” |
| `frameShort` `` 170 `` | W |  | “170 cm” |
| `frameBroad` `` 48 `` | W | Note: not stated on the page | not stated |
| `frameNarrow` `` 43 `` | W | Note: not stated on the page | not stated |
| `watchByWrist` `` [[15.5,34,38],[17,36,40],[18.5,38,42],[null,40,44]] `` | B | Source: the range the watch and menswear press gives | “from 34–38 mm under 15.5 cm up to 40–44 mm over 18.5 cm” |
| `watchOver` `` 4 `` | W | Note: the page says "far over", without the number | not stated |
| `cufflinksMax` `` 18 `` | B | Source: the menswear press; no page is named | “about 12 to 18 mm” |
| `cufflinksFar` `` 24 `` | B | **Open:** no source for 24 mm is named in the code or on the page: in effect W | not stated |
| `ringMax` `` 15 `` | W |  | “up to about 15 mm” |
| `ringFar` `` 20 `` | W |  | “a ring past 20 mm” |

## Bare numbers in the code

### `js/engine.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` >= 252 \|\| VC.labToLch(VC.hexToLab(hex))[0] < 55 `` | W | white paper in a photo: a channel at 252 or more is blown out, an L* under 55 too dark to correct from. The same number again in js/colour.js | not stated |
| `` (x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2 `` | W | autumn's skin: halfway between the winter and the summer one. **Open:** the code comment letters it B; by the 1.32 definitions it is W. No study gives autumn's figure | “halfway between” |
| `` edge: 0.8, area: 0.08, feature: 'brows' `` | W | brows without hair: their weight in the contrast reading, and their share of the head in the depth. **Open:** the code comment letters the four HAIR and EYE_AREA lines B; the page says W | “hair 0.08 (brows only), 0.45 (short) or 0.85 (long)” |
| `` edge: 1, area: 0.45, feature: 'hair' `` | W | short hair's share of the head in the depth | “0.45 (short)” |
| `` edge: 1, area: 0.85, feature: 'hair' `` | W | long hair's share of the head in the depth | “0.85 (long)” |
| `` EYE_AREA = 0.08 `` | W | the eyes' share of the head in the depth | “eyes 0.08” |
| `` EYE_EDGE = 0.6 `` | A/W | how much the iris's step from the skin counts in the contrast reading. Source: the mechanism only: Campbell and Robson 1968 [7]; the 0.6 is Valet's own. Population: the mechanism was measured on a few trained observers with gratings on a screen, not on faces. **Open:** the code comment letters it B; the quantity is A, the 0.6 is W. At 0.4 it moves 1,188 of 23,616 pairs, at 0.8 only 21: it matters on deep skin | “counts at 60%” |
| `` SCLERA_L = 80 `` | W | the lightness assumed for the whites of the eyes, which are not sampled. Source: none found: Porcheron 2013 [19] measures the eye region, not the sclera; no study with a measured L* was found. **Open:** an assumption with no source and no doubt mark; it decides the contrast of deep skin (at 70, 431 of 23,616 pairs change tier; at 90, 23) | “assumed at L* 80” |
| `` (C < 6 && L >= 25) `` | W | eyes with almost no colour and not dark count as light (grey) | not stated |
| `` hue >= 20 && hue <= 80 && C >= 5 `` | W | brown eyes: a red-yellow hue with some colour | not stated |
| `` depth > 62 ? 'light' : depth > 45 ? 'medium' : 'deep' `` | W | the depth words of the profile | not stated |
| `` l < -0.35 ? 'cool' : l > 0.35 ? 'warm' : 'neutral' `` | W | the lean words: outside 0.35 a lean is cool or warm. The same number again in js/ui/you.js; js/engine.js (neutralPull, frameTemp) | not stated |
| `` PARAMS.chromaClear - 0.5 `` | W | a chroma read from the eyes stays just under the clear band | not stated |
| `` ok[1] < 0.04 `` | W | a neutral in the colour rules: OKLCH chroma under 0.04. The same number again in js/suggest.js. Note: one of the six meanings of neutral (AUDIT-2, item 2) | “OKLCH chroma below 0.04” |
| `` const sep = Math.max(dL, dE * 1.2) `` | W | an edge is the larger of the lightness step and 1.2 times the colour difference. The same number again in js/checks/contrast.js, twice; js/chart.js | “the larger of ΔL* and 1.2 × ΔE2000” |
| `` falloff(sp, lo, 999, 20) : falloff(dL, 0, h == null ? hi : h, 20) `` | W | outside the contrast zone the score falls over 20 units; 999 stands for no upper end | “the score falls off over 20 units” |
| `` sContrast >= 0.99 `` | W | the words of the contrast rule: complete at 0.99 or more | not stated |
| `` Math.min(1, C / 25) * 0.6 `` | W | a colour's temperature counts in full from chroma 25, and at 0.6 for a neutral. The same number again in js/engine.js (frameTemp and the line below) | not stated |
| `` : VC.hueTemperature(lch[2]) * Math.min(1, C / 25); `` | W | the same, for a colour that is not neutral | not stated |
| `` Math.abs(tColour) * 0.25 * Math.max(0, 1 - Math.abs(lean) / 0.35) `` | W | a neutral undertone is pulled a quarter by any strong temperature, fading out at a lean of 0.35 | not stated |
| `` tColour > 0.3 ? 'warm' : tColour < -0.3 ? 'cool' : tColour > 0.1 ? 'slightly warm' : tColour < -0.1 `` | W | the words for a colour's temperature. The same number again in js/checks/colours.js (0.3). Note: the words part at 0.3 and the lean at 0.35 (AUDIT-2, item 4) | not stated |
| `` sTempFull >= 0.85 `` | W | the words of the temperature rule | not stated |
| `` clamp(1 - ex / 40, 0, 1) `` | W | how fast the chroma rule falls past chromaExcess: to 0 over 40 C* | not stated |
| `` sChroma >= 0.99 `` | W | the words of the chroma rule: complete at 0.99 or more | not stated |
| `` C >= 2 * Math.max(p.chroma, 1) `` | W | the words "far more vivid": twice your own colouring | not stated |
| `` if (!neutral \|\| C > 8) `` | W | simultaneous contrast is left out for a neutral under chroma 8 | not stated |
| `` const k = 0.1; `` | W | simultaneous contrast: the share of a colour's a* and b* taken as pushed onto the skin, the other way. Source: the direction only: Chevreul 1839 [1]. Note: no source gives the share, and How it works does not state it | not stated |
| `` da > 2 && skin[1] > 14 `` | W | a green pushes a ruddy skin (a* over 14) redder. Note: a hard gate, not stated on the page; removing the whole penalty changes no tier of the grid | not stated |
| `` simPenalty += 0.1; `` | W | its cost in the score | not stated |
| `` db < -2.5 && skin[0] > 62 `` | W | a yellow pushes a fair skin (L* over 62) bluer. Note: as the line above | not stated |
| `` da < -2 && skin[1] < 10 `` | W | a red pulls colour out of a pale-pink skin (a* under 10). Note: as the line above | not stated |
| `` simPenalty += 0.08; `` (2 times) | W | the cost of the yellow and the red push | not stated |
| `` db > 2.5 && skin[2] > 20 `` | W | a blue pushes a yellow skin (b* over 20) yellower. Note: as the line above | not stated |
| `` simPenalty += 0.06; `` | W | its cost | not stated |
| `` } else if (db > 2.5) { `` | W | a blue adds a little warmth: said, not scored | not stated |
| `` p.redness === 'marked' ? 1 : 0.5 `` | W | some redness counts half of marked redness | not stated |
| `` hueDist(oh, 15) <= 35, greenHue = hueDist(oh, 160) <= 40 `` | W | which hues echo a red skin (OKLCH 15° ± 35) and which push it (160° ± 40). Note: hard gates: beside the red one a 2° step of hue changes 12.65% of tiers with marked redness, against 1.1% elsewhere (AUDIT-2, item 3) | not stated |
| `` redHue && oC > 0.03 `` | W | a red counts from OKLCH chroma 0.03 | not stated |
| `` Math.min(1, (oC - 0.03) / 0.08) * (oL > 0.45 ? 0.2 : 0.1) `` | W | the cost of a red at the face: in full at chroma 0.11, half for a dark one (OKLab lightness 0.45) | not stated |
| `` clamp(1 - pen * 4, 0.4, 1) `` | W | the score shown for the redness rule, a red | not stated |
| `` (oL > 0.45 ? '.' `` | W | its words: a dark red is mild | not stated |
| `` greenHue && oC > 0.03 `` | W | a green counts from OKLCH chroma 0.03 | not stated |
| `` Math.min(1, (oC - 0.03) / 0.08) * (oL > 0.45 ? 0.12 : 0.07) `` | W | the cost of a green at the face | not stated |
| `` clamp(1 - pen * 4, 0.5, 1) `` | W | the score shown for the redness rule, a green | not stated |
| `` oC < 0.07 \|\| oL < 0.42 `` | W | its words: muted or dark, the push is small | not stated |
| `` oC > 0.04 && hueDist(oh, 250) <= 50 `` | W | a blue is called the calm choice for a ruddy skin | not stated |
| `` c[1] < 0.035 \|\| (c[0] < 0.4 && c[1] < 0.1 && hueDist(c[2], 262) < 22) `` | W | a wardrobe neutral that is no library colour: nearly grey, or a dark navy. Note: a second line for nearly grey, 0.035 (AUDIT-2, item 2). Without the navy half nothing on the grid or in 800 outfits changes | not stated |
| `` return okc(hex)[1] < 0.06; `` | W | a neutral for the count of colours; copies freeC. Note: copies PARAMS.freeC as a bare number: a change of one would miss the other | not stated |
| `` a[0] * 0.6 + b[0] * 0.4, a[1] * 0.6 + b[1] * 0.4, a[2] * 0.6 + b[2] * 0.4 `` | W | two-tone shoes: the main leather's share of the colour | not stated |
| `` Math.abs(pj.scale - pt.scale) < 0.3 `` | W | two patterns are the same when their repeats are within 0.3 cm | not stated |
| `` VC.hexToLab(L.trousers.mean)) < 1.5 `` | A/W | a suit: jacket and trousers of the same cloth and within ΔE2000 1.5; copies nearFrom. Source: the distance: CIEDE2000 [15]. Note: copies PARAMS.nearFrom as a bare number | not stated |
| `` r.score < 0.7 `` | W | a rule under 0.7 is named as a reason; copies tier1Floor. The same number again in js/suggest.js | not stated |
| `` mid = (lo + top) / 2 `` | W | the middle of the medium band, where any contrast suits | “across the medium band” |
| `` base : Math.max(base, 0.5) `` | W | an unconfirmed undertone is at most a note: the fail line | not stated |
| `` VC.hueTemperature(lch[2]) * Math.min(1, lch[1] / 25) `` | W | the temperature of a frame: copies the colour rule's 25 | not stated |
| `` return t > 0.35 ? 'warm' : t < -0.35 ? 'cool' : null; `` | W | a frame is warm or cool from 0.35 | not stated |
| `` return [36, 40]; `` | B | a watch with no wrist measured: 36 to 40 mm. Source: the range the watch and menswear press gives; see watchByWrist. The same number again in js/fit.js | “36 to 40 mm by default” |
| `` c.score < 0.5; }).length, warns `` | W | the verdict's line for a failure: a check under 0.5 fails. The same number again in js/suggest.js, js/study.js, js/closet.js, js/dress.js. Note: the two lines that decide every verdict are bare numbers in five files (AUDIT-2, item 5) | not stated |
| `` c.score >= 0.5 && c.score < 0.85 `` | W | the verdict's line for a note: a check from 0.5 to under 0.85. The same number again in js/study.js, js/dress.js, js/suggest.js and four checks. Note: as the line above | not stated |
| `` c.score < 0.5 && kindOf(c) === 'possibility' `` | W | the same failure line, for what cannot be worn | not stated |
| `` const what = checks.filter(function (c) { return c.score < 0.5; }) `` | W | the same failure line, for the words | not stated |
| `` if (fails >= 2) `` | W | two failures: start again | “two or more means start again” |
| `` VC.deltaE2000(q.lab, c.lab) > 12 `` | W | the Palette's short lists: colours at least ΔE2000 12 apart | not stated |
| `` .sort(byScore), 6) `` (2 times) | W | how many neutrals and deliberate colours the Palette lists | not stated |
| `` .sort(byScore), 8) `` | W | how many colours the core palette lists | not stated |
| `` Math.abs(p.contrast - 25) < 6 \|\| Math.abs(p.contrast - 45) < 6 `` | W | the white-against-écru test is offered near a contrast boundary. Note: copies contrastMedium and contrastHigh as bare numbers | not stated |
| `` if (o[1] < 0.03) return c.oklch[1] < 0.03 && Math.abs(c.lab[0] - lab[0]) < 18 `` | W | the profile's list of colours to echo, for a grey hair or eye: greys within 18 L*. Note: the Dresser's echo check uses echoL (30): the list and the check disagree (AUDIT-2, item 4) | not stated |
| `` c.oklch[1] >= 0.03 && hueDist(c.oklch[2], o[2]) <= 28 `` | W | the same list, for a colour: hues within 28°. Note: the Dresser's echo check uses familyHue (35) | not stated |

### `js/colour.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` [0, -0.2], [20, 0.1], [35, 0.6], [60, 1], [90, 0.9], [110, 0.5], [135, 0.1], [160, -0.4], [200, -0.9], [250, -1], [290, -0.8], [320, -0.5], [345, -0.35], [360, -0.2] `` | W | how warm or cool each hue is, from -1 to 1. Source: the direction only: the painters' convention (Itten [27]). **Open:** 14 pairs of numbers no source gives, and How it works does not say they are Valet's own (it says which hues are warm) | not stated |
| `` return -0.2; `` | W | the end of the same table | not stated |
| `` wXyz[1] < 0.02 `` | W | a white sample darker than this is not used | not stated |
| `` rgb[2]) >= 252 `` | W | white paper blown out: a channel at 252 or more | not stated |
| `` lch[0] < 55 `` | W | white paper too dark to correct from | not stated |
| `` lch[1] > 30 `` | W | white paper too coloured to be paper | not stated |
| `` WHITE_TARGET = 0.88 `` | W | how light white paper is taken to be. Note: white office paper is assumed to reflect 88%; no source is given in the code | not stated |

### `js/checks/accents.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` lum(L.shirt.mean) + 12 `` | W | a tie lighter than the shirt; copies tieL. Note: copies PARAMS.tieL as a bare number | not stated |

### `js/checks/accessories.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` c[1] < 0.06 `` | W | a stone with no colour (onyx, pearl); copies freeC. Note: copies PARAMS.freeC as a bare number | not stated |
| `` q[1] >= 0.04 && hueDist(q[2], c[2]) <= 35 `` | W | a stone echoes a worn colour of its hue family; copies familyHue. Note: copies PARAMS.familyHue, and takes 0.04 where the echo check takes 0.03 | not stated |
| `` TIE_MM = 80 `` | B | the width of a tie, for the tie bar: 8 cm. Source: the usual width in the menswear press; not traced to a page. **Open:** assumed: the tie's own width is not asked for | “on an 8 cm tie” |
| `` Math.min(0.85, base + 0.3 * done.length / Math.max(1, comps.length)) `` | W | an oversized accessory carried by the rest of the outfit | not stated |
| `` +acc.watch.size \|\| 38 `` (3 times) | W | a watch with no size set: 38 mm | not stated |
| `` mm >= r[0] - 4 `` | W | a watch up to 4 mm under the range is fine | not stated |
| `` +acc.cufflinks.size \|\| 15 `` | W | cufflinks with no size set: 15 mm | “about 12 to 18 mm” |
| `` +acc.tiebar.size \|\| 45 `` | W | a tie bar with no size set: 45 mm | not stated |
| `` f <= 0.78 `` | B | a tie bar up to about three quarters of the tie. Source: menswear press; the page cites none beside it. **Open:** no source is named; if none is found it is W | “about three quarters of the tie's width” |
| `` +acc.ring.size \|\| 12 `` | W | a ring with no size set: 12 mm | not stated |
| `` ft === 'warm' ? t > 0.4 : t < -0.4 `` | W | a piece warm or cool enough to be a second note beside the frames. Note: a third figure for warm (0.3, 0.35, 0.4: AUDIT-2, item 4) | not stated |
| `` tempWeigh(p, 0.8) `` | W | the weight of that note | not stated |
| `` gs < 0.85 `` | W | the verdict's note line (0.85), and in whole.js its failure line (0.5) | not stated |

### `js/checks/colours.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` Math.abs(t[1]) > 0.3 `` | W | a piece near the face counts as warm or cool from 0.3. Note: at 0.35, the lean's own line, 57 of 800 outfits change their counts, none its verdict (AUDIT-2, item 4) | not stated |
| `` c.Lk < 0.45 \|\| c.C < 0.09 `` | W | a calm colour family: dark (OKLab lightness under 0.45) or muted (chroma under 0.09) | not stated |
| `` Math.abs(d - 180) <= 30 `` | W | opposite hues: 180° ± 30. Source: the scheme: Itten [27]. The same number again in js/suggest.js | not stated |
| `` cT[1] >= 0.03 && cB[1] >= 0.03 && hueDist(cT[2], cB[2]) <= 30 `` | W | one colour head to toe: top and trousers within 30° of hue. Note: every other family of hues is 35° (familyHue) | not stated |
| `` dETop < 10 `` | W | one colour head to toe: the same colour, or only the same hue | not stated |

### `js/checks/contrast.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` Math.max(dL, dE * 1.2) `` | W | the edge at the neck: copies the colour rule's 1.2 | “the larger of the lightness step and 1.2 × ΔE2000” |
| `` VC.deltaE2000(neckLab, skin) * 1.2 `` | W | the same, against the skin | not stated |
| `` c.id === 'step' && c.score < 0.85 `` | W | the verdict's note line (0.85), and in whole.js its failure line (0.5) | not stated |

### `js/checks/feet.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` lum(L.trousers.mean) + 8 `` | W | shoes lighter than the trousers by more than 8 L*. Source: the rule: Flusser [50, p. 190]; the 8 is Valet's own. The same number again in js/chart.js | “Shoes are the trousers' depth or darker” |
| `` .temperature <= 0.3 `` | W | a cool top, for light warm shoes | not stated |
| `` st > 0.4 && lum(L.shoes.mean) > 45 `` | W | light warm shoes: temperature over 0.4, L* over 45 | “light warm shoes clash with a cool top” |
| `` sc[1] < 0.025, trNeutral = tc[1] < 0.025 `` | W | a sock or trousers with no colour. Note: a third line for nearly grey, 0.025 (AUDIT-2, item 2) | not stated |
| `` dE >= 15 `` | W | socks taken from the shoes: they match the shoes and stand 15 from the trousers | not stated |
| `` lS > 82 && sc[1] < 0.025 `` | W | white socks: L* over 82, no colour | not stated |

### `js/checks/hat.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` dE < 6 `` | W | a hat band almost the hat's colour | not stated |

### `js/checks/lines.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` ds >= 35 `` | W | a strong light-dark step from trousers to shoes ends the leg line. **Open:** the page describes it without the number, and under the badge B (REGISTER-PENDING) | “A strong step from trousers to shoes makes them seem to end early” |
| `` main.length >= 3 `` | W | a tonal column needs all three: top, trousers and shoes | not stated |
| `` pc.faceClass === 'broad' ? 70 : pc.faceClass === 'long' ? 30 : null `` | W | a broad or a long face, as a percentile of face shape | “the 70th percentile” |
| `` fs >= 70 && cs.spread `` | W | the same line, for a wide spread | not stated |
| `` else if (fs >= 70) `` | W | the same line, for the other collars | not stated |
| `` !cs && fs >= 70 `` | W | the same line, in the note without a collar | not stated |
| `` fs <= 30 `` | W | the same line, for a long face | not stated |

### `js/checks/pattern.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` if (allPats.length && pats.length <= 2) `` | B | near the face, at most two patterns. Source: the writers named in section 11 [36, 37, 50] | “at most two patterns” |
| `` if (ratio < 1.8 && apart) `` | W | two patterns are at different scales from 1.8 times apart. Note: no number is stated on the page; the convention only says "different sizes" | not stated |
| `` else if (ratio < 1.8) `` | W | the same line, for patterns side by side | not stated |
| `` if (ratio < 1.8) add({ id: 'phip' `` | W | the same line, for a jacket over patterned trousers | not stated |
| `` onePats.length > 3 `` | W | more than three patterned pieces is busy | not stated |

### `js/checks/square.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` sq[0] > 88 && okc(L.square.mean)[1] < 0.03 `` | W | a white pocket square: L* over 88, OKLCH chroma under 0.03. Note: a second definition of white: whiteC is 0.02 (AUDIT-2, item 2) | not stated |
| `` c.id === 'sqmatch') && c.score < 0.85 `` | W | the verdict's note line (0.85), and in whole.js its failure line (0.5) | not stated |

### `js/checks/whole.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` Math.min(F.shirt, 4) `` | B | a dress shirt without a tie counts as smart, not business. Source: the owner's Style Guide [29] | not stated |
| `` F[k] >= 3 `` | W | a piece smart enough to need more than trainers | not stated |
| `` c.score >= 0.5; }) && cs.some(function (c) { return c.score < 0.85; }) `` | W | the verdict's note line (0.85), and in whole.js its failure line (0.5) | not stated |

### `js/suggest.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` [0, 0.15, 0.9, 1.5][t - 1] `` | W | the search's cost of a colour at the face, by its tier | not stated |
| `` l < 70) c += 0.3; `` | W | the search prefers a light shirt | not stated |
| `` l > 85) c += 0.2; `` | W | the search prefers a knit that is not white | not stated |
| `` l > 70) c += 0.4; `` | W | the search prefers a jacket that is not pale | not stated |
| `` !neutral) c += 0.15; `` | W | the search prefers a neutral jacket | not stated |
| `` (t === 4 ? 0.35 : 0) + (neutral ? 0 : 0.2) + (l > 85 ? 0.25 : 0) `` | W | the search prefers trousers neither vivid, nor coloured, nor white | not stated |
| `` SHOE_COLOURS.indexOf(name) < 0 ? 2 : 0) + (l > 55 && name !== 'White' ? 0.6 : 0) `` | W | the search prefers shoes in leather's colours, and not pale | not stated |
| `` (neutral ? 0 : 0.45) + (l > 75 ? 0.4 : 0) `` | W | the search prefers a neutral coat that is not pale | not stated |
| `` indexOf(name) < 0 ? 1.2 : 0 `` | W | the search prefers gloves in leather's colours | not stated |
| `` (neutral ? 0 : 0.3) + (l > 75 && kindId !== 'panama' && kindId !== 'boater' ? 0.4 : 0) `` | W | the search prefers a neutral hat that is not pale | not stated |
| `` g > bestGain + 0.05 `` | W | a gain in a check has to pass 0.05 to be the reason given | not stated |
| `` VC.hexToLab(res[i].hex)) > 6 `` | W | colours offered side by side are at least ΔE2000 6 apart | not stated |
| `` return c.score < 0.7; }); }; `` | W | the list judges a colour by every check under 0.7. Note: a third line between a note (0.85) and a failure (0.5): a check from 0.7 to 0.85 is a note in the verdict and no mark in the list (AUDIT-2, item 5) | not stated |
| `` (best[c.id] \|\| 0) + 0.05 `` | W | a colour is held to a check only when another does better by 0.05 | not stated |
| `` issues[0].score < 0.5 ? 'out' : 'care' `` | W | the verdict's failure line, in the colour list | not stated |
| `` return c.score < 0.85; }))]; `` | W | Keep this, fix the rest: the notes and failures weighed, the verdict's line | not stated |
| `` c.score < 0.85 && E.kindOf(c) !== 'context' `` | W | Keep this, fix the rest: the notes and failures that can free a repeat, the verdict's line | not stated |
| `` (c.score < 0.5 \|\| s.indexOf(keep) >= 0) `` | W | Keep this, fix the rest: a repeat that fails a rule is not kept, the verdict's failure line | not stated |
| `` return x.score < 0.5; }).length; `` | W | the same, for what stays wrong | not stated |
| `` fails: chk.filter(function (x) { return x.score < 0.5; }) `` | W | the same, for a suggestion | not stated |
| `` ref.probs.filter(function (x) { return x.score < 0.5; }) `` | W | the same, for what no colour mends | not stated |
| `` cost < now - 0.05 `` | W | Choose the best colours stops when a change saves less than 0.05 | not stated |
| `` const neutralTheme = ok[1] < 0.04 `` | W | the study's base colour is a neutral; copies the 0.04 of the colour rules | not stated |
| `` r.score < 0.85; }).sort `` | W | the verdict's note line, for the study's reason | not stated |
| `` c.dE < 30 && (neutralTheme \|\| c.C >= 0.03) && (neutralTheme \|\| hueDist(c.h, ok[2]) <= 40) `` | W | versions of a colour that suit you: within ΔE2000 30 and 40° of hue | not stated |
| `` c.dL >= 12 && c.dE >= 7 `` | W | a colour stands apart from the base: 12 L* and ΔE2000 7. Note: copies halvesL and nearTo as bare numbers | “at least about 12 L*” |
| `` !sep(c) \|\| c.C < 0.04 `` | W | a partner has some colour | not stated |
| `` if (d <= 35) `` | W | neighbours: within 35° of hue; copies familyHue | “within about 35° of hue” |
| `` Math.abs(d - 180) <= 30 `` | W | opposites: 180° ± 30 | not stated |
| `` c.C >= 0.08 && ok[1] >= 0.08 && hueDist(c.h, ok[2]) >= 60 && hueDist(c.h, ok[2]) <= 150 `` | W | two strong colours that compete: chroma 0.08, 60° to 150° apart | not stated |
| `` v.fails * 10 + penalty(checks) - (acc ? 0.15 : 0) `` | W | the order of the study's outfits: a failure outweighs everything, an accent helps a little | not stated |
| `` c < now - 0.1 `` | W | Keep this, fix the rest adds or takes off a piece only for a gain of 0.1 | not stated |
| `` c.score < 0.5 && (c.slots \|\| []).indexOf(keep) >= 0 `` | W | the failure line, for the piece kept | not stated |

### `js/dress.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` c.score >= 0.85 && !(c.id === 'pecho' `` | W | the verdict's note line: a passing check needs no fix | not stated |
| `` x.id === id && x.score < 0.85 `` | W | the collar for the light-dark step: the step must pass with it, the verdict's note line | not stated |
| `` Math.min(9, Math.round(pat.scale * 2.2 * 10) / 10) `` | W | a larger pattern to offer: 2.2 times, up to 9 cm | not stated |
| `` small: 1.5, medium: 4, large: 9 `` | W | a smaller pattern to offer, by the garment's limit | not stated |
| `` \|\| 1.5; `` | W | the same, when the garment gives no limit | not stated |
| `` ctx.a.contrast * 1.5 + 15 `` | W | the heavy bound for a quieter pattern's second colour. Note: copies bandHiFactor and bandHiAdd as bare numbers: a change of either would miss it. The engine has the function (ceilingFor), which gives no bound on a face that is not muted; this one always gives one | not stated |
| `` d >= 12 && d < hi * 0.85 `` | W | that colour stands 12 L* from the cloth and well inside the bound | not stated |

### `js/study.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` fails = checks.filter(function (x) { return x.score < 0.5; }) `` | W | the verdict's failure line, in the study | not stated |
| `` x.score >= 0.5 && x.score < 0.85 `` | W | the verdict's note line, in the study | not stated |
| `` worstCheck = checks.filter(function (x) { return x.score < 0.85; }) `` | W | the same, for its words | not stated |
| `` worstCheck.score >= 0.5 `` | W | the same, for its words | not stated |
| `` SAME_ON_CLOTH = 7 `` | A/W | colours shown as one swatch; copies stepOne. Source: the distance: CIEDE2000 [15]. Note: copies PARAMS.stepOne as a bare number | “within ΔE2000 7” |
| `` Math.abs(best.d) < 0.02 `` | W | the words of a season's change: which rule moved | not stated |

### `js/closet.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` c.score < 0.5 && E.kindOf(c) !== 'context' `` | W | the verdict's failure line, for a garment | not stated |

### `js/patterns.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` cm < 1) `` | B | a repeat under 1 cm reads as solid from a step away. Source: the owner's Outfit Check card [30] | “1 to 3 cm: small” |
| `` cm < 3) `` | B | small: 1 to 3 cm. Source: the owner's Outfit Check card [30] | “1 to 3 cm: small” |
| `` cm < 9) `` | B | medium: 3 to 9 cm. Source: the owner's Outfit Check card [30] | “3 to 9 cm: medium” |
| `` cm <= 15) `` | B | large: 9 to 15 cm; more is too large to wear. Source: the owner's Outfit Check card [30] | “9 to 15 cm: large” |
| `` COVER_MIN = 0.02, COVER_MAX = 0.9 `` | W | the share of a cloth its second colour can take | not stated |
| `` FINE_CPD = 10 `` | W | finer than 10 cycles per degree reads as texture | “these are Valet's working values” |
| `` FAINT = 0.05 `` | W | fainter than 5% contrast reads as texture | not stated |
| `` CHROMA_JND = 2.3 `` | A | a colour difference just seen: ΔE*ab 2.3. **Open:** the page calls it roughly the smallest difference most people notice and names no source; until one is found the letter is doubtful | “visible from about ΔE 2.3” |
| `` CHROMA_FAINT = 5 `` | W | a colour difference seen but faint | not stated |
| `` Math.max(Ym, 1e-4) `` | W | keeps a black cloth from dividing by nothing | not stated |
| `` CAM_MM_PER_PX = 0.66, CAM_MIN_PX = 4, CAM_STRENGTH = 0.06 `` | W | a pattern shimmers on a video call: millimetres per pixel at 720p, pixels per repeat, strength. Source: the sampling limit is A; the framing (84 cm over 1,280 pixels) is assumed. **Open:** the code comment letters them B; they are W | not stated |

### `js/vision.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` LUX = 300, DAYLIGHT_LUX = 5000, FIELD_CM = 40 `` | W | the viewing conditions: a lit room, an overcast day, 40 cm of cloth. **Open:** the code comment letters them B; they are W | “300 lux, a 40 cm field” |
| `` { m: 1, label `` | W | the near distance, talking: 1 m | “1 m (talking)” |
| `` { m: 3, label `` | W | the middle distance, across a room: 3 m | “3 m (across a room)” |
| `` { m: 10, label `` | W | the far distance, across a street: 10 m | “10 m (across a street” |
| `` m >= 10 ? DAYLIGHT_LUX `` | W | 10 m is seen outdoors | not stated |
| `` CHROMA_HALF = 5 `` | W | colour detail is half gone at 5 cycles per degree. Source: the limit (11 to 12 cycles per degree): Mullen 1985 [9]; the shape is an approximation. **Open:** the code comment letters it B; it is W | not stated |

### `js/proportion.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` h >= 185 \|\| sh >= 48 `` | W | a large frame, by height or shoulders. Note: copies frameTall and frameBroad as bare numbers | not stated |
| `` h < 170) \|\| (sh && sh < 43) `` | W | a small frame, by height or shoulders. Note: copies frameShort and frameNarrow as bare numbers | not stated |

### `js/outfit.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` size: 38 `` | W | a new outfit's watch: 38 mm | not stated |
| `` stone: 'none', size: 15 `` | W | a new outfit's cufflinks: 15 mm | not stated |
| `` size: 45 `` | W | a new outfit's tie bar: 45 mm | not stated |
| `` size: 12 `` | W | a new outfit's ring: 12 mm | not stated |

### `js/fit.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` const IN = 2.54 `` | A | centimetres in an inch. Source: a definition | not stated |
| `` return !wrist ? [36, 40] `` | B | a watch with no wrist measured: 36 to 40 mm. Source: the range the watch and menswear press gives. The same number again in js/engine.js | not stated |
| `` wrist < 15.5 ? [34, 38] : wrist < 17 ? [36, 40] : wrist < 18.5 ? [38, 42] : [40, 44] `` | B | the watch case for a wrist. Source: the range the watch and menswear press gives. Note: copies watchByWrist as bare numbers | “from 34–38 mm under 15.5 cm up to 40–44 mm over 18.5 cm” |

### `js/chart.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` [15, 100] `` | W | the zone drawn with no profile; copies columnL | not stated |
| `` a.band[0] : 12, hi = a ? a.band[1] : 70 `` | W | the band used with no profile | not stated |
| `` dE * 1.2) `` | W | the edge at the neck; copies the colour rule's 1.2 | not stated |
| `` E.PARAMS.stepOne : 7 `` | W | a fallback for stepOne | not stated |
| `` nearFrom: 1.5, nearTo: 7, halvesL: 12 `` | W | fallbacks for three thresholds | not stated |
| `` by.trousers.L + 8 `` | W | shoes lighter than the trousers; copies the check's 8 | not stated |

### `js/ui/you.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` 57 + t.dh `` | W | the hue the named skin tones are built on. Note: copies neutralHue as a bare number | not stated |
| `` lean < -0.35 ? 'pink' : lean > 0.35 ? 'golden' `` | W | the word for a skin's undertone | not stated |

### `js/ui/palette.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` L >= 55 \|\| !o.jacket `` | W | a studied colour becomes the shirt when light, the jacket when dark | not stated |

### `js/checks/collar.js`

| Code | Letter | What it is | How it works |
|---|---|---|---|
| `` c.id === 'formal') && c.score < 0.85 `` | W | the verdict's note line (0.85), and in whole.js its failure line (0.5) | not stated |

## Tables and whole passages, each under one letter

| From, and to | Letter | What it is | How it works |
|---|---|---|---|
| `js/colour.js`: `` c /= 255; `` … `` [-0.0085287, 0.0400428, 0.9684867]]; `` | A | the definitions of sRGB, CIELAB (D65), OKLab, CIEDE2000 and the Bradford adaptation, with their printed constants. Source: IEC 61966-2-1; CIE; Ottosson 2020; Sharma, Wu and Dalal 2005 [15]; Bradford (Lam 1985) |  |
| `js/vision.js`: `` function pupil `` … `` (Nmax * Nmax), -0.5); `` | A | Barten's model of contrast sensitivity, with its parameters. Source: Barten 1999 [10]; parameters from ITU-R BT.2246 |  |
| `js/patterns.js`: `` const TYPES = [ `` … `` use: 'jackets, trousers, coats, scarves' } ]; `` | W | each pattern's usual repeat, its smallest and largest, and the share of its second colour. Note: the shares are measured from Valet's own drawings; the repeats "follow common cloth", with no source named |  |
| `js/patterns.js`: `` const SPECTRA = { `` … `` const byId = {}; `` | A | the Fourier spectra of the drawings. Source: measured in a browser from Valet's own drawings |  |
| `js/patterns.js`: `` return 0.2126 * l[0] `` … `` 0.0722 * l[2]; } `` | A | relative luminance. Source: IEC 61966-2-1 |  |
| `js/body.js`: `` const PCT = [ `` … `` const UNC `` | A | percentiles of the measurements. Source: ANSUR II, 2012. Population: 4,082 men of the US Army |  |
| `js/body.js`: `` const UNC = { `` … `` faceLength: 0.4 }; `` | W | how far a measurement taken at home can be off. Note: no source is named |  |
| `js/body.js`: `` const GARMENT = { `` … `` inseam: 3 }; `` | W | from a garment that fits to the body in it. Note: the ease of the shop check's own rules |  |
| `js/body.js`: `` r.faceShape - u > at(70) `` … `` 'middle'; `` | W | a broad or long face, after the tape's error. Note: copies the percentiles 70 and 30 of js/checks/lines.js |  |
| `js/body.js`: `` function words(p) { `` … `` if (p < 90) return 'above the middle'; `` | W | the words for a percentile |  |
| `js/garments.js`: `` const POSITIONS = [ `` … `` const CLOTH_PATS `` | B | each garment's and cloth's step from casual (1) to business (5), and how shiny a cloth is. Source: the owner's Style Guide [29], Flusser and the menswear press named in section 10. **Open:** the order of the common pieces is sourced, not each garment's own step: those with no source are W |  |
| `js/garments.js`: `` const COLLARS = [ `` … `` const collarBy `` | B | the highest step a collar allows. Source: Gentleman's Gazette [78, 79] |  |
| `js/garments.js`: `` const OCCASIONS = [ `` … `` const SLOTS `` | B | the steps each occasion takes. Source: the owner's Style Guide [29]. Note: as the garments' steps |  |
| `js/fit.js`: `` lo: rr(arm - 1.9) `` … `` pct: null `` | B | the jacket sleeve: 1.3 to 1.9 cm of cuff. Source: Flusser [50, pp. 44, 59] |  |
| `js/fit.js`: `` const COLLARS = [[37 `` … `` \|\| COLLARS[COLLARS.length - 1]; `` | B | shirt collar sizes, and the finger's room (1.25 cm). Source: [55, 56]; Flusser [50, p. 135] |  |
| `js/fit.js`: `` h < 173 ? { id: 'S' `` … `` name: 'Long' } `` | B | a suit's length letter by height. Source: shop size charts; not traced to a page. **Open:** no source is named for 173, 183 and 191 cm |  |
| `js/fit.js`: `` const cb = m.shoulder `` … `` ['47–50', '12–14']; `` | B | sizes from measurements. Source: shop size charts [52, 53, 54, 72]. Note: the size systems themselves are definitions (A) |  |
| `js/fit.js`: `` inch(m.head) / Math.PI `` … `` Math.round(m.foot * 10) `` | A | hat and shoe sizes. Source: the definitions of the size systems, section 15. Note: the last 1.5 cm longer than the foot is a makers' convention (B) |  |
| `js/fit.js`: `` const CHECKS = { `` … `` const REF_TOL = { around: 2, length: 1.5 }; `` | W | the shop check: the ease of each cut, and the ranges and tolerances of each length. Source: the jacket's chest 10 to 18 cm: [53, 54]; the rest is Valet's own. **Open:** the code comments call them working values and letter them B, and so do the page's badges; by the definitions they are W |  |
| `js/fit.js`: `` if (v0 > 250) `` … `` \|\| 1.5; `` | W | the shop check: what cannot be a garment (250 cm), what was measured flat (under 0.7 of the body), and the tape's error |  |
| `js/fit.js`: `` const LABELS = { `` … `` function checkLabel `` | B | what a size on a label is in centimetres. Source: the size systems and shops' charts [52, 72] |  |
| `js/fit.js`: `` function checkLabel `` … `` const MAX_SIZES `` | W | how far a label may be from the body. Note: no source is named |  |
| `js/fit.js`: `` c > 0 && c <= 250 `` … `` Math.abs(step - nom) > 1.5 `` | W | the check of a size chart. Note: the page gives the 1.5 cm |  |
| `js/proportion.js`: `` const PERIODS = { `` … `` function frameSize `` | B | each period's proportions. Source: the trade papers and books of the time (section 13, #p-period-sources), with pages in the code. **Open:** the code marks several figures "unsourced" or "direction only" (the 1940s' length after the war, the 1950s' and 1960s' waistband, the 1960s' jacket length, all of the 1970s): those are W |  |
| `js/proportion.js`: `` const unc = function `` … `` function describe `` | W | the targets: how build and tape move them. Source: the rules: Flusser [50, pp. 37-61, 123-125]; most of the centimetres are Valet's own. **Open:** the page's passages have the badge B; rule by rule the letter is B or W, not sorted here |  |
| `js/proportion.js`: `` B.percentile('arm', arm) `` … `` : [1.3, 1.9]; `` | B | shirt cuff below the sleeve, by the length of the arm. Source: Flusser [50, pp. 44, 59]. Note: the percentiles 30 and 70 are Valet's own |  |
| `js/data.js`: `` { id: 'veryfair' `` … `` word: 'warm', dh: 7 } `` | W | the skin ladder: lightness and chroma of each word, and the hue of each undertone. Note: the ladder's source is given in section 2 |  |
| `js/data.js`: `` { id: 'l1' `` … `` kC: 1.3, dh: 5 } `` | W | the hair ladder, and the tones ash and golden. Note: the ladder follows the trade's ten levels; the colours are Valet's own |  |
| `js/rules.js`: `` const RULES = { `` … the end | W | how much each rule weighs when outfits are compared. Note: the page explains the comparison, not the weights |  |
