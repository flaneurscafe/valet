<!--
SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Thresholds waiting for the register (Part A)

Part A's register of every threshold is `register.json` (27 December 2026; `register.md` to read), and the ankle step below is in it, marked open. This file keeps the findings recorded on the way. Recording one changes nothing in Valet: each is a finding, not a fix.

## The ankle step, 35 L* (found 2026-12-18, on 1.42)

- **Where:** `js/checks/lines.js:65`, `if (ds >= 35 && !bridge && shortLegs)`. `ds` is the difference in CIELAB lightness L* between the trousers and the shoes.
- **Status:** a bare number in the check. It is not in `PARAMS` (`js/rules.js`) and has no letter. Nothing in the code or on the page gives a source for it, so it is in effect **W**, a working value of Valet's own.
- **The rule:** `pankle` ("a strong step at the ankle", `js/rules.js:119`, kind `convention`). It is described under the "In the Dresser" passage of How it works (`r-lines` in `index.html`), whose badge is **B**: "A strong step from trousers to shoes makes them seem to end early." The page never names the number 35.
- **Related:** `PARAMS.ankleBridgeL` (15, W, `js/rules.js:57`) is the sock bridge in the same check. Socks within 15 L* of the trousers carry the line on to the shoe. It is a separate value.
- **Effect, measured on 1.42 (the demo's face and measurements, proportion on):** navy jacket, white shirt, burgundy tie, mid grey flannel trousers (L* 60.1).
  - With mid-brown loafers (L* 39.4) the step is 20.7, and there is no ankle note.
  - With chocolate loafers (L* 23.6) the step is 36.5, and the outfit gains the note "A strong step at the ankle, from the trousers to the shoes, ends the leg line early."
  - The essay *A theory of style* quotes these numbers (21 and about 36) and calls 35 the author's own working line.
- **If it moves into `PARAMS`:** it needs the letter **W**, and a sentence in How it works (`r-lines`) that names the value and says it is a working value. That move is a behaviour-neutral refactor, but the page text changes, so it goes with a release note.

## The summer skin estimate, TAN (found 2026-12-18, on 1.43)

- **Status, 1.46:** the mean is now the forehead and cheek of Table 2 (L* −2.55, a* +0.70, b* +0.40), in `PARAMS.tan` (`js/rules.js`), lettered A. The code comment, the help text and How it works name the sites and the population and say the figure is used beyond it on lighter skin. Still open: the estimate's own error (the tan's spread, 1.47). The lines below describe 1.43 as found.

- **Where:** `js/engine.js:49`, `const TAN = [-2.7, 0.9, 0.3]`, used by `tanned()` (line 52) and `seasonProfile()` (lines 54–84). It has been there since the first public version (`e2e2a39`).
- **What it does:** when no summer skin is set, Valet estimates one. It adds one fixed CIELAB offset (L* −2.7, a* +0.9, b* +0.3) to the winter skin of every depth. Autumn takes the skin halfway between the two.
- **Letter:** none. The comment (lines 40–48) cites the study. Only the autumn half is lettered, and as "(B)" although it is a working value: the comment itself says "no study gives autumn's figure".
- **The source and its population** (Jiang et al. 2022, *Vision Research* 192:107976, accepted version at eprints.whiterose.ac.uk/187764; pages are the accepted version's):
  - **Participants:** 103 first-year students at the University of Science and Technology Liaoning in Anshan, China (p. 4). Sex and age are not reported.
  - **Exposure:** two weeks of outdoor military training at the end of August or early September (p. 3).
  - **Measurement:** a Konica Minolta CM-2600d, D65 and 2° observer, at the forehead, cheek, neck and back of the hand. They measured the day before and the day after (p. 4).
  - **Skin types:** sorted by ITA, the measurements fall in no very light skin, 3 light, 52 intermediate, 220 tan and 92 dark (Table 5, p. 14).
- **Correction to the code comment:** it says the offset is the mean change "on the face and neck". It is in fact the mean of Table 2 (p. 10) over all four sites, the back of the hand included:
  - all four sites: L* −2.675, a* +0.875, b* +0.300, which rounds to TAN;
  - face and neck only: L* −2.67, a* +0.83, b* +0.30.
- **Beyond the population:** the study has no very light skin, and 3 light colour readings. Valet applies the offset to every skin, from very fair to very deep. The demo lies outside it: the winter skin TAN is applied to (the photo's `#e7c3b6` corrected by the white paper to `#e5c3ba`) is L* 81.4, ITA 74°, "very light". "Depends on your exact skin" is counted as on the page (`engine.js:1092`: tier 1–2 at the skin read, worse than 2 somewhere in the range).
- **No extra doubt, and less doubt than winter for a photo profile** (measured on 1.43):
  - An estimated summer or autumn skin is stored as a colour set by hand (`p.manual.skin = true`, line 78). So `skinFromPhoto()` is false, and the skin is judged with a skin word's range, whatever the winter skin came from. The same holds for "Hardly tan" (`su.mode === 'same'`).
  - On the demo, a photo profile, the range is 130,091 hex colours in winter. It is 461 in an estimated summer, 456 in autumn and 445 for "Hardly tan".
  - "Depends on your exact skin" marks on the demo's 82 colours: winter 22 (range judged whole), estimated summer 11, autumn 8. Summer judged with the photo radius around the same tanned skin: 28.
  - The estimate's own error has no doubt of its own anywhere.
- **Other sources checked:**
  - Amano et al. 2020 (*PLoS ONE* 15(12):e0233816): 60 White volunteers aged 18–39. It gives only a pooled inner-to-outer forearm difference, ΔE 6.03 (SD 2.64), with no ΔL*, Δa*, Δb* and no breakdown by skin type. Its natural-tan dates and place are not reported.
  - Schmalwieser et al. 2024 (*Photochem. Photobiol. Sci.* 23:493–502): 20 women of Fitzpatrick types I–III (70% type II) near Vienna, 48°N, aged 20–60 (p. 494). They were measured in February and in May and June (p. 495). It gives figures per body site, with a mean shift over all sites of L* −2.0 and b* +0.7 (p. 497), and no breakdown by skin type (p. 499).
  - No peer-reviewed source was found that gives the CIELAB change from tanning by baseline skin type, from light to dark skin.
  - Jiang's own split (Tables 6–7, pp. 15–16; all four sites pooled) covers only intermediate to dark skin:

    | ITA category | ΔL* | Δa* | Δb* |
    |---|---|---|---|
    | intermediate | −2.7 | +1.2 | +0.9 |
    | tan | −2.7 | +0.9 | +0.2 |
    | dark | −2.4 | +0.7 | +0.1 |

## The Summer skin control (found 2026-12-18, on 1.43)

- **Where:** the You tab, its Summer skin control (`js/ui/you.js`).
- **The finding:**
  - "My own" is a disabled button that serves as a status light, explained only by a tooltip.
  - The real ways to set a summer skin, a depth chip or a summer photo, live elsewhere on the tab.
  - The control doesn't show what the choice does to the skin: no winter and summer swatches, no words for the change.
- No fix proposed here; the redesign is a separate release.
- **Status, 1.47:** redesigned (four choices, none disabled; the depth chips under Deeper tan; winter and summer side by side; what is known about the summer skin). See `verify/README.md`, "tools/smoke.py --summer".

## A summer photo without its own paper is judged in the background with winter's paper (found 2026-12-19, on 1.43)

- **Where:** `skinKey` (`js/engine.js`, the SKIN_KEY loop) leaves out every field that is null. A summer skin sampled from a photo with no summer sheet of paper has `skinWhite: null` (`seasonProfile`). That means "no correction", whereas a missing field means "use the first photo's paper" (`whiteFor`).
- **Effect:** the page's background reads the face from the key (`js/ui/main.js:214`, `profile: JSON.parse(key)`). So it judged such a range around a different skin from the one the page shows and marks.
- **Measured on v1.43:** the demo with an own summer photo `#d9b3a3` and no summer paper. The page reads `#d9b3a3`; read from the key it is `#d7b3a7`, corrected with winter's paper. Autumn, halfway to that summer skin, is set by hand, so it is not affected.
- **Found by:** `tests/skinexact.js` (part 2, "the face read from its key"), while making the season-doubt change (now 1.45), which gives the summer estimate `skinWhite: null` as well. Fixed on its own in 1.44, before it.

## The fix buttons cut the suggestions to six before checking the fit (found 2026-12-19, on 1.45)

**Fixed in 1.54**, with the two related places (measured in `verify/README.md`, "1.54").

- **Where:** `js/dress.js:106`, in `fixesFor`: `E.suggest(eo, ctx.a, k, 6).find(… fitK.judge(…).state === 'ok')`. "Try <colour> <garment>" offers the first of the top six suggestions that fits the garment where it is. The six are cut before that filter, so a colour that fits but ranks seventh or lower is never offered. When none of the six fits, the piece gets no colour fix at all.
- **Outfit 56** of `tests/fixes.json` (peach t-shirt, dusty pink bow tie, stone field jacket): the t-shirt's top six are all "care" in every season (winter: Sky blue, Mint, Petrol, Sage, Loden, Forest; summer and autumn: Sky blue, Mint, Petrol, Loden, Forest, Moss). So checks 0 (face), 1 (step) and 4 (harmony) offer no t-shirt colour, although Powder blue fits in winter and White in summer and autumn. Before 1.45, White was in the summer and autumn six; 1.45 made it depend on the demo's exact skin there, as in winter, and the suggestions put such colours later.
- **How many, measured on 1.45** (`node verify/fixfinder.js --all`, the 60 outfits of `tests/fixes.json` in three seasons, the demo's photo range judged whole):

  | season | pieces the colour step looks at | a fitting colour in the six | none of the six fits, but another colour does | no colour fits |
  |---|---|---|---|---|
  | winter | 255 | 193 | 7 pieces, 7 checks, 5 outfits | 55 |
  | summer | 241 | 194 | 7 pieces, 7 checks, 5 outfits | 40 |
  | autumn | 253 | 192 | 6 pieces, 6 checks, 4 outfits | 55 |

  In all, 20 checks in 6 outfits: 0 (scarf, winter), 5 (shoes, all three), 14 (trousers, all three), 18 (hat, summer), 29 (tie, all three), 56 (t-shirt, three checks in each season).
- **Related, same pattern, not measured:** `js/ui/dresser-editor.js:139` (the editor's suggestions: 14, then drops "out", then 8; a long run of "out" leaves fewer than 8) and `js/ui/dresser.js:172` (the clash list's "best" is `suggest(…, 1)[0]`, with no fit check).
- **Found while** explaining the 1.45 change to `tests/fixes.json` (1,454 → 1,451 fixes). `verify/fixfinder.js` follows `fixesFor`'s returns before its colour step and counts every piece that step looks at; `--json` writes the fixes in the record's shape for `verify/fixesdiff.js`. Replayed on 1.45 it equals the record (0 differences in all three seasons).
- **Proposed fix, a release of its own:** filter by fit first, then take the first: `suggest` takes an optional `keep(q)`, applied in its pick loop before the diversity check, and `fixesFor` asks for `suggest(eo, a, k, 6, fits)[0]`. Measured on a copy of 1.45 with that change, `fixesdiff` against 1.45: the same 20 checks change and no other; fixes 491 → 497 in winter, 504 → 511 in summer, 456 → 461 in autumn (1,451 → 1,469). Outfit 56 gains Powder blue (winter) or White (summer, autumn) t-shirt in checks 0, 1 and 4; in winter and autumn its check 0 then drops "Try Chocolate field jacket", since two fixes is the limit and the t-shirt comes first. Outfit 0 winter check 5 gains "Try Sky blue scarf"; 5 gains "Try Marine oxford"; 14 "Try White trousers"; 29 "Try Apricot bow tie"; 18 summer "Try Mustard trilby" (the best-ranked hat colour that fits, not the first in the library). `tests/fixes.json` would be re-made (`tools/fixes.py`).

## The Dresser scores a colour at its tier line by the skin as read (found 2026-12-20, on 1.46)

- **What 1.46 showed:** the demo's estimated summer skin moved by one hex step, from `#dfbbb2` to `#dfbcb2`. That is ΔE2000 0.64 (Lab 78.72, 11.48, 9.36 → 78.97, 10.95, 9.72): below the roughly 1 unit usually treated as a just-visible difference, and well inside the photo range of 10.2 around it. Of the 800 regression outfits (`verify/seasonoutfits.js`), 88 changed on the demo in summer, 4 of them in verdict: Works → One fix away on 2, One fix away → Start again on 2. The face check moved on 91: 0.9 → 0.6 on 82, 1 → 0.6 on 6, 0.8 → 0.6 on 2, 0.6 → 0.9 on 1.
- **The 88 and the 82, reconciled** (the two runs' outputs, outfit by outfit): the 88 are outfits whose verdict or its counts of failures and warnings changed; the 82 are outfits whose face score went from 0.9 to 0.6. They overlap but are not the same set.
  - **85 of the 88 change through the face check:** 77 with face 0.9 → 0.6, 6 with 1 → 0.6, 1 with 0.8 → 0.6 and 1 with 0.6 → 0.9. In 26 of them a "Colours that fight" failure (`clash`, 0.45, `js/checks/whole.js:190`) also appears. It counts notes from face, temperature, harmony and budget, but not the face's "depends" advice (`depOnly`, 0.9). When that advice becomes a note at 0.6 beside another note, the outfit gains a failure.
  - **The 4 verdict changes** are all of that kind: outfits 108 and 342 go from Works to One fix away, and 60 and 519 from One fix away to Start again. Each has face 0.9 → 0.6 and a new clash.
  - **3 of the 88 change through other checks that read the skin as read:**
    - outfits 140 and 228 lose a statement warning (`budget`, `js/checks/accents.js:64`), which counts tier 2 colours near the face as statements; at tier 3 they no longer count;
    - outfit 555: the light-dark step to the face (`step`, 1 → 0.65) and the outfit-contrast check (`ocontrast`, gone).
  - **The other 5 of the 82,** plus 1 with 0.8 → 0.6, move the face score without changing the verdict or its counts: outfits 162, 226, 399, 566, 707 and 742 (5 of them also lose the statement warning).
  - So face 0.9 → 0.6 is 77 + 5 = 82, and the face moves on 85 + 6 = 91 outfits.
- **Why:** the face check (`js/checks/skin.js`) sorts each piece near the face by its tier at the skin as read, then uses the range only within that side of the line:
  - tier 1 or 2 as read but worse somewhere in the range: "depends", advice at 0.9 (0.8 where the other reading would fail it), lines 62–68;
  - tier 3 or 4 as read and tier 1 or 2 somewhere in the range: a note at 0.6 (`skinSoft`, line 43), or a failure at 0.3 when another piece is not soft.
  - Stone, oatmeal, beige and apricot lie at the line between tiers 2 and 3 for the demo: tier 2 as read on 1.45 and 3 on 1.46, with a best of 1 or 2 and a worst of 3 over the range on both trees, so the doubt is the same. Only the side the skin as read falls on changed, and with it the score. (Ivory went from tier 1 to 2 as read, on the same side of the line.)
- **So:** when a colour's tier line lies within the skin's range, a step far smaller than the range's own doubt decides between advice and a note, and can change the verdict.
- **Not measured yet:** how many verdicts on the grid, the demo and the owner's profile would change if a colour whose tier line lies within the range were scored as "depends", and which other checks also read the skin as read (`budget`, `step` and `ocontrast` already show up above, and `clash` through them) (the owner's step 4, measurement only). The fix comes after the tan box and the second audit's item 3, designed on the final ranges and covering every check involved.
- **Second audit:** added to item 3 (score jumps without a perceptual basis).

## The `tan` comment's letter A holds only for the study's population (found 2026-12-20, on 1.46)

- **Where:** `js/rules.js`, `PARAMS.tan` (1.46), lettered A, and the comment in `js/engine.js` above `TAN`.
- **What:** A means measured. The value is measured for Jiang et al. 2022's population: 103 students in Anshan, China, with no very light skin and 3 light readings (Table 5, p. 14). On skins outside it, which includes the demo (L* 81.4, ITA 74°, very light), the same value is used as an assumption, not as a measurement. The comment says it is "used beyond its population" but still letters it A without that limit.
- **To say:** A for the study's population; outside it, an assumption. The extra doubt for that comes with the tan box (the tan's spread), not with 1.46's point tan.

## The Dresser's routes record, tests/flows.json, has not been re-made since 1.31 (found 2026-12-20, on 1.46): re-made 2026-12-23

- **What:** `tools/flows.py` compares the Dresser's routes (dressing a piece, its colour, cloth and pattern, the fixes, saving an outfit, My garments, Saved outfits), on a wide and a phone-sized window, with `tests/flows.json`. On v1.46 it exits 1: all 170 steps differ (85 on each window). Every difference is in the text shown; the stored outfit, garments and saved outfits match the record at all 170. 1.47 changes nothing there: its whole walk equals v1.46's, 0 differences in 170 steps.
- **Corrected 2026-12-23: this entry first said 30 steps.** That was the tool's print limit, not the count. `flows.py` prints its first 30 differences, then "… and 140 more" and the total; the printed ones were counted and the last lines not read. The claim that 1.47's output was "identical line for line" rested on the same cut list, so it covered 30 steps; it has since been checked on all 170, and it holds.
- **Why:** the record was last written at 1.31 (`fde91af`, 2026-12-04). `node tests/run.js` does not run `flows.py`, and the release steps (MAINTAINING.md) re-make `palette.json` and `fixes.json` but not `flows.json`. So the changes of 15 versions (1.32 to 1.46) have built up in it. The 1.31 page still gives the record exactly, 0 differences.
  - Example, on 168 steps: "B agreed practice" became "B convention" in the check legend (the 1.34–1.36 commit, `b69b9b1`).
  - Example, on 8 steps: "Against your skin: everything near the face is tier 1 or 2" became "Depends on a check: Light blue shirt (your exact skin)" at 1.42 (`60d9737`), which widened a photo's range. This entry first put that down to skins being judged as a range, which the record already had.
- **Done 2026-12-23.** Every distinct text change was traced to its release first: 71 changes in 6 commits rebuild all 170 steps from the 1.31 record to 1.47, with nothing left over (`verify/flows-trace.md`). The record was then re-made on 1.47, and `flows.py` compares with 0 differences.
  - It had also been reading too early on a busy machine, at the two season switches (`verify/README.md`, "The browser tools wait").
  - `flows.py` is now part of `node tests/run.js --release`, so the record cannot fall behind unseen again.

## The page freezes for a moment after every change to the profile or the season (found 2026-12-23, on 1.47)

- **What:** after a season switch or a change to the profile, the page works out the Palette's "What goes together" (`tested()`, `js/study.js:106`) in one uninterrupted piece. While that runs the page answers nothing: a tap is heard, and a scroll starts, only when it ends. `warmPairs` (`js/ui/palette.js:694`) starts it about 0.6 s after the change, in idle time, whatever tab is open; with the Palette open, `renderPairs` (`:702`) starts it 30 ms after the redraw. Only the Palette shows the result.
- **How long** (`verify/freeze.py`: Chromium, a 390 × 844 touch window; the CPU slowdown stands in for a phone, and no real phone was measured). Each row is one repeat, 14 freezes over 9 kinds of change; load is the machine's 1-minute load on 12 cores:

  | slowdown | load | Palette open | You tab open |
  |---|---|---|---|
  | none | 0.4–0.9 | 0.32–0.40 s | 0.21–0.26 s |
  | 4× | 0.4–1.0 | 1.17–1.37 s | 0.80–0.97 s |
  | 4× | 0.9–1.3 | 1.15–1.38 s | 0.81–1.01 s |
  | 4× | 1.0–1.7 | 1.18–1.40 s | 0.80–1.09 s |
  | 6× | 2.3–5.8 | 1.87–2.30 s | 1.30–1.47 s |

  Three more repeats at 6× ran beside other work (load 1.2–16.9) and gave 1.5 to 14.6 s: what a busy machine does, not a phone's figure. With no slowdown, two repeats at higher load gave 0.32–0.39 and 0.22–0.28 s (load 0.9–7.1), and 0.31–1.50 and 0.20–0.41 s (load 5.3–11.4).
- **Taps and scrolling wait** (the Palette's tab closed, the Dresser open). At 4×, load 0.9–1.2: a tap made as the freeze began reached the page 832–931 ms later, the length of the freeze to within 2 ms; a finger's scroll first moved the page after 844–876 ms, against 33–45 ms with no freeze. At 6×, load 2.3–2.4: taps 1.39–1.47 s, scrolling 1.37–1.42 s.
- **What triggers it:** anything that runs the page's `update()`, not only the season: loading the page with a profile, the demo, the season, hair style, hair, eyes or skin picked by name, redness (all measured); and by the code also under-eye, undertone, vividness, the daylight tests, the white-paper switch, a colour read from a photo, the sliders, and importing a profile. Not an outfit change in the Dresser (0 freezes), nor a first visit with no profile.
  - **Twice for a photo profile** seen for the first time: once after the change, and again when the background skin check ends and the page updates.
  - A return to a season seen before costs it again: the result is kept for one state of the profile only.
- **Also seen, not traced then (since traced: "The profile card scores the library again", the last entry):** the change itself holds the page before this work starts, 0.06–1.12 s at 4× (load 0.4–1.7). Redness is the longest at 1.12 s, a skin picked by name 0.89–0.92 s, a season seen before 0.06–0.07 s. The fix below does not touch that.
- **What else it does:** in the Dresser, the line under "Any colour" that says whether the colour works with the outfit is filled 120 ms after a redraw, and stays blank while this work runs. No wrong text is shown.
- **Proposed fix, its own later release, not coded:** short slices, not a worker.
  - The work is 407 small calls to `fitFor` for the demo, the longest 6.5 ms at 4× (load 6.4), so it can stop between calls and let the page answer. Run in the same order, with the same cache, it gives the same result; it starts again if the profile changes under it.
  - A worker would have to load the engine and rebuild the analysis for each change, and send names and verdicts back: more code to keep in step for the same result.
  - To prove: the trios and every stored verdict equal today's on the 288 grid skins, the demo and the owner's profile, in all four seasons; the Palette's record unchanged; no single hold by this work over 50 ms at 4×, with the load noted; and a mutation check that puts the one-piece version back and must fail.
- **Place in the queue, proposed:** right after the tooling commit, before the interface review and the tan box. About 1 to 1.4 s at 4×, after every change and twice for a new photo, is long enough to feel broken on a phone; the change is small and shows nothing new; the browser tools will by then check it at release; and the tan box adds background work, so more updates that would each set it off.
- **Status, 1.50:** fixed. What goes together is worked out in slices of about 12 ms, and the page answers between them. See `verify/README.md`, "What goes together in slices". The printed palette card still finishes what is left in one go (the owner's decision: later).

## "What goes together" keeps the opening colour of the profile shown before (found 2026-12-23, on 1.47)

- **What:** the Palette's "What goes together" opens on one core colour near the face. Nobody has picked it: it is the first of the core palette. After a change of season or profile it can stay on the old profile's opening colour, so what it opens on depends on what was shown before. The page reloaded on the same profile opens on another colour.
- **Why:** `renderPairs` (`js/ui/palette.js:714`) puts its own pick in `pairFace`, the same variable that holds a colour the person clicked (`:749`) or put near the face in the study (`:713`). At the next change the page cannot tell them apart, and keeps the colour if the new core palette has it. The code has been like this since the first public version.
- **What is not wrong:** the marks. Whatever colour it opens on, the lists under it are worked out for the profile now shown, and the tested combinations do not depend on it. Only the opening choice is left over; clicking another colour works.
- **How often** (`verify/pairface.js`, nothing picked, the study empty; the opening colour kept from the state before is not the one a fresh load opens on):

  | change | profiles | left over |
  |---|---|---|
  | season to season, all 12 switches | grid, 60 skins picked by name | 0 of 720 |
  | season to season, all 12 switches | grid, 228 photos | 96 of 2,736 (16 profiles) |
  | season to season, all 12 switches | the demo; the owner's profile | 0 of 12; 0 of 12 |
  | one profile replaced by another, winter | the grid and the demo, every ordered pair | 16,603 of 83,232 (20%) |

  These use the skin's range as the page first shows it, before the background check has judged all of a photo's range. Whether that check ending can leave a colour over in the same way was not measured then; since measured (1.48): on the 228 photos and the demo in winter it never moves the opening colour, so in practice it does not, though it changes the palette on 96 and takes a colour out of it on 85.
- **On the page** (Chromium, over http, the skin check finished): four profiles in winter, each replaced by each other one, against a fresh load: 6 of 12 differ. From the demo to `tools/palette.py`'s "warm, typed in" it stays on Charcoal `#3d4045`, where a fresh load opens on `#f7f6f2`.
- **It also reached a test:** which list is drawn first depends on the machine's load, so `tools/palette.py` differed in 3 parts under load while its waits were being replaced. It now draws the demo first. That steadies the tool; it does not fix the page.
- **To fix, in its own release (1.48, the owner's decision):** an automatic pick is worked out again for each profile; a colour picked by hand or set from the study is kept while the new palette still has it.
- **Status, 1.48:** fixed, with the owner's refined rule. See `verify/README.md`, "verify/pairface.js".

## Erasing the profile leaves the erased colouring in the browser (found 2026-12-24, on 1.48)

- **What:** "Erase my profile" asks "Erase colouring and measurements?", and its tooltip says "Erases your colouring and measurements. Your outfit stays." The profile itself is emptied, but the results of the background skin check stay in the browser's local storage (`valet.exactSkin`), and each is filed under the colouring it was worked out for: the skin, hair, eyes and white paper as hex colours, grey, hair style, redness, under-eye, the daylight answers and the season. So the erased colouring can still be read there.
- **Only for a skin read from a photo** (the demo's is one). A skin chosen by name or set by hand has no background check, so nothing is filed for it; results from an earlier photo stay.
- **Why:** `eraseProfile` (`js/ui/main.js`) empties `V.state` and never touches the check's results. They hold the last four colourings checked. By the code, results saved by an older version are ignored but stay until the next check writes over them.
- **Erasing while the check runs is worse:** the check isn't stopped (`checkExactSkin` returns early when there is no colouring). When it ends, it writes the erased colouring into storage, where there was none before.
- **Seen on the page** (Chromium, over http, an invented profile): after erasing, and after a reload, the one saved result still holds the erased skin and hair; erased during the check, nothing was saved at that moment and the erased skin was saved when the check ended. Loading the demo over a profile leaves the old colouring there too, although its tooltip says it "replaces your colouring".
- **Also left, until the page is reloaded or closed:** the photo of the face. The picture is hidden and the page says "No photo loaded", but its pixels are still in the hidden canvas and the file is still in the photo field. It is not stored, so the page's "never stored" is true.
- **What else stays, and what the page says.** Erasing keeps the outfit, Saved outfits, My garments, My colours, the kept crops of clothes photos, the study, saved combinations, the theme colour, the period, the season, the fit mark, and what was typed on the Fit tab (garment measurements, your own garment's, and label sizes). The button names only the outfit, in a tooltip a phone does not show. How it works says "Saved outfits are part of your profile", which suggests that they go. Section 17 (Privacy) lists what is kept in the browser but leaves out My colours as such, the study, saved combinations, the Fit entries and the skin check's results; section 2 does say that the check's result is kept in the browser, not that erasing leaves it.
- **Opening a file** keeps the same things when the file lacks them. The page names three of them (saved outfits, garments, My colours), not the study, combinations, theme, period or Fit entries.
- **Nothing else is kept in the browser:** no IndexedDB, session storage, cookies or caches; besides the above only two marks that the welcome and the start card were seen.
- **The other erase buttons do what they say:** Delete all (garments), Delete on a garment, a saved outfit or a colour, ✕ on a combination, Clear the study, and Forget on a photo each remove their own thing, on the page (a deleted colour's photo crop stays, in view, with its own ×). No button empties everything.
- **Proposed fix, its own release, before the freeze fix; not coded:** erasing or replacing the profile stops a running check and removes the check's saved results; erasing also clears the hidden photo and its field; the button's question, a line under the buttons, and section 17 say plainly what stays. Tests: after erasing, no storage key holds any of the erased colours, also when erased during the check and after the demo or a file; mutation checks with each step taken out.
- **Status, 1.49:** fixed, with Erase everything added (the owner's decision). See `verify/README.md`, "What erasing leaves in the browser". Still open: the message after opening a file names three of the things kept when the file lacks them, not the study, combinations, theme, period or Fit entries.

## What goes together: the old lists stay on the page, and drawing the new ones is a second block (found 2026-12-25, on 1.49)

Two more parts of the freeze above, found while planning its fix.

- **The old lists stay.** With the Palette open, after a season switch or a change to the profile, "What goes together" goes on showing the lists of the season or profile before, with nothing to say so, until the new ones are ready. `renderPairs` (`js/ui/palette.js:706`) writes "Working out…" only when the box is empty, so only the first time.
  - **Seen** (`verify/hold.py lists 4 5`: the demo, 390 × 844, 4×, load 3.4): on 10 of 10 season switches, for 1.4 to 3.1 s, and all 10 then changed to other text. At load 14.5: 6 of 6, for 3.0 to 6.7 s.
  - For most of that time the page is frozen, so little can be done with the old lists; but they can be read, and they are another season's answer.
- **A second block.** `verify/freeze.py` times the tested combinations (`tested()`). The two lists under the colour near the face (`pairList`, `js/study.js:114`) are judged after them, in the same go, and it does not count them: 21 to 147 ms a list at 4×. A click on another colour near the face runs the same work in one piece: 5 to 243 ms (load 3.4 for both).
- **To fix, in 1.50 with the freeze (the owner's decision):** the lists come off the page at once when the season or the profile changes; when only the background skin check has ended, they stay, marked as still being checked, until the new ones are ready. The lists are worked out in the same short slices as the combinations, also after a click.
- **Status, 1.50:** fixed, as decided.

## The profile card scores the library again and again after a change (found 2026-12-25, on 1.49)

This is the block "seen, not traced" in the freeze entry: what the change itself does before What goes together starts. A measurement only.

- **What:** a change to a reading Valet has not judged before holds the page 0.4 to 1.8 s at 4×. 80 to 96% of that is the profile card (`renderProfileCard`, `js/ui/you.js:731`), which `update()` draws again after every change. `verify/hold.py trace 4 3` (the demo, 390 × 844, load 5.5 to 7.2; the three repeats, then the card's share of the middle one):

  | change | You tab open | Palette open | Dresser open |
  |---|---|---|---|
  | a season not seen before | 368, 373, 560 ms; card 349 | 582, 614, 988 ms; card 490 | 434, 642, 658 ms; card 511 |
  | redness | 574, 580, 713 ms; card 550 | 1271, 1290, 1340 ms; card 1113 | 613, 748, 849 ms; card 662 |
  | a skin picked by name | 1030, 1035, 1096 ms; card 990 | 1324, 1470, 1814 ms; card 1181 | 1008, 1088, 1219 ms; card 978 |
  | back to a season or a redness seen before | 22 to 35 ms; card 16 to 20 | 74 to 167 ms; card 15 to 24 | 86 to 163 ms; card 17 to 19 |

- **Why it is slow:** for a reading whose skin range has not been judged whole, each colour is judged at many skins close to yours, there and then. For a photo that lasts until the background check ends; going back is quick because that result is kept.
- **Why it is done so often:** the card scores the 82 library colours four times for each change: for "Next check that would change most" (`nextCheck`), for the core palette (`summary`), and for "Winter and summer" (`seasonCompare`) once for each of the two. In winter and in summer three of the four are the same reading, so 82 × 2 = 164 scores would do. With the scores the page asks for each made once, the card came out the same, character for character, and at load 2.6 a season not seen before took 194 to 196 ms instead of 354 to 357 (`verify/hold.py repeat` does the same; its own runs were at load 9 to 11, where times spread too much to compare).
- **Does it need to run on every change? No:**
  - The card is on the You tab only. With the Palette or the Dresser open it is worked out for nobody to see, and could wait until the You tab opens. On the Palette this saves less than the card's share, because the Palette needs the current season's scores itself.
  - "Winter and summer" compares the same two readings whatever season is shown, so a season switch does not change it, unless a background check has ended since.
  - The rest does depend on the change, and is needed once when the You tab is open.
- **What it does not do:** nothing on the page is wrong. The page answers late.
- **Not fixed by 1.50,** which slices only What goes together. After it, this will be the longest hold left. For the owner to place.
- **Status, 1.51:** fixed (the owner's decision: right after 1.50). See `verify/README.md`, "The profile card, once".

## The colouring boxes read a photo's sample before the white paper corrects it (found 2026-12-26, on 1.51)

Found in the interface review of 1.51, on the page (Chromium, over http, invented profiles only). In the code since the first public version.

- **What:** a sample from a photo with usable white paper is corrected before anything is judged (`corrected`, `js/engine.js:21`). The boxes on the You tab that show and change it (`js/ui/you.js`) start from the sample as photographed:
  - the name: "Closest name" under Skin and Hair, "Your sample reads as" under Eyes (`:206`);
  - the undertone buttons under Skin and the tone buttons under Hair: with no name chosen yet, they take the depth, or the hair colour, closest to the uncorrected sample, and store it (`:300`);
  - Fine-tune the colour: the three sliders and Exact colour start from the uncorrected sample (`:261`, `:275`). Moving one slider sets all three by hand, so the correction is lost.
- **What is right:** the profile card, the line "What this sets", the palette and every verdict use the corrected colour, until one of those buttons or sliders is used. The depth chips under Skin take their undertone from the corrected colour.
- **How often the names differ:** 150 invented photos (30 skins, each with 5 papers: `#f4f1ec`, `#ebe3d9`, `#f0e2cc`, `#dde4ee`, `#e8e8e8`; nine eye colours in turn). The box and the card give the skin another name in 63, another depth in 45; the eyes another name in 19. The card has the true eye colour in all 150. With seven hair colours in turn, the hair has another name in 13. The Lightness slider starts more than 1 L* from the corrected colour for the skin in 122, the hair in 107 and the eyes in 120 (at most 4.7, 4.0 and 3.0).
- **What it does to a result:** one invented man (paper `#ebe3d9`, skin `#e2b397`, corrected `#eabea9`) is Light on the card. Pressing Pink stores Light medium. 10 of the 82 library colours then have another tier than with Light and Pink.
- **What a saved profile keeps:** choosing a name replaces the skin's sample by the name's colour, so the photo's own sample is gone. A profile with white paper, hair or eyes from a photo and a skin chosen by name may have been set this way, or by picking the depth: the two look the same.
- **To fix, in 1.52 (the owner's decision):** all of these start from the corrected colour. A stored depth is never changed silently.
- **Status, 1.52:** fixed, in one place (`trueColour`, `js/ui/you.js`). A profile saved before is asked once about a skin or hair with the pattern above, and about an eye colour confirmed as the box wrongly suggested it (the eyes keep their sample, so there it can be told). See `verify/README.md`, "The colouring boxes".

## The Dresser's headline says "Clashes with your skin" over a check that is only a note (found 2026-12-26, on 1.51)

- **What:** a piece near the face in tier 3 or 4 always gives the headline "Clashes with your skin" and "Swap the … and the rest can stay" (`headline`, `js/ui/dresser.js:124`; `skinClashes`, `js/engine.js:1353`). The check itself (`js/checks/skin.js`) makes the clash a note when it holds only for some of the skins yours could be (1.27), or rests on temperature, closeness (1.28) or heaviness (1.29) alone. The headline doesn't know this.
- **On the page:** one invented man, each of the 82 library colours as the shirt: 14 get the headline, 11 of them beside "0 fails". Saved outfits calls the one tried, a Greige shirt, "Works".
- How it works describes the headline as it is ("whenever one is worn"), a rule written before a clash could be a note.
- **To fix, in 1.53 (the owner's decision):** the headline follows the check: a note never says "Clashes". Drawings first.
- **Added 2026-12-27:** (a) when the clash was only a note and another rule really failed, the headline still said "Swap the … and the rest can stay", which was untrue: 720 of 59,040 invented outfits. (b) The note's own sentence also began "Clashes with your skin … Swap it".
- **Status, 1.53:** fixed, with both additions. One function says what a colour at the face is (`clashKind`, `js/engine.js`), and the check, the headline, the list and the chart ask it. No score, tier, verdict or fix differs. `tests/headline.js` holds them together.

## The Skin box says that the undertone decides warm or cool (found 2026-12-26, on 1.51)

- **What:** its first paragraph (`WHY.skin`, `js/ui/you.js:53`) ends "its undertone decides whether warm or cool colours sit more easily beside it". Since 1.24 the eyes and the daylight comparison decide that, and the skin's hue does not, as the last line of the same box says.
- **To fix, in 1.52.**
- **Status, 1.52:** fixed.

## Smaller things from the interface review (2026-12-26, on 1.51; no result is wrong)

- **For 1.52 (the owner's decision):**
  - The study is kept when the profile is replaced by the demo, by erasing, or by a file without a study, so the new palette is marked against the old profile's colours. It is to start empty; saved combinations stay.
  - The message after opening a file names saved outfits, garments and My colours only, and says "yours were kept" even when there were none. The outfit, study, combinations, theme, period and Fit entries are kept without a word.
  - On a phone, a jump to a section of How it works hides its heading under the tab bar (22 of 23 sections at 390 px, none at 1280).
  - **Status, 1.52:** all three fixed. The study is also empty on a first visit, where it held light blue over mid grey.
- **For 1.53 (done there, but for the skin check: You and the Dresser still don't say that it is running):** the doubt about a colour is shown in several ways and words. On the Palette its reason is only in a tooltip, which a phone never shows, and "Why this colour" leaves it out. The marks on You have no key. Only the Palette says that the background skin check is running.
- **Later:** "From a garment" is off for 8 of the 16 measurements, 6 of which have its text below; "Under the eyes: Some shadow" changes nothing; long texts before the first control on a phone; in spring and autumn the box titled Skin edits the winter skin; words a newcomer won't know, and "your measured colouring" said to someone who chose names.

## Found while drawing and building 1.53 (2026-12-27)

- **A wrong mark, fixed in 1.53:** in the Dresser, while the piece worn broke or bent a rule, its own ✕ or "!" stood on every colour of the list open under it, also on those that work there (`.ov-piece.st-out .chip::before`, `css/valet.css`, there since the first public version). With a Tomato shirt on, White showed ✕ under the line "24 of the 82 colours work here". The line, the crossed-out colours and every verdict were right. The mark now stands on the piece's own chip only.
- **Fixed in 1.53, no result was wrong:**
  - The profile card named the skin's own depth at the top and the whole face's on the Depth bar, without saying that they differ. The bar is now "Depth of the whole face", and a line gives the skin's alone.
  - Texts said "hover" or "point at", some of them on phones too. All now say "tap or click", and a tap or click opens the reason whatever the device reports.
  - The reasons under Winter and summer could not be reached with the keyboard. They are buttons now.
  - The doubt disc needed colour to be read, and only the cool-or-warm doubt had a mark on the Palette. Words replace it.
  - On a touch screen the message a Dresser tile shows stayed for 4.5 seconds after another colour was chosen, over the page, so it could describe a colour no longer worn. A tap that changed a piece also showed the reason it had before. Now the message goes with the next tap or change, and a redrawn piece is read as it is.
  - When a colour really failed and another rule failed too, the headline read "Swap the … and the rest can stay. 1 other rule fails too." It says "and the rest can stay" only when nothing else fails now.
- **Open:**
  - In the Dresser's colour list "!" stands on most colours: with a navy blazer and grey trousers, 61% of the library for the shirt, 52% for the jacket, 36% for the tie, 15% for the trousers (four invented men). (Not counting the fault above, which put it on all of them while the piece worn had a note.) It means that the colour would bend a rule with the rest of the outfit. One line above the list says so, and How it works ("What still works here"); neither says which rule before a colour is chosen. **To fix, in 1.55 (the owner's decision):** the list is sorted by reason, "Works here" open and the other groups folded.
  - On a closed tile of the Dresser at phone width, the trousers' tier tag covers about 4 px of the line under it ("Mid grey, flannel"). The same in 1.52. **Later (the owner's decision).**
