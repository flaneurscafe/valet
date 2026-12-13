# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Runs Valet's light-dark step rule (the JavaScript, through verify/grid.js) on a dense grid of
shirts, jackets, skins and contrasts, and checks that the Z3 copy (step_rule.py) gives the same branch
at every point, from the same five inputs.

The Z3 term is evaluated exactly: it is compiled to Python over fractions (each JavaScript double is a
fraction exactly), and the compiled form is itself checked against Z3's own simplify on a sample. The
JavaScript works in doubles, so where the two differ only because a value lies within 1e-9 of a
threshold, the point is counted as a rounding tie, not a disagreement.

Run: verify/.venv/bin/python verify/check_grid.py      Exits 1 on any disagreement.
"""
import json
import os
import random
import subprocess
import sys
import time
from fractions import Fraction
import z3
import step_rule as R

HERE = os.path.dirname(os.path.abspath(__file__))
TIE = Fraction(1, 10**9)


def compile_terms(terms, names):
    """Python source for a function of the inputs returning each term, from Z3's own term graph."""
    lines, seen = [], {}

    def go(e):
        key = e.get_id()
        if key in seen:
            return seen[key]
        k = e.decl().kind()
        a = [go(c) for c in e.children()]
        if z3.is_rational_value(e):
            s = "Fraction(%d, %d)" % (e.numerator_as_long(), e.denominator_as_long())
        elif z3.is_int_value(e):
            s = str(e.as_long())
        elif z3.is_true(e) or z3.is_false(e):
            s = str(z3.is_true(e))
        elif z3.is_const(e) and k == z3.Z3_OP_UNINTERPRETED:
            s = "x[%r]" % str(e)
        elif k == z3.Z3_OP_ITE:
            s = "(%s if %s else %s)" % (a[1], a[0], a[2])
        elif k == z3.Z3_OP_AND:
            s = "(" + " and ".join(a) + ")"
        elif k == z3.Z3_OP_OR:
            s = "(" + " or ".join(a) + ")"
        elif k == z3.Z3_OP_NOT:
            s = "(not %s)" % a[0]
        elif k in OPS:
            s = "(" + (" %s " % OPS[k]).join(a) + ")"
        elif k == z3.Z3_OP_UMINUS:
            s = "(-%s)" % a[0]
        elif k == z3.Z3_OP_TO_REAL:
            s = a[0]
        else:
            raise ValueError("cannot compile " + str(e.decl()))
        name = "t%d" % len(lines)
        lines.append("    %s = %s" % (name, s))
        seen[key] = name
        return name

    outs = [go(t) for t in terms]
    src = "def f(x):\n" + "\n".join(lines) + "\n    return (" + ", ".join(outs) + ",)\n"
    env = {"Fraction": Fraction}
    exec(src, env)
    return env["f"]


OPS = {z3.Z3_OP_LT: "<", z3.Z3_OP_LE: "<=", z3.Z3_OP_GT: ">", z3.Z3_OP_GE: ">=", z3.Z3_OP_EQ: "==",
       z3.Z3_OP_ADD: "+", z3.Z3_OP_SUB: "-", z3.Z3_OP_MUL: "*", z3.Z3_OP_DIV: "/"}


def main():
    x = R.variables()
    c, dL, dE, skinStep, dEskin = (x[k] for k in R.INPUTS)
    lo, ceil = R.band_lo(c), R.ceiling(c)
    best, skinEdge = R.zmax(dL, dE * R.HUE_WEIGHT), R.zmax(skinStep, dEskin * R.HUE_WEIGHT)
    # each threshold the rule compares against, as a distance from it
    slacks = [dE - R.STEP_ONE, best - lo, dL - ceil, c - R.CONTRAST_MEDIUM, skinEdge - R.COLUMN_L, skinStep - ceil]
    terms = [R.V(x)] + slacks
    f = compile_terms(terms, R.INPUTS)

    t0 = time.time()
    js = subprocess.Popen(["node", os.path.join(HERE, "grid.js")], stdout=subprocess.PIPE, text=True)
    head = json.loads(js.stdout.readline())["params"]
    mine = {"contrastMedium": R.CONTRAST_MEDIUM, "contrastHigh": R.CONTRAST_HIGH, "bandLoMin": R.BAND_LO_MIN,
            "bandLoFactor": R.BAND_LO_FACTOR, "bandHiFactor": R.BAND_HI_FACTOR, "bandHiAdd": R.BAND_HI_ADD,
            "stepOne": R.STEP_ONE, "columnL": R.COLUMN_L}
    drift = [k for k in mine if Fraction(head[k]) != Fraction(mine[k])]
    if drift:
        print("PARAMS differ between js/rules.js and step_rule.py: " + ", ".join(k + " " + str(head[k]) + " vs " + str(mine[k]) for k in drift))
        sys.exit(1)

    n, ties, bad, out_of_bounds = 0, 0, [], 0
    counts = [[0] * 6 for _ in range(6)]
    sample, rng = [], random.Random(1)
    for line in js.stdout:
        inp, branch, sh, jh = json.loads(line)
        q = {k: Fraction(inp[k]) for k in R.INPUTS}
        if any(not (R.BOUNDS[k][0] <= q[k] <= R.BOUNDS[k][1]) for k in R.INPUTS):
            out_of_bounds += 1
        r = f(q)
        n += 1
        counts[branch][r[0]] += 1
        if rng.random() < 2e-3:
            sample.append((q, r[0]))
        if r[0] != branch:
            if min(abs(s) for s in r[1:]) < TIE:
                ties += 1
            else:
                bad.append((inp, branch, r[0], sh, jh))
    if js.wait() != 0:
        print("grid.js failed")
        sys.exit(1)

    # the compiled term against Z3 itself
    term = R.V(x)
    compiled_bad = sum(1 for q, v in sample
                       if z3.simplify(z3.substitute(term, *[(x[k], z3.RealVal(q[k])) for k in R.INPUTS])).as_long() != v)

    print("%d points (%.0fs), every input inside the model's bounds: %s" % (n, time.time() - t0, "yes" if not out_of_bounds else "NO, " + str(out_of_bounds) + " outside"))
    print("compiled Z3 term against Z3's simplify on %d sampled points: %s" % (len(sample), "agree" if not compiled_bad else str(compiled_bad) + " differ"))
    print("\nValet (rows) against the Z3 model (columns):")
    print(" " * 20 + "".join("%11s" % s.split(" ")[0] for s in R.NAMES))
    for i, row in enumerate(counts):
        print("%-20s" % R.NAMES[i] + "".join("%11d" % v for v in row))
    print("\nagree: %d   rounding ties: %d   disagree: %d" % (n - ties - len(bad), ties, len(bad)))
    for inp, b, z, sh, jh in bad[:10]:
        print("  shirt %s jacket %s %s: Valet %s, Z3 %s" % (sh, jh, inp, R.NAMES[b], R.NAMES[z]))
    sys.exit(1 if bad or compiled_bad or out_of_bounds else 0)


if __name__ == "__main__":
    main()
