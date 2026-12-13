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

1. **A margin on one input** (any of the five). Each verdict covers one unbroken stretch of the input (a lemma). So checking only the two ends of the margin, as Valet does for the contrast, is exact. Widening the margin never makes the verdict more confident, whether only the two ends are checked or every reading within the margin.
2. **A margin on all five inputs at once** (a box). Widening never makes the verdict more confident. Checking only the box's corners is exact, because every threshold in the rule moves one way with each input.
3. **The proofs depend on the rule's shape.** A deliberately broken copy, in which a framed step more than 30 from the face's contrast is called stark, breaks the lemma and the ends' check, and Z3 gives an example.

Every proof also checks that its hypotheses can hold together, so none is vacuous.

## Limits

- **Scope.** Only the shirt's own colour at the neck under one layer is covered. Not covered: a contrast collar, which layer counts as over the shirt (`stepOver`), or the Palette's study.
- **The inputs are independent in the model.** The model therefore includes combinations that no real pair of colours gives. This widens what the proofs cover; it does not narrow it.
- **A margin on a garment's colour is not a margin on one input.** One colour moves the lightness step and the CIEDE2000 together, and the step is symmetric around the shirt's lightness. A jacket's verdict can be framed both lighter and darker than the shirt with a flat step between. So the invariant fails for a margin on the jacket's lightness: shirt L* 70 and the demo skin at contrast 20 give framed at jacket L* 50 and 100 and muted-one at 70. Here, checking only the ends of a margin is not safe.

# verify/skinrange.js: is "your exact skin" the worst and best over the whole range?

`scoreColour` (js/engine.js) gives each colour `tierSkin` and `tierSkinBest`, the worst and best tier over the skin's range. It scores only the points `skinRangeOf` samples: 8 for a skin word and 14 for a photo. This script samples each range densely, re-reads the face at every point as Valet does (`_skinVariant`), and compares.

- **Skins:** 288 in all: 60 words (10 depths × 3 undertones × 2 hairs) and 228 photos.
- **Colours:** all 82 in the library.
- **Density:** a 41 × 41 grid on the word rectangle; for a photo, a 13³ lattice inside its ΔE2000 7.6 solid plus 300 directions on its surface.
- **Faithful range:** the word range is built by a copy of `wordRange`, checked equal to `skinRangeOf`'s 8 points on every word skin.

```bash
node verify/skinrange.js [--json file]           # Valet against the dense range; exits 1 if any tier differs
node verify/skinrange.js --proposal[=grid|aimed] # the same for the fix proposed in the report (a prototype here only)
```

`skinrange-report.txt` is the output of the first command on Valet 1.38 (167 skin–colour pairs differ, of 23,616; 811 before the aimed points and contrast turns): every one, with the cause at the point that differs.
