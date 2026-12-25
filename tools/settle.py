# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet: when has the page finished? Shared by the browser tools (flows, smoke, palette, fixes, printcheck).

The page goes on working after a click: a timer fills a line of the Dresser's editor 120 ms later, What goes
together is worked out in idle time, a photo's skin range is judged by a background worker. A tool that reads
after a fixed wait reads too early on a busy machine, so the tools wait for a signal instead:

    await arm(page)                       once, before page.goto
    await settled(page, 'after step 3')   before each read

settled() returns when all of this holds, twice in a row:
  - no timer the page set is still due (except those of 3 s and more: a note that goes away, a button that
    forgets its first click) and no idle work is queued;
  - What goes together is worked out for the profile and season now shown. This asks for the result itself (the
    Palette's cache, js/study.js newCache, holds its list for the current analysis), not for the timer that
    starts the work, so it holds however the work is cut up; and no list of it is still on its way (V.pairsWorking, 1.50);
  - the background skin check is not running;
  - nothing on the open tab still says it is being worked out, no line there is waiting to be filled, and no
    picture is still loading.
If that never comes, it raises NotSettled, which says what was still open. It never lets a tool read anyway.
"""
import asyncio, sys
from playwright.async_api import Error

class NotSettled(Exception):
    """The page never finished. The tools let it end the run (exit code 1)."""

TIMEOUT = 120   # seconds; the longest wait seen is about 3 s on a full machine, and a photo's skin check takes about 20 to 60

ARM = r"""(() => {
  const set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window), LONG = 3000;
  const timers = new Map(), idle = new Set(), S = window.__settle = { sleep: ms => new Promise(r => set(r, ms)), cache: null };
  // a timer counts until its function has returned, so one that sets the next leaves no gap
  window.setTimeout = function (fn, ms, ...args) {
    if (typeof fn !== 'function' || ms >= LONG) return set(fn, ms, ...args);
    const id = set(() => { try { fn(...args); } finally { timers.delete(id); } }, ms);
    timers.set(id, ms || 0); return id;
  };
  window.clearTimeout = function (id) { timers.delete(+id); clear(id); };
  if (window.requestIdleCallback) {
    const ric = window.requestIdleCallback.bind(window), cic = window.cancelIdleCallback.bind(window);
    window.requestIdleCallback = function (fn, o) { const id = ric(d => { try { fn(d); } finally { idle.delete(id); } }, o); idle.add(id); return id; };
    window.cancelIdleCallback = function (id) { idle.delete(id); cic(id); };
  }
  // the Palette's cache: the last one it made (js/ui/palette.js makes a new one for each analysis)
  let study; Object.defineProperty(window, 'VSTUDY', { configurable: true, get: () => study, set: v => {
    const make = v.newCache; v.newCache = function () { return (S.cache = make.apply(this, arguments)); }; study = v; } });
  const shown = e => !!e.offsetParent;
  S.open = function (noSkin) {
    const V = window.VAPP, out = [];
    if (!V || !V.update) return ['the page has not started'];
    if (timers.size) out.push('timers due: ' + [...timers.values()].map(ms => ms + ' ms').join(', '));
    if (idle.size) out.push('idle work queued: ' + idle.size);
    if (V.skinChecking && !noSkin) out.push('the background skin check is running');
    if (V.pairsWorking) out.push('What goes together is being worked out');
    if (V.analysis && !(S.cache && S.cache.key === V.analysis && S.cache.trios)) out.push('What goes together is not worked out for this profile and season');
    const panel = document.querySelector('.tab-panel.active');
    if (panel) {
      if ([...panel.querySelectorAll('p')].some(p => shown(p) && /^Working out/.test(p.textContent))) out.push('the open tab says "Working out"');
      if ([...panel.querySelectorAll('.cust-fit')].some(e => e.parentElement && shown(e.parentElement) && !e.textContent.trim())) out.push('the line under Any colour is blank');
    }
    if ([...document.images].some(i => i.loading !== 'lazy' && !i.complete)) out.push('a picture is still loading');
    return out;
  };
  // null once finished, or what was still open when the time ran out
  S.wait = async function (limit, want, noSkin) {
    const t0 = performance.now(); let quiet = 0, open = [];
    while (quiet < 2) {
      open = S.open(noSkin); if (want && !document.querySelector(want)) open.push('not on the page yet: ' + want);
      quiet = open.length ? 0 : quiet + 1;
      if (quiet < 2) { if (performance.now() - t0 > limit) return open.length ? open : ['it keeps starting new work']; await S.sleep(quiet ? 20 : 40); }
    }
    return null;
  };
  // the same for a script that runs in the page: it stops with an error rather than read anyway
  S.done = async function (what) { const left = await S.wait(120000); if (left) throw new Error('the page did not finish within 120 s (' + what + '): ' + left.join('; ') + '. Nothing was read.'); };
})();"""

WAIT = "([limit, want, noSkin]) => window.__settle ? window.__settle.wait(limit, want, noSkin) : ['settle.arm() was not called before the page opened']"

def serve(root):
    """The folder over http on this machine only, for a page that must run its background skin check (js/skinworker.js):
    a browser does not start a worker for a page opened from a file. Returns the page's address."""
    import functools, http.server, threading
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d/index.html' % srv.server_address[1]

async def arm(page):
    await page.add_init_script(ARM)

async def settled(page, what, want=None, timeout=None, skin=True):
    """Wait until the page has finished. want: a selector that must be there too. skin=False: do not wait for the
    background skin check, for a profile that is replaced before anything is read."""
    t = TIMEOUT if timeout is None else timeout
    left = await page.evaluate(WAIT, [t * 1000, want, not skin])
    if left: raise NotSettled(f'the page did not finish within {t:g} s ({what}): ' + '; '.join(left) + '. Nothing was read.')

def run(tool, main):
    """Run a tool's main() and leave with its exit code; a page that never finished is said plainly, exit code 1."""
    try: sys.exit(asyncio.run(main()))
    except (NotSettled, Error) as e:
        print(f'{tool}: STOPPED, nothing compared or written: {e}'); sys.exit(1)
