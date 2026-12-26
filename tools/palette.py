# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet: the Palette as the page shows it, recorded. Optional; the Node tests do not need it.

For seven colourings (the demo in four seasons, and four others typed in: a skin set by hand, warm,
deep, and fair with light hair) it records, in a headless Chrome, what the Palette tab and the
profile card show: every library colour's tier and score, the core palette, the tested combinations
(What goes together), the marks against the study, twelve seeded saved combinations with their
verdicts, the printed palette card, and the profile card. The record is tests/palette.json;
tests/palette.js replays it through js/study.js and the engine in Node, so the page and the
modules must agree.

Needs Python 3 and Playwright, once:  pip install playwright && python -m playwright install chromium
Run from the project folder:          python tools/palette.py            (compare with the record)
                                      python tools/palette.py --every    (the same, every difference listed)
                                      python tools/palette.py --update   (write the record)
Exit code 1 on a difference, an error on the page, or a page that never finishes (tools/settle.py).
"""
import asyncio, json, pathlib, re, sys
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from settle import arm, settled, run, serve
from report import show

# Served over http, not opened as a file (1.41): a photo's range is judged whole by a background worker
# (js/skinworker.js), which a browser does not start for a page opened from a file. The record is the page as
# it stands once that check is done.
PAGE = serve(ROOT)
RECORD = ROOT / 'tests' / 'palette.json'

# the colourings: changes to the demo profile
PROFILES = [
    ('demo winter', {'season': 'winter'}),
    ('demo summer', {'season': 'summer'}),
    ('demo autumn', {'season': 'autumn'}),
    ('demo, skin set by hand', {'season': 'winter', 'manualSkin': True}),
    ('warm, typed in', {'season': 'winter', 'samples': {'white': None, 'skin': '#d9a77f', 'hair': '#3b2a1e', 'eyes': '#5a4a2a'}}),
    ('deep, typed in', {'season': 'winter', 'samples': {'white': None, 'skin': '#6b4632', 'hair': '#1a1412', 'eyes': '#2a1c14'}}),
    ('fair and light-haired, typed in', {'season': 'summer', 'samples': {'white': None, 'skin': '#f2d6c4', 'hair': '#c9a978', 'eyes': '#8fa6b8'}}),
]

SET = r"""(p) => {
  const V = window.VAPP, D = window.VDATA;
  V.state.season = p.season;
  if (p.samples) { V.state.samples = Object.assign({}, p.samples); V.state.manual = { skin: true, hair: true, eyes: true }; V.state.named = {}; }
  if (p.manualSkin) V.state.manual = Object.assign({}, V.state.manual, { skin: true });
  // the study and twelve saved combinations, seeded so they are the same every run
  let seed = 20261128; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pick = () => D.colours[Math.floor(rnd() * D.colours.length)].hex;
  V.state.study = { face: '#c3d7ee', accent: null, below: '#8e9196', active: 'face' };
  V.state.combos = []; for (let i = 0; i < 40; i++) V.state.combos.push({ name: 'Combination ' + (i + 1), face: pick(), accent: rnd() < 0.6 ? pick() : null, below: rnd() < 0.8 ? pick() : null });
  V.update();
}"""

READ = r"""async () => {
  const V = window.VAPP, txt = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
  const today = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const out = {};
  out.tiers = [...document.querySelectorAll('#palette .swatch')].map(b => b.title + (b.classList.contains('fit-out') ? ' | out' : b.classList.contains('fit-care') ? ' | care' : ''));
  out.notes = [...document.querySelectorAll('#tab-colour .tier-dep')].map(txt);
  out.fitSum = txt(document.querySelector('#palFitSum'));
  out.core = [...document.querySelectorAll('#corePal .gl-c')].map(b => b.dataset.hex + ' ' + txt(b));
  out.pairs = txt(document.querySelector('#pairs'));
  out.pairFace = (document.querySelector('#pairs .pair-pick .on') || {}).dataset ? document.querySelector('#pairs .pair-pick .on').dataset.hex : null;
  out.pairLists = [...document.querySelectorAll('#pairs .gl-row[data-place] .gl-c')].map(b => b.closest('.gl-row').dataset.place + ' ' + b.className.replace('gl-c ', '') + ' ' + b.dataset.hex + ' ' + b.title);
  out.trios = [...document.querySelectorAll('#pairs .trios .combo-name')].map(txt);
  // what goes with each core colour near the face, not only the first: each chip of the choice in turn
  out.pairsByFace = {};
  for (const hex of [...document.querySelectorAll('#pairs .pair-pick .gl-c')].map(b => b.dataset.hex)) {
    document.querySelector('#pairs .pair-pick .gl-c[data-hex="' + hex + '"]').click();
    await window.__settle.done('What goes with ' + hex);   // its lists are worked out in slices (1.50)
    out.pairsByFace[hex] = [...document.querySelectorAll('#pairs .gl-row[data-place] .gl-c')].map(b => b.closest('.gl-row').dataset.place + ' ' + b.className.replace('gl-c ', '') + ' ' + b.dataset.hex + ' ' + b.title);
  }
  out.combos = [...document.querySelectorAll('#combos .combo-open')].map(b => b.querySelector('.combo-m').textContent + ' ' + b.title);
  // a combination built a step at a time: with a core colour near the face and another below the
  // belt in the study, the accents are judged with both
  const faces = [...document.querySelectorAll('#pairs .pair-pick .gl-c')].map(b => b.dataset.hex);
  const belows = out.pairsByFace[faces[0]].filter(x => x.startsWith('below pk-ok')).map(x => x.split(' ')[2]);
  if (belows.length) {
    V.state.study = { face: faces[0], accent: null, below: belows[belows.length - 1], active: 'accent' };
    V.renderColour();
    await window.__settle.done('What goes together, with the study');
    out.pairsWithStudy = { study: V.state.study, lists: [...document.querySelectorAll('#pairs .gl-row[data-place] .gl-c')].map(b => b.closest('.gl-row').dataset.place + ' ' + b.className.replace('gl-c ', '') + ' ' + b.dataset.hex + ' ' + b.title) };
  }
  document.querySelector('#printCard').innerHTML = '';
  window.print = () => {};
  document.querySelector('#printCardBtn').click();
  out.card = txt(document.querySelector('#printCard')).split(today).join('TODAY');
  V.showTab('you');   // the profile card is worked out on its own tab only (1.51)
  out.profile = txt(document.querySelector('#profileCard'));
  return out;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        rec = {}
        for name, prof in PROFILES:
            pg = await b.new_page(viewport={'width': 1280, 'height': 900})
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await arm(pg); await pg.goto(PAGE); await settled(pg, f'{name}, opening the page')
            await pg.evaluate("document.querySelector('#welcomeDemo').click()")
            # the demo's Palette is drawn first, every time: until 1.48 What goes together kept the demo's first colour for
            # the next profile, and the record held that in three colourings; now nothing of the demo may show in what is
            # read. The demo's own skin check is not waited for
            await pg.evaluate("document.querySelector('.tabs [data-tab=colour]').click()"); await settled(pg, f'{name}, the demo first', skin=False)
            await pg.evaluate(SET, prof); await settled(pg, name)
            rec[name] = {'profile': prof, 'state': await pg.evaluate("(() => { const s = JSON.parse(JSON.stringify(window.VAPP.state)); delete s.outfit; delete s.wardrobe; delete s.garments; return s; })()"), 'page': await pg.evaluate(READ)}
            await pg.close()
        await b.close()
    if '--update' in sys.argv:
        RECORD.write_text(json.dumps(rec, indent=0, ensure_ascii=False))
        print(f'palette: record written ({len(rec)} colourings)')
        for e in errs: print('page error:', e)
        return 1 if errs else 0
    # every part recorded or shown now, so one that went missing is a difference too
    old = json.loads(RECORD.read_text()); parts = []
    for name in list(old) + [n for n in rec if n not in old]:
        a, b2 = old.get(name, {}), rec.get(name, {})
        parts.append((f'{name}: the profile it is worked out for', a.get('state') == b2.get('state') and a.get('profile') == b2.get('profile')))
        a, b2 = a.get('page', {}), b2.get('page', {})
        parts += [(f'{name}: {k}', k in a and k in b2 and a[k] == b2[k]) for k in list(a) + [k for k in b2 if k not in a]]
    diffs = ['differs: ' + n for n, same in parts if not same]
    code = show('palette', diffs, len(diffs), len(parts), 'parts', errs)
    if not code: print(f'The page shows all {len(rec)} colourings exactly as recorded')
    return code

if __name__ == '__main__':
    run('palette', main)
