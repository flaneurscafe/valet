/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — The You tab: colour samplers and the photo, measurements and their guide, the season switch, the profile card.
   Part of the interface; the parts share window.VAPP (see core.js). */
// @ts-check
(function () {
  'use strict';
  const V = window.VAPP;
  const { $, $$, D, E, HELPER_TEXT, MEASURES, SAMPLERS, VC, esc, infoBtn, save, showTab } = V;
  Object.assign(V, { coreRows, refreshEffects, renderHair, renderMeasures, profileCardLater, renderProfileCard, showProfileCard, renderSamplers, renderSeason, showGuide });

  /* ---------- Samplers ----------
     Each feature can come from the photo or be chosen by name. A name stands for a typical colour
     (data.js, features), so nobody has to mix a skin tone on sliders; the sliders are still there
     under "Fine-tune the colour" for anyone who wants them. Under every feature one paragraph
     says what the choice has just changed, and why. */
  const F = D.features;
  const byId = function (list, id) { return list.find(function (x) { return x.id === id; }); };
  function lchHex(L, C, h) { const r = h * Math.PI / 180; return VC.labToHex([L, C * Math.cos(r), C * Math.sin(r)]); }
  function hairTone(base, toneId) { return base.red || base.level === 1 ? F.hair.tones[1] : (byId(F.hair.tones, toneId) || F.hair.tones[1]); }
  /* The colour a name stands for. */
  function namedHex(key, n) {
    if (key === 'skin') { const d = byId(F.skin.depths, n.id), t = byId(F.skin.tones, n.tone) || F.skin.tones[1]; return lchHex(d.L, d.C, 57 + t.dh); }
    if (key === 'hair') { const h = byId(F.hair.bases, n.id), t = hairTone(h, n.tone); return lchHex(h.L, h.C * t.kC, h.h + t.dh); }
    return byId(F.eyes, n.id).hex;
  }
  function namedLabel(key, n) {
    if (key === 'skin') { const t = byId(F.skin.tones, n.tone) || F.skin.tones[1]; return byId(F.skin.depths, n.id).name + (t.id === 'neutral' ? '' : ', ' + t.name.toLowerCase() + ' undertone'); }
    if (key === 'hair') { const h = byId(F.hair.bases, n.id), t = hairTone(h, n.tone); return t.id === 'natural' ? h.name : t.name + ' ' + h.name.toLowerCase(); }
    return byId(F.eyes, n.id).name;
  }
  /* The name closest to any colour, so a photo sample or a hand-set colour can be read in words. */
  function nearestNamed(key, hex) {
    const lab = VC.hexToLab(hex);
    if (key === 'skin') {
      const lch = VC.labToLch(lab), lean = (lch[2] - E.PARAMS.neutralHue) / E.PARAMS.leanSpan;   // the engine's own scale (±12° since 1.23)
      const d = F.skin.depths.slice().sort(function (x, y) { return Math.abs(x.L - lab[0]) - Math.abs(y.L - lab[0]); })[0];
      return { id: d.id, tone: lean < -0.35 ? 'pink' : lean > 0.35 ? 'golden' : 'neutral' };
    }
    let all = [];
    if (key === 'hair') F.hair.bases.forEach(function (h) { (h.red || h.level === 1 ? [F.hair.tones[1]] : F.hair.tones).forEach(function (t) { all.push({ id: h.id, tone: t.id }); }); });
    else all = F.eyes.map(function (e) { return { id: e.id }; });
    all.forEach(function (n) { n.d = VC.deltaE2000(lab, VC.hexToLab(namedHex(key, n))); });
    return all.sort(function (x, y) { return x.d - y.d; })[0];
  }
  function greyWord(g) { return g <= 0 ? 'none' : g <= 15 ? 'a few' : g <= 40 ? 'some grey' : g <= 65 ? 'salt and pepper' : g <= 90 ? 'mostly grey' : 'white'; }
  const SLIDERS = {
    skin: { L: [20, 96], h: [25, 85, 'pinker', 'more golden'], C: [4, 40] },
    hair: { L: [5, 92], h: [20, 100, 'redder', 'more ash-yellow'], C: [0, 45] },
    eyes: { L: [10, 75], h: [0, 360, 'hue', ''], C: [0, 45] }
  };
  const WHY = {
    skin: 'Your skin is what every colour is judged against. Its depth decides which colours separate from your face and which blend into it; its undertone shifts that colour only slightly. Warm or cool comes from your eyes.',
    hair: 'Hair frames the face. The light-dark step between hair and skin is most of what writers on men’s dress call your contrast, and the clothes beside your face look right when their own light-dark step is about as strong.',
    brows: 'With no hair, the brows are the darkest line left on the face, so they stand in for hair. They are a thin line, not a frame, and count a little less.',
    eyes: 'Eyes are small, so they matter most at talking distance. They add to your contrast, and repeating their colour in a shirt or tie is the oldest trick for drawing attention to them.'
  };
  const marks = {};   // where each sample was taken on the photo (not stored)
  const fineOpen = {};  // which "Fine-tune" panels are open (not stored)
  let summerAsk = null;  // "Deeper tan" or "From a summer photo" chosen, before a depth or a photo sets it (not stored; 1.47)

  const SEASON_LABEL = {
    white: { label: 'White reference, summer photo', sub: 'only needed if your summer skin comes from a new photo' },
    skin: { label: 'Skin in summer', sub: 'cheek or forehead, no shine' }
  };
  const summerOn = function () { return V.state.season === 'summer'; };
  /* Where a feature is kept: in summer, skin and its white paper live in their own store. */
  function store(key) { return summerOn() && (key === 'skin' || key === 'white') ? V.state.summer : V.state; }
  /* Set again by the person: no longer to be asked about (core.js, photoPattern). */
  function asked(key) { if (Array.isArray(V.state.photoNote)) V.state.photoNote = V.state.photoNote.filter(function (k) { return k !== key; }); }
  function setSample(key, hex, byHand, named, keepAsk) {
    const st = store(key);
    st.samples[key] = hex; V.state.note = '';
    st.manual[key] = !!byHand;
    // a new eye sample needs its own confirmation, except that a photo replacing a name you picked keeps that name
    if (key === 'eyes') V.state.eyeName = !byHand && hex && st.named.eyes ? st.named.eyes.id : null;
    if (named) st.named[key] = named; else delete st.named[key];
    if (st === V.state.summer && key === 'skin') { V.state.summer.mode = hex ? 'own' : 'estimate'; summerAsk = null; }
    if (byHand) delete marks[key];
    if (st === V.state && !keepAsk) asked(key);
  }
  /* The colour a sample stands for: a photo's sample corrected by its white paper, once, and a colour set by hand or
     by name as it is (engine.js, corrected). Every name, button, slider and picker below starts from this one, as the
     profile card and the palette do; until 1.52 most of them started from the sample as photographed. In summer
     without a summer sample it is the skin worked out from winter. */
  function trueColour(key, season) { return E.corrected(E.seasonProfile(V.state, season || (summerOn() ? 'summer' : 'winter')), key); }
  /* The undertone a summer skin starts from: the winter one. A tan darkens skin and adds a little
     red; it does not turn pink skin golden (Jiang et al. 2022: hue angle moved 0.5 to 2.4°). */
  function summerTone() {
    const c = trueColour('skin', 'winter'), w = V.state.named.skin || (c ? nearestNamed('skin', c) : null);
    return { tone: w ? w.tone : 'neutral' };
  }
  function pickNamed(key, n, keepAsk) { setSample(key, namedHex(key, n), true, n, keepAsk); V.update(); }
  const dot = function (hex) { return '<i class="fx-dot" style="background:' + hex + '"></i>'; };

  /* One paragraph under each feature: what the current choice sets, and why that matters. */
  function effectHtml(key) {
    const a = V.analysis;
    if (!a || !a.hex[key]) return '';
    const bald = V.state.hairStyle === 'none';
    if (key === 'skin') {
      // the depth by the chips' own names (the one nearest in L*), and whose skin it is (1.47; until then the three bands of depthLevel)
      const whose = { winter: 'your winter skin', spring: 'your winter skin, which spring uses', summer: 'your summer skin', autumn: 'your autumn skin, halfway between winter and summer' }[V.state.season] || 'your skin';
      return '<strong>What this sets.</strong> The depth of ' + whose + ': ' + byId(F.skin.depths, nearestNamed('skin', a.hex.skin).id).name + ', and with your hair and eyes, your contrast. ' +
        'The skin\'s hue does not set warm or cool: your eyes do (How it works, section 3).';
    }
    if (key === 'hair') {
      const e = a.edges.find(function (x) { return x.key === 'hair'; }), feat = bald ? 'brows' : 'hair';
      const C = {
        low: 'Your face is drawn in soft steps, so soft steps suit the clothes beside it: mid-blue on pale blue rather than black on white.',
        medium: 'Most combinations work. The two edges to watch are very stark pairs (black with white) and very flat ones (pale on pale).',
        high: 'Your face has a strong light-dark step and can hold one in the clothes: navy with white. Pale on pale leaves it unframed.'
      };
      let s = '<strong>What this sets.</strong> Light-dark step between ' + feat + ' and skin: ' + Math.round(e.dL) + '. Your contrast: <strong>' + a.contrastLevel + '</strong> (' + Math.round(a.contrast) + ')' +
        (a.contrastEdge && a.contrastEdge.key !== 'hair' ? ', set by the ' + a.contrastPair.replace('skin – ', '') + ', which give the stronger step' : '') + '. ' + C[a.contrastLevel];
      if (a.noGrey) {
        const was = Math.round(a.noGrey.hairStep), now = Math.round(e.dL), d = now - was;
        s += '</p><p class="s-effect"><strong>What the grey does.</strong> Grey and coloured strands are too fine to see apart, so at talking distance your ' + feat + (bald ? ' read as ' : ' reads as ') + dot(a.hex.hair) + ' rather than ' + dot(a.hairBase) + '. ' +
          (Math.abs(d) < 3 ? 'The step to your skin barely moves (' + was + ' to ' + now + '): this colour and grey are about equally light.'
            : 'The step to your skin ' + (d < 0 ? 'closes' : 'opens') + ' from ' + was + ' to ' + now + (d < 0 ? ', because grey is nearer your skin than the colour was' : ', because grey is further from your skin than the colour was') + '.') + ' ' +
          (a.noGrey.contrastLevel !== a.contrastLevel ? 'Your contrast moves from ' + a.noGrey.contrastLevel + ' to ' + a.contrastLevel + ', and the palette follows.' : 'Your contrast stays ' + a.contrastLevel + '.') +
          (a.noGrey.chromaLevel !== a.chromaLevel ? ' Your colouring also reads more ' + a.chromaLevel + ', so very vivid colours ask for more care.' : '');
      }
      return s;
    }
    const e = a.edges.find(function (x) { return x.key === 'eyes'; });
    const ec = E.echoes(a).filter(function (c) { return c.of === 'eyes'; });
    return '<strong>What this sets.</strong> Light-dark step between iris and skin: ' + Math.round(e.dL) + '. ' + leanWords(a) + ' ' +
      (ec.length ? 'Colours that echo your eyes: ' + ec.map(function (c) { return dot(c.hex) + esc(c.name) + ' ' + V.tt(c.tier); }).join(', ') + '.' : '');
  }
  /* What the eyes set: warm or cool (engine.js, analyseProfile; How it works, section 3). */
  const EYE_WORDS = { light: 'light (blue or grey)', dark: 'dark brown', between: 'between light and dark', unknown: 'not set', unconfirmed: 'from a photo, not confirmed' };
  function leanWords(a) {
    const T = {
      cool: 'Blues, greys and blue-reds such as burgundy sit easily at your face; camel, mustard and orange pull against it.',
      warm: 'Earth colours, cream and warm reds sit easily at your face; icy blues and stark white pull against it.',
      neutral: 'Neither side is held against you.'
    };
    if (a.undertone) return 'Warm or cool: ' + a.tempLevel + ', from your daylight comparison. ' + T[a.tempLevel];
    if (a.eyeClass === 'unconfirmed') return 'Your eye colour is not confirmed yet: choose its name above, and it sets warm or cool.';
    if (a.confidence === 'medium') return 'Your eyes read ' + EYE_WORDS[a.eyeClass] + ', which gives a ' + a.tempLevel + ' lean, counted half: observers chose ' +
      (a.tempLevel === 'cool' ? 'cooler, softer' : 'warmer, more vivid') + ' clothes for faces with such eyes, though only women\'s faces have been tested. ' + T[a.tempLevel];
    return 'Your eyes read ' + EYE_WORDS[a.eyeClass] + (a.eyeClass === 'light' || a.eyeClass === 'dark'
      ? ', but your skin is darker than any face tested so far'
      : a.eyeClass === 'between' ? ', which the experiments did not test' : '') + ', so warm or cool does not count at your face.';
  }
  function refreshEffects() {
    $$('#samplers [data-fx]').forEach(function (el) { el.innerHTML = '<p class="s-effect">' + effectHtml(el.dataset.fx) + '</p>'; el.hidden = !effectHtml(el.dataset.fx); });
  }

  /* The Summer skin control (1.47): four choices, all of them buttons that do something, the depth chips
     under "Deeper tan", the winter and summer skins side by side with the change in words, and what Valet
     knows about the summer skin it uses. Until 1.47 "My own" was a disabled button set from elsewhere on the tab. */
  function summerSet() {   // the kind of summer skin in force
    const su = V.state.summer;
    return su.mode === 'same' ? 'same' : su.mode === 'own' ? (su.named.skin ? 'deeper' : 'photo') : 'light';
  }
  function summerKind() { return summerAsk || summerSet(); }   // the kind shown as chosen
  function summerInForce() {
    const su = V.state.summer;
    return su.mode === 'same' ? 'your winter skin' : su.mode === 'own' ? (su.named.skin ? 'the depth you picked' : 'your summer photo') : 'the light-tan estimate';
  }
  function depthName(hex) { return byId(F.skin.depths, nearestNamed('skin', hex).id).name; }
  function itaOf(hex) { const l = VC.hexToLab(hex); return Math.atan2(l[0] - 50, l[2]) * 180 / Math.PI; }
  function summerSkinHtml(n) {
    const kind = summerKind(), pending = !!summerAsk;
    const opts = [['same', 'Hardly tan'], ['light', 'Light tan'], ['deeper', 'Deeper tan'], ['photo', 'From a summer photo']];
    const w = trueColour('skin', 'winter'), su = trueColour('skin', 'summer');
    const tone = n ? n.tone : summerTone().tone;
    let extra = '';
    if (kind === 'deeper') extra = '<div class="s-row"><span class="s-lab">The depth you reach by late August</span>' +
      chipsHtml('skin', F.skin.depths, n && n.id, function (d) { return namedHex('skin', { id: d.id, tone: tone }); }) + '</div>';
    else if (kind === 'photo') extra = '<p class="small">' + (V.state.summer.samples.skin && !n ? 'Your summer skin comes from a photo. To take it again, ' : 'Choose a photo taken in late summer, in daylight with the white paper beside your face, then ') +
      V.say('click your cheek in it while Skin in summer is open.', 'tap your cheek in it while Skin in summer is open.') + '</p>' +
      '<p><button type="button" class="btn small" data-summer-photo>Choose a summer photo</button></p>';
    if (pending) extra += '<p class="small muted">Until you ' + (kind === 'deeper' ? 'pick a depth' : 'sample a summer photo') + ', Valet uses ' + summerInForce() + '.</p>';
    // the change, in words: the depth by the chips' names, and the lightness
    let change = '';
    if (w && su) {
      const dw = depthName(w), ds = depthName(su), lw = VC.hexToLab(w)[0], ls = VC.hexToLab(su)[0];
      change = Math.abs(ls - lw) < 0.5 && dw === ds ? 'The same as winter.'
        : (dw === ds ? 'Depth ' + dw + ' in both' : 'Depth ' + dw + ' in winter, ' + ds + ' in summer') + ': lightness L* ' + Math.round(lw) + ' → ' + Math.round(ls) + (ls < lw ? ', darker' : ', lighter') + '.';
    }
    // what Valet knows about it, true for 1.46's point tan: no extra doubt for the estimate yet
    let honest;
    if (kind === 'same') honest = 'Chosen by you, for skin that hardly tans: Valet uses your winter skin, and its doubt, all year.';
    else if (kind === 'deeper') honest = 'Set by you from a word, so it is judged with a word’s doubt.';
    else if (kind === 'photo') honest = 'A summer photo is judged like your winter one, with a photo’s doubt.';
    else {
      const ita = w ? itaOf(w) : null, P = E.PARAMS.tanStudyITA;
      honest = '<strong>Estimated, not measured.</strong> Your winter skin with the average change measured on the forehead and cheek of 103 students in north-east China after two weeks outdoors in late summer (Jiang et al. 2022). ' +
        (ita != null && ita > P.veryLight ? 'No one in that study had skin as light as yours, so for you the figure is an assumption. '
          : ita != null && ita > P.light ? 'Only 3 of that study’s readings were as light as your skin, so for you the figure is close to an assumption. ' : '') +
        'A tan varies from person to person, and your summer skin may differ more than this. Valet doesn’t yet widen the doubt for this: it judges the estimate with your winter skin’s own doubt.';
    }
    const sw = function (hex, label) { return '<figure class="su-sw"><i style="background:' + (hex || 'transparent') + '"></i><figcaption class="small muted">' + label + '</figcaption></figure>'; };
    return '<div class="s-row su-row"><span class="s-lab">Summer skin' + infoBtn('season') + '</span><div class="seg su-seg" role="radiogroup" aria-label="Summer skin">' +
      opts.map(function (o) { return '<button type="button" role="radio" data-summer="' + o[0] + '" aria-checked="' + (o[0] === kind) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      extra +
      '<div class="su-change">' + sw(w, 'Winter') + '<span aria-hidden="true" class="muted">→</span>' + sw(su, 'Summer') + '<p class="small">' + change + '</p></div>' +
      '<p class="small muted">' + honest + '</p>';
  }
  function chipsHtml(key, items, sel, hexFor, guess) {
    return '<div class="chips">' + items.map(function (it) {
      return '<button type="button" class="chip' + (sel === it.id ? ' sel' : '') + (guess === it.id ? ' guess' : '') + '" data-pick="' + it.id + '" aria-pressed="' + (sel === it.id) + '"' + (it.level ? ' title="Level ' + it.level + ' on a hairdresser’s chart"' : '') + '><i style="background:' + hexFor(it) + '"></i>' + esc(it.name) + '</button>';
    }).join('') + '</div>';
  }
  function segHtml(group, label, items, sel, info) {
    return '<div class="s-row"><span class="s-lab">' + label + (info ? infoBtn(info) : '') + '</span><div class="seg" role="radiogroup" aria-label="' + label + '">' + items.map(function (t) {
      return '<button type="button" role="radio" data-' + group + '="' + t.id + '" aria-checked="' + (sel === t.id) + '">' + esc(t.name) + '</button>';
    }).join('') + '</div></div>';
  }
  function namedControls(key, raw) {
    const n = store(key).named[key], near = raw ? nearestNamed(key, trueColour(key)) : null, bald = V.state.hairStyle === 'none';
    let h = '';
    if (key === 'skin') {
      const tone = n ? n.tone : near ? near.tone : summerTone().tone;
      if (summerOn()) {
        // in summer the depth chips are under "Deeper tan", and the undertone is the winter one, said in words (1.47)
        const t = byId(F.skin.tones, tone) || F.skin.tones[1];
        const why = n ? (n.tone === summerTone().tone ? 'kept from winter (the undertone your winter skin is closest to)' : 'as set with your summer depth') : raw ? 'the undertone your summer photo is closest to' : 'kept from winter (the undertone your winter skin is closest to)';
        return summerSkinHtml(n) + '<p class="small muted">Undertone in summer: <strong>' + esc(t.name.toLowerCase()) + '</strong>, ' + why + '.' + (raw && !n ? '' : ' A tan darkens skin and adds a little red; it does not turn pink skin golden.') + '</p>';
      }
      h += '<div class="s-row"><span class="s-lab">Depth</span>' + chipsHtml(key, F.skin.depths, n && n.id, function (d) { return namedHex('skin', { id: d.id, tone: tone }); }) + '</div>' +
        segHtml('tone', 'Undertone', F.skin.tones, n ? n.tone : null, 'undertone') +
        (V.state.season === 'autumn' ? '<p class="small muted">Autumn uses the skin halfway between this winter skin and your summer skin (set it with the season switch on Summer). Spring uses this winter skin as it is: a tan has faded by late winter.</p>'
          : V.state.season === 'spring' ? '<p class="small muted">Spring uses this winter skin: a tan has faded by late winter and builds again over the summer.</p>'
            : '<p class="small muted">This is your untanned skin: sample it from a photo taken between late autumn and early spring. A photo with a tan goes under Summer (the season switch at the top), as your own summer skin.</p>');
    } else if (key === 'hair') {
      const tone = n ? n.tone || 'natural' : 'natural', base = n && byId(F.hair.bases, n.id);
      h += '<div class="s-row"><span class="s-lab">' + (bald ? 'Brow colour' : 'Colour') + '</span>' + chipsHtml(key, F.hair.bases, n && n.id, function (b) { return namedHex('hair', { id: b.id, tone: tone }); }) + '</div>';
      if (!base || (!base.red && base.level !== 1)) h += segHtml('tone', 'Tone', F.hair.tones, n ? tone : null, 'hairTone');
      const g = V.state.grey || 0;
      h += '<div class="s-row"><span class="s-lab">Grey' + infoBtn('grey') + '</span><label class="s-grey"><input type="range" data-grey min="0" max="100" step="5" value="' + g + '" aria-label="Share of grey ' + (bald ? 'in the brows' : 'hair') + ', percent">' +
        '<output>' + g + '% · ' + greyWord(g) + '</output></label></div>';
    } else {
      // eyes from a photo: the sample suggests a name, and only a name the person confirms counts (engine.js, eyeNameOf)
      const photo = raw && !n && !V.state.manual.eyes, conf = V.state.eyeName, guess = photo && near ? near.id : null;
      if (photo) h += conf
        ? '<p class="s-confirm small">Confirmed: <strong>' + esc(namedLabel('eyes', { id: conf })) + '</strong>. The photo\'s sample still sets the light-dark step between iris and skin, which a photo measures well; the name sets warm or cool.</p>'
        : '<p class="s-confirm ask">Your sample reads as <strong>' + esc(namedLabel('eyes', near)) + '</strong>. Is that the colour of your eyes? Choose the name below.</p>' +
          '<p class="small muted">A photo often catches the ring round the pupil, or the iris in the shadow of the brow, so the sample can read darker or browner than your eyes look. Until you choose, your eyes do not set warm or cool.</p>';
      h += '<div class="s-row"><span class="s-lab">Colour</span>' + chipsHtml(key, F.eyes, photo ? conf : n && n.id, function (e) { return e.hex; }, guess && !conf ? guess : null) + '</div>' +
        '<p class="small muted">Name the colour you would say they are from a step away. A ring of another colour round the pupil does not count: green-grey with an amber ring is hazel.</p>';
      return h;
    }
    if (raw && !n && near) h += '<p class="small muted">' + (store(key).manual[key] ? 'Set by hand' : 'From the photo') + '. Closest name: <strong>' + esc(namedLabel(key, near)) + '</strong>.</p>';
    return h;
  }
  /* Where the sliders start, as [L, C, h]: the colour in force, or a middling one before there is any. */
  function startLch(key) {
    return VC.labToLch(VC.hexToLab(store(key).samples[key] ? trueColour(key) : namedHex(key, { skin: { id: 'light', tone: 'neutral' }, hair: { id: 'l4' }, eyes: { id: 'grey' } }[key])));
  }
  /* The question about what may have been set wrongly before 1.52 (core.js, photoPattern): it names only what fits. In
     summer the Skin box holds the summer skin, so the skin waits for the other seasons. */
  function renderPhotoNote() {
    const ask = Array.isArray(V.state.photoNote) ? V.state.photoNote.filter(function (k) { return k !== 'skin' || !summerOn(); }) : [];
    const n = V.state.named, bald = V.state.hairStyle === 'none', has = function (k) { return ask.indexOf(k) >= 0; };
    const b = function (t) { return '<strong>' + esc(t) + '</strong>'; }, skin = has('skin') && n.skin, hair = has('hair') && n.hair, eyes = has('eyes') && V.state.eyeName;
    $('#photoAsk').hidden = !(skin || hair || eyes);
    if (!(skin || hair || eyes)) return;
    const hairWord = bald ? 'brow colour' : 'hair colour', hairName = hair && b(namedLabel('hair', n.hair)), both = skin && hair;
    const eyeText = eyes && 'was suggested from the photo without counting the white paper. With it counted, your photo is closest to ' + b(namedLabel('eyes', { id: E.nearestEye(trueColour('eyes')) })) + '.';
    const p = [];
    if (skin || hair) {
      p.push((skin ? b('Is your skin\'s depth right?') + ' It is set to ' + b(namedLabel('skin', { id: n.skin.id, tone: 'neutral' })) + '. Before version 1.52, choosing an undertone right after a photo could set a neighbouring depth, because the white paper was left out.' +
        (hair ? ' The same could happen to your ' + hairWord + ', now set to ' + hairName + ', if you pressed one of its tone buttons.' : '')
        : b('Is your ' + hairWord + ' right?') + ' It is set to ' + hairName + '. Before version 1.52, choosing one of its tone buttons right after a photo could set a neighbouring colour, because the white paper was left out.') +
        ' Valet can\'t tell whether that happened here.');
      p.push((both ? 'If you picked them yourself, they are fine as they are.' : 'If you picked the ' + (skin ? 'depth' : 'colour') + ' yourself, it is fine as it is.') + ' If you aren\'t sure, open the photo again, ' + V.say('click', 'tap') + ' the white paper' +
        (both ? ', your cheek and your ' + (bald ? 'brows' : 'hair') + ', and see which names the Skin and ' + (bald ? 'Brows' : 'Hair') + ' boxes give.'
          : skin ? ' and then your cheek, and see which depth the Skin box names.' : ' and then your ' + (bald ? 'brows' : 'hair') + ', and see which colour the ' + (bald ? 'Brows' : 'Hair') + ' box names.'));
      if (eyes) p.push('Your eye colour, ' + b(namedLabel('eyes', { id: V.state.eyeName })) + ', ' + eyeText + ' If the name you chose is how your eyes look, keep it.');
    } else p.push(b('Is your eye colour right?') + ' It is set to ' + b(namedLabel('eyes', { id: V.state.eyeName })) + '. Before version 1.52, that name ' + eyeText, 'If the name you chose is how your eyes look, it is fine as it is. If not, choose another under Eyes.');
    p[p.length - 1] += ' Nothing changes unless you change it.';
    $('#photoAskText').innerHTML = p.map(function (t) { return '<p>' + t + '</p>'; }).join('');
  }
  $('#photoAskClose').addEventListener('click', function () { V.state.photoNote = 'closed'; renderPhotoNote(); save(); });
  function renderSamplers() {
    renderPhotoNote();
    const box = $('#samplers');
    box.innerHTML = SAMPLERS.map(function (s0) {
      let s = s0.bald && V.state.hairStyle === 'none' ? Object.assign({}, s0, s0.bald) : s0;
      if (summerOn() && SEASON_LABEL[s.key]) s = Object.assign({}, s, SEASON_LABEL[s.key]);
      const st = store(s.key), raw = st.samples[s.key], act = V.activeSampler === s.key, n = st.named[s.key];
      // spring and autumn show the winter samples, which they are worked out from (engine.js, SKIN_OF)
      const colour = s.key === 'white' ? raw : trueColour(s.key), derived = summerOn() && s.key === 'skin' && !raw ? colour : null;
      let shown = colour;
      const pigment = shown;
      if (s.key === 'hair' && shown) shown = E.hairShown(shown, V.state.grey || 0);
      const src = derived ? (V.state.summer.mode === 'same' ? 'same as winter' : 'estimated: a light tan') : !raw ? (summerOn() && s.key === 'white' && summerKind() !== 'photo' ? 'not needed' : 'not set') : n ? namedLabel(s.key, n) : st.manual[s.key] ? 'set by hand' : (s.key !== 'white' && pigment !== raw ? 'from the photo, corrected' : 'from the photo') +
        (s.key === 'eyes' && raw && !n && !st.manual.eyes ? (V.state.eyeName ? ', ' + namedLabel('eyes', { id: V.state.eyeName }).toLowerCase() : ', name not confirmed') : '');
      let body = '';
      if (act && s.key === 'white') {
        body = V.say('<div class="s-body"><p class="small muted">Click the paper in the photo. There is nothing to set by hand: without a photo, leave this empty.</p>', '<div class="s-body"><p class="small muted">Tap the paper in the photo. There is nothing to set by hand: without a photo, leave this empty.</p>') +
          (raw ? '<button type="button" class="btn ghost small" data-clear>Remove the white reference</button>' : '') + '</div>';
      } else if (act) {
        const lch = startLch(s.key), sl = SLIDERS[s.key];
        const slider = function (id, label, v, r, lo, hi) {
          return '<label class="s-slider"><span>' + label + '</span><input type="range" data-ax="' + id + '" min="' + r[0] + '" max="' + r[1] + '" step="0.5" value="' + Math.max(r[0], Math.min(r[1], v)).toFixed(1) + '">' +
            '<span class="ends"><span>' + lo + '</span><span>' + hi + '</span></span></label>';
        };
        body = '<div class="s-body">' +
          '<p class="s-why">' + WHY[s.key === 'hair' && V.state.hairStyle === 'none' ? 'brows' : s.key] + '</p>' +
          namedControls(s.key, raw) +
          '<div data-fx="' + s.key + '" hidden></div>' +
          '<details class="s-fine"' + (fineOpen[s.key] ? ' open' : '') + '><summary>Fine-tune the colour</summary><div class="s-fine-body">' +
          '<p class="small muted">Optional. The names above are enough for a good reading; use these only if none of them looks like you.</p>' +
          slider('L', 'Lightness', lch[0], sl.L, 'darker', 'lighter') +
          slider('h', 'Hue', lch[2], sl.h, sl.h[2], sl.h[3]) +
          slider('C', 'Strength', lch[1], sl.C, 'greyer', 'more vivid') +
          '<label class="s-exact">Exact colour <input type="color" value="' + (raw ? colour : '#cccccc') + '" aria-label="' + s.label + ' colour"></label></div></details></div>';
      }
      return '<div class="sampler' + (act ? ' active' : '') + '" data-key="' + s.key + '">' +
        '<button type="button" class="s-head" aria-expanded="' + act + '">' +
        '<span class="sw" style="background:' + (shown || 'transparent') + '">' + (pigment && pigment !== raw ? '<span class="raw" style="background:' + raw + '" title="As photographed, before correction"></span>' : '') + '</span>' +
        '<span class="s-text"><span class="lbl">' + s.label + '</span><span class="sub">' + s.sub + '</span></span>' +
        '<span class="s-src' + (raw ? '' : ' unset') + '">' + esc(src) + (s.key === 'hair' && raw && V.state.grey ? ', ' + V.state.grey + '% grey' : '') + '</span></button>' + infoBtn('s-' + s.key) + body + '</div>';
    }).join('');
    const warn = V.state.useWhite ? VC.whiteProblem(store('white').samples.white) : null;
    $('#whiteWarn').hidden = !warn; $('#whiteWarn').textContent = warn || '';
    $$('.sampler', box).forEach(function (el) {
      const key = el.dataset.key;
      $('.s-head', el).addEventListener('click', function () { V.activeSampler = key; renderSamplers(); });
      $$('[data-pick]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          const cur = store(key).named[key] || (key === 'skin' ? summerTone() : {});
          // eyes from a photo keep the sample; the chip confirms their name
          if (key === 'eyes' && V.state.samples.eyes && !V.state.named.eyes && !V.state.manual.eyes) { V.state.eyeName = b.dataset.pick; asked('eyes'); V.update(); return; }
          if (key === 'eyes') V.state.eyeName = null;
          pickNamed(key, key === 'eyes' ? { id: b.dataset.pick } : { id: b.dataset.pick, tone: cur.tone || (key === 'skin' ? 'neutral' : 'natural') });
        });
      });
      $$('[data-tone]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          // An undertone or tone needs a depth to apply to: keep the chosen one, or the nearest to the current colour.
          const st = store(key), cur = st.named[key] || (st.samples[key] ? nearestNamed(key, trueColour(key)) : key === 'skin' ? Object.assign({ id: 'light' }, summerTone()) : { id: 'l4' });
          pickNamed(key, { id: cur.id, tone: b.dataset.tone }, true);   // it keeps the depth or colour, so that is still to ask about
        });
      });
      const gr = $('[data-grey]', el);
      if (gr) {
        gr.addEventListener('input', function () {
          V.state.grey = parseFloat(gr.value);
          $('output', gr.parentNode).textContent = V.state.grey + '% · ' + greyWord(V.state.grey);
          if (V.state.samples.hair) $('.sw', el).style.background = E.hairShown(trueColour('hair'), V.state.grey);
          V.update(true);
        });
        gr.addEventListener('change', function () { V.update(); });
      }
      const fine = $('.s-fine', el);
      if (fine) fine.addEventListener('toggle', function () { fineOpen[key] = fine.open; });
      // one slider moves one value: the other two stay as they are in the colour, not as their sliders round or clip them (1.52)
      const at = $('input[data-ax]', el) ? startLch(key) : null;
      $$('input[data-ax]', el).forEach(function (inp) {
        inp.addEventListener('input', function () {
          at['LCh'.indexOf(inp.dataset.ax)] = parseFloat(inp.value);
          setSample(key, lchHex(at[0], at[1], at[2]), true);
          $('.sw', el).style.background = key === 'hair' ? E.hairShown(store(key).samples[key], V.state.grey || 0) : store(key).samples[key];
          $('.s-src', el).textContent = 'set by hand'; $('.s-src', el).classList.remove('unset');
          const ex = $('.s-exact input', el); if (ex) ex.value = store(key).samples[key];
          $$('.chip', el).forEach(function (b) { b.classList.remove('sel'); b.setAttribute('aria-pressed', 'false'); });
          V.update(true);
        });
        inp.addEventListener('change', function () { V.update(); });
      });
      const ex = $('.s-exact input', el);
      if (ex) { ex.addEventListener('input', function () { setSample(key, ex.value, true); $('.sw', el).style.background = ex.value; V.update(true); }); ex.addEventListener('change', function () { V.update(); }); }
      const sp = $('[data-summer-photo]', el);
      if (sp) sp.addEventListener('click', function () { V.activeSampler = 'skin'; $('#photoInput').click(); });
      const clr = $('[data-clear]', el);
      if (clr) clr.addEventListener('click', function () { store('white').samples.white = null; delete marks.white; V.update(); });
      $$('[data-summer]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          const k = b.dataset.summer;
          // "Deeper tan" and "From a summer photo" wait for a depth or a photo; until then the skin in force stays
          if (k === 'deeper' || k === 'photo') { summerAsk = summerSet() === k ? null : k; renderSamplers(); return; }
          summerAsk = null;
          V.state.summer.mode = k === 'light' ? 'estimate' : 'same'; V.state.summer.samples.skin = null; V.state.summer.named = {}; V.state.summer.manual = {}; delete marks.skin; V.update();
        });
      });
    });
    refreshEffects();
    renderMarks();
  }
  function renderMarks() {
    $('#photoMarks').innerHTML = SAMPLERS.filter(function (s) { return marks[s.key]; }).map(function (s) {
      const m = marks[s.key];
      return '<span class="mark' + (V.activeSampler === s.key ? ' active' : '') + '" style="left:' + m.x * 100 + '%;top:' + m.y * 100 + '%"><i style="background:' + store(s.key).samples[s.key] + '"></i><b>' + (s.key === 'hair' && V.state.hairStyle === 'none' ? 'Brows' : s.label.split(' ')[0]) + '</b></span>';
    }).join('');
  }

  /* ---------- Photo ---------- */
  const canvas = $('#photoCanvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  let photoTurn = 0;   // which photo is being opened: one still loading when the profile is replaced is not drawn
  /* The photo goes with the profile it was read for (1.49): its pixels, the magnifier's, the marks on it and the file
     in the field. It was never stored, but it stayed in the page, hidden, until a reload. */
  function clearPhoto() {
    photoTurn++;
    if (!$('#canvasWrap').hidden) $('#photoHint').textContent = 'No photo loaded. You can also set the colours by hand below.';
    $('#canvasWrap').hidden = true; $('#photoInput').value = '';
    canvas.width = canvas.height = 1; loupe.hidden = true; lctx.clearRect(0, 0, loupe.width, loupe.height);
    Object.keys(marks).forEach(function (k) { delete marks[k]; });
  }
  $('#photoInput').addEventListener('change', function (e) {
    const f = e.target.files[0];
    if (!f) return;
    const img = new Image(), turn = ++photoTurn;
    img.onload = function () {
      if (turn !== photoTurn) { URL.revokeObjectURL(img.src); return; }
      const max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * sc);
      canvas.height = Math.round(img.height * sc);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      $('#canvasWrap').hidden = false;
      Object.keys(marks).forEach(function (k) { delete marks[k]; });
      V.activeSampler = 'white'; renderSamplers();
      $('#photoHint').textContent = V.say('Click the white paper first, then skin, hair and eyes (then confirm the eye colour Valet suggests). For hair, click a strand that still has its colour and set the grey with the slider. The magnifier shows exactly what is being read. The photo is not stored.', 'Tap the white paper first, then skin, hair and eyes (then confirm the eye colour Valet suggests). For hair, tap a strand that still has its colour and set the grey with the slider. The magnifier shows exactly what is being read. The photo is not stored.');
    };
    img.src = URL.createObjectURL(f);
  });

  function patchRadius() { return Math.max(3, Math.round(canvas.width / 300)); }
  function samplePatch(x, y) {
    // a plain average of the small patch aimed at (js/ui/photos.js); nothing trimmed
    return window.VPHOTOS.patch(ctx, x, y, patchRadius(), 0);
  }
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - rect.left) * canvas.width / rect.width),
      y: Math.round((e.clientY - rect.top) * canvas.height / rect.height),
      cx: e.clientX - rect.left, cy: e.clientY - rect.top, w: rect.width, h: rect.height
    };
  }
  /* Magnifier: the pixels under the pointer, the patch that will be averaged, and its colour. */
  const loupe = $('#loupe'), lctx = loupe.getContext('2d');
  canvas.addEventListener('pointermove', function (e) {
    const p = canvasPoint(e), r = patchRadius(), span = r * 9, S = loupe.width;
    loupe.hidden = false;
    const size = 132, left = p.cx + 20 + size > p.w ? p.cx - 20 - size : p.cx + 20, top = Math.max(4, Math.min(p.h - size - 4, p.cy - size / 2));
    loupe.style.left = left + 'px'; loupe.style.top = top + 'px';
    lctx.imageSmoothingEnabled = false; lctx.fillStyle = '#000'; lctx.fillRect(0, 0, S, S);
    lctx.drawImage(canvas, p.x - span, p.y - span, span * 2 + 1, span * 2 + 1, 0, 0, S, S);
    const k = S / (span * 2 + 1), box = (2 * r + 1) * k;
    lctx.strokeStyle = '#000'; lctx.lineWidth = 3; lctx.strokeRect((S - box) / 2, (S - box) / 2, box, box);
    lctx.strokeStyle = '#fff'; lctx.lineWidth = 1.5; lctx.strokeRect((S - box) / 2, (S - box) / 2, box, box);
    lctx.fillStyle = samplePatch(p.x, p.y); lctx.fillRect(0, S - 26, S, 26);
    lctx.strokeStyle = 'rgba(0,0,0,0.5)'; lctx.lineWidth = 1; lctx.strokeRect(0, S - 26, S, 26);
  });
  canvas.addEventListener('pointerleave', function () { loupe.hidden = true; });
  canvas.addEventListener('click', function (e) {
    const p = canvasPoint(e);
    setSample(V.activeSampler, samplePatch(p.x, p.y), false);
    marks[V.activeSampler] = { x: p.x / canvas.width, y: p.y / canvas.height };
    const order = SAMPLERS.map(function (s) { return s.key; });
    const next = order.find(function (k) { return !marks[k]; });
    if (next) V.activeSampler = next;
    V.update();
  });


  /* ---------- Measurements and the illustrated guide ---------- */
  let guideKey = null; let guideMethod = 'body';
  const from = function () { return V.state.measureFrom || (V.state.measureFrom = {}); };
  /* Shape: four choices a tape does not catch (shoulders, stomach, posture, seat). */
  $$('[data-shape]').forEach(function (sel) {
    sel.addEventListener('change', function () { V.state.shape = V.state.shape || {}; V.state.shape[sel.dataset.shape] = sel.value; save(); });
  });
  function syncShape() { $$('[data-shape]').forEach(function (sel) { sel.value = (V.state.shape || {})[sel.dataset.shape] || 'average'; }); }
  function measureCount() {
    const n = MEASURES.filter(function (m) { return V.state.measurements[m.key] > 0; }).length;
    $('#measureCount').textContent = n + ' of ' + MEASURES.length;
    $('#measureCount').title = n + ' of ' + MEASURES.length + ' measurements entered';
    $('#measureCount').classList.toggle('none', !n);
  }
  function renderMeasures() {
    syncShape(); measureCount();
    $('#measureGrid').innerHTML = MEASURES.map(function (m) {
      const v = V.state.measurements[m.key];
      return '<div class="field m-field' + (guideKey === m.key ? ' active' : '') + '" data-mk="' + m.key + '"><span class="flabel"><label for="m-' + m.key + '">' + m.label + '</label>' +
        '<button type="button" class="info" data-info="m-' + m.key + '" aria-label="How to measure ' + m.label.toLowerCase() + '">?</button></span>' +
        '<span class="m-input"><input id="m-' + m.key + '" type="number" inputmode="decimal" min="0" step="0.5" data-m="' + m.key + '" value="' + (v == null ? '' : v) + '"><span class="unit">cm</span></span>' +
        (from()[m.key] > 0 && v > 0 ? '<span class="m-from">from a garment of ' + from()[m.key] + ' cm' + (window.VBODY.GARMENT_EST[m.key] ? ', estimated' : '') + '</span>' : '') + '</div>';
    }).join('');
    $$('#measureGrid input').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const v = parseFloat(inp.value);
        if (isNaN(v)) delete V.state.measurements[inp.dataset.m]; else V.state.measurements[inp.dataset.m] = v;
        // typed in as the body: no longer worked out from a garment
        if (V.state.measureFrom) delete V.state.measureFrom[inp.dataset.m];
        const tag = inp.closest('.m-field').querySelector('.m-from'); if (tag) tag.remove();
        save(); renderProfileCard(); V.syncChartSoon(); renderGuideStatus(); measureCount();
      });
      inp.addEventListener('focus', function () { if (!$('#measureGuide').hidden) showGuide(inp.dataset.m); });
    });
    if (guideKey && !$('#measureGuide').hidden) showGuide(guideKey);
  }
  /* A plausible range for each measurement given height, to catch typing slips and mixed units. */
  function plausible(key, v) {
    const H = V.state.measurements.height || 178;
    const R = { height: [140, 215], chest: [0.42, 0.78], waist: [0.33, 0.8], seat: [0.42, 0.8], neck: [0.17, 0.28], shoulder: [0.2, 0.32],
      arm: [0.28, 0.42], inseam: [0.38, 0.52], backNeckFloor: [0.8, 0.9], waistHeight: [0.53, 0.67], faceWidth: [11, 17], faceLength: [9.5, 15.5], wrist: [13, 23], hand: [17, 29], head: [50, 66], foot: [0.13, 0.17] }[key];
    if (!R) return null;
    const abs = ['height', 'faceWidth', 'faceLength', 'wrist', 'hand', 'head'].indexOf(key) >= 0;
    const lo = abs ? R[0] : R[0] * H, hi = abs ? R[1] : R[1] * H;
    if (v < lo || v > hi) return 'That is outside the usual range for ' + (key === 'height' ? 'adults' : 'your height') + ' (' + Math.round(lo) + '–' + Math.round(hi) + ' cm). Check the units and where the tape sat.';
    return null;
  }
  function renderGuideStatus() {
    const m = MEASURES.find(function (x) { return x.key === guideKey; }), v = V.state.measurements[guideKey], el = $('#guideStatus');
    if (!el || !m) return;
    const warn = v != null ? plausible(guideKey, v) : null;
    el.className = 'g-status' + (warn ? ' warn' : v != null ? ' ok' : '');
    el.textContent = warn || (v != null ? m.label + ': ' + v + ' cm.' : 'Not measured yet; readings that need it are left out until you add it.');
  }
  function showGuide(key, scroll) {
    const m = MEASURES.find(function (x) { return x.key === key; }); if (!m) return;
    if (key !== guideKey) guideMethod = 'body';
    guideKey = key;
    $('#measureGuide').hidden = false;
    $$('#measureGrid .m-field').forEach(function (f) { f.classList.toggle('active', f.dataset.mk === key); });
    const VM = window.VMEASURE, hasG = VM && VM.hasGarment(key);
    if (!hasG) guideMethod = 'body';
    const idx = MEASURES.indexOf(m);
    $('#measureGuide').innerHTML =
      '<div class="g-head"><h3>' + m.label + '</h3><span class="g-who ' + m.helper + '">' + HELPER_TEXT[m.helper] + '</span>' +
      '<span class="g-nav"><button type="button" class="btn ghost small" data-step="-1"' + (idx ? '' : ' disabled') + '>Previous</button>' +
      '<button type="button" class="btn ghost small" data-step="1"' + (idx < MEASURES.length - 1 ? '' : ' disabled') + '>Next</button>' +
      '<button type="button" class="g-close" aria-label="Close the guide">×</button></span></div>' +
      '<div class="g-body"><div class="g-art">' +
      '<div class="seg" role="radiogroup" aria-label="Method"><button type="button" role="radio" data-gm="body" aria-checked="' + (guideMethod === 'body') + '">On the body</button>' +
      '<button type="button" role="radio" data-gm="garment" aria-checked="' + (guideMethod === 'garment') + '"' + (hasG ? '' : ' disabled title="Not available from a garment"') + '>From a garment</button></div>' +
      (VM ? VM.draw(key, guideMethod) : '') + '</div>' +
      '<div class="g-text">' +
      (guideMethod === 'body'
        ? '<p><strong>What:</strong> ' + esc(m.what) + '</p><p><strong>How:</strong> ' + esc(m.how) + '</p><p><strong>Who:</strong> ' + esc(m.helperNote) + '</p>'
        : '<p><strong>From a garment that fits:</strong> ' + esc(m.garment) + '</p>' +
          // the garment's number goes in as the garment's, and Valet works the body out from it (1.31)
          (window.VBODY.GARMENT[key] != null ? '<p class="g-from"><label for="g-in">The garment measures</label> <input id="g-in" type="number" inputmode="decimal" min="0" step="0.5" value="' + (from()[key] > 0 ? from()[key] : '') + '"> cm ' +
            '<button type="button" class="btn small" id="g-use">Use it</button> <span class="small muted" id="g-body"></span></p>' : '')) +
      (!hasG && m.garment ? '<p class="muted small"><strong>From a garment:</strong> ' + esc(m.garment) + '</p>' : '') +
      '<p><strong>Used for:</strong> ' + esc(m.use) + '</p>' +
      '<p class="g-status" id="guideStatus"></p></div></div>';
    $('#measureGuide .g-close').addEventListener('click', function () {
      $('#measureGuide').hidden = true; $$('#measureGrid .m-field').forEach(function (f) { f.classList.remove('active'); });
    });
    $$('#measureGuide [data-gm]').forEach(function (b) { b.addEventListener('click', function () { guideMethod = b.dataset.gm; showGuide(key); }); });
    const gIn = $('#g-in');
    if (gIn) {
      const say = function () { const b = window.VBODY.fromGarment(key, parseFloat(gIn.value)); $('#g-body').textContent = b ? 'Your ' + m.label.toLowerCase() + ', worked out from it: ' + b + ' cm' + (window.VBODY.GARMENT_EST[key] ? ' (an estimate)' : '') + '.' : ''; return b; };
      gIn.addEventListener('input', say); say();
      $('#g-use').addEventListener('click', function () {
        const g = parseFloat(gIn.value), b = window.VBODY.fromGarment(key, g); if (!b) return;
        V.state.measurements[key] = b; from()[key] = g;
        save(); renderMeasures(); renderProfileCard(); V.syncChartSoon(); showGuide(key);
      });
    }
    $$('#measureGuide [data-step]').forEach(function (b) {
      b.addEventListener('click', function () { const n = MEASURES[idx + +b.dataset.step]; if (n) { showGuide(n.key); $('#m-' + n.key).focus({ preventScroll: true }); } });
    });
    renderGuideStatus();
    if (scroll) $('#measureGuide').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function renderHair() {
    $$('#hairStyle button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.hair === V.state.hairStyle)); });
  }
  $$('#hairStyle button').forEach(function (b) {
    b.addEventListener('click', function () { V.state.hairStyle = b.dataset.hair; renderHair(); V.update(); });
  });
  $('#redness').addEventListener('change', function (e) { V.state.redness = e.target.value; V.update(); });
  $('#undertone').addEventListener('change', function (e) { V.state.undertone = e.target.value || null; V.update(); });
  $('#clarity').addEventListener('change', function (e) { V.state.clarity = e.target.value || null; V.update(); });
  $('#paleTest').addEventListener('change', function (e) { V.state.paleTest = e.target.value || null; V.update(); });
  $('#underEye').addEventListener('change', function (e) { V.state.underEye = e.target.value; V.update(); });
  $('#useWhite').addEventListener('change', function (e) { V.state.useWhite = e.target.checked; V.update(); });

  /* ---------- Season: one switch in the header; every tab follows it ---------- */
  function renderSeason() {
    $$('#season button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.season === V.state.season)); });
    document.body.classList.toggle('is-summer', summerOn());
  }
  $$('#season button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (V.state.season === b.dataset.season) return;
      V.state.season = b.dataset.season;
      if (summerOn() && V.activeTab === 'you') V.activeSampler = 'skin';
      V.update();
    });
  });

  /* What the time of year changes: the two readings side by side, and every colour whose tier
     at the face moves. Shown on the profile card. */
  function seasonCompare() {
    if (!V.state.samples.skin) return '';
    // the season shown is one of the two readings already (spring has winter's skin): worked out once, not again (1.51)
    const at = function (season) { return E.SKIN_OF[V.state.season] === season ? V.analysis : E.analyseProfile(E.seasonProfile(V.state, season)); };
    const w = at('winter'), su = at('summer');
    if (!w || !su) return '';
    const groups = window.VSTUDY.tierMoves(w, su, D.colours, { a: 'winter', b: 'summer' });
    const n = groups.reduce(function (s, g) { return s + g.items.length; }, 0);
    // buttons, so the reason opens with the keyboard as well as with a tap or a click (1.53; until then it was a mouse's only)
    const chip = function (x, i) { return '<button type="button" class="gl-c' + (i >= CAP ? ' cap-more' : '') + '" aria-expanded="false" data-hex="' + x.hex + '" data-name="' + esc(x.name) + '" data-move="' + esc(x.why.full) + '" aria-label="' + esc(x.name + ', tier ' + x.a + ' in winter, tier ' + x.b + ' in summer, ' + x.why.short) + '"><i style="background:' + x.hex + '"></i>' + esc(x.name) + ' ' + V.tt(x.a) + '<span class="arr">→</span>' + V.tt(x.b) + '<span class="of">' + esc(x.why.short) + '</span></button>'; };
    const how = V.state.summer.mode === 'own' ? 'your summer skin' : V.state.summer.mode === 'same' ? 'the same skin all year' : 'an estimated light tan';
    const dL = su.lab.skin[0] - w.lab.skin[0];
    let h = '<h3 style="margin-top:1.1rem">Winter and summer ' + infoBtn('season') + '</h3>' +
      '<p class="small">Summer uses ' + how + (Math.abs(dL) >= 0.5 ? ' (skin ' + Math.abs(Math.round(dL * 10) / 10) + ' L* ' + (dL < 0 ? 'darker' : 'lighter') + ')' : '') + '. ' +
      'Contrast ' + w.contrastLevel + ' (' + Math.round(w.contrast) + ') in winter, ' + su.contrastLevel + ' (' + Math.round(su.contrast) + ') in summer. ' +
      (n ? 'At the face, ' + n + ' colour' + (n > 1 ? 's' : '') + ' change tier.' : 'No colour changes what you can wear at the face: the difference is too small to matter.') + '</p>';
    groups.forEach(function (g) {
      const more = g.items.length - CAP;
      h += '<div class="gl-row moves"><div class="gl-h"><strong>' + esc(g.title) + '</strong><span>' + esc(g.note) + '; tap or click a colour for the full reason' + '</span></div>' +
        '<div class="gl-chips">' + g.items.map(chip).join('') +
        (more > 0 ? '<button type="button" class="btn small cap-btn" aria-expanded="false">' + more + ' more</button>' : '') + '</div></div>';
    });
    return h;
  }
  /* A group of moves shows its first few (the biggest changes) and opens on a click; printed, it shows them all. */
  const CAP = 8;
  function wireCaps(root) {
    root.querySelectorAll('.cap-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        const row = b.closest('.gl-chips'), open = b.getAttribute('aria-expanded') !== 'true';
        V.closeReason(row); row.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
        b.textContent = open ? 'Fewer' : row.querySelectorAll('.cap-more').length + ' more';
      });
    });
  }

  /* A colour of the card opens its reason under its row, and closes it again: why it moves between winter and summer,
     or what it still hangs on (core.js, reasonBox). */
  function wireReasons(root) {
    root.addEventListener('click', function (e) {
      const t = /** @type {HTMLElement} */ (e.target), b = /** @type {HTMLElement | null} */ (t.closest('button.gl-c')); if (!b || !root.contains(b)) return;
      if (b.getAttribute('aria-expanded') === 'true') { V.closeReason(root); return; }
      const d = b.dataset;
      V.openReason(b, d.move ? V.whyBox(d.hex, d.name, '', [['', esc(d.move)]]) : V.reasonBox(d.hex, d.name, d.echo ? [['', esc(d.echo) + '.']] : []), root);
    });
  }

  /* ---------- Profile card ---------- */
  // ticks: where the words change (light, medium, deep…), so the mark can be read against them
  function scaleRow(label, valueText, pos, cls, ends, extra, ticks) {
    return '<div class="dim why-host"><div class="dim-head"><span>' + label + '</span><strong>' + valueText + (extra || '') + '</strong></div>' +
      '<div class="scale ' + cls + '">' + (ticks || []).map(function (t) { return '<span class="tick" style="left:' + t + '%"></span>'; }).join('') +
      '<span class="mark" style="left:' + Math.max(0, Math.min(100, pos)) + '%"></span></div>' +
      '<div class="scale-ends"><span>' + ends[0] + '</span><span>' + ends[1] + '</span></div></div>';
  }
  /* The face on a lightness scale: where skin, hair or brows and eyes sit, the step that sets the
     contrast, and the lightness a garment needs to frame the face (section 4 of How it works). */
  function ladder(a) {
    const W = 320, x = function (L) { return 12 + Math.max(0, Math.min(100, L)) / 100 * (W - 24); };
    const Ls = a.lab.skin[0], e = a.contrastEdge, lo = a.frame[0], hi = Math.min(100, a.frame[1]);   // what a garment at the face needs (engine.js, frame)
    let s = '<svg class="ladder" viewBox="0 0 ' + W + ' 92" role="img" aria-label="Lightness of your features from dark to light, with the contrast step of ' + Math.round(a.contrast) + ' and the garment lightness that frames you">' +
      '<defs><linearGradient id="lg"><stop offset="0" stop-color="#111"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>';
    [[Ls - hi, Ls - lo], [Ls + lo, Ls + hi]].forEach(function (b) {
      const a0 = Math.max(0, b[0]), a1 = Math.min(100, b[1]);
      if (a1 - a0 > 1) s += '<rect class="fit" x="' + x(a0) + '" y="56" width="' + (x(a1) - x(a0)) + '" height="9" rx="2"/>';
    });
    s += '<rect x="12" y="44" width="' + (W - 24) + '" height="9" rx="2" fill="url(#lg)" class="bar"/>';
    if (e) {
      const x0 = x(Math.min(Ls, e.L)), x1 = x(Math.max(Ls, e.L));
      s += '<path class="span" d="M' + x0 + ' 14 V8 H' + x1 + ' V14"/><text class="lab" x="' + (x0 + x1) / 2 + '" y="5.5" text-anchor="middle">step ' + Math.round(e.dL) + (e.w < 1 ? ' × ' + e.w : '') + '</text>';
      if (e.assumed) s += '<circle class="assumed" cx="' + x(e.L) + '" cy="30" r="8"/>';
    }
    ['eyes', 'hair', 'skin'].forEach(function (k) {
      if (!a.lab[k]) return;
      s += '<line class="stem" x1="' + x(a.lab[k][0]) + '" y1="38" x2="' + x(a.lab[k][0]) + '" y2="44"/><circle class="feat" cx="' + x(a.lab[k][0]) + '" cy="30" r="8.5" fill="' + a.hex[k] + '"><title>' + (k === 'hair' && a.hairStyle === 'none' ? 'brows' : k) + ', L* ' + Math.round(a.lab[k][0]) + '</title></circle>';
    });
    s += '<text class="lab" x="12" y="80">dark</text><text class="lab" x="' + (W - 12) + '" y="80" text-anchor="end">light</text>' +
      '<text class="lab fitlab" x="' + W / 2 + '" y="80" text-anchor="middle">green: garment lightness that frames you</text></svg>';
    return s;
  }
  /* The palette at a glance and the daylight tests that would firm the reading up. */
  function glance(a) {
    return '<h3 style="margin-top:1.1rem">At a glance</h3>' + coreRows(a, false) + tests(a);
  }
  /* The core palette: the best of each tier, spread so no two look alike (engine.js, summary), and
     the colours that echo the person's own. Rebuilt from the profile and the season every time, so
     nothing done in the study or the theme can change it. On the Palette tab a chip puts the colour in
     the study; on both, it opens the reason. */
  function coreRows(a, clickable) {
    const sm = E.summary(a), ec = E.echoes(a);
    const chip = function (c, extra, title) {
      // the Palette's words: the core leads with colours that hold either way, so one carrying a word only fills a
      // place no other could (engine.js, summary)
      const d = V.doubtMark(V.doubtOf(c.hex));
      return '<button type="button" class="gl-c" data-hex="' + c.hex + '" data-name="' + esc(c.name) + '"' + (clickable ? '' : ' aria-expanded="false"') + (title ? ' data-echo="' + esc(title) + '" title="' + esc(c.name + '. ' + title) + '"' : '') + '><i style="background:' + c.hex + '"></i>' + esc(c.name) + (extra || '') + d + '</button>';
    };
    const row = function (title, note, list, extra, titleOf) {
      if (!list.length) return '';
      return '<div class="gl-row"><div class="gl-h"><strong>' + title + '</strong><span>' + note + '</span></div><div class="gl-chips">' +
        list.map(function (c) { return chip(c, extra && extra(c), titleOf && titleOf(c)); }).join('') + '</div></div>';
    };
    return V.doubtKey(sm.neutrals.concat(sm.colours, sm.deliberate, sm.below, ec).map(function (c) { return V.doubtOf(c.hex); })) +
      row('Base ' + V.tt(1), 'neutrals, wear freely', sm.neutrals) +
      row('Quiet colours ' + V.tt(1), 'greyed enough to wear as a base', sm.colours) +
      row('Deliberate ' + V.tt(2), 'one per outfit', sm.deliberate) +
      // since 1.26 the trouser colours of the conventions, not the tier 3 colours (engine.js, summary)
      row('Trousers', 'the classic trouser colours; grey first', sm.below) +
      row('Echo', 'repeats your own colouring ' + infoBtn('echo'), ec,
        function (c) { return ' ' + V.tt(c.tier) + '<span class="of">' + c.of + '</span>'; }, function (c) { return 'Echoes your ' + c.of; });
  }
  function tests(a) {
    const sm = E.summary(a);
    return (sm.tests.length ? '<h3 style="margin-top:1.1rem">Daylight tests to run</h3><ul class="tests">' + sm.tests.map(function (t) {
        return '<li><span class="pair"><i style="background:' + t.pair[0] + '"></i><i style="background:' + t.pair[1] + '"></i></span><span><strong>' + esc(t.title) + '</strong><br>' + esc(t.text) + '</span></li>';
      }).join('') + '</ul>' : '');
  }
  /* The pale-colours daylight test names its colour: the library neutral at the reader's own skin
     lightness (engine.js, paleProbe), so the test asks exactly what it settles. */
  /* The daylight checks wait for a first reading (skin at least): before it they have nothing to change.
     An answer already recorded stays visible and can still be changed. */
  function renderDayTests() {
    const ready = !!V.analysis;
    const lock = $('#dayLocked'); if (lock) lock.hidden = ready;
    ['undertone', 'clarity'].forEach(function (id) { const el = $('#' + id); if (el) el.disabled = !ready && !V.state[id]; });
  }
  function renderPaleTest() {
    renderDayTests();
    const hint = $('#paleHint'), sel = $('#paleTest'); if (!hint || !sel) return;
    const pr = V.analysis ? E.paleProbe(V.analysis) : null;
    sel.disabled = !pr && !V.state.paleTest;
    hint.textContent = !V.analysis ? 'Set your skin first: the colour to hold depends on it.'
      : pr ? 'Hold ' + pr.name.toLowerCase() + ', which is about as light as your skin, then white. Settles whether pale beiges and greys suit you near the face.'
        : 'No colour in the library sits at your skin\'s lightness and close to it in colour, so there is nothing for this test to settle for you.';
  }

  /* Where each reading on the profile card comes from, and how far to trust it (1.25): Measured from a photo
     with usable white paper, Seen from the person's own daylight check, Estimated from names, a colour set by
     hand or a photo without white; plus the check that would move the most colours near the face. */
  function featSource(k) {
    // hair and eyes are the winter profile's in every season; skin is the season's own (summer has its store, autumn is worked out)
    const own = k === 'skin' && summerOn() ? V.state.summer : V.state;
    if (k === 'skin' && (V.state.season === 'autumn' || (summerOn() && !own.samples.skin))) return V.state.summer.mode === 'same' && V.state.season !== 'autumn' ? featSourceWinter() : 'tan';
    if (!own.samples[k]) return 'unset';
    if (own.named[k]) return 'name';
    if (own.manual[k]) return 'hand';
    const w = own.samples.white || (own === V.state.summer ? null : V.state.samples.white);
    return V.state.useWhite && w && !VC.whiteProblem(w) ? 'photo' : 'photo, no white';
  }
  function featSourceWinter() {
    const st = V.state;
    if (!st.samples.skin) return 'unset';
    if (st.named.skin) return 'name';
    if (st.manual.skin) return 'hand';
    return V.state.useWhite && st.samples.white && !VC.whiteProblem(st.samples.white) ? 'photo' : 'photo, no white';
  }
  const SRC_WORD = { name: 'the name you chose', hand: 'a colour set by hand', photo: 'your photo with white paper', 'photo, no white': 'a photo without usable white paper', unset: 'not set', tan: 'your winter skin, with a tan worked out from it' };
  function tag(kind, word) { return '<span class="src-tag ' + kind + '">' + word + '</span>'; }
  function sourceLines(a) {
    const skin = featSource('skin'), hair = featSource('hair'), feat = a.hairStyle === 'none' ? 'brows' : 'hair';
    const measured = skin === 'photo' && (hair === 'photo' || hair === 'unset');
    const contrast = '<p class="src-line">' + (measured ? tag('meas', 'Measured') : tag('est', 'Estimated')) + (hair === skin ? ' skin and ' + feat + ' from ' + SRC_WORD[skin] : ' skin from ' + SRC_WORD[skin] + (hair !== 'unset' ? ', ' + feat + ' from ' + SRC_WORD[hair] : ', no ' + feat + ' set')) + '.</p>';
    // the skin's own colour is an estimate whatever its source (1.27): a photo measures differences within one
    // picture well (the contrast, above), but not the skin's absolute colour (How it works, section 2)
    const depth = '<p class="src-line">' + tag('est', 'Estimated') + ' skin from ' + SRC_WORD[skin] + ', as a range: Valet judges each colour against skins a little lighter, darker, pinker and more golden too.</p>';
    const eyeWord = a.eyeName ? namedLabel('eyes', { id: a.eyeName }).toLowerCase() : EYE_WORDS[a.eyeClass];
    const why = a.eyeClass === 'unconfirmed' ? 'your eyes come from a photo and their colour is not confirmed yet: choose it under Eyes'
      : a.eyeClass === 'unknown' ? 'your eye colour is not set: choose it under Eyes'
        : a.eyeClass === 'between' ? eyeWord + ' eyes were not tested in the studies, so they give no lean'
          : 'your skin is darker than any face tested so far, so your eyes give no lean';
    const temp = '<p class="src-line">' + (a.undertone ? tag('seen', 'Seen') + ' your cool-against-warm check, by a window.'
      : a.confidence === 'medium' ? tag('est', 'Estimated') + ' from your eyes (' + esc(eyeWord) + '), counted half.'
        : tag('none', 'Not set') + ' ' + esc(why) + '.') + '</p>';
    const chroma = '<p class="src-line">' + (a.clarity ? tag('seen', 'Seen') + ' your vivid-against-greyed check.' : tag('est', 'Estimated') + ' a starting point from your eyes and ' + feat + '.') + '</p>';
    return { contrast: contrast, depth: depth, temp: temp, chroma: chroma };
  }
  /* Two depths stand on the card: the skin's own, in the word it is chosen by, and the whole face's. This says which is
     which (1.53; until then "light medium" above and "light" below looked like a contradiction). */
  function depthParts(a, skinWord) {
    const parts = ['skin'].concat(a.lab.hair ? [a.hairStyle === 'none' ? 'brows' : 'hair'] : [], a.lab.eyes ? ['eyes'] : []);
    return '<p class="src-line">' + (parts.length === 1 ? 'Only your skin is set, so this is your skin alone.'
      : 'Your ' + parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] + ' together, each counted by its size. Your skin alone is ' + esc(skinWord.split(',')[0].toLowerCase()) + ' (L* ' + Math.round(a.lab.skin[0]) + ').') + '</p>';
  }
  function nextCheck(a) {
    if (a.eyeClass === 'unconfirmed') return '<strong>Next:</strong> confirm your eye colour under Eyes. The photo suggests ' + esc(namedLabel('eyes', { id: a.eyeGuess }).toLowerCase()) + ', but a photo can misread eye colour; until you confirm it, your eyes do not set warm or cool.';
    const scored = D.colours.map(function (c) { return E.scoreCached(c.hex, a); });
    const n = function (k) { return scored.filter(function (x) { return x[k]; }).length; };
    const opts = [['checkDaylight', 'the cool-against-warm check'], ['checkClarity', 'the vivid-against-greyed check'], ['checkPale', 'a colour as light as your skin against white']]
      .map(function (o) { return { n: n(o[0]), name: o[1] }; }).filter(function (o) { return o.n; }).sort(function (x, y) { return y.n - x.n; });
    const bySkin = scored.filter(function (x) { return !E.dependsOnTest(x) && E.dependsOnSkin(x); }).length;
    const skinNote = bySkin ? ' ' + bySkin + ' colour' + (bySkin > 1 ? 's' : '') + ' near the face depend' + (bySkin > 1 ? '' : 's') + ' on your exact skin, which no test settles: try ' + (bySkin > 1 ? 'them' : 'it') + ' on before buying.' : '';
    if (!opts.length) return '<strong>Nothing left to check</strong> that would move a colour near your face.' + skinNote;
    return '<strong>Next check that would change most:</strong> ' + opts[0].name + ' (' + opts[0].n + ' colour' + (opts[0].n > 1 ? 's' : '') + ' near the face), under Daylight tests.' +
      (opts.length > 1 ? ' Then ' + opts.slice(1).map(function (o) { return o.name + ' (' + o.n + ')'; }).join(', ') + '.' : '') + skinNote;
  }
  /* The card scores the library for two readings, so it is worked out only while the You tab is open (1.51; until then
     after every change, whatever tab was open). After a change on another tab the old card is taken off at once and the
     new one drawn when the tab is opened (core.js, showTab), so an old card can never be seen. */
  let cardDue = false;
  function profileCardLater() { cardDue = true; $('#profileCard').innerHTML = ''; }
  function showProfileCard() { if (cardDue) renderProfileCard(); }
  // the word for a feature: the one chosen, or the nearest to its colour
  function nameOfFeat(k, a) {
    return k === 'eyes' && a.eyeName ? namedLabel('eyes', { id: a.eyeName }) : store(k).named[k] && !(k === 'skin' && a.tanFrom) ? namedLabel(k, store(k).named[k]) : namedLabel(k, nearestNamed(k, k === 'hair' ? a.hairBase : a.hex[k])) + (k === 'eyes' && a.eyeClass === 'unconfirmed' ? '?' : '');
  }
  function renderProfileCard() {
    if (V.activeTab !== 'you') { profileCardLater(); return; }
    cardDue = false;
    renderPaleTest();
    const card = $('#profileCard');
    if (!V.analysis) {
      card.innerHTML = '<h3>Your profile</h3><p class="muted">Sample at least your skin to start. Hair and eyes make the contrast reading meaningful; the white paper makes everything more reliable.</p>';
      return;
    }
    const a = V.analysis;
    const sw = ['skin', 'hair', 'eyes'].filter(function (k) { return a.hex[k]; }).map(function (k) {
      const lch = VC.labToLch(a.lab[k]);
      const nm = nameOfFeat(k, a);
      return '<figure><div class="dot" style="background:' + a.hex[k] + '"></div><strong>' + (k === 'hair' && a.hairStyle === 'none' ? 'brows' : k) + '</strong><br><span class="nm">' + esc(nm.toLowerCase()) + (k === 'hair' && a.grey ? ', ' + a.grey + '% grey' : '') + '</span><br>L* ' + Math.round(a.lab[k][0]) + ', C* ' + Math.round(lch[1]) + '<br>h ' + Math.round(lch[2]) + '°</figure>';
    }).join('');
    const ratios = E.bodyRatios(V.state.measurements, V.state.measureFrom), src = sourceLines(a);
    const skinWord = nameOfFeat('skin', a);
    card.innerHTML =
      '<h3>' + (V.state.name ? esc(V.state.name) : 'Your profile') + ' <span class="season-tag">' + V.state.season + '</span></h3>' +
      (V.state.note ? '<p class="note small">' + esc(V.state.note) + '</p>' : '') +
      '<div class="profile-swatches">' + sw + '</div>' +
      '<div class="dim"><div class="dim-head"><span>Contrast <span class="badge A">A</span> <span class="badge B">B</span></span><strong>' + a.contrastLevel + ' (' + Math.round(a.contrast) + ')</strong></div>' + ladder(a) + '</div>' + src.contrast +
      // the ticks are the engine's own bands (engine.js, analyseProfile): depth 62 and 45, lean ±0.35, chroma 14 and 24
      scaleRow('Depth of the whole face <span class="badge A">A</span>', a.depthLevel + ' overall (L* ' + Math.round(a.depth) + ')', 100 - a.depth, 'depth', ['light', 'deep'], '', [38, 55]) + depthParts(a, skinWord) + src.depth +
      scaleRow('Temperature <span class="badge A">A</span> <span class="badge B">B</span>', a.tempLevel + (a.undertone ? ' (daylight comparison) ' : ' (from the eyes: ' + EYE_WORDS[a.eyeClass] + ') '), (a.lean + 1) * 50, 'temp', ['cool', 'warm'],
        ' <button type="button" class="conf why-btn ' + a.confidence + '" data-how="c-confidence" data-level="B" aria-expanded="false" title="What the confidence means">confidence ' + a.confidence + ' ?</button>', [32.5, 67.5]) + src.temp +
      scaleRow('Chroma <span class="badge B">B</span>', a.chromaLevel + ' (C* ' + Math.round(a.chroma) + (a.clarity ? ', daylight comparison)' : ', from the eyes and hair)'), a.chroma / 40 * 100, 'chroma', ['muted', 'clear'], '', [35, 60]) + src.chroma +
      '<p class="next-check">' + nextCheck(a) + '</p>' +
      '<p class="small muted scale-key">The ticks on each bar mark where the word changes: light, medium, deep; cool, neutral, warm; muted, moderate, clear.</p>' +
      '<p class="small muted">Skin redness a* ' + Math.round(a.lab.skin[1]) + ', yellowness b* ' + Math.round(a.lab.skin[2]) + ', hue ' + Math.round(a.skinHue) + '°: shown for reference; since 1.24 they do not set warm or cool (How it works, section 3). ' +
        'Strongest step: ' + esc(a.contrastPair) + (a.contrastEdge && a.contrastEdge.assumed ? ' (assumed, not sampled)' : '') + ', as ' + a.hairLabel + '.' +
        (a.hairStyle === 'none' && a.hex.hair ? ' Brows are a thin line, not a frame, so their step counts at 80%.' : '') +
        (a.noGrey ? ' Without the grey your contrast would read ' + a.noGrey.contrastLevel + ' (' + Math.round(a.noGrey.contrast) + ').' : '') +
        (a.tanFrom ? (a.tanFrom.half ? ' Autumn skin is halfway between winter and summer' + (V.state.summer.mode === 'own' ? ' (your summer skin)' : V.state.summer.mode === 'same' ? ', which are the same for you' : ' (an estimated light tan)') + '.' : ' Summer skin ' + (a.tanFrom.estimate ? 'is estimated from winter' : 'is taken as the same as winter') + '.') : '') +
        (a.undertone && a.leanRead && a.undertone !== a.tempRead ? ' Your eyes give ' + a.tempRead + ', but your daylight check says ' + a.undertone + ', and the check is what counts.' : '') + '</p>' +
      (ratios.length ? '<h3 style="margin-top:1rem">Body ratios <span class="badge B">B</span></h3><ul class="ratios">' +
        ratios.map(function (r) { return '<li><span>' + r.label + '</span><span>' + r.value + '<br><span class="n">' + r.note + '</span></span></li>'; }).join('') + '</ul>' : '') +
      glance(a) +
      seasonCompare() +
      '<p class="next-step"><button type="button" class="btn small" id="toColour">Next: your palette</button></p>';
    $('#toColour').addEventListener('click', function () { showTab('colour'); });
    wireCaps(card);
    if (!card.dataset.why) { card.dataset.why = '1'; wireReasons(card); }   // one listener: the card is redrawn, not replaced
  }


  Object.assign(V, { F, byId, clearPhoto, marks, summerOn });
})();
