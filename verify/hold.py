# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet: what a change to the profile or season holds the page with, besides the one block verify/freeze.py times.
A measurement, not a test: it prints, it judges nothing, and it changes the page only in its own browser.

  lists   before 1.50 only (since then: verify/freeze.py --palette). With the Palette open: how long the old season's What goes together stays on the page after a switch, how long
          each of its two lists takes to judge, and a click on another colour near the face
  trace   the change itself, before that work starts: Chromium's CPU profile of the click alone, on three tabs, with the
          share of the profile card (js/ui/you.js, renderProfileCard) and of its parts
  repeat  how many times the card scores the library, how many of those differ, and the time with each done once

The demo profile, 390 x 844, touch, over http from this machine; Chromium's CPU slowdown stands in for a phone. Each part
prints the machine's 1-minute load: read the times with it.

Needs Python 3 and Playwright, once:  pip install playwright && python -m playwright install chromium
Run from the project folder:          python verify/hold.py lists|trace|repeat <slowdown> <repeats> [<tree>]
                                      (tree: another version's folder, git archive v1.49 | tar -x -C <dir>)
"""
import asyncio, collections, os, pathlib, sys
from playwright.async_api import async_playwright
HERE = pathlib.Path(__file__).resolve().parent.parent; ROOT = pathlib.Path(sys.argv[4]).resolve() if len(sys.argv) > 4 else HERE; sys.path.insert(0, str(HERE / 'tools'))
from settle import arm, settled, serve, run
MODE, RATE, N = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); PAGE = serve(ROOT)
load = lambda: round(os.getloadavg()[0], 1)
span = lambda l: f'{min(l):.0f} to {max(l):.0f} ms' if l else 'none'
season = lambda s: f"document.querySelector('#season button[data-season={s}]').click()"
redness = lambda v: "(() => { const e = document.querySelector('#redness'); e.value = " + v + "; e.dispatchEvent(new Event('change', { bubbles: true })); })()"
ACTS = {'season, new (summer)': season('summer'), 'season, seen (winter)': season('winter'), 'redness, new': redness("[...e.options].map(o => o.value).find(v => v !== e.value)"), 'redness, back': redness("'none'"),
        'skin picked by name': "[...document.querySelectorAll('.sampler[data-key=skin] [data-pick]')].filter(x => !/on|sel/.test(x.className))[1].click()",
        'the You tab opened after it': "window.VAPP.showTab('you')"}
TIMES = """addEventListener('DOMContentLoaded', () => { const S = window.VSTUDY; window.__m = [];
  ['tested', 'pairList'].forEach(k => { const f = S[k]; S[k] = function (a, n, c) { if (k === 'tested' && c && c.trios) return f.apply(this, arguments); const t = performance.now(); try { return f.apply(this, arguments); } finally { __m.push([k, performance.now() - t]); } }; }); })"""
ONCE = """(() => { window.__once = false; window.__asked = 0; window.__diff = new Set(); const M = new Map();
  addEventListener('DOMContentLoaded', () => { const E = window.VENGINE, f = E.scoreColour; E.scoreColour = function (h, p) { const k = p && p.skinKey ? p.skinKey + E.exactSkin.has(p.skinKey) + h : null;
    if (k) { __asked++; __diff.add(k); } if (!k || !__once) return f(h, p); if (!M.has(k)) M.set(k, f(h, p)); return M.get(k); };
    const c = E.scoreCached; E.scoreCached = function (h, p) { if (p && p.skinKey && !(p._sc && p._sc[h])) { __asked++; __diff.add(p.skinKey + E.exactSkin.has(p.skinKey) + h); } return c(h, p); }; }); })()"""

async def demo(b, tab, init=None):
    c = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    if init: await c.add_init_script(init)
    g = await c.new_page(); await arm(g); await g.goto(PAGE); await settled(g, 'opening the page')
    await g.evaluate("document.querySelector('#welcomeDemo').click()"); await settled(g, 'the demo')
    await g.evaluate("() => { document.querySelectorAll('.ov').forEach(o => { o.hidden = true; }); window.VAPP.showTab('you'); const s = document.querySelector('.sampler[data-key=skin]'); if (!s.classList.contains('active')) s.querySelector('.s-head').click(); }"); await settled(g, 'the skin')
    await g.evaluate("t => window.VAPP.showTab(t)", tab); await settled(g, tab)
    d = await c.new_cdp_session(g); await d.send('Emulation.setCPUThrottlingRate', {'rate': RATE}); return c, g, d

async def lists(b):
    kept = []; judged = []; tested = []; click = []
    for _ in range(N):
        c, g, _d = await demo(b, 'colour', TIMES)
        for s in ['summer', 'winter']:
            await g.evaluate("__m.length = 0")
            x = await g.evaluate("""async js => { const box = document.querySelector('#pairs'), old = box.innerText, t = performance.now(); (0, eval)(js); if (box.innerText !== old) return [0, true];
              await new Promise(r => new MutationObserver((_, o) => { o.disconnect(); r(); }).observe(box, { childList: true })); return [performance.now() - t, box.innerText === old]; }""", season(s)); await settled(g, s)
            kept.append(x); m = await g.evaluate("__m"); judged += [v for k, v in m if k == 'pairList']; tested += [v for k, v in m if k == 'tested']
            click.append(await g.evaluate("() => { const e = [...document.querySelectorAll('.pair-pick button')].pop(), t = performance.now(); e.click(); return performance.now() - t; }")); await settled(g, 'a click')
        await c.close()
    print(f'lists, {RATE}x, load {load()}: the old season\'s lists stayed {span([k for k, _ in kept])} on {sum(k > 0 for k, _ in kept)} of {len(kept)} switches; {sum(not s for _, s in kept)} of them ended on other text')
    print(f'  the tested combinations {span(tested)}; one list {span(judged)}; a click on another colour near the face {span(click)}')

def shares(p):   # ms spent in each function and all it calls
    by = {n['id']: n for n in p['nodes']}; parent = {k: n['id'] for n in p['nodes'] for k in n.get('children', [])}; out = collections.Counter()
    for i, s in enumerate(p['samples']):
        seen = set()
        while s is not None:
            f = by[s]['callFrame']['functionName']
            if f not in seen: out[f] += p['timeDeltas'][i] / 1000; seen.add(f)
            s = parent.get(s)
    return out

async def trace(b):
    rows = {}
    for _ in range(N):
        for tab in ['you', 'colour', 'outfit']:
            c, g, d = await demo(b, tab); await d.send('Profiler.enable'); await d.send('Profiler.setSamplingInterval', {'interval': 500})
            for name, js in ACTS.items():
                if tab == 'you' and 'You tab' in name: continue
                await d.send('Profiler.start'); ms = await g.evaluate("s => { const t = performance.now(); (0, eval)(s); return performance.now() - t; }", js)
                rows.setdefault((tab, name), []).append((ms, shares((await d.send('Profiler.stop'))['profile']), load())); await settled(g, name)
            await c.close()
    for (tab, name), q in rows.items():
        ms, f, _ = sorted(q, key=lambda r: r[0])[len(q) // 2]
        print(f"trace, {RATE}x, {tab}, {name}: {', '.join(f'{r[0]:.0f}' for r in q)} ms (load {min(r[2] for r in q)} to {max(r[2] for r in q)}); in the middle one the profile card {f['renderProfileCard']:.0f}: next check {f['nextCheck']:.0f}, at a glance {f['glance']:.0f}, winter and summer {f['seasonCompare']:.0f}")

async def repeat(b):
    for name in ['season, new (summer)', 'redness, new', 'skin picked by name']:
        got = {}
        for once in [False, True]:
            for _ in range(N):
                c, g, _d = await demo(b, 'you', ONCE)
                got.setdefault(once, []).append(await g.evaluate("([js, o]) => { __once = o; __asked = 0; __diff.clear(); const t = performance.now(); (0, eval)(js); return [performance.now() - t, __asked, __diff.size, document.querySelector('#profileCard').innerHTML]; }", [ACTS[name], once])); await c.close()
        a, o = got[False], got[True]
        print(f'repeat, {RATE}x, load {load()}, {name}: {span([x[0] for x in a])}; the page asks for {a[0][1]} scores (and the core palette for the library once more), {a[0][2]} different; each asked once {span([x[0] for x in o])}; the card the same: {all(x[3] == a[0][3] for x in a + o)}')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); await {'lists': lists, 'trace': trace, 'repeat': repeat}[MODE](b); await b.close()
if __name__ == '__main__': run('hold', main)
