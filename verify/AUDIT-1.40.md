<!--
SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Audit of earlier fixes, on Valet 1.40

13 December 2026. These are findings only: nothing here changes Valet's behaviour. The audit was run on the 1.40 working tree, before 1.40 was committed. "The grid" means the 288 skins of `verify/skins.js` (60 skin words and 228 photos) × the 82 library colours, which gives 23,616 pairs. "Your profile" is the owner's saved profile, read at run time and never copied into the repository.

Every number below comes from a script in `verify/`. The commands are given under each item. Timings are Node on this machine (AMD Ryzen AI 5 340), not a browser.

---

## Corrections to earlier statements

Each correction says what was claimed, where, what is true, and what is affected.

| # | Earlier statement | Where | Correction | Status |
|---|---|---|---|---|
| C1 | "Vivid trousers count as a statement **again**; outfit 543 goes from One fix away to Start again" | Draft 1.40 commit message | Outfit 543's Tomato trousers are tier 2 at the demo face, so they were never counted before 1.40. Until 1.39, only tier-4 trousers counted. Say instead: "vivid trousers count as a statement (until 1.39 only tier-4 trousers did)". | Fixed in the 1.40 commit message |
| C2 | `photoSkinErr` 7.6 described as a **mean** error | My audit report (item 4); the `js/rules.js` comment does not say mean or median | Niakan et al. 2025, Table 1 (p. 606): 7.59 and 7.65 are **medians**. Interquartile ranges are 5.36–10.20 and 5.57–10.26; maxima 12.26 and 12.80. Only the CIELAB values carry a mean ± SD (9.46 ± 3.01). | Wording, item 4 |
| C3 | The abstract leaves "relative trueness" undefined, so it might be a white-paper-like correction | My audit report (item 4) | The full text (p. 604) defines it: for each of the 1,225 pairs of participants, the gap between the difference the spectrophotometer measures and the one the app measures. **It is not a reference correction**, so it does not correspond to Valet's white-paper correction. | Settled |
| C4 | Each figure describes "a phone photo" | `js/rules.js` comment; the page, §2 | Each participant's value is the **average of three photos** (p. 603–604). One photo errs a little more: the spread between repeats, MCDM, was 1.34 and 0.96 (Table 1). The set-up was a chin holder, a COCO lux ring light, 20 cm from the face, a white wall, a Samsung Galaxy M21, ISO 100, auto white balance and exposure −0.4, with no white reference. | Wording, item 4 |
| C5 | "p. 602 is only the article's first page" | My audit report (item 4) | The values do appear on p. 602, in the abstract, and the set-up the page cites is on p. 603, as the page says. The primary source of the values is Table 1 on p. 606, which the page should cite. | Wording, item 4 |
| C6 | "About half of its edge points round to just outside the range" | `verify/README.md`, "Which points are in the range" | Measured over every point Valet scores (fixed, contrast turns and aimed), rounding puts **46% of photo points and 64% of word points** outside the range. | README, item 3 |
| C7 | Closeness "is worst where the range comes nearest the colour and best where it is farthest", so the aimed points catch it | The page, `#c-skin-points`; comment above `aimedPoints` in `js/engine.js` | That is not true across the white exception. A light neutral 5 L\* or more above the skin keeps merge at 0.6 or above (1 at 15 L\* above), so a point farther away, where the skin is lighter, can be worse. This accounts for 12 of the 41 misses. Separately, the "farthest" search often stops at a local optimum, which accounts for 18 of the 41 (item 2). | Wording and code, item 2 |
| C10 | The 41 misses split 22 (failed farthest search), 12 (white exception), 7 (precision); gaps of 1.5–3 ΔE2000 | My audit report (item 2) | Recounted: **18, 12 and 11**. The 6 very-fair-word best-tier pairs differ by only 0.1–0.3 ΔE2000, so they belong to precision. The failed searches fall short by **1.0–5.5 ΔE2000**. | Corrected here |
| C8 | "Catching them all would mean searching the range exhaustively for each colour, which is too slow for the page" | The page, `#c-skin-points` | The range is a finite set of hex colours. A skin word has **571** (your profile), all scored with 82 colours in **0.1 s**. A photo (the demo) has **51,738**, scored in **9 s**. Exhaustive checking is affordable for words, and for photos in a background worker. | Wording, item 2 |
| C9 | The page's miss rate, "about 1 skin and colour in 350" | The page, `#c-skin-points` | Still true on 1.40: 68 of 23,616 (1 in 347), the same as 1.38. Of these, 27 are within 0.005 of a tier threshold and **41 are substantive**. | No change |
| C11 | Items 2 and 3, and C6, C8 and C9, judge "in the range" by a hex colour's own value: in when its value lies within the radius (a photo) or the rectangle (a word) | This audit (items 2b, 2c and 3; C6, C8, C9); `verify/README.md` | Since 1.41 the range is every hex colour some skin in it would be entered as: a hex colour is in when its **cell** (the sRGB values that round to it) reaches into the range, and a skin beyond the gamut counts as the colour it is clipped to (`js/engine.js`, `exactSkin`; `verify/skinall.js`). Under that definition: **none of 1.40's points lies outside the range**: 0 of the 12,099 word points scored and 0 of the 45,744 photo points that item 3 counted (on the grid 2,075 and 41,492 distinct hex colours, 0 outside) (`verify/rangepoints-cells.js`). A point in the range lies in the cell of the hex colour it rounds to, so that cell reaches the range; a point beyond the gamut is entered as the colour it is clipped to, which the definition counts too. So the 46% and 64% of item 3 and C6 measured the old definition, not points outside the range, and **"rounded inward, 120 of 3,228 marks go" no longer holds**: all 120 marks rounding inward took away on 1.40 (30 word, 90 photo) are kept by 1.41's whole range, so they were due. The range sizes of item 2b and C8 were counted the old way: under the new definition your profile has **582** hex colours (571) and the demo **60,934** (51,738). The pair counts **607 → 68** (`verify/README.md`; 1.37 and 1.38) and C9's 68 of 23,616 on 1.40, with the 41 substantive misses of item 2c, compare Valet with dense points kept under the old definition; against the whole range under the new one, 1.40 gives another worst or best tier in **419 of 23,616** pairs, about 1 in 56 (1.41's commit and How it works). Item 3's totals count the grid and the two named profiles together: 12,099 word points are the grid's 11,892 and your profile's 207, and 45,744 photo points the grid's 45,552 and the demo's 192 (a first draft of this correction gave the grid's figures alone as if they were the totals). The engine is not the cause: `js/`, `tests/load.js` and `verify/skins.js` are the same at the tag `v1.40` and at this audit's commit, and counted profile by profile the 228 grid photos and the demo score the same number of points on 1.40 and on 1.41 (the points that stand in until a photo's range is judged whole), each counted two ways, by item 3's counter and by `rangepoints-cells.js`'s, which agree on all 290 profiles. | Item 3, C6, C8 and C9 corrected here and in `verify/README.md`; Valet fixed in 1.41 |

---

## 1. Tier 4 when vividness alone fails the colour

**The question.** Would the rule "tier 4 when the score with every other rule set to pass is still under tier 2, or chroma's own score is under the floor" differ from 1.39, and do P5 and P7 hold under it?

**The argument.** With contrast, merge and temperature at 1 and no penalties, the score is 0.3 + 0.2 + 0.25 + 0.25 × chroma, which is at least 0.75. Tier 2 starts at 0.62, so the first clause can never fire, and the rule reduces to "chroma under `tier2Floor`", which is 1.39's rule. P5 (redness) and P7 (confirmed lean) depend only on what reaches `tierOf`, which is unchanged, so they hold as on 1.39. The first clause would come alive only if `tier2Score` were raised above 1 − `colourWeights.chroma` = 0.75.

**The test.** `verify/tier4alone.js` compiles `js/engine.js` in memory with the rule swapped in (`verify/tier4alone-preload.js`). It compares 13 tier and mark fields against Valet as it is, then runs `tests/consistency.js` under the swapped rule.

```bash
node verify/tier4alone.js --profile path/to/profile.json
```

- 23,780 pairs (the grid, the demo and your profile): **0 tiers or marks differ**.
- `tests/consistency.js`: all 14 properties hold, P5 and P7 among them.
- **A check that the test bites:** with `tier2Score` at 0.9, the swapped rule gives 1,584 tier-4 pairs against 864, so the preload is in effect.

**Fix:** none needed. **What a change would do:** nothing at the current values.

---

## 2. The skin's range

### 2a. How fast each rule moves with the skin

`verify/skinslope.js` reads each point without rounding it to a hex colour, so it measures the rules' own slope. It takes random points inside each of the 288 ranges and scores a small step in a random direction. Any change that doesn't shrink with the step is bisected to 1e-6 ΔE2000 and counted as a jump.

```bash
node verify/skinslope.js --bases 200 --step 0.05
node verify/skinslope.js --bases 200 --step 0.01
```

This makes about 4.7 million samples per run.

| Rule | Largest change per ΔE2000 of skin | From the code |
|---|---|---|
| contrast | 0.382 (White on a deep-brown skin word) | The slope of `falloff` is 1/20 per L\*, applied to the step over the ceiling, and the ceiling moves with the face's contrast |
| merge | 0.154 (Mint on a pale photo skin) | 1/(`mergeTo` − `mergeFrom`) = 0.1 per unit of colour-to-skin ΔE2000. CIEDE2000 isn't a true distance, so one ΔE2000 of skin can move that distance by up to about 1.5. |
| weighted score | 0.115 | |
| temperature, chroma, redness | 0 | The lean and the colouring's chroma don't depend on the skin's point |

**Jumps, which no spacing can bound:**

| Where | Rule | Samples | Size | Cause |
|---|---|---|---|---|
| Simultaneous contrast | score, and the `sim` note | 366 | up to 0.4 in `sim`, 0.12 in the score | Fixed thresholds on the skin's a\*, b\* and L\* (`scoreColour`, step 5) |
| White exception | merge, weakest | 10 | up to 0.6 | `whiteAboveL` (5) and `columnL` (15) above the skin |
| CIEDE2000 | merge, contrast | a few | up to about 0.035 | CIEDE2000's own hue discontinuity near opposite hues, for near-neutral colours |

### 2b. The sampling that finds the worst and best tier within a tolerance

If every point of the range lies within *r* (ΔE2000) of a sample, the true extreme of a rule lies within *S* · *r* of the sampled one, where *S* is the slope. The tiers are drawn on the score and on the weakest rule, so the worst and best tier found are exact unless the true extreme lies within *t* of a tier line, where

*r* = min(*t* / *S*\_score, *t* / *S*\_weakest), with *S*\_score = 0.153 and *S*\_weakest = 0.509 (the measured slopes plus a third).

`verify/skinspacing.js` converts this into points and times it:

```bash
node verify/skinspacing.js --profile path/to/profile.json
```

| Tolerance *t* | Covering radius (ΔE2000) | Your profile (word): points, time | Demo (photo): points, time |
|---|---|---|---|
| 0.005 | 0.0098 | 280,236; 78 s | 3.2 billion; about 15 days |
| 0.02 | 0.039 | 17,934; 5.0 s | 50 million; 5.6 h |
| 0.05 | 0.098 | 2,960; 0.8 s | 3.2 million; 21 min |
| 0.1 | 0.196 | 798; 0.2 s | 403,112; 3 min |

**Today, for comparison:** the Palette as Valet scores it takes 16 ms on your profile and 78 ms on the demo. Scoring one point with all 82 colours costs 0.28 ms on your profile and 0.40 ms on the demo.

**Exhaustive checking** (a scratch script, not in `verify/`) does better than any fine spacing. Below the rounding of a colour value (a median 0.23 ΔE2000), the range is finite:
- your profile: 571 hex colours, 0.1 s;
- the demo: 51,738 hex colours, 9 s.

(Counted by each hex colour's own value. Counted by its cell, as Valet does since 1.41, they are 582 and 60,934: C11.)

This is exact, needs no tolerance, and also covers the jumps.

**Two caveats.** The photo point counts treat the solid as an ellipsoid, so they are approximate. The jumps listed in 2a are not covered by any spacing.

### 2c. The 41 substantive misses on 1.40

```bash
node verify/skinrange.js --json skinrange.json
```

This takes about 1 minute. (Its dense points are kept by the old definition of the range, a hex colour's own value: C11.) It finds 68 pairs that differ, of which 27 are within 0.005 of a tier threshold, leaving 41. By rule: merge 40, contrast 1. Each was diagnosed by scoring Valet's own points, the aimed ones included, against the dense point that differs.

| Cause | Pairs | Which | Where in the range | Why the aimed points missed |
|---|---|---|---|---|
| A. The "farthest" search stops at a local optimum | 18 | Best tier, pale photo skins L 84–92: Ivory, Sand, Stone, Beige, Oatmeal, Greige, Light grey | On the surface (ΔE2000 7.25–7.57), away from the colour (cos −0.18 to −0.91) | The aimed "farthest" point lies 1.0–5.5 ΔE2000 nearer the colour than the dense point. Example: Beige on #fee3d0 has 14.67 aimed against 17.48 dense. Valet's fixed points did better than the aimed one in every case. |
| B. The white exception switches off | 12 | Worst tier: Ice blue on L 80 photos (6), Graphite on L 24 photos (4), White on an L 72 photo (2) | On the surface, toward the colour (cos 0.73–0.92), where the skin is lighter | The aimed "nearest" point keeps the exception (merge 0.6, or 1). The worse point is farther from the colour but less than 5 L\* (or 15 L\*) below it, so merge drops to 0.38–0.67. |
| C. Precision and rounding | 11 | Oatmeal, Beige and Sand on very fair words (best); Cognac on very deep words and Camel on an L 44 photo (worst); Ink on a tan/golden word (worst, contrast) | Between 0.1 and 0.3 ΔE2000 from Valet's point | At tier 2's floor, the search precision and the rounding to a hex colour decide it. Ink's case is the contrast ceiling at a corner of the word rectangle, where the contrast turns are sampled only along lightness. |

**A principled fix,** not yet prototyped:
1. **Words:** score every hex colour in the rectangle. This is exact and cheap, and it removes items 2 and 3 for words.
2. **Photos, one of two ways:**
   - **(a)** Search for the farthest and nearest points from several starting points. Add points at the white exception's two lightness steps (skin L = colour L − 5 and − 15) and at the simultaneous-contrast thresholds.
   - **(b)** Score every hex colour in a background worker.

**What it would change:** up to these 41 grid pairs. Best-tier gains soften notes in the Dresser; worst-tier losses add "depends on your exact skin" marks. Both are bounded by the pair counts above. The effect on the demo and your profile is not measured yet.

---

## 3. Valet's range points after rounding

`verify/rangepoints.js` compiles the engine in memory with a hook where a point of the range is read (`verify/rangepoints-preload.js`). It runs in three modes:
- as Valet is;
- **drop:** a point that rounds outside the range is read as the skin itself;
- **inward:** the point backs off toward the reading in 1% steps until it rounds inside, which is what `verify/skinrange.js` does for its dense points.

```bash
node verify/rangepoints.js --profile path/to/profile.json
```

This takes about 40 seconds.

- **Points scored:**
  - photo: 45,744, of which 21,058 (46.0%) lie outside once rounded;
  - word: 12,099, of which 7,776 (64.3%) lie outside.
- **Rounding inward:** 28,471 points are backed off inside. 200 are still outside half-way and are read as the skin itself.

| | "Depends on your exact skin" on the grid (of 3,228) | Any exact-skin mark changed | Demo | Your profile |
|---|---|---|---|---|
| Drop | −626 (158 word, 468 photo) | 673 | White, Tan, Taupe, Duck egg | Camel, Mushroom, Dusty pink |
| **Inward** | **−120** (30 word, 90 photo), +0 | 134 | Duck egg: a move within the face (2 → 1) | none |

**The figure that answers "only because of them" is the inward one: 120.** Dropping overstates it, because in 506 of its 626 cases a point just inside the range gives the same mark.

**Fix:** round inward. If the words go exhaustive (2c, step 1), every word point is a hex colour inside the range by construction.

**Corrected (C11):** this item judged a point outside the range by its hex colour's own value. Under the definition since 1.41, a hex colour whose cell reaches into the range, none of 1.40's points lies outside it, and all 120 marks rounding inward took away are due: 1.41's whole range keeps every one. The fix below is withdrawn; 1.41 judged the whole range instead.

**What it would change:**
- 120 grid marks lost, none gained;
- one mark on the demo (Duck egg's move within the face);
- nothing on your profile.

---

## 4. `photoSkinErr` (Niakan et al. 2025)

Niakan S, Safi M, Younespour S, Khoshtarkib S. "Comparative analysis of smartphone colorimeter apps and spectrophotometry for measuring forehead skin color in maxillofacial prosthesis fabrication." *J Prosthodont.* 2025;34(6):602–608. doi:10.1111/jopr.13970. PMID 39627966. Read in full from the owner's copy.

- **Sample** (p. 603):
  - 50 participants: 26 men, 24 women, median age 23 (21–45), no exclusion by skin type;
  - forehead skin;
  - 3 photos each (150 in all), each person's value the average of the three;
  - a 500 × 500 pixel patch.
- **Reference:** a HunterLab MiniScan EZ 4500L, 45°/0°, D65 with a 10° observer.
- **Apps:** Color Grab and Color Picker, on a Samsung Galaxy M21.
- **Set-up:** a chin holder, the COCO lux ring light, 20 cm away, a white wall, ISO 100, auto white balance, exposure −0.4, no white reference.
- **Definitions** (p. 604, after Seghi et al. 1989):
  - **Absolute trueness:** for each person, the ΔE between the reference and the mean of the app's readings, in CIELAB and in CIEDE2000 (kL = kC = kH = 1).
  - **Relative trueness:** for each of the 1,225 pairs of people, |ΔE\_reference − ΔE\_app|. This is the error in measuring a difference between people, not a reference correction (C3).
- **Results** (Table 1, p. 606), as median (25th–75th percentile; min–max):

| | Color Grab | Color Picker |
|---|---|---|
| Absolute, CIEDE2000 | 7.59 (5.36–10.20; 2.29–12.26) | 7.65 (5.57–10.26; 2.37–12.80) |
| Relative, CIEDE2000 | 3.79 (1.77–6.70; 0.01–19.68) | 3.70 (1.70–6.39; 0.02–18.65) |
| Absolute, CIELAB (mean ± SD) | 9.46 ± 3.01 | 9.45 ± 3.04 |
| Precision (MCDM), CIEDE2000 | 1.34 | 0.96 |

- **Thresholds the paper uses** (p. 606): ΔE 0.8–1.6 to notice a difference and 1.8–4.4 to accept one, from Leow 2006 and Paravina 2009.

**Does "relative" correspond to Valet's white-paper correction?** No (C3). Every photo shared one light and one set of settings, so an offset common to all photos drops out of a difference. At most, 3.7 shows what remains when a photo's colour cast is the same for everyone. It is not a test of white paper, so the page's "no study has tested how much it helps" stays true.

**Proposed letter: A/W.** The 7.6 is measured (A), but in a best-case laboratory set-up, with three photos averaged. Using a **median** as the radius of "your exact skin" covers only about half of the readings, and that choice is Valet's own (W).

**Proposed value: keep 7.6 until a replay is done.** The replay would run the 75th percentile, 10.2 (Color Grab's upper quartile; Color Picker's is 10.26), and count the "depends" marks and notes it adds on the grid, the demo and your profile, as for `trouserLoudC`. Don't change anything yet.

**Wording to fix when it is changed:**
- **`js/rules.js`:** "a phone photo's median absolute skin error, ΔE2000, three photos averaged, in a laboratory set-up (Niakan et al. 2025, p. 606, Table 1)".
- **The page's ref-93:** add "(medians)" and say that the 3.7 is an error on differences between people, not a correction against a reference.
- **The page, §2:** "phone apps were off by about ΔE2000 7.6" becomes "by a median of ΔE2000 7.6, a quarter of them by more than 10".

---

## 5. Outfit 543

This is regression outfit 543, on the demo profile, for a casual occasion.

**The pieces:**

| Piece | Kind | Colour | Pattern | Tier at the face |
|---|---|---|---|---|
| shirt | t-shirt | Rose | solid | 3 |
| scarf | scarf | Anthracite | tartan, 16.78 cm repeat, with Olive | 1 |
| knit | crew neck | Emerald | solid | 2 |
| trousers | trousers | Tomato | birdseye 0.23 with Heather (mean #d35145, OKLCH C 0.167) | 2 |
| shoes | chukka | Royal blue | solid | 2 |
| gloves | knit | Charcoal | solid | 1 |

**Every note,** as score, check and what it says:
- 0.6 **face**: the Rose t-shirt is tier 3, too close to the skin. It is softened to a note because it suits somewhere in the range.
- 1 **step**: the t-shirt against the scarf, 41 L\* apart, frames the face.
- 1 **ocontrast**: the outfit spans 49 L\*, in keeping with the colouring.
- 1 **frame**: the scarf frames the face.
- 0.6 **harmony**: 4 colour families.
- 0.8 **halves**: the knit and the trousers are 7 L\* apart.
- 0.7 **bold**: vivid trousers (new in 1.40).
- 0.9 **echo** (advice): nothing near the face echoes the hair or eyes.
- 0.6 **budget**: statements are the Emerald knit (tier 2) and the Tomato trousers (vivid). New in 1.40.
- 1 **pcount**: one visible pattern.
- 0.9 **pecho**: the scarf's olive appears nowhere else.
- **0.3 psize**: the scarf's repeat is over 15 cm. **Failure.**
- 1 **sheen**.
- 1 **formal**.
- 1 **occasion**.
- 0.55 **season**: linen with cashmere.
- **0.45 clash**: colours that fight. **Failure.**
- 1 **asize**.

**Why "colours that fight" fails it.** The clash check (`js/checks/whole.js`) counts four colour notes: face, temperature, colour families and statements. Three of them are noted here (face 0.6, harmony 0.6, budget 0.6), which reaches `clashNotes` = 3.

**Does the softened face note count?** Yes. The check leaves out only `depOnly` notes, for colours that pass as read but depend on a test or on the exact skin. The Rose t-shirt fails as read (tier 3), and it is merely softened because it suits elsewhere in the range, so it counts. That matches the code's comment.

**The verdict.** Two failures (psize and clash) give "Start again". In 1.39 the statement note wasn't there: the Tomato trousers are tier 2, so they never counted. That left 2 colour notes, no clash and 1 failure, so "One fix away" (see C1).

**Fix:** none. The verdict follows the rules as written, and the outfit does have four strong colours competing.

---

## 6. `check_grid.py`

```bash
verify/.venv/bin/python verify/check_grid.py
```

- **Time:** 6 min 4 s here (402 s of CPU, 119 MB). It ran 1,279,692 points: 0 disagreements and 0 rounding ties.
- **If `verify/.venv` is missing:**

```bash
python3 -m venv verify/.venv && verify/.venv/bin/pip install -r verify/requirements.txt
```

---

## Files added by this audit

All of these change nothing in Valet. The two preloads change the engine only in memory, for the script that loads them.

| File | What it does |
|---|---|
| `verify/tier4alone.js`, `verify/tier4alone-preload.js` | Item 1 |
| `verify/skinslope.js` | Item 2a |
| `verify/skinspacing.js` | Item 2b |
| `verify/rangepoints.js`, `verify/rangepoints-preload.js` | Item 3 |
| `verify/rangepoints-cells.js` | C11, added after 1.41: 1.40's points under the range's definition since 1.41 |
| `verify/AUDIT-1.40.md` | This log |

**Not yet done:**
- the exhaustive check of 2b as a script in `verify/` (done in 1.41: `verify/skinall.js`);
- the replay of `photoSkinErr` at 10.2;
- any of the proposed fixes.
