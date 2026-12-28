/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — Files (demo, open, save), How it works, the update cycle, the welcome window and start-up.
   Part of the interface; the parts share window.VAPP (see core.js). */
// @ts-check
(function () {
  'use strict';
  const V = window.VAPP;
  const { $, $$, D, E, cleanProfile, esc, fillSelects, load, mountChart, nameOf, newSummer, normOutfit, normWardrobe, refreshEffects, renderColour, renderHair, renderMeasures, renderProfileCard, renderSamplers, renderSeason, save, showTab, showYouPane, syncChart, upgrade, warmPairs } = V;
  Object.assign(V, { update });

  /* ---------- Demo, import, export ---------- */
  function applyState(s) {
    s = V.glassesToOutfit(Object.assign({}, s), V.state.outfit);   // frames from an older profile go on the outfit
    V.state = {
      name: s.name || '', note: s.note || '',
      samples: Object.assign({ white: null, skin: null, hair: null, eyes: null }, s.samples || {}),
      useWhite: s.useWhite !== false,
      measurements: Object.assign({}, s.measurements || {}),
      // the garment readings some measurements were worked out from (1.31; body.js, fromGarment)
      measureFrom: Object.assign({}, s.measureFrom || {}),
      redness: s.redness || 'none', underEye: s.underEye || 'none', undertone: E.UNDERTONES.indexOf(s.undertone) >= 0 ? s.undertone : null,
        clarity: E.CLARITIES.indexOf(s.clarity) >= 0 ? s.clarity : null, paleTest: E.PALE_TESTS.indexOf(s.paleTest) >= 0 ? s.paleTest : null,
      photoNote: V.photoNoteFor(Object.assign({ useWhite: true }, s), V.state.photoNote),   // what to ask about once (core.js, 1.52)
      eyeName: typeof s.eyeName === 'string' && window.VDATA.features.eyes.some(function (e) { return e.id === s.eyeName; }) ? s.eyeName : null,
      hairStyle: E.HAIR[s.hairStyle] ? s.hairStyle : 'short',
      manual: Object.assign({}, s.manual || {}),
      grey: Math.max(0, Math.min(100, +s.grey || 0)), named: Object.assign({}, s.named || {}), fitMark: s.fitMark !== undefined ? s.fitMark !== false : V.state.fitMark !== false,
      season: window.VGARM.normSeason(s.season || V.state.season), summer: newSummer(s.summer),
      // the body's shape goes with its measurements, so erase and the demo reset it
      outfit: normOutfit(s.outfit || V.state.outfit),
      // a profile without a wardrobe (the demo, an old file) keeps the one you have, and so for what follows (KEEPS names
      // it), but not the study: its colours were chosen for the profile that goes, so it starts empty (1.52)
      wardrobe: normWardrobe(Array.isArray(s.wardrobe) ? s.wardrobe : V.state.wardrobe), study: s.study || null, shape: s.shape && typeof s.shape === 'object' ? s.shape : {},
      period: s.period || V.state.period || 'classic', combos: Array.isArray(s.combos) ? s.combos.filter(function (c) { return c && typeof c.name === 'string' && ['face', 'accent', 'below'].every(function (k) { return c[k] == null || /^#[0-9a-f]{6}$/i.test(c[k]); }); }).slice(0, 24) : (V.state.combos || []), theme: s.theme || V.state.theme, fitCheck: window.VFIT.clean(s.fitCheck || V.state.fitCheck),
      // like the wardrobe: a profile without colours from photos keeps the ones you have
      myColours: window.VPHOTOS.cleanColours(Array.isArray(s.myColours) ? s.myColours : V.state.myColours),
      // and the same for your garments
      garments: window.VCLOSET.normGarments(Array.isArray(s.garments) ? s.garments : V.state.garments)
    };
    forgetSkinChecks(); V.clearPhoto();   // the old profile's skin results and its photo go with it (1.49)
    V.dropPairPick();   // a colour chosen in What goes together belongs to the profile it was chosen for (1.48)
    syncInputs(); update();
  }
  function syncInputs() {
    $('#useWhite').checked = V.state.useWhite;
    $('#redness').value = V.state.redness; $('#underEye').value = V.state.underEye; $('#undertone').value = V.state.undertone || ''; $('#clarity').value = V.state.clarity || ''; $('#paleTest').value = V.state.paleTest || '';
    renderHair();
    renderMeasures();
  }
  function loadDemo() { applyState(JSON.parse(JSON.stringify(D.demo))); fileNote(''); }
  /* Buttons that replace or erase the profile ask for a second click: the first turns the button
     into the question, the second does it; after a few seconds it goes back. */
  function confirmed(btn, question, action) {
    if (btn.dataset.armed) { clearTimeout(+btn.dataset.armed); delete btn.dataset.armed; btn.textContent = btn.dataset.label; btn.classList.remove('armed'); action(); return; }
    btn.dataset.label = btn.textContent; btn.textContent = question; btn.classList.add('armed');
    btn.dataset.armed = String(setTimeout(function () { delete btn.dataset.armed; btn.textContent = btn.dataset.label; btn.classList.remove('armed'); }, 4000));
  }
  const hasProfile = function () { return !!(V.state.samples.skin || (V.state.named && V.state.named.skin) || Object.keys(V.state.measurements || {}).some(function (k) { return V.state.measurements[k] > 0; })); };
  $('#loadDemo').addEventListener('click', function (e) {
    if (!hasProfile() || V.state.name === D.demo.name) { loadDemo(); return; }
    confirmed(e.currentTarget, V.say('Replace your profile? Click again', 'Replace your profile? Tap again'), loadDemo);
  });
  $('#demoTop').addEventListener('click', function (e) { e.preventDefault(); if (!hasProfile()) loadDemo(); else { showTab('you'); $('#loadDemo').click(); $('#loadDemo').scrollIntoView({ block: 'center' }); } });
  $('#demoFromColour').addEventListener('click', function (e) { e.preventDefault(); loadDemo(); renderColour(); mountChart(); });
  /* The saved file carries the palette for both seasons, with the colouring and the reading it was
     built from, so the file is readable on its own. On opening, the colouring is the source: the
     palette is rebuilt from it with the current rules, and any colour whose tier differs from the
     saved palette is listed. A file with a palette but no colouring gets its colouring from the
     palette, as set by hand. */
  const VERSION = '1.57';
  function paletteFor(season) {
    const a = E.analyseProfile(E.seasonProfile(V.state, season)); if (!a) return null;
    const r1 = function (x) { return Math.round(x * 10) / 10; };
    return {
      colouring: { skin: a.hex.skin, hair: a.hairBase || null, eyes: a.hex.eyes || null, grey: a.grey, hairStyle: a.hairStyle },
      reading: { contrast: r1(a.contrast), contrastLevel: a.contrastLevel, depth: r1(a.depth), depthLevel: a.depthLevel,
        temperature: a.tempLevel, chroma: r1(a.chroma), chromaLevel: a.chromaLevel, confidence: a.confidence },
      core: (function () {
        const sm = E.summary(a), nh = function (l) { return l.map(function (c) { return { name: c.name, hex: c.hex }; }); };
        return { base: nh(sm.neutrals), colour: nh(sm.colours), deliberate: nh(sm.deliberate), below: nh(sm.below),
          echo: E.echoes(a).map(function (c) { return { name: c.name, hex: c.hex, of: c.of }; }) };
      })(),
      tiers: [1, 2, 3, 4].map(function (t) {
        return { tier: t, title: E.TIER_TEXT[t].title, note: E.TIER_TEXT[t].note,
          colours: D.colours.filter(function (c) { return E.scoreColour(c.hex, a).tier === t; }).map(function (c) { return { name: c.name, hex: c.hex }; }) };
      })
    };
  }
  function tierMap(block) {
    const m = {};
    ((block && block.tiers) || []).forEach(function (t) { (t.colours || []).forEach(function (c) { if (c && c.hex) m[c.hex.toLowerCase()] = { tier: t.tier, name: c.name }; }); });
    return m;
  }
  const hexOk = function (h) { return typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h); };
  /* Colouring taken from a palette-only file. */
  function colouringFromPalette(s) {
    const w = s.palette.winter.colouring, su = s.palette.summer && s.palette.summer.colouring;
    s.samples = { white: null, skin: w.skin, hair: hexOk(w.hair) ? w.hair : null, eyes: hexOk(w.eyes) ? w.eyes : null };
    s.manual = { skin: true, hair: true, eyes: true }; s.named = {};
    if (w.grey != null) s.grey = w.grey;
    if (w.hairStyle) s.hairStyle = w.hairStyle;
    if (su && hexOk(su.skin)) s.summer = su.skin.toLowerCase() === w.skin.toLowerCase() ? { mode: 'same' } : { mode: 'own', samples: { white: null, skin: su.skin }, manual: { skin: true } };
  }
  /* What a file holds besides the profile, in words: "3 saved outfits (2 marked), 59 garments…". */
  function contents(s) {
    const n = function (x, one, many) { return x ? x + ' ' + (x === 1 ? one : many) : 'no ' + many; };
    const w = Array.isArray(s.wardrobe) ? s.wardrobe : [], g = Array.isArray(s.garments) ? s.garments : [], c = Array.isArray(s.myColours) ? s.myColours : [];
    const m = w.filter(function (x) { return x && x.mark; }).length;
    return 'your profile and outfit, ' + n(w.length, 'saved outfit', 'saved outfits') + (m ? ' (' + m + ' marked)' : '') + ', ' + n(g.length, 'garment', 'garments') + ', ' + (c.length ? c.length + ' of My colours' : 'nothing in My colours');
  }
  /* What applyState keeps when a file lacks it, in words, and only what there is to keep (1.52). Each entry: whether the
     file has its own, as applyState reads it, and the words for what is there now ('' when nothing was set). */
  const isList = function (v) { return Array.isArray(v); }, isSet = function (v) { return !!v; };
  const count = function (one, many) { return function (v) { const n = (v || []).length; return n ? n + ' ' + (n === 1 ? one : many) : ''; }; };
  const KEEPS = [
    { key: 'outfit', has: isSet, words: function (v) { return JSON.stringify(normOutfit(v)) === JSON.stringify(normOutfit(null)) ? '' : 'the outfit'; } },
    { key: 'wardrobe', has: isList, words: count('saved outfit', 'saved outfits') },
    { key: 'garments', has: isList, words: count('garment', 'garments') },
    { key: 'myColours', has: isList, words: count('of My colours', 'of My colours') },
    { key: 'combos', has: isList, words: count('saved combination', 'saved combinations') },
    { key: 'theme', has: isSet, words: function (v) { return v ? 'the theme colour' : ''; } },
    { key: 'fitCheck', has: isSet, words: function (v) { return JSON.stringify(window.VFIT.clean(v)) === JSON.stringify(window.VFIT.clean(null)) ? '' : 'what you entered on the Fit tab'; } },
    { key: 'period', has: isSet, words: function (v) { return v && v !== 'classic' ? 'the period' : ''; } },
    { key: 'season', has: isSet, words: function (v) { return v && v !== 'winter' ? 'the season' : ''; } },
    { key: 'fitMark', has: function (v) { return v !== undefined; }, words: function (v) { return v === false ? 'the choice not to mark colours against the study' : ''; } }
  ];
  function keptWords(s, now) { return KEEPS.map(function (k) { return k.has(s[k.key]) ? '' : k.words(now[k.key]); }).filter(Boolean); }
  function listed(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function openFile(s, fileName) {
    if (!s || typeof s !== 'object' || (s.app && s.app !== 'valet')) throw new Error('not valet');
    const pal = s.palette && s.palette.winter ? s.palette : null;
    const hasColouring = !!(s.samples && (s.samples.skin || (s.named && s.named.skin)));
    const fromPalette = !hasColouring && pal && pal.winter.colouring && hexOk(pal.winter.colouring.skin);
    if (!hasColouring && !fromPalette && !s.outfit) throw new Error('empty');
    if (fromPalette) colouringFromPalette(s);
    cleanProfile(s);
    upgrade(s);
    const kept = keptWords(s, V.state);
    applyState(s);
    const what = s.name ? '“' + s.name + '”' : fileName;
    let msg;
    if (fromPalette) msg = 'Opened ' + what + '. It held a palette but no colouring, so the colouring was taken from the palette, as set by hand.';
    else if (!pal) msg = 'Opened ' + what + '. It was saved before files carried the palette; the palette is built from its colouring.';
    else {
      const changed = [];
      ['winter', 'summer'].forEach(function (season) {
        if (!pal[season]) return;
        const was = tierMap(pal[season]), now = tierMap(paletteFor(season));
        Object.keys(now).forEach(function (h) { if (was[h] && was[h].tier !== now[h].tier) changed.push(now[h].name + ' ' + was[h].tier + '→' + now[h].tier + ' (' + season + ')'); });
      });
      msg = 'Opened ' + what + '. ' + (!changed.length ? 'The palette matches the one saved in the file.'
        : changed.length + ' colour' + (changed.length > 1 ? 's sit' : ' sits') + ' in a different tier from the saved palette' + (s.valet && s.valet !== VERSION ? ' (saved with Valet ' + s.valet + '; the rules have changed since)' : '') +
          '. The palette shown follows the current rules: ' + changed.slice(0, 8).join(', ') + (changed.length > 8 ? ' and ' + (changed.length - 8) + ' more' : '') + '.');
    }
    msg += ' Valet now has ' + contents(V.state).replace('your profile and outfit, ', '') + '.' + (kept.length ? ' Kept from before, because the file has none: ' + listed(kept) + '.' : '');
    fileNote(msg);
  }
  function fileNote(msg) { const n = $('#fileNote'); n.textContent = msg || ''; n.hidden = !msg; }
  /* Everything in one file (but the photo crops). Returns what it holds, in words. */
  function saveFile() {
    const out = Object.assign({ app: 'valet', version: 2, valet: VERSION, saved: new Date().toISOString().slice(0, 10) }, V.state);
    if (V.analysis) out.palette = { season: V.state.season, winter: paletteFor('winter'), summer: paletteFor('summer') };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'valet-' + ((V.state.name || 'profile').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profile') + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    return contents(out) + (out.palette ? ', and the palette for winter and summer.' : '. There is no colouring yet, so the file has no palette.');
  }
  $('#exportBtn').addEventListener('click', function () { fileNote('Saved everything: ' + saveFile()); });
  $('#importInput').addEventListener('change', function (e) {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) {
      try { openFile(JSON.parse(t), f.name); } catch (err) { fileNote('That file is not a Valet profile.'); }
    });
    e.target.value = '';
  });
  $('#clearBtn').addEventListener('click', function (e) { confirmed(e.currentTarget, V.say('Erase your profile? Click again', 'Erase your profile? Tap again'), eraseProfile); });
  function eraseProfile() {
    applyState({}); fileNote('');
    $('#photoHint').textContent = 'No photo loaded. You can also set the colours by hand below.';
  }

  /* ---------- Erase everything (1.49) ----------
     Removes Valet's own entries from the browser, by name (V.STORED), after a window that offers the file first.
     Then the page opens afresh, so nothing of the old profile is left in its memory either; from the removal until
     then nothing is saved (V.erased). Another window with Valet open would write its profile back at its next
     change, so it opens afresh too. */
  let eraseFrom = null;
  function openErase() {
    eraseFrom = document.activeElement;
    $('#eraseNote').hidden = true; $('#eraseOv').hidden = false; document.body.classList.add('ov-open');
    $('#eraseSave').focus();
  }
  function closeErase() {
    $('#eraseOv').hidden = true; document.body.classList.remove('ov-open');
    if (eraseFrom && eraseFrom.focus) eraseFrom.focus();
  }
  function openAfresh() {
    V.erased = true; forgetSkinChecks(); V.clearPhoto();
    location.replace(location.pathname + '?erased');   // another address, so the browser does not fill the old values back in
  }
  function eraseEverything() {
    V.erased = true;
    V.STORED.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } });
    openAfresh();
  }
  $('#eraseAllBtn').addEventListener('click', openErase);
  $('#eraseCancel').addEventListener('click', closeErase);
  $('#eraseClose').addEventListener('click', closeErase);
  $('#eraseOv').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeErase(); });
  $('#eraseSave').addEventListener('click', function () {
    $('#eraseNote').textContent = 'The file holds ' + saveFile() + ' Check that it is in your downloads before you erase.';
    $('#eraseNote').hidden = false;
  });
  $('#eraseGo').addEventListener('click', eraseEverything);
  document.addEventListener('keydown', function (e) {
    if ($('#eraseOv').hidden) return;
    if (e.key === 'Escape') { closeErase(); return; }
    if (e.key === 'Tab') {   // keep focus inside the window
      const f = $$('#eraseOv button'), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });
  window.addEventListener('storage', function (e) { if (e.key === V.STORED[0] && e.newValue === null) openAfresh(); });

  /* ---------- How it works: table of contents ---------- */
  function buildToc() {
    $('#howToc').innerHTML = $$('#howArticle section:not([hidden])').map(function (s) {
      return '<a href="#' + s.id + '">' + esc($('h2', s).textContent) + '</a>';
    }).join('') + '<button type="button" class="btn ghost small toc-all" id="howOpenAll">Open every section</button>';
    // each section's detail is folded under its "In brief" (1.33): one button opens or folds them all
    $('#howOpenAll').addEventListener('click', function () {
      const all = $$('#howArticle details.sec-more'), open = all.some(function (d) { return !d.open; });
      all.forEach(function (d) { d.open = open; });
      this.textContent = open ? 'Fold every section' : 'Open every section';
    });
    $$('#howToc a').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        document.getElementById(a.getAttribute('href').slice(1)).scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ---------- Update cycle ---------- */
  /* A photo's skin range judged whole (1.41): js/skinworker.js reads the face at every hex colour of the range in
     the background, once per profile (engine.js, exactSkin: kept by the skin's hex and the rest of the profile it
     is read with). Until it is done, and in a browser that cannot run it, the points of the range stand in, and
     the Palette says the check is running. The last four results are kept in the browser for this version, each
     filed under the colouring it is for: a season or an edit keeps them, erasing or replacing the profile removes
     them (1.49). */
  const EXACT_STORE = 'valet.exactSkin';
  let skinWorker = null, starting = true;   // starting: until the page has drawn once
  V.skinChecking = null;
  function keptExact() {
    try { const x = JSON.parse(localStorage.getItem(EXACT_STORE)); return x && x.version === VERSION && Array.isArray(x.entries) ? x.entries : []; } catch (e) { return []; }
  }
  function dropExact() { try { localStorage.removeItem(EXACT_STORE); } catch (e) { /* storage unavailable */ } }
  /** The profile is erased or replaced: stop its check, and forget every result, saved or in memory. */
  function forgetSkinChecks() {
    if (skinWorker) skinWorker.terminate();
    skinWorker = null; V.skinChecking = null; V.skinCheckFailed = undefined;
    E.exactSkin.clear(); dropExact();
  }
  function checkExactSkin() {
    const a = V.analysis;
    if (!a || !E.exactSkin.pending(a)) return;
    const key = a.skinKey, kept = keptExact().find(function (x) { return x[0] === key; });
    if (kept) { E.exactSkin.set(key, kept[1]); return; }
    if (V.skinChecking === key || V.skinCheckFailed === key) return;
    if (skinWorker) skinWorker.terminate();
    const stop = function () { if (skinWorker) skinWorker.terminate(); skinWorker = null; V.skinChecking = null; };
    try { skinWorker = new Worker('js/skinworker.js?v=' + VERSION); } catch (e) { stop(); V.skinCheckFailed = key; return; }
    V.skinChecking = key;
    const mine = skinWorker;   // a check that was stopped may have an answer on its way: it is neither used nor saved (1.49)
    skinWorker.onmessage = function (ev) {
      if (skinWorker !== mine) return;
      E.exactSkin.set(ev.data.key, ev.data.tiers);
      try {
        localStorage.setItem(EXACT_STORE, JSON.stringify({ version: VERSION, entries: [[ev.data.key, ev.data.tiers]].concat(keptExact().filter(function (x) { return x[0] !== ev.data.key; })).slice(0, 4) }));
      } catch (e) { /* storage unavailable */ }
      stop();
      update(true);
    };
    skinWorker.onerror = function () { if (skinWorker !== mine) return; stop(); V.skinCheckFailed = key; update(true); };
    skinWorker.postMessage({ key: key, profile: JSON.parse(key) });
  }
  function update(keepSamplers) {
    V.analysis = E.analyseProfile(E.seasonProfile(V.state));
    checkExactSkin();
    V.keepPairPick();
    warmPairs();
    renderSeason();
    if (!starting || V.stored) save();   // opening the page with nothing stored stores nothing (1.49)
    if (!keepSamplers) renderSamplers(); else refreshEffects();
    if (starting) V.profileCardLater(); else renderProfileCard();   // at the start the tab is not known yet: drawn after route, below (1.51)
    if ($('#tab-colour').classList.contains('active')) renderColour();
    if (V.activeTab === 'outfit') VWARD.render();
    mountChart();
  }

  load();
  // results saved by another version are never used; before 1.49 they could be those of an erased profile
  if (!keptExact().length) dropExact();
  fillSelects();
  syncInputs();
  buildToc();
  update();
  starting = false;
  const hash = (location.hash || '').slice(1);
  VWARD.init({
    state: function () { return V.state; }, analysis: function () { return V.analysis; }, nameOf: nameOf, save: save,
    commit: function () { save(); syncChart(); if (V.activeTab === 'colour') renderColour(); },
    preview: function (slot, look) {
      V.previewing = slot ? { slot: slot, look: look } : null;
      clearTimeout(V.previewTimer); V.previewTimer = setTimeout(syncChart, slot ? 30 : 120);
    },
    resetOutfit: function () { const locks = V.state.outfit.locks; V.state.outfit = normOutfit(null); V.state.outfit.locks = locks; },
    setOutfit: function (o) { V.state.outfit = normOutfit(o); },
    normWardrobe: normWardrobe, version: VERSION,
    analysisFor: function (season) { return E.analyseProfile(E.seasonProfile(V.state, season)); },
    season: function () { return V.state.season; }
  });
  VPHOTOS.init({
    state: function () { return V.state; }, analysis: function () { return V.analysis; }, save: save,
    changed: function () { save(); syncChart(); VWARD.render(); }
  });
  // open the tab named in the address (#proportion, #fit…)
  /* The address names a tab, and for the Palette a pane (#colour/pairs). It is read at load and whenever
     it changes while Valet is open (a link inside the page, a bookmark, the browser's back button). */
  function route(h) {
    const top = h.split('/')[0], sub = h.split('/')[1];
    if (top === 'colour' || top === 'palette') { V.showPalPane(sub || 'colours'); showTab('colour'); return true; }
    if (['you', 'outfit', 'how', 'proportion', 'fit'].indexOf(top) >= 0) { showTab(top); return true; }
    if (top === 'measurements') { showTab('you'); showYouPane('body'); return true; }
    // two sections of How it works: the Roadmap, how far to trust each part (1.31), and Privacy, what Valet keeps (1.49)
    if (top === 'roadmap' || top === 'privacy') { showTab('how'); setTimeout(function () { const r = document.getElementById('h-' + top); if (r) r.scrollIntoView({ block: 'start' }); }, 0); return true; }
    return false;
  }
  // a link inside How it works to a passage in a folded section opens the fold first (1.33)
  $('#howArticle').addEventListener('click', function (e) {
    const a = e.target && /** @type {HTMLElement} */ (e.target).closest ? /** @type {HTMLElement} */ (e.target).closest('a[href^="#"]') : null;
    const t = a && document.getElementById(a.getAttribute('href').slice(1));
    if (t && t.closest('details:not([open])')) { e.preventDefault(); window.VWHY.reveal(t); t.scrollIntoView({ block: 'start' }); }
  });
  window.addEventListener('beforeprint', function () { $$('#howArticle details.sec-more').forEach(function (d) { d.open = true; }); });
  route(hash);
  if (V.activeTab === 'you') V.showProfileCard();
  window.addEventListener('hashchange', function () { route((location.hash || '').slice(1)); });
  /* ---------- Welcome: what Valet is and how to use it ----------
     Shown once on the first visit, then from the version tag in the masthead. Escape, the close
     button or a click outside it closes it; focus goes back where it was. */
  const WELCOME = 'valet.welcome.v1';
  let welcomeFrom = null;
  function openWelcome() {
    welcomeFrom = document.activeElement;
    $('#welcomeDemo').hidden = hasProfile();
    $('#welcomeDemoLine').hidden = hasProfile();
    $('#welcomeStart').textContent = hasProfile() ? 'Back to my colouring' : 'Set my colouring';
    $('#welcomeOv').hidden = false; document.body.classList.add('ov-open');
    $('#welcomeClose').focus();
  }
  function closeWelcome(then) {
    $('#welcomeOv').hidden = true; document.body.classList.remove('ov-open');
    try { localStorage.setItem(WELCOME, '1'); } catch (e) { /* storage unavailable */ }
    if (then) then(); else if (welcomeFrom && welcomeFrom.focus) welcomeFrom.focus();
  }
  $('#verTag').addEventListener('click', openWelcome);
  $('#welcomeClose').addEventListener('click', function () { closeWelcome(); });
  $('#welcomeOv').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeWelcome(); });
  $('#welcomeStart').addEventListener('click', function () { closeWelcome(function () { showTab('you'); }); });
  $('#welcomeDemo').addEventListener('click', function () { closeWelcome(function () { loadDemo(); showTab('colour'); }); });
  // the same, from the link in "What it takes" near the top, so a phone reader need not scroll to the buttons
  $('#welcomeDemoLink').addEventListener('click', function (e) { e.preventDefault(); $('#welcomeDemo').click(); });
  $('#welcomeHow').addEventListener('click', function () { closeWelcome(function () { showTab('how'); }); });
  document.addEventListener('keydown', function (e) {
    if ($('#welcomeOv').hidden) return;
    if (e.key === 'Escape') { closeWelcome(); return; }
    if (e.key === 'Tab') {   // keep focus inside the window
      const f = $$('#welcomeOv button:not([hidden]), #welcomeOv a[href]'), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });
  let seen = false;
  try { seen = !!localStorage.getItem(WELCOME); } catch (e) { seen = true; }
  if (location.search === '?erased') {   // after Erase everything: say so, once
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file:// */ }
    $('#welcomeErased').hidden = !!V.stored;
  }
  if (!seen && !hash) openWelcome();

  /* ---------- How to start: the start card on the You tab (1.25) ----------
     Opens by itself the first time the You tab is shown (not while the welcome is open), and from
     How to start at the top of the tab. Same handling as the welcome: Escape, the button or a click
     outside closes it, focus goes back where it was. */
  const START = 'valet.start.v1';
  let startFrom = null;
  function openStart() {
    startFrom = document.activeElement;
    $('#startDemo').hidden = hasProfile();
    $('#startOv').hidden = false; document.body.classList.add('ov-open');
    $('#startClose').focus();
  }
  function closeStart(then) {
    $('#startOv').hidden = true; document.body.classList.remove('ov-open');
    try { localStorage.setItem(START, '1'); } catch (e) { /* storage unavailable */ }
    if (then) then(); else if (startFrom && startFrom.focus) startFrom.focus();
  }
  V.onYou = function () {
    let done = false;
    try { done = !!localStorage.getItem(START); } catch (e) { done = true; }
    if (!done && $('#welcomeOv').hidden && $('#startOv').hidden) openStart();
  };
  $('#startOpen').addEventListener('click', openStart);
  $('#startClose').addEventListener('click', function () { closeStart(); });
  $('#startOv').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeStart(); });
  $('#startWords').addEventListener('click', function () {
    closeStart(function () { V.showYouPane('colour'); V.activeSampler = 'skin'; V.update(); const el = $('#samplers'); if (el) { el.scrollIntoView({ block: 'start' }); const h = $('#samplers .sampler.active .s-head'); if (h) h.focus(); } });
  });
  $('#startPhoto').addEventListener('click', function () {
    closeStart(function () { V.showYouPane('colour'); const t = $('.photo-tools'); if (t) { t.scrollIntoView({ block: 'center' }); const b = $('.photo-tools label.btn'); if (b) b.focus(); } });
  });
  $('#startDemo').addEventListener('click', function () { closeStart(function () { loadDemo(); showTab('colour'); }); });
  document.addEventListener('keydown', function (e) {
    if ($('#startOv').hidden) return;
    if (e.key === 'Escape') { closeStart(); return; }
    if (e.key === 'Tab') {
      const f = $$('#startOv button:not([hidden]), #startOv a[href]'), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });
  if (V.activeTab === 'you') V.onYou();

  // arrow keys move between the choices of a segmented control
  document.addEventListener('keydown', function (e) {
    const t = /** @type {HTMLElement} */ (e.target), b = t.closest && t.closest('.seg[role="radiogroup"] button');
    if (!b || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const all = $$('button', b.parentNode), n = all[(all.indexOf(b) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
    n.focus(); n.click(); e.preventDefault();
  });
})();
