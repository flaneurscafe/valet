# SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
# SPDX-License-Identifier: GPL-3.0-or-later
"""Valet: the printed cards, checked for a heading left at the foot of a page. Optional; the Node tests do not need it.

Exports to PDF, as Chrome's print dialogue would, the palette card for the seven colourings of
tools/palette.py (with and without Build around one colour), the outfit card, the saved outfits and
the proportion card, and reports any page whose last line is a heading or a heading's one-line note.
Run after a change to the cards or to their print CSS (css/valet.css, "A heading never ends a page").
Needs Python 3, Playwright (as tools/palette.py) and poppler (pdfinfo, pdftotext).
    python tools/printcheck.py
"""
import asyncio, pathlib, subprocess, sys, importlib.util, tempfile
from playwright.async_api import async_playwright
spec = importlib.util.spec_from_file_location('pal', str(pathlib.Path(__file__).with_name('palette.py'))); pal = importlib.util.module_from_spec(spec); spec.loader.exec_module(pal)
from settle import arm, settled   # tools/palette.py puts this folder on the path
PAGE = (pathlib.Path(__file__).resolve().parent.parent / 'index.html').as_uri()
OUT = pathlib.Path(tempfile.mkdtemp(prefix='valet-print-'))
HEADS = "[...document.querySelectorAll('#printCard h1, #printCard h2, #printCard h3, #printCard .pc-sub2')].flatMap(h => { const n = h.nextElementSibling; return [h.textContent.trim().replace(/\\s+/g,' ')].concat(n && n.matches('p.pc-note') ? [n.textContent.trim().replace(/\\s+/g,' ')] : []); })"
def norm(t): return ' '.join(t.split())
async def export(pg, name, js):
    await pg.emulate_media(media='screen')
    await pg.evaluate("window.print = () => {};" + js); await settled(pg, f'{name}, printing')
    heads = await pg.evaluate(HEADS)
    await pg.emulate_media(media='print')
    f = str(OUT / f'{name}.pdf'); await pg.pdf(path=f, prefer_css_page_size=True, print_background=True)
    n = int([l for l in subprocess.run(['pdfinfo', f], capture_output=True, text=True).stdout.splitlines() if l.startswith('Pages')][0].split()[1])
    bad = []
    for i in range(1, n):
        lines = [norm(l) for l in subprocess.run(['pdftotext', '-layout', '-f', str(i), '-l', str(i), f, '-'], capture_output=True, text=True).stdout.splitlines() if l.strip()]
        last = lines[-1] if lines else ''
        for h in heads:
            hn = norm(h)
            # the page's last line is a heading, or the end of a heading's one-line note
            if hn and (hn.startswith(last) or last.startswith(hn[:50]) or hn.endswith(last)) and len(last) > 6:
                bad.append((i, h[:60], last[:80]))
    return n, bad
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); total = 0; fails = []
        for name, prof in pal.PROFILES:
            pg = await b.new_page(viewport={'width': 1280, 'height': 900})
            await arm(pg); await pg.goto(PAGE); await settled(pg, f'{name}, opening the page')
            await pg.evaluate("document.querySelector('#welcomeDemo').click()")
            # the demo's Palette is drawn first, every time: What goes together keeps the colour near the face it chose for
            # the profile before, when the new palette has it too. The demo's own skin check is not waited for
            await pg.evaluate("document.querySelector('.tabs [data-tab=colour]').click()"); await settled(pg, f'{name}, the demo first', skin=False)
            await pg.evaluate(pal.SET, prof); await settled(pg, name)
            for theme in [False, True]:
                js = ("window.VAPP.state.theme = '#c19a6b'; document.querySelector('#printTheme').checked = true;" if theme else "document.querySelector('#printTheme').checked = false;") + "document.querySelector('#printCardBtn').click()"
                n, bad = await export(pg, f'{name[:12]}-{theme}'.replace(' ','_').replace(',',''), js); total += n; fails += [(name, theme, x) for x in bad]
                print(name, 'theme' if theme else '', n, 'pages', 'BAD ' + str(bad) if bad else 'ok')
            if name.startswith('demo winter'):
                await pg.evaluate("document.querySelector('.tabs [data-tab=outfit]').click()"); await settled(pg, name)
                for nm, js in [('outfit', "window.VDRCORE.printCard()"), ('wardrobe', "window.VDRCORE.printWardrobe()"), ('proportion', "document.querySelector('.tabs [data-tab=shape]') && document.querySelector('.tabs [data-tab=shape]').click(); document.querySelector('#propPrint').click()")]:
                    n, bad = await export(pg, nm, js); total += n; fails += [(nm, 0, x) for x in bad]; print(nm, n, 'pages', bad or 'ok')
            await pg.close()
        await b.close()
        print('printcheck: %d pages, %s' % (total, 'no heading ends a page' if not fails else '%d heading(s) end a page (PDFs in %s)' % (len(fails), OUT)))
        sys.exit(1 if fails else 0)
asyncio.run(main())
