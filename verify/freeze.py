# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet: how long the page is held by the pairs work (js/ui/palette.js, warmPairs and renderPairs), what
triggers it, and whether taps and scrolling wait for it. A measurement, not a test: it writes rows, it judges nothing.

Opens the page on a phone-sized touch window (390 x 844), served over http from this machine so that the background
skin check runs. Chromium's own CPU slowdown stands in for a slower processor; it does not slow the background
check. Every row carries the machine's 1-minute load: on a busy machine the times are longer, so read them with it.

Needs Python 3 and Playwright, once:  pip install playwright && python -m playwright install chromium
Run from the project folder:          python verify/freeze.py <out.jsonl> <repeats> <slowdown>[,<slowdown>...]
                                      python verify/freeze.py rows.jsonl 3 1,4,6      (about 35 minutes)
                                      python verify/freeze.py rows.jsonl 5 1,4 --palette --page <tree> --page <tree>
--page: another tree's page (git archive v1.49 | tar -x -C <dir>), several in turn within each repeat, so that they
meet the same machine. --palette: only What goes together itself (1.50), and a summary at the end, with
python verify/freeze.py rows.jsonl --sum to print it again. Works on versions before 1.50 too, where the work was one block.
Rows: trigger (sync_ms: how long the change itself held the page; log: ms after it, with 'pairs' and 'long task'
lengths), tap (late: ms from the touch to the page hearing of it), scroll (first_move_ms; 'none' is the control);
palette (sync_ms: the click itself; blocks: every piece of the work, in ms, with the drawing in it; lists_ms and
all_ms: from the click until the new lists, and everything, are on the page, or worked out when another tab is open).
"""
import argparse, asyncio, functools, http.server, json, os, pathlib, statistics, threading, time
from playwright.async_api import async_playwright
ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('repeats', nargs='?', type=int, default=3); ap.add_argument('rates', nargs='?', default='1,4,6')
ap.add_argument('--page', action='append'); ap.add_argument('--palette', action='store_true'); ap.add_argument('--sum', action='store_true')
ARGS = ap.parse_args(); OUT = ARGS.out; N = ARGS.repeats; RATES = [int(x) for x in ARGS.rates.split(',')]
ROOTS = [pathlib.Path(x).resolve() for x in ARGS.page or [pathlib.Path(__file__).resolve().parent.parent]]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(root):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{srv.server_port}/index.html'
INIT = r"""(() => { const L = window.__log = []; const now = () => performance.now(); window.__open = 0;
  window.__ev = (e, x) => L.push([Math.round(now()), e, x]);
  const R = window.requestIdleCallback;
  window.requestIdleCallback = (f, o) => { window.__open++; __ev('queued'); return R.call(window, d => { const t = now(); f(d); window.__open--; __ev('idle run', Math.round(now() - t)); }, o); };
  // the pairs calculation itself, whoever calls it: until 1.49 one block (study.js, tested) and the two lists (pairList);
  // since 1.50 slices, each the whole of one message (palette.js, nextSlice). Only a call that does the work is logged
  window.__first = true; const began = () => { if (__first) { __first = false; console.log('PAIRS-START'); } }, r1 = x => Math.round(x * 10) / 10;
  addEventListener('DOMContentLoaded', () => { const S = window.VSTUDY, T = S.tested, P = S.pairList; S.tested = function (a, n, c) { if (c && c.trios) return T.apply(this, arguments); const t = now(); began(); const x = T.apply(this, arguments); __ev('pairs', r1(now() - t)); return x; };
    S.pairList = function () { const t = now(), x = P.apply(this, arguments); __ev('one list', r1(now() - t)); return x; }; });
  const D = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage');
  Object.defineProperty(MessagePort.prototype, 'onmessage', { configurable: true, get: D.get, set(f) { D.set.call(this, function (e) { const t = now(); began(); f.call(this, e); __ev('slice', r1(now() - t)); }); } });
  new PerformanceObserver(l => l.getEntries().forEach(e => L.push([Math.round(e.startTime + e.duration), 'long task', Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
  const W = window.Worker; if (W) window.Worker = function (u, o) { __ev('worker start'); const w = new W(u, o); w.addEventListener('message', () => __ev('worker done')); w.addEventListener('error', () => __ev('worker error')); return w; };
  window.__taps = []; ['pointerdown', 'click'].forEach(k => addEventListener(k, e => { if (e.isTrusted) __taps.push([k, Math.round(now() - e.timeStamp)]); }, true));
})()"""
WORK = ('pairs', 'one list', 'slice')
# What goes together itself. In the page: click, then note when the panel changes, until the page is quiet
ACT = """js => { const box = document.querySelector('#pairs'), seen = window.__seen = { lists: null, all: null }; __log.length = 0; if (window.__obs) __obs.disconnect();
  const old = box.querySelector('.pair-lists'), t = performance.now();
  window.__obs = new MutationObserver(() => { const l = box.querySelector('.pair-lists'), at = Math.round(performance.now() - t); if (l && l !== old && seen.lists === null) seen.lists = at; seen.all = at; }); __obs.observe(box, { childList: true, subtree: true });
  if ((0, eval)(js) === false) throw Error('no control'); return [t, Math.round((performance.now() - t) * 10) / 10]; }"""
KEPT = {}   # what the first run of each page left in the browser: the skin checks of the demo's seasons, so that none runs while a time is taken
async def palette(pg, quiet, row, CL):
    if pg.valet_url in KEPT: await pg.add_init_script('if (!localStorage.length) { const s = ' + json.dumps(KEPT[pg.valet_url]) + '; Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }')
    await pg.goto(pg.valet_url); await quiet()
    if pg.valet_url not in KEPT:
        await pg.evaluate(CL('#welcomeDemo')); await quiet()
        for s in ['summer', 'winter']: await pg.evaluate(CL(f'[data-season={s}]')); await quiet()
        KEPT[pg.valet_url] = await pg.evaluate("Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))"); await pg.reload(); await quiet()
    async def act(name, js, drawn=True):
        t0, sync = await pg.evaluate(ACT, js); ok = await quiet(1); log = await pg.evaluate('__log'); seen = await pg.evaluate('__seen'); work = [x for _, e, x in log if e in WORK]
        ends = [a - t0 for a, e, x in log if e in WORK]
        row('palette', name, sync_ms=sync, settled=ok, blocks=work, long=[x for _, e, x in log if e == 'long task'], lists_ms=seen['lists'] if drawn else None, all_ms=seen['all'] if drawn else round(max(ends)) if ends else None)
    for tab, name in [('colour', 'Palette open'), ('you', 'You tab open')]:
        await pg.evaluate(f"() => {{ window.VAPP.showTab('{tab}'); if ('{tab}' === 'colour') window.VAPP.showPalPane('pairs'); }}"); await quiet()
        for s in ['summer', 'winter']: await act(f'{name}: to {s}', CL(f'[data-season={s}]'), tab == 'colour')
        if tab == 'you': await act('the Palette opened after it', CL('.tabs [data-tab=colour]'))
        else:
            for i in [3, 6, 9]: await act('another colour near the face', f"(() => {{ const e = document.querySelectorAll('#pairs .pair-pick button')[{i}]; if (!e) return false; e.click(); return true; }})()")
            await act('a colour put in the study', CL('#pairs .gl-row[data-place=below] .pk-ok'))
            await pg.evaluate(CL('#studyClear')); await quiet()
def summary():
    rows = [json.loads(x) for x in open(OUT)]; rows = [r for r in rows if r['kind'] == 'palette']; pages = list(dict.fromkeys(r['page'] for r in rows))
    span = lambda l: f'{statistics.median(l):.0f} ({min(l):.0f} to {max(l):.0f})' if l else 'none'
    for rate in sorted({r['rate'] for r in rows}):
        print(f"\n{rate}x, load {min(r['load'] for r in rows if r['rate'] == rate)} to {max(r['load'] for r in rows if r['rate'] == rate)}; ms, the middle value (lowest to highest)")
        for n in dict.fromkeys(r['name'] for r in rows):
            print(n)
            for p in pages:
                q = [r for r in rows if r['rate'] == rate and r['name'] == n and r['page'] == p]
                if q: print(f"  {p}: longest block of the work {span([max(r['blocks'] or [0]) for r in q])}; the click {span([r['sync_ms'] for r in q])}; the lists after {span([r['lists_ms'] for r in q if r['lists_ms'] is not None])}, everything after {span([r['all_ms'] for r in q if r['all_ms'] is not None])}" + ('' if all(r['settled'] for r in q) else '; NOT all settled'))
async def main():
    f = open(OUT, 'a'); URLS = [(x.name, serve(x)) for x in ROOTS]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for rate in RATES:
            for r, (page, URL) in [(r, u) for r in range(N) for u in URLS]:
                c = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); await c.add_init_script(INIT)
                pg = await c.new_page(); pg.valet_url = URL; cdp = await c.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
                start = asyncio.Event(); pg.on('console', lambda m: start.set() if m.text == 'PAIRS-START' else None)
                async def quiet(least=3):   # at least 3 s, then nothing queued, no background check, nothing logged for 2.5 s of page time
                    t = time.time()
                    while time.time() - t < 400:
                        await pg.wait_for_timeout(400)
                        if time.time() - t > least and await pg.evaluate("!window.__open && !window.VAPP.skinChecking && (!__log.length || performance.now() - __log[__log.length - 1][0] > 2500)"): return True
                    return False
                def row(kind, name, **k):
                    f.write(json.dumps(dict(page=page, rate=rate, run=r, kind=kind, name=name, load=round(os.getloadavg()[0], 1), **k)) + '\n'); f.flush()
                async def act(name, js):
                    t0, sync = await pg.evaluate("s => { __log.length = 0; const t = performance.now(); const ok = (0, eval)(s); if (ok === false) throw Error('no control'); return [t, Math.round(performance.now() - t)]; }", js)
                    ok = await quiet(); log = await pg.evaluate('__log')
                    row('trigger', name, sync_ms=sync, settled=ok, log=[[a - round(t0), e, x] for a, e, x in log])
                CL = lambda s: f"(() => {{ const e = document.querySelector({s!r}); if (!e) return false; e.click(); return true; }})()"
                if ARGS.palette: await palette(pg, quiet, row, CL); await c.close(); print(page, rate, r, 'done', os.getloadavg()[0], flush=True); continue
                await pg.goto(URL); await quiet(); row('trigger', 'first visit, no profile', sync_ms=None, settled=True, log=await pg.evaluate('__log'))
                await act('the demo loaded (a photo profile)', CL('#welcomeDemo'))
                await pg.reload(); ok = await quiet(); row('trigger', 'reload with a profile', sync_ms=None, settled=ok, log=await pg.evaluate('__log'))
                await pg.evaluate("document.querySelectorAll('.ov').forEach(o => { o.hidden = true; })")
                await act('season, first time (summer)', CL('[data-season=summer]'))
                await act('season, seen before (winter)', CL('[data-season=winter]'))
                await act('hair style', "(() => { const e = [...document.querySelectorAll('[data-hair]')].find(x => x.dataset.hair !== VAPP.state.hairStyle); if (!e) return false; e.click(); return true; })()")
                for k in ['hair', 'eyes', 'skin']:
                    await pg.evaluate(f"document.querySelector('.tabs [data-tab=you]').click(); (() => {{ const s = document.querySelector('.sampler[data-key={k}]'); if (!s.classList.contains('active')) s.querySelector('.s-head').click(); }})()"); await quiet()
                    await act(k + ' picked by name', f"(() => {{ const e = [...document.querySelectorAll('.sampler[data-key={k}] [data-pick]')].filter(x => !/on|sel/.test(x.className))[1]; if (!e) return false; e.click(); return true; }})()")
                await act('redness changed', "(() => { const e = document.querySelector('#redness'); e.value = [...e.options].map(o => o.value).find(v => v !== e.value); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()")
                await pg.evaluate(CL('.tabs [data-tab=outfit]')); await quiet()
                await act('Dresser: occasion', "(() => { const e = [...document.querySelectorAll('[data-occ]')][1]; if (!e) return false; e.click(); return true; })()")
                # a tap, then a scroll, while the page is held
                for kind in ['tap', 'scroll']:
                    for i, se in enumerate(['summer', 'winter'] + (['none'] if kind == 'scroll' else [])):   # 'none': the control, no freeze
                        await pg.evaluate('scrollTo(0, 0)'); await quiet(); start.clear(); await pg.evaluate('__taps.length = 0; __log.length = 0; __first = true')
                        frames = []
                        if kind == 'scroll':
                            async def onframe(e): frames.append((e['metadata'].get('timestamp'), e['metadata'].get('scrollOffsetY'))); await cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})
                            h = lambda e: asyncio.ensure_future(onframe(e)); cdp.on('Page.screencastFrame', h); await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 10, 'maxWidth': 60, 'maxHeight': 130, 'everyNthFrame': 1})
                        t0 = time.time()
                        if se != 'none': await pg.evaluate(CL(f'[data-season={se}]')); await asyncio.wait_for(start.wait(), 60)
                        ts = time.time()
                        if kind == 'tap':
                            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 195, 'y': 12}]}); await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                            await quiet(); log = await pg.evaluate('__log'); row('tap', se, held_ms=[x for _, e, x in log if e in WORK], late=await pg.evaluate('__taps'))
                        else:
                            T = lambda k, y: asyncio.ensure_future(cdp.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [{'x': 195, 'y': y}] if y else []}))
                            q = [T('touchStart', 600)]
                            for y in range(580, 280, -20): await asyncio.sleep(0.016); q.append(T('touchMove', y))
                            q.append(T('touchEnd', None)); sent = time.time(); await asyncio.gather(*q)
                            te = time.time(); await quiet(); await pg.wait_for_timeout(300); await cdp.send('Page.stopScreencast'); cdp.remove_listener('Page.screencastFrame', h); log = await pg.evaluate('__log')
                            mv = [t for t, y in frames if y and y > 2]
                            row('scroll', se, held_ms=[x for _, e, x in log if e in WORK], first_move_ms=round((mv[0] - ts) * 1000) if mv else None, gesture_sent_ms=round((sent - ts) * 1000), gesture_done_ms=round((te - ts) * 1000), end_y=await pg.evaluate('scrollY'), frames=[(round((t - ts) * 1000), round(y)) for t, y in frames][:60])
                await c.close(); print(page, rate, r, 'done', os.getloadavg()[0], flush=True)
        await b.close()
if not ARGS.sum: asyncio.run(main())
if ARGS.sum or ARGS.palette: summary()
