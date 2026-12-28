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

How long it waits: TIMEOUT seconds, counted again from every step forward of the background skin check. That check can
take minutes on a full machine, and the page hears nothing from it until it is done, so serve() adds a counter to the
worker it sends out (COUNT, below; the project's file stays as it is), and arm() listens to it. A check that is slow is
waited for. One that never begins, stops half way or goes on without an end (WORK) is stuck, and the message says so.
"""
import asyncio, pathlib, sys
from playwright.async_api import Error

class NotSettled(Exception):
    """The page never finished. The tools let it end the run (exit code 1)."""

TIMEOUT = 120   # seconds without any progress; apart from the skin check, the longest wait seen is about 3 s on a full machine
WORK = 200_000_000   # colours read by one skin check: a photo's needs 7 to 24 million, so one that reads this many has no end

# Added to js/skinworker.js as serve() sends it. The check reads colours with VC.hexToLab all the way through, so how many
# it has read is how far it is. Told at most five times a second, on a channel of this worker's own (its name comes
# with the address, from ARM), so nothing reaches the page's own listener.
COUNT = r"""
;(() => { const id = self.location.hash.slice(1); if (!id) return;
  const ch = new BroadcastChannel('settle ' + id), VC = self.VC, read = VC.hexToLab, run = self.onmessage; let n = 0, last = 0;
  const tell = () => { ch.postMessage(n); last = Date.now(); };
  VC.hexToLab = function (h) { if (!(++n % 512) && Date.now() - last > 200) tell(); return read(h); };
  self.onmessage = e => { n = 0; tell(); run(e); };
})();
"""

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
  // how far the newest background skin check is: COUNT, in the worker, tells it
  S.check = null; S.work = WORK;
  if (window.Worker) window.Worker = new Proxy(window.Worker, { construct: (W, [url, o]) => {
    const id = Math.random().toString(36).slice(2), c = S.check = { read: -1, at: performance.now() }, ch = new BroadcastChannel('settle ' + id);
    ch.onmessage = ev => { if (ev.data > c.read) { c.read = ev.data; c.at = performance.now(); } };
    return new W(url + '#' + id, o);
  } });
  const many = n => n.toLocaleString('en-GB'), endless = () => !!S.check && S.check.read > S.work;
  const checking = () => { const c = S.check; return 'the background skin check is ' + (!c ? 'running' : c.read < 0 ? 'stuck: it has not begun' : endless() ? 'stuck: it goes on without an end, ' + many(c.read) + ' colours read' : 'stuck after ' + many(c.read) + ' colours read'); };
  const shown = e => !!e.offsetParent;
  S.open = function (noSkin) {
    const V = window.VAPP, out = [];
    if (!V || !V.update) return ['the page has not started'];
    if (timers.size) out.push('timers due: ' + [...timers.values()].map(ms => ms + ' ms').join(', '));
    if (idle.size) out.push('idle work queued: ' + idle.size);
    if (V.skinChecking && !noSkin) out.push(checking());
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
  // the time without progress is up: since t0, or since the skin check last moved on, if it is waited for
  const over = (t0, limit, noSkin) => !noSkin && endless() || performance.now() - Math.max(t0, !noSkin && S.check ? S.check.at : 0) > limit;
  // null once finished, or what was still open when the time ran out
  S.wait = async function (limit, want, noSkin) {
    const t0 = performance.now(); let quiet = 0, open = [];
    while (quiet < 2) {
      open = S.open(noSkin); if (want && !document.querySelector(want)) open.push('not on the page yet: ' + want);
      quiet = open.length ? 0 : quiet + 1;
      if (quiet < 2) { if (over(t0, limit, noSkin)) return open.length ? open : ['it keeps starting new work']; await S.sleep(quiet ? 20 : 40); }
    }
    return null;
  };
  // the same for one thing that comes when the skin check ends, whatever else is still open
  S.until = async function (limit, there) {
    const t0 = performance.now();
    while (!there()) { if (over(t0, limit)) return [checking()]; await S.sleep(40); }
    return null;
  };
  // the same for a script that runs in the page: it stops with an error rather than read anyway
  S.done = async function (what) { const left = await S.wait(LIMIT); if (left) throw new Error('the page did not finish, ' + LIMIT / 1000 + ' s without progress (' + what + '): ' + left.join('; ') + '. Nothing was read.'); };
})();""".replace('LIMIT', str(TIMEOUT * 1000)).replace('WORK', str(WORK))

WAIT = "([limit, want, noSkin]) => window.__settle ? window.__settle.wait(limit, want, noSkin) : ['settle.arm() was not called before the page opened']"

def serve(root, after=''):
    """The folder over http on this machine only, for a page that must run its background skin check (js/skinworker.js):
    a browser does not start a worker for a page opened from a file. The worker counts how far it is (COUNT); after is
    code to add behind that, for a fault. Returns the page's address."""
    import functools, http.server, threading
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self):
            if self.path.split('?')[0] != '/js/skinworker.js': return super().do_GET()
            body = ((pathlib.Path(root) / 'js/skinworker.js').read_text(encoding='utf8') + COUNT + after).encode()
            self.send_response(200); self.send_header('Content-Type', 'text/javascript'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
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
    if left: raise NotSettled(f'the page did not finish, {t:g} s without progress ({what}): ' + '; '.join(left) + '. Nothing was read.')

async def skin_over(page, what, until='() => !window.VAPP.skinChecking', timeout=None):
    """Wait for the background skin check alone, or for what its end brings, as long as the check moves on."""
    t = TIMEOUT if timeout is None else timeout
    left = await page.evaluate('([limit]) => window.__settle.until(limit, ' + until + ')', [t * 1000])
    if left: raise NotSettled(f'the skin check did not end, {t:g} s without progress ({what}): ' + '; '.join(left) + '. Nothing was read.')

def run(tool, main):
    """Run a tool's main() and leave with its exit code; a page that never finished is said plainly, exit code 1."""
    try: sys.exit(asyncio.run(main()))
    except (NotSettled, Error) as e:
        print(f'{tool}: STOPPED, nothing compared or written: {e}'); sys.exit(1)
