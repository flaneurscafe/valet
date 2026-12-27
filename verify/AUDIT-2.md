<!--
SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# The second audit, on Valet 1.55

27 December 2026. Findings only: nothing here changes Valet. Thirteen questions were set beforehand; each has a finding, a fix on principle, and what the fix would change.

What the counts mean:

- **The grid** is the 288 skins of `verify/skins.js` × 82 library colours: 23,616 pairs. **Outfits** come from the generator of `tests/regression.js`, on the demo's face unless another is named. Its 800 are mostly impossible to wear (686 are "Not possible as set": a tie bar without a tie, say), so their verdict seldom moves whatever changes. **Wearable outfits** are 800 of the same generator that can be worn. "Counts" are outfits whose number of notes or failures changes; "titles" are outfits whose verdict changes.
- **The owner's profile** was read while the scripts ran, and only counts were kept.
- The effect on the Palette's other parts was not measured for the changes below. Where a change moves no grid pair, no colour of the Palette changes tier on those skins.
- The measuring scripts are working files and are not in this repository.
- The audit was done twice: once by the main pass, once by a separate agent that had the questions and the code and not the first results. "What only one pass found" is at the end, and what the second found was measured again before it was let in.

---

## Corrections to earlier statements

| # | Earlier statement | Where | Correction |
|---|---|---|---|
| D1 | A working value (W) is "written down in one place in the code" | How it works, the legend of the badges | Not true for all of them. `verify/register.json` lists 200 numbers that stand bare in the code beside the 72 of `PARAMS`, and 17 of them repeat a `PARAMS` threshold as a number of their own (item 4). |
| D2 | `PARAMS` holds "the numbers How it works states, in one place" | `js/rules.js`, the comment above it | 36 of the bare numbers are stated on the page and stand elsewhere, and 16 of the 72 in `PARAMS` are not stated on the page. |
| D3 | Working values called "(B)" | Comments in `js/engine.js` (lines 52, 102, 121, 819), `js/checks/contrast.js:42`, `js/vision.js:29` and `:49`, `js/patterns.js:151`, `js/fit.js:225` and `:301` | By the definitions of 1.32 they are W (item 11). |
| D4 | The echo of a deliberate repeat is undone because the search gives no credit for it | The question of item 8, as it was put | Only in small part: with the credit given, 4 of 42 outcomes change (item 8). |
| D5 | `PARAMS.tan` is A, the mean change measured | `js/rules.js`; `verify/REGISTER-PENDING.md` | The three means are right. To add: in Jiang and others 2022 the change in b\* is not significant at any site, and the change in a\* is not significant on the forehead. Only the change in L\* is significant at both sites. |

| D6 | "3 titles, 6 titles": how few verdicts a change moves, in this file's first draft and in earlier entries that replay the 800 | `verify/README.md`, `REGISTER-PENDING.md` (the 88 outfits and 4 titles) | The counts are right. The titles are too low as a measure of what a person would see, since 686 of the 800 can have no other title. On wearable outfits the tier line moves 27 to 37 titles, not 5 to 7 (item 3). |
| D7 | The replay with `--every` prints every difference | `tests/fixes.js`, first lines; this audit's own first answer | Not every one. When an outfit's list of checks with fixes differs, or one check's number of fixes, the rest of that outfit or check is not compared (item 7). |
| D8 | `tests/regression.js` covers summer | Its third profile | It sets the season without `seasonProfile`, so the skin is winter's; only the season rule is tested. |
| D9 | "It keeps every rule as well as any colour could" (unmarked colours) | How it works, the marks of the Dresser's list | Not for checks between 0.7 and 0.85 (item 5). |

---

## 1. Thresholds outside PARAMS

Every number of the decision files was read by a scanner: 5,016 numbers in 29 files. After 0, 1, 2, units, rounding, numerical methods and drawings there are **200 bare numbers or groups of numbers** and **29 tables or passages**. Each one's file, code, purpose, letter, source, population and page statement is in **`verify/register.md`**, which this audit filled, and `tests/letters.js` keeps complete. The ankle step (35 L\*, `js/checks/lines.js:65`) is there as W.

- **66 of the 200 should move into `PARAMS`**, under the names given in the register's `move` field. The first are those that decide a verdict: 0.5 (a failure) and 0.85 (a note), bare in `engine.js`, `study.js`, `dress.js`, `suggest.js`, `closet.js` and five checks; the 0.7 below which the colour list marks a colour; `SCLERA_L`; `EYE_EDGE`; the ankle's 35; the pattern ratio 1.8; the redness hues.
- **Not stated on the page and deciding something:** the ankle's 35, the pattern ratio 1.8, the shoes' 8 L\*, warm shoes (0.4, L\* 45), white socks (82) and squares (88), calm colours (0.45, 0.09), the redness gates and costs, the lines and the share of simultaneous contrast, the fall of the chroma rule (over 40), chroma 25 for a full temperature.

**Fix:** move them, unchanged, one release at a time. **Effect:** none on any result, if the values stay; the regression, palette and fixes records would prove it.

## 2. What counts as neutral, or nearly grey

Six lines for nearly the same idea, in OKLCH chroma: **0.02** a white (`whiteC`), **0.025** socks, **0.03** echoes, a white square and a stone's outfit, **0.035** a wardrobe neutral outside the library (or a dark navy), **0.04** the colour rules, the study and the stone check, **0.06** a colour the rules do not count (`freeC`). In CIELAB chroma there are two more: 6 for grey eyes, 8 for simultaneous contrast.

Two ideas are distinct: *has no hue to speak of* and *does not count as a colour in an outfit* (0.06, with the menswear neutrals). The others are the first idea at five values.

| One line for "no hue" at | Grid pairs | Grid pairs with a cool; warm lean confirmed | 800 outfits: counts / titles | 800 wearable |
|---|---|---|---|---|
| 0.03 | 0 | 378; 1,126 | 57 / 1 | 64 / 6 |
| 0.035 | 0 | 198; 843 | 55 / 1 | 47 / 5 |
| **0.04** | 0 | 0; 0 | 45 / 0 | 36 / 4 |
| 0.06 | 0 | 770; 858 | 134 / 0 | 135 / 7 |

The grid's people have no lean, so its own column can't show the colour rules' part of this line; the next one does (that line moved alone).

Taking out the navy exception alone changes nothing on the grid or in the outfits: every navy worn there is a library colour.

**Fix:** one threshold, `neutralC` = 0.04, for "no hue", and `freeC` beside it. White keeps its own, since it also asks for lightness.

## 3. Jumps with no perceptual basis

How often a colour changes tier when its hue moves 2°, or its lightness 1 L\*, across a line and away from all of them:

| Line | At the line | Away from lines |
|---|---|---|
| Red gate (15° ± 35), marked redness | **12.65%**, score step up to 0.215 | 1.04% |
| Red gate, some redness | 1.80% | 1.11% |
| Green (160° ± 40) and blue (250° ± 50) gates, any redness | 0%, score step up to 0.120 | 1.04 to 1.15% |
| White exception (5 and 15 L\* above the skin) | 162 of 540 whites | not compared |
| CIEDE2000 at the opposite hue | jumps of up to 6.21; 46 of 5,760 points cross 10 or 20 | none |

- **Simultaneous contrast** applies to 4,874 pairs, 1,764 of them within 10% of one of its lines. On the grid it decides no tier, tapered or taken out. But the grid has no lean, and with grey-blue eyes confirmed taking it out changes 41 pairs, 5 across the face line (0 with a cool or warm lean confirmed). With marked redness it decides one wearable outfit of 800.
- **The red gate is the one that matters**, and only with marked redness. The second pass, on other steps, found 24.9% there against 0.9%.
- **A cliff nobody had asked about:** a colour is tier 1 or 2 by whether it is free, and a colour off the library takes that from the nearest library colour within ΔE2000 6. When a 2° step changes it, the tier changes in 80% of cases (0.8% elsewhere), nearly always between 1 and 2. It is a category, and it never keeps a colour from the face, so it needs no fix.
- **The white exception** is a real rule (Flusser's white collar) with a hard edge.

| Change | Grid pairs | Outfits (800): counts, titles | 800 wearable |
|---|---|---|---|
| Redness gates faded over 10° | 0 without redness; 192 with marked redness, all across the face line | demo set to marked: 12 counts, 1 title | 15 counts, 10 titles |
| Dark red and green (OKLab 0.45) faded | 0 | 1 count | 1 count |
| White exception faded over 3 L\* | 8, all across the face line | 0 counts | 0 counts |
| White exception taken out | 42, 32 across the face line | demo: 0; owner's profile: 21 counts, 1 title | demo: 0; owner's profile: 12 counts, 1 title |
| Simultaneous contrast taken out | 0; 41 with grey-blue eyes | 0 | 0; with marked redness 1 count, 1 title |

**Fix:** fade the redness gates over 10° and the white exception over 3 L\*. Leave CIEDE2000 as it is: the jump belongs to the standard. Simultaneous contrast needs a decision: it changes so little that it could stay as words only.

### The tier line (measured only; no rule proposed)

The checks that read the skin as read are `face`, `budget`, `step` and `ocontrast`, and `clash` through them. When a colour's tier line lies inside the skin's range, the skin as read decides between advice and a note. Below, every such colour is scored as a **note**, then as **advice**. Scored as a note, no verdict gets better; scored as advice, none gets worse.

| Outfits | As a note: counts / titles | As advice: counts / titles |
|---|---|---|
| Grid, 60 skin words × 800 = 48,000 | 7,216 / 201 | 7,166 / 166 |
| Grid, 38 photo skins × 800 = 30,400 | 10,190 / 261 | 7,424 / 154 |
| **Grid, 60 skin words × 800 wearable** | 7,618 / 913 | 7,472 / 735 |
| **Grid, 38 photo skins × 800 wearable** | 10,974 / 1,280 | 7,611 / 751 |
| Demo × 800, winter; summer; autumn | 253 / 6; 283 / 7; 293 / 7 | 226 / 6; 217 / 5; 205 / 5 |
| **Demo × 800 wearable, winter; summer; autumn** | 286 / 32; 310 / 37; 324 / 36 | 227 / 27; 216 / 26; 202 / 26 |
| Owner's profile × 800 | 67 / 0; 73 / 1; 54 / 0 | 145 / 2; 163 / 2; 141 / 2 |
| **Owner's profile × 800 wearable** | 67 / 6; 79 / 9; 64 / 5 | 166 / 18; 183 / 19; 164 / 19 |

The checks whose result moves are `face` and `clash`. The 88 outfits and 4 titles recorded on 1.46 are still 88 and 4 on 1.55; with either rule the same step of the skin changes 24 (note) or 25 (advice) counts and no title.

## 4. The temperature words, and numbers written twice

- **Five lines for warm or cool:** 0.1 ("slightly") and 0.3 (the word) in `engine.js`, 0.3 in the mixed-temperature check, 0.35 for the profile's lean and for glasses, 0.4 for shoes and a second note beside the frames. A colour of 0.32 is called warm, and glasses of the same colour are not.
- **Glasses and the lean at 0.35, words and the check at 0.3.** All at 0.3: 2 counts change (1 on wearable outfits). All at 0.35: 57 counts, 0 titles (46 and 0).
- **`PARAMS` thresholds written again as bare numbers, 17:** contrast 25 and 45 (`engine.js`, the white test), `nearFrom` 1.5 (a suit), `freeC` twice, `echoC` and `familyHue` in four places, `tieL`, `nearTo` and `halvesL` (the study's partners), `stepOne`, the band's 1.5 and 15 (`dress.js:176`), the frame's 185, 170, 48 and 43, the watch by wrist (`fit.js`), `neutralHue`. `chart.js` has fallbacks for five more.
- **The bound for a quieter pattern** (`js/dress.js:176`) is at least 5 L\* stricter than the check's own on 171 of the 288 skins, within 5 on 69 and looser on 48; on the demo 74.6 against 100.
- **Two of them already differ from their original:** the profile's list of colours to echo uses 28° and 18 L\*, the Dresser's check 35° and 30 L\*; the quieter pattern the Dresser offers always has a heavy bound, where the check has none for a face that is not muted.
- Other numbers are written several times without a name: 1.2 × ΔE2000 in four places, chroma 25 in three, the shoes' 8 in two.

**Fix:** one set of words at 0.3 for all (2 counts), and the copies replaced by their names (no result changes, but for the two that differ).

## 5. Conditions like "≥ 0.99"

Only two: the words "clear definition" at a contrast score of 0.99 (`engine.js`, the contrast rule), and those of the chroma rule. They pick a sentence and change no score. `1e-9` in `closet.js` and `fit.js` guards a comparison against rounding.

Three lines are used on a check's score: 0.5 (failure), 0.85 (note), and 0.7 (the colour list). **A check between 0.7 and 0.85 is a note in the verdict and no mark in the list.**

How often it happens: on 40 wearable outfits, **22% of the colours the list puts under "Works here" add a note that another colour would avoid** (1,339 of 6,034; the second pass, on 40 others, 20%). Socks are 966 of them; then the leg line, the ankle, the loud trousers, the tie.

**Fix:** name the three. Then either judge the list at 0.85, or let the page say that a colour under "Works here" may still bring a small note. The first would change the groups of 1.55's list and was not built.

## 6. A garment's own doubt

Nothing in the code takes a garment's colour as uncertain today. If it ever does, trying only the ends would not be enough: the scores are not monotonic between them.

| Box around the garment's colour | Pairs with more than one tier inside | Missed by the 8 corners and the middle | Missed one input at a time | Largest score step outside the corners |
|---|---|---|---|---|
| ±1 in L\*, a\*, b\* (1,968 pairs) | 305 | 29, 9 across the face line | 67 | 0.024 |
| ±3 | 699 | 21, 6 across the face line | 309 | 0.100 |

**Fix:** if garment doubt is built, search the box as the skin's range is searched, not its corners.

## 7. The fixes replay

A cut list says that it was cut, and `--every` prints the whole of it (`tests/list.js`, `tools/report.py`). But two comparisons stop early (`tests/fixes.js:34` and `:37`): when the checks that have fixes differ, the rest of the outfit is skipped, and when a check's number of fixes differs, the rest of that check. The run still fails. In a copy with one row removed and nine labels of the same outfit changed, none of the nine was reported. `tools/fixes.py` names the outfit and season that differ, not what differs.

**Fix:** match the rows by their check and go on. No result of Valet changes.

## 8. Vivid trousers with a tie of the same colour

Seven vivid colours, three seasons, four tops: 84 outfits for each place.

| The repeat is in | Keep the trousers | Choose the best colours | With the trousers locked |
|---|---|---|---|
| the tie | takes it off, 84 of 84 | recolours it and the trousers, 84 | recolours it, 84 |
| a scarf | recolours it, 84 | recolours it and the trousers, 84 | recolours it, 84 |
| a pocket square | recolours it, 48 | trousers 36, both 48 | recolours it, 48 |

A locked repeat is always kept. The repeat goes even when its colour is tier 2 and no check marks it, because the search starts from every other colour of the library and prefers a quiet one. Giving the search the credit the check gives changes 4 of 42 outcomes.

**The tie goes even when nothing is wrong.** In smart casual, 27 outfits of plain, quiet colours with no note at all lost their tie to Keep the trousers, 27 of 27; in business and evening, none. The tie is "dressier than the occasion" (0.85, "Fine if you mean it"), and taking it off saves just enough for the search (`js/suggest.js:229`).

**Fix:** the button leaves an outfit without a note as it is, and never takes a piece off for a check that is no note. A repeat of the kept colour is a second decision, about what the button means. Not built, so not measured.

## 9. Who was measured

| Number | Source and population | Used outside it? |
|---|---|---|
| `tan` | Jiang and others 2022: 103 students in Anshan, China; spectrophotometer; no very light skin, 3 light readings. Forehead and cheek averaged: −2.55, +0.70, +0.40, as in the code | Yes: any skin. The page says so |
| Autumn, half of the tan | No study | W everywhere |
| `EYE_EDGE` 0.6 | Campbell and Robson 1968 for the mechanism (thin lines need more contrast). No study of eyes or faces gives a weight | Yes |
| `SCLERA_L` 80 | None found (item 12) | Yes |
| `eyeLeanMinL`, `chromaStart`, `chromaHair`, `tempWeight` | Perrett 2023: young White women's faces. Warm colours chosen 59% of the time with dark eyes and 45% with light; dark eyes or dark hair and brows more saturated ones (.61 against .57); skin alone had no effect; light and dark faces of L\* 56.6 and 51.2 | Yes: men's faces, and skin outside 51 to 57. The page says so, and the lean counts half until confirmed |
| Skin below L\* 50 gives no lean | Perrett and Sprengelmeyer 2021: 12 White women's faces, 96 and 75 observers | Used as a limit, not beyond it |
| Cheeks' chroma of about 19 | Xiao and others 2017: 187 Caucasian of 960 people; 59.6, 11.8, 14.6, gloss included. As the page says | It sets the middle of the start values (W) for every skin |
| `photoSkinErr` | Niakan and others 2025; not opened again here | A laboratory set-up; the page says so |
| Percentiles of the body | ANSUR II: 4,082 men of the US Army | Yes: every man. The page says so |

**Fix:** none of the letters A needs to become W for this but `EYE_EDGE`, whose comment says B. What is used outside its population is said on the page in each case but `EYE_EDGE`'s.

## 10. The seasons

The tiers were worked out for each skin's estimated summer and autumn skin as well:

| | Tier 1 | 2 | 3 | 4 | Pairs unlike winter | Across the face line |
|---|---|---|---|---|---|---|
| Winter | 11,253 | 9,100 | 2,399 | 864 | | |
| Summer | 11,299 | 9,105 | 2,348 | 864 | 745 | 455 |
| Autumn | 11,262 | 9,135 | 2,355 | 864 | 453 | 288 |

`tests/tier4.js` passes on all three. Tier 4 is the same because it does not read the skin.

**The lean can go with the summer.** With grey-blue eyes confirmed, 168 of the 288 skins have a cool lean in winter, and 12 of them none in summer: the light tan takes the skin under L\* 50, below which the eyes give no lean. The eyes have not changed. Fix: read that limit from the winter skin (12 skins).

**Only winter is covered** by `photoradius`, `rangepoints`, `skinall`, `skinrange`, `skinslope`, `skinspacing`, `tier4`, `tier4alone` and `tiers` in `verify/`. `seasondoubt`, `seasonneck`, `seasonoutfits`, `skinkey` and `pairface` cover the seasons.

**Fix:** run `skinall` and `tier4` on the three seasons at a release that changes the skin's range.

## 11. Letters that disagree

| Where | Says | By the definitions | What the page shows |
|---|---|---|---|
| `engine.js:52`, half of autumn | B | W | in words, as Valet's own |
| `engine.js:102`, hair and eye weights | B | W | working values |
| `engine.js:121`, `EYE_EDGE` | A, and B | A/W | "counts at 60%" |
| `engine.js:819`, 10 and 20 | B | W | W |
| `contrast.js:42`, the bound at the neck | B | W | the formula |
| `vision.js:29`, `:49`; `patterns.js:151` | B | W | B |
| `fit.js:225`, `:301`, the shop check | B | W | B |
| Page, section 3, Chroma | A, B | W for its lines | A, B |
| Page, section 7, vividness | B | W for the 25, as its own text says | B |
| Page, section 10, near match | A, B | A/W | A, B |
| Page, "In the Dresser", the leg line | B | W for the 35 | B |
| Rules' `level` "A/B" on merging, simultaneous contrast and redness | A/B | A/W: the lines are Valet's | "convention or working value" (`js/ui/why.js`) |

`PARAMS` itself agrees with the register in every entry. Badge C (a popular claim) is defined on the page and is not a mismatch. 27 entries of the register are marked open for a reason of this kind.

**Fix:** change the comments to W. On the page, add W to the four badges. No result changes.

## 12. Assumed, with no source

| Value | Letter | Source | Does the result carry a doubt? |
|---|---|---|---|
| `SCLERA_L` = 80 | W, and the page says assumed | **None found.** Porcheron 2013 measures the skin round the eye, not the white; no study with a measured L\* was found | **No** |
| Half of the tan in autumn | W | none | the season's own range |
| The share of simultaneous contrast, 0.1 | W | none; the direction is Chevreul's | no, and it seldom changes a tier (item 3) |
| How warm each hue is (14 pairs) | W | none; the direction is a painters' convention | no |
| White paper at 88% | W | none in the code | the photo's range |
| Errors of a home measurement (`UNC`) | W | none in the code | they are the doubt |
| An 8 cm tie, a 38 mm watch | W | none in the code | said in words |

`SCLERA_L` matters most where it was feared:

| Changed to | Grid pairs | Across the face line | 800 outfits, on a deep skin | 800 wearable |
|---|---|---|---|---|
| `SCLERA_L` 70 | 431 | 123 | 349 counts, 2 titles | 362 counts, 6 titles |
| `SCLERA_L` 90 | 23 | 9 | 27 counts, 1 title | 23 counts, 1 title |
| `EYE_EDGE` 0.4 | 1,188 | 758 | 544 counts, 3 titles | 546 counts, 24 titles |
| `EYE_EDGE` 0.8 | 21 | 9 | 114 counts, 1 title | 115 counts, 1 title |

On the demo and the owner's profile none of the four changes anything. A darker white matters far more than a lighter one.

**Fix:** treat the white as 70 to 90 on skin where it decides the contrast, and mark the colours that depend on it, as `contrastDoubt` does for hair.

## 13. How much of this is counted twice

Of the 66 bare thresholds of item 1 that should move:

- **Item 9**, constants from a study: 2 (`EYE_EDGE`, `SCLERA_L`). The others are in `PARAMS` already.
- **Item 11**, letters that disagree: 3 (`EYE_EDGE`, `SCLERA_L`, the ankle), and the tie bar's share, which has no source for its B.
- **Item 12**, no source and assumed: 2 (`SCLERA_L`, the share of simultaneous contrast).

Five different ones in all: `EYE_EDGE`, `SCLERA_L`, the ankle's 35, the tie bar's 0.78 and the share of simultaneous contrast. The earlier count of 57 bare thresholds was made by hand; 66 entries here are single lines of code, some with two or more numbers.

---

## What only one pass found

**Both found**, each with its own code: the bare thresholds and the untrue sentence of the W legend; that `SCLERA_L` has no source and that 70 changes 431 pairs; 42 pairs for the white exception; 745 pairs for summer and 453 for autumn; that simultaneous contrast decides almost nothing; that corners are not enough; that a repeat is undone; the same letters in the comments.

**Only the second pass**, and confirmed since by measuring again or by reading the code:

- 686 of the 800 regression outfits cannot be worn (D6).
- Keep the trousers takes the tie off outfits with nothing wrong (item 8).
- Colours under "Works here" that add a note (item 5).
- The lean lost in summer (item 10), and the winter skin in the regression's summer (D8).
- The replay's early stops (item 7).
- Texts or notes that are wrong:
  - `js/ui/dresser-editor.js:474` says that two close colours count "as texture anyway"; the engine counts them as a pattern when they read as one at 3 m (164 of 304 close pairs in a 2.2 cm herringbone).
  - White socks with white trousers and trainers fail, and are told to take the trousers' colour, which they have.
  - Tan trainers get "Light warm shoes clash", though the rule beside it leaves trainers out.
  - Proportion says "shorter than most" of legs up to the 40th percentile, the checks from the 30th.
  - The page speaks of fourteen drawings of patterns; there are eighteen.
- The eyes' lean has a lower limit of skin and no upper one, though the lighter faces tested averaged L\* 68.5.
- Simultaneous contrast does decide 41 pairs with grey-blue eyes. This pass had tried it only on the grid, whose people have no lean, and had written that it changes no tier.
- `isNeutral` in `js/engine.js` is never called.

**Only the second pass, not repeated here:** Keep can lock a piece and offer no Undo (26 of 60 cases with everything else locked; `tests/fixes.js` expects it). The mean change in Jiang and others' abstract, 3.6 to 3.9 units, is longer than Valet's vector, 2.7: both can be right, since the mean of the changes' sizes is larger than the size of their mean.

**Only the first pass:** the tier line (item 3; the second was not asked for it); the badges on the page that disagree (item 11); the two copies that differ in the profile's list of colours to echo; the effect of `SCLERA_L` and `EYE_EDGE` on outfits for a deep skin; the table of how warm each hue is, with no source; and, on the way:

- A piece's row in the Dresser keeps its old mark after a daylight test (`status`, `js/ui/dresser.js`): "ok" where the engine says "care".
- When only a contrast collar clashes, "Swap for" offers another colour for the shirt's body, and none of the 82 mends it (8 of 8 cases).

**Where they differ:** the count of bare thresholds (66 entries that should move against 59 rows; the earlier count by hand was 57), since each groups them its own way; the overlap of item 13 (5 against 16), since the second counted passages with a wrong letter as well.
