/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — the Palette's decisions, without the page: the study (up to three colours by where they
   sit) as an outfit for the rules, the verdict on a combination, the core palette's colours by place,
   what goes with a colour near the face, and the tested combinations of three. Moved out of
   js/ui/palette.js in 1.23 so that the Node tests reach them: tests/palette.js replays
   tests/palette.json, which tools/palette.py records from the page.

   a is a colouring (engine.js, analyseProfile); nameOf turns a colour code into its name (the page
   passes one that also knows your own colours read from photos). Nothing here draws or stores. */
// @ts-check
(function () {
  'use strict';
  const E = window.VENGINE, VC = window.VC;

  /* The study's three places. Each stands for a position the rules know: near the face is the layer
     next to the neck, the accent is worn as a scarf (a small piece near the face, without the
     tie-against-shirt rules), below the belt is trousers. */
  const PLACES = [
    { key: 'face', slot: 'shirt', kind: 'shirt', label: 'Near the face', hint: 'a shirt, knit or jacket', face: true },
    { key: 'accent', slot: 'scarf', kind: 'scarf', label: 'Accent', hint: 'a tie, scarf or pocket square', face: true },
    { key: 'below', slot: 'trousers', kind: 'trousers', label: 'Below the belt', hint: 'trousers', face: false }
  ];
  const placeBy = {}; PLACES.forEach(function (p) { placeBy[p.key] = p; });

  /* The study (or a saved combination) as an outfit for the rules. over: { place, hex } shows one
     colour in a place without keeping it; withActive gives the selected place a piece even when it
     is empty, so the palette can be marked for it. Colours only: no cloth, formality or season. */
  function studyOutfit(st, over, withActive, nameOf) {
    const o = { study: true };
    PLACES.forEach(function (p) {
      const hex = over && over.place === p.key ? over.hex : st[p.key];
      if (hex) o[p.slot] = { hex: hex, name: nameOf(hex), kind: p.kind, pat: { type: 'solid' } };
      else if (withActive && p.key === st.active) o[p.slot] = { hex: '#808080', name: 'empty', kind: p.kind, pat: { type: 'solid' } };
    });
    return o;
  }
  // every library colour tried in the study's selected place, the others as they are (the palette marks)
  function fitMarks(st, a, nameOf) { return E.fitFor(studyOutfit(st, null, true, nameOf), a, (placeBy[st.active] || placeBy.face).slot); }

  /* ---------- Work in steps (1.50) ----------
     What goes together takes a moment, longer on a phone, so the page does it a little at a time. Each function
     named ...Steps below is a generator that pauses (yield) before every piece of real work: one fitFor (every
     library colour tried in one place) or one check of the colours together. What is already known is not paused for.
     finish runs the steps to the end in one go; slice runs them until ms have passed on the clock now(), and always
     at least one. placeProblems, comboVerdict, pairList and tested are the same steps finished, so there is one copy
     of the rules, and stopping between steps cannot change an answer: a verdict is kept only once it is whole. */
  /* The library scored for one colouring, a colour at a time (1.51): what the core palette is chosen from. Until 1.51 the
     profile card had always done it before; now What goes together may be the first to ask. */
  function* scoreSteps(a) {
    if (a.skinExact) yield* E.wordFaceSteps(a);   // a word's range: its faces are read first, a few hundred of them
    for (const c of window.VDATA.colours) if (!(a._sc && a._sc[c.hex])) { yield; E.scoreCached(c.hex, a); }
  }
  function finish(steps) { let r = steps.next(); while (!r.done) r = steps.next(); return r.value; }
  function slice(steps, ms, now) { const end = now() + ms; let r = steps.next(); while (!r.done && now() < end) r = steps.next(); return r; }

  /* A combination's places, each judged against the others (light-dark step, frame, near matches),
     grouped where they fail for the same reason, failures first. */
  function placeProblems(c, a, nameOf) { return finish(placeSteps(c, a, nameOf)); }
  function* placeSteps(c, a, nameOf) {
    const o = studyOutfit(c, null, false, nameOf), out = [];
    if (PLACES.filter(function (p) { return c[p.key]; }).length < 2) return out;
    for (const p of PLACES) {
      if (!o[p.slot]) continue;
      yield;
      const j = E.fitFor(o, a, p.slot).judge(o[p.slot].hex, o[p.slot].name);
      if (j && j.state !== 'ok') {
        const same = out.find(function (x) { return x.why === j.why; });
        if (same) { same.places.push(p.label); if (j.state === 'out') same.state = 'out'; }
        else out.push({ places: [p.label], state: j.state, why: j.why });
      }
    }
    return out.sort(function (x, y) { return Number(y.state === 'out') - Number(x.state === 'out'); });
  }
  /* The study's judgement of a combination, the same as its place cards and its summary: the places
     against each other, and the colour rules between them as a group. The worst decides the mark:
     { st: 'ok' | 'meh' | 'no', mark: ✓ ! ✕, why: the first reason }. */
  function comboVerdict(c, a, nameOf) { return finish(comboSteps(c, a, nameOf)); }
  function* comboSteps(c, a, nameOf) {
    const o = studyOutfit(c, null, false, nameOf), n = PLACES.filter(function (p) { return c[p.key]; }).length;
    yield;
    const checks = E.checkOutfit(o, a).filter(function (x) { return x.group === 'colour' && x.id !== 'step' && x.id !== 'frame'; });
    const pp = yield* placeSteps(c, a, nameOf);
    const fails = checks.filter(function (x) { return x.score < 0.5; }).length + pp.filter(function (x) { return x.state === 'out'; }).length;
    const warns = checks.filter(function (x) { return x.score >= 0.5 && x.score < 0.85; }).length + pp.filter(function (x) { return x.state !== 'out'; }).length;
    const worstCheck = checks.filter(function (x) { return x.score < 0.85; }).sort(function (x, y) { return x.score - y.score; })[0];
    const first = pp.length && (pp[0].state === 'out' || !worstCheck || worstCheck.score >= 0.5) ? pp[0].places.join(' and ') + ': ' + pp[0].why : worstCheck && worstCheck.text;
    return { st: fails ? 'no' : warns ? 'meh' : 'ok', mark: fails ? '✕' : warns ? '!' : '✓', why: first || (n < 2 ? 'One colour on its own.' : 'No rule between these colours is broken.') };
  }

  /* ---------- What goes together: the core palette's colours tried with each other ----------
     A cache, { v: {}, trios: null }, holds the verdicts for one colouring (the page starts a new
     one when the colouring changes); the search for combinations of three asks the same pairs many
     times. */
  function newCache() { return { v: {}, trios: null }; }
  function judgePair(c, a, nameOf, cache) { return finish(judgeSteps(c, a, nameOf, cache)); }
  function* judgeSteps(c, a, nameOf, cache) {
    const k = PLACES.map(function (p) { return c[p.key] || ''; }).join('|');
    if (!(k in cache.v)) cache.v[k] = yield* comboSteps(c, a, nameOf);
    return cache.v[k];
  }
  // a free colour (a neutral or a greyed colour), as the tiers and the colour rule count it (engine.js, freeColour; 1.26)
  const isNeutralHex = function (hex) { return E.freeColour(hex); };
  // the core palette's colours for each place, without repeats; worked out once for a colouring (asked for several times each time the lists are drawn)
  const CORE = new WeakMap();
  function coreSets(a) {
    if (CORE.has(a)) return CORE.get(a);
    const sm = E.summary(a), uniq = function (l) { const seen = {}; return l.filter(function (c) { const k = c.hex.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }); };
    const sets = { face: uniq(sm.neutrals.concat(sm.colours, sm.deliberate)), accent: uniq(sm.colours.concat(sm.deliberate, sm.neutrals)), below: uniq(sm.neutrals.concat(sm.below)) };
    CORE.set(a, sets); return sets;
  }
  /* The colour near the face What goes together is about (1.48). pick holds only a colour somebody chose:
     clicked there, or put near the face in the study. With none, the page takes the first of the core palette
     and does not keep it, so it is worked out again after every change (until 1.48 it was kept as if chosen,
     and a new profile could open on the old one's colour).
     - keepPick, after every change of profile or season: a chosen colour the core palette no longer has is
       forgotten, and does not come back by itself when a later change brings the colour back.
     - faceFor, when the lists are drawn: a colour newly put near the face in the study becomes the chosen one,
       and while nothing else is chosen the study's colour is taken before the first of the palette.
     - newPick, when the whole profile is replaced: nothing is chosen, and the study is read afresh. */
  function newPick() { return { hex: null, study: undefined }; }
  function hasFace(a, hex) { return !!(a && hex) && coreSets(a).face.some(function (c) { return c.hex === hex; }); }
  function keepPick(pick, a) { if (pick.hex && !hasFace(a, pick.hex)) pick.hex = null; }
  function faceFor(pick, studyFace, a) {
    const inCore = hasFace(a, studyFace);
    if (studyFace !== pick.study) { pick.study = studyFace; if (inCore) pick.hex = studyFace; }
    keepPick(pick, a);
    if (!pick.hex && inCore) pick.hex = studyFace;
    return pick.hex || coreSets(a).face[0].hex;
  }
  /* Which colours could pass in one place, given the others: one fitFor judges every library colour
     at once. A colour must be 'ok' there to pass the study, so this only skips colours that would
     fail; each survivor is still judged in full (judgePair). */
  function okInPlace(c, place, a, nameOf) { return E.fitFor(studyOutfit(c, null, false, nameOf), a, placeBy[place].slot).byHex; }
  /* For a colour near the face, every other core colour in one place (accent or below), with its
     verdict. study: when it has this colour near the face, its other place is kept in each pair, so
     a combination can be built a step at a time. */
  function pairList(place, face, study, a, nameOf, cache) { return finish(listSteps(place, face, study, a, nameOf, cache)); }
  function* listSteps(place, face, study, a, nameOf, cache) {
    const S = coreSets(a), other = place === 'accent' ? 'below' : 'accent', ctx = study && study.face === face ? study : null;
    const out = [];
    for (const c of S[place]) {
      if (c.hex === face) continue;
      const o = { face: face }; o[place] = c.hex;
      if (ctx && ctx[other] && ctx[other] !== c.hex) o[other] = ctx[other];
      out.push({ c: c, v: yield* judgeSteps(o, a, nameOf, cache) });
    }
    return out;
  }
  // both lists for a colour near the face, as steps: { accent, below }
  function* bothSteps(face, study, a, nameOf, cache) {
    return { accent: yield* listSteps('accent', face, study, a, nameOf, cache), below: yield* listSteps('below', face, study, a, nameOf, cache) };
  }
  /* Tested combinations of three from the core palette, each passing every rule of the study: for
     each colour near the face, the best below the belt, then the best accent with both, spreading
     the accents and bottoms used. Three with a neutral near the face, three with a colour there. */
  function tested(a, nameOf, cache) { return finish(testedSteps(a, nameOf, cache)); }
  function* testedSteps(a, nameOf, cache) {
    if (cache.trios) return cache.trios;
    const S = coreSets(a), out = [], usedAcc = {}, usedBelow = {};
    const passes = function (byHex, hex) { const j = byHex[hex.toLowerCase()]; return !j || j.state === 'ok'; };
    for (const f of S.face) {
      yield;
      const okBelow = okInPlace({ face: f.hex }, 'below', a, nameOf), belows = [];
      for (const b of S.below) if (b.hex !== f.hex && passes(okBelow, b.hex) && (yield* judgeSteps({ face: f.hex, below: b.hex }, a, nameOf, cache)).st === 'ok') belows.push(b);
      // every (below, accent) that could pass, in the order the full search would meet them; the
      // first with the lowest cost that passes in full is the one the full search would keep
      const cands = [];
      for (const b of belows.sort(function (x, y) { return (usedBelow[x.hex] || 0) - (usedBelow[y.hex] || 0); }).slice(0, 3)) {
        yield;
        const okAcc = okInPlace({ face: f.hex, below: b.hex }, 'accent', a, nameOf);
        S.accent.forEach(function (ac) {
          if (ac.hex === f.hex || ac.hex === b.hex || isNeutralHex(ac.hex) || !passes(okAcc, ac.hex)) return;
          cands.push({ face: f, accent: ac, below: b, cost: (usedAcc[ac.hex] || 0) * 2 + (usedBelow[b.hex] || 0), i: cands.length });
        });
      }
      cands.sort(function (x, y) { return x.cost - y.cost || x.i - y.i; });
      let best = null;
      for (const t of cands) if ((yield* judgeSteps({ face: t.face.hex, accent: t.accent.hex, below: t.below.hex }, a, nameOf, cache)).st === 'ok') { best = t; break; }
      if (best) { out.push(best); usedAcc[best.accent.hex] = (usedAcc[best.accent.hex] || 0) + 1; usedBelow[best.below.hex] = (usedBelow[best.below.hex] || 0) + 1; }
    }
    const neutral = out.filter(function (t) { return isNeutralHex(t.face.hex); }), colour = out.filter(function (t) { return !isNeutralHex(t.face.hex); });
    cache.trios = neutral.slice(0, 3).concat(colour.slice(0, 3));   // last: a cache with it is a finished one (tools/settle.py)
    return cache.trios;
  }

  /* The palette by tier. A tier is a pass mark, not a ranking, so tiers 1 and 2 are split by what is safe:
     a colour that a check not yet done could take away from the face (a daylight test, or your contrast read
     a step lower) is set apart as "depends", and the rest stays at the face whichever way those go (a move
     from tier 1 to 2 keeps its mark in the tooltip) (1.26; until then tier 1 was split by
     score into "strongest" and "also safe", which on most faces was the library's order). Tier 2's safe
     colours are split again: the wardrobe neutrals, which sit here for being a little close to the skin and
     are never the outfit's one colour, and the colours. items arrive sorted best first. */
  const marked = function (s) { return E.dependsAtFace(s); };
  // two kinds (1.27): a test settles the first; nothing at home settles the second. A colour that depends on
  // both is listed with the test, which is the thing to do first.
  const DEP_TEST = 'A daylight test can settle these';
  const DEP_SKIN = 'Only your exact skin decides: try these on';
  const GAIN = 'Could come to your face after a test';
  function tierGroups(t, items) {
    // kept from the face, but a test not yet done could bring it back (1.30, engine.js, gainsWith)
    if (t > 2) { const gain = items.filter(function (s) { return E.gainsWith(s).length; }); return gain.length ? [['Below the belt or in small doses', items.filter(function (s) { return !E.gainsWith(s).length; })], [GAIN, gain]] : [[null, items]]; }
    const safe = items.filter(function (s) { return !marked(s); });
    const test = items.filter(E.dependsOnTest), skin = items.filter(function (s) { return !E.dependsOnTest(s) && E.dependsOnSkin(s); });
    if (t === 1) return [['Safe', safe], [DEP_TEST, test], [DEP_SKIN, skin]];
    return [['Neutrals: fine at the face beside a darker or stronger layer; never counted as the outfit\'s one colour', safe.filter(function (s) { return E.wardrobeNeutral(s.hex); })],
      ['Colours: one per outfit, as its deliberate colour', safe.filter(function (s) { return !E.wardrobeNeutral(s.hex); })], [DEP_TEST, test], [DEP_SKIN, skin]];
  }
  /* Colours that look alike on cloth shown as one (1.26): within ΔE2000 7 of a colour already shown in the
     same group, a colour joins it as "also". Dye lots and light differ by more than that, so the library's
     ink, midnight and navy are one choice when buying. items arrive sorted best first; each entry is
     { s: the colour shown, also: [the ones folded into it] }. */
  const SAME_ON_CLOTH = 7;
  function mergeNear(items) {
    const out = [];
    items.forEach(function (s) {
      const lab = VC.hexToLab(s.hex);
      const host = out.find(function (o) { return VC.deltaE2000(VC.hexToLab(o.s.hex), lab) < SAME_ON_CLOTH; });
      if (host) host.also.push(s); else out.push({ s: s, also: [] });
    });
    return out;
  }

  /* Why a colour moved between two readings (two seasons): the rule whose score changed most, in a
     few words, with that rule's own sentence from the reading where it is weaker. A, B: the colour
     scored against each (engine.js, scoreColour); names: what to call the two, as { a, b }. */
  function moveWhy(A, B, names) {
    const by = function (r) { /** @type {{ [id: string]: any }} */ const o = {}; r.rules.forEach(function (x) { o[x.id] = x; }); return o; };
    const a = by(A), b = by(B);
    let best = /** @type {{ id: string, d: number } | null} */ (null);
    Object.keys(Object.assign({}, a, b)).forEach(function (id) {
      const sa = a[id] ? a[id].score : 1, sb = b[id] ? b[id].score : 1, d = sb - sa;
      if (!best || Math.abs(d) > Math.abs(best.d)) best = { id: id, d: d };
    });
    if (!best || Math.abs(best.d) < 0.02) return { short: 'overall score', full: 'Several small changes add up; no single rule moved much.' };
    const better = best.d > 0, weak = better ? a[best.id] : b[best.id];
    const heavy = weak && weak.side === 'over';   // engine.js, scoreColour: which side of the band
    /** @type {{ [id: string]: string }} */
    const SHORT = {
      contrast: better ? (heavy ? 'less stark' : 'separates better') : (heavy ? 'too stark now' : 'less separation'),
      merge: better ? 'no longer blends in' : 'blends with the skin',
      temp: 'temperature', chroma: 'saturation', sim: 'Chevreul effect', red: 'redness', glasses: 'frames'
    };
    const cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1); };
    return { short: SHORT[best.id] || best.id, full: 'In ' + (better ? names.a : names.b) + ': ' + (weak ? weak.text : '') };
  }

  /* What changes at the face between two readings, A and B (winter and summer, say), grouped by what
     it means for what you can wear there:
       gain:  below the belt in A (tier 3 or 4), at the face in B (tier 1 or 2);
       leave: at the face in A, not in B;
       step:  at the face in both, one tier apart (tier 1 and 2).
     A move between tier 3 and 4 is not listed: both mean "not at the face" and differ only in why.
     Each group comes biggest change of score first, so a short list shows the moves that matter most.
     colours: [{ name, hex }]; names: { a, b }, the two readings' names, as words in the sentences.
     One list for the profile card (You tab) and the palette card, so the two always agree. */
  function tierMoves(A, B, colours, names) {
    /** @type {{ [id: string]: any[] }} */
    const g = { gain: [], leave: [], step: [] };
    colours.forEach(function (c) {
      const sa = E.scoreCached(c.hex, A), sb = E.scoreCached(c.hex, B);
      if (sa.tier === sb.tier) return;
      const id = sa.tier >= 3 && sb.tier <= 2 ? 'gain' : sa.tier <= 2 && sb.tier >= 3 ? 'leave' : sa.tier <= 2 && sb.tier <= 2 ? 'step' : null;
      if (id) g[id].push({ name: c.name, hex: c.hex, a: sa.tier, b: sb.tier, d: sb.score - sa.score, why: moveWhy(sa, sb, names) });
    });
    // by how far the score moved, to three places: two moves equal but for the last bit of a float must not swap
    const r3 = function (d) { return Math.round(Math.abs(d) * 1000); };
    const TITLE = {
      gain: 'Join the face in ' + names.b, leave: 'Leave the face in ' + names.b, step: 'At the face in both, one tier apart'
    };
    const NOTE = {
      gain: 'below the belt in ' + names.a + ', fine near the face in ' + names.b,
      leave: 'fine near the face in ' + names.a + ', below the belt in ' + names.b,
      step: 'still wearable near the face; only the tier changes'
    };
    return ['gain', 'leave', 'step'].filter(function (id) { return g[id].length; }).map(function (id) {
      return { id: id, title: TITLE[id], note: NOTE[id], items: g[id].sort(function (x, y) { return r3(y.d) - r3(x.d) || (x.name < y.name ? -1 : 1); }) };
    });
  }

  /* The words of the "check in daylight" mark on a colour of the palette (engine.js, checkDaylight), or ''. */
  function dayNote(s, a) {
    return (s.checkDaylight ? (s.noLean ? '. No warm or cool lean yet: ' + [s.tierCool > s.tier ? 'tier ' + s.tierCool + ' if the warm-or-cool comparison comes out cool' : '', s.tierWarm > s.tier ? 'tier ' + s.tierWarm + ' if it comes out warm' : ''].filter(Boolean).join(', ') + '. The comparison settles it'
      : '. Against your ' + a.tempLevel + ' lean from the eyes: tier ' + s.tierConfirmed + ' if a daylight comparison confirms it, so check it in daylight') : '') +
      (s.checkClarity ? '. Tier ' + s.tierSoft + ' if the vivid-against-greyed comparison shows you suit soft colour' : '') +
      (s.checkPale ? '. Tier ' + s.tierPale + ' if the pale-colours test shows such colours blend into your face' : '') +
      (s.checkContrast ? '. Tier ' + s.tierDoubt + ' if your contrast is a step lower than read: a photo with white paper, or the brows checked in a mirror, settles it' : '') +
      (s.checkSkin ? '. Tier ' + s.tierSkin + ' for a skin a little ' + skinSide(s, a) + ' than read: it depends on your exact skin, which no test at home settles, so try it on' : '') +
      (s.gainClarity ? '. Tier ' + s.tierClear + ' if the vivid-against-greyed comparison shows you carry clear colour: it could come to your face' : '') +
      (s.gainDaylight ? '. Tier ' + s.tierOpp + ' if the warm-against-cool comparison comes out ' + (s.noLean ? (s.tierCool <= 2 ? 'cool' : 'warm') : 'against the lean read from your eyes') + ': it could come to your face' : '');
  }
  /* Which way the skin would have to differ for a colour to drop (lighter, darker, pinker, more golden). */
  function skinSide(s, a) {
    // the sides of the skin where the worst tier falls, as scoreColour found them over the range (skinWhere)
    const w = s.skinWhere || 0, words = [];
    if (!a || !a.skinRange || !w) return 'different';
    if (w & 1) words.push('lighter');
    if (w & 2) words.push('darker');
    if (!words.length || w & 4) words.push('different in colour');
    return words.join(' or ');
  }
  /* What a colour's place at the face still hangs on (1.53), or null: the mark it carries, in words, the same on every
     tab. k: 'test' when a test you can do could move it to or from the face, 'skin' when only your exact skin decides
     (a test comes first: it is the thing to do). up: it is kept from the face as read, and could come to it.
     tests: { t: the test's name, if: what it would have to show, id: its question on the You tab }. */
  function doubt(s, a) {
    /** @type {{ t: string, if: string, id: string }[]} */
    const tests = [];
    const add = function (t, w, id) { tests.push({ t: t, if: w, id: id }); };
    if (s.tier <= 2) {
      if (s.checkDaylight && s.tierConfirmed > 2) add('Cool against warm', s.noLean ? (s.tierCool > 2 && s.tierWarm > 2 ? 'you are cool or warm' : s.tierCool > 2 ? 'you are cool' : 'you are warm') : 'you are ' + a.tempLevel, 'undertone');
      if (s.checkClarity && s.tierSoft > 2) add('Vivid against greyed', 'you suit soft colour', 'clarity');
      if (s.checkPale && s.tierPale > 2) add('Pale colour against white', 'pale colours blend into your face', 'paleTest');
      if (s.checkContrast && s.tierDoubt > 2) add('A photo with white paper', 'your contrast is a step lower', 'useWhite');
    } else {
      if (s.gainClarity) add('Vivid against greyed', 'you carry clear colour', 'clarity');
      if (s.gainDaylight) add('Cool against warm', s.noLean ? (s.tierCool <= 2 ? 'you are cool' : 'you are warm') : 'you are not ' + a.tempLevel, 'undertone');
    }
    const skin = E.dependsOnSkin(s) || (s.tier > 2 && s.tierSkinBest <= 2);
    return tests.length ? { k: 'test', word: 'test it', up: s.tier > 2, skin: skin, tests: tests } : skin ? { k: 'skin', word: 'try it on', up: s.tier > 2, skin: true, tests: tests } : null;
  }
  /* The reason, as it opens when the colour is tapped or clicked: { lead, text, test }. test: the question on the You
     tab that answers it. A colour that hangs on nothing says so, with any move within the face (dayNote). */
  function reason(s, a) {
    const d = doubt(s, a);
    if (!d) {
      const n = dayNote(s, a).slice(2);
      return { lead: s.tier <= 2 ? 'Safe at the face.' : 'Keep it from your face.', text: (s.tier <= 2 ? 'No check still to do could take it away.' : 'No check still to do could bring it there.') + (n ? ' ' + n + '.' : ''), test: '' };
    }
    if (d.k === 'skin') return { lead: 'Depends on your exact skin.', test: '',
      text: (d.up ? 'As read, keep it from your face, but for a skin a little different it would suit you.' : 'As read, it suits your face, but for a skin a little different it would not.') + ' No test settles it, so try it on in daylight.' };
    const many = d.tests.length > 1, when = ' If ' + (many ? 'one of them' : 'the test') + ' shows that ' + d.tests.map(function (t) { return t.if; }).join(', or that ') + ', ';
    return { lead: 'Depends on ' + (many ? d.tests.length + ' tests: ' : 'a test: ') + d.tests.map(function (t) { return t.t; }).join('; ') + '.', test: d.tests[0].id,
      text: (d.up ? 'As read, keep it from your face.' + when + 'it can come to your face.' : 'As read, it suits your face.' + when + 'keep it from your face.') +
        (d.skin ? ' It also depends on your exact skin, which no test settles, so try it on in daylight.' : '') };
  }
  /* The key to the words, for the colours shown with them. doubts: what doubt gave for each. */
  function doubtKey(doubts) {
    return ['test', 'skin'].filter(function (k) { return doubts.some(function (d) { return d && d.k === k; }); })
      .map(function (k) { return k === 'test' ? { word: 'test it', says: 'a daylight test can settle it' } : { word: 'try it on', says: 'only your exact skin decides' }; });
  }
  /* How settled the palette is (1.27): the line at the top of the Palette and the card. Of the colours at the
     face, how many are safe whatever the checks show, how many a test can settle (and which test settles
     most, so it is done first), and how many depend on the exact skin, which no test settles. */
  function settledLine(scored) {
    const at = scored.filter(function (s) { return s.tier <= 2; });
    const test = at.filter(E.dependsOnTest), skin = at.filter(function (s) { return !E.dependsOnTest(s) && E.dependsOnSkin(s); });
    const safe = at.length - test.length - skin.length;
    // the other way round (1.30): colours kept from the face that a test could bring back
    const gain = scored.filter(function (s) { return s.tier > 2 && E.gainsWith(s).length; });
    const gainBy = [['the vivid-against-greyed comparison', gain.filter(function (s) { return s.gainClarity; }).length], ['the warm-against-cool comparison', gain.filter(function (s) { return s.gainDaylight; }).length]];
    const TESTS = [
      ['the warm-against-cool comparison', function (s) { return s.checkDaylight && s.tierConfirmed > 2; }],
      ['the vivid-against-greyed comparison', function (s) { return s.checkClarity && s.tierSoft > 2; }],
      ['the pale-colours comparison', function (s) { return s.checkPale && s.tierPale > 2; }],
      ['a photo with white paper (for your contrast)', function (s) { return s.checkContrast && s.tierDoubt > 2; }]
    ].map(function (t) { return [t[0], test.filter(t[1]).length]; }).sort(function (x, y) { return y[1] - x[1]; });
    const n = function (k, one, many) { return k + ' ' + (k === 1 ? one : many); };
    return 'Of the ' + at.length + ' colours that suit you at the face, ' + safe + ' are safe whatever the checks show.' +
      (test.length ? ' ' + n(test.length, 'depends', 'depend') + ' on a test you can do; ' + TESTS[0][0] + ' settles ' + (TESTS[0][1] === test.length ? (test.length === 1 ? 'it' : 'all of them') : TESTS[0][1]) + ', so do it first.' : '') +
      (skin.length ? ' ' + n(skin.length, 'depends', 'depend') + ' on your exact skin, which no test at home settles: try ' + (skin.length === 1 ? 'it' : 'them') + ' on before buying.' : '') +
      (gain.length ? ' ' + n(gain.length, 'more colour', 'more colours') + ' kept from the face could come to it after a test (' + gainBy.filter(function (t) { return t[1]; }).map(function (t) { return t[0] + ', ' + t[1]; }).join('; ') + ').' : '');
  }
  /* One line for the tests not yet done that would move colours at the face, or ''. paper: on the printed card, where nothing can be tapped. */
  function openTests(scored, paper) {
    const n = function (k) { return scored.filter(function (s) { return s[k]; }).length; };
    const parts = [];
    const nl = scored.filter(function (s) { return s.checkDaylight && s.noLean && s.tierConfirmed > 2; }).length;
    if (nl) parts.push('warm against cool at the jaw (' + nl + ')');
    if (n('checkClarity')) parts.push('a vivid piece against a greyed one (' + n('checkClarity') + ')');
    if (n('checkPale')) parts.push('a colour as light as your skin against white (' + n('checkPale') + ')');
    const nc = scored.filter(function (s) { return s.checkContrast && s.tierDoubt > 2; }).length;   // only those that would leave the face
    const tests = parts.length ? (parts.length > 1 ? 'Daylight tests not yet done could move colours near the face: ' : 'A daylight test not yet done could move colours near the face: ') + parts.join('; ') + '. ' + (paper ? 'Record' : 'Tap or click a colour to see what it hangs on; record') + ' the ' + (parts.length > 1 ? 'tests' : 'test') + ' on the You tab.' : '';
    const doubt = nc ? (nc === 1 ? 'One colour' : nc + ' colours') + ' near the face depend' + (nc === 1 ? 's' : '') + ' on how strong your contrast is: they suit it as read, but not if it is a step lower. A photo with white paper reads it best.' : '';
    return [tests, doubt].filter(Boolean).join(' ');
  }

  window.VSTUDY = { dayNote: dayNote, doubt: doubt, reason: reason, doubtKey: doubtKey, DEP_TEST: DEP_TEST, DEP_SKIN: DEP_SKIN, openTests: openTests, moveWhy: moveWhy, tierMoves: tierMoves, PLACES: PLACES, placeBy: placeBy, studyOutfit: studyOutfit, fitMarks: fitMarks, placeProblems: placeProblems, comboVerdict: comboVerdict,
    settledLine: settledLine, newCache: newCache, finish: finish, slice: slice, scoreSteps: scoreSteps, bothSteps: bothSteps, testedSteps: testedSteps, judgePair: judgePair, isNeutralHex: isNeutralHex, mergeNear: mergeNear, marked: marked, coreSets: coreSets, newPick: newPick, keepPick: keepPick, faceFor: faceFor, pairList: pairList, tested: tested, tierGroups: tierGroups };
})();
