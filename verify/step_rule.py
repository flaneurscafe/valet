# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet's light-dark step rule (js/checks/contrast.js, the 'step' check) copied into Z3.

The colour maths is not modelled. What the rule reads from it comes in as five bounded real inputs,
each worked out by the JavaScript exactly as the rule works it out:

  c        the face's contrast (p.contrast)                                 [0, 100]
  dL       |L* of the colour at the neck - L* of the layer over it|         [0, 101]
  dE       CIEDE2000 between those two                                      [0, 150]
  skinStep |L* of the colour at the neck - L* of the skin|                  [0, 101]
  dEskin   CIEDE2000 between the colour at the neck and the skin            [0, 150]

The inputs are independent here, so the model also allows combinations no pair of real colours
gives (dE = 0 with dL = 50, say). That only widens what the proofs cover.

The verdict is the rule's branch, numbered as below. The branch, not only the score, is compared
with the JavaScript, as two branches share a score (0.65, and 0.35).

Scope: the shirt's own colour at the neck (no contrast collar), one layer over it, not the Palette's
study. Which layer counts as "over" (stepOver in js/engine.js) is outside the rule and not modelled.
"""
from fractions import Fraction as Q
import z3

# js/rules.js, PARAMS (copied; verify/check_grid.py fails if the JavaScript disagrees)
CONTRAST_MEDIUM = 25
CONTRAST_HIGH = 45
BAND_LO_MIN = 8
BAND_LO_FACTOR = Q(1, 2)
BAND_HI_FACTOR = Q(3, 2)
BAND_HI_ADD = 15
STEP_ONE = 7
COLUMN_L = 15
HUE_WEIGHT = Q(6, 5)  # contrast.js: Math.max(dL, dE * 1.2), and the same for the skin edge

INPUTS = ("c", "dL", "dE", "skinStep", "dEskin")
# lightness steps to 101: sRGB white reads as L* 100.0000039
BOUNDS = {"c": (0, 100), "dL": (0, 101), "dE": (0, 150), "skinStep": (0, 101), "dEskin": (0, 150)}

# the branches of the rule, in contrast.js order, with their scores
MUTED_ONE, MUTED_HEAVY, FLAT, SOFT, STARK, FRAMED = range(6)
NAMES = ["muted-one (0.65)", "muted-heavy (0.35)", "flat (0.35)", "soft (0.65)", "stark (0.6)", "framed (1)"]
SCORES = [0.65, 0.35, 0.35, 0.65, 0.6, 1.0]


def zmax(a, b):
    return z3.If(a >= b, a, b)


def zmin(a, b):
    return z3.If(a <= b, a, b)


def ceiling(c):
    """outfitRange(p, p.band[1])[1] in js/engine.js: the most lightness a face of contrast c carries."""
    lo, top = CONTRAST_MEDIUM, CONTRAST_HIGH
    mid = Q(lo + top, 2)
    down = zmax(0, zmin(1, (mid - c) / (mid - lo)))
    hi = c * BAND_HI_FACTOR + BAND_HI_ADD  # p.band[1]
    return 100 - (100 - hi) * down


def band_lo(c):
    """p.band[0] in js/engine.js (ctx.lo in the rule)."""
    return zmax(BAND_LO_MIN, c * BAND_LO_FACTOR)


def verdict(c, dL, dE, skinStep, dEskin):
    """The rule's branch (an Int term), as js/checks/contrast.js chooses it."""
    lo, ceil = band_lo(c), ceiling(c)
    best = zmax(dL, dE * HUE_WEIGHT)
    skinEdge = zmax(skinStep, dEskin * HUE_WEIGHT)
    muted = c < CONTRAST_MEDIUM
    edge = skinEdge >= COLUMN_L
    mutedOne = z3.And(muted, edge, skinStep <= ceil)
    one = dE < STEP_ONE
    return z3.If(z3.And(one, mutedOne), MUTED_ONE,
           z3.If(z3.And(one, muted, edge), MUTED_HEAVY,
           z3.If(one, FLAT,
           z3.If(best < lo, SOFT,
           z3.If(dL > ceil, STARK, FRAMED)))))


def variables():
    return {k: z3.Real(k) for k in INPUTS}


def in_bounds(x):
    return z3.And(*[z3.And(x[k] >= BOUNDS[k][0], x[k] <= BOUNDS[k][1]) for k in INPUTS])


def V(x):
    return verdict(*(x[k] for k in INPUTS))
