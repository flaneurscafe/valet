# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Proves, with Z3, that widening the margin never makes the light-dark step's verdict more confident.

A margin is a doubt about the inputs, as PARAMS.contrastDoubt is a doubt about the face's contrast. A
verdict is confident at margin m when the readings within m of the one taken (inside the inputs'
bounds) give the same branch. Proved here:

  1. A margin on one input at a time (the contrast, as Valet's "depends on your contrast" does, or any
     of the other four). Each verdict covers one unbroken stretch of that input (lemma), so checking
     the two ends of the margin, as Valet does, is exact, and widening never makes the ends' check
     more confident.
  2. A margin on all five inputs at once (a box, each input's margin its own). Checking the box's
     corners is exact, for every pair of inputs and for all five: every threshold in the rule moves
     one way with each input.
  3. That these depend on the rule's shape: a deliberately broken copy (a framed step far from the
     face's own contrast called stark) breaks the lemma, the ends' check and its invariant, and Z3
     gives an example.

The full check's invariant (every reading within m, on one input or on the box) is also checked, but it
holds for any rule whatever: the narrow margin lies inside the wide one, so if every reading in the wide
one agrees, so does every reading in the narrow one. It follows from the definition of confident, not
from Valet's rule, and the broken copy passes it too. What depends on the rule is the lemma, the
exactness of checking the ends and the corners, and the invariant for the ends-only check, which is
what Valet does.

Run: verify/.venv/bin/python verify/prove.py      Exits 1 if anything is not as expected.
"""
import itertools
import sys
import time
import z3
from step_rule import INPUTS, BOUNDS, NAMES, FRAMED, STARK, V, variables, in_bounds, zmax, zmin

TIMEOUT_MS = 300_000
failed = 0


def show_value(v):
    return v.as_decimal(3).rstrip("?") if z3.is_rational_value(v) or z3.is_algebraic_value(v) else str(v)


def check(name, claim, expect="proved", show=()):
    """Proves claim, an implication (Z3 finds no counterexample), or, with expect='counterexample', finds
    one. A proof is only counted when its hypotheses can hold together (else it would prove anything)."""
    global failed
    s = z3.Solver()
    s.set("timeout", TIMEOUT_MS)
    s.add(z3.Not(claim))
    t0 = time.time()
    r = s.check()
    got = "proved" if r == z3.unsat else "counterexample" if r == z3.sat else "unknown"
    if got == "proved":
        h = z3.Solver()
        h.set("timeout", TIMEOUT_MS)
        h.add(claim.arg(0))
        if h.check() != z3.sat:
            got = "vacuous (its hypotheses cannot hold)"
    ok = got == expect
    failed += not ok
    print(("ok   " if ok else "FAIL ") + name + ": " + got + " (%.1fs)" % (time.time() - t0) + ("" if ok else ", expected " + expect))
    if r == z3.sat and show:
        m = s.model()
        print("       " + ", ".join(n + " = " + show_value(m.eval(t, model_completion=True)) for n, t in show))
    return got


def at(x, k, v):
    y = dict(x)
    y[k] = v
    return y


def ends(x, k, m):
    lo, hi = BOUNDS[k]
    return zmax(lo, x[k] - m), zmin(hi, x[k] + m)


def ends_agree(Vf, x, k, m):
    """Valet's way: the verdict at both ends of the margin is the verdict as read."""
    a, b = ends(x, k, m)
    return z3.And(Vf(at(x, k, a)) == Vf(x), Vf(at(x, k, b)) == Vf(x))


def all_agree(Vf, x, k, m):
    """Every reading within the margin gives the verdict as read (a quantifier)."""
    t = z3.Real("t_" + k)
    a, b = ends(x, k, m)
    return z3.ForAll([t], z3.Implies(z3.And(t >= a, t <= b), Vf(at(x, k, t)) == Vf(x)))


def one_input(Vf, k, B, x, expect="proved", invariants=True):
    lo, hi = BOUNDS[k]
    t1, t2, t3, t = z3.Reals("t1 t2 t3 t")
    m1, m2 = z3.Reals("m1 m2")
    widen = z3.And(m1 >= 0, m1 <= m2)
    line = z3.And(lo <= t1, t1 <= t2, t2 <= t3, t3 <= hi)
    show = [("dL", x["dL"]), ("dE", x["dE"]), (k + "1", t1), (k + "2", t2), (k + "3", t3), ("branch at 1 and 3", Vf(at(x, k, t1))), ("branch at 2", Vf(at(x, k, t2)))] if expect != "proved" else ()
    check("  " + k + ": each verdict is one unbroken stretch (lemma)",
          z3.Implies(z3.And(B, line, Vf(at(x, k, t1)) == Vf(at(x, k, t3))), Vf(at(x, k, t2)) == Vf(at(x, k, t1))), expect, show)
    a, b = ends(x, k, m2)
    check("  " + k + ": checking the two ends is exact",
          z3.Implies(z3.And(B, m2 >= 0, ends_agree(Vf, x, k, m2), t >= a, t <= b), Vf(at(x, k, t)) == Vf(x)), expect,
          [(k, x[k]), ("dL", x["dL"]), ("dE", x["dE"]), ("m", m2), (k + " inside", t), ("branch", Vf(x)), ("branch inside", Vf(at(x, k, t)))] if expect != "proved" else ())
    check("  " + k + ": INVARIANT, widening never makes the ends' check more confident",
          z3.Implies(z3.And(B, widen, ends_agree(Vf, x, k, m2)), ends_agree(Vf, x, k, m1)), expect,
          [(k, x[k]), ("dL", x["dL"]), ("dE", x["dE"]), ("m1", m1), ("m2", m2), ("branch", Vf(x))] if expect != "proved" else ())
    if invariants:
        check("  " + k + ": widening never makes the full check more confident (true of any rule, by definition)",
              z3.Implies(z3.And(B, widen, all_agree(Vf, x, k, m2)), all_agree(Vf, x, k, m1)))


x = variables()
B = in_bounds(x)

print("Every branch of the rule can be reached inside the bounds")
for i, n in enumerate(NAMES):
    s = z3.Solver()
    s.add(B, V(x) == i)
    r = s.check()
    failed += r != z3.sat
    print(("ok   " if r == z3.sat else "FAIL ") + "  " + n + ": " + ("reachable" if r == z3.sat else str(r)))

print("\n1. A margin on one input at a time")
for k in INPUTS:
    one_input(V, k, B, x)

print("\n2. A margin on all five inputs at once (a box; each input's margin its own)")
M1 = {k: z3.Real("m1_" + k) for k in INPUTS}
M2 = {k: z3.Real("m2_" + k) for k in INPUTS}
wider = z3.And(*[z3.And(M1[k] >= 0, M1[k] <= M2[k]) for k in INPUTS])
y = {k: z3.Real("y_" + k) for k in INPUTS}


def in_box(y, M):
    return z3.And(in_bounds(y), *[z3.And(y[k] >= x[k] - M[k], y[k] <= x[k] + M[k]) for k in INPUTS])


# The invariant is: wider ∧ (∀y in box M2: V(y) = V(x)) → (∀y in box M1: V(y) = V(x)). Its negation
# names one y in box M1 with V(y) ≠ V(x); Z3 times out searching the nonlinear ∀ for it, so the ∀ in
# the hypothesis is given at that same y (an instance of a hypothesis is implied by it, so this proves
# the claim as stated, for every y).
check("  widening never makes the box's full check more confident (true of any rule, by definition)",
      z3.Implies(z3.And(B, wider, z3.Implies(in_box(y, M2), V(y) == V(x)), in_box(y, M1)), V(y) == V(x)))


def corners_agree(M, ks):
    """The verdict at every corner of the box over the inputs ks (the others as read) is V(x)."""
    out = []
    for bits in range(1 << len(ks)):
        z = dict(x)
        for i, k in enumerate(ks):
            lo, hi = ends(x, k, M[k])
            z[k] = hi if bits >> i & 1 else lo
        out.append(V(z) == V(x))
    return z3.And(*out)


def corners_exact(ks):
    others = z3.And(*[M2[k] == 0 for k in INPUTS if k not in ks])
    return z3.Implies(z3.And(B, wider, others, corners_agree(M2, ks), in_box(y, M2)), V(y) == V(x))


for ks in itertools.combinations(INPUTS, 2):
    check("  checking the corners of a " + "-".join(ks) + " box is exact", corners_exact(list(ks)))
check("  checking the 32 corners of the five-input box is exact", corners_exact(list(INPUTS)))

print("\n3. A broken copy of the rule, to show the proofs depend on its shape (each expected to fail, but the last)")


def V_broken(x):
    # a framed step more than 30 points of lightness from the face's own contrast is called stark
    v = V(x)
    return z3.If(z3.And(v == FRAMED, z3.If(x["dL"] >= x["c"], x["dL"] - x["c"], x["c"] - x["dL"]) > 30), STARK, v)


one_input(V_broken, "c", B, x, expect="counterexample")   # the full check's invariant still holds: it holds for any rule

print("\n" + ("all as expected" if not failed else str(failed) + " not as expected"))
sys.exit(1 if failed else 0)
