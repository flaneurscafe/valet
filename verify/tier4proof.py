# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Proves, with Z3, that coding tier 4 as "vividness alone fails" (1.43) gives the same tier as 1.42's rule
(tier 4 when the chroma rule's own score is under tier2Floor) for every input tierOf can be given.

tierOf (js/engine.js, scoreColour) sees four things: the score sc, the weakest rule wk, the chroma rule's
score ch and whether the colour is free. Up to 1.42 its last line was
    ch < tier2Floor ? 4 : 3
and since 1.43 it is
    clamp(contrast + merge + temp + chroma * ch, 0, 1) < tier2Score || ch < tier2Floor ? 4 : 3
(colourWeights): tier 4 also when the colour misses tier 2 with every other rule passing. Every ch tierOf
receives comes from chromaScore, which returns a value in [0, 1] (it clamps, or returns 1), so the
proofs take ch in [0, 1] and sc, wk any real. That covers every colour and skin of tests/tier4.js's range
(and any other), which cannot be listed one by one (about 10^12 pairs at its 0.01 steps).

Proved:
  1. With today's PARAMS (read from js/rules.js): the two rules give the same tier for every input.
  2. In general: whenever the four weights are non-negative and add up to 1, and tier2Score is at most
     1 - colourWeights.chroma, whatever the other thresholds (tests/tier4weights.js checks both of these).
Counterexamples expected, so that the proofs are seen to depend on those conditions:
  3. tier2Score raised to 0.9 (above 1 - 0.25): some input changes tier.
  4. The weights not adding up to 1 (contrast 0.05, the rest as today: tier2Score is still under
     1 - chroma, but contrast + merge + temp is 0.5, so a chroma score of 0.45 to 0.48 misses tier 2 with
     every other rule passing): some input changes tier. So the sum is needed too. (At contrast 0.1 no input
     changes: the new clause then fires only below a chroma score of 0.28, where the floor rule already
     gives tier 4.)

Run: verify/.venv/bin/python verify/tier4proof.py      Exits 1 if anything is not as expected.
"""
import json
import os
import subprocess
import sys
import z3

HERE = os.path.dirname(os.path.abspath(__file__))
failed = 0


def params():
    """PARAMS as Valet loads them (tests/load.js), as JSON."""
    js = ("global.window={};require(%r)(['colour','vision','patterns','data','garments','rules','engine']);"
          "process.stdout.write(JSON.stringify(window.VENGINE.PARAMS))") % os.path.join(HERE, '..', 'tests', 'load')
    return json.loads(subprocess.check_output(['node', '-e', js]))


def R(x):
    return z3.RealVal(repr(x)) if not isinstance(x, z3.ExprRef) else x


def clamp01(x):
    return z3.If(x < 0, 0, z3.If(x > 1, 1, x))


def tier(sc, wk, ch, free, t, w, alone):
    """tierOf: t the thresholds (tier1Score, tier1Floor, tier2Score, tier2Floor), w the weights."""
    t1s, t1f, t2s, t2f = t
    four = z3.Or(clamp01(w[0] + w[1] + w[2] + w[3] * ch) < t2s, ch < t2f) if alone else ch < t2f
    return z3.If(z3.And(sc >= t1s, wk >= t1f, free), 1, z3.If(z3.And(sc >= t2s, wk >= t2f), 2, z3.If(four, 4, 3)))


def check(name, hyp, expect):
    """Proves hyp -> (old tier = new tier), or with expect 'counterexample' finds an input where they differ.
    A proof counts only if hyp can hold (else it would prove anything)."""
    global failed
    sc, wk, ch, free = z3.Reals('sc wk ch') + [z3.Bool('free')]
    T, W = hyp['t'], hyp['w']
    claim = z3.Implies(z3.And(ch >= 0, ch <= 1, *hyp.get('extra', [])), tier(sc, wk, ch, free, T, W, False) == tier(sc, wk, ch, free, T, W, True))
    s = z3.Solver()
    s.add(z3.Not(claim))
    r = s.check()
    got = 'proved' if r == z3.unsat else 'counterexample' if r == z3.sat else 'unknown'
    if got == 'proved':
        h = z3.Solver()
        h.add(z3.And(ch >= 0, ch <= 1, *hyp.get('extra', [])))
        if h.check() != z3.sat:
            got = 'vacuous'
    ok = got == expect
    failed += not ok
    line = ('✓ ' if ok else '✗ ') + name + ': ' + got
    if got == 'counterexample':
        m = s.model()
        line += ' (sc %s, wk %s, ch %s, free %s)' % tuple(str(m.eval(v, model_completion=True)) for v in (sc, wk, ch, free))
    print(line)


P = params()
CW = P['colourWeights']
today_t = [R(P['tier1Score']), R(P['tier1Floor']), R(P['tier2Score']), R(P['tier2Floor'])]
today_w = [R(CW['contrast']), R(CW['merge']), R(CW['temp']), R(CW['chroma'])]
print('PARAMS: tier2Score %s, tier2Floor %s, tier1Score %s, tier1Floor %s; weights %s' % (P['tier2Score'], P['tier2Floor'], P['tier1Score'], P['tier1Floor'], CW))

check('1. today\'s PARAMS: the same tier for every input', {'t': today_t, 'w': today_w}, 'proved')

gt = list(z3.Reals('t1s t1f t2s t2f'))
gw = list(z3.Reals('wc wm wt wch'))
check('2. any thresholds and weights, the weights >= 0 adding up to 1, tier2Score <= 1 - chroma',
      {'t': gt, 'w': gw, 'extra': [w >= 0 for w in gw] + [z3.Sum(gw) == 1, gt[2] <= 1 - gw[3]]}, 'proved')

check('3. tier2Score 0.9 (above 1 - chroma)', {'t': today_t[:2] + [R(0.9), today_t[3]], 'w': today_w}, 'counterexample')

check('4. contrast weight 0.05, the weights adding up to 0.75 (tier2Score still <= 1 - chroma)',
      {'t': today_t, 'w': [R(0.05)] + today_w[1:]}, 'counterexample')

print('tier4proof: ' + ('all as expected' if not failed else str(failed) + ' not as expected'))
sys.exit(1 if failed else 0)
