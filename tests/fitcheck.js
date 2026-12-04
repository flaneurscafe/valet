/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — Fit and Proportion keep their promises (1.31). Run: node tests/fitcheck.js. Exits 1 on failure.
   Written after an outside review of Fit and Proportion (December 2026), on men built from Valet's own
   ANSUR II table (body.js, REF): the 10th, 25th, 50th, 75th and 90th percentile of every measurement,
   in every period.
   F1  the same body by both routes gives the same answer: a garment that fits, entered "From a garment",
       comes back as the target it was (collar, jacket sleeve, trouser inside leg, jacket shoulder), and a
       jacket's chest is the jacket check's reference;
   F2  a 70 cm shop knit, or a long T-shirt, never gets "Try another size": its length is the cut's;
   F3  the cut does not change within the 1.5 cm a chest measured at home can be out: the cut said for the
       body and for the body 1.5 cm either way always share a cut;
   F4  every tab gives the same jacket sleeve: Your sizes, Proportion and the shop check;
   F5  the collar is the neck, measured snug, plus half an inch: once, not twice;
   F6  the words: a size between two names the two it lies between, and inches follow the rounded cm;
   F7  the size-chart auditor finds The Nines' Birmingham chart as first published (half the chest where
       it said chest) and passes it as corrected (November 2026). */
'use strict';
global.window = {};
require('./load')(['colour', 'vision', 'patterns', 'body', 'proportion', 'fit']);
const B = window.VBODY, P = window.VPROP, F = window.VFIT;
const fails = {}; let n = 0;
const bad = (k, ex) => { (fails[k] = fails[k] || []).push(ex); };
const KEYS = ['height', 'chest', 'waist', 'seat', 'neck', 'arm', 'inseam', 'backNeckFloor', 'waistHeight'];
const at = (q) => { const m = {}; KEYS.forEach(k => { m[k] = B.REF[k][q]; }); m.shoulder = Math.round(m.height * 0.265 * 2) / 2; return m; };
const MEN = [1, 3, 4, 5, 7].map(q => ({ q, m: at(q) }));   // the 10th, 25th, 50th, 75th, 90th percentile
const PERIODS = Object.keys(P.PERIODS);
const propOf = (m, per, from) => { const pp = {}; P.targets(m, {}, per, { from: from }).list.forEach(t => { pp[t.id] = t; }); return pp; };

MEN.forEach(({ q, m }) => {
  const who = 'percentile row ' + q + ' (height ' + m.height + ')';
  // F1: garments that fit this man exactly as Valet would cut them, entered from the garment
  const collar = F.collar(m.neck).cm, sl = P.sleeveRange(m.arm), sleeve = (sl.lo + sl.hi) / 2, leg = m.inseam - 3, shoulder = m.shoulder + 1.5;
  const back = { neck: B.fromGarment('neck', collar), arm: B.fromGarment('arm', sleeve), inseam: B.fromGarment('inseam', leg), shoulder: B.fromGarment('shoulder', shoulder) };
  n++; if (F.collar(back.neck).cm !== collar) bad('F1', who + ': a ' + collar + ' collar comes back as ' + F.collar(back.neck).cm);
  n++; { const s2 = P.sleeveRange(back.arm); if (sleeve < s2.lo - 1.5 || sleeve > s2.hi + 1.5) bad('F1', who + ': a ' + sleeve + ' cm sleeve comes back as ' + s2.lo + '–' + s2.hi); }
  n++; { const s = F.sizes(Object.assign({}, m, { inseam: back.inseam })).find(x => /Inside leg/.test(x.label)); if (!s || Math.abs(parseFloat(s.value) - leg) > 1) bad('F1', who + ': trousers of ' + leg + ' cm come back as ' + (s && s.value)); }
  n++; { const r = F.checkGarment('jacket', { shoulder: shoulder }, {}, Object.assign({}, m, { shoulder: back.shoulder }), 'modern', {}); if (!r[0] || r[0].state !== 'right') bad('F1', who + ': its own jacket shoulder is not right for it (' + (r[0] && r[0].text) + ')'); }
  n++; { const jc = m.chest + 12, r = F.checkGarment('jacket', { chest: jc }, {}, Object.assign({}, m, { chest: B.fromGarment('chest', jc) }), 'modern', { refAround: { chest: jc } }); if (!r[0] || r[0].against !== 'yours' || r[0].state !== 'right') bad('F1', who + ': the jacket the chest came from is not the reference (' + JSON.stringify(r[0]) + ')'); }
  n++; { const d = B.derive(Object.assign({}, m, { chest: B.fromGarment('chest', m.chest + 12) }), {}, { chest: m.chest + 12 }); if (d.pct.chest != null || d.pct.drop != null) bad('F1', who + ': a chest worked out from a jacket is given a percentile'); }
  // F2 and F4, in every period
  PERIODS.forEach(per => {
    const pp = propOf(m, per), all = {}; PERIODS.forEach(id => { all[id] = propOf(m, id); });
    [66, 70, 74].forEach(len => ['knit', 'polo'].forEach(kind => {
      n++; const res = F.checkGarment(kind, { chest: m.chest + 8, length: len }, {}, m, 'modern', { prop: pp, periods: all }), v = F.verdictOf(res);
      if (v && v.level === 'bad') bad('F2', who + ', ' + per + ': a ' + len + ' cm ' + kind + ' gets "' + v.title + '"');
    }));
    n++; const ps = pp.sleeve, sz = F.sizes(m).find(x => /Jacket sleeve/.test(x.label)), shown = sz && sz.value.replace(' cm', '').split('–').map(Number);
    const r = F.checkGarment('jacket', { sleeve: ps.lo }, {}, m, 'modern', { prop: pp });
    if (!sz || shown[0] !== ps.lo || (shown[1] || shown[0]) !== ps.hi || !r[0] || r[0].state !== 'right') bad('F4', who + ', ' + per + ': Proportion ' + ps.lo + '–' + ps.hi + ', Your sizes ' + (sz && sz.value) + ', the check ' + (r[0] && r[0].state));
  });
  // F3: the cut for a jacket of every ease from 6 to 19 cm, against the chest and 1.5 cm either way
  for (let e = 6; e <= 19; e += 0.25) {
    n++;
    const cuts = d => { const r = F.checkGarment('jacket', { chest: m.chest + e }, {}, Object.assign({}, m, { chest: m.chest + d }), 'modern', {})[0]; return r.between || (r.cut ? [r.cut] : [r.state]); };
    const c0 = cuts(0);
    [-1.5, 1.5].forEach(d => { const c1 = cuts(d); if (!c1.some(c => c0.indexOf(c) >= 0)) bad('F3', who + ', ease ' + e + ': ' + c0.join('/') + ' as measured, ' + c1.join('/') + ' with the chest ' + (d > 0 ? '+' : '') + d); });
  }
});
// F5: the collar
n++; if (F.collar(39.5).cm !== 41) bad('F5', 'a snug neck of 39.5 cm gives a ' + F.collar(39.5).cm + ' collar, not 41');
n++; if (F.collar(B.fromGarment('neck', 41)).cm !== 41) bad('F5', 'a 41 collar measured from a shirt gives ' + F.collar(B.fromGarment('neck', 41)).cm);
// F6: the words
n++; { const s = F.sizes({ chest: 105.6 }).find(x => /European size/.test(x.label)); if (!/between 52 and 54/.test(s.value)) bad('F6', 'chest 105.6: ' + s.value); }
n++; { const s = F.sizes({ chest: 102.6 }).find(x => /European size/.test(x.label)); if (!/between 50 and 52/.test(s.value)) bad('F6', 'chest 102.6: ' + s.value); }
[[44, 59], [45, 59.5], [46, 60.4]].forEach(([sh, arm]) => { n++; const s = F.sizes({ shoulder: sh, arm }).find(x => /Sleeve, centre back/.test(x.label)), cm = parseInt(s.value, 10), inch = parseInt(s.value.split('(')[1], 10);
  if (inch !== Math.round(cm / 2.54)) bad('F6', s.value + ': the inches do not follow the rounded centimetres'); });
// F7: the size-chart auditor on The Nines' Birmingham overcoat
n++; { const a = F.auditChart('coat', [{ n: '52', v: { chest: 59.2 } }, { n: '54', v: { chest: 61.5 } }, { n: '56', v: { chest: 63.5 } }], {}); if (!(a.length === 1 && !a[0].ok && /flat/.test(a[0].text))) bad('F7', 'the first chart: ' + JSON.stringify(a)); }
n++; { const a = F.auditChart('coat', [{ n: '52', v: { chest: 118.4 } }, { n: '54', v: { chest: 123 } }, { n: '56', v: { chest: 127 } }], {}); if (!(a.length === 1 && a[0].ok)) bad('F7', 'the corrected chart: ' + JSON.stringify(a)); }
n++; { const a = F.auditChart('jacket', [{ n: '48', v: { chest: 108 } }, { n: '50', v: { chest: 110 } }, { n: '52', v: { chest: 118 } }], {}); if (!a.some(x => !x.ok && /grows 2 cm/.test(x.text))) bad('F7', 'an uneven step is not found: ' + JSON.stringify(a)); }

const NAMES = { F1: 'the same body by both routes gives the same answer', F2: 'a long shop knit never gets "Try another size"', F3: 'the cut holds within the tape\'s error',
  F4: 'every tab gives the same jacket sleeve', F5: 'the collar adds its half inch once', F6: 'the words', F7: 'the size-chart auditor' };
const broken = Object.keys(fails);
broken.forEach(k => { console.log('✗ ' + k + ' ' + NAMES[k] + ': ' + fails[k].length + ' case(s), e.g.'); fails[k].slice(0, 3).forEach(x => console.log('    ' + x)); });
console.log(broken.length ? 'fitcheck: ' + broken.length + ' of 7 promises broken' : 'fitcheck: Fit and Proportion keep their 7 promises (' + MEN.length + ' men, ' + PERIODS.length + ' periods, ' + n + ' checks)');
process.exit(broken.length ? 1 : 0);
