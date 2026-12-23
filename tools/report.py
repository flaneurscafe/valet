# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet: how the comparing tools (flows, palette, fixes) say what they found.

The first line is always the total, and says so when the list under it is cut ("showing 30 of 170"); --every
prints everything. (Until 23 December 2026 the total came last, after a cut list, and a list of 30 was once
taken for the count: 170 steps differed.) tests/run.js --release reads that line, so its form is fixed:
    flows: 170 differences in 170 of 170 steps; 0 page errors
"""
import sys

EVERY = '--every' in sys.argv

def cut(s, n):
    """A long value, cut unless --every, saying how much is left out."""
    s = str(s)
    return s if EVERY or len(s) <= n else f'{s[:n]}… ({len(s) - n} more characters; --every prints them)'

def cut_lines(lines, n):
    return lines if EVERY or len(lines) <= n else lines[:n] + [f'… {len(lines) - n} more lines (--every prints them)']

def show(tool, diffs, places, compared, unit, errs, limit=30):
    """Print the total, then the differences. places: how many of the compared units differ. Returns the exit code."""
    items = [f'page error: {e}' for e in errs] + diffs
    shown = items if EVERY else items[:limit]
    left = '' if len(shown) == len(items) else f' (showing {len(shown)} of {len(items)}; --every prints every one)'
    print(f"{tool}: {len(diffs)} difference{'' if len(diffs) == 1 else 's'} in {places} of {compared} {unit}; {len(errs)} page error{'' if len(errs) == 1 else 's'}{left}")
    for x in shown: print(x)
    return 1 if items else 0
