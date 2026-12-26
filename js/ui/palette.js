/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — The Palette tab: tiers and the colour map, the study, build around one colour, saved combinations, what goes together.
   Its decisions (the study as an outfit, a combination's verdict, what goes together) are in
   js/study.js, tested by tests/palette.js. Part of the interface; the parts share window.VAPP (see core.js). */
// @ts-check
(function () {
  'use strict';
  const V = window.VAPP;
  const { $, $$, D, E, VC, coreRows, esc, save, showTab } = V;
  const ST = window.VSTUDY;
  Object.assign(V, { dropPairPick, fillSelects, keepPairPick, nameOf, renderColour, study, tt, warmPairs });

  /* ---------- Palette tab ---------- */
  /* The one way a tier is shown in lists, swatches and rows. */
  function tt(t) { return '<span class="tt t' + t + '" title="Tier ' + t + ': ' + E.TIER_TEXT[t].note.replace(/"/g, '') + '">T' + t + '</span>'; }

  /* ---- The study: up to three colours, by where they sit. It lives beside the chart on the Palette
     tab and is for learning how colours behave together; it never changes the outfit. Each place
     stands for a position the rules know: near the face is the layer next to the neck, the accent
     is worn as a scarf (a small piece near the face, without the tie-against-shirt rules), below the
     belt is trousers. ---- */
  const PLACES = ST.PLACES;   // the study's places and its decisions: js/study.js
  const placeBy = ST.placeBy;
  function study() {
    if (!V.state.study) V.state.study = { face: null, accent: null, below: null, active: 'face' };   // empty until the person fills it (1.52)
    if (!placeBy[V.state.study.active]) V.state.study.active = 'face';
    return V.state.study;
  }
  // said wherever marks are shown that the background skin check may still change (main.js, checkExactSkin)
  const CHECKING = '<span class="pal-checking">Checking your exact skin… Valet is judging every colour against each skin your photo could be, in the background: the marks may change in a few seconds.</span>';
  const activePlace = function () { return placeBy[study().active]; };
  /* The study as an outfit for the rules. over: { place, hex } shows one colour in a place without
     keeping it; withActive gives the selected place a piece even when it is empty, so the palette can
     be marked for it. */
  function studyOutfit(over, withActive, src) { return ST.studyOutfit(src || study(), over, withActive, nameOf); }
  const filled = function () { return PLACES.filter(function (p) { return study()[p.key]; }); };

  function nameOf(hex) {
    const c = D.colours.find(function (x) { return x.hex.toLowerCase() === hex.toLowerCase(); });
    // a named library colour, else one of my colours read from a photo, else its code
    return c ? c.name : window.VPHOTOS.nameOf(hex, V.state) || hex.toUpperCase();
  }

  /* ---- Your palette: the named library, by tier (where a colour can go) or by colour family ---- */
  let palView = 'tier';
  const FAMILIES = [['Neutral', 'Neutrals'], ['Blue', 'Blues'], ['Green', 'Greens'], ['Red', 'Reds and pinks'], ['Yellow', 'Yellows and oranges'], ['Purple', 'Purples']];
  const TIER_HEAD = { 1: 'The base, even at the face', 2: 'The one deliberate colour', 3: 'Below the belt', 4: 'Away from the face' };
  /* A tier is a pass mark, not a ranking: tiers 1 and 2 are split into what is safe and what depends on a
     check not yet done, and tier 2's safe colours into neutrals and colours (study.js, tierGroups; display
     only, no verdict uses this). Colours that look alike on cloth are shown as one (study.js, mergeNear). */
  const tierGroups = ST.tierGroups;
  /* Until a daylight comparison is recorded, a colour at the face that pulls against the lean from the eyes
     carries a mark: it would drop a tier if the comparison confirms the lean (engine.js, checkDaylight).
     One line under the tiers says what the mark means. */
  const dayTitle = ST.dayNote;
  /* The colour built around, when it carries the mark: the same words, as a sentence. */
  function themeDay(hex) {
    const n = ST.dayNote(E.scoreColour(hex, V.analysis), V.analysis);
    return n ? ' ' + n.slice(2).charAt(0).toUpperCase() + n.slice(3) + '.' : '';
  }
  function dayLegend(n, a) {
    // no lean yet (1.27): the comparison could go either way
    if (a.tempLevel === 'neutral' && a.confidence !== 'confirmed') return n + ' colour' + (n > 1 ? 's' : '') + ' near the face ' + (n > 1 ? 'carry' : 'carries') + ' this mark, half cool and half warm at the same depth, like the check it asks for: Valet has no warm or cool lean for you yet (your eyes are between light and dark, or your skin is darker than the faces studied), and ' + (n > 1 ? 'they' : 'it') + ' would drop a tier if the comparison comes out one way or the other. Hold a cool and a warm piece of the same depth at the jaw by a window (navy and dark brown, or a white and a cream shirt), and record which looks better on the You tab, under Daylight tests.';
    return n + ' colour' + (n > 1 ? 's' : '') + ' near the face ' + (n > 1 ? 'carry' : 'carries') + ' this mark, half cool and half warm at the same depth, like the check it asks for: ' + (n > 1 ? 'they suit' : 'it suits') + ' you now, but ' + (n > 1 ? 'pull' : 'pulls') + ' against your ' + a.tempLevel + ' lean (' +
      (a.confidence === 'medium' ? 'from your eyes, counted half' : 'not yet counted') + ') and would drop a tier if a daylight comparison confirms it. Hold a cool and a warm piece of the same depth at the jaw by a window (navy and dark brown, or a white and a cream shirt), and record which looks better on the You tab, under Daylight tests.';
  }
  // also: colours folded into this one, as alike on cloth (mergeNear); shown in the name and the title
  function swatchHtml(s, sel, also) {
    const day = dayTitle(s, V.analysis), more = also && also.length ? also.map(function (x) { return x.name; }) : [];
    const alsoWords = more.length ? ' (also ' + more.join(', ').toLowerCase() + ': alike on cloth)' : '';
    // a colour kept from the face that a test could bring back (1.30) carries an arrow
    const gain = s.tier > 2 && E.gainsWith(s).length > 0;
    return '<button class="swatch t' + s.tier + (s.hex.toLowerCase() === sel ? ' sel' : '') + (s.checkDaylight ? ' day' : '') + (gain ? ' gain' : '') + '" data-hex="' + s.hex + '" title="' + esc(s.name) + alsoWords + ': tier ' + s.tier + esc(day) + '">' +
      '<span class="chip" style="background:' + s.hex + '">' + tt(s.tier) + (gain ? '<span class="gain-mark" aria-hidden="true">\u2191</span>' : '') + '</span>' +
      '<span class="sname">' + esc(s.name) + (more.length ? ' <span class="also">+' + more.length + '</span>' : '') + '</span><span class="sr-only">, tier ' + s.tier + esc(alsoWords) + esc(day) + '</span></button>';
  }
  const selHex = function () { return (study()[study().active] || '').toLowerCase(); };
  function renderPalette() {
    const scored = D.colours.map(function (c) { return Object.assign({ name: c.name, family: c.family }, E.scoreCached(c.hex, V.analysis)); });
    const sel = selHex();
    // by tier, colours alike on cloth are one swatch; by family, every library colour is shown
    const sw = function (items, merge) { return '<div class="swatches">' + (merge ? ST.mergeNear(items).map(function (m) { return swatchHtml(m.s, sel, m.also); }) : items.map(function (s) { return swatchHtml(s, sel); })).join('') + '</div>'; };
    const block = function (title, note, items, t) {
      const groups = t ? tierGroups(t, items).filter(function (g) { return g[1].length; }) : [[null, items]];
      return '<div class="tier"><h3>' + title + ' <span class="count">' + items.length + '</span></h3>' + (note ? '<p>' + note + '</p>' : '') +
        (items.length ? groups.map(function (g) { return (g[0] && (groups.length > 1 || g[1].some(function (x) { return x.tier > 2; })) ? '<p class="tier-sub">' + esc(g[0]) + '</p>' : '') + sw(g[1], !!t); }).join('') : '<p class="empty-tier">None in the library.</p>') + '</div>';
    };
    const atFace = scored.filter(function (s) { return s.tier <= 2; }).length, nDay = scored.filter(function (s) { return s.checkDaylight; }).length;
    // how settled it is, first (1.27): safe, a test settles it, or your exact skin (study.js, settledLine)
    let html = '<p class="pal-sum">' + (V.state.season !== 'winter' ? '<strong>' + V.state.season.charAt(0).toUpperCase() + V.state.season.slice(1) + '.</strong> ' : '') + esc(ST.settledLine(scored)) +
      (V.skinChecking && V.analysis && V.skinChecking === V.analysis.skinKey ? ' ' + CHECKING : '') +
      ' ' + (scored.length - atFace) + ' of the ' + scored.length + ' named colours belong below the belt or in small doses. Colours alike on cloth are shown as one.</p>';
    if (palView === 'tier') {
      html += [1, 2, 3, 4].map(function (t) {
        return block(tt(t) + ' ' + TIER_HEAD[t], E.TIER_TEXT[t].note, scored.filter(function (s) { return s.tier === t; }).sort(function (a, b) { return b.score - a.score; }), t);
      }).join('');
    } else {
      html += FAMILIES.map(function (f) {
        return block(f[1], '', scored.filter(function (s) { return s.family === f[0]; }).sort(function (a, b) { return b.lab[0] - a.lab[0]; }));
      }).join('');
    }
    // the mark's legend, in both views
    if (nDay) html += '<p class="small muted tier-dep"><span class="day-key" aria-hidden="true"></span> ' + esc(dayLegend(nDay, V.analysis)) + '</p>';
    const nGain = scored.filter(function (s) { return s.tier > 2 && E.gainsWith(s).length; }).length;
    if (nGain) html += '<p class="small muted tier-dep"><span class="gain-key" aria-hidden="true">\u2191</span> ' + nGain + ' colour' + (nGain > 1 ? 's' : '') + ' kept from the face ' + (nGain > 1 ? 'carry' : 'carries') + ' this arrow: a daylight test not yet done could bring ' + (nGain > 1 ? 'them' : 'it') + ' back to your face. Point at one to see which test, and what it would take.</p>';
    const open = ST.openTests(scored);
    if (open) html += '<p class="small muted tier-dep">' + esc(open) + '</p>';
    const box = $('#palette'); box.className = 'by-' + palView; box.innerHTML = html;
    $$('#palette .swatch').forEach(function (b) {
      b.addEventListener('click', function () { previewColour(null); selectColour(b.dataset.hex); });
      hoverPreview(b);
    });
    $$('#palView button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.view === palView)); });
    markFit();
  }
  $$('#palView button').forEach(function (b) {
    b.addEventListener('click', function () { palView = b.dataset.view; renderPalette(); });
  });
  $('#palFit').addEventListener('change', function (e) { V.state.fitMark = e.target.checked; save(); markFit(); });
  /* Pointing at a colour shows it in the selected place of the study, on the chart and in the
     line above it, without keeping it. */
  function previewColour(hex) {
    V.previewing = hex ? { slot: activePlace().slot, look: { hex: hex } } : null;
    clearTimeout(V.previewTimer); V.previewTimer = setTimeout(V.syncChart, hex ? 30 : 120);
  }
  function hoverPreview(el) {
    el.addEventListener('pointerenter', function () { previewColour(el.dataset.hex); showTry(el.dataset.hex); renderTester(el.dataset.hex); });
    el.addEventListener('pointerleave', function () { previewColour(null); showTry(null); renderTester(); });
    el.addEventListener('focus', function () { showTry(el.dataset.hex); renderTester(el.dataset.hex); });
    el.addEventListener('blur', function () { showTry(null); renderTester(); });
  }

  /* ---- Marks against the study: each palette colour tried in the selected place, with the other
     places as they are (suggest.js, fitFor). Struck through: it would break a rule; "!": it would
     bend one. The line above the chart says which rule and why. ---- */
  let fit = null;
  const FIT_WORD = { ok: 'works with the rest of the study.', care: 'Careful. ', out: 'Clashes. ' };
  function listWords(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function markFit() {
    const pl = activePlace(), on = V.state.fitMark !== false && !!V.analysis;
    fit = on ? ST.fitMarks(study(), V.analysis, nameOf) : null;
    $$('#palette .swatch').forEach(function (b) {
      const j = fit && fit.byHex[b.dataset.hex.toLowerCase()];
      b.classList.toggle('fit-out', !!j && j.state === 'out'); b.classList.toggle('fit-care', !!j && j.state === 'care');
    });
    $('#palFit').checked = V.state.fitMark !== false;
    const sum = $('#palFitSum'); sum.hidden = !on; if ($('#palFitKey')) $('#palFitKey').hidden = !on;
    if (on) {
      const others = filled().filter(function (p) { return p.key !== pl.key; }).map(function (p) { return nameOf(study()[p.key]).toLowerCase() + ' ' + p.label.toLowerCase(); });
      sum.innerHTML = '<strong>' + pl.label + '</strong>' + (others.length ? ', with ' + esc(listWords(others)) : ', on its own') + ': <strong>' + fit.n.ok + ' work</strong>' +
        (fit.n.care ? ', ' + fit.n.care + (fit.n.care === 1 ? ' needs' : ' need') + ' care <span class="fit-key care">!</span>' : '') + ', ' + fit.n.out + V.say(' clash <span class="fit-key out"></span>. Point at any colour and the line beside the chart says why.', ' clash <span class="fit-key out"></span>. Tap any colour and the line beside the chart says why.') +
        (fit.stuck.length ? '<br><span class="muted">Whatever goes ' + pl.label.toLowerCase() + ', one problem stays, because it lies between the other places. ' + esc(fit.stuck[0]) + '</span>' : '');
    }
    showTry(null);
  }
  /* The line above the chart: the colour pointed at, or the one in the selected place. */
  function showTry(hex) {
    const el = $('#tryNote'); if (!el || !V.analysis) return;
    const pl = activePlace(), cur = study()[pl.key];
    if (!hex && !cur) { V.result('colour', pl.label + ' is empty.', ''); el.innerHTML = pl.label + V.say(' is empty. Point at a colour in the palette to try one there.', ' is empty. Tap a colour in the palette to put one there.'); return; }
    const h = hex || cur, t = E.scoreColour(h, V.analysis).tier;
    let s = (hex ? 'Trying ' : '') + '<strong>' + esc(nameOf(h)) + '</strong> ' + pl.label.toLowerCase() + ' ' + tt(t) + ': ';
    // the one-line result: the colour, where, its tier, and the first sentence of the verdict
    let line = (hex ? 'Trying ' : '') + nameOf(h) + ' ' + pl.label.toLowerCase() + ' T' + t + ': ', level = '';
    if (fit) {
      const j = fit.judge(h, nameOf(h));
      s += '<span class="fit-' + j.state + '-t">' + FIT_WORD[j.state] + '</span>' + esc(j.why);
      line += FIT_WORD[j.state].trim(); level = j.state === 'out' ? 'bad' : '';
    } else {
      const note = pl.face ? E.TIER_TEXT[t].note : t > 2 ? 'Weak at the face, fine down here.' : 'Fine here.';
      s += esc(note); line += note.split('. ')[0].replace(/\.?$/, '.'); level = pl.face && t > 2 ? 'bad' : '';
    }
    el.innerHTML = s;
    V.result('colour', line, level);
  }
  function markPalette() {
    const sel = selHex();
    $$('#palette .swatch').forEach(function (b) { b.classList.toggle('sel', b.dataset.hex.toLowerCase() === sel); });
    markFit();
    markMap();
  }

  /* ---- Colour map: every hue and lightness at one strength, each square scored at the face.
     Size carries the verdict (full = tier 1, smaller = tier 2, dots = tiers 3 and 4), so the
     shape of what suits you can be read without relying on colour. ---- */
  const MAP = { cols: 36, rows: 15, cells: [], cell: 0 };
  function renderMap() {
    const cv = $('#colourMap');
    if (!cv || !V.analysis) return;
    const wCss = cv.parentNode.clientWidth;
    if (!wCss) return;
    const C = parseFloat($('#mapChroma').value);
    $('#mapHint').textContent = C < 0.05 ? 'greyed, close to neutral' : C < 0.1 ? 'muted, like most cloth' : C < 0.15 ? 'clear' : 'vivid';
    const cell = Math.max(8, Math.floor(wCss / MAP.cols)), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.style.width = cell * MAP.cols + 'px'; cv.style.height = cell * MAP.rows + 'px';
    cv.width = cell * MAP.cols * dpr; cv.height = cell * MAP.rows * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    MAP.cells = []; MAP.cell = cell; MAP.C = C;
    for (let r = 0; r < MAP.rows; r++) {
      for (let k = 0; k < MAP.cols; k++) {
        const L = 0.96 - r * 0.058, rgb = VC.oklchToRgb([L, C, k * 10]);
        if (!rgb) { MAP.cells.push(null); continue; }
        const hex = VC.rgbToHex(rgb), sc = E.scoreColour(hex, V.analysis);
        // Size carries the verdict, so it reads without relying on colour: a full square suits you
        // anywhere (T1) or as the one deliberate colour (T2, with a white dot); a small square
        // belongs away from the face (T3, T4). No square: the screen cannot show that colour.
        const full = cell - 2, w = sc.tier > 2 ? Math.max(3, Math.round(full * 0.42)) : full;
        const x = k * cell + 1 + (full - w) / 2, y = r * cell + 1 + (full - w) / 2;
        c.fillStyle = hex; c.beginPath();
        if (c.roundRect) c.roundRect(x, y, w, w, 2); else c.rect(x, y, w, w);
        c.fill();
        if (sc.tier === 2) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w - 3, y + w - 3, Math.max(1.5, w * 0.12), 0, Math.PI * 2); c.fill(); }
        MAP.cells.push({ hex: hex, tier: sc.tier, score: sc.score, L: L, h: k * 10 });
      }
    }
    markMap();
  }
  function markMap() {
    const ring = $('#mapRing'); if (!ring || !MAP.cell) return;
    const cur = study()[study().active];
    if (!cur) { ring.hidden = true; return; }
    const ok = VC.rgbToOklch(VC.hexToRgb(cur));
    const r = Math.round((0.96 - ok[0]) / 0.058), k = Math.round(ok[2] / 10) % MAP.cols;
    const near = Math.abs(ok[1] - MAP.C) < 0.035 && r >= 0 && r < MAP.rows && MAP.cells[r * MAP.cols + k];
    ring.hidden = !near;
    if (near) { ring.style.left = k * MAP.cell + 'px'; ring.style.top = r * MAP.cell + 'px'; ring.style.width = ring.style.height = MAP.cell + 'px'; }
  }
  function mapCell(e) {
    const rect = $('#colourMap').getBoundingClientRect();
    const k = Math.floor((e.clientX - rect.left) / MAP.cell), r = Math.floor((e.clientY - rect.top) / MAP.cell);
    if (k < 0 || r < 0 || k >= MAP.cols || r >= MAP.rows) return null;
    const c = MAP.cells[r * MAP.cols + k];
    return c ? Object.assign({ k: k, r: r }, c) : null;
  }
  $('#colourMap').addEventListener('pointermove', function (e) {
    const c = mapCell(e), tip = $('#mapTip');
    tip.hidden = !c; if (!c) return;
    const lab = VC.hexToLab(c.hex), nearN = D.colours.map(function (q) { return { n: q.name, d: VC.deltaE2000(lab, VC.hexToLab(q.hex)) }; }).sort(function (a, b) { return a.d - b.d; })[0];
    tip.innerHTML = '<span class="d" style="background:' + c.hex + '"></span>' + (nearN.d < 6 ? 'close to ' + esc(nearN.n) : c.hex.toUpperCase()) + ' ' + tt(c.tier) +
      '<span class="tip-w">' + { 1: 'the base', 2: 'deliberate colour', 3: 'below the belt', 4: 'away from the face' }[c.tier] + '</span>';
    tip.style.left = Math.min((c.k + 0.5) * MAP.cell, MAP.cols * MAP.cell - 80) + 'px'; tip.style.top = c.r * MAP.cell + 'px';
  });
  $('#colourMap').addEventListener('pointerleave', function () { $('#mapTip').hidden = true; MAP.hover = null; previewColour(null); showTry(null); renderTester(); });
  $('#colourMap').addEventListener('pointermove', function (e) { const c = mapCell(e); if (c && c.hex !== MAP.hover) { MAP.hover = c.hex; previewColour(c.hex); showTry(c.hex); renderTester(c.hex); } });
  $('#colourMap').addEventListener('click', function (e) { const c = mapCell(e); if (c) { previewColour(null); selectColour(c.hex); } });
  $('#mapChroma').addEventListener('input', renderMap);
  window.addEventListener('resize', function () { if (V.activeTab === 'colour') renderMap(); });

  /* Put a colour in the selected place of the study. */
  function selectColour(hex) {
    study()[study().active] = hex;
    save();
    renderStudy(); renderCombos(); markPalette(); renderTester(); renderStudySum(); V.syncChart();
  }

  /* ---- The study's three places, as a choice of where the next colour goes ---- */
  /* Whether each filled place is part of a problem with the others, as on the Dresser rows:
     the same judgement as the palette marks, for the colour already in the place. */
  function studyStatus() {
    const o = studyOutfit(), out = {};
    if (filled().length < 2) return out;
    PLACES.forEach(function (p) { if (o[p.slot]) out[p.key] = E.fitFor(o, V.analysis, p.slot).judge(o[p.slot].hex, o[p.slot].name); });
    return out;
  }
  function renderStudy() {
    const st = study(), sts = studyStatus();
    $('#study').innerHTML = PLACES.map(function (p) {
      const hex = st[p.key], act = st.active === p.key, ss = hex ? sts[p.key] : null;
      const t = hex ? E.scoreColour(hex, V.analysis).tier : null;
      return '<div class="place' + (act ? ' active' : '') + (hex ? '' : ' empty') + (ss && ss.state !== 'ok' ? ' st-' + ss.state : '') + '" data-p="' + p.key + '"' + (ss && ss.why ? ' title="' + esc(ss.why) + '"' : '') + '>' +
        '<button type="button" class="g-pick" role="radio" aria-checked="' + act + '">' +
        '<span class="chip" style="background:' + (hex || 'transparent') + '"></span>' +
        '<span class="g-text"><span class="g-name">' + p.label + '</span><span class="g-colour">' + (hex ? esc(nameOf(hex)) : 'empty: ' + p.hint) + '</span>' + VWARD.statusLine(ss) + '</span>' +
        '<span class="g-pill">' + (hex && (p.face || t > 2) ? tt(t) : '') + '</span></button>' +
        (hex ? '<button type="button" class="btn ghost small p-clear" aria-label="Clear ' + p.label.toLowerCase() + '">Clear</button>' : '') +
        '</div>';
    }).join('');
    $$('#study .place').forEach(function (row) {
      const key = row.dataset.p;
      $('.g-pick', row).addEventListener('click', function () { st.active = key; save(); renderStudy(); markPalette(); renderTester(); V.syncChart(); });
      const cl = $('.p-clear', row);
      if (cl) cl.addEventListener('click', function () { st[key] = null; st.active = key; save(); renderStudy(); renderCombos(); markPalette(); renderTester(); renderStudySum(); V.syncChart(); });
    });
    $$('.wearing').forEach(function (el) { el.textContent = activePlace().label.toLowerCase(); });
    syncThemeFromStudy();
    renderPairs();   // the pair lists follow the study (see renderPairs)
  }

  function ruleList(rules) {
    const icon = function (s) { return s >= 0.85 ? '<span class="ok">✓</span>' : s >= 0.5 ? '<span class="meh">~</span>' : '<span class="no">✕</span>'; };
    const badge = function (lv) { return '<span class="badge ' + lv.replace('/', '') + '">' + lv + '</span>'; };
    return '<ul class="rules">' + rules.map(function (x) {
      return '<li>' + icon(x.score) + '<span>' + badge(x.level) + ' ' + esc(x.text).replace(/#[0-9a-fA-F]{6}\b/g, function (h) { return '<span class="hexsw" style="background:' + h + '" role="img" aria-label="colour ' + h + '" title="' + h + '"></span>'; }) + '</span></li>';
    }).join('') + '</ul>';
  }

  /* ---- Why this colour: the colour pointed at, or the one in the selected place, scored at your
     face rule by rule. This is about you and the colour alone; the marks are about the study. ---- */
  let whyOpen = false;
  function renderTester(hexArg) {
    const pl = activePlace(), hex = hexArg || study()[pl.key];
    if (!hex) { $('#testerOut').innerHTML = V.say('<p class="small muted">Point at a colour, or put one in the study, to see why it suits you or not.</p>', '<p class="small muted">Put a colour in the study to see why it suits you or not.</p>'); return; }
    const r = E.scoreColour(hex, V.analysis);
    const head = '<div class="verdict"><span class="t">' + esc(nameOf(hex)) + '</span><span>' + tt(r.tier) + ' <span class="score">' + r.score.toFixed(2) + '</span></span></div>';
    const where = pl.face ? E.TIER_TEXT[r.tier].note
      : r.tier === 4 ? 'Below the belt: loud anywhere, allowed here as the one bold move of an outfit.'
        : r.tier === 3 ? 'Below the belt: this is where tier 3 colours belong, far enough from the face that its rules hardly apply.'
          : 'Below the belt: fine here, and it would also work at the face.';
    $('#testerOut').innerHTML = head + '<p class="small muted" style="margin:0.3rem 0 0">' + where + '</p>' +
      '<details class="face-score"' + (whyOpen ? ' open' : '') + '><summary>' + (pl.face ? 'Rule by rule' : 'How it scores at the face') + '</summary>' + ruleList(r.rules) + '</details>';
    const d = $('#testerOut details'); if (d) d.addEventListener('toggle', function () { whyOpen = d.open; });
  }

  /* ---- The study as a whole: the rules between its colours, and the step to a real outfit ---- */
  function renderStudySum() {
    const f = filled(), box = $('#studySum');
    if (f.length < 2) {
      box.innerHTML = '<h4 class="outfit-h">The study together</h4><p class="small muted">Put a colour in a second place to see how they work together.</p>';
      return;
    }
    const checks = E.checkOutfit(studyOutfit(), V.analysis).filter(function (c) { return c.group === 'colour' && c.id !== 'step' && c.id !== 'frame'; });
    const bad = checks.filter(function (c) { return c.score < 0.85; }).sort(function (a, b) { return a.score - b.score; });
    const good = checks.filter(function (c) { return c.score >= 0.85; });
    const pp = placeProblems(study());
    const ppList = pp.length ? '<ul class="rules">' + pp.map(function (x) {
      return '<li>' + (x.state === 'out' ? '<span class="no">✕</span>' : '<span class="meh">~</span>') + '<span><strong>' + esc(x.places.join(' and ')) + ':</strong> ' + esc(x.why) + '</span></li>';
    }).join('') + '</ul>' : '';
    box.innerHTML = '<h4 class="outfit-h">The study together</h4>' + ppList +
      (bad.length ? ruleList(bad) : pp.length ? '' : '<p class="small">No rule between these colours is broken.</p>') +
      (good.length ? '<details class="face-score"><summary>' + good.length + ' rule' + (good.length > 1 ? 's' : '') + ' passed</summary>' + ruleList(good) + '</details>' : '') +
      '<div class="next-step with-note"><button type="button" class="btn small" id="toOutfit">Send to the Dresser</button><span class="ns-note">Puts these colours on your outfit there: near the face on the shirt (or the outer layer, if dark), the accent on the tie or scarf, below the belt on the trousers. Your other pieces stay; Undo there takes it back.</span>' +
      '</div>';
    $('#toOutfit').addEventListener('click', studyToOutfit);
  }
  /* The study as pieces: near the face becomes the shirt when light, or the outer layer over the
     current shirt when dark; the accent a tie when the shirt has a collar, otherwise a scarf. */
  function studyToOutfit() {
    const st = study(), o = V.state.outfit, notes = [];
    VWARD.snapshot();                         // so Undo on the Dresser takes it back
    if (st.face) {
      const L = VC.hexToLab(st.face)[0];
      if (L >= 55 || !o.jacket) { o.shirt.hex = st.face; o.shirt.on = true; notes.push(nameOf(st.face) + ' ' + window.VGARM.kind('shirt', o.shirt).name.toLowerCase()); }
      else { o.jacket.hex = st.face; o.jacket.on = true; notes.push(nameOf(st.face) + ' ' + window.VGARM.kind('jacket', o.jacket).name.toLowerCase()); }
    }
    if (st.accent) {
      // the accent goes on the tie when the shirt has a collar, otherwise on a scarf
      if (window.VGARM.kind('shirt', o.shirt).tieable) { o.tie.hex = st.accent; o.tie.on = true; notes.push(nameOf(st.accent) + ' ' + window.VGARM.kind('tie', o.tie).name.toLowerCase()); }
      else { o.scarf.hex = st.accent; o.scarf.on = true; notes.push(nameOf(st.accent) + ' scarf'); }
    }
    if (st.below) { o.trousers.hex = st.below; notes.push(nameOf(st.below) + ' trousers'); }
    save();
    showTab('outfit');
    VWARD.note('From the study: ' + notes.join(', ') + '.');
  }

  /* ---- The palette card: one or two printed pages to keep, built from the same analysis. The
     browser's print dialogue saves it as a PDF. Printed colours drift from cloth, so every colour
     carries its name. ---- */
  function buildCard() {
    const a = V.analysis; if (!a) return '';
    // the card compares with the other end of the year: winter skin against summer skin
    const skinNow = E.SKIN_OF[V.state.season] || 'winter', otherName = skinNow === 'winter' ? 'summer' : 'winter';
    const other = E.analyseProfile(E.seasonProfile(V.state, otherName));
    const season = V.state.season;
    const scored = D.colours.map(function (c) { return Object.assign({ name: c.name }, E.scoreColour(c.hex, a)); });
    const chip = function (hex, name) { return '<span class="pc-c"><i style="background:' + hex + '"></i>' + esc(name) + '</span>'; };
    const bald = a.hairStyle === 'none';
    // the card says the rules in words (1.26): the numbers rest on a reading from a photo or a word, and the
    // Palette and Dresser tabs keep them for anyone who wants them
    const ceiling = a.frame[1] < 100;
    // the same bands as the engine's metal check (cool under -0.35, warm over 0.35)
    // weighed like the Dresser's metal check (engine.js, tempWeigh): settled only once a daylight comparison confirms the lean
    const unsure = a.confidence === 'confirmed' ? '' : a.confidence === 'low'
      ? ' Valet has no clear lean for you yet, so the Dresser does not hold either metal against you; a daylight comparison decides.'
      : ' Your lean comes from your eyes and counts half, so the Dresser notes the other metal but never fails it until a daylight comparison confirms it.';
    const metal = (a.tempLevel === 'cool' ? 'Silver, steel, white gold or gunmetal suit a cool lean; gold is a stray warm note.'
      : a.tempLevel === 'warm' ? 'Yellow gold or rose gold suit a warm lean; silver is the cooler alternative.'
        : 'Either suits a neutral lean.') + (a.tempLevel === 'neutral' ? '' : unsure);
    const sm = E.summary(a);
    // what the other end of the year changes at the face, grouped and in full (the profile card shows the same, shortened)
    const moves = other ? ST.tierMoves(a, other, D.colours, { a: season, b: otherName }) : [];
    const nDay = scored.filter(function (s) { return s.checkDaylight; }).length;
    const dchip = function (s) { return s.checkDaylight ? chip(s.hex, s.name).replace('class="pc-c"', 'class="pc-c day"') : chip(s.hex, s.name); };
    // colours alike on cloth as one, the others named after it (study.js, mergeNear)
    const mchip = function (m) { const c = dchip(m.s); return m.also.length ? c.replace('</span>', ' <em>(also ' + esc(m.also.map(function (x) { return x.name; }).join(', ').toLowerCase()) + ')</em></span>') : c; };
    let h = '<h1>Palette card' + (V.state.name ? ': ' + esc(V.state.name) : '') + '</h1>' +
      '<p class="pc-sub">Valet, ' + new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) + '. For your ' + season + ' colouring (' + (skinNow === 'summer' ? 'with a tan' : skinNow === 'autumn' ? 'half the summer tan' : 'untanned') + '). Printed colours are approximate: go by the names, and check cloth in daylight.</p>' +
      '<h2>Your colouring</h2><div class="pc-feats">' +
      '<span class="pc-feat"><span class="pc-dot" style="background:' + a.hex.skin + '"></span>Skin</span>' +
      (a.hex.hair ? '<span class="pc-feat"><span class="pc-dot" style="background:' + a.hex.hair + '"></span>' + (bald ? 'Brows' : 'Hair') + '</span>' : '') +
      (a.hex.eyes ? '<span class="pc-feat"><span class="pc-dot" style="background:' + a.hex.eyes + '"></span>Eyes</span>' : '') + '</div>' +
      '<p>Contrast <strong>' + a.contrastLevel + '</strong>, warm or cool <strong>' + a.tempLevel + '</strong> (' + (a.confidence === 'confirmed' ? 'from a daylight comparison' : a.confidence === 'medium' ? 'from the eyes, counted half' : 'no clear lean, not counted') + '), colour strength <strong>' + a.chromaLevel + '</strong>' + (a.clarity ? ' (from a daylight comparison)' : ' (from the eyes and hair)') + (a.paleTest ? ', pale colours at the face ' + (a.paleTest === 'blends' ? 'blend into it' : 'hold') + ' (from the daylight test)' : '') + ', depth <strong>' + a.depthLevel + '</strong>.</p>' +
      '<h2>Where each colour can go</h2><p class="pc-note">' + esc(ST.settledLine(scored)) + '</p>' +
      [1, 2, 3, 4].map(function (t) {
        const list = scored.filter(function (s) { return s.tier === t; }).sort(function (x, y) { return y.score - x.score; });
        const groups = tierGroups(t, list).filter(function (g) { return g[1].length; });
        return '<div class="pc-tier"><h3>T' + t + ' ' + TIER_HEAD[t] + ': ' + E.TIER_TEXT[t].note + '</h3>' +
          (list.length ? groups.map(function (g) { return (g[0] && groups.length > 1 ? '<p class="pc-sub2">' + esc(g[0]) + '</p>' : '') + '<div class="pc-sw">' + (t <= 2 ? ST.mergeNear(g[1]).map(mchip) : g[1].map(dchip)).join('') + '</div>'; }).join('') : '<p>None in the library.</p>') + '</div>';
      }).join('') +
      (ST.openTests(scored) ? '<p class="pc-note">' + esc(ST.openTests(scored)) + '</p>' : '') +
      (nDay ? '<p class="pc-note"><span class="day-key"></span> ' + esc(dayLegend(nDay, a)) + '</p>' : '') +
      (moves.length ? '<h2>In ' + otherName + '</h2><p class="pc-note">Only what changes near the face; a move between T3 and T4 changes nothing you wear there.</p>' + moves.map(function (g) {
        return '<div class="pc-moves"><h3>' + esc(g.title) + ' <span class="pc-note">(' + g.items.length + '; ' + esc(g.note) + ')</span></h3><div class="pc-mv">' +
          g.items.map(function (x) { return '<span class="pc-c"><i style="background:' + x.hex + '"></i>' + esc(x.name) + ' T' + x.a + ' → T' + x.b + ' <em>' + esc(x.why.short) + '</em></span>'; }).join('') + '</div></div>';
      }).join('') : '') +
      '<h2>Rules of thumb for you</h2><ul>' +
      '<li><strong>Light and dark at the face:</strong> ' + (a.contrastLevel === 'high' ? 'your face carries strong contrast, so give it some: a clearly light layer against a clearly dark one (white under navy or charcoal). An outfit all in mid tones looks flat on you.'
        : a.contrastLevel === 'low' ? 'your face carries soft contrast, so keep the steps gentle: mid and light tones, or dark with mid. Black against white is too much at your face.'
          : 'your face carries medium contrast, which gives you the most latitude: one clearly lighter or darker layer near the face is enough; avoid an outfit all in one tone.') + '</li>' +
      '<li><strong>Pattern near the face:</strong> ' + (ceiling ? 'keep it soft in light and dark; bold black and white stripes take the attention from your face.' : 'bold patterns suit your contrast.') + ' At most two patterns, at different scales, sharing a colour, with one plain layer.</li>' +
      '<li><strong>Colour:</strong> two neutrals and one colour never fails: the base (T1) for most of what you wear, one deliberate (T2) colour per outfit. A tie or square may add a second. Two shades of one colour (salmon and burgundy, sky and navy) count as one. A colour is one piece, not top and trousers together.</li>' +
      '<li><strong>Trousers:</strong> ' + esc(sm.below.map(function (c) { return c.name; }).join(', ').toLowerCase()) + '. Grey is the dressiest, tan a step down (Flusser).</li>' +
      '<li><strong>Below the belt:</strong> shoes the trousers\' depth or darker; belt matches the shoes; socks take the trousers\' colour, or a distinct tone of it.</li>' +
      '<li><strong>Metal:</strong> ' + metal + ' Keep one metal through an outfit; a two-tone watch is the exception.</li>' +
      (V.state.outfit && V.state.outfit.acc && V.state.outfit.acc.glasses && V.state.outfit.acc.glasses.on ? '<li><strong>Glasses:</strong> they sit at the face, so the Dresser judges them with the colours there' + (a.underEye === 'deep' ? '; with deep-set eyes, check that the bottom rim does not sit on the shadow' : '') + '.</li>' : '') +
      (a.redness !== 'none' ? '<li><strong>Redness:</strong> a red or pink shirt, knit or jacket picks out the red in the skin, and greens push it redder, the more so the stronger and lighter they are; dark, muted ones (burgundy, forest) do much less. In a tie, scarf or square a red is fine: it echoes the colour in your face, as Flusser suggests for a ruddy skin. Blues and greys are the calm choice.</li>' : '') +
      '</ul>' +
      (sm.tests.length ? '<h2>Daylight tests to run</h2><ul>' + sm.tests.map(function (t) { return '<li><strong>' + esc(t.title) + '.</strong> ' + esc(t.text) + '</li>'; }).join('') + '</ul>' : '');
    h += cardCombos(chip);
    if ($('#printTheme').checked) h += cardTheme(chip);
    h += '<p class="pc-foot">Tiers come from your colouring as Valet read it: contrast, warm or cool, colour strength and the effect of a colour beside the skin. They are reasoned from the menswear sources and the colour science in How it works, not measured on you: safe choices, not a verdict. If a garment looks right in daylight but breaks a rule here, trust the daylight.</p>';
    return h;
  }
  /* The card keeps only what works: combinations that pass every rule of the study this season
     (the tested ones, the saved ones and the study as it stands), and for each core colour near the
     face, the core colours that go with it. Saved combinations that fail are left out and counted. */
  function cardCombos(chip) {
    fresh();
    const sw = function (c) { return PLACES.filter(function (p) { return c[p.key]; }).map(function (p) { return chip(c[p.key], nameOf(c[p.key])); }).join(' '); };
    const key = function (c) { return PLACES.map(function (p) { return c[p.key] || ''; }).join('|'); };
    const seen = {}, rows = [];
    const add = function (c, label) { const k = key(c); if (seen[k]) return; seen[k] = 1; rows.push('<li><strong>' + esc(label) + ':</strong> ' + sw(c) + '</li>'); };
    let left = 0;
    combos().forEach(function (c) { if (comboVerdict(c).st === 'ok') add(c, c.name); else left++; });
    const st = study();
    if (filled().length > 1 && comboVerdict(st).st === 'ok') add(st, 'In the study');
    tested().forEach(function (t) { add({ face: t.face.hex, accent: t.accent.hex, below: t.below.hex }, 'Tested'); });
    let h = rows.length ? '<h2>Combinations that work</h2><p class="pc-note">Near the face, accent, below the belt. Each passes every rule this season.</p><ul class="pc-combos">' + rows.join('') + '</ul>' +
      (left ? '<p class="pc-note">' + left + ' saved combination' + (left > 1 ? 's are' : ' is') + ' left out: ' + (left > 1 ? 'they break' : 'it breaks') + ' a rule this season.</p>' : '') : '';
    const S = coreSets();
    // every core colour that goes with it: with no rule broken, then those that work with a note (1.23: the
    // card showed only the first, so a mid-tone looked as if only black went with it)
    const okWith = function (f, place) {
      return S[place].filter(function (c) { return c.hex !== f.hex; })
        .map(function (c) { const o = { face: f.hex }; o[place] = c.hex; return { c: c, st: judgePair(o).st }; })
        .filter(function (x) { return x.st !== 'no'; })
        .sort(function (a, b) { return (a.st === 'ok' ? 0 : 1) - (b.st === 'ok' ? 0 : 1); });
    };
    const names = function (l) { return pairCell(l, chip); };
    h += '<h2>What goes together</h2><p class="pc-note">For each core colour near the face, the core colours that go with it: first those that break no rule, then those that work with a note.</p>' + PAIR_KEY +
      '<table class="pc-pairs"><thead><tr><th>Near the face</th><th>Accent</th><th>Below the belt</th></tr></thead><tbody>' +
      S.face.map(function (f) { return '<tr><td>' + (E.scoreColour(f.hex, V.analysis).checkDaylight ? chip(f.hex, f.name).replace('class="pc-c"', 'class="pc-c day"') : chip(f.hex, f.name)) + '</td><td>' + names(okWith(f, 'accent')) + '</td><td>' + names(okWith(f, 'below')) + '</td></tr>'; }).join('') +
      '</tbody></table>';
    return h;
  }
  /* The key under each of the card's pair tables, with the mark itself, so the "!" is explained where it is seen. */
  const PAIR_KEY = '<p class="pc-note pc-key"><b class="pc-meh" aria-hidden="true">!</b> works, with a note: usually add something clearly lighter or darker near the face. Unmarked: breaks no rule. The Palette tab gives each note.</p>';
  /* A cell of the card's pair tables: the colours that break no rule, then those that work with a note, marked "!". */
  function pairCell(l, chip) {
    return l.length ? l.map(function (x) { return x.st === 'ok' ? chip(x.c.hex, x.c.name) : chip(x.c.hex, x.c.name).replace('class="pc-c"', 'class="pc-c meh"').replace('</span>', '<b class="pc-meh" aria-label="works with a note">!</b></span>'); }).join(' ')
      : '<span class="pc-note">none in the core palette</span>';
  }
  /* The colour built around (Build around one colour), on the card when asked for: where it can go
     on you, and, with it in that place, which core colours go with it in the other places, by the
     same pair judgement as What goes together. A colour that suits only below the belt or away from
     the face says so, with its versions that suit the face. */
  function cardTheme(chip) {
    const hex = themeHex(); if (!hex) return '';
    fresh();
    const t = E.themePalette(hex, V.analysis), plan = E.themeStudy(hex, V.analysis, t), S = coreSets();
    const name = nameOf(hex), place = plan.place === 'face' ? 'face' : 'below';
    const label = { face: 'Near the face', accent: 'Accent (tie, scarf, pocket square)', below: 'Below the belt' };
    const where = t.tier <= 2 ? 'It suits you near the face, so it can go anywhere: it is planned here near the face.'
      : t.tier === 3 ? 'It does not suit you near the face: wear it below the belt only (trousers, shoes, belt), and keep a colour that suits you at the face.'
        : 'Keep it away from your face: below the belt, or in a small piece far from it.';
    const avoid = {}; t.avoid.forEach(function (c) { avoid[c.hex.toLowerCase()] = 1; });   // kept apart, as on screen
    const okWith = function (other) {
      return S[other].filter(function (c) { return c.hex.toLowerCase() !== hex.toLowerCase() && !avoid[c.hex.toLowerCase()]; })
        .map(function (c) { const o = {}; o[place] = hex; o[other] = c.hex; return { c: c, st: judgePair(o).st }; })
        .filter(function (x) { return x.st !== 'no'; })
        .sort(function (a, b) { return (a.st === 'ok' ? 0 : 1) - (b.st === 'ok' ? 0 : 1); });
    };
    const names = function (l) { return pairCell(l, chip); };
    const others = PLACES.map(function (p) { return p.key; }).filter(function (k) { return k !== place; });
    const combo = {}; combo[place] = hex; if (plan.other) combo[place === 'face' ? 'below' : 'face'] = plan.other; if (plan.accent) combo.accent = plan.accent;
    const cv = comboVerdict(combo);
    return '<div class="pc-theme"><h2>Built around ' + esc(name) + '</h2>' +
      '<p class="pc-note">From the colour study on the Palette tab (Build around one colour), for ' + V.state.season + '.</p>' +
      '<p>' + chip(hex, name + ' T' + t.tier) + ' <strong>' + esc(t.where.title) + '.</strong> ' + esc(where) + esc(themeDay(hex)) + (t.reason && t.tier > 1 ? ' Why: ' + esc(t.reason) : '') + '</p>' +
      (t.tier > 2 && t.versions.length ? '<p><strong>Its versions that suit you at the face:</strong> ' + names(t.versions) + '</p>' : '') +
      PAIR_KEY + '<table class="pc-pairs"><thead><tr><th>Place</th><th>What goes there</th></tr></thead><tbody>' +
      '<tr><td><strong>' + label[place] + '</strong></td><td>' + chip(hex, name) + '</td></tr>' +
      others.map(function (k) { return '<tr><td>' + label[k] + '</td><td>' + names(okWith(k)) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      (cv.st === 'ok' && Object.keys(combo).length > 1 ? '<p><strong>A combination that works:</strong> ' + PLACES.filter(function (p) { return combo[p.key]; }).map(function (p) { return chip(combo[p.key], p.label + ': ' + nameOf(combo[p.key])); }).join(' ') + '</p>' : '') +
      (t.avoid.length ? '<p><strong>Keep apart from it:</strong> ' + t.avoid.map(function (c) { return esc(c.name); }).join(', ') + '.</p>' : '') + '</div>';
  }
  /* The tick sits under Build around one colour; the note beside the print button says when the
     card will include it. */
  function syncPrintTheme() {
    const nm = themeHex() ? nameOf(themeHex()) : 'this colour', on = $('#printTheme').checked;
    $('#printThemeName').textContent = nm;
    $('#printCardNote').textContent = 'A palette card to keep: your tiers, rules of thumb, the combinations that work and what goes with what' +
      (on ? ', and ' + nm + ', the colour you built around.' : '.');
  }
  $('#printTheme').addEventListener('change', function () { V.state.printTheme = $('#printTheme').checked; save(); syncPrintTheme(); });
  $('#printCardBtn').addEventListener('click', function () {
    $('#printCard').classList.remove('outfit');   // in case the outfit card's afterprint never came
    $('#printCard').innerHTML = buildCard();
    window.print();
  });


  /* Build around one colour (suggest.js, themePalette). The theme is kept with the profile. */
  function themeHex() {
    const sel = $('#themeBase');
    return sel.value === 'custom' ? $('#themeCustom').value : sel.value;
  }
  /* The list and the colour square show the same theme: a list choice sets the square; a square
     choice selects the named colour it matches, or "Your own colour" with the nearest name. */
  function syncThemeControls(hex) {
    const sel = $('#themeBase'), opt = sel.querySelector('option[value="custom"]');
    const lib = D.colours.find(function (c) { return c.hex.toLowerCase() === hex.toLowerCase(); });
    $('#themeCustom').value = hex.toLowerCase();
    if (lib) { sel.value = lib.hex; opt.textContent = 'Your own colour (use the square)'; return; }
    const lab = VC.hexToLab(hex), near = D.colours.map(function (c) { return { n: c.name, d: VC.deltaE2000(lab, VC.hexToLab(c.hex)) }; }).sort(function (a, b) { return a.d - b.d; })[0];
    sel.value = 'custom';
    opt.textContent = 'Your own colour, ' + hex.toUpperCase() + (near.d < 10 ? ' (close to ' + near.n + ')' : '');
  }
  /* What "Put … in the study" will leave in the study, place by place. */
  function toStudyNote(hex, plan) {
    const face = plan.place === 'face';
    const parts = [nameOf(hex) + (face ? ' near the face' : ' below the belt')];
    if (plan.other) parts.push(nameOf(plan.other) + (face ? ' below the belt' : ' near the face'));
    if (plan.accent) parts.push(nameOf(plan.accent) + ' as the accent');
    return 'Replaces what is in the study now with ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]) +
      ', chosen together so they work with each other' + (plan.fails ? ' as far as the theme allows' : '') + '.';
  }
  function renderTheme() {
    const hex = themeHex(), t = E.themePalette(hex, V.analysis), plan = E.themeStudy(hex, V.analysis, t);
    syncThemeControls(hex);
    syncThemeFromStudy();
    const chip = function (c, note) {
      return '<button class="theme-chip" data-hex="' + c.hex + '"' + (note ? ' title="' + esc(note) + '"' : '') + '><span class="d" style="background:' + c.hex + '"></span>' + esc(c.name) + ' ' + tt(c.tier) + '</button>';
    };
    const group = function (title, note, items, noteOf) {
      if (!items.length) return '';
      return '<div class="theme-group"><h4>' + title + '</h4><p>' + note + '</p><div class="theme-row">' + items.map(function (c) { return chip(c, noteOf ? noteOf(c) : ''); }).join('') + '</div></div>';
    };
    const lvl = t.tier <= 2 ? 'good' : t.tier === 3 ? 'ok' : 'bad';
    $('#themeOut').innerHTML =
      '<div class="theme-head ' + lvl + '"><span class="theme-sw" style="background:' + hex + '"></span><div><strong>' + esc(nameOf(hex)) + ' ' + tt(t.tier) + '</strong>' +
        '<span class="theme-where">' + esc(t.where.title) + '.</span><span class="small">' + esc(t.where.text) + esc(themeDay(hex)) + (t.reason && t.tier > 1 ? ' Why: ' + esc(t.reason) : '') + '</span></div></div>' +
      group(t.tier > 2 ? 'Its versions that suit you at the face' : '', 'The nearest colours of the same family that work at your face.', t.versions) +
      group('Neutrals to wear with it', 'They suit you near the face and separate clearly from the theme colour.', t.neutrals) +
      group('Colours that go with it', 'They suit you and relate to it: neighbours are calm, opposites lively. Use one at a time, as an accent.', t.partners, function (c) { return c.rel; }) +
      group('Keep apart from it', 'Too close to it, or competing with it. Point for the reason.', t.avoid, function (c) { return c.why; }) +
      '<div class="next-step with-note"><button type="button" class="btn small" id="themeToStudy">Put ' + esc(nameOf(hex)) + ' in the study</button><span class="ns-note">' + toStudyNote(hex, plan) + '</span></div>';
    $$('#themeOut .theme-chip').forEach(function (b) { b.addEventListener('click', function () { previewColour(null); selectColour(b.dataset.hex); }); hoverPreview(b); });
    $('#themeToStudy').addEventListener('click', function () {
      // the theme where it can go, with the neutral and accent chosen together (suggest.js,
      // themeStudy); an accent only when the theme is below the belt
      const st = study(), other = plan.place === 'face' ? 'below' : 'face';
      st[plan.place] = hex; st[other] = plan.other; st.accent = plan.accent;
      st.active = plan.place; save();
      renderStudy(); markPalette(); renderTester(); renderStudySum(); V.syncChart();
      $('#study').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    V.state.theme = hex; save();
    $('#printTheme').checked = !!V.state.printTheme; syncPrintTheme();
  }

  function fillSelects() {
    const opts = D.colours.map(function (c) { return '<option value="' + c.hex + '">' + esc(c.name) + '</option>'; }).join('');
    $('#themeBase').innerHTML = opts + '<option value="custom">Your own colour (use the square)</option>';
    const saved = V.state.theme && D.colours.find(function (c) { return c.hex.toLowerCase() === V.state.theme.toLowerCase(); });
    if (saved) $('#themeBase').value = saved.hex;
    else if (V.state.theme) { $('#themeBase').value = 'custom'; $('#themeCustom').value = V.state.theme; }
    else $('#themeBase').value = (D.colours.find(function (c) { return c.name === 'Forest'; }) || D.colours[0]).hex;
  }
  $('#themeBase').addEventListener('change', renderTheme);
  $('#themeCustom').addEventListener('input', function () {
    const h = $('#themeCustom').value, lib = D.colours.find(function (c) { return c.hex.toLowerCase() === h.toLowerCase(); });
    $('#themeBase').value = lib ? lib.hex : 'custom'; renderTheme();
  });
  // choosing "Your own colour" in the list opens the square's colour picker
  $('#themeBase').addEventListener('change', function () { if ($('#themeBase').value === 'custom') { try { $('#themeCustom').showPicker(); } catch (e) { $('#themeCustom').click(); } } });
  /* The two buttons between the theme and the study go in opposite directions, so each names the
     colour it moves: "Use Light blue from the study" (study to theme) at the top, "Put Cornflower in
     the study" (theme to study) at the bottom. */
  function studyColourForTheme() {
    const st = study(), f = filled()[0];
    return st[st.active] || (f ? st[f.key] : null);
  }
  function syncThemeFromStudy() {
    const b = $('#themeFromStudy'); if (!b) return;
    const h = studyColourForTheme(), cur = themeHex();
    const useful = !!h && (!cur || h.toLowerCase() !== cur.toLowerCase());
    b.hidden = !useful;
    if (!useful) return;
    b.innerHTML = '<span class="dd" style="background:' + h + '"></span>Use ' + esc(nameOf(h)) + ' from the study';
    b.title = 'Make ' + nameOf(h) + ', the colour selected in the study, the theme colour';
  }
  $('#themeFromStudy').addEventListener('click', function () {
    const h = studyColourForTheme(); if (!h) return;
    const lib = D.colours.find(function (c) { return c.hex.toLowerCase() === h.toLowerCase(); });
    if (lib) $('#themeBase').value = lib.hex; else { $('#themeBase').value = 'custom'; $('#themeCustom').value = h; }
    renderTheme();
  });

  function renderColour() {
    const has = !!V.analysis;
    $('#colourEmpty').hidden = has;
    $('#colourBody').hidden = !has;
    if (!has) return;
    renderCore(); renderStudy(); renderCombos(); renderPalette(); renderTester(); renderStudySum(); renderMap(); renderTheme();
  }
  /* ---- Saved combinations: the study kept under a name, with the profile (and in its file).
     Each is judged again with the current colouring and season, by the same rules as the study,
     so a combination that suited winter may show a note in summer. ---- */
  const combos = function () { if (!Array.isArray(V.state.combos)) V.state.combos = []; return V.state.combos; };
  /* The study's judgement of a combination, the same as its place cards and its summary: each
     place judged against the others (the palette marks: light-dark step, frame, near matches),
     and the rules between the colours as a group. The worst decides the mark. */
  function placeProblems(c) { return ST.placeProblems(c, V.analysis, nameOf); }
  function comboVerdict(c) { return ST.comboVerdict(c, V.analysis, nameOf); }
  function renderCombos() {
    const box = $('#combos'), list = combos(), st = study();
    const same = function (c) { return PLACES.every(function (p) { return (c[p.key] || '') === (st[p.key] || ''); }); };
    $('#comboSave').disabled = !filled().length;
    if (!list.length) { box.innerHTML = '<p class="small muted combo-empty">Saved combinations appear here, judged again for the season you are in.</p>'; return; }
    box.innerHTML = '<h4 class="outfit-h">Saved combinations</h4><ul class="combos">' + list.map(function (c, i) {
      const v = comboVerdict(c);
      return '<li class="' + (same(c) ? 'on' : '') + '"><button type="button" class="combo-open" data-i="' + i + '" title="' + esc(v.why) + '">' +
        '<span class="combo-sw">' + PLACES.map(function (p) { return '<i style="background:' + (c[p.key] || 'transparent') + '"' + (c[p.key] ? '' : ' class="none"') + ' title="' + esc(p.label + ': ' + (c[p.key] ? nameOf(c[p.key]) : 'empty')) + '"></i>'; }).join('') + '</span>' +
        '<span class="combo-name">' + esc(c.name) + '</span><span class="combo-m ' + v.st + '">' + v.mark + '</span></button>' +
        '<button type="button" class="combo-rm" data-i="' + i + '" aria-label="Delete ' + esc(c.name) + '">✕</button></li>';
    }).join('') + V.say('</ul><p class="small muted">Click one to put it back in the study. ✓ no rule broken, ! worth knowing, ✕ a rule fails; point at it for why.</p>', '</ul><p class="small muted">Tap one to put it back in the study. ✓ no rule broken, ! worth knowing, ✕ a rule fails; put it back in the study to see why.</p>');
    $$('.combo-open', box).forEach(function (b) {
      b.addEventListener('click', function () {
        const c = list[+b.dataset.i], s2 = study();
        PLACES.forEach(function (p) { s2[p.key] = c[p.key] || null; });
        $('#comboName').value = c.name; save();
        renderStudy(); renderCombos(); markPalette(); renderTester(); renderStudySum(); V.syncChart();
      });
    });
    $$('.combo-rm', box).forEach(function (b) {
      b.addEventListener('click', function () { list.splice(+b.dataset.i, 1); save(); renderCombos(); });
    });
  }
  $('#comboSave').addEventListener('click', function () {
    const st = study(), f = filled(); if (!f.length) return;
    const name = $('#comboName').value.trim() || f.map(function (p) { return nameOf(st[p.key]); }).join(', ');
    const list = combos(), c = { name: name.slice(0, 60) };
    PLACES.forEach(function (p) { c[p.key] = st[p.key] || null; });
    const at = list.findIndex(function (x) { return x.name.toLowerCase() === c.name.toLowerCase(); });
    if (at >= 0) list[at] = c; else list.unshift(c);
    if (list.length > 24) list.length = 24;
    $('#comboName').value = c.name; save(); renderCombos();
    const b = $('#comboSave'); b.textContent = at >= 0 ? 'Updated' : 'Saved'; clearTimeout(b._t); b._t = setTimeout(function () { b.textContent = 'Save'; }, 1500);
  });
  $('#comboName').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#comboSave').click(); });
  $('#studyClear').addEventListener('click', function () {
    const st = study(); PLACES.forEach(function (p) { st[p.key] = null; }); st.active = 'face';
    $('#comboName').value = ''; save();
    renderStudy(); renderCombos(); markPalette(); renderTester(); renderStudySum(); V.syncChart();
  });
  function renderCore() {
    $('#corePal').innerHTML = '<h3>Your core palette <span class="season-tag">' + V.state.season + '</span></h3>' +
      V.say('<p class="small muted">The best of each tier for your colouring this season, chosen so that no two look alike. It is built from your profile, so the study and the theme never change it. Click a colour to put it in the study, ', '<p class="small muted">The best of each tier for your colouring this season, chosen so that no two look alike. It is built from your profile, so the study and the theme never change it. Tap a colour to put it in the study, ') + '<span class="wearing">' + esc(activePlace().label.toLowerCase()) + '</span>.</p>' +
      coreRows(V.analysis, true) +
      // the third step of the welcome's path: from the palette to an outfit
      '<div class="next-step with-note"><button type="button" class="btn small" id="toDresser">Next: try an outfit</button><span class="ns-note">The Dresser checks a whole outfit. Choose the best colours there gives each piece the colour that works best with the rest; or put colours in the study here and send them over.</span></div>';
    $('#toDresser').addEventListener('click', function () { showTab('outfit'); });
    $$('#corePal button.gl-c').forEach(function (b) { b.addEventListener('click', function () { previewColour(null); selectColour(b.dataset.hex); }); hoverPreview(b); });
    renderPairs();
  }

  /* ---- What goes together: the core palette tells what suits you one colour at a time; this says
     which of its colours go with each other. Choose a colour for near the face, and every other
     core colour is tried with it, as an accent and below the belt, by the study's rules (so it is
     the same as putting the pair in the study and reading the marks). Under it, a few tested
     combinations of three, all from the core palette. Pair results are kept until the profile
     or season changes. Its parts are drawn as they are worked out (renderPairs, below). ---- */
  let pairPick = ST.newPick(); let pairCache = Object.assign(ST.newCache(), { key: null });
  // the analysis is rebuilt whenever anything in the profile or the season changes, so it is the key
  function pairKey() { return V.analysis; }
  const fresh = function () { if (pairCache.key !== pairKey()) pairCache = Object.assign(ST.newCache(), { key: pairKey() }); };
  // a colour chosen near the face (study.js, newPick): dropped with the profile it was chosen for (main.js, applyState),
  // and as soon as a change takes it out of the core palette, whichever tab is open (main.js, update)
  function dropPairPick() { pairPick = ST.newPick(); }
  function keepPairPick() { ST.keepPick(pairPick, V.analysis); }
  function coreSets() { return ST.coreSets(V.analysis); }
  function judgePair(c) { fresh(); return ST.judgePair(c, V.analysis, nameOf, pairCache); }
  // the tested combinations at once, for the printed card: what is left of them is done in one go
  const trioSteps = function () { return pairCache.steps || (pairCache.steps = ST.testedSteps(V.analysis, nameOf, pairCache)); };
  function tested() { fresh(); return pairCache.trios || ST.finish(trioSteps()); }

  /* The work behind What goes together, a little at a time (1.50; until then in one go, which held the page). One job
     at a time, for one analysis: first the two lists for the colour near the face, then the tested combinations. Each
     slice runs for about SLICE ms, then the page may answer a tap or draw before the next. A change of profile or season
     stops the job and starts another; another colour near the face, or a change of the study, replaces only its lists.
     With the Palette open it starts at once, otherwise when the browser is idle and the profile has not changed for
     600 ms (a slider being dragged).
     job: { a, lists: what is left of the lists' steps or null, sig: what they are for (listsFor), draw: called with
     the lists, end: called when all is done }. V.pairsWorking tells the browser tools (tools/settle.py). */
  const SLICE = 12, clock = function () { return performance.now(); }, soon = new MessageChannel();
  /** @type {{ a: any, lists: any, sig: string, draw: (l: any) => void, end: () => void } | null} */
  let job = null;
  let warmLater = 0, idleLater = 0, posted = false;
  function stopPairs() {
    clearTimeout(warmLater);
    if (idleLater) window.cancelIdleCallback(idleLater);
    idleLater = 0; job = null; V.pairsWorking = false;
  }
  function startPairs(j) { stopPairs(); job = j; V.pairsWorking = true; nextSlice(); }
  // a message, not a timer: a browser makes repeated timers wait 4 ms each, and idle calls far longer
  function nextSlice() { if (!posted) { posted = true; soon.port2.postMessage(0); } }
  soon.port1.onmessage = function () { posted = false; if (job) pairSlice(job); };
  function pairSlice(j) {
    if (j.a !== V.analysis) { stopPairs(); return; }
    if (j.lists) {
      const r = ST.slice(j.lists, SLICE, clock);
      if (r.done) { j.lists = null; j.draw(r.value); }
    } else if (!pairCache.trios) ST.slice(trioSteps(), SLICE, clock);
    if (j.lists || !pairCache.trios) nextSlice(); else { stopPairs(); j.end(); }
  }
  // which lists: the colour near the face, and the study's other places when it has that colour there
  function listsFor(face, st) { return [face].concat(st.face === face ? [st.accent || '', st.below || ''] : []).join('|'); }
  // ahead of need: the library scored, then the lists for the colour they will open on, asked without choosing it (a copy of the choice)
  function* aheadSteps(a) {
    yield* ST.scoreSteps(a);
    const st = Object.assign({}, V.state.study), face = ST.faceFor(Object.assign({}, pairPick), st.face, a);
    return yield* ST.bothSteps(face, st, a, nameOf, pairCache);
  }
  const nothing = function () { /* worked out ahead of need: nothing to draw */ };
  function warmPairs() {
    if (job && job.a === V.analysis) return;
    stopPairs();
    warmLater = setTimeout(function () {
      const run = function () {
        idleLater = 0;
        if (!V.analysis || job) return;
        fresh(); if (pairCache.trios) return;
        startPairs({ a: V.analysis, lists: aheadSteps(V.analysis), sig: '', draw: nothing, end: nothing });
      };
      if (window.requestIdleCallback) idleLater = requestIdleCallback(run, { timeout: 2000 }); else run();
    }, 600);
  }

  /* What the panel shows, part by part: the colours near the face, the lists, the tested combinations. listsOf and
     triosOf: the analysis each was worked out for, or null when it is not on the page; skin: the colouring they are for
     (engine.js, skinKey: the profile's colouring and the season); face, trios: what its buttons act on; study: the
     study's colour near the face when it was drawn. */
  const NONE = { skin: null, listsOf: null, triosOf: null, face: null, trios: [], study: undefined };
  let shown = NONE, tapped = false;
  /* Draws What goes together. What is known is drawn at once; the rest follows in slices:
     - another profile or season: the old lists and combinations go at once, and "Working out" stands in their place;
     - the same colouring judged again, when the background skin check ends: everything stays, under the Palette's
       "Checking your exact skin" line, and changes once, when all of the new is ready;
     - another colour near the face, or a change of the study: the colour is marked at once, and the lists on the page,
       which say which colour they are for, stay, dimmed, until the new ones replace them.
     While anything is still to come the panel keeps its height, so nothing under it moves until the end. */
  function renderPairs() {
    const box = $('#pairs'), a = V.analysis; if (!box || !a) return;
    fresh();
    const st = Object.assign({}, study()), face = ST.faceFor(pairPick, st.face, a), sig = listsFor(face, st);
    const chosen = tapped || shown.study !== st.face; tapped = false;
    if (job && job.sig === sig && job.a === a) return;   // on its way
    if (!$('.pairs-top', box)) box.innerHTML = '<div class="pairs-top"></div><div class="pairs-check"></div><div class="pairs-lists"></div><div class="pairs-trios"></div>';
    if (shown.skin !== a.skinKey) shown = Object.assign({}, NONE, { skin: a.skinKey });
    shown.study = st.face;
    const steps = ST.bothSteps(face, st, a, nameOf, pairCache), first = steps.next();   // stops before any work, so done only if all is known
    const again = !!shown.listsOf && shown.listsOf !== a && !chosen, ready = first.done && !!pairCache.trios;
    let lists = first.done ? first.value : null;
    const draw = function () {
      keepFocus(box, function () {
        put($('.pairs-top', box), topHtml(face));
        if (lists) { put($('.pairs-lists', box), listsHtml(face, st, lists)); shown.listsOf = a; shown.face = face; }
        else if (!shown.listsOf) put($('.pairs-lists', box), '<p class="small muted">' + WORKING + '</p>');
        if (pairCache.trios) { put($('.pairs-trios', box), triosHtml(pairCache.trios)); shown.triosOf = a; shown.trios = pairCache.trios; }
        else if (!shown.triosOf) put($('.pairs-trios', box), shown.listsOf ? '<p class="small muted">Working out the tested combinations…</p>' : '');
      });
      $('.pairs-lists', box).classList.toggle('waiting', !lists && !!shown.listsOf);
      drawCheck();
    };
    // the Palette's own line, while the check runs and until everything on the panel is judged with its answer
    const drawCheck = function () {
      const old = [shown.listsOf, shown.triosOf].some(function (x) { return x && x !== a; });
      put($('.pairs-check', box), old || V.skinChecking === a.skinKey ? '<p class="small">' + CHECKING + '</p>' : '');
    };
    if (!ready && !box.style.minHeight && box.offsetHeight) box.style.minHeight = box.offsetHeight + 'px';
    if (ready || !again) draw(); else drawCheck();
    const end = function () { box.style.minHeight = ''; sayPairs(again ? 'What goes together is worked out again for your exact skin.' : '', again); };
    if (ready) { stopPairs(); end(); return; }
    if (!again) sayPairs(shown.listsOf ? 'Working out what goes with ' + nameOf(face) + '…' : WORKING, false, true);
    startPairs({ a: a, lists: lists ? null : steps, sig: sig, draw: function (l) { lists = l; if (!again) draw(); }, end: function () { draw(); end(); } });
  }
  const WORKING = 'Working out which of your core colours go together…';
  // a part is written only when it changes, so its buttons stay the same ones
  const written = new WeakMap();
  function put(el, html) { if (written.get(el) !== html) { el.innerHTML = html; written.set(el, html); } }
  /* Redrawing keeps the keyboard's place: the button that had the focus has it again, or, when it is gone, the colour
     chosen near the face. */
  function keepFocus(box, draw) {
    const had = /** @type {HTMLElement} */ (document.activeElement), inside = had && had !== box && box.contains(had), row = /** @type {HTMLElement | null} */ (inside && had.closest('.gl-row'));
    const same = function (b) { const r = /** @type {HTMLElement | null} */ (b.closest('.gl-row')); return b.id === had.id && b.dataset.hex === had.dataset.hex && b.dataset.k === had.dataset.k && (r ? r.dataset.place : '') === (row ? row.dataset.place : ''); };
    draw();
    if (!inside || box.contains(had)) return;
    const to = $$('button', box).find(same) || $('.pair-pick .on', box);
    if (to) to.focus({ preventScroll: true });
  }
  /* For a screen reader: a line of its own that is only heard (index.html, #pairsSay, role=status, so it waits for the
     reader to finish). It says that the lists are being worked out only if that takes more than 300 ms, and then that
     they are ready. The visible words are not a live region, or everything would be said twice. */
  let sayLater = 0, said = false;
  function sayPairs(text, always, working) {
    const el = $('#pairsSay'); clearTimeout(sayLater);
    if (working) { sayLater = setTimeout(function () { said = true; el.textContent = text; }, 300); return; }
    if (said || always) el.textContent = text || 'What goes together is ready.';
    said = false;
  }

  const pairChip = function (c, cls, title, attrs) {
    return '<button type="button" class="gl-c' + (cls ? ' ' + cls : '') + '" data-hex="' + c.hex + '"' + (attrs || '') + (title ? ' title="' + esc(title) + '"' : '') + '><i style="background:' + c.hex + '"></i>' + esc(c.name) + '</button>';
  };
  function topHtml(face) {
    return '<h3>What goes together</h3>' +
      V.say('<p class="small muted">Your core palette says what suits you, one colour at a time. Choose one for near the face, and every other core colour is tried with it as an accent and below the belt, by the same rules as the study. Point at a colour for the reason.</p>', '<p class="small muted">Your core palette says what suits you, one colour at a time. Choose one for near the face, and every other core colour is tried with it as an accent and below the belt, by the same rules as the study. Tap a colour for the reason.</p>') +
      '<div class="gl-chips pair-pick" role="radiogroup" aria-label="Colour near the face">' + coreSets().face.map(function (c) { return pairChip(c, c.hex === face ? 'on' : '', null, ' role="radio" aria-checked="' + (c.hex === face) + '"'); }).join('') + '</div>' +
      // said once here rather than in every note (skin.js leaves it out of the study's)
      '<p class="small muted">A clash with your skin fails an outfit only when it holds for every skin close to yours; one that depends on your exact skin is a note.</p>';
  }
  function listsHtml(face, st, lists) {
    // When the study has this colour near the face, each list is judged with the study's other
    // place in it too, so a combination can be built a step at a time: face, then below, then accent.
    const ctx = st.face === face ? st : null;
    const withOther = function (place) {
      const other = place === 'accent' ? 'below' : 'accent';
      return ctx && ctx[other] ? ' <span class="pair-ctx">with ' + esc(nameOf(ctx[other])) + (other === 'below' ? ' below the belt' : ' as the accent') + ', from the study</span>' : '';
    };
    const group = function (title, place) {
      const row = function (st, words) {
        const l = lists[place].filter(function (x) { return x.v.st === st; });
        return l.length ? '<div class="pl-row"><span class="pl-lab ' + st + '">' + words + '</span><div class="gl-chips">' + l.map(function (x) { return pairChip(x.c, 'pk-' + st, x.v.why); }).join('') + '</div></div>' : '';
      };
      return '<div class="gl-row" data-place="' + place + '"><div class="gl-h"><strong>' + title + '</strong>' + withOther(place) + '</div><div class="pair-lists">' +
        row('ok', '✓ goes with it') + row('meh', '! with care') + row('no', '✕ not with it') + '</div></div>';
    };
    const name = coreSets().face.find(function (c) { return c.hex === face; }).name;
    return '<p class="pair-for">With <strong>' + esc(name) + '</strong> near the face:</p>' +
      group('Accent (tie, scarf, pocket square)', 'accent') + group('Below the belt', 'below') +
      '<div class="pair-actions"><button type="button" class="btn ghost small" id="pairToStudy">Put ' + esc(name) + ' in the study, near the face</button></div>';
  }
  function triosHtml(trios) {
    return trios.length ? '<h4 class="outfit-h">Tested combinations from your core palette</h4><ul class="combos trios">' + trios.map(function (t, i) {
      return '<li><button type="button" class="combo-open" data-t="' + i + '" data-k="' + [t.face.hex, t.accent.hex, t.below.hex].join('|') + '" title="Put it in the study"><span class="combo-sw"><i style="background:' + t.face.hex + '"></i><i style="background:' + t.accent.hex + '"></i><i style="background:' + t.below.hex + '"></i></span>' +
        '<span class="combo-name">' + esc(t.face.name) + ', ' + esc(t.accent.name) + ' accent, ' + esc(t.below.name) + ' below</span><span class="combo-m ok">✓</span></button></li>';
    }).join('') + V.say('</ul><p class="small muted">Each passes every rule of the study: near the face, the accent, below the belt. Click one to put it in the study, then save it or send it to the Dresser. To test any other pair yourself, put a colour in the study, choose another place, and read the palette: a plain swatch goes with what is there, "!" bends a rule, struck through clashes.</p>', '</ul><p class="small muted">Each passes every rule of the study: near the face, the accent, below the belt. Tap one to put it in the study, then save it or send it to the Dresser. To test any other pair yourself, put a colour in the study, choose another place, and read the palette: a plain swatch goes with what is there, "!" bends a rule, struck through clashes.</p>') : '';
  }
  // one listener for the whole panel: its parts are redrawn at different times
  $('#pairs').addEventListener('click', function (e) {
    const b = /** @type {HTMLElement} */ (e.target).closest('button'), face = shown.face; if (!b) return;
    if (b.closest('.pair-pick')) { pairPick.hex = b.dataset.hex; tapped = true; renderPairs(); }
    else if (b.id === 'pairToStudy') selectPlaceColour('face', face);
    else if (b.closest('.pair-lists')) {
      // the colour goes into the study beside this face colour; the study's other place stays,
      // unless the study had another colour near the face, when it is emptied with it
      const place = /** @type {HTMLElement} */ (b.closest('.gl-row')).dataset.place, st = study();
      if (st.face !== face) { PLACES.forEach(function (p) { st[p.key] = null; }); st.face = face; $('#comboName').value = ''; }
      previewColour(null); selectPlaceColour(place, b.dataset.hex);
    } else if (b.closest('.trios')) {
      const t = shown.trios[+b.dataset.t], st = study();
      st.face = t.face.hex; st.accent = t.accent.hex; st.below = t.below.hex; st.active = 'accent'; $('#comboName').value = '';
      save(); renderStudy(); renderCombos(); markPalette(); renderTester(); renderStudySum(); V.syncChart();
      $('#study').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  /* Put a colour in one place of the study and select that place. */
  function selectPlaceColour(place, hex) {
    const st = study(); st[place] = hex; st.active = place; save();
    renderStudy(); renderCombos(); markPalette(); renderTester(); renderStudySum(); V.syncChart();
  }



  Object.assign(V, { PLACES });
})();
