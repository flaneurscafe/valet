<!--
SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# verify: the light-dark step, proved

Checks of Valet's light-dark step rule (`js/checks/contrast.js`, the `step` check) from outside Valet. Nothing here is loaded by the page, and none of it changes Valet's code.

| File | What it does |
|---|---|
| `step_rule.py` | The rule copied into Z3. The colour maths is not modelled: the rule's five inputs (the face's contrast; the lightness step and the CIEDE2000 between the colour at the neck and the layer over it; and the same two between the colour at the neck and the skin) are bounded real numbers. The verdict is the rule's branch, of six. |
| `prove.py` | The proofs (under a second). |
| `grid.js`, `check_grid.py` | Valet's own rule on a dense grid of shirts, jackets, skins and contrasts, against the Z3 copy, point by point. |
| `steprule.js` | Drives Valet's rule from outside, for the grid and for `tests/margin.js`. |
| `../tests/margin.js` | The invariant as a fast-check property test on Valet's own code, run by `node tests/run.js`. |

## Setup and running

```bash
python3 -m venv verify/.venv && verify/.venv/bin/pip install -r verify/requirements.txt
(cd verify && npm install)
verify/.venv/bin/python verify/prove.py
verify/.venv/bin/python verify/check_grid.py
node tests/margin.js
```

Without fast-check installed, `tests/margin.js` prints that it was skipped and passes, so `node tests/run.js` still needs no packages.

## What is proved

A **margin** is a doubt about an input, as `PARAMS.contrastDoubt` is a doubt about the face's contrast. A verdict is **confident** at margin *m* when the readings within *m* of the one taken give the same branch.

1. **A margin on one input** (any of the five). Each verdict covers one unbroken stretch of the input (a lemma). So checking only the two ends of the margin, as Valet does for the contrast, is exact, and widening the margin never makes the ends' check more confident.
2. **A margin on all five inputs at once** (a box). Checking only the box's corners is exact, because every threshold in the rule moves one way with each input.
3. **The proofs depend on the rule's shape.** A deliberately broken copy, in which a framed step more than 30 from the face's contrast is called stark, breaks the lemma, the ends' check and its invariant, and Z3 gives an example.

**What is a property of Valet, and what is not.** `prove.py` also proves that widening never makes the *full* check (every reading within the margin, on one input or on the box) more confident. That holds for any rule whatever: the narrow margin lies inside the wide one, so if every reading in the wide one gives the same verdict, so does every reading in the narrow one. It is a consequence of the definition of confident, not a property of Valet, and the broken copy passes it too. The results that depend on Valet's rule are the one-stretch lemma, the exactness of checking the ends and the corners, and the invariant for the ends-only check. Together they are what makes Valet's own two-end check of the contrast safe.

Every proof also checks that its hypotheses can hold together, so none is vacuous.

## Limits

- **Scope.** Only the shirt's own colour at the neck under one layer is covered. Not covered: a contrast collar, which layer counts as over the shirt (`stepOver`), or the Palette's study.
- **The inputs are independent in the model.** The model therefore includes combinations that no real pair of colours gives. This widens what the proofs cover; it does not narrow it.
- **A margin on a garment's colour is not a margin on one input.** One colour moves the lightness step and the CIEDE2000 together, and the step is symmetric around the shirt's lightness. A jacket's verdict can be framed both lighter and darker than the shirt with a flat step between. So the invariant fails for a margin on the jacket's lightness: shirt L* 70 and the demo skin at contrast 20 give framed at jacket L* 50 and 100 and muted-one at 70. Here, checking only the ends of a margin is not safe.

# verify/skinrange.js: is "your exact skin" the worst and best over the whole range?

`scoreColour` (js/engine.js) gives each colour `tierSkin` and `tierSkinBest`, the worst and best tier over the skin's range. Until 1.38 it scored only the points `skinRangeOf` samples: 8 for a skin word and 14 for a photo. Since 1.38 it also scores the points where the face's contrast turns, and the two points of the range nearest to the colour and farthest from it (`skinPointsFor`). This script samples each range densely, re-reads the face at every point as Valet does (`_skinVariant`), and compares.

- **Skins:** 288 in all: 60 words (10 depths × 3 undertones × 2 hairs) and 228 photos.
- **Colours:** all 82 in the library.
- **Density:** a 41 × 41 grid on the word rectangle; for a photo, a 13³ lattice inside its ΔE2000 7.6 solid plus 300 directions on its surface.
- **Faithful range:** the word range is built by a copy of `wordRange`, checked equal to `skinRangeOf`'s 8 points on every word skin.

```bash
node verify/skinrange.js [--json file]           # Valet against the dense range; exits 1 if any tier differs
node verify/skinrange.js --proposal[=grid|aimed] # the prototype of the 1.38 fix, run on the code before it
```

`skinrange-report.txt` is the output of the first command on Valet 1.38: every skin and colour that differs, with the cause at the point that differs.

## Which points are in the range

Valet re-reads the face at a point of the range through an 8-bit colour value. `analyseProfile` clips the point to the screen's gamut and rounds it to a hex colour, just as a skin typed in or sampled from a photo would be. Rounding moves a point by a median 0.23 ΔE2000. Where the point lies outside the gamut, as on light skins lightened further, clipping moves it by up to 15.

So a point at the range's edge often lands just outside it once rounded. The first report listed photo points that differed at ΔE2000 7.68 to 7.82 from the skin as read, beyond the 7.6 that defines the photo range. Word points were pushed past the rectangle's edge in the same way, by up to 0.17 in lightness and 2.6° in hue.

**Such points do not belong to the range Valet judges.** Every skin a person can enter is a hex colour, and the range is the skins within ΔE2000 7.6 of the reading (for a photo), or within the lightness and hue steps (for a word). A rounded point beyond that is a skin outside the range.

So `skinrange.js` keeps a dense point only if the skin Valet re-reads there, rounded, is still inside the range. A point on the edge backs off toward the reading in steps of 1% until it is, and the script stops if any point it judges lies outside.

Valet's own points are not filtered. Counted over every point Valet scores (the fixed points, the contrast's turns and the aimed points), 46% of photo points and 64% of word points round to outside the range, most of them just outside and a few out-of-gamut ones much further (`rangepoints.js`, below). A point of Valet's outside the range can only make it more cautious than the range warrants (a "depends" mark or a note where none is due). This check does not count that, and Valet's behaviour is unchanged.

**Corrected after 1.41 (`AUDIT-1.40.md`, C11).** This section judges a hex colour in the range by its own value. Since 1.41 the range is every hex colour some skin in it would be entered as: a hex colour is in when its cell (the sRGB values that round to it) reaches into the range, and a skin beyond the gamut counts as the colour it is clipped to (`skinall.js`, below). A point in the range lies in the cell of the hex colour it rounds to, so under that definition no point Valet scored lies outside: 0 of 12,099 word points and 0 of 45,744 photo points on 1.40, the grid, the demo and a profile together (`rangepoints-cells.js`). The 46% and 64% above measured the old definition. The dense points of `skinrange.js` are still kept by the old one, so the counts in the next section are counts against it.

## Reproduce

The script is the same for both versions. Run on the current code, it gives the 1.38 row. For 1.37, run it from a worktree at the tag `v1.37`, with the current `verify/` copied in:

```bash
node verify/skinrange.js --json /tmp/skinrange-1.38.json
```

```bash
git worktree add --detach /tmp/valet-v1.37 v1.37 && cp -r verify /tmp/valet-v1.37/ && node /tmp/valet-v1.37/verify/skinrange.js --json /tmp/skinrange-1.37.json
```

```bash
git worktree remove --force /tmp/valet-v1.37
```

Each takes about a minute and exits 1, since tiers differ. Skin–colour pairs where Valet's worst or best tier differs from the dense one, of 23,616:

| Valet | Word | Photo | All | Within 0.005 of a tier threshold | Real |
|---|---|---|---|---|---|
| 1.37 | 16 | 591 | 607 (1 in 39) | 162 | 445 |
| 1.38 | 13 | 55 | 68 (1 in 347) | 27 | 41 |

These counts, 607 → 68, compare Valet with dense points kept by the old definition of the range (a hex colour's own value; previous section). Against the whole range as defined since 1.41 (every hex colour whose cell reaches into it), 1.40 gives another worst or best tier in 419 of 23,616 pairs, about 1 in 56 (`skinall.js`, below).

- **Missing marks.** The report also counts the pairs where a "depends on your exact skin" mark was due and is missing: Valet's worst tier is the tier as read, and the dense worst is worse. That is 330 pairs for 1.37 and 15 for 1.38.
- **Near a threshold.** A pair counts as within 0.005 when every tier that differs is within 0.005 of a tier threshold at the point where it differs: the rounding of a colour value decides it.
- **Earlier counts.** Before points outside the range were left out, the same check counted 811 for 1.37 (40 word, 771 photo) and 167 for 1.38 (35 word, 132 photo). Most of the difference was photo points beyond ΔE2000 7.6 once rounded.

**Limits**

- **A lower bound.** Dense sampling is still sampling, so a tier that turns between two of its points is missed here too. The true miss rates can only be higher than these.
- **A photo with a skin word beside it.** A photo whose picked skin word differs from it by more than the photo's error adds the word's rectangle to the range (`wordBesidePhoto`). The photo profiles here have no word picked, so that case is not covered.
- **Only the skins tested.** The two hairs are the demo's and a dark one, and the eyes are the demo's.

# verify/tier4.js: is tier 4 given only when the chroma rule fails?

Tier 4 says "too vivid for your colouring" (`TIER_TEXT`), and the comment in `tierOf` (js/engine.js) says the chroma rule decides it. Until 1.39 the code gave tier 4 to any colour that failed at the face with a chroma score under 0.99, whichever rule failed. Since 1.39 it gives tier 4 only when the chroma rule's own score is under `tier2Floor` (0.45).

`tiers.js` takes a colour's tier apart from what `scoreColour` returns and rebuilds `tierOf` from it. `tier4.js` checks the rebuilt tier is Valet's for every pair, and says which rule the code it runs on uses. In `tiers.js` the chroma rule **fails** when its own score is under `tier2Floor` (it alone sinks the weakest rule), or when, with chroma counted as met, the colour would pass.

```bash
node verify/tier4.js [--profile file.json ...] [--json out.json]   # exits 1 if tier 4 is given without the chroma rule failing
node tests/tier4.js                                               # the property, in node tests/run.js
```

A profile file is one saved from the You tab. Over the 288 skins of `skins.js` and the 82 colours:

| Valet | Tier-4 pairs | Chroma under the floor | Without the chroma rule failing |
|---|---|---|---|
| 1.38 (run from a worktree at `v1.38`, as in Reproduce above) | 1,270 | 864 | 406 (32%) |
| 1.39 | 864 | 864 | 0 |

**What 1.38 did.** In all 406, the rule that failed was merge: the colour was too close to the skin, which is tier 3's reason ("below the belt"), not tier 4's. 342 were photo skins and 64 skin words. The colours most affected (skins out of 288) were Rust 88, Terracotta 78, Pumpkin 76, Coral 56, Brick 54, Ochre 38, Gold 14, Mustard 2: warm colours near a warm skin's hue, vivid enough that chroma scored under 0.99 but not under the floor. No tier-3 colour had a failing chroma rule, so the fix moves colours from 4 to 3 only.

**Why the fix uses the floor alone.** The fix was first drafted on the whole definition above, including its second branch. That broke two properties of `tests/consistency.js`: P5 (more redness never makes a colour better) and P7 (confirming cool or warm never helps a colour of the other temperature). Both failed on Pumpkin. The second branch counts only while every other rule passes, so a reading that makes another rule fail (mild redness, a confirmed lean) took chroma out of it, and the colour moved up from tier 4 to 3. A rule that reads only chroma's own score cannot do that, and both properties hold.

**The trade-off.** A colour whose chroma is above the floor, but which fails partly through vividness (chroma's shortfall is what keeps the score under tier 2), is now tier 3. On the grid this never happens at a skin as read: `tier4.js` finds no tier-3 pair where the chroma rule fails by the whole definition. It happens only in a few marks of a test not yet done, such as Brick's "if the comparison shows you suit soft colour" on the fair, light-haired palette test colouring.

**The demo and the owner's profile.** No tier at the skin as read changes on either. The first version of this section said the owner's profile was unaffected, but that count checked only the tiers at the skin as read. The marks for a test not yet done do change: on the owner's profile, "tier 4 if a daylight comparison confirms the lean" and "tier 4 if the comparison comes out cool" (warm, for the blues) become tier 3 for Cobalt, Royal blue, Coral, Gold, Mustard, Ochre, Pumpkin, Rust and Terracotta, and Apricot's "if you suit soft colour" mark too. On the demo, the same daylight marks move for eight colours, and Coral's "for a skin a little darker than read" mark becomes tier 3.

`tests/tier4.js` (in `node tests/run.js`) states "tier 4 only when the chroma rule fails" as a fast-check property on random skins and colours. Until 1.39 it was expected to fail (`EXPECT = 'fails'`). It now holds, and the test fails if it stops holding. A second property checks that `tiers.js` rebuilds Valet's tier.

`skins.js` is the grid of 288 skins that `skinrange.js` and `tier4.js` share.

# The 1.40 audit: tier 4 by vividness alone, the skin's range, and its points

`AUDIT-1.40.md` is the log of an audit of earlier fixes, run on Valet 1.40: what was found, the corrections to earlier statements, a principled fix for each finding, and what it would change. These scripts produce its numbers. None changes Valet: the two preloads, and `skinslope.js`, compile `js/engine.js` in memory, for the script that loads them only.

| File | What it does |
|---|---|
| `tier4alone.js`, `tier4alone-preload.js` | Tier 4 coded as "vividness alone fails the colour": the score with every other rule set to pass is under `tier2Score`, or chroma's own score is under `tier2Floor`. Runs itself with and without the preload over the grid, the demo and any profile, compares 13 tier and mark fields, then runs `tests/consistency.js` under the preload. |
| `skinslope.js` | How fast each colour rule moves as the skin moves within its range, read without rounding to a hex colour: the largest change per ΔE2000 of skin where it moves smoothly, and the jumps (a change that does not shrink with the step, bisected to 1e-6 ΔE2000). |
| `skinspacing.js` | From those slopes (plus a third), the spacing that finds the worst and best tier to within a tolerance, the number of points it takes for the demo and a profile, and its time with the 82 colours. |
| `rangepoints-cells.js` | Added after 1.41 (C11): 1.40's points, read in a worktree at `v1.40` through `rangepoints-preload.js`, judged by the range's definition since 1.41; and the marks that rounding inward took away, against 1.41's whole range. |
| `rangepoints.js`, `rangepoints-preload.js` | Valet's own points of the range, rounded: how many lie outside it, and the "depends on your exact skin" marks that exist only because of them, as Valet is, with such points left out, and with them rounded inward. |

```bash
node verify/tier4alone.js [--profile file.json ...]     # about 2.5 min; exits 1 if any tier or mark differs
node verify/skinslope.js [--bases N] [--step d]          # 24 points per skin by default; the audit used 200, at 0.05 and 0.01
node verify/skinspacing.js [--profile file.json] [--tol t ...]
node verify/rangepoints.js [--profile file.json ...]     # about 40 s
```

```bash
git worktree add --detach /tmp/valet-v1.40 v1.40
```

```bash
node verify/rangepoints-cells.js --old /tmp/valet-v1.40 [--profile file.json ...]     # 20 to 30 minutes
```

```bash
git worktree remove --force /tmp/valet-v1.40
```

On 1.40 (details and examples in `AUDIT-1.40.md`):

- **Tier 4.** No tier or mark differs from 1.39's rule on 23,780 pairs, and `tests/consistency.js` passes, P5 and P7 included. The first clause cannot fire while `tier2Score` ≤ 1 − `colourWeights.chroma` (0.75).
- **Slopes.** The contrast rule moves up to 0.38 per ΔE2000 of skin, merge 0.15, the score 0.115; temperature, chroma and redness do not move. Jumps: the simultaneous-contrast notes, the white exception (`whiteAboveL`, `columnL`) and CIEDE2000's hue discontinuity.
- **Spacing.** To within 0.05 of a tier threshold: 2,960 points (0.8 s) for a skin word, about 3.2 million (21 min) for the demo's photo. The range is a finite set of hex colours, 571 for a skin word and 51,738 for the demo's photo (counted by their own values; by their cells, as since 1.41, 582 and 60,934: C11), and scoring them all takes 0.1 s and 9 s.
- **Range points.** Rounded inward, 120 of 3,228 "depends" marks on the grid go, none is gained. **Corrected (C11):** under the range's definition since 1.41 none of these points lies outside the range, and 1.41's whole range keeps all 120 marks: they are due.


# verify/skinall.js: the skin's range judged whole (1.41)

Since 1.41 Valet judges every colour against every hex colour of the skin's range (`js/engine.js`, `exactSkin`): a word's on the page, a photo's in a background worker (`js/skinworker.js`). The range is defined as every hex colour some skin in it would be entered as: a hex colour stands for its cell of sRGB values (those within half a step of it, which round to it), and it is in the range when its cell reaches into the range, not only when its own value lies in it. A skin beyond the screen's gamut is entered clipped, so a cell on the gamut's edge (a channel at 0 or 255) reaches out to every colour that clips into it.

How Valet decides it, and how `skinall.js` decides it another way:

| Range | Valet (`wordCells`, `photoCells`) | `skinall.js` |
|---|---|---|
| A word's (a surface: lightness by undertone) | Triangles of sRGB values, each under an eighth of a step, tested against each cell by the separating-axis test | A 2400 × 600 grid of the surface: the cells the samples fall in (surely in), and those within half a step plus the grid's spacing (possibly in) |
| A photo's (a solid: within ΔE2000 `photoSkinErr` of the reading) | A cell is in when its nearest point is within the radius: centre and corners first; near the edge, a search from the nearest corner and from the nearest point of a 4 × 4 × 4 lattice (8 points reaching out on the gamut's edge) | The nearest point sought on a 9 × 9 × 9 lattice (12 points reaching out on the gamut's edge) and by a search from its eight nearest points |

Both use the same definition; `tests/skinexact.js` fails if Valet's list misses a colour the check finds surely in, holds one outside what the check allows, or gives other marks than the whole range (on random skin words, and on the demo and a deep photo). A photo's cell whose nearest point is within 0.002 of the radius may be listed either way at the precision of either search; those are counted.

```bash
node verify/skinall.js [--shard i/n] [--profile file.json ...] [--json out.json]   # the grid: about 7 h of one core; 8 shards take about an hour
```

On 1.41, the 288 skins of `verify/skins.js`, the demo and a profile (23,780 skins and colours):

- **The lists.** The two agree on every colour of every range. A word's range is 378 to 1,156 colours (median 822); a photo's 28,314 to 101,789 (median 62,441); the demo's 60,934. For words, measured on the 48 skin words and a profile (48,392 colours) against the 2400 × 600 grid: no sampled colour is missing, and no listed colour lies more than 0.007 of a step beyond the surface, the grid's spacing included.
- **The marks.** Valet's worst and best tier, and best in a small piece at the neck, equal those over the whole range for every pair; in 2 the mark turns on a colour within 0.002 of a photo's radius, which Valet leaves out.
- **Against 1.40.** Its points gave another worst or best tier for 419 of 23,616 pairs (51 of 4,920 on skin words, 368 of 18,696 on photos), about 1 in 56. "Depends on your exact skin": 402 → 416 marks on words, 2,826 → 2,994 on photos. A clash that suits somewhere in the range (a note, not a failure): 315 → 331 and 1,668 → 1,708.
- **Getting there.** A first version of Valet's photo search started only from the nearest corner, and missed 2 colours near grey, where CIEDE2000's hue term bends the distance inside a cell; a first version of both measured distances clipped to the screen, and so left out the colours that a skin beyond the gamut is entered as. Both are fixed in what 1.41 ships.

# verify/photoradius.js: the photo range's radius (1.42)

Until 1.42 a photo's range was ΔE2000 7.6, the median absolute error of two phone apps in a laboratory set-up, each person's reading the average of three photos (Niakan et al. 2025, Table 1, p. 606: 7.59 and 7.65). Half the readings there erred by more. Since 1.42 it is 10.2, the upper quartile (10.20 and 10.26), which about three quarters of readings there fall within; the highest were 12.26 and 12.80. A single photo at home, without the chin holder, the ring light and the three photos averaged, likely errs more. The error is measured (A), taking its upper quartile is Valet's choice, so `photoSkinErr` is a working value (W).

`photoradius.js` judges every photo profile of the grid (228), the demo and any profile given, settled as the page settles it (the whole range), at each radius, and counts "depends on your exact skin" (tier 1 or 2 as read, worse somewhere in the range), a clash that suits somewhere in the range (tier 3 as read, tier 1 or 2 somewhere), and what changes. It sets the radius in memory for its own processes and changes nothing in Valet.

```bash
node verify/photoradius.js [--radii 7.6,10.2] [--jobs n] [--profile file.json ...] [--json out.json]   # about 34 min on 12 cores
```

Measured before 1.42 shipped, on 1.41's engine with the radius set in memory:

| | ΔE2000 7.6 (1.41) | ΔE2000 10.2 (1.42) |
|---|---|---|
| A photo's range, hex colours (grid) | 28,314–101,789, median 62,441 | 65,911–248,161, median 148,148 |
| The demo's range | 60,934 | 130,091 |
| "Depends on your exact skin", grid (18,696 photo skins and colours) | 2,994 | 4,315 (+1,321, none lost; on all 228 skins) |
| A clash that suits somewhere, grid | 1,708 | 1,848 (+140, none lost) |
| "Depends", the demo (82 colours) | 15 | 22: taupe, mid grey, light blue, duck egg, gold, mauve and heather gain it |
| Judged whole on one core in Node, 12 processes at once (grid) | 5.0–65.6 s, median 26.1 | 11.0–153.0 s, median 59.6 |
| The same, the demo | 14.9 s | 29.5 s |

At 7.6 the counts are 1.41's own (2,994 and 1,708, above), which checks the script against `skinall.js`. A profile whose skin comes from a word is not touched by the radius. A word picked beside a photo is added to the range only when it differs from the photo by more than the radius, so at 10.2 fewer are.

In a browser (Chromium, a 12-core computer, idle, two runs each), the background check took 7.0 and 6.9 s on the demo at 7.6 and 14.4 and 14.3 s at 10.2; on the grid's smallest, median and largest ranges 3.1–3.3, 6.3–6.4 and 10.2–10.5 s at 7.6, and 7.2–7.3, 15.6 and 25.4–25.9 s at 10.2.

## `skinall.js` at 10.2, and CIEDE2000's jump

`node verify/skinall.js --shard i/12` on all 290 profiles at 10.2 (the grid's 288, the demo and the owner's profile, read at run time): 6,013 s of wall time on 12 processes. It found no wrong marks and no colour outside the range, and 6 of the 23,780 marks turn on a cell within 0.002 of the radius, where Valet leaves the cell out (2 at 7.6). It also found that Valet's list missed 9 cells on two light photo skins (#ebd9d2: 8; #e9dad0: 1; each counted for both hairs, 18). A lattice of 41 points a side in each cell confirms them: the nearest points are 10.09 to 10.19 from the reading. These are pale blue-greys whose hue is opposite the skin's. There CIEDE2000's hue difference passes 180° and the distance drops by about 0.3. Valet's search for the nearest point follows the distance downhill from a corner or a lattice point, so it could not reach the far side of the drop. At 7.6 no range reached that far. No mark changed, since the marks over the whole range were Valet's.

The fix: `photoCells` asks whether a cell straddles the half-plane opposite the skin's hue. The jump does not depend on CIEDE2000's chroma correction, which scales a and b of both colours alike. A cell that straddles it is searched on each side, from a lattice of 8 points a side. Checked without another skinall run:
- Valet's list before the fix matches skinall's count on all 115 photo ranges (the grid's 114 skins and the demo);
- the fix only adds cells;
- after it, every list holds exactly as many cells as skinall's colours within the radius. So the lists are now the same.

This took 393 s before and 403 s after (+2.6%), on one core per range in Node, 12 processes at once. In the browser after the fix: 14.4 and 14.3 s on the demo, and 7.1, 15.5–15.7 and 25.2–25.3 s on the three grid ranges, unchanged. `tests/skinexact.js` part 4 checks the 8 cells of #ebd9d2. After the fix the regression, palette and fixes records replay unchanged.

# verify/tier4proof.py: tier 4 coded as "vividness alone fails" (1.43)

Since 1.43, `tierOf` gives tier 4 in two cases. One is when the colour would miss tier 2 even with every other rule passing: contrast, merge and temperature at 1, and no penalty. The other is when the chroma rule's own score is under `tier2Floor`. Until 1.43 only the second case counted. `tierOf` sees only the score, the weakest rule, the chroma score and whether the colour is free. Every chroma score it receives comes from `chromaScore`, which returns a value in [0, 1]. So Z3 can decide the claim for every input at once, including every colour and skin of `tests/tier4.js`'s range. Listing that range would take about 10^12 pairs at its 0.01 steps.

```bash
verify/.venv/bin/python verify/tier4proof.py      # 0.1 s
```

1. **Today's PARAMS: proved.** Both codings give the same tier for every input.
2. **Any thresholds: proved**, as long as the four weights are non-negative and add up to 1, and `tier2Score` is at most 1 − `colourWeights.chroma`.
3. **`tier2Score` at 0.9: a counterexample** (chroma 0.45, score 0). This shows the bound is needed.
4. **The contrast weight at 0.05, so the weights add up to 0.75: a counterexample**, even though `tier2Score` is still within 1 − chroma. This shows the sum is needed too. At contrast 0.1 there is no counterexample: the new clause then fires only below a chroma score of 0.28, where the floor rule already gives tier 4.

**Measured as a cross-check:** `node verify/tier4alone.js --dump` was run on 1.42 and on 1.43, over the grid's 288 skins, the demo and the owner's profile. It compared 13 tier and mark fields over 23,780 pairs (871 of them tier 4) and found 0 differences.

**The test that keeps it so:** `tests/tier4weights.js`, in `node tests/run.js`, checks both conditions on PARAMS. Its mutation check breaks each condition in turn. Each break must be caught, and must change at least one tier on the demo and two other skins against the floor rule (`verify/tiers.js`): 9 tiers change at `tier2Score` 0.9, and 1 at contrast 0.05. `verify/tier4alone.js` and its preload were the prototype. Since 1.43 the preload no longer finds 1.42's line in `js/engine.js`.

# verify/skinkey.js: the skin's key keeps a null skinWhite (1.44)

The page's background reads the face from the skin's key alone (`js/ui/main.js`, `profile: JSON.parse(key)`). Until 1.44 `skinKey` left out every null field. A summer photo taken without its own sheet of paper has `skinWhite: null`, meaning no correction; left out, it read as a missing `skinWhite`, meaning the first photo's paper (`whiteFor`). The background then judged the range around another face than the page's. Found by `tests/skinexact.js` part 2 while making the season-doubt change (1.45); recorded in `verify/REGISTER-PENDING.md`. Since 1.44 the key keeps `skinWhite` when null; nothing else in it changes.

```bash
node verify/skinkey.js [--profile file.json]     # 56 s on one core
```

On 1.44, against the key as it was (the same key with a null `skinWhite` taken out):

| profiles | cases | key changed | face from the old key differs |
|---|---|---|---|
| the grid's 288, the demo, the owner's profile | each season as the profile stands; summer and autumn with the estimate and with "same as winter" (8 cases) | 0 | 0 |
| the grid's 228 photos and the demo, each given a summer photo of its own (its winter reading) with no paper | summer | 229 | 1 (the demo) |
| the same | autumn | 229 | 0 |

- No profile of the grid, the demo as it ships or the owner's profile has a summer photo of its own, and on 1.43 an estimate or "same as winter" kept the winter `skinWhite`. So nothing changes on them.
- The grid's photos have no paper, so the paper left out changes nothing there; only the demo has one. Autumn halfway between two skins is a colour set by hand, so it is not corrected either way.
- **The demo with a summer photo of its own, `#d9b3a3`, no paper:** the page reads `#d9b3a3`, the old key `#d7b3a7`. Of 82 colours, "depends on your exact skin" 21 from the old key and 20 from the page's: light blue (tier 1) had a worst tier of 3 over the old key's range and 2 over the page's. A clash that suits somewhere is 13 either way, and the best tier at the neck changes for none.
- **The test:** `tests/skinexact.js` part 2 adds this profile, and fails on the 1.43 engine ("the face read from its key differs"). Its mutation check takes the null `skinWhite` out of the key and must then see another face.
- **The records on 1.44:** `tools/palette.py` (the page shows all 7 colourings exactly as recorded) and `tools/fixes.py` (180 cases, 1,454 fixes, 999 presses exactly as recorded) both exit 0 without `--update`; the regression's 800 outfits are unchanged. No record is re-made.

# verify/seasondoubt.js and verify/seasonoutfits.js: a worked-out summer skin keeps winter's doubt (1.45)

Until 1.45, `seasonProfile` stored a summer or autumn skin worked out from winter as a colour set by hand. That covers the estimate (a light tan, autumn's half) and "same as winter". So a photo profile's summer was judged with a word's range: on the demo, 461 hex colours in summer against 130,091 in winter.

Since 1.45:
- "Same as winter" is the winter profile itself, with only the season and `tanFrom` changed.
- An estimate is judged as the winter skin is: a photo's range around the estimate (keeping a word picked beside the photo), or a word's range.
- Autumn halfway to the person's own summer skin is judged as a photo if either skin was read from one.
- TAN keeps its values.

```bash
git archive v1.44 | tar -x -C <dir>
node verify/seasondoubt.js --root <dir> --json a.json [--profile file.json]                 # 22.7 min on 12 processes
node verify/seasondoubt.js --json b.json --against a.json [--profile file.json]             # 104.2 min on 12 processes
node verify/seasonoutfits.js --root <dir> --json c.json [--profile file.json]               # 0.5 min
node verify/seasonoutfits.js --json d.json --against c.json [--profile file.json]           # 4.1 min
node verify/seasonneck.js a.json b.json                                                     # under 1 s
git show v1.44:tests/fixes.json > old.json && node verify/fixesdiff.js old.json tests/fixes.json
```

`verify/seasondoubt.js` judges five cases for every profile: summer and autumn with the estimate and with "same as winter", and winter itself. It compares each with the older tree, and "same as winter" with this tree's winter, row by row.

**Measured on 19 December, against a v1.44 tree** (none of the earlier figures against 1.43 is carried over). Profiles: the grid of `verify/skins.js` (228 photo skins and 60 word skins), the demo, and the owner's profile, read at run time only. Each photo range was judged whole, as the page's background does. The photo grid, 228 skins × 82 colours = 18,696 rows:

| case | "depends on your exact skin" | clash that suits somewhere | best at the neck changed |
|---|---|---|---|
| summer, estimate | 1,570 → 4,230 (+2,660 −0) | 1,260 → 1,776 (+516 −0) | 972 |
| autumn, estimate | 1,598 → 4,273 (+2,675 −0) | 1,244 → 1,784 (+540 −0) | 1,010 |
| summer or autumn, same as winter | 1,560 → 4,315 (+2,755 −0) | 1,258 → 1,848 (+590 −0) | 1,078 |
| winter itself | 4,315 → 4,315 | 1,848 → 1,848 | 0 |

- **Judged as:** in all four cases the 228 photo skins went from a word's range to a photo's. The median range was 868–891 hex colours on 1.44 and is 148,148–151,036 on 1.45.
- **None lost, no tier as read changed,** in any group or case.
- **"Same as winter" equals winter itself, row by row.** On 1.45, in summer and in autumn:
  - the photo grid: 0 of 18,696 rows differ, with 4,315 and 1,848, winter's counts;
  - the word grid: 0 of 4,920 rows differ (416 and 331);
  - the demo: 0 of 82 (22 and 10);
  - the owner's profile: 0 of 82 (4 and 8).
- **No change at all:** the 60 word skins in every case, and the owner's profile (its skin picked by name, judged as a word): 5, 4, 4 and 4 "depends" marks in the four cases, as on 1.44.
- **The demo** (a photo with paper), 82 colours:

  | case | "depends" | clash that suits somewhere | best at the neck changed |
  |---|---|---|---|
  | summer, estimate | 11 → 28 | 3 → 6 | 5 |
  | autumn, estimate | 8 → 25 | 6 → 9 | 5 |
  | summer or autumn, same as winter | 7 → 22 | 8 → 10 | 4 |

These are the same figures that were measured against 1.43 before the split. 1.44 changed nothing in these cases (`verify/skinkey.js`), so that was expected; it was measured again, not assumed.

**What "best at the neck changed" counts** (`verify/seasonneck.js`, from the two outputs above).
- **The unit is a row:** one profile and one library colour, as in the other columns. The value is the best tier that colour gets in a tie, scarf or pocket square anywhere in the skin's range (`scoreColour`, `tierAccentBest`). It is not a colour shown as best, an order or a score.
- **Why it changes when no tier as read does:** the tier as read comes from the skin as read, which 1.45 leaves alone. The best tier at the neck is the best over the range, and 1.45 judges a worked-out skin over a photo's range, about 150,000 hex colours instead of about 900. A best over a much larger set can only stay the same or get better.
- **Every change is an improvement:** 972, 1,010 and 1,078 better, 0 worse.
  - Summer with the estimate: 3 → 2 in 256 rows, 2 → 1 in 456, 3 → 1 in 260.
  - Each of these rows is also a row whose best tier over the range changed, the same way.
  - In 516, 540 and 590 of them the best tier crosses into tier 1 or 2. These are the rows that gained the note "a clash that suits somewhere" (+516, +540, +590).
- **Three examples from the grid.** Each was checked on both trees by putting the colour in the Palette study's Accent place, with the range judged whole:
  - photo `#402c23` (L* 20), demo hair; summer, estimate; Chocolate: tier 3 as read and at the neck; best at the neck 3 → 2;
  - photo `#f0cbaf` (L* 84), demo hair; summer, same as winter; Sand: 3 → 1;
  - photo `#c79d85` (L* 68), dark hair; summer, same as winter; Greige: 2 → 1.
- **Only the face check reads it** (`js/checks/skin.js`, `skinSoft`), and only for a piece at the neck whose tier there as read is 3 or 4. That clash is a note, not a failure, when the best tier at the neck is 1 or 2.
  - Of the changed rows, 24, 26 and 32 are tier 1 or 2 at the neck as read, where the face check never asks.
  - All the others (948, 984 and 1,046) were already notes for closeness to the skin, and 6 in autumn for heaviness.
  - No failure becomes a note, so no score and no verdict moves. On the demo, the same holds for 5, 5 and 4 rows.
    (Found later: with marked redness in summer it does. See "Outfits that can be worn", at the end.)
- **On the Palette tab nothing shows it.**
  - The colour lists and their marks use the tier as read and the worst tier ("depends on your exact skin").
  - The study's Accent place runs the face check, but in the study that check gives the same sentence, the same score (0.6) and the same "Works" for the three examples on both trees.
- **In the Dresser, only the wording of a tie or scarf can change**, never the verdict or the score.
  - The face check prefers "It depends on your exact skin…" to "Close to your skin alone is a note…" when a clashing tie or scarf suits somewhere in the range. On 1.44 the closeness sentence showed; on 1.45 the exact-skin one does.
  - Seen on the first example and on the demo with a salmon tie in summer: score 0.6 and "Works" on both trees.
  - `verify/seasonoutfits.js` compares verdicts and scores, not wording.
- **Intended:** it is the same widening as the other two columns, and winter itself already gives these tiers: "same as winter" equals winter row for row, this column included.

**Dresser:** the 800 regression outfits (`verify/seasonoutfits.js`, the generator of `tests/regression.js`), judged with each range settled whole:
- **The demo:** no verdict changes in any of the four cases. Only the face check moves: from 1 to 0.9 on the same 40 outfits in each case. No other check's score moves. The wording of a face check can change (see "best at the neck" above); the script does not compare wording.
- **The owner's profile:** no verdict and no check score changes in any case.

**The test:** `tests/seasondoubt.js`.
- With "same as winter", every tier and mark in summer and autumn equals winter's.
  - **All 290 profiles at release size** (`VALET_RELEASE=1`, with the owner's profile): 0 differences, in 199 s on one core. Of that, 137 s went on the three ranges judged whole.
  - **Before a commit:** the demo and the first 60 grid profiles of a seeded order, 17 s.
  - **At release:** all 288 grid profiles and the demo.
- **The ranges judged whole, at release:** the demo, the only photo with a sheet of paper (the grid's 228 have none), and the lightest and deepest grid photos (L* 92 and 20), both without paper. These are the ends of the lightness ladder, where the ranges differ most in shape. A range judged whole took 22, 14 and 12 s on these three, about 2.4 min for three seasons; all 229 photos would take about 2.5 hours. `--all` judges every photo range whole.
- An estimate is judged as its winter skin: from a photo when winter's was read from one, with a range of the same kinds of region.
- **The mutation check** puts 1.44's handling back (a worked-out skin counted as set by hand, its word dropped). Both checks must then fail on the first ten photo skins: 520 and 20 differences.

**The page, in a browser** (Chromium, the demo):
- In Summer and in Autumn the skin is judged from the photo. The Palette shows "Checking your exact skin…" until the background is done, then the marks.
- The opening line's count of colours at the face that depend on the exact skin went from 14 to 15 in Autumn as the check finished.
- Counted over all 82 colours from the page's own analysis and background result: 28 in Summer and 25 in Autumn, as measured in Node.
- No console errors.

**The page records, compared, then re-made on 1.45** with the Playwright tools. Each tool's own exit code and counts were read.
- **Compared first, without `--update`; both exited 1:**
  - `tools/palette.py`: 18 parts differ, 9 in the demo's summer and 9 in its autumn (tiers, core, pairs, pair lists, trios, pairs by face, pairs with the study, card, profile). Nothing differs in the demo's winter or the other six colourings.
  - `tools/fixes.py`: 118 of 180 cases differ. The tool prints only the first ten, all summer. The full list comes from the re-made record against the committed one, case by case: 59 summer, 59 autumn, 0 winter, with the seeded outfits and the profile unchanged.
- **Re-made with `--update`; both exited 0:**
  - `palette.py`: 7 colourings written. Only the demo's summer and autumn differ from 1.44's record.
  - `fixes.py`: 60 outfits, 180 cases, 1,451 fixes (1,454 on 1.44) and 999 presses.
  - Both records are byte for byte the ones made on the 1.43 base before the split.
- **The fixes, 1,454 → 1,451** (`verify/fixesdiff.js`, every case of both records):
  - Winter: 491 → 491, nothing changes.
  - Summer: 506 → 504. Autumn: 457 → 456.
  - The net −3 is not three fixes taken away. 145 fix buttons left and 142 came.
  - **120 checks (61 summer, 59 autumn) offer the same garments in another colour.** Every colour that left is taupe (97) or white (48), and the colours that came are mostly chocolate, charcoal and black.
  - **The cause:** on the demo, white and taupe now depend on the exact skin in summer and autumn: tier 1 as read, worst tier 3 over the range (2 and 1 on 1.44). Winter already has them that way. At the face the suggestions put a colour that depends after the ones that hold either way (`js/suggest.js`, 1.29). A fix offers the first of the top six suggestions that fits the garment (`js/dress.js`), so white and taupe are no longer reached.
  - **Four checks of outfit 56, and one of outfit 0, change their list in each of summer and autumn:**
    - Outfit 56, a peach t-shirt with a dusty pink bow tie and a stone field jacket. On 1.44 it offered "Try White t-shirt" under the face check, the light-dark step and the colour-family count. White is no longer in the t-shirt's top six, and none of the six that are fits a t-shirt ("care"), so no t-shirt colour is offered. That is 3 fixes lost in summer and 3 in autumn. Taupe gives way to chocolate for the bow tie and the field jacket.
    - In autumn the face check also covers the field jacket, so "Try Chocolate field jacket" takes the second place the t-shirt left (1 fix gained).
    - Winter already offers exactly these fixes for outfit 56.
    - Outfit 0, the temperature check (tan boater, lavender scarf): "Try White boater" becomes "Try Charcoal boater". "Try Sky blue scarf" is added in summer and autumn (2 gained): with sage, white, taupe and mid grey out of the scarf's top six, sky blue enters it, and it fits a scarf.
    - Net: −6 + 3 = −3.
  - **Observation, not a 1.45 finding:** a fitting colour that depends on the exact skin is never offered when the six colours ahead of it do not fit the garment, as for this t-shirt. Winter already does this for outfit 56. Recorded in HANDOFF to look at with the Dresser.
- **Times:** 5.7 min (palette) and 42.4 min (fixes) with the grid measurement running on every core; 129 s and 931 s in the runs before the split, made under unrecorded load.
- **The pre-commit set after the explanations above** (README, appendix, two verify scripts): every part passed, typecheck exit 0, `seasondoubt.js` 16 s. It took 19.6 min (1,175 s), against 9.0 min earlier the same day. The machine was busy with other work: load average 37 over 5 minutes and 47 over 15, on 12 cores. This is outside MAINTAINING's "about 7–10 minutes", which is left as written for the owner to decide.

# verify/seasondoubt.js --estimate: the summer estimate's tan, forehead and cheek (1.46)

Until 1.46 the estimated summer skin added the mean change of Jiang et al. 2022 over all four sites they measured, the back of the hand included: L* −2.7, a* +0.9, b* +0.3 (`TAN` in `js/engine.js`). The comment called it the change "on the face and neck". Since 1.46 it is the mean over the forehead and cheek (Table 2, p. 10, the two sites averaged): L* −2.55, a* +0.70, b* +0.40. It is `PARAMS.tan` in `js/rules.js`, lettered A: measured, for that population.
- It is still one point: no spread of the tan yet (that is 1.47).
- The comment, the help text and How it works now name the sites and the population (103 students in Anshan, China, no very light skin and 3 light readings), and say that on lighter skin the figure is used beyond it.
- "Same as winter", a summer skin of one's own, and winter and spring are not touched. Autumn moves by half as much.

```bash
git archive v1.45 | tar -x -C <dir>
node verify/seasondoubt.js --estimate --root <dir> --jobs 3 --json a.json [--profile file.json]   # 116.6 min on 3 processes
node verify/seasondoubt.js --estimate --jobs 3 --json b.json [--profile file.json]                # 105.2 min on 3 processes
node verify/seasonoutfits.js --root <dir> --json c.json [--profile file.json]
node verify/seasonoutfits.js --json d.json --against c.json [--profile file.json]                 # 1.6 min
```

`--estimate` judges only the two cases the tan reaches, summer and autumn with the estimate. The two runs were compared row by row (a short script over the two JSON files, kept outside the repository). `--against` refuses two runs that judged different cases.

**Measured on 20 December, against a v1.45 tree.** Both runs exit 0, 290 profiles × 2 cases × 82 colours. Each photo range was judged whole, as the page's background does.

| group, case | tier as read changed | "depends on your exact skin" | clash that suits somewhere | best at the neck changed | profiles with any change |
|---|---|---|---|---|---|
| 228 photo skins, summer | 100 | 4,230 → 4,236 (+76 −70) | 1,776 → 1,786 (+42 −32) | 8 | 107 |
| 228 photo skins, autumn | 16 | 4,273 → 4,287 (+36 −22) | 1,784 → 1,790 (+12 −6) | 8 | 44 |
| 60 word skins, summer | 25 | 414 → 411 (+14 −17) | 333 → 338 (+15 −10) | 12 | 32 |
| 60 word skins, autumn | 2 | 388 → 388 (+2 −2) | 355 → 353 (+0 −2) | 0 | 4 |

- **Why the tier as read changes now** (1.45 changed none): the tan itself moves the skin as read. The new tan is 0.15 L* lighter, 0.20 a* less red and 0.10 b* more yellow than the old one; on the demo that turns the summer skin's hue 2.4° toward yellow (below).
- **The demo:** the estimated summer skin goes from `#dfbbb2` to `#dfbcb2` (hue 39.2° → 41.6°). The autumn skin rounds to `#e2bfb6` on both trees, so autumn does not change at all. In summer, of 82 colours (tier as read / worst / best / best at the neck):
  - Stone, Oatmeal and Beige: 2/3/1/1 → 3/3/1/1;
  - Apricot: 2/3/2/2 → 3/3/2/2;
  - Ivory: 1/3/1/1 → 2/3/1/1;
  - Mustard: 2/2/2/2 → 2/3/2/2 (now depends on the exact skin);
  - "depends on your exact skin" 28 → 25, a clash that suits somewhere 6 → 10. Ochre and every other colour are unchanged.
- **The owner's profile** (its skin picked by name, read at run time only): 0 rows change in either case.
- **Dresser** (`verify/seasonoutfits.js`, the 800 regression outfits): only the demo in summer with the estimate changes. The verdict or its counts change on 88 outfits:
  - the verdict itself on 4: Works → One fix away on 2, One fix away → Start again on 2;
  - the same verdict with more failures or warnings on 84;
  - checks moved: face on 91 (0.9 → 0.6 on 82, 1 → 0.6 on 6, 0.8 → 0.6 on 2, 0.6 → 0.9 on 1), a clash note (0.45) on 26, budget on 1, step on 1.
  - These follow the colours above: stone, oatmeal, beige and ivory near the face are a tier worse in summer.
  - The demo in autumn, "same as winter", and the owner's profile in every case: 0 of 800.
- **The records:** re-made on 1.46 after a compare run without `--update` showed what moved; both exit 0.
  - `tools/palette.py`: 15 of the 7 colourings' parts differed, all from the tan. These were the demo's summer tiers, notes, core colours, pairs and card. The Winter and summer box of every profile card quotes the tan ("2.7 L* darker" → "2.5"; 2.8 → 2.5 on the deep skin), and on the demo "6 colours change tier" → 3.
  - `tools/fixes.py` (180 cases, 999 presses): 15 cases differed, all in summer. `verify/fixesdiff.js`: fixes 1,451 → 1,452, summer 504 → 505, winter and autumn unchanged. 25 checks with fixes differ, in 12 outfits. Some are the same fix under a check that moved one place, as checks above it came or went; the face check (the card's first row) now offers a fix in 9 outfits where it offered none, and in outfit 54 it still fails but no longer offers sky blue. Colours offered less: chocolate 5, moss 3, charcoal 2, sky blue 1; more: chocolate 7, charcoal 2, cornflower, sky blue and marine 1 each.
  - Times: 2.1 min (palette) and 15.6 min (fixes) for the compare run; the re-made fixes record took about 35 min beside a full machine.

# tools/smoke.py --summer: the Summer skin control (1.47)

1.47 redesigns the Summer skin control on the You tab, from the mockups of 18 December. It changes no colour, tier, mark or verdict: only the page's words and controls.

**The issues, confirmed on the page at 1.46 before the change** (the demo in Chromium, desktop and phone):
1. "My own" was a disabled button, a status light explained only by its tooltip. It was the only disabled control on the You tab in Summer.
2. The ways to set a summer skin, the Depth chips above it and a summer photo, were not linked to it. With the estimate, no Depth chip was marked.
3. Nothing showed the winter and summer skins or put the change into words.
4. `js/ui/you.js:62`: in Summer the White reference row read "not set", though an estimate needs no summer paper.
5. `you.js:67`: in Summer the Depth chips, the Undertone and a photo sample wrote the summer skin, and nothing said so.
6. `you.js:165–166`: in Summer the Undertone showed Pink picked, while in Winter none was (the demo's undertone is not set).
7. `you.js:93`: "What this sets. Depth: …" gave `depthLevel`, three bands of its own (light above L* 62, medium above 45, deep), and did not say whose skin. With the Tan chip it said "medium".

Outside the control, left for the interface review: on the Measurements tab's guides, "From a garment" is disabled with only a tooltip (`you.js:424`). In Autumn and Spring, "What this sets" now says whose depth it is, but the rest of those cards is unchanged.

**Since 1.47:**
- Four choices, all enabled: Hardly tan (`mode: 'same'`), Light tan (`'estimate'`), Deeper tan and From a summer photo (`'own'`, by a depth or a photo). Deeper tan and From a summer photo wait for a depth or a photo. Until then the page says which skin Valet still uses, and nothing is stored.
- In Summer the Depth chips sit under Deeper tan ("The depth you reach by late August"). The Undertone control is replaced by a line: the summer undertone is the winter one (the name the winter skin is closest to), or a summer photo's own. A deeper tan can no longer be given an undertone other than winter's. The help text already said to keep it.
- The winter and summer skins side by side, with the change in the chips' names and in L*. On the demo: "Depth Light in both: lightness L* 81 → 79, darker".
- What is known about the summer skin:
  - Light tan: "Estimated, not measured", Jiang et al.'s population, and "Valet doesn't yet widen the doubt for this". It is true for 1.46's point tan and **changes when the tan box ships**.
  - A winter skin above 55° ITA (`PARAMS.tanStudyITA`, B: the ITA° categories of Jiang's Table 5) is told that no one in the study had skin as light; one from 41 to 55° that only 3 readings were.
  - Hardly tan: the winter skin and its doubt all year. Deeper tan: a word's doubt. A summer photo: a photo's doubt.
- The summer White reference row says "not needed" unless From a summer photo is chosen.
- "What this sets" names the depth with the chips' names (the one nearest in L*, as `nearestNamed` does for a photo) and whose skin it is, in every season.
- How it works (section 3) and the season help text name the four choices.

**The test:** `tools/smoke.py` now checks the control in Summer, on both widths:
- the four choices, none disabled;
- Hardly tan and Light tan set their modes;
- Deeper tan then Tan sets the summer skin to Tan, and "What this sets" says "The depth of your summer skin: Tan";
- the summer paper reads "not needed" with the light tan, and From a summer photo offers its button;
- in Winter, "What this sets" names the winter skin.

`--summer` runs only this part. **The mutation check:** on 1.46's page (`git archive v1.46`, `--page <dir>/index.html`) it must fail. It does, exit 1, with 7 problems on each width: the old choices, the disabled "My own", no Light tan, Deeper tan or photo choice, and "Depth: light" in Winter.

**Screenshots and the browser check:** before and after, desktop (1280 × 900) and phone (390 × 844), with 0 console errors or warnings. They were made by a script kept outside the repository.

**The records:** compared on 1.47 without `--update`, so none is re-made:
- `tools/palette.py`: "the page shows all 7 colourings exactly as recorded", exit 0, in 2.5 min.
- `tools/fixes.py`: 180 cases, 1,452 fixes and 999 presses exactly as recorded, exit 0, in 16.2 min.
- `tools/smoke.py` (all of it): exit 0 on both widths.
- **`tools/flows.py` exits 1, but not because of 1.47.** Its whole walk (170 steps, 85 on each of the two widths) is the same on v1.46 and on 1.47: 0 differences. Against `tests/flows.json` all 170 steps differ, each in the text shown and none in the stored outfit, garments or saved outfits. The record was last made at 1.31 (`fde91af`, 4 December), and no release step runs `flows.py`, so wording and verdicts changed since have built up in it. This is a finding in REGISTER-PENDING. The "30 steps" given there is the tool's print limit, not the count: `flows.py` prints its first 30 differences and then how many more there are.

# The browser tools wait, count and run at release (23 December 2026, no version)

No page file changes. What changed is how the browser tools (`tools/`) and the record replays (`tests/`) read, report and run.

**The browser tools wait for the page to finish** (`tools/settle.py`). They used to read after a fixed time, 0.1 to 1.2 s. On a busy machine that is too early: after a season switch, the line under "Any colour" in the Dresser's editor was read blank. Now each read waits until all of this holds:
- no timer or idle work set by the page is still due;
- What goes together is worked out for the profile and season shown. This asks for the result itself, not for the timer that starts it, so it holds however that work is cut up;
- the background skin check is not running (where it runs: not on a page opened from a file);
- nothing on the open tab is blank, loading or "Working out".

If that never comes, the tool stops with exit code 1 and says what was still open. It never reads anyway.

- **Repeated walks of `flows.py`, compared whole (170 steps each):**

  | walks | how | load (12 cores) | different from a quiet walk |
  |---|---|---|---|
  | 10 | five at a time on 3 cores | 1.7–6.5 | 0 |
  | 10 | six at a time on 1 core, each 5 to 10 times slower | 9.1–16.4 | 0 |
  | 10, the old wait of 400 ms put back | five at a time on 3 cores | 2.8–4.4 | **9**, at 1 to 4 steps each, all at the two season switches |

- **Sliced work.** On a page changed to do the Palette's work in 60 pieces without timers, the wait lasted to the end 4 times of 4. With the condition on the result taken out, it ended during the pieces 4 of 4.
- **A signal that never comes:** "STOPPED … What goes together is not worked out for this profile and season. Nothing was read.", exit code 1.
- **Changed:** `flows.py` and `smoke.py` (fixed waits throughout), `printcheck.py` (the same), `palette.py` and `fixes.py`. The last two waited for the skin check, but had fixed waits before it and read anyway after 20 s and 120 s. `palette.py` could also read wrong for another reason: What goes together keeps the colour near the face chosen for the profile before, so its record depends on the demo being drawn first, which a fixed 300 ms did not ensure. `cssusage.py` uses the walks of the other two.

**The total comes first, and a cut list says so.** The first line is the total, with "showing 30 of 170" when the list is cut; `--every` prints everything.
- **Changed:** `tools/flows.py`, `palette.py`, `fixes.py` (total last, two of them cut without a word); `tests/palette.js`, `tests/fixes.js` (total last, cut without a word); `tests/regression.js`, `tests/agree.js`, `tests/seasondoubt.js`, `tests/skinexact.js` (total first or missing, cut without a word); `tests/taste.js` (the count of moved verdicts was last).
- **Already did it:** `tests/verdicts.js`, `fitcheck.js`, `consistency.js` and `tier4weights.js` give the count first, then examples marked "e.g.".
- **Also fixed:** `fixes.py` paired the cases with the record's and would not have seen a missing one; `palette.py` did not look for a part gone from the page, nor compare the profile.
- **Earlier claims checked** (this file, the register, the audit report, MAINTAINING and the revision notes): only the two about `flows.json` rested on a cut list, "30 steps" and "identical line for line", and both were corrected on 23 December. 1.45's 118 cases came from the total, and its details from the record; 1.45's 18 and 1.46's 15 palette parts were under the limit of 20.

**`tests/flows.json` is re-made on 1.47,** after each of its 71 text changes since 1.31 was traced to its release with nothing left over: `verify/flows-trace.md`.

**A summer photo in `smoke.py`** (also with `--summer`). A generated picture, flat patches of known colours in 0.6 of full light, is uploaded over http, once with its own white paper and once without; the paper and the cheek are clicked as a person would. The skin shown, the skin scored and the skin sent to the background check must be the same, and be the photo's:
- with paper, the true skin `#c08e70` within 2 of 255 a channel (it comes out `#c18e70`, rounding in the file and back); without, exactly the colour in the file, `#997058`;
- on the wide window the background's result must also equal the one worked out again from the profile shown.
- **Mutation check:** with 1.44's fix taken out of `skinKey`, only the case without paper fails, on both windows: the page shows `#997058` and the background judges `#98705a`, the winter photo's paper applied to it.

**`node tests/run.js --release` runs the four browser tools** (`smoke.py`, `flows.py`, `palette.py`, `fixes.py`) beside the 28 Node files. Each is judged by its own exit code and by its total line: nothing may differ, and it must have compared as many steps, parts or cases as the record holds (24 parts for `smoke.py`, which has no record). `--only=flows.py,units.js` runs some and records nothing.
- **Without Playwright** or its Chromium the run fails at once, exit code 1, before the other tests start.
- **Mutation check:** one wrong thing in each tool, on a copy: a letter added to one tested combination in `palette.json`, to one fix's label in `fixes.json` and to one line in `flows.json`, and one wrong expected text in `smoke.py`. All four were marked failed, each with exit code 1 and its count, and the run ended with exit code 1.
- **The time:** 27.1 minutes for the whole run, 32 of 32 ticked, on 12 cores beside other work (load 0.9 at the start, 11.3 at the end). `fixes.py` took 1,626 s and `consistency.js` 1,471 s; `smoke.py` 258, `palette.py` 224 and `flows.py` 42. Without the browser tools it was 14.0 minutes for 1.47, on a quiet machine (load 0.5 to 1.1), so the two are not like for like. This run was on a copy of the tree, so it recorded no commit. Alone, `fixes.py` took 16.1 minutes (load 8.1 to 4.3), so a release run cannot be shorter than that.

# verify/pairface.js: the colour near the face What goes together opens on (1.48)

Until 1.48 the Palette's "What goes together" kept the colour it had opened on as if somebody had chosen it, so after a season switch or another profile it could stay on the old one's (`verify/REGISTER-PENDING.md`). No tier, mark or verdict changes in 1.48, only which colour's lists are shown first.

**The rule** (`js/study.js`, `newPick`, `keepPick`, `faceFor`):
1. With nothing chosen, the first colour of the core palette, worked out again after every change and not kept.
2. A colour chosen by hand is kept through edits and season switches while the core palette has it.
3. When the palette loses it, back to the automatic pick. It does not come back by itself, also when the change was made with another tab open.
4. When the whole profile is replaced (the demo, a file, erasing: all three go through `applyState`, `js/ui/main.js`), a chosen colour is dropped.
5. A colour put near the face in the study is followed, as before: it becomes the chosen one, and while it stays in the study it comes before the first of the palette.

**Before and after** (nothing chosen, the study empty; `--old` runs 1.47's line):

| change | 1.47 | 1.48 |
|---|---|---|
| season to season, 60 grid skins picked by name | 0 of 720 | 0 of 720 |
| season to season, 228 grid photos | 96 of 2,736 | 0 of 2,736 |
| season to season, the demo; the owner's profile | 0 of 12; 0 of 12 | 0 of 12; 0 of 12 |
| one profile replaced by another, winter, the grid and the demo | 16,603 of 83,232 | 0 of 83,232 |

```
node verify/pairface.js [--old] [--profile file.json]     # about 2 minutes; counts only
```

**The tests:**
- `tests/pairface.js` (new, Node): 18 cases over the five lines and the end of the skin check, then season switches and replaced profiles over the grid (36 of 288 profiles before a commit, all of them at release). The same cases with 1.47's line must fail, inside the test itself.
- `tools/smoke.py --pairs` (part of `smoke.py`, so of the release run): 6 parts in Chromium, over http, on the wide window. It uses the page's own controls: the demo's button, a file opened, erasing, the season switch, redness, the chips, the study. What it compares with is a new window given the same stored profile.

**The end of the background skin check.** On the grid's 228 photos and the demo, in winter, judging the whole range changes the core palette on 96 and takes a colour out of it on 85, but never moves the colour it opens on. So `smoke.py` has two cases:
- a real one: on the photo `#ffe2d4`, Mint is chosen while the check runs and is no longer in the palette when it ends; the page goes to what a fresh load opens on;
- a made one: the demo's real answer, with Mid grey said to be safe. The palette then opens on Mid grey and still has Charcoal, where 1.47's line stays.

**Mutation checks** (`smoke.py --pairs --page`, on copies):

| copy | fails | on |
|---|---|---|
| 1.47's page | 7 problems, 4 of 6 parts | nothing chosen (a file over the demo, its summer); a chosen colour after the demo, a file, erasing; a colour lost with another tab open; the end of the check |
| 1.48 with 1.47's line back (the page keeps its own pick) | 2 problems, 2 parts | nothing chosen, its summer; the end of the check |
| without the call in `applyState` | 2 problems, 1 part | a chosen colour after the demo and a file |
| without the call in `update` | 1 problem, 1 part | a colour lost with another tab open |

Following the study is the same in 1.47, so none of these breaks it; with that taken out of `faceFor`, `tests/pairface.js` fails.

**The records.** Compared before anything was re-made: `flows.json` 0 differences in 170 steps; `palette.json` 9 differences in 98 parts, three in each of three colourings. `tools/palette.py` shows the demo first, so the record itself held the demo's Charcoal `#3d4045`, left over:

| colouring | opened on | opens on, the first of its own palette |
|---|---|---|
| demo, skin set by hand | Charcoal `#3d4045` | Mid grey `#8e9196` |
| warm, typed in | Charcoal `#3d4045` | White `#f7f6f2` |
| deep, typed in | Charcoal `#3d4045` | Stone `#c9bfa8` |

In each, the three parts are the colour (`pairFace`), its two lists (`pairLists`) and the same in the panel's text (`pairs`). The new lists equal, line for line, what the old record already held for that colour (`pairsByFace`), and the text outside them is unchanged. Nothing is left over, so the record was re-made.

# What erasing leaves in the browser (1.49)

Until 1.49 "Erase my profile" left the background skin check's saved results in the browser (`valet.exactSkin`), each filed under the colouring it was worked out for; so did the demo and an opened file, and a check still running saved its result afterwards. The finding is in `verify/REGISTER-PENDING.md`.

**What it does now:**
- **Erasing or replacing the profile** (`applyState`, `js/ui/main.js`) stops the check, removes every saved result and the ones in memory, and clears the photo: its pixels, the magnifier's, the marks, the file in the field. An answer already on its way from a stopped check is neither used nor saved. A season switch or an edit keeps the results. The cost: a photo profile opened again is checked again, in the background.
- **Results left by an earlier version:** the first time the page opens, results saved by another version are removed, all of them. The profile's own could not have been used either: results count only for the version that saved them, since 1.41. So it does not need to tell whose they are.
- **Erase everything** removes the five names in `V.STORED` (`js/ui/core.js`), one by one, never the whole storage, because other pages share the address. Then the page opens afresh. Opening the page with nothing stored now stores nothing; before, it wrote an empty profile at once. Another window with Valet open opens afresh too, since it would write its profile back at its next change.
- **Colours from photos:** closing that window now also drops the canvas that showed the photo.

**The line under the buttons** says in short what stays; its link (`#privacy`) opens section 17, which has the full list.

**Tests:** `tests/stored.js` (every name a script stores under is in the list; three built-in mutations) and eight parts of `tools/smoke.py` (`--erase` alone, about 3 minutes), over http, with an invented profile whose colours are nowhere else in Valet and two entries that are not Valet's. "Left" means any of its colours in any stored value.

**In Firefox** (`--erase --firefox`, Playwright's Firefox 162.0.1): the same eight parts, 0 problems. 1.48's page, erasing that keeps the results, a late answer used and no save guard fail there too. The other browser tools run in Chromium only.

**Mutation checks** (`smoke.py --erase --page`, on copies; each fails, exit 1, and only in the part named):

| copy | fails on |
|---|---|
| 1.48's page | seven of the eight parts; the eighth, a season and an edit keeping the results, was right before |
| erasing keeps the results | Erase my profile; erased while the skin is checked |
| the demo keeps them | the demo over a profile |
| a file keeps them | a file over a profile |
| a late answer is used | erased while the skin is checked: the result is saved |
| the check is not stopped | the same: not stopped |
| the photo is not cleared | the photo on the page |
| results of another version stay | results left by 1.48 |
| an edit removes the results | a season and an edit keep them |
| a name missing from the list | Erase everything: the photo crops are left |
| opening the page stores an empty profile | Erase everything: the profile's entry is back |
| the whole storage emptied | Erase everything: the entries that are not Valet's are gone |
| a save allowed before the page opens afresh | Erase everything: the profile is back |
| the second window not told | Erase everything: its profile comes back |
| one word of the line changed | Erase my profile: the line is not as agreed |
| the line's link goes nowhere | the same: the Privacy section is not shown |
| on a phone the tab bar covers the section's heading | the same, at 390 pixels only |
| the Privacy section leaves out the Fit tab | the same: it is not named |

# What goes together in slices (1.50)

Until 1.49 What goes together was worked out in one block after every change of profile or season, and the page did not answer meanwhile. The findings are in `verify/REGISTER-PENDING.md` ("The page freezes for a moment", "What goes together: the old lists stay on the page").

**How it works now:**
- **Steps** (`js/study.js`, the `...Steps` functions): the same rules as before, written as generators that pause before every `fitFor` and every check. `pairList`, `tested` and `comboVerdict` are those steps run to the end, so there is one copy of the rules.
- **One job** (`js/ui/palette.js`, `startPairs`), for one analysis: first the two lists, then the tested combinations, in slices of about 12 ms. With the Palette open it starts at once; otherwise in idle time after the same 600 ms as before. The slices follow each other by messages, not timers or idle calls: in Chromium, 30 slices of 12 ms took 362 ms by messages, 459 ms by timers and 1,400 ms by idle calls.
- **A change of profile or season** stops the job and takes the old lists and combinations off in the same moment. "Working out which of your core colours go together…" stands in their place.
- **The end of the background skin check** changes no profile, so everything stays, under the Palette's own "Checking your exact skin…" line, and changes once, when all of the new is ready. That line now also stands over the lists while the check runs.
- **Another colour near the face** is marked at once. The lists on the page say which colour they are for, so they stay, dimmed, until the new ones replace them. A second tap drops the first one's work. A colour put in the study does the same.
- **No jump:** the panel keeps its height until all is ready, so nothing under it moves before the end.
- **The keyboard:** redrawing gives the focus back to the same button, or, if it is gone, to the colour chosen near the face. (Until 1.49 every redraw lost it.)
- **A screen reader** hears it from a line of its own (`#pairsSay`, `role="status"`, which waits for the reader to finish): "Working out which of your core colours go together…", or "Working out what goes with Navy…", only if it takes more than 300 ms, then "What goes together is ready." After the skin check: "What goes together is worked out again for your exact skin." The visible words are not announced, or they would be heard twice.
- **The printed card** finishes what is left in one go.

**The same answers.** The answers of 1.49 and 1.50 were compared on the 288 skins of the grid and the demo, each in four seasons: 716,073 verdicts, 46,240 lists and 5,838 combinations, worked out in one go and in slices (the two lists for each of 23,120 colours near the face were also stopped part-way, at random, and then finished), 0 differences. The maintainer's own profile, counts only: 2,484 verdicts, 160 lists, 24 combinations, 0 differences.

**Tests:** `tests/slices.js` (no step holds more than one piece of work; the lists stopped after each of their steps, the combinations at 3 of 25 points, all at release) and seven parts of `tools/smoke.py` (`--slices`), at 390 × 844. The browser test holds the messages between slices, so it changes the season, the profile and the colour at chosen points and looks at every state in between, whatever the machine is doing. Every end state is compared with a fresh load.

**Mutation checks** (`smoke.py --slices --page`, on copies; each fails, exit 1):

| Taken out | Parts that fail |
|---|---|
| no cancelling, all three guards out: a job goes on for the old season | changed part-way |
| the old lists left on the page | a new season; changed part-way; what a screen reader hears; changed on another tab |
| the height is not kept | a new season |
| the focus is not given back | the keyboard's place |
| the end of the check takes the lists off | the skin check ends |
| the lists stay after the check, unmarked | the skin check ends |
| a second tap waits for the first | another colour near the face; the skin check ends |
| a tapped colour is marked only with its lists | another colour near the face; the skin check ends |
| nothing is said | what a screen reader hears |
| one piece, as before | changed part-way; another colour near the face; the skin check ends |
| 1.49's page | a new season; changed part-way; another colour near the face; the keyboard's place |

The first copy takes out all three places that stop a job. With one of them left the page is right, so a copy with only two taken out passes the test.

**The records** (compared, not re-made): `tools/palette.py` 0 differences in 98 parts, `tools/flows.py` 0 in 170 steps, `tools/fixes.py` 0 in 180 cases.

**Time.** 1.49 and 1.50 in turn (`verify/freeze.py --palette --page`), one quiet machine, 1-minute load 0.5 to 1.9; the middle of three runs at 4× and of two at 1×, in ms.

| From the change until everything is on the page (You tab: worked out) | 4×: 1.49 | 4×: 1.50 | | 1×: 1.49 | 1×: 1.50 |
|---|---|---|---|---|---|
| Palette open, to summer | 1,554 | 1,608 | +3% | 492 | 482 |
| Palette open, to winter | 1,353 | 1,399 | +3% | 454 | 444 |
| You tab open, to summer | 1,954 | 2,106 | +8% | 1,000 | 1,070 |
| You tab open, to winter | 1,792 | 1,942 | +8% | 918 | 1,025 |
| another colour near the face | 122 | 128 | +5% | 43 | 44 |
| a colour put in the study | 211 | 232 | +10% | 60 | 76 |

- **The longest block of this work** at 4×: 1,383 ms before, 18 ms now, over every run (the target was 50). At 1×: 454 and 14.
- **The two lists** are there after 239 and 214 ms at 4× (1,554 and 1,353 before): they come first, the combinations after them.
- **A tap on another colour** holds the page 3 ms at 4× (122 before).
- **Why slices of 12 ms:** the maintainer's rule was 12 ms if everything takes at most 25% longer than in 1.49 at 4×, otherwise 24. The most is 10%. Slices of 24 ms, timed in the same run at 4×, were at most 4% quicker, with blocks up to 29 ms.
- **One row is over 25% at 1×:** a colour put in the study, 16 ms longer (27%; two runs, 51 and 69 before, 75 and 77 now).

# The profile card, once (1.51)

The finding is in `verify/REGISTER-PENDING.md`, "The profile card scores the library again and again after a change".

**What changed** (`js/ui/you.js`):
- **Each reading once.** "Next check", the core palette and "Winter and summer" now read the same scores (`E.scoreCached`). "Winter and summer" uses the reading of the season shown instead of making it again; spring has winter's skin. In autumn there are three readings: autumn, winter and summer.
- **Only with the You tab open.** After a change on another tab the card is taken off the page at once (`profileCardLater`) and drawn when the You tab opens (`showProfileCard`, called by `showTab`). So the first opening of the You tab after such a change now takes the time the change took before. Nothing else reads the card; the printed cards have their own.
- **What goes together** may now be the first to need the scores, so in idle time it scores the library a colour at a time (`scoreSteps`, `js/study.js`), after reading a word's range row by row (`wordFaceSteps`, `js/engine.js`: the same code as before, with places to pause).

**The same card.** 1.50's card against 1.51's, letter for letter, in the four seasons, each both drawn with the You tab open and opened after the change was made on another tab: the 288 grid skins (2,304 cards), the demo (8) and the maintainer's own profile, counts only (8). With the background skin check finished: the demo (4) and four grid photos (16). 0 differ, and no old card was left.

**Tests:** three parts of `tools/smoke.py` (`--card`), over http. A change on another tab (seven of them, on four tabs) leaves no card on the hidden tab, and the You tab then opens on the card a fresh load shows; no library colour is scored twice for one reading; opened at another tab, the page works out no card.

**Mutation checks** (`smoke.py --card --page`, on copies; each fails, exit 1):

| Taken out or put back | Parts that fail |
|---|---|
| an old card shown after a change on another tab | changed on another tab |
| the old card left on the hidden tab until it is opened | changed on another tab; opened at another tab |
| the card worked out whatever tab is open | changed on another tab |
| the repeats back: the next check scores for itself | each reading scored once |
| the repeats back: the season shown is read again for Winter and summer | each reading scored once |
| the repeats back: Winter and summer score for themselves | each reading scored once |
| worked out at the start for a tab not shown | opened at another tab |
| 1.50's page | changed on another tab; each reading scored once; opened at another tab |

**The records** (compared, not re-made): `tools/palette.py` 0 differences in 98 parts, `tools/flows.py` 0 in 170 steps, `tools/fixes.py` 0 in 180 cases.

**Time.** `verify/hold.py` on 1.50 and 1.51, one quiet machine, 1-minute load 1.3 to 3.8, 4×, the middle of three runs: how long the change itself holds the page, in ms. Both with slices of 12 ms.

| Change | You tab: 1.50 | 1.51 | Palette: 1.50 | 1.51 | Dresser: 1.50 | 1.51 |
|---|---|---|---|---|---|---|
| a season not seen before | 351 | 184 | 400 | 236 | 413 | 246 |
| redness | 522 | 361 | 584 | 241 | 572 | 255 |
| a skin picked by name | 922 | 559 | 1,169 | 352 | 994 | 344 |
| back to a season seen before | 20 | 20 | 63 | 56 | 72 | 68 |
| back to a redness seen before | 19 | 19 | 64 | 57 | 61 | 53 |
| the You tab opened after a skin picked by name | | | 17 | 289 | 17 | 297 |

- **The load while it was timed:** 0.5 to 3.8 over the whole run, 1.50's times above included. Above 2, in at least one of the three runs of a row: every row of 1.51 in this table (up to 3.8), and four rows of 1.50, all with the You tab open (up to 2.3): redness, a skin picked by name, and the two that go back. Load makes times longer, so it can only have made 1.51 look slower here. Everything else was taken at 2 or below: `hold.py repeat` and `freeze.py` (1.50's section, and the last line here).
- **The scores asked for by the page** after a change, besides the core palette's own: 246 before, 164 now, all 164 different (`hold.py repeat`).
- **What is left:** with the You tab open, the card's readings, each once. On another tab, the library scored once for the core palette. Opening the You tab after a change made elsewhere takes the card's time.
- **What goes together** takes as long as in 1.50 (`freeze.py --palette`, the same run): longest block 19 ms, everything after 1,548 and 1,464 ms with the Palette open (1,608 and 1,399).

# The colouring boxes (1.52)

Until 1.52 the Skin, Hair and Eyes boxes on the You tab started from the photo's sample before the white paper corrected it (`verify/REGISTER-PENDING.md`, 2026-12-26). Since 1.52 they take one colour from one function, `trueColour` in `js/ui/you.js`, which is the engine's own correction, the same one the profile card and the verdicts use.

`tools/smoke.py --boxes` asks the page itself, with 150 invented photos: 30 skins (10 depths, 3 undertones), each with 5 papers, and eye and hair colours in turn. In every one:

- the name in each box is the card's, and the three sliders and the colour picker start at the card's colour (the sliders to their half step, and inside their ends);
- opening a box and its sliders changes nothing in the profile;
- one slider moved changes that value and leaves the other two as they were;
- each undertone button stores the card's depth, and the natural tone the card's hair colour;
- saving and reading the profile back gives the same colours, before and after each of those, so nothing is corrected twice;
- a summer photo with its own paper, and the winter skin shown in autumn, agree in the same way.

**Without white paper:** 30 of them with the correction switched off pass the same test. Against 1.51's own page, 120 invented profiles (no paper, the correction off, paper blown out, paper in shadow) give the same three boxes, letter for letter apart from the corrected sentence about the undertone, and the same stored colours after every undertone and tone button. One thing differs with or without paper: moving a slider no longer rounds the other two to their sliders' steps, or cuts them to their ends.

**Mutation checks,** part of the same run: the name, the buttons, the sliders and the picker each put back on the photo as taken; one slider setting all three; the correction applied twice where the boxes start; and applied again to a colour already set. Each is caught. 1.51's page fails.

**The question about colours set before 1.52.** A profile saved before may hold a depth or a hair colour set by the fault, and nothing in it can tell, because the photo's own sample was replaced. It is asked about once: the skin, or the hair, if chosen by name beside another feature from a photo that the white paper corrects. The eyes keep their sample, and no button stored a name for them, but the box suggested one from the uncorrected sample; they are asked about only if the confirmed name is that suggestion and the corrected sample gives another (`photoPattern`, `js/ui/core.js`). A profile with skin and hair both set by a button and no eyes from the photo has only the paper left of it, so it is not asked. The same run checks the exact text for the skin only, the hair only (and brows), both, the eyes only, all three and neither, stored in the browser and opened from a file; that it stays silent without white paper, with the correction off, with every name chosen, with eyes confirmed otherwise, and for a profile made since 1.52; that it changes nothing; that setting a feature again takes that one out, while an undertone or tone alone, which keeps the depth or colour, does not; and that once closed it stays closed after a reload, an erase and another old file. Five faults put into copies of the page are caught: hair never asked about, hair always named, every confirmed eye name asked about, a tone counted as setting it again, and the closing forgotten.

**The study and the message after opening a file.** `tools/smoke.py --erase` checks that the study is empty after the demo, an erase and a file without one, that saved combinations stay, and that the message names exactly what was kept: everything, some of it, nothing on a first visit, and nothing for a file that has it all. 1.51's page fails.

**The headings.** `tools/smoke.py --how` follows the 23 links in the contents of How it works on both windows: on 1.51's phone window 22 hide the heading, on 1.52's none.

**The records.** `tests/flows.json` differs in its first step on each window only: the study starts empty. `tests/palette.json` gains the new field `photoNote` in its seven profiles; no tier, mark, list or card differs. `tests/fixes.json` gains the same field in its one profile (added after the first release run on 1.52 stopped at it); none of its 180 cases differs.

**Found before the commit from now on.** `tests/profile.js`, in the pre-commit set, loads the page's own scripts in Node on a stand-in for the page, presses the demo button and compares the profile it stores with the ones in `tests/fixes.json` and `tests/palette.json`, names and values. On the commit where 1.52's first release run stopped (`4e48ade`) it names `photoNote`; on 1.52 it finds nothing. Four mutations are caught: a field added, one taken away, one added inside another, a value changed. It does not compare the colour the Palette is built around, which is stored only once the Palette is drawn.

## 1.53: the headline, the words and the reasons (2026-12-27)

**What changed:** wording, and how a reason is opened. No tier, score, verdict or fix.

**One source.** `clashKind` (`js/engine.js`) says what a colour near the face is: small, warm or cool, exact skin, close, heavy, or failing. The face check, the Dresser's headline and list, and the chart ask it.

**The headline agrees with its check** (`tests/headline.js`, in the pre-commit set): 8 kinds of outfit with each of the 82 colours on 16 colourings, kept or not, 18,528 outfits. Sixteen cases must each be met. "The rest can stay" may be said only when nothing else fails. Six faults put back are each caught, 1.52's headline among them.

**The words and the reasons** (`tools/smoke.py --words`, on a wide window with a mouse and a phone with touch): a tap or click opens the right reason on the Palette, What goes together, a theme, the profile card and the Dresser, compared with what `js/study.js` gives; Tab, Enter and Space do under Winter and summer; under the two headings the word isn't shown but is still read out; no text asks for a mouse; the two depths; the empty study's line. In the Dresser's list each colour carries its own mark only. Eleven faults put back are each caught.

**The message on a touch screen** (the same run, with real taps on a phone window): after each of seven kinds of change (a colour chosen, two sorts; Swap for; another piece opened; the piece taken off; Choose the best colours; another tab) the message about a piece is gone, or tells of what is worn now. Two faults put back are each caught: the message staying, and a changed piece read as it was.

**The records, 1.52 against 1.53.** Everything that isn't text was compared first and is equal:
- `tests/regression.json`, 800 outfits: every check's score, badge and section, every verdict, penalty, suggestion and best colours. The text of the face check differs in 326 (252 notes, 74 failures); no other check's does.
- `tests/palette.json`, 7 colourings: every tier, order, core palette, pair, combination and opening colour.
- `tests/flows.json`, 170 steps: every outfit, garment and saved outfit.
- `tests/fixes.json`: every fix, its label and what it changes.

## 1.54: the colours a button offers (2026-12-27)

**The fault.** Three places cut the ranked colours to a few before asking whether they fit, or never asked. Measured on 1.53, on the 60 outfits of `tests/fixes.json` in three seasons (the demo) and the 800 outfits of `tests/regression.js`:

| place | the 60, three seasons | the 800 |
|---|---|---|
| "Try …" under a check | no colour offered although one works: 18 checks in 5 outfits | not measured |
| Suggested for this outfit | 41 of 819 lists short although more fit, 12 of them empty | 43 of 800, 9 empty |
| "Swap for …" in the verdict | 25 of 122 offers break a rule, 12 bend one (9 while another colour works) | 84 of 624 break one (15 while another works), 109 bend one (60) |
| "… as trousers instead" | 13 of 85 give the piece a colour that breaks a rule there | 75 of 436 |

**The change.** `suggest` (`js/suggest.js`) takes `keep`, asked in the order of the ranking and before the cut. `offerFor` and `lowerFor` (`js/dress.js`) choose for the verdict's buttons: a colour that works; when none does, one that only bends a rule; when every colour breaks one, the best-ranked, and only if fewer rules fail with it than now; otherwise no button. As trousers, the colour for the piece is chosen with the new trousers on.

**After it,** on the same outfits: "Swap for" 94 work, 3 bend a rule where nothing works, 12 break one and leave fewer failures, 13 have no button (506, 57, 15 and 46 of the 800). No offer leaves more rules failing than before; on 1.53, 3 and 4 did.

**The fixes.** `verify/fixfinder.js`: 0 pieces are left without a colour that works. `verify/fixesdiff.js`, 1.53 against 1.54: the same 18 checks change and no other; 491 to 497 fixes in winter, 505 to 509 in summer, 456 to 461 in autumn. In four of them a t-shirt colour takes the place of a jacket's, since two fixes is the limit.

**Nothing else moves:** `tests/regression.json` and the 170 steps of `tests/flows.json` are as they were.

**Tests:** `tests/offers.js` works out by trying every library colour what each place may offer; eight faults put back are each caught, the code of 1.53 at each place among them. `tools/smoke.py --offers` holds the page to the same functions, on ten outfits and both windows; three faults put back are each caught.

## 1.55: the colour list sorted by reason (2026-12-27)

**Before.** The Dresser's colour list stood in the library's order. On the 486 pieces of the 60 outfits in `tests/fixes.json` (two invented colourings), its 82 colours fall in 1 to 8 groups by what they would do there, 3 at the median.

**Now.** `byReason` (`js/dress.js`) sorts them: Works here, then one group for each rule that colours would bend, the largest first, then Would break a rule. Works here and the group of the colour worn are open; the others are folded, with their name and count. A group opened by hand stays open while the page is. A search opens what it finds. The "!" on a colour of the list is gone, since its group says it.

**What does not move.** The groups come from `E.fitFor`, which asks about the rest of the outfit only, so no verdict changes and a colour's place changes only when the rest of the outfit does. `tests/flows.json`: 74 of its 170 steps differ, all of them in the list's text: the order, the group names and the new labels. The outfit, the garments and the saved outfits are the same in every step.

**Speed.** One redraw with the list open, 1.54 against 1.55 taken in turn (60 redraws each, on an invented profile): median 126 ms against 107 on a phone's window (390 px), 123 against 108 on a desktop's (1280 px). The machine was running other tests, so read it as no slower, not as faster.

**Tests:** `tests/byreason.js`, four faults caught. `tools/smoke.py --sorted`, on both windows with real taps, clicks and keys, six faults put back are each caught.

## Part A: the register of thresholds (2026-12-27)

`register.json` lists the thresholds: the 72 of `PARAMS`, 200 bare numbers in the code and 29 tables or passages, each with its letter, what it is for, its source and population, and the words of How it works that state it. `register.md` is the same in tables, written by `node tools/register.js`. The second audit (`AUDIT-2.md`) found the bare ones; none was moved or changed.

**The test:** `tests/letters.js`, in the pre-commit set (0.1 s). It reads every number of the 29 decision files (5,016) and fails on one that is neither in `PARAMS`, nor in the register, nor in the test's own list of numbers not counted, each with its reason. It compares `PARAMS` with the register: names, values, letters. It checks that the code and the page still say what the register quotes. 138 of the numbers are the scores of the checks themselves: how bad a failing is, all W; the lines they are judged by are in the register.

**Open:** entries whose letter is in doubt, or where the page or a comment gives another. They pass, and are counted; `node tests/letters.js --open` lists them.

**What it cannot see:** whether a letter is right, a 0, 1 or 2 that is a threshold, a number changed inside a table (only that the table is there), and the files that draw the page (`js/ui/`).

**`trouserLoudC`** is recorded as W, 0.145, with the range 0.125 to 0.165. The range is the author's judgement of the comparison images. Of the 800 outfits of `tests/regression.js`, the note falls on 91 at 0.125, 64 at 0.135, 47 at 0.145, 32 at 0.155 and 23 at 0.165.

**Mutation checks:** fifteen faults, each caught: a value, a letter or a name changed in `PARAMS`; a new bare number in a check; the ankle's 35, the assumed white of the eye and a verdict line changed; an entry taken out; a letter changed, unknown or without a source; the page's words changed; a table's first words changed; a new file in `js/`; `register.md` out of date.

## 1.56: the pieces' marks, and the sentence on Works here (2026-12-27)

**The fault** (the second audit, on the way). `status` in `js/ui/dresser.js` kept the pieces' marks between redraws by the outfit and four fields of the reading: contrast, lean, redness and under the eyes. The daylight tests move others. So after a test was recorded or cleared, a piece kept its old mark while the verdict beside it was new: a Camel shirt after "I am cool", Cobalt after "I carry clear colour", Royal blue after "I suit soft colour", Stone after "It blends". The outfit card takes its marks from the same place. Anything else that leaves the four fields as they are had the same fault, such as the end of the background check of a photo's skin range.

**The change.** The marks are kept by the reading itself, which is a new object after every change, as the colour list's already were. No rule, score or verdict changes.

**The sentence.** How it works said of a colour that works here that "it keeps every rule as well as any colour could". It does for failures and for marks (scores under 0.7), not for small notes (0.7 to 0.85): 22% of those colours bring one that another would not (AUDIT-2, item 5). The page now says so. The groups are unchanged.

**Tests:** `tools/smoke.py --marks` records and clears each test with its own control on the page and compares every row with the engine; the code of 1.55 and a key without the reading are each caught by every test. `tests/byreason.js` checks both halves of the sentence on the lists themselves; the old sentence, and a colour that bends a rule put under Works here, are caught.

## Outfits that can be worn, and the releases 1.44 to 1.56 compared on them (2026-12-27)

**The tests** (AUDIT-2, item 10). Three faults, repaired without touching a rule:
- 686 of the 800 outfits of `tests/regression.json` are not possible as set, so nothing else can be their verdict. `tests/worn.json` adds 800 later draws of the same generator that can be worn: 532 "Start again", 182 "One fix away", 86 "Works".
- The summer colouring was judged with winter's skin. It now goes through `seasonProfile`, as on the page. The record of the old 800 differs in 128 of the 267 outfits on that colouring, 16 of them in the verdict or its counts, and in none of the 533 on the other two.
- `tests/fixes.js` left an outfit at its first missing check and a check at its first missing fix. It now pairs what is left and counts every difference. The record passes: 180 cases, 1,467 fixes, no difference.

Mutation checks: nine faults planted in the two records; the winter skin put back in summer; and in the fixes replay 16 faults planted in one outfit, which must be 16 differences (the two early returns put back give 1 and 15).

**The comparison.** The same 1,600 outfits, judged by the code of each release on 17 faces: the demo in winter, summer and autumn, the demo in summer with marked redness, a deep skin in winter, twelve of the grid's word skins in winter. (108 more faces were added on 28 December: see "What the comparison covers" below.) The owner's profile, in three seasons, was read at run time on 1.44, 1.45, 1.46, 1.52, 1.53 and 1.56.

| step | the old 800 | the 800 that can be worn |
|---|---|---|
| 1.44 → 1.45 | demo, summer and autumn: the face score of 40 (1 → 0.9), no verdict | 49 in summer, 46 in autumn, no verdict |
| the same, marked redness | the counts of 4 change, no title | the counts of 2, no title |
| 1.45 → 1.46 | demo in summer: 4 titles, the counts of 84 more | 8 titles, the counts of 91 more |
| the same, marked redness | 4 titles, 68 more | 6 titles, 70 more |
| 1.46 → 1.52, six steps | nothing, words included | nothing |
| 1.52 → 1.53 | words only | words only |
| 1.53 → 1.56 | nothing, words included | nothing |

On the owner's profile no verdict, count or score changes in any step, on either set; 1.53 changes words.

**The earlier claims that no verdict changes.** All hold as they were measured, and on the outfits that can be worn too, but for one that was put more generally than it was measured:
- **1.45, "no failure becomes a note, so no score and no verdict moves"** (above, best tier at the neck). It was measured on the grid, the demo and the owner's profile, none of which has marked redness. With marked redness in summer, a tie, scarf or cravat too close to the skin failed on 1.44 and is a note since 1.45 (0.3 → 0.6), because another skin in the photo's range would carry it: 4 of the old outfits, 2 of the new. No title changes. It is what 1.45 meant to do, a clash that hangs on the exact skin being a note, so nothing is wrong in the result, only in the sentence. The old test could not see it: its marked redness in summer had winter's skin.
- **1.46, 4 verdicts of 88 outfits:** right for the old 800. On outfits that can be worn it is 8 titles of 99.
- **How it works, section 3, "across the 800 recorded outfits it changes no verdict"** (the eyes' lean left out): holds on both sets, counts included.

**What the comparison covers** (2026-12-28). The first pass judged the grid in winter only, where the summer changes of 1.45 and 1.46 cannot show. The other seasons and the photo skins were added. Every face below was judged on all thirteen releases, on the old 800 outfits and on the 800 that can be worn:

| skins | winter | spring | summer | autumn | summer, marked redness |
|---|---|---|---|---|---|
| the demo (a photo, with white paper) | yes | no | yes | yes | yes, with a deep under-eye |
| one deep skin | yes | no | no | no | no |
| 12 of the grid's 60 word skins: six skins from very fair to very deep, each with the demo's hair and with dark hair | yes | yes | yes | yes | yes |
| 12 of the grid's 228 photo skins, no paper: six skins from L* 20 to 84, each with the demo's hair and with dark hair | yes | yes | yes | yes | yes |

That is 125 faces. The owner's profile is apart: three seasons, six of the releases, counts only. **Not covered:** the rest of the grid, marked redness outside summer, and a summer skin that is "same as winter" or the wearer's own (the grid's is the estimate).

What the 108 added faces show, old 800 / the 800 that can be worn, summed over the twelve faces of a row:

| step | 12 word skins | 12 photo skins |
|---|---|---|
| 1.44 → 1.45 | nothing, words included | summer: 428 / 401 scores, autumn: 456 / 424, no title and no count |
| the same, summer with marked redness | nothing | the counts of 48 / 16, no title |
| 1.45 → 1.46, summer | 0 / 2 titles, the counts of 131 / 137 more | no title, the counts of 27 / 22 |
| the same, autumn | no title, the counts of 28 / 18 | no title, the counts of 2 / 12 |
| the same, summer with marked redness | no title, the counts of 116 / 118 | no title, the counts of 27 / 22 |
| 1.46 → 1.52, six steps | nothing, words included | nothing, words included |
| 1.52 → 1.53 | words only | words only |
| 1.53 → 1.56 | nothing, words included | nothing, words included |

In winter and spring only 1.53 changes anything, and only words.

**1.45's sentence is still the only claim that fails**, and again only with marked redness in summer. On the photo skins 64 failures at the neck became notes (0.3 → 0.6), on 8 of the 12 faces. In 30 of them the outfit has one failure less. In the other 34 the new note is the third about colour, so "Colours that fight" now fails (section 9), and the outfit has as many failures as before and one note more. Both follow the rules as the page states them. 1.46 claimed its figures for the demo and the owner's profile only, and they hold there. No release from 1.47 to 1.56 changes a verdict, a count or a score on any face here.

## 1.57: Keep this, fix the rest (2026-12-27)

**The faults** (the second audit). Keep this, fix the rest took the tie off a quiet smart-casual outfit with nothing against it, 27 times of 27: the search compares costs, and a cost also weighs advice and the usual colours of a place. And it took off or changed a tie or scarf in the kept trousers' colour, 84 times of 84, unless it was locked.

**The change** (`rescue` in `js/suggest.js`). The search is the same; the verdict now decides what stays of it.
- An outfit with nothing impossible, no failure and no note is returned as it is.
- Every change the verdict does not need is undone: put back alone, the piece makes the verdict no worse. The verdict is compared as what is impossible, then failures, then notes, then how much the failures and notes weigh.
- A result that is no better than the outfit there was is not taken.
- **A repeat meant** is a piece whose colour, or its pattern's second colour, is within a near match (`nearTo`) of the kept piece's. It stays, unless it fails a rule or a note names both pieces.

Choose the best colours is not changed, and no check, score or verdict is.

**The record.** `tests/fixes.json` was made again. No fix button differs (1,467 in 180 cases), and Choose the best colours is the same in all 180. Of the 819 presses of Keep this, fix the rest, 57 are as they were, 760 change fewer pieces, two as many and none more. The pieces that still fail after it are the same 221. These outfits are random and nearly all have something against them; `tests/keep.js` holds the quiet ones. `tests/flows.json` was made again too: the line beside the button has new words, and the one press of it on each window changes the trousers only, where it changed the shirt as well; both give "Good outfit". The steps after it carry that shirt.

**Tests:** `tests/keep.js`, with quiet outfits, vivid trousers repeated at the neck and random outfits that can be worn, on three invented colourings; five faults put back are each caught, the code of 1.56 among them. `tests/vivid.js` still finds the same search with the echo's credit and without.

**The register** gains three entries, the verdict's two lines read again in `js/suggest.js`: 203 bare numbers.

## 1.58: a contrast collar that clashes (2026-12-27)

**The fault** (the second audit). When only a shirt's contrast collar clashed with the skin, "Swap for" in the verdict and "Try" under the check offered another colour for the shirt. The collar stayed, and so did the clash: 8 cases of 8. "As trousers instead" was offered for a collar too.

**The change.** `collarFor` in `js/dress.js` tries every library colour and the shirt's own as the collar. One mends it when the collar no longer clashes, it breaks no rule that another collar would keep, and the verdict has no more failures, nor as many and more notes. First come those that bend no rule another would keep, then the fewest failures and notes, then white, then the shirt's own colour (a plain collar again), then the rest. When none mends it there is no button. The shirt keeps its colour; it is offered a colour of its own only when it clashes as well. No check, score or verdict changes.

**The record.** `tests/fixes.json` (180 cases) and `tests/flows.json` (170 steps) are as they were: none of their outfits has a contrast collar that clashes.

**Tests:** `tests/offers.js` tries every collar on 738 outfits with a contrast collar, on three invented colourings and three occasions. In 149 the collar clashes, in 48 of them the shirt too; white mends 65 and the shirt's own colour 84, and none is left without. So "no button" is tested with small libraries of colours that all fail to mend it. Six faults put back are each caught, the code of 1.57 among them. `tools/smoke.py --offers` presses the button on both windows and undoes it; three faults put back are each caught.

**Seen, not changed:** the light-dark step is read from the collar too, and "Try … shirt" under it still offers a colour for the shirt's body, which cannot mend it: 86 of 86 on the demo (two shirts, four jackets, 82 collars).

## The links of How it works, waited for by place (2026-12-28)

**The fault, in the test only.** `tools/smoke.py` took 60 ms without movement for the end of a smooth scroll. On a busy machine a scroll can stand still for longer half way. The first release run on 1.54 failed so, on one link of 23 on the phone's window; the second passed. With the browser's drawing process held up again and again, the old check calls 18 of 23 links broken on the wide window and 22 of 23 on the phone's, on a page where all are right.

**The change.** After pressing a link the check waits until the section is where the link should bring it: its own scroll margin from the top of the window, or as far down as the page scrolls. The limit is 15 s a link; then it says which link, where the section is and where it should be. Only when the section is there does it ask, as before, whether the heading can be seen, and it says what is in front of it. Under the same held-up browser it finds nothing wrong in 46 links.

**Mutation checks** (in the run, on the phone's window): the sections brought under the tabs, as until 1.51; a heading that cannot be seen; a link that leads nowhere; a link that stops half way. Each must be found, with the right message. A scroll that rests for half a second on its way must not be taken for a fault. No page file changes.

## 1.59: the light-dark step under a contrast collar, and More colours (2026-12-28)

**The faults** (seen while 1.58 was built). The light-dark step is read from a contrast collar, but "Try … shirt" under it offered another colour for the shirt's body, which left the step as it was: 86 of 86 on the demo. And "More colours" beside a clashing collar opened the shirt's editor at its top, where the colours are the shirt's.

**The change.** Under the step, with a contrast collar, the button offers a collar. `collarFor` in `js/dress.js` chooses it as in 1.58, and the step must also pass with it: no clash of the collar with the skin, no rule broken that another collar would keep, no worse verdict; then those that bend no rule, the fewest failures and notes, white, the shirt's own colour, the rest. When none mends the step there is no button for the shirt. "More colours" beside a clashing collar opens the editor at the row "Collar colour", with the keyboard on the collar's present colour. For every other piece it opens as before. No check, score or verdict changes.

**The record.** `tests/fixes.json` (180 cases, 1,467 fixes, 999 presses) and `tests/flows.json` (170 steps) are as they were.

**Tests.** `tests/offers.js`, full size: on the 738 outfits with a contrast collar, all with a jacket and every third with the jacket in the collar's colour, the step is held against 369 (267 fail). White mends 102, the shirt's own colour 158, another collar 109; none is left without. "No button" is tested on 43 more with a library of only the colours that do not mend it. Four faults put back are each caught, the code of 1.58 among them. `tools/smoke.py --offers`, on both windows: the button changes the collar, not the shirt, and the step passes; More colours brings the collar's colours into view beside a collar, and the top of the piece beside a shirt. Three faults put back are each caught.

**The register** gains one entry, the verdict's note line read again in `js/dress.js`: 204 bare numbers.

**Seen, not changed:** a collar chosen in the shirt's own colour is stored as a colour of its own. When the shirt then changes, it stays behind and becomes a contrast collar: on a white shirt with the collar set to White, under a stone jacket, "Try Sky blue shirt" leaves the step as it was (0.65), where a plain collar goes with the shirt (1). (Changed in 1.60, below.)

## The browser tools wait for the background skin check as long as it moves on (2026-12-28, after 1.59)

**The fault** (N8). The tools gave the page 120 s to finish, whatever it was doing. A photo's skin check takes 11 to 37 s on a free machine and several times that on a full one. On 28 December the release run of 1.56 failed on it, with nothing wrong in the page; repeated on a free machine it passed.

**The change** (`tools/settle.py`; the page and its worker are as they were). The page hears nothing from the check until it is done, so the tools' own server adds a counter to `js/skinworker.js` as it sends it: how many colours have been read, told at most five times a second on a channel of that worker's own. The limit is now 120 s without progress. Three things count as stuck, and the message says which: the check has not begun, it stopped after so many colours, or it goes on without an end. The last is a cap on the work, not on the time: 200 million colours, where a photo needs 7 to 24 million (the demo, and the darkest and the middle one of the grid's photos). Waits for the end of the check alone, 180 s in three places of `tools/smoke.py`, go the same way.

**The check of the wait** (`tools/smoke.py --settle`, and in the whole run: 69 parts). With 8 s for 120: a check that never begins, one that stops half way and one without an end must each be reported for what it is, and a slow one, longer in all than the limit, must be waited for and give its result. **Mutation checks:** progress left out of the limit: the slow check is given up. The cap left out: the check without an end is waited for. The counter left out: three of the four fail. Progress claimed all the time: two stuck checks are waited for.

## 1.60: a collar in the shirt's own colour goes with the shirt (2026-12-28)

**The fault** (N9). A collar given the shirt's own colour, White on a white shirt say, was stored as a colour of its own. When the shirt then changed, the collar stayed behind as a contrast collar, so "Try … shirt" under the light-dark step left the step as it was.

**The change.** `setCollar` in `js/garments.js` stores the shirt's own colour as no colour, which is what "The shirt's own" always did. The three places that give a collar a colour use it: White and the colour picker in the shirt's editor, and the form in My garments. The Dresser then says "Collar in the shirt's own colour." It asks only when the collar is set. A contrast collar keeps its colour, also when the shirt is changed to that colour, or stored then, and changed again. No check, score or verdict changes.

**Not changed:** an outfit saved before 1.60 with a collar equal to its shirt. Nothing in it tells a collar set to the shirt's colour from a shirt changed to the collar's, so it stays as stored until "The shirt's own", or the colour itself, is chosen again.

**Tests.** `tests/outfit.js`: each library colour as the shirt, with its own colour for the collar, in both spellings, and with another; then the shirt changed, by way of the collar's colour too, and stored in between. 1.59's setting leaves every such collar behind, and one that drops a contrast collar when the shirt meets its colour loses every one; both are caught. `tools/smoke.py --offers`, on both windows, with real clicks: White and any colour on a white shirt, then "Try … shirt" under the step, which must mend it; a white collar on a sky blue shirt, changed to white and then to navy; the form in My garments, both ways. Four faults put back are each caught.

**The record.** `tests/flows.json` is made again, for one step on each window. The walk clicks White for the collar of the demo's white shirt, which is the fault itself: recorded as "a contrast collar", with `collarHex` in the outfit, it is now "Collar in the shirt's own colour." The text of the step is, word for word, the one recorded for the next step, "The shirt's own", which now changes nothing. The other 166 of the 170 steps are the same. So the walk has no true contrast collar in it any more, and did not have one before; `tools/smoke.py --offers` has.
