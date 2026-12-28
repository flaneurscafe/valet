# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet: a quick browser check. Optional; the Node tests do not need it.

Opens index.html in a headless Chrome, on a wide window and on a phone-sized one, loads the demo
profile, switches through the four seasons (the skin, the profile card and a season note and its
fix on the Dresser, and the Summer skin control: its four choices, none disabled, each setting what it says,
and the depth it names), opens every tab and presses every visible button in it (except ones that delete, reset,
import, export, print or save), opens and closes the Colours from photos window, then opens Fit
and presses each garment. Uploads a generated summer photo, with and without its own white paper, and checks that
the skin shown is the skin the background check judges. Checks the colour What goes together opens on, on the wide
window, against a fresh load: after edits, seasons, replaced profiles and the end of the skin check. Checks there too
what erasing the profile, replacing it and Erase everything leave in the browser. Reports any error the page writes to the console. Nothing is saved; it uses a fresh browser each time.

Needs Python 3 and Playwright, once:  pip install playwright && python -m playwright install chromium
Run from the project folder:          python tools/smoke.py
                                      python tools/smoke.py --summer   (only the Summer skin control and the summer photo)
                                      python tools/smoke.py --summer --page <dir>/index.html   (another tree's page)
                                      python tools/smoke.py --pairs    (only What goes together's opening colour; --page too)
                                      python tools/smoke.py --erase    (only what erasing leaves; --page too)
                                      python tools/smoke.py --slices   (only What goes together worked out in slices; --page too)
                                      python tools/smoke.py --card     (only the profile card; --page too)
                                      python tools/smoke.py --boxes    (only the colouring boxes; --page too)
                                      python tools/smoke.py --words    (only the words beside a colour and the reasons they open; --page too)
                                      python tools/smoke.py --offers   (only the colours the Dresser offers; --page too)
                                      python tools/smoke.py --sorted   (only the colour list by reason; --page too)
                                      python tools/smoke.py --marks    (only the pieces' marks after a daylight test; --page too)
                                      python tools/smoke.py --how      (only the links to the sections of How it works; --page too)
                                      python tools/smoke.py --settle   (only the wait for the background skin check; --page too)
                                      python tools/smoke.py --erase --firefox   (the same in Firefox; python -m playwright install firefox)
Exit code 1 if there was an error, or the page never finished (tools/settle.py).
The mutation check of the Summer skin control (1.47): on 1.46's page it must fail, for its disabled "My own"
and missing choices:  git archive v1.46 | tar -x -C <dir>, then the last command above.
The mutation check of the summer photo: take 1.44's fix (skinWhite, in skinKey) out of a copy's js/engine.js; only
the photo without paper must fail.
The mutation check of the opening colour (1.48): --pairs on 1.47's page must fail.
The mutation checks of the slices (1.50): --slices on 1.49's page must fail; the others are in verify/README.md.
The mutation checks of 1.52: --boxes, --erase and --how on 1.51's page must fail; --boxes also puts seven faults back itself.
The mutation checks of 1.53: --words puts thirteen faults back itself.
"""
import asyncio, json, pathlib, struct, sys, time, zlib
from playwright.async_api import async_playwright

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from settle import arm, settled, skin_over, serve, NotSettled, run as run_tool

INDEX = pathlib.Path(sys.argv[sys.argv.index('--page') + 1]).resolve() if '--page' in sys.argv else pathlib.Path(__file__).resolve().parent.parent / 'index.html'
PAGE = INDEX.as_uri()
SETTLE_ONLY = '--settle' in sys.argv
SUMMER_ONLY = '--summer' in sys.argv
PAIRS_ONLY = '--pairs' in sys.argv
ERASE_ONLY = '--erase' in sys.argv
SLICES_ONLY = '--slices' in sys.argv
CARD_ONLY = '--card' in sys.argv
BOXES_ONLY = '--boxes' in sys.argv
HOW_ONLY = '--how' in sys.argv
WORDS_ONLY = '--words' in sys.argv
OFFERS_ONLY = '--offers' in sys.argv
SORTED_ONLY = '--sorted' in sys.argv
MARKS_ONLY = '--marks' in sys.argv
FIREFOX = '--firefox' in sys.argv
SKIP = r'/delete|remove|clear|reset|import|export|print|save|photo|undo|start over/i'

# The Summer skin control (1.47): four choices, every one a button that does something (until 1.47 "My own" was
# disabled, a status light set from elsewhere on the tab); "Deeper tan" holds the depth chips; the depth in "What this
# sets" is said with the chips' names and whose skin it is; the summer paper is "not needed" with an estimate.
SUMMER = r"""async () => {
  const W = () => window.__settle.done('the Summer skin control'), out = [], st = () => window.VAPP.state.summer;
  document.querySelector('#season button[data-season=summer]').click(); await W();
  document.querySelector('.tabs [data-tab=you]').click(); await W();
  const box = () => document.querySelector('.sampler[data-key=skin]');
  if (!box().classList.contains('active')) box().querySelector('.s-head').click(); await W();
  const seg = () => box().querySelector('[role=radiogroup][aria-label="Summer skin"]');
  if (!seg()) return ['summer control: not found'];
  const bs = [...seg().querySelectorAll('button')], names = bs.map(b => b.textContent.trim());
  if (names.join('|') !== 'Hardly tan|Light tan|Deeper tan|From a summer photo') out.push('summer control: the choices are ' + names.join(', '));
  if (bs.some(b => b.disabled)) out.push('summer control: a disabled choice (' + bs.filter(b => b.disabled).map(b => b.textContent.trim()).join(', ') + ')');
  const pick = k => { const b = seg().querySelector('[data-summer=' + k + ']'); if (!b) { out.push('summer control: no ' + k + ' choice'); return false; } b.click(); return true; };
  const fx = () => (box().querySelector('[data-fx] .s-effect') || {}).textContent || '';
  if (pick('same')) { await W(); if (st().mode !== 'same') out.push('Hardly tan: mode ' + st().mode); }
  if (pick('light')) { await W(); if (st().mode !== 'estimate') out.push('Light tan: mode ' + st().mode);
    const wsrc = document.querySelector('.sampler[data-key=white] .s-src'); if (!wsrc || wsrc.textContent !== 'not needed') out.push('Light tan: the summer paper says ' + (wsrc && wsrc.textContent));
    if (!/^What this sets\. The depth of your summer skin: (Very fair|Fair|Light|Light medium|Medium|Tan|Brown|Deep brown|Deep|Very deep),/.test(fx())) out.push('Light tan: What this sets says ' + fx().slice(0, 80));
    if (!/Estimated, not measured/.test(box().textContent)) out.push('Light tan: no "Estimated, not measured"'); }
  if (pick('deeper')) { await W();
    const tan = box().querySelector('[data-pick=tan]'); if (!tan) out.push('Deeper tan: no depth chips'); else { tan.click(); await W();
      if (st().mode !== 'own' || !st().named.skin || st().named.skin.id !== 'tan') out.push('Deeper tan, Tan: summer ' + JSON.stringify({ mode: st().mode, named: st().named }));
      if (!/The depth of your summer skin: Tan,/.test(fx())) out.push('Deeper tan, Tan: What this sets says ' + fx().slice(0, 80)); } }
  if (pick('photo')) { await W(); if (!box().querySelector('[data-summer-photo]')) out.push('From a summer photo: no button to choose one'); }
  pick('light'); await W();
  document.querySelector('#season button[data-season=winter]').click(); await W();
  if (!/^What this sets\. The depth of your winter skin: /.test(fx())) out.push('winter: What this sets says ' + fx().slice(0, 80));
  return out;
}"""

# A summer photo (23 December 2026), once with its own white paper and once without: the skin the page shows must be
# the skin its background check judges (js/skinworker.js). Until 1.44 they differed without paper: the check took the
# winter photo's paper. The photo is generated, never a person's: flat patches of known colours, taken in 0.6 of
# full light, so with the paper the skin must come out as SKIN_TRUE and without it as it lies in the file.
SKIN_TRUE, LIGHT = (192, 142, 112), 0.6
def in_light(rgb, f):
    """A colour as photographed in f of the light: scaled in linear light (IEC 61966-2-1)."""
    lin = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    enc = lambda v: v * 12.92 if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055
    return tuple(round(255 * enc(lin(c / 255) * f)) for c in rgb)
SKIN_SEEN = in_light(SKIN_TRUE, LIGHT)
PAPER_SEEN = in_light((255, 255, 255), 0.88 * LIGHT)   # white paper reflects 0.88 (js/colour.js, whiteBalance)
def png(patches, w=600, h=400, ground=(96, 104, 98)):
    """A PNG of flat patches: [(x0, y0, x1, y1, rgb)]."""
    rows = bytearray()
    for y in range(h):
        rows.append(0)
        for x in range(w): rows += bytes(next((c for x0, y0, x1, y1, c in patches if x0 <= x < x1 and y0 <= y < y1), ground))
    part = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
    return b'\x89PNG\r\n\x1a\n' + part(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + part(b'IDAT', zlib.compress(bytes(rows))) + part(b'IEND', b'')
SKIN_AT, PAPER_AT = (0.3, 0.5), (0.75, 0.5)   # the middle of each patch, as parts of the picture
hexed = lambda c: '#%02x%02x%02x' % tuple(c)
# what the background is given to judge: every message to the worker is kept
KEEP = "(() => { const send = Worker.prototype.postMessage; window.__judged = []; Worker.prototype.postMessage = function (m) { window.__judged.push(m); return send.apply(this, arguments); }; })()"
READ_PHOTO = r"""whole => {
  const V = window.VAPP, E = window.VENGINE, m = window.__judged[window.__judged.length - 1], hex = c => '#' + c.match(/\d+/g).slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('');
  const sw = document.querySelectorAll('.su-change .su-sw i')[1], key = V.analysis.skinKey, got = E.exactSkin.get(key), p = E.seasonProfile(V.state);
  return { shown: sw ? hex(getComputedStyle(sw).backgroundColor) : null, scored: V.analysis.hex.skin, from: V.analysis.skinFrom, own: V.state.summer.samples.white, winterPaper: V.state.samples.white,
    judged: m && m.key === key ? E.corrected(m.profile, 'skin') : null, result: JSON.stringify(got), again: whole ? JSON.stringify(E.exactSkin.tiers(p)) : null };
}"""

PARTS = [0]   # how many parts have been checked, for the last line (tests/run.js --release reads it)
def part(line): PARTS[0] += 1; print(line)

async def summer_photo(browser, name, ctx):
    """Upload the photo as a person does (choose the file, click the paper, click the cheek) and compare the skins."""
    errs = []
    page = serve(INDEX.parent)   # over http: from a file the background check never runs
    for paper in [True, False]:
        what = f'{name}: a summer photo ' + ('with its own paper' if paper else 'without paper')
        c = await browser.new_context(**ctx); pg = await c.new_page(); bad = []
        pg.on('pageerror', lambda e: bad.append('error: ' + str(e)))
        pg.on('console', lambda m: bad.append('console: ' + m.text) if m.type == 'error' else None)
        await pg.add_init_script(KEEP); await arm(pg); await pg.goto(page + '#you'); await settled(pg, what)
        await pg.evaluate("document.querySelector('#welcomeDemo').click()")
        await pg.evaluate("document.querySelector('#season button[data-season=summer]').click()")
        await pg.evaluate("document.querySelector('.tabs [data-tab=you]').click()"); await settled(pg, what, skin=False)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o => { o.hidden = true; }); document.body.classList.remove('ov-open')")
        patches = [(60, 40, 300, 360, SKIN_SEEN)] + ([(360, 40, 540, 360, PAPER_SEEN)] if paper else [])
        await pg.locator('#photoInput').set_input_files({'name': 'summer.png', 'mimeType': 'image/png', 'buffer': png(patches)})
        await settled(pg, what, '#canvasWrap:not([hidden])', skin=False)
        async def click(key, at):
            await pg.evaluate("k => { const s = document.querySelector('.sampler[data-key=' + k + ']'); if (!s.classList.contains('active')) s.querySelector('.s-head').click(); }", key)
            await settled(pg, what, f'.sampler[data-key={key}].active', skin=False)
            box = await pg.locator('#photoCanvas').bounding_box()
            await pg.locator('#photoCanvas').click(position={'x': box['width'] * at[0], 'y': box['height'] * at[1]})
        if paper: await click('white', PAPER_AT)
        await click('skin', SKIN_AT); await settled(pg, what)
        await pg.evaluate("document.querySelector('.sampler[data-key=skin]:not(.active) .s-head')?.click()"); await settled(pg, what, '.su-change .su-sw i')
        # on the wide window the whole result is worked out again from the profile shown (20 to 30 s); the phone runs the same code
        r = await pg.evaluate(READ_PHOTO, name == 'wide'); want = SKIN_TRUE if paper else SKIN_SEEN; got = r['shown'] or '#000000'
        if (r['own'] is not None) != paper: bad.append(f"the summer paper is {r['own']}")
        if not r['winterPaper']: bad.append('the demo has no winter paper, so this proves nothing')
        if r['from'] != 'photo': bad.append(f"the skin counts as {r['from']}, not a photo")
        # two steps of 255 for rounding in the file and back; without paper nothing is worked out, so it must be exact
        if max(abs(int(got[i:i + 2], 16) - w) for i, w in zip((1, 3, 5), want)) > (2 if paper else 0): bad.append(f"the skin shown is {r['shown']}, the photo's is {hexed(want)}")
        if r['scored'] != r['shown']: bad.append(f"the skin shown is {r['shown']}, the skin scored is {r['scored']}")
        if r['judged'] != r['shown']: bad.append(f"the skin shown is {r['shown']}, the skin the background check judges is {r['judged']}")
        if not r['result'] or r['again'] not in (None, r['result']): bad.append('the background check returned other tiers than the skin shown gives')
        part(f"{what}: " + (f'{len(bad)} problems' if bad else f"skin {r['shown']}, shown, scored and judged the same"))
        errs += [f'{what}, {b}' for b in bad]
        await c.close()
    return errs

# What goes together, the colour near the face it opens on (1.48; the rule is js/study.js, newPick, keepPick and faceFor,
# and tests/pairface.js checks it without a page). Here: that the page applies it when the profile is edited, replaced
# (the demo's button, a file, erasing), when the season changes on another tab, and when the background skin check ends.
# Over http, so that check runs. Every expected colour is a fresh load's: a new window given the same stored profile.
PHOTO = {'samples': {'white': None, 'skin': '#eebba5', 'hair': '#7b5c48', 'eyes': '#6f8290'}, 'manual': {}, 'named': {}, 'useWhite': False, 'hairStyle': 'short', 'season': 'winter'}
# The end of the check, twice. A real one: this photo's palette has Mint until its whole skin range is judged, and
# then no longer. It never moves the colour a palette opens on, on any of the grid's 228 photos and the demo in winter
# (js/study.js rule 1 must hold all the same), so the second is made to: the demo's real answer, with Mid grey said to be
# safe. Then the palette opens on Mid grey and still has Charcoal, the first colour before: 1.47 stayed on that.
CHECKED = {'samples': {'white': None, 'skin': '#ffe2d4', 'hair': '#7b5c48', 'eyes': '#6f8290'}, 'manual': {}, 'named': {}, 'useWhite': False, 'hairStyle': 'short', 'season': 'winter'}
TAKEN, GREY = '#bfe3cf', '#8e9196'
ANSWER = "(() => { const W = window.Worker; window.Worker = function (u, o) { const w = new W(u, o); Object.defineProperty(w, 'onmessage', { set: f => w.addEventListener('message', ev => { ev.data.tiers['" + GREY + "'] = [1, 1, 1, 7]; f({ data: ev.data }); }) }); return w; }; })()"
ON = "() => (document.querySelector('#pairs .pair-pick .on') || { dataset: {} }).dataset.hex || null"
FACES = "() => [...document.querySelectorAll('#pairs .pair-pick .gl-c')].map(b => b.dataset.hex)"
NO_WINDOWS = "document.querySelectorAll('.ov').forEach(o => { o.hidden = true; }); document.body.classList.remove('ov-open')"

async def pair_face(browser, ctx):
    errs = []; page = serve(INDEX.parent); contexts = []
    async def window(stored=None, first=None):
        c = await browser.new_context(**ctx); contexts.append(c); pg = await c.new_page()
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        if stored: await pg.add_init_script('if (!localStorage.length) { const s = ' + json.dumps(stored) + '; Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }')
        if first: await pg.add_init_script(first)
        await arm(pg); await pg.goto(page); await settled(pg, 'opening the page', skin=False); await pg.evaluate(NO_WINDOWS); return pg
    async def tab(pg, t): await pg.evaluate("t => document.querySelector('.tabs [data-tab=' + t + ']').click()", t)
    async def on(pg, what, skin=True): await tab(pg, 'colour'); await settled(pg, what, '#pairs .pair-pick .on', skin=skin); return await pg.evaluate(ON)
    async def fresh(pg, what):
        """What a new window with this profile stored opens on, its skin check finished."""
        q = await window(await pg.evaluate("() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))"))
        hex = await on(q, 'a fresh load, ' + what); contexts.remove(q.context); await q.context.close(); return hex
    async def pick(pg, hex, skin=True): await pg.evaluate("h => document.querySelector('#pairs .pair-pick .gl-c[data-hex=\"' + h + '\"]').click()", hex); await settled(pg, 'a colour picked', skin=skin)
    async def season(pg, s): await pg.evaluate("s => document.querySelector('#season button[data-season=' + s + ']').click()", s); await settled(pg, s)
    async def twice(pg, sel):   # the buttons that replace the profile ask for a second click
        await tab(pg, 'you'); await pg.evaluate("s => { const b = document.querySelector(s); b.click(); if (b.dataset.armed) b.click(); }", sel); await settled(pg, sel, skin=False)
    async def file(pg, profile): await pg.locator('#importInput').set_input_files({'name': 'profile.json', 'mimeType': 'application/json', 'buffer': json.dumps(profile).encode()}); await pg.wait_for_function("h => window.VAPP.state.samples.skin === h", arg=profile['samples']['skin']); await settled(pg, 'the file', skin=False)
    def case(what, pairs):
        bad = [f'{w}: opens on {got}, not {want}' for w, got, want in pairs if got != want or not got]
        part(f'What goes together: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'What goes together, {what}, {b}' for b in bad)

    pg = await window(); await twice(pg, '#loadDemo'); first = await on(pg, 'the demo'); faces = await pg.evaluate(FACES)
    await season(pg, 'summer'); summer = await pg.evaluate(FACES); auto = await pg.evaluate(ON); await season(pg, 'winter')
    kept, lost = next(h for h in faces[1:] if h in summer), next(h for h in faces if h not in summer)
    # nothing picked: the demo, a file over it, a season switch, and the demo again
    await file(pg, PHOTO); a = await on(pg, 'a file over the demo'); fa = await fresh(pg, 'the file')
    await season(pg, 'summer'); b = await pg.evaluate(ON); fb = await fresh(pg, 'the file in summer')
    await season(pg, 'winter'); await twice(pg, '#loadDemo'); d = await on(pg, 'the demo again')
    if fa == first or fa == fb: errs.append('What goes together: the profiles open on the same colour, so this proves nothing')
    case('nothing picked', [('the demo', first, await fresh(pg, 'the demo')), ('a file over the demo', a, fa), ('its summer', b, fb), ('the demo again', d, first)])
    # picked by hand: kept through an edit and a season switch
    await pick(pg, kept); await pg.evaluate("() => { const r = document.querySelector('#redness'); r.value = 'some'; r.dispatchEvent(new Event('change', { bubbles: true })); }")
    await settled(pg, 'redness'); edited = await pg.evaluate("() => window.VAPP.analysis && window.VAPP.state.redness"); a = await pg.evaluate(ON); await season(pg, 'summer'); b = await pg.evaluate(ON); await season(pg, 'winter')
    if edited != 'some': errs.append('What goes together: the edit did not reach the profile')
    case('picked by hand, kept', [('an edit', a, kept), ('summer', b, kept), ('winter again', await pg.evaluate(ON), kept)])
    # replaced with one picked: the demo's button, a file, erasing and then a file
    await twice(pg, '#loadDemo'); a = await on(pg, 'the demo over a pick'); await pick(pg, faces[2]); await file(pg, PHOTO); b = await on(pg, 'a file over a pick')
    await pick(pg, next(h for h in await pg.evaluate(FACES) if h != fa and h in faces and h != first)); await twice(pg, '#clearBtn'); none = await pg.evaluate("() => window.VAPP.analysis === null"); await file(pg, dict(PHOTO)); c = await on(pg, 'a file after erasing')
    if not none: errs.append('What goes together: erasing left a profile')
    case('picked by hand, then the profile replaced', [('the demo', a, first), ('a file', b, fa), ('erased, then a file', c, fa)])
    # picked, then lost by the palette: with the Palette open, and with another tab open
    await twice(pg, '#loadDemo'); await on(pg, 'the demo'); await pick(pg, lost); a = await pg.evaluate(ON); await season(pg, 'summer'); b = await pg.evaluate(ON); await season(pg, 'winter'); c = await pg.evaluate(ON)
    await pick(pg, lost); await tab(pg, 'you'); await season(pg, 'summer'); await season(pg, 'winter')
    case('picked by hand, lost by the palette', [('picked', a, lost), ('summer', b, auto), ('winter again', c, first), ('lost while another tab was open', await on(pg, 'back on the Palette'), first)])
    # the study: a colour put near the face there is followed
    got = []
    for h in [kept, faces[3]]:
        await pick(pg, h); await pg.evaluate("document.querySelector('#pairToStudy').click()"); await settled(pg, 'the study')
        await pick(pg, first); await pg.evaluate("h => { document.querySelector('#study .place[data-p=face] .g-pick').click(); document.querySelector('#corePal button.gl-c[data-hex=\"' + h + '\"]').click(); }", faces[4] if h == kept else kept); await settled(pg, 'the study')
        got.append((f'{h} in the study, then another', await pg.evaluate(ON), faces[4] if h == kept else kept))
    case('put in the study', got)
    # the background skin check ends
    RUNNING = "() => !!window.VAPP.skinChecking"
    pg = await window(); await file(pg, CHECKED); await on(pg, 'before the check ends', skin=False); await pick(pg, TAKEN, skin=False); a, going = await pg.evaluate(ON), await pg.evaluate(RUNNING)
    b = await on(pg, 'after the check'); had = TAKEN in await pg.evaluate(FACES)
    pg2 = await window(first=ANSWER); await twice(pg2, '#loadDemo'); c = await on(pg2, 'before the check ends', skin=False); going2 = await pg2.evaluate(RUNNING); d = await on(pg2, 'after the check')
    if not (going and going2) or had or first not in await pg2.evaluate(FACES): errs.append(f'What goes together: the skin check did not do what this needs (running {going}, {going2}; the picked colour still there {had})')
    case('the skin check ends', [('a colour picked before it', a, TAKEN), ('and taken by it', b, await fresh(pg, 'the photo')), ('nothing picked, before it', c, first), ('nothing picked, after it', d, GREY), ('a fresh load after it', await fresh(pg2, 'the demo'), GREY)])
    for c in contexts: await c.close()
    return errs

# What erasing leaves in the browser (1.49). An invented profile whose colours are nowhere else in Valet, stored with
# everything else Valet keeps and one entry that is not Valet's; its skin is checked in the background once, in winter
# and summer, and every case starts from that. "Left" is any of its colours in any stored value.
MINE = {'white': '#ebe3d9', 'skin': '#e2b397', 'hair': '#6a4c39', 'eyes': '#6e818d'}
OWN = {'name': 'Invented', 'samples': MINE, 'manual': {}, 'named': {}, 'useWhite': True, 'hairStyle': 'short', 'season': 'winter', 'measurements': {'height': 181, 'chest': 101}, 'shape': {'shoulders': 'square'},
  'study': {'face': '#1d2a44', 'accent': None, 'below': None, 'active': 'face'}, 'combos': [{'name': 'one', 'face': '#1d2a44', 'accent': None, 'below': '#ece4d2'}], 'theme': '#1d2a44', 'period': 'classic',
  'fitCheck': {'kind': 'jacket', 'want': 'modern', 'mode': 'measure', 'ref': {'jacket': {'chest': '112'}}, 'sizes': {'jacket': [{'n': '50', 'v': {'chest': '114'}}]}},
  'myColours': [{'id': 'c1', 'name': 'My blue', 'hex': '#334a6b', 'paper': True, 'photo': 'p1', 'added': '2026-12-01'}],
  'garments': [{'id': 'g1', 'name': 'A shirt', 'slot': 'shirt', 'own': True, 'added': '2026-12-01', 'piece': {'hex': '#ffffff'}}]}
STAYS = ['outfit', 'wardrobe', 'garments', 'myColours', 'combos', 'theme', 'fitCheck', 'season', 'period']   # what the line under the buttons says stays
CROPS = json.dumps([{'id': 'p1', 'added': '2026-12-01', 'crop': 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', 'white': None, 'points': [{'c': 'c1', 'x': 1, 'y': 1}]}])
OTHER = {'blog.theme': 'dark', 'valetparking': 'not Valet\'s'}
STORE_NOW = "() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))"
# a check that cannot be stopped, so its answer always comes too late; what was asked of it is kept
LATE = "(() => { window.__late = { stopped: 0, answers: 0 }; const W = window.Worker; window.Worker = function (u, o) { const w = new W(u, o); w.terminate = () => { window.__late.stopped++; }; w.addEventListener('message', () => setTimeout(() => { window.__late.answers++; }, 50)); return w; }; })()"

# the line under the buttons, and what the Privacy section it links to must name, each thing Valet keeps
ERASE_LINE = ('Erase my profile erases your colouring, measurements and body shape, and empties the study. Everything else stays, such as your outfits, garments, colours, saved combinations and Fit entries. '
              'Erase everything removes all that Valet keeps in this browser.')
KEPT = ['colouring', 'measurements', 'body shape', 'the outfit', 'saved outfits', 'My garments', 'My colours', 'small crop', 'the study', 'saved combinations', 'theme colour',
        'Fit tab', 'the season', 'the period', 'skin check', 'the welcome']
async def erasing(browser, ctx):
    errs = []; page = serve(INDEX.parent); contexts = []
    async def window(stored=None, first=None):
        c = await browser.new_context(accept_downloads=True, **ctx); contexts.append(c)
        if stored: await c.add_init_script('if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); const s = ' + json.dumps(stored) + '; Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }')
        if first: await c.add_init_script(first)
        return await tab(c)
    async def tab(c):
        pg = await c.new_page()
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        await arm(pg); await pg.goto(page + '#you'); await settled(pg, 'opening the page', skin=False); return pg
    store = lambda pg: pg.evaluate(STORE_NOW)
    left = lambda s: sorted({f'{w} in {k}' for k, v in s.items() for w, h in MINE.items() if h in v.lower()})
    checks = lambda s: [json.loads(e[0]) for e in json.loads(s['valet.exactSkin'])['entries']] if 'valet.exactSkin' in s else []
    async def twice(pg, sel): await pg.evaluate("s => { const b = document.querySelector(s); b.click(); if (b.dataset.armed) b.click(); }", sel); await settled(pg, sel, skin=False)
    async def file(pg, p): await pg.locator('#importInput').set_input_files({'name': 'p.json', 'mimeType': 'application/json', 'buffer': json.dumps(p).encode()}); await pg.wait_for_function("h => window.VAPP.state.samples.skin === h", arg=p['samples']['skin']); await settled(pg, 'a file', skin=False)
    async def season(pg, s): await pg.evaluate("s => document.querySelector('#season button[data-season=' + s + ']').click()", s); await settled(pg, s)
    def case(what, bad):
        part(f'Erasing: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'Erasing, {what}: {b}' for b in bad)

    # a season switch and an edit keep the saved results
    pg = await window(dict(OTHER, **{'valet.photos.v1': CROPS, 'valet.welcome.v1': '1', 'valet.start.v1': '1'})); await file(pg, OWN); await settled(pg, 'the skin check')
    await pg.evaluate("() => { window.VAPP.showTab('outfit'); document.querySelector('#ovSave [data-save=new]').click(); window.VAPP.showTab('you'); }")
    one = checks(await store(pg)); await season(pg, 'summer'); await season(pg, 'winter')
    await pg.evaluate("() => { const r = document.querySelector('#redness'); r.value = 'some'; r.dispatchEvent(new Event('change', { bubbles: true })); }"); await settled(pg, 'an edit', skin=False); s = await store(pg)
    bad = [] if len(one) == 1 and [c['season'] for c in checks(s)] == ['summer', 'winter'] else [f'{len(one)} results, then {len(checks(s))}: not winter\'s and summer\'s']
    case('a season and an edit keep the saved results', bad)
    if bad:   # every case below starts from those results
        for c in contexts: await c.close()
        return errs
    p = json.loads(s['valet.profile.v1']); p['redness'] = 'none'; s['valet.profile.v1'] = json.dumps(p); FULL = s
    if len(p['wardrobe']) != 1 or len(left(FULL)) < 8: errs.append(f'Erasing: the profile to erase is not as meant ({len(p["wardrobe"])} outfits, {left(FULL)}), so this proves nothing')

    def stayed(s):
        now = json.loads(s['valet.profile.v1']); return [f'{k} did not stay' for k in STAYS if now.get(k) != p.get(k)] + ([] if s.get('valet.photos.v1') == CROPS else ['the photo crops did not stay']) + (['the study is not empty'] if any((now.get('study') or {}).get(k) for k in ['face', 'accent', 'below']) else [])
    others = lambda s: [f'{k}, not Valet\'s, is gone or changed' for k, v in OTHER.items() if s.get(k) != v]
    # erased: at once and after a reload; and the line under the buttons, on a phone too
    pg = await window(FULL); await twice(pg, '#clearBtn'); s = await store(pg); bad = left(s) + stayed(s) + others(s) + (['the skin check\'s results are still stored'] if checks(s) else [])
    await pg.reload(); await settled(pg, 'a reload'); bad += [x + ', after a reload' for x in left(await store(pg))]
    for w in (1280, 390):
        await pg.set_viewport_size({'width': w, 'height': 844})
        for once in ('first', 'second'):   # the link works again after coming back to the tab
            t = await pg.evaluate("() => { const e = document.querySelector('#eraseWhat'); return e && e.offsetParent && e.getBoundingClientRect().right <= innerWidth ? e.textContent : ''; }")
            if t != ERASE_LINE: bad.append(f'the line under the buttons is not as agreed, at {w} pixels: {t!r}')
            await pg.evaluate("() => { const a = document.querySelector('#eraseWhat a'); if (a) a.click(); }"); await settled(pg, 'the link to Privacy', skin=False)
            t, top = await pg.evaluate("() => { const e = document.querySelector('#h-privacy'), r = e.querySelector('h2').getBoundingClientRect(), at = document.elementFromPoint(r.left + 5, r.top + 3); return [e.offsetParent ? e.textContent : '', r.top < innerHeight / 2 && !!at && at.tagName === 'H2']; }")
            if not top: bad.append(f'the line\'s link does not show the Privacy section from its heading, the {once} time, at {w} pixels')
            bad += [f'the Privacy section does not name {x}' for x in KEPT if x not in t]
            await pg.evaluate("window.VAPP.showTab('you')"); await settled(pg, 'back on the You tab', skin=False)
    case('Erase my profile', bad)
    # replaced
    pg = await window(FULL); await twice(pg, '#loadDemo'); s = await store(pg); bad = left(s) + others(s) + [x for x in stayed(s) if 'outfit' not in x and 'season' not in x]   # the demo's frames go on the outfit
    await pg.evaluate("window.VAPP.showTab('colour')"); await settled(pg, 'the Palette', skin=False)
    if await pg.evaluate("() => ['face', 'accent', 'below'].some(k => window.VAPP.state.study[k])"): bad.append('the study on the Palette is not empty')
    case('the demo over a profile', bad)
    pg = await window(FULL); await file(pg, PHOTO); s = await store(pg); case('a file over a profile', left(s) + others(s))
    # what a file lacks is kept, and the line under the buttons names exactly that (1.52)
    note = lambda pg: pg.evaluate("() => document.querySelector('#fileNote').textContent"); few = {k: OWN[k] for k in ['samples', 'manual', 'named']}; KEPT_SAID = ' Kept from before, because the file has none: '
    said = lambda t: t.split(KEPT_SAID)[1] if KEPT_SAID in t else ''
    rich = dict(json.loads(FULL['valet.profile.v1']), period='1930s', season='summer', fitMark=False, study=OWN['study']); rich['outfit'] = json.loads(json.dumps(rich['outfit'])); rich['outfit']['shirt']['hex'] = '#ffffff'; bad = []
    async def opens(what, stored, p, want, study):
        pg = await window({'valet.profile.v1': json.dumps(stored), 'valet.welcome.v1': '1', 'valet.start.v1': '1'} if stored else {'valet.welcome.v1': '1', 'valet.start.v1': '1'}); await file(pg, p); t = await note(pg)
        if said(t) != want or 'yours were kept' in t or not t.startswith('Opened'): bad.append(f'{what}: it says {t!r}')
        got = await pg.evaluate("() => (window.VAPP.state.study || {}).face || null")
        if got != study: bad.append(f'{what}: the study holds {got}, not {study}')
        return pg
    pg = await opens('a file with the colouring only', rich, few, 'the outfit, 1 saved outfit, 1 garment, 1 of My colours, 1 saved combination, the theme colour, what you entered on the Fit tab, the period, the season and the choice not to mark colours against the study.', None)
    bad += [f'{k} was named but not kept' for k in STAYS + ['fitMark'] if await pg.evaluate("k => window.VAPP.state[k]", k) != rich[k]]
    await opens('a first file, with nothing to keep', None, few, '', None)
    await opens('a file with some of it', rich, dict(few, garments=[], combos=[], period='classic', season='winter', fitMark=True, theme='#1d2a44', outfit=rich['outfit']), '1 saved outfit, 1 of My colours and what you entered on the Fit tab.', None)
    await opens('a file with everything', rich, dict(rich, study=dict(OWN['study'], face='#5e1f2c')), '', '#5e1f2c')
    case('what a file lacks is kept and named', bad)
    # erased while the check runs, and its answer comes all the same
    pg = await window({k: v for k, v in FULL.items() if k != 'valet.exactSkin'}, LATE); going = await pg.evaluate("() => !!window.VAPP.skinChecking"); await twice(pg, '#clearBtn')
    stopped = await pg.evaluate("() => window.__late.stopped"); await skin_over(pg, 'the late answer', "() => window.__late.answers > 0"); await settled(pg, 'the late answer'); s = await store(pg)
    case('erased while the skin is checked', left(s) + ([] if going else ['no check was running, so this proves nothing']) + ([] if stopped else ['the check was not stopped']) + (['a result was saved'] if 'valet.exactSkin' in s else []))
    # the photo on the page
    PIXELS = "() => ['photoCanvas', 'loupe'].map(i => { const c = document.getElementById(i); return c.width && c.height ? [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data].some(x => x) : false; }).concat(document.querySelector('#photoInput').files.length > 0, !document.querySelector('#canvasWrap').hidden)"
    pg = await window(FULL); bad = []
    for how in ['#clearBtn', '#loadDemo']:
        await pg.locator('#photoInput').set_input_files({'name': 'me.png', 'mimeType': 'image/png', 'buffer': png([(60, 40, 300, 360, SKIN_SEEN)])}); await settled(pg, 'a photo', '#canvasWrap:not([hidden])', skin=False)
        await pg.locator('#photoCanvas').hover(); before = await pg.evaluate(PIXELS); await twice(pg, how); after = await pg.evaluate(PIXELS)
        if not all(before): bad.append(f'the photo was not shown ({before}), so this proves nothing')
        bad += [f'{how}: {w} is still there' for w, x in zip(['the photo', 'the magnifier\'s picture', 'the file', 'the photo\'s frame'], after) if x]
    case('the photo on the page', bad)
    # results left behind by 1.48, with the profile erased and with one
    old = json.dumps(dict(json.loads(FULL['valet.exactSkin']), version='1.48')); none = json.dumps(dict(p, samples={k: None for k in MINE}, measurements={}))
    pg = await window(dict(FULL, **{'valet.exactSkin': old, 'valet.profile.v1': none})); bad = left(await store(pg))
    pg = await window(dict(FULL, **{'valet.exactSkin': old})); s = await store(pg); bad += ['1.48\'s results stay beside a profile'] if '"1.48"' in s.get('valet.exactSkin', '') else []
    pg = await window(FULL); bad += [] if len(checks(await store(pg))) == 2 and not await pg.evaluate("() => !!window.VAPP.skinChecking") else ['this version\'s results were not kept for the next visit']
    case('results left by 1.48', bad)
    # everything: the window, Cancel, the file, then the button; with a second window of Valet open
    pg = await window(FULL); two = await tab(pg.context); bad = []; await pg.bring_to_front(); was = await store(pg)   # opening the page writes the profile back, tidied
    await pg.evaluate("() => { const b = document.querySelector('#eraseAllBtn'); if (b) b.click(); }")
    if not await pg.evaluate("() => { const o = document.querySelector('#eraseOv'); return !!o && !o.hidden; }"): bad.append('no window asks first')
    else:
        order = await pg.evaluate("() => [...document.querySelectorAll('#eraseOv .ov-actions button')].map(b => b.id)")
        if order != ['eraseSave', 'eraseGo', 'eraseCancel']: bad.append(f'the file is not offered first: {order}')
        await pg.click('#eraseCancel')
        if await store(pg) != was: bad.append('Cancel changed what is stored')
        await pg.click('#eraseAllBtn')
        async with pg.expect_download() as d: await pg.click('#eraseSave')
        saved = json.loads(pathlib.Path(await (await d.value).path()).read_text())
        if saved['samples']['skin'] != MINE['skin'] or await store(pg) != was: bad.append('the file does not hold the profile, or saving it erased something')
        # with a save in the moment before the page opens afresh, as a timer or the skin check could make one
        async with pg.expect_navigation(): await pg.evaluate("() => { document.querySelector('#eraseGo').click(); window.VAPP.save(); }")
        await settled(pg, 'everything erased'); await settled(two, 'the second window'); s = await store(pg)
        if s != OTHER: bad.append(f'stored after it: {sorted(s)}')
        if not await pg.evaluate("() => { const e = document.querySelector('#welcomeErased'); return !!e && !!e.offsetParent && !location.search; }"): bad.append('the page does not say that everything was erased')
        await pg.reload(); await settled(pg, 'a reload'); s = await store(pg)
        if s != OTHER: bad.append(f'stored after a reload: {sorted(s)}')
        await two.evaluate("() => { document.querySelector('#season button[data-season=summer]').click(); }"); await settled(two, 'the second window, a change'); bad += [x + ', from a second window' for x in left(await store(pg))]
    case('Erase everything', bad)
    for c in contexts: await c.close()
    return errs

# What goes together, worked out a little at a time (1.50). GATE holds the messages between its slices (js/ui/palette.js,
# nextSlice), so a change can be made at a chosen point of the work, whatever the machine is doing, and every state in
# between can be looked at. On the phone's window: there the panel is longest, and a jump shows most.
GATE = """(() => { const G = window.__gate = { hold: false, kept: [], ran: 0 }, P = MessagePort.prototype, post = P.postMessage;
  P.postMessage = function (...a) { if (G.hold) G.kept.push([this, a]); else post.apply(this, a); };
  G.step = async n => { for (let i = 0; i < n && G.kept.length; i++) { const [p, a] = G.kept.shift(); G.ran++; post.apply(p, a); await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); post.call(c.port2, 0); }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); } };
  G.open = () => { G.hold = false; G.kept.splice(0).forEach(([p, a]) => post.apply(p, a)); }; })()"""
# what the panel shows: the lists (with the colour they are for) and the combinations, as text; and where things are (foot: how long
# the page is, since on a phone the panel is the last thing on it: whatever came after it would move with that)
PANEL = """() => { const box = document.querySelector('#pairs'), t = s => [...box.querySelectorAll(s)].map(e => e.innerText).join(' '), f = document.activeElement, e = box.querySelector('.pair-pick .on');
  return { lists: t('.pair-for') + t('.pair-lists'), trios: t('.trios'), on: e && e.dataset.hex, says: t('.pal-checking') ? 'checking' : /Working out/.test(box.innerText) ? 'working' : '', dim: !!box.querySelector('.waiting'),
    foot: document.documentElement.scrollHeight, y: Math.round(scrollY), heard: document.querySelector('#pairsSay') ? document.querySelector('#pairsSay').textContent : '', at: box.contains(f) ? (f.id || f.dataset.hex || f.dataset.k) : f.tagName, busy: !!window.VAPP.pairsWorking }; }"""
async def slicing(browser, ctx):
    errs = []; page = serve(INDEX.parent); contexts = []
    async def window(stored=None, first=None):
        c = await browser.new_context(**ctx); contexts.append(c); pg = await c.new_page()
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        if stored: await pg.add_init_script('if (!localStorage.length) { const s = ' + json.dumps(stored) + '; Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }')
        await pg.add_init_script(GATE)
        if first: await pg.add_init_script(first)
        await arm(pg); await pg.goto(page); await settled(pg, 'opening the page', skin=False); await pg.evaluate(NO_WINDOWS); return pg
    now = lambda pg: pg.evaluate(PANEL)
    async def opened(pg, skin=True): await pg.evaluate("() => { window.VAPP.showTab('colour'); window.VAPP.showPalPane('pairs'); }"); await settled(pg, 'What goes together', '#pairs .pair-lists', skin=skin); await pg.evaluate("window.scrollTo(0, 300)"); return await now(pg)
    async def fresh(pg, what):
        """The same profile, study and season in a new window: what the panel must end on."""
        q = await window(await pg.evaluate(STORE_NOW)); r = await opened(q); contexts.remove(q.context); await q.context.close(); return r
    SEASON = "s => document.querySelector('#season button[data-season=' + s + ']').click()"
    FACE = "h => document.querySelector('#pairs .pair-pick [data-hex=\"' + h + '\"]').click()"
    hold = lambda pg: pg.evaluate("window.__gate.hold = true"); step = lambda pg, n=1: pg.evaluate("n => window.__gate.step(n)", n)
    async def rest(pg, what):
        """The rest of the work, one slice at a time: every state of the panel until it ends."""
        seen = [await now(pg)]
        for _ in range(3000):
            if not await pg.evaluate("window.__gate.kept.length"): break
            await step(pg); s = await now(pg)
            if s != seen[-1]: seen.append(s)
        await pg.evaluate("window.__gate.open()"); await settled(pg, what); seen.append(await now(pg)); return seen
    same = lambda a, b: a['lists'] == b['lists'] and a['trios'] == b['trios'] and a['on'] == b['on']
    def case(what, bad):
        bad = sorted(set(bad)); part(f'What goes together in slices: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'What goes together in slices, {what}: {b}' for b in bad)

    pg = await window(); await pg.evaluate("document.querySelector('#welcomeDemo').click()"); winter = await opened(pg)
    if not winter['trios'] or not winter['lists']: errs.append('What goes together in slices: nothing on the panel, so this proves nothing')
    # a change of season with nothing else: the old lists go at once, nothing under the panel moves until the end
    ends = {}
    for s in ['summer', 'winter']:
        await pg.evaluate(SEASON, s); await settled(pg, s); ends[s] = await fresh(pg, s)
    was = await now(pg); await hold(pg); await pg.evaluate(SEASON, 'summer'); seen = await rest(pg, 'summer'); end = ends['summer']; bad = []
    if len(seen) < 4: bad.append(f'only {len(seen)} states seen, so this proves nothing')
    if was['lists'] == end['lists']: bad.append('both seasons give the same lists, so this proves nothing')
    if any(s['lists'] not in ('', end['lists']) or s['trios'] not in ('', end['trios']) for s in seen): bad.append('the old season\'s lists or combinations are still on the page')
    if seen[0]['says'] == '': bad.append('nothing says that they are being worked out')
    if not same(seen[-1], end) or seen[-1]['says']: bad.append('it does not end as a fresh load does')
    if any(s['foot'] != was['foot'] for s in seen[:-1] if s['busy']): bad.append(f"what is under the panel moves before the end: {sorted({s['foot'] for s in seen if s['busy']})}, from {was['foot']}")
    if len({s['y'] for s in seen if s['busy']} | {was['y']}) > 1: bad.append('the page scrolls by itself')
    case('a new season', bad)
    # changed again part-way, after 0, 1, 2... slices: another season, a study colour with it, another profile
    bad = []; mid = 0
    for n in [0, 1, 2, 3, 5, 8, 13, 21]:
        for s in ['summer', 'winter']:   # summer first, left after n slices for winter, and the other way round
            other = 'winter' if s == 'summer' else 'summer'
            await pg.evaluate(SEASON, 'autumn'); await settled(pg, 'autumn'); await hold(pg); await pg.evaluate(SEASON, s); await step(pg, n); mid += (await now(pg))['busy']
            await pg.evaluate(SEASON, other); seen = await rest(pg, other)
            if any(x['lists'] not in ('', ends[other]['lists']) or x['trios'] not in ('', ends[other]['trios']) for x in seen): bad.append(f'{s} left for {other}: lists of {s} are shown for {other}')
            if not same(seen[-1], ends[other]): bad.append(f'{s} left for {other}: not what a fresh load shows')
    if mid < 12: bad.append(f'only {mid} of 16 changes came part-way, so this proves little')
    await pg.evaluate(SEASON, 'winter'); await settled(pg, 'winter'); await hold(pg); await pg.evaluate(SEASON, 'summer'); await step(pg, 4)
    await pg.locator('#importInput').set_input_files({'name': 'p.json', 'mimeType': 'application/json', 'buffer': json.dumps(PHOTO).encode()}); await pg.wait_for_function("h => window.VAPP.state.samples.skin === h", arg=PHOTO['samples']['skin'])
    a = await now(pg); await pg.evaluate("window.__gate.open()"); await settled(pg, 'a file part-way'); b = await now(pg)
    if a['lists'] in (winter['lists'], ends['summer']['lists']) or not same(b, await fresh(pg, 'the file')): bad.append('a file opened part-way: the old profile\'s lists are shown or kept')
    # the palette card printed part-way: it finishes the work, and is the card printed once all is done
    PRINT = "() => { window.print = () => {}; document.querySelector('#printCardBtn').click(); return document.querySelector('#printCard').innerText; }"
    await pg.evaluate(SEASON, 'autumn'); await settled(pg, 'autumn'); await hold(pg); await pg.evaluate(SEASON, 'winter'); await step(pg, 3); part_way = (await now(pg))['busy']; early = await pg.evaluate(PRINT); seen = await rest(pg, 'printed part-way')
    if not part_way or not early or early != await pg.evaluate(PRINT) or not same(seen[-1], await fresh(pg, 'printed part-way')): bad.append(f'the card printed part-way ({part_way}) is not the one printed at the end, or the panel is wrong after it')
    case('changed part-way', bad)
    # another colour near the face: marked at once, its lists follow, a second tap cancels the first
    pg = await window(); await pg.evaluate("document.querySelector('#welcomeDemo').click()"); was = await opened(pg); faces = await pg.evaluate(FACES); bad = []
    want = {}
    for h in [faces[-1], faces[-2]]:
        await pg.evaluate("h => { const V = window.VAPP; V.state.study.accent = V.state.study.below = null; V.state.study.face = h; V.save(); }", h); want[h] = (await fresh(pg, h))['lists']
    await pg.evaluate("() => { window.VAPP.state.study.face = '#c3d7ee'; window.VAPP.save(); }"); q = await window(await pg.evaluate(STORE_NOW)); was = await opened(q); await hold(q)
    await q.evaluate(FACE, faces[-1]); a = await now(q); await step(q, 1); b = await now(q); await q.evaluate(FACE, faces[-2]); c = await now(q); seen = await rest(q, 'two taps')
    if a['on'] != faces[-1] or c['on'] != faces[-2]: bad.append(f"the tapped colour is not marked at once ({a['on']}, {c['on']})")
    if not (a['busy'] and b['busy'] and c['busy']): bad.append('the work was over before the second tap, so this proves nothing')
    if any(s['lists'] not in (was['lists'], want[faces[-2]]) for s in [a, b, c] + seen): bad.append('lists that are neither the old colour\'s nor the new one\'s are shown')
    if not all(s['dim'] for s in [a, b, c]): bad.append('the lists of the colour before are not dimmed')
    if seen[-1]['lists'] != want[faces[-2]] or seen[-1]['trios'] != was['trios'] or seen[-1]['dim']: bad.append('it does not end on the second colour\'s lists')
    if any(s['foot'] != was['foot'] for s in [a, b, c] + [s for s in seen if s['busy']]): bad.append('what is under the panel moves before the end')
    case('another colour near the face', bad)
    # the keyboard's place: on the colour pressed, on a list's button that puts a colour in the study, on a combination
    bad = []; press = lambda s: q.evaluate("s => { const b = document.querySelector(s); b.focus({ preventScroll: true }); }", s)
    for h in [faces[2], faces[3]]:
        await hold(q); await press('#pairs .pair-pick [data-hex="' + h + '"]'); await q.keyboard.press('Enter'); s = await rest(q, 'a key')
        if [x['at'] for x in s if x['at'] != h] or s[-1]['on'] != h: bad.append(f"Enter on a colour near the face: the focus goes to {sorted({x['at'] for x in s} - {h})}")
    for place in ['accent', 'below']:
        sel = f'#pairs .gl-row[data-place={place}] .pk-ok'; h = await q.evaluate("s => document.querySelector(s).dataset.hex", sel)
        await hold(q); await press(sel); await q.keyboard.press('Enter'); s = await rest(q, 'a key on a list')
        if [x['at'] for x in s if x['at'] != h]: bad.append(f"Enter on a colour of the lists: the focus goes to {sorted({x['at'] for x in s} - {h})}")
    k = await q.evaluate("() => { const b = document.querySelectorAll('#pairs .trios button')[1]; b.focus({ preventScroll: true }); return b.dataset.k; }"); await hold(q); await q.keyboard.press('Enter'); s = await rest(q, 'a key on a combination')
    if [x['at'] for x in s if x['at'] != k]: bad.append(f"Enter on a combination: the focus goes to {sorted({x['at'] for x in s} - {k})}")
    case('the keyboard\'s place', bad)
    # what a screen reader hears: that it is being worked out, if it takes more than 300 ms, then that it is ready
    bad = []; heard = []; role = await q.evaluate("() => { const e = document.querySelector('#pairsSay'); return e && e.getAttribute('role') + ' ' + !!e.offsetParent; }")
    for s in ['summer', 'winter']: await q.evaluate(SEASON, s); await settled(q, s)   # summer's skin check, over before it is listened to
    await q.evaluate("() => { document.querySelector('#pairsSay').textContent = ''; }"); await hold(q); await q.evaluate(SEASON, 'summer'); heard.append((await now(q))['heard']); await q.wait_for_timeout(500); heard.append((await now(q))['heard']); await rest(q, 'heard'); heard.append((await now(q))['heard'])
    if role != 'status true' or heard != ['', 'Working out which of your core colours go together…', 'What goes together is ready.']: bad.append(f'it hears {heard} ({role})')
    case('what a screen reader hears', bad)
    # worked out with another tab open, then shown complete as soon as the Palette opens
    bad = []; await q.evaluate("window.VAPP.showTab('you')"); await q.evaluate(SEASON, 'autumn'); await settled(q, 'on another tab'); await hold(q); await q.evaluate("() => { window.VAPP.showTab('colour'); }"); a = await now(q); await q.evaluate("window.__gate.open()"); await settled(q, 'the Palette')
    if a['busy'] or not same(a, await fresh(q, 'autumn')): bad.append('it is not complete when the Palette opens')
    # and a season changed there, the Palette opened before any of it is done
    await q.evaluate("window.VAPP.showTab('you')"); await hold(q); await q.evaluate(SEASON, 'winter'); await q.evaluate("window.VAPP.showTab('colour')"); s = await rest(q, 'opened early'); f = await fresh(q, 'winter')
    if any(x['lists'] not in ('', f['lists']) for x in s) or not same(s[-1], f): bad.append('opened early, it shows the season before')
    case('changed on another tab', bad)
    # the background skin check ends: the lists stay, under the Palette's line, and change once
    pg = await window(first=ANSWER); await pg.evaluate("document.querySelector('#welcomeDemo').click()"); was = await opened(pg, skin=False); await hold(pg); going = await pg.evaluate("() => !!window.VAPP.skinChecking"); bad = []
    await skin_over(pg, 'the end of the check'); seen = await rest(pg, 'the check\'s answer'); f = await fresh(pg, 'after the check'); ran = await pg.evaluate("window.__gate.ran")
    if not going or ran < 4 or not any(s['busy'] for s in seen): bad.append(f'the check was over before ({not going}) or the work was not seen ({ran} slices), so this proves nothing')
    if was['says'] != 'checking': bad.append('nothing says that the check is running')
    if was['lists'] == seen[-1]['lists']: bad.append('the answer changes nothing, so this proves nothing')
    if any(not same(s, was) or s['says'] != 'checking' for s in seen if s['busy']): bad.append('the lists do not stay, marked, until the new ones are ready')
    if any(s['foot'] != was['foot'] for s in seen if s['busy']): bad.append('what is under the panel moves before the end')
    if not same(seen[-1], f) or seen[-1]['says']: bad.append('it does not end as a fresh load does')
    if seen[-1]['heard'] != 'What goes together is worked out again for your exact skin.': bad.append(f"a screen reader hears {seen[-1]['heard']!r}")
    # and with a tap in between: the new colour is marked at once, the Palette's line stays until the combinations are new too
    pg = await window(first=ANSWER); await pg.evaluate("document.querySelector('#welcomeDemo').click()"); was = await opened(pg, skin=False); await hold(pg); await skin_over(pg, 'the end of the check, held'); await step(pg, 3)
    h = [x for x in await pg.evaluate(FACES) if x != was['on'] and x != GREY][-1]; await pg.evaluate(FACE, h); a = await now(pg); seen = await rest(pg, 'a tap after the check')
    if a['on'] != h or any(s['says'] != 'checking' for s in [a] + seen if s['busy']) or seen[-1]['says'] or seen[-1]['on'] != h or seen[-1]['trios'] != f['trios']: bad.append('a colour tapped before the new lists are ready: it is not marked at once, or the end is wrong')
    case('the skin check ends', bad)
    for c in contexts: await c.close()
    return errs

# The profile card (1.51): worked out only while the You tab is open, and each reading scored once. SCORED counts, for each reading
# (the colouring with its season's skin), how often each library colour is scored: by the engine's own cache, or past it.
SCORED = """(() => addEventListener('DOMContentLoaded', () => { const E = window.VENGINE, A = E.analyseProfile, C = E.scoreColour, lib = window.VDATA.colours.map(c => c.hex), N = window.__scored = { all: [], direct: [] };
  const key = a => { const k = JSON.parse(a.skinKey); k.season = E.SKIN_OF[k.season]; return JSON.stringify(k); };
  E.analyseProfile = function () { const a = A.apply(this, arguments); if (a && a.skinKey) N.all.push(a); return a; };
  E.scoreColour = function (h, p) { if (p && p.skinKey && lib.includes(h)) N.direct.push(key(p) + h); return C.apply(this, arguments); };
  N.count = () => { const n = {}, add = k => { n[k] = (n[k] || 0) + 1; }; N.all.forEach(a => lib.forEach(h => { if (a._sc && a._sc[h]) add(key(a) + h); })); N.direct.forEach(add);
    const v = Object.values(n), r = { scores: v.length, again: v.filter(x => x > 1).length, readings: new Set(N.all.filter(a => a._sc).map(key)).size }; N.all.length = N.direct.length = 0; return r; }; }))()"""
async def card(browser, ctx):
    errs = []; page = serve(INDEX.parent); contexts = []
    async def window(stored=None, at=''):
        c = await browser.new_context(**ctx); contexts.append(c); pg = await c.new_page()
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        if stored: await pg.add_init_script('if (!localStorage.length) { const s = ' + json.dumps(stored) + '; Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }')
        await pg.add_init_script(SCORED); await arm(pg); await pg.goto(page + at); await settled(pg, 'opening the page', skin=False); await pg.evaluate(NO_WINDOWS); return pg
    CARD = "() => document.querySelector('#profileCard').innerHTML"
    tab = lambda pg, t: pg.evaluate("t => window.VAPP.showTab(t)", t)
    async def fresh(pg, what):
        q = await window(await pg.evaluate(STORE_NOW), '#you'); await settled(q, what); r = await q.evaluate(CARD); contexts.remove(q.context); await q.context.close(); return r
    def case(what, bad): part(f'The profile card: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'The profile card, {what}: {b}' for b in bad)
    SEASON = "s => document.querySelector('#season button[data-season=' + s + ']').click()"
    CHANGES = {'summer': (SEASON, 'summer'), 'autumn': (SEASON, 'autumn'), 'spring': (SEASON, 'spring'), 'winter': (SEASON, 'winter'),
               'redness': ("v => { const r = document.querySelector('#redness'); r.value = v; r.dispatchEvent(new Event('change', { bubbles: true })); }", 'some'), 'a skin by name': ("() => document.querySelectorAll('.sampler[data-key=skin] [data-pick]')[2].click()", None)}
    async def start():
        pg = await window(); await pg.evaluate("document.querySelector('#welcomeDemo').click()"); await tab(pg, 'you'); await settled(pg, 'the demo')
        await pg.evaluate("() => { const s = document.querySelector('.sampler[data-key=skin]'); if (!s.classList.contains('active')) s.querySelector('.s-head').click(); }"); await settled(pg, 'the skin'); return pg
    # changed on another tab: the old card is gone at once, and the You tab opens on the new one
    pg = await start(); bad = []
    for t, what in [('colour', 'summer'), ('outfit', 'redness'), ('fit', 'winter'), ('how', 'autumn'), ('colour', 'a skin by name'), ('outfit', 'spring')]:
        old = await pg.evaluate(CARD); await tab(pg, t); await settled(pg, t); await pg.evaluate("window.__scored.count()")
        await pg.evaluate(*CHANGES[what]); left = await pg.evaluate(CARD); await settled(pg, what); left2 = await pg.evaluate(CARD)
        r = await pg.evaluate("window.__scored.count()"); await tab(pg, 'you'); now = await pg.evaluate(CARD)
        if left or left2: bad.append(f'{what} with {t} open: a card is on the hidden tab ({"the old one" if left == old else "another"})')
        if t in ('fit', 'how') and r['readings'] > 1: bad.append(f'{what} with {t} open: {r["readings"]} readings are scored for a card nobody sees')
        if now == old or now != await fresh(pg, what): bad.append(f'{what} with {t} open: the You tab does not open on the card a fresh load shows')
    await tab(pg, 'fit'); old = await pg.evaluate(CARD)
    await pg.locator('#importInput').set_input_files({'name': 'p.json', 'mimeType': 'application/json', 'buffer': json.dumps(PHOTO).encode()}); await pg.wait_for_function("h => window.VAPP.state.samples.skin === h", arg=PHOTO['samples']['skin']); await settled(pg, 'a file'); left = await pg.evaluate(CARD); await tab(pg, 'you'); now = await pg.evaluate(CARD)
    if left or now == old or now != await fresh(pg, 'a file'): bad.append('a file opened with Fit open: an old card')
    case('changed on another tab', bad)
    # each reading scored once for a change, with the You tab open
    pg = await start(); bad = []
    for what in ['summer', 'spring', 'autumn', 'winter', 'redness', 'a skin by name']:
        await pg.evaluate("window.__scored.count()"); await pg.evaluate(*CHANGES[what]); r = await pg.evaluate("window.__scored.count()"); await settled(pg, what)
        if r['scores'] < 160: bad.append(f"{what}: only {r['scores']} scores seen, so this proves nothing")
        if r['again']: bad.append(f"{what}: {r['again']} of {r['scores']} scores are worked out again")
    case('each reading scored once', bad)
    # opened at another tab
    q = await window(await pg.evaluate(STORE_NOW), '#fit'); await settled(q, 'opened at Fit'); left = await q.evaluate(CARD); await tab(q, 'you'); now = await q.evaluate(CARD)
    case('opened at another tab', ([] if not left else ['the card is worked out for nobody']) + ([] if now and now == await fresh(pg, 'the same') else ['the You tab does not open on its card']))
    for c in contexts: await c.close()
    return errs

# The colouring boxes on the You tab (1.52): every name, button, slider and picker starts from the colour the profile card
# shows, the photo's sample corrected once by its white paper. 150 invented photos: 30 skins (each depth with each
# undertone), 5 papers, eye and hair colours in turn. The page is asked itself; V.update is cut to the reading alone, so
# a press does not work out the whole palette. Then the same page with each fault put back must fail (BROKEN).
BOXES = r"""([step, papers]) => {
  const V = VAPP, E = VENGINE, VC = window.VC, F = VDATA.features, out = {}, n = { photos: 0, corrected: 0 };
  const bad = (k, t) => { (out[k] = out[k] || []).push(t); };
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }, gam = v => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055));
  const cast = (h, w) => { const W = VC.hexToRgb(w).map(lin); return VC.rgbToHex(VC.hexToRgb(h).map((v, i) => Math.max(0, Math.min(255, gam(lin(v) * W[i]))))); };
  const lch = h => VC.labToLch(VC.hexToLab(h)), hexOf = c => VC.labToHex([c[0], c[1] * Math.cos(c[2] * Math.PI / 180), c[1] * Math.sin(c[2] * Math.PI / 180)]), low = x => (x || '').toLowerCase();
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], keys = ['skin', 'hair', 'eyes'];
  const hairs = ['#1c1613', '#3a2a20', '#6a4c39', '#8d6b4c', '#b8935f', '#d9bd8c', '#7a3a1e'], skins = [];
  F.skin.tones.forEach(t => F.skin.depths.forEach(d => skins.push(hexOf([d.L, d.C, 57 + t.dh]))));
  // no palette is read here, so its scores are worked out once and reused; the card's and the boxes' colours and names are real
  const own = { scoreCached: E.scoreCached, summary: E.summary, echoes: E.echoes }, once = {};
  Object.keys(own).forEach(k => { E[k] = function () { return k in once ? once[k] : (once[k] = own[k].apply(E, arguments)); }; });
  const real = V.update; V.showTab('you'); V.update = () => { V.analysis = E.analyseProfile(V.state); V.renderSamplers(); };
  const card = () => { V.renderProfileCard(); return $$('#profileCard .profile-swatches .nm').map(e => e.textContent.replace('?', '')); };
  const open = k => { V.activeSampler = k; V.renderSamplers(); const d = $('.sampler[data-key=' + k + '] .s-fine'); d.open = true; };
  const box = k => $('.sampler[data-key=' + k + ']');
  // the colour after the profile is stored or saved to a file, and read back as the page reads it
  const back = () => { const s = JSON.parse(JSON.stringify(V.state)); V.cleanProfile(s); return E.analyseProfile(s).hex; };
  try { papers.forEach((w, wi) => skins.forEach((skin, i) => { if ((wi * 30 + i) % step.every) return;
    const seen = { white: w, skin: cast(skin, w), hair: cast(hairs[i % 7], w), eyes: cast(F.eyes[i % F.eyes.length].hex, w) }, who = skin + ' on ' + w; n.photos++;
    const fresh = () => { Object.assign(V.state, { samples: Object.assign({}, seen), named: {}, manual: {}, eyeName: null, note: '', useWhite: step.useWhite !== false, season: 'winter', grey: 0, hairStyle: 'short' }); V.analysis = E.analyseProfile(V.state); };
    fresh(); const names = card(), hex = Object.assign({}, V.analysis.hex), asSet = JSON.stringify(V.state);
    if (keys.some(k => hex[k] !== seen[k])) n.corrected++;
    if (JSON.stringify(back()) !== JSON.stringify(hex)) bad('twice', who + ': another colour after saving and reopening');
    keys.forEach((k, ki) => {
      fresh(); open(k); const text = box(k).textContent, m = k === 'eyes' ? /reads as (.*?)\. Is/.exec(text) : /Closest name: (.*?)\.(?: |$|[A-Z])/.exec(text);
      if (!m || low(m[1]) !== low(names[ki])) bad('name', who + ', ' + k + ': the box says ' + (m && m[1]) + ', the card ' + names[ki]);
      const want = lch(hex[k]);
      $$('.sampler[data-key=' + k + '] input[data-ax]').forEach(e => { const x = Math.max(+e.min, Math.min(+e.max, want['LCh'.indexOf(e.dataset.ax)])); if (Math.abs(+e.value - x) > 0.31) bad('slider', who + ', ' + k + ' ' + e.dataset.ax + ': starts at ' + e.value + ', the card has ' + x.toFixed(1)); });
      const p = box(k).querySelector('input[type=color]'); if (low(p.value) !== low(hex[k])) bad('picker', who + ', ' + k + ': ' + p.value + ', the card has ' + hex[k]);
      if (JSON.stringify(V.state) !== asSet) bad('opening', who + ', ' + k + ': opening it changed the profile');
      // one slider moved: that value alone changes, from the corrected colour, and saving does not change it again
      ['L', 'C', 'h'].forEach((ax, ai) => { fresh(); open(k); const e = box(k).querySelector('input[data-ax=' + ax + ']'), v = +e.value + (ax === 'C' ? 1 : 3) * (+e.value > (+e.min + +e.max) / 2 ? -1 : 1), to = want.slice(); to[ai] = v;
        e.value = v; to[ai] = +e.value; e.dispatchEvent(new Event('input', { bubbles: true }));
        if (V.state.samples[k] !== hexOf(to)) bad('moved', who + ', ' + k + ' ' + ax + ': ' + V.state.samples[k] + ', not ' + hexOf(to));
        const now = E.analyseProfile(V.state).hex[k]; if (now !== hexOf(to) || back()[k] !== now) bad('twice', who + ', ' + k + ' ' + ax + ' moved: judged as ' + now + ', reopened as ' + back()[k] + ', set to ' + hexOf(to)); });
    });
    // a summer photo with its own paper; and in autumn the box holds the winter skin
    const start = () => { const c = lch(E.analyseProfile(E.seasonProfile(V.state, V.state.season === 'summer' ? 'summer' : 'winter')).hex.skin); open('skin');
      const off = $$('.sampler[data-key=skin] input[data-ax]').filter(e => Math.abs(+e.value - Math.max(+e.min, Math.min(+e.max, c['LCh'.indexOf(e.dataset.ax)]))) > 0.31); if (off.length) bad('slider', who + ', ' + V.state.season + ': ' + off.map(e => e.dataset.ax + ' ' + e.value).join(', ') + ', not ' + c.map(x => x.toFixed(1))); };
    fresh(); V.state.summer = V.newSummer({ mode: 'own', samples: { white: '#f0e2cc', skin: cast(skin, '#f0e2cc') } }); V.state.season = 'summer'; V.analysis = E.analyseProfile(V.state); start();
    if (JSON.stringify(back()) !== JSON.stringify(V.analysis.hex)) bad('twice', who + ', a summer photo: another colour after reopening');
    V.state.season = 'autumn'; start(); V.state.summer = V.newSummer(); V.state.season = 'winter';
    // the undertone and tone buttons keep the card's depth or hair colour
    const depth = names[0].split(',')[0], tones = names[1].match(/^(ash|warm|cool|golden|red) (.*)/i);
    F.skin.tones.forEach(t => { fresh(); open('skin'); box('skin').querySelector('[data-tone=' + t.id + ']').click(); const d = F.skin.depths.find(x => x.id === V.state.named.skin.id).name;
      if (low(d) !== low(depth)) bad('button', who + ', ' + t.id + ': stores ' + d + ', the card says ' + depth);
      const h = E.analyseProfile(V.state).hex.skin; if (h !== V.state.samples.skin || back().skin !== h) bad('twice', who + ', ' + t.id + ' pressed: judged as ' + h + ', reopened as ' + back().skin + ', stored ' + V.state.samples.skin); });
    fresh(); open('hair'); const b = box('hair').querySelector('[data-tone=natural]'); if (b) { b.click(); const h = F.hair.bases.find(x => x.id === V.state.named.hair.id).name; if (low(h) !== low(tones ? tones[2] : names[1])) bad('button', who + ', hair: stores ' + h + ', the card says ' + names[1]); }
  })); } finally { V.update = real; Object.assign(E, own); }
  return { out, n };
}"""
PAPERS = ['#f4f1ec', '#ebe3d9', '#f0e2cc', '#dde4ee', '#e8e8e8']
# each fault put back, in js/ui/you.js as the page loads it, and the kind of problem that must show
BROKEN = [
    ('the name from the photo as taken', 'raw ? nearestNamed(key, trueColour(key)) : null', 'raw ? nearestNamed(key, raw) : null', 'name'),
    ('the undertone and tone buttons from it', '(st.samples[key] ? nearestNamed(key, trueColour(key)) :', '(st.samples[key] ? nearestNamed(key, st.samples[key]) :', 'button'),
    ('the sliders from it', 'store(key).samples[key] ? trueColour(key) :', 'store(key).samples[key] ? store(key).samples[key] :', 'slider'),
    ('the colour picker from it', "(raw ? colour : '#cccccc')", "(raw || '#cccccc')", 'picker'),
    ('one slider setting all three', "at['LCh'.indexOf(inp.dataset.ax)] = parseFloat(inp.value);", "$$('input[data-ax]', el).forEach(function (i) { at['LCh'.indexOf(i.dataset.ax)] = parseFloat(i.value); });", 'moved'),
    ('corrected twice where the boxes start', "function trueColour(key, season) { return E.corrected(E.seasonProfile(V.state, season || (summerOn() ? 'summer' : 'winter')), key); }",
     "function trueColour(key, season) { const p = E.seasonProfile(V.state, season || (summerOn() ? 'summer' : 'winter')), c = E.corrected(p, key); return c && E.corrected(Object.assign({}, p, { samples: Object.assign({}, p.samples, { [key]: c }) }), key); }", 'name'),
    ('corrected again after it was set', 'st.manual[key] = !!byHand;', 'st.manual[key] = false;', 'twice'),
]
async def boxes(browser, ctx):
    errs = []; page = serve(INDEX.parent); src = (INDEX.parent / 'js/ui/you.js').read_text()
    async def ask(step, change=None):
        c = await browser.new_context(**ctx); pg = await c.new_page()
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)))
        if change: await pg.route('**/js/ui/you.js*', lambda r: r.fulfill(content_type='text/javascript', body=src.replace(change[0], change[1])))
        await arm(pg); await pg.goto(page + '#you'); await settled(pg, 'opening the page', skin=False); r = await pg.evaluate(BOXES, [step, PAPERS]); await c.close(); return r
    def case(what, bad): part(f'The colouring boxes: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'The colouring boxes, {what}: {b}' for b in bad[:12])
    r = await ask({'every': 1}); bad = [f'{k}: {t}' for k, v in r['out'].items() for t in v]
    if r['n'] != {'photos': 150, 'corrected': 150}: bad.append(f"not the photos meant: {r['n']}")
    case('150 photos agree with the card', bad)
    r = await ask({'every': 5, 'useWhite': False}); bad = [f'{k}: {t}' for k, v in r['out'].items() for t in v] + ([] if r['n'] == {'photos': 30, 'corrected': 0} else [f"not the photos meant: {r['n']}"])
    case('without the white paper', bad)
    bad = [f'mutation check: nothing to change for {what}' for what, a, b, kind in BROKEN if src.count(a) != 1]
    results = [] if bad else [(await ask({'every': 7}, (a, b)))['out'] for what, a, b, kind in BROKEN]
    for (what, a, b, kind), got in zip(BROKEN, results):
        if not got.get(kind): bad.append(f'mutation check: {what} is not caught ({ {k: len(v) for k, v in got.items()} })')
    case(f'{len(BROKEN)} faults put back are caught', bad)
    # the question about colours set before 1.52: only what fits the pattern is named, it is closed for good, and it changes nothing
    seen = {'white': '#ebe3d9', 'skin': '#ddad98', 'hair': '#6a4c39', 'eyes': '#6e818d'}; skin = {'skin': {'id': 'lightmedium', 'tone': 'pink'}}; hair = {'hair': {'id': 'l4', 'tone': 'ash'}}
    old = lambda **k: dict({'name': 'Invented', 'samples': seen, 'manual': {'skin': True}, 'named': skin, 'useWhite': True, 'season': 'winter'}, **k)
    ON = "() => { const e = document.querySelector('#photoAsk'); return !!e && !!e.offsetParent; }"
    SAYS = "() => { const e = document.querySelector('#photoAsk'); return e && e.offsetParent ? [...e.querySelectorAll('p')].map(p => p.textContent).join(' ') : ''; }"
    async def window(p):
        c = await browser.new_context(**ctx); pg = await c.new_page(); pg.on('pageerror', lambda e: errs.append('error: ' + str(e)))
        await pg.add_init_script("if (!localStorage.length) { localStorage.setItem('valet.welcome.v1', '1'); localStorage.setItem('valet.start.v1', '1'); localStorage.setItem('valet.profile.v1', " + json.dumps(json.dumps(p)) + "); }")
        await arm(pg); await pg.goto(page + '#you'); await settled(pg, 'opening the page', skin=False); return pg
    async def press(pg, sel): await pg.evaluate("s => { const b = document.querySelector(s); b.click(); if (b.dataset.armed) b.click(); }", sel); await settled(pg, sel, skin=False)
    async def file(pg, p): await pg.locator('#importInput').set_input_files({'name': 'p.json', 'mimeType': 'application/json', 'buffer': json.dumps(p).encode()}); await pg.wait_for_function("n => window.VAPP.state.name === n", arg=p['name']); await settled(pg, 'a file', skin=False)
    async def choose(pg, key, sel): await pg.evaluate("k => document.querySelector('.sampler[data-key=' + k + '] .s-head').click()", key); await press(pg, f'.sampler[data-key={key}] {sel}')
    SET = "() => JSON.stringify([VAPP.state.samples, VAPP.state.named, VAPP.state.eyeName])"
    # an eye colour whose name differs with and without the paper, found with the page's own functions: its photo sample, the name each gives;
    # and one whose name is the same with both
    q = await window(old(named={}, manual={})); near = await q.evaluate("""() => { const E = VENGINE, w = '#dde4ee'; let agrees = null; for (const e of VDATA.features.eyes) for (let r = 60; r < 150; r += 6) for (let g = 60; g < 150; g += 6) for (let b = 60; b < 150; b += 6) {
        const raw = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''), c = E.corrected({ samples: { white: w, eyes: raw }, useWhite: true }, 'eyes'), n = h => { const l = window.VC.hexToLab(h); return VDATA.features.eyes.map(x => [window.VC.deltaE2000(l, window.VC.hexToLab(x.hex)), x]).sort((x, y) => x[0] - y[0])[0][1]; };
        if (n(raw).id !== n(c).id && agrees) return { raw: raw, w: w, was: n(raw), now: n(c), agrees: agrees }; if (raw !== c && n(raw).id === n(c).id) agrees = { raw: raw, id: n(raw).id }; } return null; }"""); await q.context.close()
    bad = [] if near else ['no eye colour whose name differs: this proves nothing']
    photoEyes = dict(seen, white=near['w'], eyes=near['raw']); nothing = 'Nothing changes unless you change it.'; cant = "Valet can't tell whether that happened here. "
    WHY_SKIN = "Is your skin's depth right? It is set to Light medium. Before version 1.52, choosing an undertone right after a photo could set a neighbouring depth, because the white paper was left out. "
    HAIR_NAME = 'Ash medium brown'; HAIR_TOO = f'The same could happen to your hair colour, now set to {HAIR_NAME}, if you pressed one of its tone buttons. '
    HAIR_ONLY = f"Is your hair colour right? It is set to {HAIR_NAME}. Before version 1.52, choosing one of its tone buttons right after a photo could set a neighbouring colour, because the white paper was left out. " + cant + "If you picked the colour yourself, it is fine as it is. If you aren't sure, open the photo again, click the white paper and then your hair, and see which colour the Hair box names. " + nothing
    SKIN_ONLY = WHY_SKIN + cant + "If you picked the depth yourself, it is fine as it is. If you aren't sure, open the photo again, click the white paper and then your cheek, and see which depth the Skin box names. " + nothing
    BOTH = WHY_SKIN + HAIR_TOO + cant + "If you picked them yourself, they are fine as they are. If you aren't sure, open the photo again, click the white paper, your cheek and your hair, and see which names the Skin and Hair boxes give. "
    counted = f"was suggested from the photo without counting the white paper. With it counted, your photo is closest to {near['now']['name']}. "
    EYES_TOO = f"Your eye colour, {near['was']['name']}, {counted}If the name you chose is how your eyes look, keep it. "
    EYES_ONLY = f"Is your eye colour right? It is set to {near['was']['name']}. Before version 1.52, that name {counted}If the name you chose is how your eyes look, it is fine as it is. If not, choose another under Eyes. " + nothing
    two = {'skin': True, 'hair': True}; none = dict(named={}, manual={}); eyes = dict(samples=photoEyes, eyeName=near['was']['id'])
    CASES = {
        'skin only': (old(), SKIN_ONLY), 'hair only': (old(named=hair, manual={'hair': True}), HAIR_ONLY), 'skin and hair': (old(named=dict(skin, **hair), manual=two), BOTH + nothing), 'neither': (old(**none), ''),
        'eyes only': (old(**dict(none, **eyes)), EYES_ONLY), 'all three': (old(named=dict(skin, **hair), manual=two, **eyes), BOTH + EYES_TOO + nothing),
        'brows': (old(named=hair, manual={'hair': True}, hairStyle='none'), HAIR_ONLY.replace('your hair colour', 'your brow colour').replace('your hair,', 'your brows,').replace('the Hair box', 'the Brows box')),
        'eyes confirmed as both have it': (old(**dict(none, samples=dict(photoEyes, eyes=near['agrees']['raw']), eyeName=near['agrees']['id'])), ''),
        'eyes confirmed as the corrected photo has it': (old(**dict(none, samples=photoEyes, eyeName=near['now']['id'])), ''), 'eyes confirmed as neither has it': (old(**dict(none, samples=photoEyes, eyeName=next(x for x in ['brown', 'hazel', 'green', 'blue'] if x not in (near['was']['id'], near['now']['id'])))), ''),
        'no white paper': (old(named=dict(skin, **hair), manual=two, samples=dict(seen, white=None)), ''), 'the correction switched off': (old(named=dict(skin, **hair), manual=two, useWhite=False), ''),
        'everything chosen by name': (old(named=dict(skin, **hair, eyes={'id': 'grey'}), manual=dict(two, eyes=True)), ''), 'a profile made since 1.52': (old(named=dict(skin, **hair), manual=two, photoNote=[]), '')}
    async def one(what, p, want):
        r = await window(p); was = await r.evaluate(SET); t = await r.evaluate(SAYS); await r.context.close(); r = await window(dict(old(**none), samples={k: None for k in seen})); await file(r, dict(p, name='Opened')); u = await r.evaluate(SAYS); now = await r.evaluate(SET); await r.context.close()
        return ([f'{what}: it says {t!r}'] if t != want else []) + ([f'{what}, opened from a file: it says {u!r}'] if u != want else []) + ([f'{what}: something was changed'] if json.loads(was)[1:] != json.loads(now)[1:] or json.loads(now)[0] != p['samples'] else [])
    for what, (p, want) in CASES.items(): bad += await one(what, p, want)
    # what takes it away: closing it, or setting that feature again; an undertone or tone alone keeps the depth or colour, so it stays
    pg = await window(CASES['skin and hair'][0]); await press(pg, '#season button[data-season=summer]'); bad += ['in summer it does not ask about the hair alone'] if await pg.evaluate(SAYS) != HAIR_ONLY else []
    await press(pg, '#season button[data-season=winter]'); await choose(pg, 'skin', '[data-tone=golden]'); await pg.reload(); await settled(pg, 'a reload', skin=False); bad += ['an undertone alone, or a reload, took it away'] if await pg.evaluate(SAYS) != BOTH + nothing else []
    await choose(pg, 'skin', '[data-pick=light]'); bad += ['the depth picked again, it does not ask about the hair alone'] if await pg.evaluate(SAYS) != HAIR_ONLY else []
    await choose(pg, 'hair', '[data-pick=l4]'); bad += ['still asked after both were set again'] if await pg.evaluate(ON) else []; await pg.context.close()
    pg = await window(CASES['eyes only'][0]); await choose(pg, 'eyes', f"[data-pick={near['now']['id']}]"); bad += ['still asked after the eyes were named again'] if await pg.evaluate(ON) else []; await pg.context.close()
    pg = await window(CASES['all three'][0]); was = await pg.evaluate(SET); await press(pg, '#photoAskClose') if await pg.evaluate(ON) else None; gone = [await pg.evaluate(ON)]; await pg.reload(); await settled(pg, 'a reload', skin=False); gone.append(await pg.evaluate(ON)); same = await pg.evaluate(SET) == was
    await file(pg, old(name='Another')); gone.append(await pg.evaluate(ON)); await press(pg, '#clearBtn'); await file(pg, old(name='A third')); gone.append(await pg.evaluate(ON)); await pg.context.close()
    bad += ([f'closed, it came back (at once, after a reload, with an old file, after erasing: {gone})'] if any(gone) else []) + ([] if same else ['closing it changed the profile'])
    r = await window(old(**dict(none, photoNote=[]))); await choose(r, 'skin', '[data-tone=pink]'); await choose(r, 'hair', '[data-tone=ash]'); bad += ['asked after buttons pressed in this version'] if await r.evaluate(ON) or not await r.evaluate("() => !!VAPP.state.named.skin && !!VAPP.state.named.hair") else []; await r.context.close()
    case('the question about colours set before 1.52', bad)
    return errs

# The words beside a colour and the reason they open (1.53), on the invented man of the drawings: a tap or a click opens the
# reason on every tab, whatever the device says of its mouse; the words stand everywhere but under the two headings that say
# the same, where a screen reader still hears them; the colours under Winter and summer open with the keyboard; the two depths
# say which is which; an empty study says how to start. Then the same page with each fault put back must fail (WORDS_BROKEN).
MAN = {'name': 'Invented', 'samples': {'white': '#ebe3d9', 'skin': '#d2a18a', 'hair': '#6a4c39', 'eyes': '#6e818d'}, 'useWhite': True, 'season': 'winter', 'named': {}, 'manual': {}, 'eyeName': 'greyblue', 'hairStyle': 'none'}
WORDS = r"""async () => {
  const V = VAPP, E = VENGINE, ST = VSTUDY, D = VDATA, out = [], bad = (k, t) => out.push(k + ': ' + t), W = () => window.__settle.done('the words');
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], sq = t => (t || '').replace(/\s+/g, ' ').trim(), seen = e => !!e && !!e.offsetParent;
  const say = () => sq($('#whySay').textContent), nameOf = h => D.colours.find(c => c.hex === h).name, n = { swatches: 0, card: 0, moves: 0, dresser: 0 };
  // what must open for a colour, from the modules and not from the page
  const want = h => { const r = ST.reason(E.scoreColour(h, V.analysis), V.analysis), d = ST.doubt(E.scoreColour(h, V.analysis), V.analysis); return { d: d, text: sq(r.lead + ' ' + r.text) }; };
  const boxSays = (box, t) => seen(box) && sq(box.textContent.replace('Do the test', '')).includes(sq(t));
  const narrow = matchMedia('(max-width: 860px)').matches;
  // the study starts empty, and says how to start
  V.showTab('colour'); await W();
  if (V.results.colour.text !== 'The study is empty. Tap a colour to start.') bad('study line', V.results.colour.text);
  for (const view of ['tier', 'family']) {
    $('#palView [data-view=' + view + ']').click(); await W();
    for (const b of $$('#palette .swatch')) {
      const w = want(b.dataset.hex), dw = b.querySelector('.dw'), group = b.closest('.swatches').previousElementSibling, quiet = !!group && (group.textContent === ST.DEP_TEST || group.textContent === ST.DEP_SKIN), t = sq(b.textContent);
      if (!!dw !== (!!w.d && !quiet)) bad('word', b.title + (dw ? ' shows a word it should not' : ' shows no word'));
      if (w.d ? !t.endsWith(', ' + w.d.word) : / it( on)?$/.test(t)) bad('heard', t);
    }
  }
  $('#palView [data-view=tier]').click(); await W();
  if (!$$('#palette .tier-sub').some(p => p.textContent === ST.DEP_TEST) || !$$('#palette .tier-sub').some(p => p.textContent === ST.DEP_SKIN)) bad('word', 'the two groups are not both there: this proves nothing');
  const some = $$('#palette .swatch').filter((b, i) => i % 5 === 0 || want(b.dataset.hex).d);
  for (const b of some) { n.swatches++; const w = want(b.dataset.hex); $('#whySay').textContent = ''; b.click();
    if (!say().includes(w.text)) bad('palette', b.title + ': said ' + JSON.stringify(say()));
    if (narrow ? !boxSays($('#palette .why-in'), w.text) : w.d && !boxSays($('#studyWhy'), w.text)) bad('palette', b.title + ': no reason on the screen');
    if (w.d && (V.results.colour.word !== w.d.word || !V.results.colour.text.includes(ST.reason(E.scoreColour(b.dataset.hex, V.analysis), V.analysis).lead))) bad('bar', b.title + ': ' + JSON.stringify(V.results.colour)); }
  await W();
  $('#palTabs [data-pane=theme]').click(); await W();
  const th = $('.theme-chip[data-why]'); if (!th) bad('theme', 'nothing to keep apart: this proves nothing'); else { const why = th.dataset.why; th.click(); if (!boxSays($('#themeOut .why-in'), why.slice(1))) bad('theme', 'no reason for ' + sq(th.textContent)); }
  $('#palTabs [data-pane=pairs]').click(); await W();
  const pr = $('.pair-lists .pk-meh') || $('.pair-lists .pk-no'); if (!pr) bad('pairs', 'no pair with a reason: this proves nothing'); else { const why = pr.title; pr.click(); await W(); if (!boxSays($('#pairs .why-in'), why)) bad('pairs', 'no reason for ' + sq(pr.textContent)); }
  // the profile card: every colour opens its reason and closes it again
  V.showTab('you'); await W(); const bar = $('#tab-you .sheet-bar'); if (seen(bar)) bar.click();
  $$('#profileCard .cap-btn').forEach(b => b.click());
  const chips = $$('#profileCard .gl-c'); if (chips.some(c => c.tagName !== 'BUTTON')) bad('keyboard', chips.filter(c => c.tagName !== 'BUTTON').length + ' colours of the profile card are not buttons');
  for (const c of chips) { const t = c.dataset.move || want(c.dataset.hex || '#000000').text; c.dataset.move ? n.moves++ : n.card++; c.click();
    if (!boxSays($('#profileCard .why-in'), t)) bad('card', sq(c.textContent) + ': no reason'); c.click(); if ($('#profileCard .why-in')) bad('card', sq(c.textContent) + ': does not close'); }
  if (!n.moves) bad('keyboard', 'nothing moves between winter and summer: this proves nothing');
  for (const c of $$('#profileCard .moves .gl-c')) if (!/^.+, tier \d in winter, tier \d in summer, .+$/.test(c.getAttribute('aria-label') || '')) bad('heard', 'Winter and summer: ' + c.getAttribute('aria-label'));
  // the two depths
  const depth = () => { const d = $$('#profileCard .dim').find(x => /Depth/.test(x.textContent)); return sq(d.querySelector('.dim-head').textContent) + ' | ' + sq(d.nextElementSibling.textContent) + ' | ' + sq(d.nextElementSibling.nextElementSibling.textContent); };
  const a = V.analysis, skin = sq($('#profileCard .nm').textContent).split(',')[0];
  const D1 = (parts, k) => new RegExp('^Depth of the whole face A(light|medium|deep) overall \\(L\\* ' + Math.round(V.analysis.depth) + '\\) \\| ' + (k ? 'Only your skin is set, so this is your skin alone\\.' : 'Your ' + parts + ' together, each counted by its size\\. Your skin alone is ' + skin + ' \\(L\\* ' + Math.round(a.lab.skin[0]) + '\\)\\.') + ' \\| Estimated skin from ');
  const keep = JSON.stringify(V.state), as = async (o, parts, k) => { Object.assign(V.state, JSON.parse(keep), o); V.update(); await W(); if (!D1(parts, k).test(depth())) bad('depth', depth()); };
  await as({}, 'skin, brows and eyes'); await as({ hairStyle: 'short' }, 'skin, hair and eyes');
  await as({ samples: Object.assign({}, V.state.samples, { hair: null, eyes: null }), eyeName: null }, '', true); await as({}, 'skin, brows and eyes');
  // the Dresser: a colour chosen is worn, and its reason opens, with what the rest of the outfit makes of it
  V.showTab('outfit'); await W(); $('.ov-piece[data-k=shirt] .ov-pick').click(); await W();
  if ($('.lib-face') && $('.lib-face').checked) { $('.lib-face').click(); await W(); }
  const lib = '.ov-editor .swatches.lib:not(.mine) .swatch', hexes = ['fit-out', 'fit-care'].map(k => ($$(lib + '.' + k)[0] || { dataset: {} }).dataset.hex).concat($$(lib).filter(b => !b.querySelector('.dw')).slice(0, 1).map(b => b.dataset.hex), $$(lib).filter(b => b.textContent.endsWith('try it on')).slice(0, 2).map(b => b.dataset.hex), $$(lib).filter(b => b.textContent.endsWith('test it')).slice(0, 2).map(b => b.dataset.hex));
  if (hexes.some(h => !h)) bad('dresser', 'no colour that breaks and one that bends a rule: this proves nothing');
  for (const h of hexes.filter(Boolean)) { n.dresser++; const b = $$(lib).find(x => x.dataset.hex === h), cls = b.className, why = /fit-/.test(cls) ? E.fitFor(VWARD.engineOutfit(), V.analysis, 'shirt').byHex[h.toLowerCase()].why : ''; $('#whySay').textContent = ''; b.click(); await W();
    const box = $('.ov-editor .why-in'); if (V.state.outfit.shirt.hex !== h) bad('dresser', nameOf(h) + ' is not worn'); if (!boxSays(box, want(h).text) || !say().includes(want(h).text)) bad('dresser', nameOf(h) + ': no reason'); if (why && !boxSays(box, why)) bad('dresser', nameOf(h) + ': not why it would ' + (/out/.test(cls) ? 'break' : 'bend') + ' a rule');
    // the marks in the list are each colour's own, whatever the piece worn is marked with
    const mark = e => { const c = getComputedStyle(e, '::before').content; return c === 'none' || c === 'normal' ? '' : c.replace(/"/g, ''); }, piece = $('.ov-piece[data-k=shirt]');
    if (/ st-(out|care)/.test(piece.className)) n.marked = (n.marked || 0) + 1;
    const off = $$('.ov-editor .swatch').filter(x => mark(x.querySelector('.chip')) !== (x.classList.contains('fit-care') && !x.closest('.lib-group') ? '!' : ''));   // in the library its group says it (1.55)
    if (off.length) bad('marks', 'with ' + nameOf(h) + ' worn, ' + off.length + ' colours carry a mark that is not theirs, such as ' + mark(off[0].querySelector('.chip')) + ' on ' + off[0].title);
    const at = V.analysis, d = want(h).d, row = $('.ov-piece[data-k=shirt] .g-text .dw'); if (!!row !== !!d) bad('word', 'the shirt\'s row, ' + nameOf(h)); }
  if (!(n.marked > 1)) bad('marks', 'no shirt that breaks and one that bends a rule was worn: this proves nothing');
  // on a closed tile that carries a word, nothing in the corner covers the text (the trousers' tag on a phone, 4 px since before 1.53, is in verify/REGISTER-PENDING.md)
  const shut = () => { const b = $('.ov-piece.open .ov-pick'); if (b) b.click(); }; shut(); await W();
  if (!$('.ov-piece[data-k=shirt] .dw')) bad('tile', 'no word on the shirt: this proves nothing');
  $$('.ov-piece').filter(el => el.querySelector('.dw')).forEach(el => { const box = [...el.querySelectorAll('.g-pill > *')].map(x => x.getBoundingClientRect()), r = document.createRange(), t = document.createTreeWalker(el.querySelector('.g-text'), NodeFilter.SHOW_TEXT);
    while (t.nextNode()) { r.selectNodeContents(t.currentNode); if ([...r.getClientRects()].some(p => box.some(q => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1))) bad('tile', el.dataset.k + ': the corner covers ' + sq(t.currentNode.nodeValue)); } });
  $('.ov-piece[data-k=shirt] .ov-pick').click(); await W();
  // Do the test leads to it
  const go = $('.ov-editor [data-totest]') || $('[data-totest]'); if (!go) bad('test link', 'none: this proves nothing'); else { const id = go.dataset.totest; go.click(); await W(); if (V.activeTab !== 'you' || document.activeElement !== document.getElementById(id) || !seen(document.getElementById(id))) bad('test link', 'does not lead to ' + id); }
  // no text asks for a mouse
  ['you', 'colour', 'outfit', 'proportion', 'how'].forEach(t => V.showTab(t));
  const mouse = []; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const p = walk.currentNode.parentElement; if (p.closest('script,style')) continue; const m = walk.currentNode.nodeValue.match(/.{0,30}\b([Hh]over|[Pp]oint(ing|ed)? (at|for) (a|an|any|it|one|them|the)\b).{0,30}/); if (m) mouse.push(m[0]); }
  mouse.forEach(t => bad('mouse words', t));
  return { out: out, n: n, hover: matchMedia('(hover: hover)').matches };
}"""
# each fault put back, in a file as the page loads it, and the kind of problem that must show
WORDS_BROKEN = [
    ('a reason only for a screen with no mouse', 'js/ui/core.js', 'V.openReason = function (el, html, root, quiet) {', 'V.openReason = function (el, html, root, quiet) { if (!V.touch) return;', 'card'),
    ('Winter and summer without buttons', 'js/ui/you.js', """return '<button type="button" class="gl-c' + (i >= CAP""", """return '<span class="gl-c' + (i >= CAP""", 'keyboard'),
    ('the words repeated under the two headings', 'js/ui/core.js', 'heard ? \'<span class="sr-only">, \'', 'false ? \'<span class="sr-only">, \'', 'word'),
    ('the words not heard under them', 'js/ui/core.js', 'heard ? \'<span class="sr-only">, \' + d.word + \'</span>\'', "heard ? ''", 'heard'),
    ('the Dresser wears the colour and says nothing', 'js/ui/dresser-editor.js', 'if (chosen && chosen.k === k &&', 'if (false && chosen.k === k &&', 'dresser'),
    ('the word in the corner of a tile, over its text', 'js/ui/dresser.js', "const pill = on ? tt(t) : ''", "const pill = on ? tt(t) + doubtWord(VP.mean(x.hex, x.pat), p.key) : ''", 'tile'),
    ('the worn piece\'s ✕ on every colour of its list, as until 1.53', 'css/valet.css', '.ov-piece.st-out .ov-pick > .chip::before', '.ov-piece.st-out .chip::before', 'marks'),
    ('and its !', 'css/valet.css', '.ov-piece.st-care .ov-pick > .chip::before', '.ov-piece.st-care .chip::before', 'marks'),
    ('one depth not told from the other', 'js/ui/you.js', "'Depth of the whole face <span", "'Depth <span", 'depth'),
    ('the study line of 1.52', 'js/ui/palette.js', "filled().length ? pl.label + ' is empty.' : 'The study is empty. Tap a colour to start.'", "pl.label + ' is empty.'", 'study line'),
    ('a text that asks for a mouse', 'js/ui/you.js', "; tap or click a colour for the full reason", "; hover a colour for the full reason", 'mouse words'),
]
# The message a tap on a piece of the Dresser shows on a touch screen, over the page (js/ui/mobile.js): gone, or about what is worn
# now, straight after the next tap, whatever it changes. Real taps. TIP_BROKEN: the faults put back.
TIP = """() => { const t = document.querySelector('.tip-toast'), text = t && !t.hidden && t.classList.contains('on') ? t.textContent : '';
  return { on: !!text, left: t ? t.textContent : '', now: [...document.querySelectorAll('.ov-piece[title]')].some(e => e.title === text) }; }"""
TIP_PICK = """() => { const f = VENGINE.fitFor(VWARD.engineOutfit(), VAPP.analysis, 'shirt').byHex, of = s => VDATA.colours.filter(c => f[c.hex.toLowerCase()].state === s).map(c => c.hex); return [of('out').find(h => f[h.toLowerCase()].id === 'face'), of('ok')[0], of('care')[0]]; }"""
TIP_BROKEN = [
    ('the message stays through the next tap', "document.addEventListener(what, closeTip, true)", "void what"),
    ('a changed piece read as it was', "if (el && !document.contains(el)) {", "if (false) {"),
]
async def message(browser, change=None):
    c = await browser.new_context(**VIEWS[1][1]); pg = await c.new_page(); bad = []; n = 0
    if change: await pg.route('**/js/ui/mobile.js*', lambda r: r.fulfill(content_type='text/javascript', body=(INDEX.parent / 'js/ui/mobile.js').read_text().replace(*change)))
    await pg.add_init_script("Object.defineProperty(window, 'Worker', { value: undefined }); if (!localStorage.length) { localStorage.setItem('valet.welcome.v1', '1'); localStorage.setItem('valet.start.v1', '1'); localStorage.setItem('valet.profile.v1', " + json.dumps(json.dumps(MAN)) + "); }")
    await arm(pg); await pg.goto(serve(INDEX.parent) + '#outfit'); await settled(pg, 'the Dresser', skin=False)
    async def tap(sel):
        await pg.evaluate("s => { const e = document.querySelector(s), g = e && e.closest('.lib-group'); if (g && !g.open) g.querySelector('summary').click(); }", sel) if sel.startswith('.ov-editor .swatches') else None   # its group may be folded (1.55)
        await pg.locator(sel).first.tap(timeout=8000); await settled(pg, sel, skin=False)
    async def wear(slot, hexa):   # the piece in this colour, closed, and its message shown by a tap
        await pg.evaluate("([k, h]) => { const p = VAPP.state.outfit[k]; p.on = true; p.hex = h; VAPP.update(); const o = document.querySelector('.ov-piece.open .ov-pick'); if (o) o.click(); }", [slot, hexa]); await settled(pg, 'wearing it', skin=False)
        await tap(f'.ov-piece[data-k={slot}] .g-name'); t = await pg.evaluate(TIP)
        if not (t['on'] and t['now']): bad.append(f'a tap on the {slot} shows no message about it: this proves nothing')
    out, ok, care = await pg.evaluate(TIP_PICK); navy = await pg.evaluate("VAPP.state.outfit.jacket.hex"); lib = '.ov-editor .swatches.lib:not(.mine) .swatch[data-hex="%s"]'
    async def then(what, slot, hexa, sel, gone):
        nonlocal n; n += 1; await wear(slot, hexa); await tap(sel); t = await pg.evaluate(TIP)
        if t['on'] and not t['now']: bad.append(f"{what}: the message still says \"{t['left'][:70]}\"")
        if gone and (t['on'] or t['left']): bad.append(f"{what}: the message is still there")
    # the list opens with every colour, whatever the tier
    await tap('.ov-piece[data-k=shirt] .g-name'); await pg.evaluate("() => { const f = document.querySelector('.lib-face'); if (f && f.checked) f.click(); }"); await settled(pg, 'every colour', skin=False)
    await then('a colour that works chosen', 'shirt', out, lib % ok, True)
    await then('another colour that bends a rule chosen', 'shirt', out, lib % care, True)
    await then('Swap for, in the verdict', 'shirt', out, '.ov-clash button', True)
    await then('another piece opened', 'shirt', out, '.ov-piece[data-k=trousers] .g-name', False)
    await then('the piece taken off', 'jacket', await pg.evaluate("() => { const f = VENGINE.fitFor(VWARD.engineOutfit(), VAPP.analysis, 'jacket').byHex; return VDATA.colours.find(c => f[c.hex.toLowerCase()].state === 'out').hex; }"), '.ov-piece[data-k=jacket] .ov-on', True)
    await pg.evaluate("h => { const p = VAPP.state.outfit.jacket; p.on = true; p.hex = h; VAPP.update(); }", navy); await settled(pg, 'the jacket back', skin=False)
    await then('Choose the best colours', 'shirt', out, '#ovComplete', True)
    await then('another tab', 'shirt', out, '.tabs [data-tab=colour]', True)
    if await pg.evaluate("matchMedia('(hover: hover)').matches"): bad.append('this window has a mouse: this proves nothing')
    await c.close(); return bad, n

async def words(browser, ctx):
    errs = []; page = serve(INDEX.parent)
    async def ask(view, change=None):
        c = await browser.new_context(**view); pg = await c.new_page()
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)) if not change else None)
        if change:
            f, a, b = change; body = (INDEX.parent / f).read_text().replace(a, b)
            await pg.route('**/' + f + '*', lambda r: r.fulfill(content_type='text/css' if f.endswith('.css') else 'text/javascript', body=body))
        # with no background skin check (as for a page opened from a file), which would change the palette half way through
        await pg.add_init_script("Object.defineProperty(window, 'Worker', { value: undefined }); if (!localStorage.length) { localStorage.setItem('valet.welcome.v1', '1'); localStorage.setItem('valet.start.v1', '1'); localStorage.setItem('valet.profile.v1', " + json.dumps(json.dumps(MAN)) + "); }")
        await arm(pg); await pg.goto(page + '#colour'); await settled(pg, 'opening the page', skin=False)
        r = await pg.evaluate(WORDS); bad = r['out']
        # with the keyboard itself: Tab reaches a colour under Winter and summer, Enter and Space open and close its reason
        await pg.evaluate("VAPP.showTab('you')"); await settled(pg, 'the profile card', skin=False)
        await pg.evaluate("() => { const b = document.querySelector('#tab-you .sheet-bar'); if (b.offsetParent && b.getAttribute('aria-expanded') !== 'true') b.click(); const f = document.querySelector('#profileCard .moves'); f.tabIndex = -1; f.focus(); }")
        await pg.keyboard.press('Tab'); at = "() => { const e = document.activeElement; return !!e.closest('.moves') && e.matches('.gl-c'); }"
        if not await pg.evaluate(at): bad.append('keyboard: Tab does not reach the colours under Winter and summer')
        else:
            shown = "() => !!document.querySelector('#profileCard .moves .why-in') && document.activeElement.getAttribute('aria-expanded') === 'true'"; got = []
            for key in ['Enter', 'Space', 'Space', 'Enter']: await pg.keyboard.press(key); got.append(await pg.evaluate(shown))
            if got != [True, False, True, False]: bad.append(f'keyboard: Enter, Space, Space, Enter gave {got}')
        await c.close(); return r
    def case(what, bad): part(f'The words beside a colour: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'The words beside a colour, {what}: {b}' for b in bad[:12])
    lost = [w for w, f, a, b, kind in WORDS_BROKEN if (INDEX.parent / f).read_text().count(a) != 1]
    room = asyncio.Semaphore(5)   # windows side by side: each works out its own page
    async def one(*of):
        async with room: return await ask(*of)
    jobs = await asyncio.gather(*[one(view) for name, view in VIEWS], *[one(VIEWS[0][1], (f, a, b)) for w, f, a, b, kind in ([] if lost else WORDS_BROKEN)])
    for (name, view), hover, r in zip(VIEWS, [True, False], jobs):
        bad = r['out'] + ([] if r['hover'] == hover else [f"this window says hover {r['hover']}: this proves nothing"])
        case(f"{name}, {r['n']['swatches']} colours of the Palette, {r['n']['card'] + r['n']['moves']} of the profile card and {r['n']['dresser']} of the Dresser opened", bad)
    bad = [f'mutation check: nothing to change for {w}' for w in lost]
    for (w, f, a, b, kind), r in zip(WORDS_BROKEN, jobs[2:]):
        got = r['out']
        if not any(x.startswith(kind + ':') for x in got): bad.append(f'mutation check: {w} is not caught ({got[:3]})')
    case(f'{len(WORDS_BROKEN)} faults put back are caught', bad)
    src = (INDEX.parent / 'js/ui/mobile.js').read_text(); (bad, n), *broken = await asyncio.gather(message(browser), *[message(browser, (a, b)) for w, a, b in TIP_BROKEN])
    bad += [f'mutation check: {w} is not caught' for (w, a, b), (got, _) in zip(TIP_BROKEN, broken) if src.count(a) != 1 or not any('proves nothing' not in x for x in got)]
    case(f'on touch, the message about a piece after {n} kinds of change, {len(TIP_BROKEN)} faults put back', bad)
    return errs

# The colours the Dresser offers (1.54): with ten outfits worn by the invented man (shirt, jacket, trousers, tie), "Swap for" and
# "… as trousers instead" in the verdict and "Suggested for this outfit" in the editor hold what js/dress.js and js/suggest.js say
# (tests/offers.js checks those by trying every colour), and none breaks a rule another colour would keep. Then the page of 1.53,
# one place at a time, must fail.
OFFERS = r"""async () => {
  const V = VAPP, E = VENGINE, X = VDRESS, out = [], W = () => window.__settle.done('the colours offered'), $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const n = { swap: 0, none: 0, lower: 0, nolower: 0, sug: 0 }, hex = x => VDATA.colours.find(c => c.name === x).hex;
  V.showTab('outfit'); await W();
  for (const wear of ['Tomato, Navy, Mid grey', 'Cobalt, Navy, Khaki', 'Cream, Navy, Mid grey', 'Camel, French blue, Rose, Light blue', 'Sage, Saffron, Burgundy, Orange', 'Greige, Olive, Emerald, Cream', 'Dusty pink, Emerald, Cobalt, Ochre', 'Apricot, Rust, French blue, Tomato', 'Midnight, Saffron, Claret, Écru', 'Royal blue, Orange, Duck egg, Salmon']) {
    const [s, j, t, tie] = wear.split(', '), o = V.state.outfit; o.jacket.on = true; o.tie.on = !!tie; o.shirt.hex = hex(s); o.jacket.hex = hex(j); o.trousers.hex = hex(t); if (tie) o.tie.hex = hex(tie); V.update(); await W();
    const eo = VWARD.engineOutfit(), a = V.analysis, cl = E.skinClashes(eo, a, E.checkOutfit(eo, a)), at = wear + ': ';
    cl.forEach((c, i) => {
      const li = $$('.ov-clash li')[i], b = li.querySelector('[data-act=swap]'), l = li.querySelector('[data-act=lower]'), f = E.fitFor(eo, a, c.slot), want = X.offerFor(eo, a, c.slot);
      if ((b ? b.dataset.hex : null) !== (want ? want.hex : null)) out.push('swap: ' + at + 'the ' + c.slot + ' is offered ' + (b ? b.textContent : 'nothing') + ', not ' + (want ? want.name : 'nothing'));
      if (b && f.judge(b.dataset.hex, '').state !== 'ok' && f.n.ok) out.push('swap: ' + at + b.textContent + ' does not work, and another colour does');
      b ? n.swap++ : n.none++;
      if (c.kind === 'small' || c.slot === 'trousers' || c.patterned) return;
      const w = X.lowerFor(eo, a, c.slot); l ? n.lower++ : n.nolower++;
      if ((l ? l.dataset.hex : null) !== (w ? w.hex : null)) out.push('lower: ' + at + 'as trousers gives the ' + c.slot + ' ' + (l ? l.dataset.hex : 'nothing') + ', not ' + (w ? w.name : 'nothing'));
    });
    for (const k of ['shirt', 'jacket']) {
      const p = $('.ov-piece[data-k=' + k + ']'); if (!p.classList.contains('open')) { p.querySelector('.ov-pick').click(); await W(); }
      const f = E.fitFor(eo, a, k), got = $$('.sug-row .sug').map(b => b.dataset.hex), want = E.suggest(eo, a, k, 8, q => f.judge(q.hex, q.name).state !== 'out').map(q => q.hex); n.sug += got.length;
      if (got.join() !== want.join()) out.push('editor: ' + at + got.length + ' suggested for the ' + k + ', not ' + want.length);
      if (got.some(h => f.judge(h, '').state === 'out')) out.push('editor: ' + at + 'suggests a colour that breaks a rule');
    }
  }
  // a contrast collar (1.58): the button gives it another colour, the shirt keeps its own, nothing is offered as trousers, and Undo brings it back
  { const o = V.state.outfit; o.tie.on = false; o.jacket.on = true; o.jacket.hex = hex('Mid grey'); o.trousers.hex = hex('Navy');
    for (const wear of ['White, Orange', 'Sky blue, Tomato', 'Navy, Orange']) {
      const [s, k] = wear.split(', '), at = 'collar: ' + wear + ' collar: '; o.shirt.kind = 'shirt'; o.shirt.hex = hex(s); o.shirt.collarHex = hex(k); V.update(); await W();
      const at0 = JSON.stringify(V.state.outfit.shirt), eo = VWARD.engineOutfit(), cl = E.skinClashes(eo, V.analysis, E.checkOutfit(eo, V.analysis)), i = cl.findIndex(c => c.collar), want = X.collarFor(eo, V.analysis), li = $$('.ov-clash li')[i];
      if (i < 0) { out.push(at + 'does not clash, so this proves nothing'); continue; }
      const b = li.querySelector('[data-act=swap]'); if (li.querySelector('[data-act=lower]')) out.push(at + 'the collar is offered as trousers');
      if ((b ? b.dataset.hex : null) !== (want ? want.hex : null)) { out.push(at + 'offered ' + (b ? b.textContent : 'nothing') + ', not ' + (want ? want.name : 'nothing')); continue; }
      if (!b) continue; n.collar = (n.collar || 0) + 1; b.click(); await W();
      const x = V.state.outfit.shirt, e2 = VWARD.engineOutfit();
      if (x.hex !== hex(s)) out.push(at + 'the shirt changed too');
      if ((x.collarHex || x.hex).toLowerCase() !== want.hex.toLowerCase() || want.own && x.collarHex) out.push(at + 'the collar is ' + x.collarHex + ', not ' + want.name);
      if (E.skinClashes(e2, V.analysis, E.checkOutfit(e2, V.analysis)).some(c => c.collar)) out.push(at + 'still clashes after ' + b.textContent);
      $('#ovUndo').click(); await W(); if (JSON.stringify(V.state.outfit.shirt) !== at0) out.push(at + 'Undo does not bring it back');
    }
  }
  // the light-dark step under a contrast collar (1.59): the button beside it changes the collar, never the shirt, and the step is mended
  { const o = V.state.outfit; o.tie.on = false; o.jacket.on = true;
    for (const wear of ['Navy, White', 'Mid grey, Sky blue', 'Charcoal, White']) {
      const [k, s] = wear.split(', '), at = 'step: ' + k + ' collar and jacket, ' + s + ' shirt: '; o.shirt.kind = 'shirt'; o.shirt.hex = hex(s); o.shirt.collarHex = hex(k); o.jacket.hex = hex(k); V.update(); await W();
      const low = () => E.checkOutfit(VWARD.engineOutfit(), V.analysis).find(c => c.id === 'step' && c.score < 0.85), st = low(); if (!st) { out.push(at + 'the step is not held against it, so this proves nothing'); continue; }
      const want = X.collarFor(VWARD.engineOutfit(), V.analysis, 'step'), li = $$('#tab-outfit li').find(l => /^Light-dark step/.test((l.querySelector('.ck-text') || l).textContent.trim()) || l.textContent.includes(st.text.slice(0, 60)));
      const b = li && [...li.querySelectorAll('[data-c][data-f]')].find(b => / collar$|own colour$| shirt$/.test(b.textContent.trim()));
      if (!!b !== !!want) { out.push(at + (b ? 'offers ' + b.textContent.trim() : li ? 'offers no collar' : 'the check is not on the page')); continue; }
      if (!b) continue; n.step = (n.step || 0) + 1; b.click(); await W();
      if (V.state.outfit.shirt.hex !== hex(s)) out.push(at + b.textContent.trim() + ' changed the shirt');
      if (low()) out.push(at + 'the step is as it was after ' + b.textContent.trim());
    }
  }
  // More colours (1.59): beside a clashing collar it opens the editor at the collar's colours, beside a clashing shirt at the top of the piece
  { const o = V.state.outfit, seen = e => { const r = e.getBoundingClientRect(), q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !!q && (q === e || e.contains(q)); };
    o.jacket.hex = hex('Mid grey'); o.trousers.hex = hex('Navy');
    for (const [s, k] of [['White', 'Orange'], ['Tomato', '']]) {
      const at = 'more: ' + s + ' shirt' + (k ? ', ' + k + ' collar: ' : ': '); o.shirt.hex = hex(s); if (k) o.shirt.collarHex = hex(k); else delete o.shirt.collarHex; V.update(); await W();
      if ($('.ov-piece.open')) { $('.ov-piece.open .ov-pick').click(); await W(); }
      const eo = VWARD.engineOutfit(), i = E.skinClashes(eo, V.analysis, E.checkOutfit(eo, V.analysis)).findIndex(c => c.slot === 'shirt' && c.collar === !!k), b = i < 0 ? null : $$('.ov-clash li')[i].querySelector('[data-act=open]');
      if (!b) { out.push(at + 'no button, so this proves nothing'); continue; }
      b.focus(); b.click(); await W();
      const p = $('.ov-piece[data-k=shirt]'), any = p.querySelector('.collar-any'), row = any && any.closest('.kind-row'), there = () => k ? !!row && seen(any) && row.contains(document.activeElement) : Math.abs(p.getBoundingClientRect().top) < 90;
      for (let t = 0; t < 150 && !there(); t++) await window.__settle.sleep(40);
      if (!p.classList.contains('open')) out.push(at + 'the editor did not open');
      if (!there()) out.push(at + (k ? 'the collar\'s colours are at ' + Math.round(any.getBoundingClientRect().top) + ' px of ' + innerHeight + ', with the keyboard on ' + (document.activeElement.className || document.activeElement.tagName) : 'the piece is at ' + Math.round(p.getBoundingClientRect().top) + ' px')); else n.more = (n.more || 0) + 1;
    }
  }
  // a collar in the shirt's own colour goes with the shirt (1.60), by each way to choose it; a contrast collar stays, also by way of a shirt of its colour
  { const o = V.state.outfit, white = hex('White'), sh = () => V.state.outfit.shirt, pickShirt = async h => { $('.ov-editor .swatch[data-hex="' + h + '" i]').click(); await W(); };
    const editor = async () => { if (!$('.ov-piece[data-k=shirt]').classList.contains('open')) { $('.ov-piece[data-k=shirt] .ov-pick').click(); await W(); } };
    const ways = { 'the White button': async () => $('.collar-col[data-ccol="#f7f6f2"]').click(), 'any colour': async () => { const c = $('.collar-any'); c.value = sh().hex; c.dispatchEvent(new Event('change')); } };
    for (const [w, go] of Object.entries(ways)) {
      const at = 'follow: ' + w + ': '; o.tie.on = false; o.jacket.on = true; o.jacket.hex = hex('Cream'); o.shirt.hex = white; delete o.shirt.collarHex; V.update(); await W(); await editor(); await go(); await W();
      if (!/shirt's own colour/.test(($('.ov-note') || {}).textContent)) out.push(at + 'it is not said that the collar is in the shirt\'s own colour');
      const low = () => E.checkOutfit(VWARD.engineOutfit(), V.analysis).find(c => c.id === 'step' && c.score < 0.85), li = low() && $$('#tab-outfit li').find(l => l.textContent.includes(low().text.slice(0, 60))), b = li && [...li.querySelectorAll('[data-c][data-f]')].find(b => / shirt$/.test(b.textContent.trim()));
      if (!b) { out.push(at + 'no shirt offered under the step, so this proves nothing'); continue; }
      const t = b.textContent.trim(); b.click(); await W(); n.follow = (n.follow || 0) + 1;
      if (sh().hex.toLowerCase() === white) out.push(at + t + ' did not change the shirt');
      if (sh().collarHex) out.push(at + 'the collar stays ' + sh().collarHex + ' after ' + t);
      if (low()) out.push(at + 'the step is as it was after ' + t);
    }
    // a contrast collar, the shirt changed to its colour and on
    { o.shirt.hex = hex('Sky blue'); delete o.shirt.collarHex; V.update(); await W(); await editor(); await ways['the White button'](); await W(); const was = sh().collarHex; await pickShirt(white); await pickShirt(hex('Navy'));
      if (!was || sh().collarHex !== was || sh().hex !== hex('Navy')) out.push('stays: a white collar on a sky blue shirt is ' + sh().collarHex + ' after a white and a navy shirt'); else n.stays = 1; }
    // the form in My garments: saved, and then its colour changed
    { const at = 'garment: ', set = async (k, h) => { const e = $('#clEdit [data-col=' + k + ']'); e.value = h; e.dispatchEvent(new Event('change')); await W(); }, find = h => [...$('#clEdit [data-col=hex]').options].find(q => q.value.toLowerCase() === h.toLowerCase()).value;
      $('.dr-views [data-view=garments]').click(); await W(); const add = $('#clAdd') || $$('[data-gadd], #tab-outfit button').find(b => /add a garment/i.test(b.textContent)); add.click(); await W();
      const slot = $('#clEdit [data-f=slot]'); slot.value = 'shirt'; slot.dispatchEvent(new Event('change')); await W(); await set('hex', find(white)); await set('collar', find(white)); await set('hex', find(hex('Navy')));
      const c = $('#clEdit [data-col=collar]').value; if (c) out.push(at + 'the collar stays ' + c); 
      await set('collar', find(white)); await set('hex', find(white)); await set('hex', find(hex('Navy'))); const d = $('#clEdit [data-col=collar]').value; if (d.toLowerCase() !== white) out.push(at + 'a white collar given to a navy shirt is ' + (d || 'gone')); n.form = 1;
      $('#clEdit [data-ecancel]').click(); await W(); $('.dr-views [data-view=outfit]').click(); await W(); }
  }
  if (!n.swap || !n.none || !n.lower || !n.sug || !n.collar || !n.step || (n.more !== 2 || n.follow !== 2 || !n.stays || !n.form) && !out.length) out.push('nothing offered: this proves nothing');
  return { out, n };
}"""
OFFERS_BROKEN = [
    ('Swap for without asking whether it fits, as until 1.53', 'js/ui/dresser.js', 'X.offerFor(o, a, c.slot, fitOf(c.slot, a, o))', 'E.suggest(o, a, c.slot, 1)[0]', 'swap'),
    ('a body colour for a clashing collar, as until 1.57', 'js/ui/dresser.js', 'c.collar ? X.collarFor(o, a) : X.offerFor', 'X.offerFor', 'collar'),
    ('the collar\'s colour given to the shirt', 'js/ui/dresser.js', "if (act === 'swap' && c.collar) {", "if (act === 'swap' && false) {", 'collar'),
    ('a clashing collar offered as trousers, as until 1.57', 'js/ui/dresser.js', "lower = !c.collar && c.kind", "lower = c.kind", 'collar'),
    ('a body colour for the light-dark step, as until 1.58', 'js/dress.js', "const step = c.id === 'step'", "const step = false && c.id === 'step'", 'step'),
    ('More colours beside a collar opening at the shirt, as until 1.58', 'js/ui/dresser.js', 'openAt(c.slot, c.collar);', 'openAt(c.slot, false);', 'more'),
    ('More colours beside a collar without the keyboard', 'js/ui/dresser.js', "any).focus({ preventScroll: true });", "any);", 'more'),
    ('White on a white shirt kept as a colour of its own, as until 1.59', 'js/ui/dresser-editor.js', "const other = G.setCollar(DR.piece(k), b.dataset.ccol);", "const other = !!b.dataset.ccol; if (other) DR.piece(k).collarHex = b.dataset.ccol; else delete DR.piece(k).collarHex;", 'follow'),
    ('any colour, the same', 'js/ui/dresser-editor.js', "const other = G.setCollar(DR.piece(k), cany.value);", "const other = true; DR.piece(k).collarHex = cany.value;", 'follow'),
    ('the form in My garments, the same', 'js/ui/closet.js', "G.setCollar(e.piece, hex);", "e.piece.collarHex = hex;", 'garment'),
    ('a contrast collar dropped when the shirt takes its colour', 'js/ui/dresser-editor.js', "DR.snapshot(); DR.piece(k).hex = hex;", "DR.snapshot(); DR.piece(k).hex = hex; G.setCollar(DR.piece(k), DR.piece(k).collarHex);", 'stays'),
    ('as trousers with the colour chosen for the old ones, as until 1.53', 'js/ui/dresser.js', '? X.lowerFor(o, a, c.slot) : null', '? best : null', 'lower'),
    ('fourteen suggestions cut before the fit, as until 1.53', 'js/ui/dresser-editor.js', "E.suggest(DR.engineOutfit(), a, k, 8, function (q) { q.j = fitS.judge(q.hex, q.name); return q.j.state !== 'out'; })", "E.suggest(DR.engineOutfit(), a, k, 14).map(function (q) { return Object.assign(q, { j: fitS.judge(q.hex, q.name) }); }).filter(function (q) { return q.j.state !== 'out'; }).slice(0, 8)", 'editor'),
]
async def offers(browser, ctx):
    errs = []; page = serve(INDEX.parent)
    async def ask(view, change=None):
        c = await browser.new_context(**view); pg = await c.new_page()
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)) if not change else None)
        if change:
            f, a, b = change; body = (INDEX.parent / f).read_text().replace(a, b)
            await pg.route('**/' + f + '*', lambda r: r.fulfill(content_type='text/javascript', body=body))
        await pg.add_init_script("Object.defineProperty(window, 'Worker', { value: undefined }); if (!localStorage.length) { localStorage.setItem('valet.welcome.v1', '1'); localStorage.setItem('valet.start.v1', '1'); localStorage.setItem('valet.profile.v1', " + json.dumps(json.dumps(MAN)) + "); }")
        await arm(pg); await pg.goto(page + '#outfit'); await settled(pg, 'the Dresser', skin=False); r = await pg.evaluate(OFFERS); await c.close(); return r
    def case(what, bad): part(f'The colours offered: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'The colours offered, {what}: {b}' for b in bad[:12])
    lost = [w for w, f, a, b, kind in OFFERS_BROKEN if (INDEX.parent / f).read_text().count(a) != 1]
    jobs = await asyncio.gather(*[ask(view) for name, view in VIEWS], *[ask(VIEWS[0][1], (f, a, b)) for w, f, a, b, kind in ([] if lost else OFFERS_BROKEN)])
    for (name, view), r in zip(VIEWS, jobs): case(f"{name}, {r['n']['swap']} to swap for ({r['n']['none']} none), {r['n'].get('collar', 0)} for a collar, {r['n'].get('step', 0)} for a step at the collar, {r['n'].get('more', 0)} opened, {r['n'].get('follow', 0)} collars gone with the shirt, {r['n']['lower']} as trousers ({r['n']['nolower']} none), {r['n']['sug']} suggested", r['out'])
    bad = [f'mutation check: nothing to change for {w}' for w in lost]
    for (w, f, a, b, kind), r in zip(OFFERS_BROKEN, jobs[2:]):
        if not any(x.startswith(kind + ':') for x in r['out']): bad.append(f"mutation check: {w} is not caught ({r['out'][:2]})")
    case(f'{len(OFFERS_BROKEN)} faults put back are caught', bad)
    return errs

# The colour list by reason (1.55), on the page, wide and phone: Works here and the group of the colour worn are open, the rest folded
# with their names and counts; a tap or click and the keyboard open them, and one opened by hand stays open when a colour is chosen;
# no colour moves when another is chosen; the words and the groups are js/dress.js's; the way to the reason is said once; Any colour is
# no further than a screen from the head of the list, however many groups are open two at a time, and its link leads to it.
SORTED = r"""() => { const E = VENGINE, f = E.fitFor(VWARD.engineOutfit(), VAPP.analysis, 'shirt'), out = [], want = VDRESS.byReason(f, VDATA.colours), gs = [...document.querySelectorAll('.ov-editor .lib-group')], worn = VAPP.state.outfit.shirt.hex.toLowerCase();
  const got = gs.map(g => ({ id: g.dataset.g, head: g.querySelector('summary').textContent, open: g.open, hexes: [...g.querySelectorAll('.swatch')].map(b => b.dataset.hex) }));
  if (JSON.stringify(got.map(g => [g.id, g.head, g.hexes])) !== JSON.stringify(want.map(g => [g.id, g.title + ' ' + g.colours.length, g.colours.map(c => c.hex)]))) out.push('groups: not what the engine says: ' + got.map(g => g.head).join(', '));
  const ed = document.querySelector('.ov-editor .ed-body'), lib = document.querySelector('.lib-bar').innerText, n = (lib.match(/[Tt]ap or click/g) || []).length; if (n !== 1) out.push('said once: "tap or click" ' + n + ' times over the list');
  if (gs.some(g => g.open && g.querySelector('.swatches') && g.querySelector('.swatches').getBoundingClientRect().height > 300)) out.push('any colour: a group pushes it away');
  return { out, places: got.map(g => g.id + g.hexes.join()).join(), open: got.filter(g => g.open).map(g => g.id), folded: got.filter(g => !g.open).map(g => g.id), of: (got.find(g => g.hexes.some(h => h.toLowerCase() === worn)) || {}).id, far: Math.round(document.querySelector('.any-h').getBoundingClientRect().top - document.querySelector('.lib-fitsum').getBoundingClientRect().top) }; }"""
SORTED_BROKEN = [
    ('the group of the colour worn left folded', 'js/ui/dresser-editor.js', "g.id === 'ok' || worn || opened[g.id]", "g.id === 'ok' || opened[g.id]", 'worn'),
    ('every group open', 'js/ui/dresser-editor.js', "g.id === 'ok' || worn || opened[g.id] || DR.filter.q ? ' open' : ''", "true ? ' open' : ''", 'folded'),
    ('a group opened by hand folds up again', 'js/ui/dresser-editor.js', "opened[g.dataset.g] = !g.open;", "", 'kept'),
    ('the colour worn moved to the front', 'js/ui/dresser-editor.js', "const cs = g.colours.filter(function (c) { return shown[c.hex]; });", "const cs = g.colours.filter(function (c) { return shown[c.hex]; }).sort(function (p, q) { return (q.hex === hex ? 1 : 0) - (p.hex === hex ? 1 : 0); });", 'groups'),
    ('the way to the reason said twice, as until 1.54', 'js/ui/dresser-editor.js', "return window.VAPP.doubtOf(c.hex); }), !!fit)", "return window.VAPP.doubtOf(c.hex); }))", 'said once'),
    ('groups that do not scroll', 'css/valet.css', '.swatches.lib { max-height: 290px;', '.swatches.lib { max-height: none;', 'any colour'),
]
async def by_reason(browser, ctx):
    errs = []; page = serve(INDEX.parent)
    async def ask(name, view, change=None):
        c = await browser.new_context(**view); pg = await c.new_page(); bad = []; phone = name == 'phone'
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)) if not change else None)
        if change:
            f, a, b = change; body = (INDEX.parent / f).read_text().replace(a, b)
            await pg.route('**/' + f + '*', lambda r: r.fulfill(content_type='text/css' if f.endswith('.css') else 'text/javascript', body=body))
        await pg.add_init_script("Object.defineProperty(window, 'Worker', { value: undefined }); if (!localStorage.length) { localStorage.setItem('valet.welcome.v1', '1'); localStorage.setItem('valet.start.v1', '1'); localStorage.setItem('valet.profile.v1', " + json.dumps(json.dumps(MAN)) + "); }")
        await arm(pg); await pg.goto(page + '#outfit'); await settled(pg, 'the Dresser', skin=False)
        async def press(sel):
            l = pg.locator(sel).first; await (l.tap(timeout=8000) if phone else l.click(timeout=8000)); await settled(pg, sel, skin=False)
        async def look(what):
            r = await pg.evaluate(SORTED); bad.extend(x + ' (' + what + ')' for x in r['out']); 
            if 'ok' not in r['open'] or r['of'] not in r['open']: bad.append(f"worn: Works here and the group of the colour worn ({r['of']}) are not both open ({what}): {r['open']}")
            return r
        await press('.ov-piece[data-k=shirt] .ov-pick'); await pg.evaluate("() => { const f = document.querySelector('.lib-face'); if (f && f.checked) f.click(); }"); await settled(pg, 'every colour', skin=False)
        r = await look('at first'); first = r['places']
        if r['of'] == 'ok' and r['open'] != ['ok'] or len(r['folded']) < 2: bad.append(f"folded: at first {r['open']} are open")
        if r['far'] > view['viewport']['height']: bad.append(f"any colour: {r['far']} px below the head of the list")
        if len(r['folded']) >= 2:
            a, b2 = r['folded'][:2]; await press(f'.lib-group[data-g="{a}"] > summary'); r = await look('one opened')
            if a not in r['open']: bad.append('folded: a tap or click does not open a group')
            await pg.evaluate("g => document.querySelector(`.lib-group[data-g=\"${g}\"] > summary`).focus()", b2); await pg.keyboard.press('Enter'); r = await look('Enter')
            if b2 not in r['open']: bad.append('folded: Enter does not open a group')
            await pg.keyboard.press('Space'); r = await look('Space')
            if b2 in r['open']: bad.append('folded: Space does not fold it again')
            await press('.lib-group[data-g=ok] .swatch:not(.sel)'); r = await look('a colour that works chosen')
            if a not in r['open']: bad.append('kept: the group opened by hand is folded once a colour is chosen')
            if r['places'] != first: bad.append('groups: the colours moved when one was chosen')
            await pg.evaluate(f"() => {{ const g = document.querySelector('.lib-group[data-g=\"{a}\"]'); if (!g.open) g.open = true; }}"); await press(f'.lib-group[data-g="{a}"] .swatch'); r = await look('a colour with a note chosen')
            if r['places'] != first: bad.append('groups: the colours moved when one was chosen')
            if not await pg.evaluate("() => { const w = document.querySelector('.ov-editor .lib-group .why-in'), s = document.querySelector('.ov-editor .lib-group .swatch.sel'); return !!w && w.parentNode === s.closest('.lib-group') && w.getBoundingClientRect().height > 0; }"): bad.append('reason: not over the group of the colour chosen')
            # another colour from a folded group, worn from outside the list: its group opens
            await pg.evaluate("() => { const f = VENGINE.fitFor(VWARD.engineOutfit(), VAPP.analysis, 'shirt').byHex, c = VDATA.colours.find(c => f[c.hex.toLowerCase()].state === 'out'); VAPP.state.outfit.shirt.hex = c.hex; VAPP.update(); }"); await settled(pg, 'worn', skin=False); r = await look('a colour that breaks a rule worn')
        await press('.lib-jump'); 
        if not await pg.evaluate("() => { const r = document.querySelector('.any-h').getBoundingClientRect(); return document.activeElement.className === 'any-h' && r.top >= 0 && r.bottom <= innerHeight; }"): bad.append('any colour: its link does not lead to it')
        await pg.fill('.lib-q', 'navy'); await settled(pg, 'a search', skin=False)
        if not await pg.evaluate("() => { const b = [...document.querySelectorAll('.ov-editor .lib-group .swatch')]; return b.length > 0 && b.every(x => x.getBoundingClientRect().height > 0); }"): bad.append('search: what it finds is folded away')
        await c.close(); return bad
    def case(what, bad): part(f'The colour list by reason: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'The colour list by reason, {what}: {b}' for b in bad[:12])
    lost = [w for w, f, a, b, kind in SORTED_BROKEN if (INDEX.parent / f).read_text().count(a) != 1]
    jobs = await asyncio.gather(*[ask(name, view) for name, view in VIEWS], *[ask('wide', VIEWS[0][1], (f, a, b)) for w, f, a, b, kind in ([] if lost else SORTED_BROKEN)])
    for (name, view), bad in zip(VIEWS, jobs): case(name, bad)
    bad = [f'mutation check: nothing to change for {w}' for w in lost]
    for (w, f, a, b, kind), r in zip(SORTED_BROKEN, jobs[2:]):
        if not any(x.startswith(kind + ':') for x in r): bad.append(f'mutation check: {w} is not caught ({r[:2]})')
    case(f'{len(SORTED_BROKEN)} faults put back are caught', bad)
    return errs

# The mark on a piece (1.56) follows every daylight test: a shirt in a colour whose mark the test moves is worn, the Dresser is
# looked at, the test recorded on the You tab with its own control, the Dresser looked at again, the test cleared, and once more.
# Each time every row says what the engine says of its piece now, and the shirt's mark must have moved, or the case proves nothing.
MARKS = r"""() => { const f = VWARD.engineOutfit(), a = VENGINE.analyseProfile(VENGINE.seasonProfile(VAPP.state)), out = [], state = r => r.classList.contains('st-out') ? 'out' : r.classList.contains('st-care') ? 'care' : 'ok';
  let shirt = null; document.querySelectorAll('.ov-piece:not(.off)').forEach(r => { const k = r.dataset.k; if (!f[k]) return; const j = VENGINE.fitFor(f, a, k).judge(f[k].hex, f[k].name), s = state(r); if (k === 'shirt') shirt = s;
    if (s !== j.state || (r.title || '') !== (j.why || '')) out.push(`${k} is marked ${s}, and the engine says ${j.state}`); });
  return { out, shirt }; }"""
MARK_CASES = [('undertone', 'cool', 'Camel'), ('clarity', 'clear', 'Cobalt'), ('clarity', 'soft', 'Royal blue'), ('paleTest', 'blends', 'Stone')]
MARKS_BROKEN = [
    ('the reading left out of the key', "key === statusKey && statusOf === a", "key === statusKey"),
    ('the four fields that stood for the reading until 1.56', "key = JSON.stringify(o);\n    if (key === statusKey && statusOf === a)", "key = JSON.stringify(o) + '|' + a.contrast + '|' + a.lean + '|' + a.redness + '|' + a.underEye;\n    if (key === statusKey)"),
]
async def marks(browser, ctx):
    errs = []; page = serve(INDEX.parent); src = (INDEX.parent / 'js/ui/dresser.js').read_text()
    async def ask(change=None):
        c = await browser.new_context(**ctx); pg = await c.new_page(); bad = []
        pg.on('pageerror', lambda e: errs.append('error: ' + str(e)) if not change else None)
        if change: await pg.route('**/js/ui/dresser.js*', lambda r: r.fulfill(content_type='text/javascript', body=src.replace(*change)))
        await pg.add_init_script("Object.defineProperty(window, 'Worker', { value: undefined }); if (!localStorage.length) { localStorage.setItem('valet.welcome.v1', '1'); localStorage.setItem('valet.start.v1', '1'); localStorage.setItem('valet.profile.v1', " + json.dumps(json.dumps(MAN)) + "); }")
        await arm(pg); await pg.goto(page + '#outfit'); await settled(pg, 'the Dresser', skin=False)
        async def tab(t): await pg.evaluate("t => document.querySelector('.tabs [data-tab=' + t + ']').click()", t); await settled(pg, t, skin=False)
        async def look(what):
            await tab('outfit'); r = await pg.evaluate(MARKS); bad.extend(f'{x} ({what})' for x in r['out']); return r['shirt']
        for test, result, colour in MARK_CASES:
            await pg.evaluate("n => { const c = VDATA.colours.find(c => c.name === n), o = VAPP.state.outfit; o.shirt.hex = c.hex; o.shirt.pat = { type: 'solid' }; VAPP.update(); }", colour)
            first = await look(f'{colour}, before'); await tab('you'); await pg.select_option('#' + test, result); await settled(pg, test, skin=False)
            if await pg.evaluate("t => VAPP.state[t]", test) != result: bad.append(f'{test}: {result} was not recorded')
            then = await look(f'{colour}, {test} recorded: {result}'); await tab('you'); await pg.select_option('#' + test, ''); await settled(pg, test, skin=False)
            if await pg.evaluate("t => VAPP.state[t]", test): bad.append(f'{test} was not cleared')
            last = await look(f'{colour}, {test} cleared')
            if not change and first == then: bad.append(f'{colour}: {test} does not move its mark, so this proves nothing')
            if not change and first != last: bad.append(f'{colour}: the mark is {last} after the test is cleared, {first} before it')
        await c.close(); return bad
    def case(what, bad): part(f'The marks on the pieces: {what}, ' + (f'{len(bad)} problems' if bad else 'as it should')); errs.extend(f'The marks on the pieces, {what}: {b}' for b in bad[:12])
    lost = [w for w, a, b in MARKS_BROKEN if src.count(a) != 1]
    jobs = await asyncio.gather(ask(), *[ask((a, b)) for w, a, b in ([] if lost else MARKS_BROKEN)])
    case(f'{len(MARK_CASES)} daylight tests recorded and cleared', jobs[0])
    bad = [f'mutation check: nothing to change for {w}' for w in lost]
    for (w, a, b), r in zip(MARKS_BROKEN, jobs[1:]):
        for t in dict.fromkeys(t for t, v, n in MARK_CASES):
            if not any(f', {t} recorded' in x for x in r): bad.append(f'mutation check: {w} is not caught by {t}')
    case(f'{len(MARKS_BROKEN)} faults put back are caught by every test', bad)
    return errs
# How it works: every link in the contents shows its section from the heading, below the tabs (1.52). The scroll is smooth, and on a
# busy machine it can stand still half way (28 December: one false failure in a release run), so the check waits until the section is where
# the link should bring it: its own scroll margin from the top, or as far as the page scrolls. After HOW_LIMIT ms it says where it is
# instead. Only then does it ask whether the heading can be seen there.
HOW_LIMIT = 15000
ARRIVED = r"""async ([h, limit]) => {
  const s = document.querySelector(h), root = document.scrollingElement, px = v => parseFloat(v) || 0, t0 = performance.now();
  const want = px(getComputedStyle(s).scrollMarginTop) + px(getComputedStyle(root).scrollPaddingTop);
  for (;;) {
    const top = s.getBoundingClientRect().top, end = root.scrollTop >= root.scrollHeight - root.clientHeight - 1;
    if (Math.abs(top - want) < 2 || end && top > want) break;
    if (performance.now() - t0 > limit) return `not brought into place: after ${limit / 1000} s the section is ${Math.round(top)} px from the top, not ${Math.round(want)}`;
    await window.__settle.sleep(30);
  }
  const e = s.matches('h2,h3') ? s : s.querySelector('h2,h3') || s, r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + 5, r.top + 3);
  return r.top > -1 && r.top < innerHeight && at && (at === e || e.contains(at)) ? '' : 'the heading is hidden' + (at && !e.contains(at) ? ' behind ' + (at.id ? '#' + at.id : at.className ? '.' + String(at.className).split(' ')[0] : at.tagName.toLowerCase()) : '');
}"""
async def follow(pg, what, only=None, limit=HOW_LIMIT):
    """Presses the links of the contents; returns how many there are and what is wrong, by link."""
    done = lambda: settled(pg, what, skin=False); wrong = {}
    await pg.evaluate("document.querySelector('.tabs [data-tab=how]').click()"); await done()
    links = await pg.evaluate("() => [...document.querySelectorAll('#howToc a[href^=\"#\"]')].map(a => a.getAttribute('href'))")
    for h in only or links:
        await pg.evaluate("h => document.querySelector('#howToc a[href=\"' + h + '\"]').click()", h); await done()
        w = await pg.evaluate(ARRIVED, [h, limit])
        if w: wrong[h] = w
    return len(links), wrong
async def headings(pg, name):
    n, wrong = await follow(pg, name + ', How it works')
    part(f'{name}: How it works, {n} links to a section, {len(wrong)} that do not show its heading')
    return ([f'{name}: How it works: only {n} links in the contents'] if n < 20 else []) + [f'{name}: How it works: the link to {h}: {w}' for h, w in wrong.items()]
# The check itself, on the phone's window, where the tabs stay at the top: what it must find, and a slow scroll it must not take for a fault
HOW_BROKEN = [
    ('sections brought under the tabs, as until 1.51', "document.head.insertAdjacentHTML('beforeend', '<style>#tab-how [id] { scroll-margin-top: 0 !important; }</style>')", 'the heading is hidden'),
    ('a heading that cannot be seen', "document.querySelectorAll('#howArticle h2').forEach(e => { e.style.visibility = 'hidden'; })", 'the heading is hidden'),
    ('a link that leads nowhere', "Element.prototype.scrollIntoView = function () {}", 'not brought into place'),
    ('a link that stops half way', "{ const to = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function () { const y = scrollY; to.call(this, { block: 'start' }); scrollTo(0, (y + scrollY) / 2); }; }", 'not brought into place'),
    ('a scroll that rests for half a second on its way', "{ const to = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function () { const y = scrollY; to.call(this, { block: 'start' }); scrollTo(0, (y + scrollY) / 2); window.__settle.sleep(500).then(() => to.call(this, { block: 'start' })); }; }", None)
]
async def how_check(browser, ctx):
    async def ask(what, change, want):
        c = await browser.new_context(**ctx); pg = await c.new_page(); await arm(pg); await pg.goto(PAGE); await settled(pg, 'opening the page', skin=False); await pg.evaluate(NO_WINDOWS); await pg.evaluate(change)
        links = await pg.evaluate("() => [...document.querySelectorAll('#howToc a[href^=\"#\"]')].map(a => a.getAttribute('href'))"); some = [links[len(links) // 2], links[3], links[len(links) - 6]]
        n, wrong = await follow(pg, what, some, 2500 if want else HOW_LIMIT); await c.close()
        if want and any(want not in wrong.get(h, '') for h in some): return f'mutation check: {what} is not caught ({wrong or "nothing found"})'
        if not want and wrong: return f'mutation check: {what} is taken for a fault ({wrong})'
    bad = [x for x in await asyncio.gather(*[ask(*f) for f in HOW_BROKEN]) if x]
    part(f'How it works, the check of its links: {len(HOW_BROKEN) - 1} faults to find and a slow scroll to wait for, ' + (f'{len(bad)} problems' if bad else 'as it should'))
    return bad

async def run(browser, name, ctx):
    c = await browser.new_context(**ctx); pg = await c.new_page(); errs = []
    done = lambda: settled(pg, f'{name}, after a click')   # every read waits for the page to finish (tools/settle.py), never a fixed time
    pg.on('pageerror', lambda e: errs.append('error: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    await arm(pg); await pg.goto(PAGE); await settled(pg, f'{name}, opening the page')
    await pg.evaluate("document.querySelector('#welcomeDemo').click()"); await done()
    await pg.evaluate("document.querySelectorAll('.ov').forEach(o => { o.hidden = true; })")
    su = [f'{name}, {e}' for e in await pg.evaluate(SUMMER)]
    errs += su
    part(f'{name}: Summer skin control, ' + (f'{len(su)} problems' if su else 'four choices, none disabled, each sets what it says'))
    if SUMMER_ONLY: await c.close(); return errs
    # The season switch (1.20): every tab follows it; spring keeps the winter skin, autumn lies
    # between winter and summer; on the Dresser the demo's flannel trousers are noted in summer, the
    # note's fix puts them in a cloth that is in season, and spring and autumn note nothing
    sk = {}
    for se in ['winter', 'spring', 'summer', 'autumn']:
        await pg.evaluate(f"document.querySelector('#season button[data-season={se}]').click()"); await done()
        sk[se] = await pg.evaluate("""() => { const a = window.VAPP.analysis, t = document.querySelector('#profileCard .season-tag');
            return { season: a.season, L: a.lab.skin[0], tag: t ? t.textContent : '', pressed: document.querySelector('#season [aria-checked=true]').dataset.season }; }""")
        if sk[se]['season'] != se or sk[se]['tag'] != se or sk[se]['pressed'] != se: errs.append(f'season {se}: the page shows {sk[se]}')
    if not (abs(sk['spring']['L'] - sk['winter']['L']) < 0.01 and sk['summer']['L'] < sk['autumn']['L'] < sk['winter']['L']):
        errs.append('season: skin lightness ' + ', '.join(f"{k} {v['L']:.1f}" for k, v in sk.items()) + ' (spring should equal winter, autumn lie between)')
    await pg.evaluate("document.querySelector('.tabs [data-tab=outfit]').click()"); await done()
    note = "() => [...document.querySelectorAll('#tab-outfit li')].find(l => /winter cloth in summer/.test(l.textContent))"
    seasonFix = 'not tried'
    for se in ['spring', 'autumn', 'summer']:
        await pg.evaluate(f"document.querySelector('#season button[data-season={se}]').click()"); await done()
        has = await pg.evaluate(f"!!({note})()")
        mid = await pg.evaluate(f"[...document.querySelectorAll('#tab-outfit li')].some(l => /Season: {se}: winter cloth suits a cool {se} day/.test(l.textContent))")
        if se != 'summer' and (has or not mid): errs.append(f'season {se}: the flannel trousers are not judged as in-between cloth (noted as in summer: {has})')
        if se == 'summer':
            if not has: errs.append('season summer: the demo\'s flannel trousers are not noted'); continue
            await pg.evaluate(f"({note})().querySelector('button[data-c]:not([disabled])').click()"); await done()
            after = await pg.evaluate("""() => { const t = window.VAPP.state.outfit.trousers; return { cloth: t.cloth, season: window.VGARM.CLOTHS[t.cloth].season }; }""")
            still = await pg.evaluate(f"!!({note})()")
            seasonFix = after['cloth']
            if after['season'] == 'winter' or still: errs.append(f'season summer: the fix left {after}, note still shown: {still}')
    await pg.evaluate("document.querySelector('#season button[data-season=winter]').click()"); await done()
    part(f"{name}: seasons, skin L* " + ', '.join(f"{k} {v['L']:.1f}" for k, v in sk.items()) + f"; summer fix put the trousers in {seasonFix}")
    tabs = await pg.evaluate("[...document.querySelectorAll('.tabs [data-tab]')].map(b => b.dataset.tab)")
    for t in tabs:
        await pg.evaluate(f"document.querySelector('.tabs [data-tab={t}]').click()"); await done()
        n = await pg.evaluate("""() => { let n = 0;
            document.querySelectorAll('.tab-panel.active button').forEach(b => {
              if (b.offsetParent && !%s.test(b.textContent || '')) { b.click(); n++; } }); return n; }""" % SKIP)
        await done()
        part(f'{name}: {t}, {n} buttons')
    # Dresser: the Colours from photos window opens from a piece and closes with Escape
    await pg.evaluate("document.querySelector('.tabs [data-tab=outfit]').click()"); await done()
    await pg.evaluate("document.querySelector('.ov-piece[data-k=jacket] .ov-pick').click()"); await done()
    await pg.evaluate("document.querySelector('.mine-open').click()"); await done()
    shown = await pg.evaluate("!document.querySelector('#photoOv').hidden")
    await pg.keyboard.press('Escape'); await done()
    gone = await pg.evaluate("document.querySelector('#photoOv').hidden")
    if not (shown and gone): errs.append('Colours from photos: did not open and close')
    part(f'{name}: Colours from photos opened and closed')
    # My garments: save the jacket, trousers and shoes from the editor, ask about the jacket, mark the
    # first outfit found and find the mark in Saved outfits
    await pg.evaluate("document.querySelector('.dr-views [data-view=outfit]').click()"); await done()
    for k in ['jacket', 'trousers', 'shoes']:
        for _ in range(2):   # a click on an open piece closes it: open it again
            await pg.evaluate(f"document.querySelector('.ov-piece[data-k={k}] .ov-pick').click()"); await done()
            if await pg.evaluate("!!document.querySelector('[data-gsave=new]')"): break
        await pg.evaluate("document.querySelector('[data-gsave=new]') && document.querySelector('[data-gsave=new]').click()"); await done()
    await pg.evaluate("document.querySelector('.dr-views [data-view=garments]').click()"); await done()
    have = await pg.evaluate("document.querySelectorAll('.cl-item').length")
    await pg.evaluate("document.querySelector('.cl-item [data-ask]').click()"); await settled(pg, f'{name}, what goes with the jacket', '.cl-sum')
    found = await pg.evaluate("document.querySelectorAll('.cl-outfit').length")
    await pg.evaluate("document.querySelector('.cl-outfit [data-mark=good]') && document.querySelector('.cl-outfit [data-mark=good]').click()")
    await pg.evaluate("document.querySelector('.dr-views [data-view=wardrobe]').click()"); await done()
    marked = await pg.evaluate("document.querySelectorAll('.dr-item [data-wmark=good][aria-pressed=true]').length")
    if have != 3 or not found or marked != 1: errs.append(f'My garments: {have} garments saved, {found} outfits found, {marked} marked')
    part(f'{name}: My garments, {have} garments, {found} outfits found, {marked} marked')
    await pg.evaluate("document.querySelector('.dr-views [data-view=outfit]').click()"); await done()
    # Fit: each garment
    await pg.evaluate("document.querySelector('.tabs [data-tab=proportion]').click()"); await done()
    await pg.evaluate("[...document.querySelectorAll('.tab-panel.active button')].find(b => b.textContent.trim() === 'Fit').click()"); await done()
    k = await pg.evaluate("[...document.querySelectorAll('.tab-panel.active button')].filter(b => b.offsetParent).length")
    for i in range(k):
        await pg.evaluate("""(i) => { const b = [...document.querySelectorAll('.tab-panel.active button')].filter(b => b.offsetParent)[i];
            if (b && !%s.test(b.textContent || '')) b.click(); }""" % SKIP, i)
        await done()
    part(f'{name}: Fit, {k} buttons')
    errs += await headings(pg, name)
    await c.close()
    return errs

# The wait itself (tools/settle.py): a skin check that is slow is waited for however long it takes, one that is stuck ends the
# wait with a message that says how. Each fault is code added to the worker; the wait gives up after LIMIT s without
# progress, instead of 120. The slow one is made to take longer than that in all, so a fixed limit would fail on it.
LIMIT = 8
SETTLE = [
    ('a slow check', "const one = VC.hexToLab, t0 = Date.now(); let u = 0; VC.hexToLab = h => { if (!(++u % 200000) && Date.now() - t0 < 20000) { const t = Date.now(); while (Date.now() - t < 300) ; } return one(h); };", None),
    ('a check that never begins', "self.onmessage = () => {};", 'stuck: it has not begun'),
    ('a check that stops half way', "const one = VC.hexToLab; let u = 0; VC.hexToLab = h => { if (++u > 2000000) for (;;) ; return one(h); };", 'colours read. Nothing was read'),
    ('a check without an end', "self.onmessage = () => { for (;;) VC.hexToLab('#808080'); };", 'it goes on without an end'),
]
async def settle_check(browser, ctx):
    async def ask(what, fault, want):
        c = await browser.new_context(**ctx); pg = await c.new_page(); await arm(pg)
        if want and 'end' in want: await pg.add_init_script("window.__settle.work = 3000000")   # its own cap, or it would take minutes to reach
        await pg.goto(serve(INDEX.parent, fault)); await settled(pg, 'opening the page', skin=False); await pg.evaluate("document.querySelector('#welcomeDemo').click()")
        t = time.monotonic(); said = ''
        try: await asyncio.wait_for(settled(pg, what, timeout=LIMIT), 9 * LIMIT)   # a wait that never gives up is a fault too
        except NotSettled as e: said = str(e)
        except asyncio.TimeoutError: said = f'still waiting after {9 * LIMIT} s'
        t = time.monotonic() - t; got = await pg.evaluate("() => !!window.VENGINE.exactSkin.get(window.VAPP.analysis.skinKey)"); await c.close()
        if want: return None if want in said else f'{what} is not caught ({said or "nothing said"})'
        if said or not got: return f'{what} is not waited for ({said or "no result"})'
        if t < 1.5 * LIMIT: return f'{what} was over in {t:.0f} s, so this proves nothing'
    bad = [x for x in await asyncio.gather(*[ask(*f) for f in SETTLE]) if x]
    part('The wait for the skin check: 3 that are stuck, and a slow one to wait for, ' + (f'{len(bad)} problems' if bad else 'as it should'))
    return ['The wait for the skin check: ' + b for b in bad]

VIEWS = [('wide', {'viewport': {'width': 1280, 'height': 900}}), ('phone', {'viewport': {'width': 390, 'height': 844}, 'has_touch': True, 'is_mobile': True})]
async def main():
    errs = []
    async with async_playwright() as p:
        b = await (p.firefox if FIREFOX else p.chromium).launch()
        if not SUMMER_ONLY:   # on one window only: nothing in the first two depends on the width
            for only, c, view in [(PAIRS_ONLY, pair_face, 0), (ERASE_ONLY, erasing, 0), (SLICES_ONLY, slicing, 1), (CARD_ONLY, card, 0), (BOXES_ONLY, boxes, 0), (WORDS_ONLY, words, 0), (OFFERS_ONLY, offers, 0), (SORTED_ONLY, by_reason, 0), (MARKS_ONLY, marks, 0), (SETTLE_ONLY, settle_check, 0)]:
                if not only and (PAIRS_ONLY or ERASE_ONLY or SLICES_ONLY or CARD_ONLY or BOXES_ONLY or WORDS_ONLY or OFFERS_ONLY or SORTED_ONLY or MARKS_ONLY or HOW_ONLY or SETTLE_ONLY): continue
                try: errs += await c(b, VIEWS[view][1])
                except NotSettled as e: errs.append(str(e))
        for name, ctx in [] if PAIRS_ONLY or ERASE_ONLY or SLICES_ONLY or CARD_ONLY or BOXES_ONLY or WORDS_ONLY or OFFERS_ONLY or SORTED_ONLY or MARKS_ONLY or SETTLE_ONLY else VIEWS:
            if HOW_ONLY:
                c = await b.new_context(**ctx); pg = await c.new_page(); await arm(pg); await pg.goto(PAGE); await settled(pg, 'opening the page', skin=False); await pg.evaluate(NO_WINDOWS); errs += await headings(pg, name); await c.close()
                if name == 'phone': errs += await how_check(b, ctx)
                continue
            errs += await run(b, name, ctx)
            if name == 'phone' and not SUMMER_ONLY: errs += await how_check(b, ctx)
            try: errs += await summer_photo(b, name, ctx)
            except NotSettled as e: errs.append(str(e))   # the problems found before it are still listed
        await b.close()
    for e in errs: print(e)
    print(f"smoke: {len(errs)} problem{'' if len(errs) == 1 else 's'} in {PARTS[0]} parts")
    return 1 if errs else 0

if __name__ == '__main__':   # tools/cssusage.py imports run() from here
    run_tool('smoke', main)
