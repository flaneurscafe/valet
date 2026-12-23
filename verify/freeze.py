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
Rows: trigger (sync_ms: how long the change itself held the page; log: ms after it, with 'pairs' and 'long task'
lengths), tap (late: ms from the touch to the page hearing of it), scroll (first_move_ms; 'none' is the control).
"""
import asyncio, functools, http.server, json, os, pathlib, sys, threading, time
from playwright.async_api import async_playwright
root = pathlib.Path(__file__).resolve().parent.parent; OUT = sys.argv[1]; N = int(sys.argv[2]); RATES = [int(x) for x in sys.argv[3].split(',')]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
INIT = r"""(() => { const L = window.__log = []; const now = () => performance.now(); window.__open = 0;
  window.__ev = (e, x) => L.push([Math.round(now()), e, x]);
  const R = window.requestIdleCallback;
  window.requestIdleCallback = (f, o) => { window.__open++; __ev('queued'); return R.call(window, d => { const t = now(); f(d); window.__open--; __ev('idle run', Math.round(now() - t)); }, o); };
  // the pairs calculation itself (study.js, tested), whoever calls it; only a call that does the work is logged
  addEventListener('DOMContentLoaded', () => { const S = window.VSTUDY, T = S.tested; S.tested = function (a, n, c) { if (c && c.trios) return T.apply(this, arguments); const t = now(); console.log('PAIRS-START'); const x = T.apply(this, arguments); __ev('pairs', Math.round(now() - t)); return x; }; });
  new PerformanceObserver(l => l.getEntries().forEach(e => L.push([Math.round(e.startTime + e.duration), 'long task', Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
  const W = window.Worker; if (W) window.Worker = function (u, o) { __ev('worker start'); const w = new W(u, o); w.addEventListener('message', () => __ev('worker done')); w.addEventListener('error', () => __ev('worker error')); return w; };
  window.__taps = []; ['pointerdown', 'click'].forEach(k => addEventListener(k, e => { if (e.isTrusted) __taps.push([k, Math.round(now() - e.timeStamp)]); }, true));
})()"""
async def main():
    f = open(OUT, 'a')
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for rate in RATES:
            for r in range(N):
                c = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); await c.add_init_script(INIT)
                pg = await c.new_page(); cdp = await c.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
                start = asyncio.Event(); pg.on('console', lambda m: start.set() if m.text == 'PAIRS-START' else None)
                async def quiet(least=3):   # at least 3 s, then nothing queued, no background check, nothing logged for 2.5 s of page time
                    t = time.time()
                    while time.time() - t < 400:
                        await pg.wait_for_timeout(400)
                        if time.time() - t > least and await pg.evaluate("!window.__open && !window.VAPP.skinChecking && (!__log.length || performance.now() - __log[__log.length - 1][0] > 2500)"): return True
                    return False
                def row(kind, name, **k):
                    f.write(json.dumps(dict(rate=rate, run=r, kind=kind, name=name, load=round(os.getloadavg()[0], 1), **k)) + '\n'); f.flush()
                async def act(name, js):
                    t0, sync = await pg.evaluate("s => { __log.length = 0; const t = performance.now(); const ok = (0, eval)(s); if (ok === false) throw Error('no control'); return [t, Math.round(performance.now() - t)]; }", js)
                    ok = await quiet(); log = await pg.evaluate('__log')
                    row('trigger', name, sync_ms=sync, settled=ok, log=[[a - round(t0), e, x] for a, e, x in log])
                CL = lambda s: f"(() => {{ const e = document.querySelector({s!r}); if (!e) return false; e.click(); return true; }})()"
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
                        await pg.evaluate('scrollTo(0, 0)'); await quiet(); start.clear(); await pg.evaluate('__taps.length = 0; __log.length = 0')
                        frames = []
                        if kind == 'scroll':
                            async def onframe(e): frames.append((e['metadata'].get('timestamp'), e['metadata'].get('scrollOffsetY'))); await cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})
                            h = lambda e: asyncio.ensure_future(onframe(e)); cdp.on('Page.screencastFrame', h); await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 10, 'maxWidth': 60, 'maxHeight': 130, 'everyNthFrame': 1})
                        t0 = time.time()
                        if se != 'none': await pg.evaluate(CL(f'[data-season={se}]')); await asyncio.wait_for(start.wait(), 60)
                        ts = time.time()
                        if kind == 'tap':
                            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 195, 'y': 12}]}); await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                            await quiet(); log = await pg.evaluate('__log'); row('tap', se, held_ms=[x for _, e, x in log if e == 'pairs'], late=await pg.evaluate('__taps'))
                        else:
                            T = lambda k, y: asyncio.ensure_future(cdp.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [{'x': 195, 'y': y}] if y else []}))
                            q = [T('touchStart', 600)]
                            for y in range(580, 280, -20): await asyncio.sleep(0.016); q.append(T('touchMove', y))
                            q.append(T('touchEnd', None)); sent = time.time(); await asyncio.gather(*q)
                            te = time.time(); await quiet(); await pg.wait_for_timeout(300); await cdp.send('Page.stopScreencast'); cdp.remove_listener('Page.screencastFrame', h); log = await pg.evaluate('__log')
                            mv = [t for t, y in frames if y and y > 2]
                            row('scroll', se, held_ms=[x for _, e, x in log if e == 'pairs'], first_move_ms=round((mv[0] - ts) * 1000) if mv else None, gesture_sent_ms=round((sent - ts) * 1000), gesture_done_ms=round((te - ts) * 1000), end_y=await pg.evaluate('scrollY'), frames=[(round((t - ts) * 1000), round(y)) for t, y in frames][:60])
                await c.close(); print(rate, r, 'done', os.getloadavg()[0], flush=True)
        await b.close()
asyncio.run(main())
