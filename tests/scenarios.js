/* SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Valet — rule scenarios: precise outfits and the notes that should or should not appear.
   Run with Node from the project folder: node tests/scenarios.js (VERBOSE=1 lists each). Exits 1 on failure.
   When a rule changes on purpose, change its scenario with it. */
global.window={}; const path=require('path'); const ROOT=path.join(__dirname,'..');
require('./load')(['colour','vision','patterns','data','garments', 'rules', 'engine', 'suggest','body','proportion','chart','outfit','study']);
const E=window.VENGINE, G=window.VGARM, D=window.VDATA, O=window.VOUTFIT;
const aW=E.analyseProfile(Object.assign({},D.demo,{season:'winter'})), aS=E.analyseProfile(Object.assign({},D.demo,{season:'summer'}));
// the demo face with its cool lean confirmed in daylight: temperature in full, as some checks below need (since 1.24 the eyes alone count half)
const aCool=E.analyseProfile(Object.assign({},D.demo,{season:'winter',undertone:'cool'}));
const P=(hex,kind,cloth,extra)=>Object.assign({hex,name:hex,kind,cloth,pat:{type:'solid'}},extra||{});
function base(over){
  const o={hat:null,shirt:P('#c3d7ee','shirt','poplin'),tie:null,scarf:null,mid:null,jacket:P('#1d2a44','jacket','hopsack'),coat:null,square:null,
    trousers:P('#8e9196','trousers','flannel'),socks:P('#1d2a44','socks'),shoes:P('#4a3326','loafer','calf'),gloves:null,
    occasion:'smart',propOn:false,body:{},shape:{},m:{},acc:{watch:{on:false},buckle:{on:false},cufflinks:{on:false},tiebar:{on:false},ring:{on:false}}};
  return Object.assign(o, over||{});
}
let fails=0;
let count=0;
function T(name, o, expect, a){ count++;
  const checks=E.checkOutfit(o, a||aW), txt=checks.filter(c=>c.score<0.85).map(c=>c.id+': '+c.text);
  const res=expect.map(([re,should])=>{ const hit=txt.some(t=>re.test(t)); return hit===should?null:(should?'MISSING '+re:'UNEXPECTED '+re+' -> '+txt.filter(t=>re.test(t))[0].slice(0,130)); }).filter(Boolean);
  if (res.length){ fails++; console.log('✗', name, '\n   ', res.join('\n    ')); } else if (process.env.VERBOSE) console.log('✓', name);
}
// ---- white near a very fair skin (1.11.2): close by CIEDE2000, but never failed at the face ----
const aFair=E.analyseProfile({samples:{white:null,skin:'#f0d3c3',hair:'#7a5c4a',eyes:'#6d8293'},manual:{skin:true,hair:true,eyes:true},useWhite:true,hairStyle:'none',grey:0,underEye:'deep',redness:'mild'});
T('white shirt under a navy jacket, very fair skin: passes at the face', base({shirt:P('#f7f6f2','shirt','poplin'),occasion:'business'}), [[/^face:/,false]], aFair);
T('light grey shirt, very fair skin: still too close to the skin', base({shirt:P('#c9cbcd','shirt','poplin')}), [[/^face:/,true]], aFair);
// ---- a patterned suit is one cloth (1.11.7) ----
const WP=()=>({type:'windowpane',hex2:'#c9cbcd',scale:7});
T('windowpane suit: jacket and trousers are one medium pattern', base({occasion:'business',jacket:P('#8e9196','jacket','flannel',{pat:WP()}),trousers:P('#8e9196','trousers','flannel',{pat:WP()})}), [[/^pmed:/,false]]);
T('windowpane jacket over glen trousers: two medium patterns', base({jacket:P('#8e9196','jacket','flannel',{pat:WP()}),trousers:P('#3d4045','trousers','flannel',{pat:{type:'glen',hex2:'#8e9196',scale:6}})}), [[/^pmed:/,true]]);
// ---- tweed trousers (1.11.8) ----
const HB=()=>({type:'herringbone',hex2:'#8a6a4a',scale:1});
T('tweed suit in winter: one pattern, right season', base({occasion:'smart',jacket:P('#6b4f36','jacket','tweed',{pat:HB()}),trousers:P('#6b4f36','trousers','tweed',{pat:HB()})}), [[/^pmed:/,false],[/^season:/,false]]);
T('tweed trousers in summer: the season check notes them', base({jacket:P('#1d2a44','jacket','linen'),trousers:P('#6b4f36','trousers','tweed')}), [[/^season:/,true]], aS);
// ---- coat ----
T('parka over business dress is noted', base({occasion:'business',coat:P('#2d3b2a','parka','nylonmatte')}), [[/^coat:/,true]]);
T('parka on a casual day is fine', base({occasion:'casual',coat:P('#2d3b2a','parka','nylonmatte')}), [[/^coat:/,false]]);
T('overcoat at business is fine', base({occasion:'business',coat:P('#3d4045','overcoat','melton')}), [[/^coat:/,false]]);
T('a coat with lapels over a tee frames the face', base({shirt:P('#f7f6f2','tee','jersey'),jacket:null,coat:P('#3d4045','overcoat','melton')}), [[/^frame:/,false]]);
// ---- gloves ----
T('brown gloves with brown shoes', base({gloves:P('#4a3326','leather','gloveleather')}), [[/^gloves:/,false]]);
T('knitted gloves at evening', base({occasion:'evening',gloves:P('#3d4045','knit','lambswool')}), [[/Knitted gloves/,true]]);
// ---- spectators ----
T('spectators, summer, smart casual: no notes about them', base({jacket:P('#1d2a44','jacket','linen'),trousers:P('#c9b99a','trousers','linen'),shoes:P('#4a3326','spectator','calf',{hex2:'#f2efe6'})}), [[/^spectator:/,false]], aS);
// ---- blazer buttons ----
const W=(o,acc)=>{o.acc=Object.assign(o.acc,acc);return o;};
T('gold buttons and a steel watch: mixed metals', W(base({jacket:P('#1d2a44','blazer','hopsack',{buttons:'gold'})}),{watch:{on:true,metal:'silver',size:38,strap:'bracelet'}}), [[/Mixed metals.*blazer buttons/,true]]);
T('gold buttons and a gold watch: one metal', W(base({jacket:P('#1d2a44','blazer','hopsack',{buttons:'gold'})}),{watch:{on:true,metal:'gold',size:38,strap:'bracelet'}}), [[/Mixed metals/,false]]);
T('horn buttons and a steel watch: no mix', W(base({jacket:P('#1d2a44','blazer','hopsack',{buttons:'horn'})}),{watch:{on:true,metal:'silver',size:38,strap:'bracelet'}}), [[/Mixed metals/,false]]);
// ---- watch ----
const WT=(occ,w,extra)=>W(base(Object.assign({occasion:occ},extra||{})),{watch:Object.assign({on:true,metal:'silver',size:38,strap:'leather',strapHex:'#3b2417',dial:'#f2f0ea',display:'analogue'},w)});
T('digital at business', WT('business',{display:'digital'}), [[/digital display/,true]]);
T('digital, casual', WT('casual',{display:'digital'}), [[/digital display/,false]]);
T('rubber at business', WT('business',{strap:'rubber',strapHex:'#151515'}), [[/rubber strap/,true]]);
T('brown strap, brown shoes', WT('smart',{strapHex:'#6e4227'}), [[/strap with/,false]]);
T('navy strap, brown shoes: no claim', WT('smart',{strapHex:'#1d2a44'}), [[/strap with/,false]]);
T('bracelet: no strap colour rule', WT('smart',{strap:'bracelet',strapHex:'#151515'}), [[/strap with/,false]]);
T('black case is not counted as a mixed metal', W(base({}),{watch:{on:true,metal:'black',size:38,strap:'rubber'},buckle:{on:true,metal:'silver'}}), [[/Mixed metals/,false]]);
// ---- hats and formality ----
T('homburg with a tee and trainers (casual)', base({occasion:'casual',hat:P('#3d4045','homburg','felt'),shirt:P('#f7f6f2','tee','jersey'),jacket:null,shoes:P('#f7f6f2','trainer','canvas')}), [[/^hatf:/,true]]);
T('baseball cap with business dress', base({occasion:'business',hat:P('#1d2a44','cap','cotton'),tie:P('#5e1f2c','tie','grenadine')}), [[/^hatf:/,true]]);
T('fedora at smart casual: fine', base({hat:P('#3d4045','fedora','felt')}), [[/^hatf:/,false]]);
// ---- jackets ----
T('waxed jacket with a tie at business', base({occasion:'business',jacket:P('#2d3b2a','waxed','waxed'),tie:P('#5e1f2c','tie','grenadine')}), [[/formal|casual|business/i,true]]);
T('pocket square in a blazer: allowed', base({jacket:P('#1d2a44','blazer','hopsack'),square:P('#f7f6f2','square','linen')}), [[/needs a jacket with a breast pocket/,false]]);
T('pocket square in a waxed jacket: refused', base({jacket:P('#2d3b2a','waxed','waxed'),square:P('#f7f6f2','square','linen')}), [[/needs a breast pocket/,true]]);

T('flat cap at evening: allowed (one step of grace)', base({occasion:'evening',hat:P('#3d4045','flatcap','tweed')}), [[/^hatf:/,false]]);
T('bowler at business: fine', base({occasion:'business',hat:P('#161616','bowler','felt')}), [[/^hatf:/,false]]);
T('beanie at business', base({occasion:'business',hat:P('#3d4045','beanie','lambswool')}), [[/^hatf:/,true]]);
T('black gloves with a black coat and brown shoes: tone with the coat', base({gloves:P('#161616','leather','gloveleather'),coat:P('#1b1b1d','overcoat','melton')}), [[/Gloves usually follow/,false]]);
T('tan suede gloves with brown shoes', base({gloves:P('#8a6a4a','suede','suede')}), [[/Gloves usually follow/,false]]);
// ---- buttonhole and accents ----
const B=(x,over)=>Object.assign(base(over||{}),{boutonniere:x});
T('flower on a waxed jacket: needs a lapel', B(P('#f2efe6','flower'),{jacket:P('#2d3b2a','waxed','waxed')}), [[/needs lapels/,true]]);
T('flower on a knit, no jacket, lapelled coat: allowed', B(P('#f2efe6','flower'),{jacket:null,coat:P('#3d4045','overcoat','melton')}), [[/needs lapels/,false]]);
T('lapel pin on a casual day: no occasion note', B(P('#b9bcc0','pin',undefined,{metal:'silver'}),{occasion:'casual'}), [[/for an occasion/,false]]);
T('red flower and white square: fine', B(P('#a51e34','flower'),{square:P('#f7f6f2','square','linen')}), [[/^bout:/,false]]);
T('gold pin and steel watch: mixed metals', W(B(P('#c9a54a','pin',undefined,{metal:'gold'})),{watch:{on:true,metal:'silver',size:38,strap:'bracelet'}}), [[/Mixed metals.*[Ll]apel pin/,true]]);
T('gold pin: no skin clash, judged as metal', B(P('#c9a54a','pin',undefined,{metal:'gold'})), [[/^face: Clashes/,false]]);
T('square + cufflinks at business: fine', W(base({occasion:'business',square:P('#f7f6f2','square','linen')}),{cufflinks:{on:true,metal:'silver',size:15,stone:'none'}}), [[/^accents:/,false]]);
T('square + flower + cufflinks in the evening: fine (the black-tie trio)', W(B(P('#a51e34','flower'),{occasion:'evening',square:P('#f7f6f2','square','linen')}),{cufflinks:{on:true,metal:'silver',size:15,stone:'none'}}), [[/^accents:/,false]]);
T('watch and buckle do not count as accents', W(base({occasion:'business',square:P('#f7f6f2','square','linen')}),{watch:{on:true,metal:'silver',size:38,strap:'leather',strapHex:'#3b2417'},buckle:{on:true,metal:'silver'},cufflinks:{on:true,metal:'silver',size:15,stone:'none'}}), [[/^accents:/,false]]);

// ---- the logic critiques (1.7): each case that was wrong before, and stays fixed ----
const col=n=>D.colours.find(c=>c.name===n).hex;
T('royal blue socks with grey flannel for business: outside the family, not deep', base({socks:P(col('Royal blue'),'socks'),occasion:'business'}), [[/^socks: .*outside the trousers' colour family/,true]]);
T('light blue socks with navy trousers for business: a distinct tone, passes (GG)', base({socks:P(col('Light blue'),'socks'),trousers:P(col('Navy'),'trousers','worsted'),occasion:'business'}), [[/^socks:/,false]]);
T('socks that match brown shoes, not grey trousers: fails', base({socks:P(col('Chocolate'),'socks')}), [[/^socks: .*match the shoes/,true]]);
T('muted green socks with grey flannel, smart casual: passes', base({socks:P(col('Olive'),'socks')}), [[/^socks:/,false]]);
T('a tie with jeans: neckwear clash (GG)', base({tie:P(col('Burgundy'),'tie','grenadine'),trousers:P('#2b3a55','trousers','denim')}), [[/^denimtie: /,true]]);
T('neon green socks: electric, noted', base({socks:P('#39ff14','socks')}), [[/^socks: /,true]]);
T('burgundy socks with black trousers pass as a deep colour', base({socks:P(col('Burgundy'),'socks'),trousers:P(col('Black'),'trousers','worsted')}), [[/^socks:/,false]]);
T('pinstripe jacket, plain trousers: not a suit', base({jacket:P(col('Navy'),'jacket','worsted',{pat:{type:'pinstripe',scale:1.2,hex2:'#1f2c47'}}),trousers:P(col('Navy'),'trousers','worsted')}), [[/^orphan: .*not one pattern/,true]]);
T('stripes of 1.0 and 1.8 cm are not one suit, and are not called one', base({jacket:P(col('Navy'),'jacket','worsted',{pat:{type:'pinstripe',scale:1.0,hex2:'#f7f6f2'}}),trousers:P(col('Navy'),'trousers','worsted',{pat:{type:'pinstripe',scale:1.8,hex2:'#f7f6f2'}}),shoes:P(col('White'),'trainer','canvas')}), [[/^orphan:/,true],[/^shoe: A suit with trainers/,false]]);
T('white shirt + white scarf + charcoal jacket: the jacket frames', base({shirt:P(col('White'),'shirt','poplin'),scarf:P(col('White'),'scarf','cashmere'),jacket:P(col('Charcoal'),'jacket','flannel')}), [[/^step:/,false]]);
T('an impossible cloth pattern is flagged', base({jacket:P(col('Navy'),'overshirt','denim',{pat:{type:'glen',scale:6,hex2:'#8e9196'}})}), [[/^ptype:/,true]]);
T('a pocket square in an overcoat is allowed', base({jacket:null,mid:P(col('Charcoal'),'crew','merino'),coat:P(col('Charcoal'),'overcoat','melton'),square:P(col('White'),'square','linen')}), [[/^square:/,false]]);
T('a strong flower is a note, like a square', B(P(col('Orange'),'flower')), [[/^face: .*/,true]], aCool);
T('jacket and shoes are not compared as a near match', base({jacket:P('#4f3428','jacket','corduroy'),shoes:P(col('Chocolate'),'loafer','calf')}), [[/^near:/,false]]);
T('open-collar shirt, chinos and trainers: a wide mix, not a mistake', base({shirt:P(col('White'),'shirt','poplin'),jacket:null,trousers:P(col('Khaki'),'trousers','cotton'),shoes:P(col('White'),'trainer','canvas'),socks:null}), [[/^formal: .*too far apart/,false]]);
T('jeans and a blazer suit smart casual', base({shirt:P(col('Light blue'),'shirt','oxford'),jacket:P(col('Navy'),'blazer','hopsack'),trousers:P(col('Ink'),'trousers','denim'),shoes:P(col('Chocolate'),'derby','calf')}), [[/^(formal|occasion):/,false]]);
T('striped jacket and trousers at one scale clash at the hips', base({jacket:P(col('Navy'),'jacket','worsted',{pat:{type:'pinstripe',scale:1.2,hex2:'#f7f6f2'}}),trousers:P(col('Mid grey'),'trousers','worsted',{pat:{type:'pinstripe',scale:1.2,hex2:'#a51e34'}})}), [[/^phip:/,true]]);
T('the pocket square counts among patterns near the face', base({shirt:P(col('Light blue'),'shirt','poplin',{pat:{type:'bengal',scale:1.1,hex2:'#f7f6f2'}}),tie:P(col('Burgundy'),'tie','repsilk',{pat:{type:'repp',scale:2.2,hex2:'#c8a24a'}}),square:P(col('White'),'square','silktwill',{pat:{type:'paisley',scale:2.5,hex2:'#5e1f2c'}})}), [[/^pcount:/,true],[/^anchor:/,false]]);
T('gold frames + warm scarf on a cool face: one note, no advice to change frames', W(base({scarf:P('#c19a6b','scarf','cashmere')}),{glasses:{on:true,frame:'gold'}}), [[/^glasses: .*second warm note/,true],[/silver frames/,false]], aCool);
T('an impossible combination is its own verdict', base({jacket:P('#2d3b2a','waxed','waxed'),square:P(col('White'),'square','linen')}), []);
{ const v=E.verdict(E.checkOutfit(base({jacket:P('#2d3b2a','waxed','waxed'),square:P(col('White'),'square','linen')}),aW));
  if (v.title!=='Not possible as set') { fails++; console.log('✗ verdict for an impossible combination:', v.title); } }

// ---- patterns and colour (sources checked November 2026): echo is a hint, never a penalty ----
{
  const chk = (name, o, fn) => { const cs = E.checkOutfit(o, aW), ok = fn(cs, E.verdict(cs)); count++; if (!ok) { fails++; console.log('✗', name, cs.filter(c=>/^(pecho|pscale|pshare)$/.test(c.id)).map(c=>c.id+' '+c.score+': '+c.text.slice(0,90))); } else if (process.env.VERBOSE) console.log('✓', name); };
  const tie = (hex2) => P(col('Navy'),'tie','repsilk',{pat:{type:'repp',scale:2.2,hex2:hex2}});
  chk('a pattern colour picked up by the socks: a tick', base({tie:tie(col('Burgundy')),socks:P(col('Burgundy'),'socks')}),
      cs => cs.some(c=>c.id==='pecho'&&c.score===1&&/picked up by/.test(c.text)));
  const loose = base({tie:tie('#d98e04')}), noTie = base({});
  chk('a pattern colour picked up nowhere: a hint that does not change the verdict', loose,
      (cs,v) => { const w = E.verdict(cs.filter(c=>c.id!=='pecho')); return cs.some(c=>c.id==='pecho'&&c.score===0.9) && v.fails===w.fails && v.warns===w.warns && v.title===w.title; });
  chk('the shared-colour penalty is gone', base({shirt:P(col('Light blue'),'shirt','poplin',{pat:{type:'bengal',scale:1.1,hex2:'#f7f6f2'}}),tie:tie('#d98e04')}),
      cs => !cs.some(c=>c.id==='pshare'));
  chk('a stripe and a check of one scale, different colours: a note, not a failure', base({shirt:P(col('Light blue'),'shirt','poplin',{pat:{type:'bengal',scale:1.1,hex2:'#f7f6f2'}}),tie:P(col('Burgundy'),'tie','silktwill',{pat:{type:'houndstooth',scale:1.0,hex2:'#c8a24a'}})}),
      cs => cs.some(c=>c.id==='pscale'&&c.score===0.6));
  chk('two stripes of one scale: still a failure', base({shirt:P(col('Light blue'),'shirt','poplin',{pat:{type:'bengal',scale:1.1,hex2:'#f7f6f2'}}),jacket:P(col('Navy'),'jacket','worsted',{pat:{type:'pinstripe',scale:1.2,hex2:'#f7f6f2'}})}),
      cs => cs.some(c=>c.id==='pscale'&&c.score===0.4));
}

// ---- 1.14: four rules eased after the Gentleman's Gazette test ----
{
  const chk = (name, o, a, fn) => { const cs = E.checkOutfit(o, a), ok = fn(cs); count++; if (!ok) { fails++; console.log('✗', name, cs.filter(c=>c.score<0.85).map(c=>c.id+' '+c.score+': '+c.text.slice(0,100))); } else if (process.env.VERBOSE) console.log('✓', name); };
  // season: the pocket square's cloth does not count
  T('linen square with a tweed jacket in winter: no season note', base({jacket:P('#6b4f36','jacket','tweed'),square:P(col('White'),'square','linen')}), [[/^season:/,false]]);
  T('linen trousers with a tweed jacket: still a season note', base({jacket:P('#6b4f36','jacket','tweed'),trousers:P('#d8cfbd','trousers','linen')}), [[/^season:/,true]]);
  // near match: leather shoes are not compared with the trousers
  T('black calf boots with black jeans: no near match', base({trousers:P('#1e1c23','trousers','denim'),shoes:P('#222125','chelsea','calf'),socks:P('#1e1c23','socks')}), [[/^near:/,false]]);
  T('canvas trainers almost the trousers\' colour: still a near match', base({trousers:P('#c8b89a','trousers','cotton'),shoes:P('#c2b08f','trainer','canvas'),socks:P('#c8b89a','socks')}), [[/^near:/,true]]);
  T('navy jacket with midnight trousers: still a near match', base({jacket:P(col('Navy'),'jacket','hopsack'),trousers:P(col('Midnight')||col('Ink'),'trousers','flannel')}), [[/^near:/,true]]);
  // light-dark step: a little short is a note, well short a failure
  { const lo = aW.band[0], grey = L => window.VC.labToHex([L, 0, 0]);
    const shirtL = 92, sh = grey(shirtL);
    const o1 = base({shirt:P(sh,'shirt','poplin'), jacket:P(grey(shirtL - lo * 0.9),'jacket','hopsack')});
    const o2 = base({shirt:P(sh,'shirt','poplin'), jacket:P(grey(shirtL - lo * 0.5),'jacket','hopsack')});
    chk('a step at 90% of the bound: a note', o1, aW, cs => cs.some(c => c.id === 'step' && c.score === 0.65));
    chk('a step at half the bound: a failure', o2, aW, cs => cs.some(c => c.id === 'step' && c.score === 0.35)); }
  // temperature: a clash of temperature alone keeps a colour from the face only once the daylight test has
  // confirmed the undertone (1.23), and even then it is a note
  { const skin = { white:null, skin:'#7f4a3e', hair:'#1a1412', eyes:'#2a1c14' };
    const low = E.analyseProfile({ samples: skin, manual: { skin:true, hair:true, eyes:true }, useWhite:true, hairStyle:'none', season:'winter', undertone:'cool' });
    const good = E.analyseProfile({ samples: Object.assign({}, skin, { white:'#f2f2f2' }), manual: {}, useWhite:true, hairStyle:'none', season:'winter', undertone:'cool' });
    const gold = base({shirt:P(col('White'),'shirt','poplin'), tie:P('#d0bc87','tie','repsilk')});
    chk('the reading is cool in both, confirmed by the daylight test; the skin typed in is still not measured', gold, low, () => low.tempLevel === 'cool' && good.tempLevel === 'cool' && low.confidence === 'confirmed' && good.confidence === 'confirmed' && low.skinFrom === 'words' && good.skinFrom === 'photo');
    // 1.27: where the skin came from no longer decides; the gold tie is a clash of temperature alone, a note either way
    chk('gold tie, skin typed in: a note, for temperature alone', gold, low, cs => cs.some(c => c.id === 'face' && c.score === 0.6 && /temperature alone/.test(c.text)));
    chk('gold tie, cool skin, measured and confirmed: also a note since 1.15 (temperature alone never fails)', gold, good, cs => cs.some(c => c.id === 'face' && c.score === 0.6 && !/low confidence/.test(c.text)));
    const flat = base({shirt:P('#7a5a48','shirt','poplin'), tie:P('#d0bc87','tie','repsilk')});   // a shirt that merges with the skin, besides the tie
    chk('temperature plus another clash, measured skin: still a failure', flat, good, cs => cs.some(c => c.id === 'face' && c.score === 0.3));
    // 1.27: a shirt that blends with the skin across the whole range Valet allows for it fails, typed in or not
    chk('the same with the skin typed in: still a failure, as the clash holds for every skin close to it (1.27)', flat, low, cs => cs.some(c => c.id === 'face' && c.score === 0.3)); }
}

// ---- 1.27: no lean yet is not settled: the warm or cool colours a comparison could take away are marked ----
{
  const chk = (name, ok, why) => { count++; if (!ok) { fails++; console.log('✗', name, why ? '\n   ' + why : ''); } else if (process.env.VERBOSE) console.log('✓', name); };
  const a = E.analyseProfile(D.kp), S = n => E.scoreColour(D.colours.find(c => c.name === n).hex, a);
  const warm = ['Camel', 'Tan', 'Cognac', 'Mustard', 'Ochre', 'Orange'];
  chk('the reference profile (hazel eyes) has no lean, and its warm colours at the face are marked for the warm-against-cool comparison',
    a.tempLevel === 'neutral' && warm.every(n => S(n).tier > 2 || (S(n).checkDaylight && S(n).noLean && S(n).tierCool > 2 && E.dependsOnTest(S(n)))), warm.map(n => n + ' T' + S(n).tier + ' cool T' + S(n).tierCool).join(', '));
  const cool = E.analyseProfile(Object.assign({}, D.kp, { undertone: 'cool' }));
  chk('and a cool result takes them away from the face, as marked', warm.every(n => E.scoreColour(D.colours.find(c => c.name === n).hex, cool).tier > 2));
}

// ---- 1.24: warm or cool from the eyes, weighed by its confidence; a daylight comparison settles it ----
{
  const chk = (name, ok, why) => { count++; if (!ok) { fails++; console.log('✗', name, why ? '\n   ' + why : ''); } else if (process.env.VERBOSE) console.log('✓', name); };
  const lc = (L, C, h) => { const r = h * Math.PI / 180; return window.VC.labToHex([L, C * Math.cos(r), C * Math.sin(r)]); };
  const EYE = n => D.features.eyes.find(e => e.id === n).hex;
  // a light face set by name or hand (so the eyes are trusted as entered); u: a daylight comparison recorded
  const pr = (eyes, extra, u) => E.analyseProfile(Object.assign({ samples: { white: null, skin: lc(78, 18, 57), hair: '#5a4636', eyes: eyes }, manual: { skin: true, hair: true, eyes: true }, useWhite: true, hairStyle: 'short', season: 'winter' }, extra || {}, u ? { undertone: u } : {}));
  const cls = id => E.analyseProfile(Object.assign({}, D.demo, { samples: Object.assign({}, D.demo.samples, { eyes: EYE(id) }), manual: Object.assign({}, D.demo.manual, { eyes: true }), eyeName: null })).eyeClass;
  chk('eyes: every named colour falls where the experiments put it (blue and grey light, brown dark, the rest between)',
    ['blue', 'greyblue', 'grey'].every(i => cls(i) === 'light') && ['brown', 'darkbrown'].every(i => cls(i) === 'dark') && ['green', 'hazel', 'amber', 'lightbrown'].every(i => cls(i) === 'between'),
    D.features.eyes.map(e => e.id + ' ' + cls(e.id)).join(', '));
  const low = pr(EYE('hazel')), med = pr(EYE('blue')), dark = pr(EYE('darkbrown'));
  const cool = pr(EYE('blue'), {}, 'cool'), warm = pr(EYE('blue'), {}, 'warm'), neu = pr(EYE('blue'), {}, 'neutral');
  chk('light eyes give a cool lean, dark eyes a warm one, both at medium confidence; eyes in between give none',
    med.tempLevel === 'cool' && med.confidence === 'medium' && dark.tempLevel === 'warm' && dark.confidence === 'medium' && low.lean === 0 && low.confidence === 'low',
    [med, dark, low].map(a => a.eyeClass + ' ' + a.tempLevel + ' ' + a.confidence).join(' / '));
  chk('the skin\'s hue no longer sets the lean: pink and golden skin with the same eyes lean alike',
    pr(EYE('blue'), { samples: { white: null, skin: lc(78, 18, 50), hair: '#5a4636', eyes: EYE('blue') } }).lean === pr(EYE('blue'), { samples: { white: null, skin: lc(78, 18, 64), hair: '#5a4636', eyes: EYE('blue') } }).lean);
  chk('skin darker than the faces tested: the eyes give no lean', pr(EYE('darkbrown'), { samples: { white: null, skin: lc(42, 22, 57), hair: '#1a1412', eyes: EYE('darkbrown') } }).confidence === 'low');
  const photo = w => E.analyseProfile({ samples: { white: w, skin: lc(78, 18, 57), hair: '#5a4636', eyes: EYE('blue') }, manual: { skin: true, hair: true }, useWhite: true, hairStyle: 'short', season: 'winter' });
  chk('eyes from a photo give no lean until a name is confirmed (1.25: a hazel iris read as dark brown), with or without white paper',
    photo(null).confidence === 'low' && photo('#f2f2f2').confidence === 'low' && photo('#f2f2f2').eyeClass === 'unconfirmed' && photo('#f2f2f2').eyeGuess === 'blue');
  const named = (w, id) => E.analyseProfile({ samples: { white: w, skin: lc(78, 18, 57), hair: '#5a4636', eyes: EYE('darkbrown') }, manual: { skin: true, hair: true }, useWhite: true, hairStyle: 'short', season: 'winter', eyeName: id });
  chk('a confirmed name counts, whatever the photo read: a dark-brown sample confirmed as hazel gives no lean, as grey a cool one',
    named('#f2f2f2', 'hazel').eyeClass === 'between' && named('#f2f2f2', 'hazel').confidence === 'low' && named(null, 'grey').tempLevel === 'cool' && named(null, 'grey').confidence === 'medium');
  chk('the photo\'s sample still sets the iris step to the skin after the name is confirmed', Math.abs(named(null, 'grey').lab.eyes[0] - window.VC.hexToLab(EYE('darkbrown'))[0]) < 0.5);
  chk('an unknown eye name is ignored', named(null, 'violet').eyeClass === 'unconfirmed');
  chk('a confirmation left over from another sample does not override eyes set by hand (the demo\'s grey-blue, then dark brown typed in)',
    E.analyseProfile({ samples: { white: null, skin: lc(78, 18, 57), hair: '#5a4636', eyes: EYE('darkbrown') }, manual: { skin: true, hair: true, eyes: true }, useWhite: true, hairStyle: 'short', season: 'winter', eyeName: 'greyblue' }).eyeClass === 'dark');
  const temp = (h, a) => E.scoreColour(h, a).rules.find(r => r.id === 'temp');
  const gold = D.colours.find(c => c.name === 'Gold').hex;   // a gold tie, darker than this face's skin
  chk('low confidence: temperature counts for nothing (the rule scores 1, and says why)', temp(gold, low).score === 1 && /does not count/.test(temp(gold, low).text), JSON.stringify(temp(gold, low)));
  chk('medium confidence: temperature counts half, and says it comes from the eyes', Math.abs((1 - temp(gold, med).score) - 0.5 * (1 - temp(gold, med).full)) < 1e-9 && /from your eyes/.test(temp(gold, med).text));
  chk('unconfirmed, temperature does not cap the tier: the gold tie stays at the face', E.scoreColour(gold, low).tier <= 2 && E.scoreColour(gold, med).tier <= 2);
  chk('unconfirmed: the gold tie is marked to check in daylight, with the tier it would drop to', E.scoreColour(gold, med).checkDaylight && E.scoreColour(gold, med).tierConfirmed > E.scoreColour(gold, med).tier);
  chk('confirmed cool: the mark goes, the tier is the one it was marked to drop to', !E.scoreColour(gold, cool).checkDaylight && E.scoreColour(gold, cool).tier === E.scoreColour(gold, med).tierConfirmed);
  const clear = E.PARAMS.clearLean;
  chk('confirmed cool on a cool reading: a clear lean', cool.confidence === 'confirmed' && cool.lean === -clear && cool.undertone === 'cool', cool.lean);
  chk('confirmed warm against a cool reading: a clear warm lean, the reading kept beside it', warm.tempLevel === 'warm' && warm.lean === clear && warm.tempRead === 'cool' && warm.leanRead === med.leanRead);
  chk('confirmed neutral: lean 0', neu.tempLevel === 'neutral' && neu.lean === 0);
  // 1.26: gold is a colour, not a base (engine.js, freeColour), so it suits the face as the one deliberate colour
  chk('confirmed warm: the gold tie suits the face, as the one deliberate colour', E.scoreColour(gold, warm).tier === 2 && !E.freeColour(gold), E.scoreColour(gold, warm).tier);
  chk('an unknown comparison result is ignored', pr(EYE('blue'), {}, 'blue').confidence === 'medium');
  chk('no colour is marked once confirmed', D.colours.every(c => !E.scoreColour(c.hex, cool).checkDaylight));
  chk('a mark is only ever at the face, and only for a drop', D.colours.every(c => { const s = E.scoreColour(c.hex, med); return !s.checkDaylight || (s.tier <= 2 && s.tierConfirmed > s.tier); }));
  chk('confirming never lifts a colour: the tier marked is the floor', D.colours.every(c => E.scoreColour(c.hex, cool).tier >= E.scoreColour(c.hex, med).tier));
  const sm = a => E.summary(a).tests.some(t => t.undertone);
  chk('the summary offers the warm-or-cool comparison while it would move a colour, and not once recorded', sm(med) && !sm(cool) && !sm(neu));
  chk('the comparison it offers is fair: two pieces of the same depth (navy and chocolate within 10 L*)', E.summary(med).tests.filter(t => t.undertone).every(t => Math.abs(window.VC.hexToLab(t.pair[0])[0] - window.VC.hexToLab(t.pair[1])[0]) < 10 && !/camel/i.test(t.title)));
  // the metal and the frames are judged against the lean too, so they are weighed the same way
  const gw = W(base({}), { watch: { on: true, metal: 'gold', size: 38, strap: 'bracelet' } });
  const metal = a => E.checkOutfit(gw, a).find(c => c.id === 'metal');
  chk('gold watch, no lean (eyes between light and dark): nothing held against it', metal(low).score === 1, JSON.stringify(metal(low)));
  chk('gold watch, light eyes: a note at half weight, never a failure', metal(med).score === 0.75 && /counts half/.test(metal(med).text), JSON.stringify(metal(med)));
  chk('gold watch, confirmed cool: a failure, with no confidence clause', metal(cool).score === 0.45 && !/daylight/.test(metal(cool).text), JSON.stringify(metal(cool)));
  chk('gold watch, confirmed warm: one metal, nothing against it', metal(warm).score === 1 && !/not held/.test(metal(warm).text));
  const fr = W(base({ scarf: P('#c19a6b', 'scarf', 'cashmere') }), { glasses: { on: true, frame: 'gold' } });
  const gl = a => E.checkOutfit(fr, a).find(c => c.id === 'glasses');
  chk('gold frames and a warm scarf: noted once confirmed cool, not at low or medium confidence', gl(cool) && gl(cool).score === 0.8 && !gl(low) && !gl(med));
  // vividness starts from the eyes and hair, inside the moderate band; the photo's mean chroma no longer sets it
  const S = E.PARAMS.chromaStart;
  chk('vividness: light eyes start softer, dark eyes more vivid, both moderate',
    med.chroma === S.light && dark.chroma === S.dark && low.chroma === S.between && [med, dark, low].every(a => a.chromaLevel === 'moderate'), [med, dark, low].map(a => a.chroma).join(' '));
  chk('vividness: dark hair adds a little, light or grey hair takes a little',
    pr(EYE('blue'), { samples: { white: null, skin: lc(78, 18, 57), hair: '#1a1412', eyes: EYE('blue') } }).chroma === S.light + E.PARAMS.chromaHair &&
    pr(EYE('blue'), { samples: { white: null, skin: lc(78, 18, 57), hair: lc(70, 20, 80), eyes: EYE('blue') } }).chroma === S.light - E.PARAMS.chromaHair);
  chk('vividness: on skin darker than the faces tested, the eyes do not move it', E.analyseProfile({ samples: { white: null, skin: lc(42, 22, 57), hair: lc(40, 15, 60), eyes: EYE('darkbrown') }, manual: { skin: true, hair: true, eyes: true }, useWhite: true, hairStyle: 'short', season: 'winter' }).chroma === S.between);
  chk('vividness: a vivid photo no longer makes the colouring clear', E.analyseProfile({ samples: { white: '#f2f2f2', skin: lc(74, 35, 57), hair: lc(30, 30, 60), eyes: lc(40, 30, 60) }, manual: {}, useWhite: true, hairStyle: 'short', season: 'winter' }).chromaLevel === 'moderate');
  // white on fair skin: the white exception holds for the contrast rule too (1.23), so a white shirt stays at the face
  const fairLch = (L, C, h) => { const r = h * Math.PI / 180; return window.VC.labToHex([L, C * Math.cos(r), C * Math.sin(r)]); };
  const fair = E.analyseProfile({ samples: { white: null, skin: fairLch(86.5, 14, 57), hair: fairLch(13, 7, 52), eyes: '#7d8f66' }, manual: { skin: true, hair: true, eyes: true }, useWhite: true, hairStyle: 'none', season: 'winter' });
  const wt = E.scoreColour('#f7f6f2', fair), wc = wt.rules.find(r => r.id === 'contrast');
  // 1.26: within 15 of very fair skin, white is tier 2 (beside a darker layer); 15 or more above the skin, tier 1
  const wm = wt.rules.find(r => r.id === 'merge');
  chk('white on very fair skin (within 15): tier 2, its closeness a note, never a failure', wt.tier === 2 && wc.score === 1 && wm && wm.score === E.PARAMS.whiteMergeFloor && /still frames the face/.test(wm.text), wt.tier + ' ' + wc.score);
  const fair81 = E.analyseProfile({ samples: { white: null, skin: fairLch(81, 18, 57), hair: fairLch(13, 7, 52), eyes: '#7d8f66' }, manual: { skin: true, hair: true, eyes: true }, useWhite: true, hairStyle: 'none', season: 'winter' });
  chk('white 15 or more above fair skin with dark brows (high contrast): tier 1, the classic shirt (Flusser p. 123)', E.scoreColour('#f7f6f2', fair81).tier === 1 && fair81.contrastLevel === 'high', E.scoreColour('#f7f6f2', fair81).tier);
  const lg = E.scoreColour('#d4d6d9', fair);
  chk('a light grey as close to the same skin is no white: no exception for it', lg.tier > 2 && !/still frames the face/.test(lg.rules.find(r => r.id === 'contrast').text));
  // 1.23: an outfit whose colours all lie closer together than the face's own minimum step is flat in any
  // layering, for every face: the two tonal combinations reported on a face of about 34 are noted, not failed
  { const lc = (L, C, h) => { const r = h * Math.PI / 180; return window.VC.labToHex([L, C * Math.cos(r), C * Math.sin(r)]); };
    const nameOf = h => { const c = D.colours.find(x => x.hex.toLowerCase() === h.toLowerCase()); return c ? c.name : h; };
    const hx = n => D.colours.find(c => c.name === n).hex, ST = window.VSTUDY;
    const mid34 = E.analyseProfile({ samples: { white: null, skin: lc(86.5, 14, 57), hair: lc(43.5, 22, 60), eyes: '#7d8f66' }, manual: { skin: true, hair: true, eyes: true }, named: {}, useWhite: true, hairStyle: 'none', season: 'winter', undertone: 'cool' });
    const v = (f, ac, b, a) => ST.comboVerdict({ face: hx(f), accent: hx(ac), below: hx(b) }, a || mid34, nameOf);
    chk('flat: on a medium face (contrast about 34), taupe, mid grey and greige is noted as flat, not passed', Math.abs(mid34.contrast - 34) < 2 && v('Taupe', 'Mid grey', 'Greige').st === 'meh' && /Flat:/.test(v('Taupe', 'Mid grey', 'Greige').why), mid34.contrast + ' ' + JSON.stringify(v('Taupe', 'Mid grey', 'Greige')));
    chk('flat: taupe, mushroom and mid grey likewise', v('Taupe', 'Mushroom', 'Mid grey').st === 'meh');
    chk('flat: taupe with navy and mid grey is not flat', v('Taupe', 'Navy', 'Mid grey').st === 'ok', JSON.stringify(v('Taupe', 'Navy', 'Mid grey')));
    const muted = E.analyseProfile({ samples: { white: null, skin: lc(70, 16, 55), hair: lc(58, 14, 60), eyes: '#7d8f66' }, manual: { skin: true, hair: true, eyes: true }, named: {}, useWhite: true, hairStyle: 'none', season: 'winter', undertone: 'cool' });
    // the floor follows the face: a soft tonal outfit (taupe, mushroom, greige: 16 apart) suits a muted face and is flat on a medium one
    chk('flat: the floor follows the face: a soft tonal outfit passes on a muted face and is flat on a medium one', muted.contrastLevel === 'low' && !/Flat:/.test(v('Taupe', 'Mushroom', 'Greige', muted).why) && /Flat:/.test(v('Taupe', 'Mushroom', 'Greige').why), muted.contrast + ' ' + JSON.stringify(v('Taupe', 'Mushroom', 'Greige', muted)));
    chk('flat: even a muted face is not served by an outfit flatter than its own features (taupe, mid grey, greige: 5 apart)', /Flat:/.test(v('Taupe', 'Mid grey', 'Greige', muted).why));
    // the study speaks of the places the user chose, not of garments; and the skin caveat is said once, above its lists
    const w = ST.comboVerdict({ face: hx('Oatmeal'), accent: hx('Stone') }, mid34, nameOf).why;
    chk('study: notes name the places (near the face, as the accent), not a shirt or a scarf', /as the accent/.test(w) && !/ scarf| shirt/.test(w), w);
    chk('study: no "ΔE" in what the user reads', !/ΔE/.test(w), w);
    const hand = ST.comboVerdict({ face: hx('Cream') }, mid34, nameOf).why + ST.judgePair({ face: hx('Cream'), below: hx('Navy') }, mid34, nameOf, ST.newCache()).why;
    chk('study: the hand-entered skin caveat is not repeated in each note', !/entered by hand/.test(hand), hand);
  }
  // a reason is read from the rule's own flag, not its wording: rewording a sentence cannot change a reason
  { const under = D.colours.find(c => { const r = E.scoreColour(c.hex, aW).rules.find(x => x.id === 'contrast'); return r.side === 'under' && r.score < 0.7; });
    const lc2 = (L, C, h) => { const r = h * Math.PI / 180; return window.VC.labToHex([L, C * Math.cos(r), C * Math.sin(r)]); };
    const soft = E.analyseProfile({ samples: { white: null, skin: lc2(72, 16, 55), hair: lc2(62, 14, 60), eyes: '#7d8f66' }, manual: { skin: true, hair: true, eyes: true }, named: {}, useWhite: true, hairStyle: 'none', season: 'winter' });
    const overC = D.colours.find(c => { const r = E.scoreColour(c.hex, soft).rules.find(x => x.id === 'contrast'); return r.side === 'over' && r.score < 0.7; });
    const over = overC && { hex: overC.hex, name: overC.name };
    chk('reasons: a colour too close to the skin is said to have too little separation, a heavy one too much contrast',
      under && over && E.skinReasons(under.hex, aW).some(t => /too little light-dark separation/.test(t)) && !E.skinReasons(under.hex, aW).some(t => /heavier/.test(t)) && E.skinReasons(over.hex, soft).some(t => /heavier than the contrast/.test(t)),
      (under && under.name) + ' / ' + (over && over.name)); }
  // 1.23: the two daylight tests that join navy against camel
  { const kp = x => E.analyseProfile(Object.assign({ samples: { white: '#c5d6e9', skin: '#bb8b7a', hair: '#4e3c3a', eyes: '#342c25' }, manual: {}, named: {}, useWhite: true, hairStyle: 'none', redness: 'some', underEye: 'deep', undertone: 'cool', season: 'winter' }, x || {}));
    const a0 = kp(), soft = kp({ clarity: 'soft' }), clear = kp({ clarity: 'clear' }), mid = kp({ clarity: 'neither' }), blends = kp({ paleTest: 'blends' }), holds = kp({ paleTest: 'holds' });
    const T = (n, a) => E.scoreColour(D.colours.find(c => c.name === n).hex, a);
    chk('clarity: soft caps the colouring at muted, clear lifts it to clear, in between keeps it moderate; the photo\'s reading is kept beside it',
      soft.chroma <= E.PARAMS.chromaMuted && soft.chromaLevel === 'muted' && clear.chroma >= E.PARAMS.chromaClear && clear.chromaLevel === 'clear' && mid.chromaLevel === 'moderate' && soft.chromaRead === a0.chromaRead);
    // since 1.26 a vivid colour is tier 2 at most, and since 1.28 (an allowance of 25) the most vivid are tier 4 already,
    // so the test moves the next ones (royal blue on the demo)
    const dm = E.analyseProfile(D.demo), dmSoft = E.analyseProfile(Object.assign({}, D.demo, { clarity: 'soft' })), TD = (n, a) => E.scoreColour(D.colours.find(c => c.name === n).hex, a);
    chk('clarity: not done, royal blue is marked with the tier a soft answer gives it; soft gives it that tier and the mark goes',
      TD('Royal blue', dm).checkClarity && TD('Royal blue', dmSoft).tier === TD('Royal blue', dm).tierSoft && !TD('Royal blue', dmSoft).checkClarity, TD('Royal blue', dm).tier + ' ' + TD('Royal blue', dm).tierSoft + ' ' + TD('Royal blue', dmSoft).tier);
    chk('clarity: a clear answer never moves a colour away from the face', D.colours.every(c => T(c.name, clear).tier <= T(c.name, a0).tier));
    const pr = E.paleProbe(a0);
    chk('pale: the test colour is a neutral at the skin\'s own lightness', pr && Math.abs(window.VC.hexToLab(pr.hex)[0] - a0.lab.skin[0]) < a0.band[0], JSON.stringify(pr));
    chk('pale: "it blends" moves the colours told from the skin by hue alone away from the face, as marked; "it holds" changes nothing',
      T('Greige', a0).checkPale && T('Greige', blends).tier === T('Greige', a0).tierPale && T('Greige', blends).tier > 2 && D.colours.every(c => T(c.name, holds).tier === T(c.name, a0).tier));
    chk('pale: "it blends" leaves colours separated by lightness alone (navy, light blue, white) where they were', ['Navy', 'Light blue', 'White', 'Charcoal'].every(n => T(n, blends).tier === T(n, a0).tier));
    chk('pale: once recorded, no colour is marked for it', D.colours.every(c => !T(c.name, blends).checkPale && !T(c.name, holds).checkPale));
    chk('summary: a test is listed until recorded, and only while it would move a colour', E.summary(dm).tests.some(t => t.record === 'clarity') && !E.summary(dmSoft).tests.some(t => t.record === 'clarity') && E.summary(a0).tests.some(t => t.record === 'clarity') === D.colours.some(c => E.scoreColour(c.hex, a0).checkClarity) && E.summary(a0).tests.some(t => t.record === 'paleTest') && !E.summary(blends).tests.some(t => t.record === 'paleTest'));
  }
  // the temperature words follow the score: a colour that lowers it is never called neutral
  chk('temperature: no colour that pulls against the colouring is called temperature-neutral', D.colours.every(c => !/temperature-neutral colour against/.test(E.scoreColour(c.hex, aW).rules.find(r => r.id === 'temp').text)));
  const conf = se => E.analyseProfile(E.seasonProfile(Object.assign({}, D.demo, { season: se }), se)).confidence;
  chk('the lean comes from the eyes, so it is the same in every season', conf('winter') === 'medium' && conf('summer') === 'medium' && conf('autumn') === 'medium', ['winter', 'summer', 'autumn'].map(conf).join(' '));
  chk('the daylight test settles the undertone in every season', E.analyseProfile(Object.assign(E.seasonProfile(Object.assign({}, D.demo, { undertone: 'warm' }), 'summer'))).confidence === 'confirmed');
}

// ---- 1.14.1: the review of 1.14 ----
{
  const chk = (name, ok) => { count++; if (!ok) { fails++; console.log('✗', name); } else if (process.env.VERBOSE) console.log('✓', name); };
  const skin = { white:null, skin:'#7f4a3e', hair:'#1a1412', eyes:'#2a1c14' };
  const low = E.analyseProfile({ samples: Object.assign({}, skin, { white: '#f2f2f2' }), manual: {}, useWhite: true, hairStyle: 'none', season: 'winter', undertone: 'cool' });   // measured since 1.16: a typed skin makes every clash a note; confirmed since 1.23, so temperature can cap a tier
  // a failing face check with one temperature-only piece: that piece is marked, the "is a note" sentence is not added
  const mixed = E.checkOutfit(base({shirt:P('#7a5a48','shirt','poplin'), tie:P('#d0bc87','tie','repsilk')}), low).find(c => c.id === 'face');
  chk('mixed clash: fails, marks the temperature-only piece, no "is a note" sentence', mixed && mixed.score === 0.3 && /temperature only, a note on its own/.test(mixed.text) && !/check it in daylight/.test(mixed.text));
  // temperature that tips a colour already weaker on another rule is not "temperature alone"
  const raph = E.analyseProfile({ samples: { white:null, skin:'#b88f78', hair:'#2a2018', eyes:'#3b2618' }, manual: { skin:true, hair:true, eyes:true }, useWhite:true, hairStyle:'short', season:'winter', undertone:'cool' });
  // the lean pinned at a moderate cool, where merging is weaker than temperature for this orange (a clear lean makes temperature the weakest)
  const orange = E.scoreColour('#c76b2f', Object.assign({}, raph, { lean: -0.5 }));
  // 1.26: with the 15 separation this orange stays at the face (tier 2) at a moderate lean; at a clear lean it
  // leaves it, and then temperature is its weakest rule, so that is temperature alone
  const orange8 = E.scoreColour('#c76b2f', Object.assign({}, raph, { lean: -0.8 }));
  const mOf = s => s.rules.find(r => r.id === 'merge').score, tOf = s => s.rules.find(r => r.id === 'temp').score;
  chk('a colour weaker on merge than on temperature is not temperature-only', mOf(orange) < tOf(orange) && orange.tempOnly === false && tOf(orange8) < mOf(orange8) && orange8.tier > 2 && orange8.tempOnly === true);
  const gold = E.scoreColour('#d0bc87', low);
  chk('a gold tie against a cool reading is temperature-only', gold.tier > 2 && gold.tempOnly === true);
  // suede is leather: exempt from the near match with the trousers, like calf (a decision, 1.14.1)
  T('brown suede loafers with brown corduroy trousers: no near match', base({trousers:P('#5a3e2b','trousers','corduroy'),shoes:P('#5e412c','loafer','suede'),socks:P('#5a3e2b','socks')}), [[/^near:/,false]]);
  // the chart judges the light-dark step on the same pair as the Dresser
  const C = window.VCHART;
  const pair = (o) => { const has = k => !!o[k], Lk = k => window.VC.hexToLab(o[k])[0]; return E.stepOver(has, Lk); };
  const o1 = { shirt:'#8a8a8a', jacket:'#2a2a2e', tie:'#f4f4f2', trousers:'#8e9196', shoes:'#4a3326' };   // dark jacket, mid shirt, white tie
  const o2 = { shirt:'#f4f4f2', scarf:'#e8e8e8', jacket:'#2a2a2e', trousers:'#8e9196', shoes:'#4a3326' };  // white scarf over a white shirt, dark jacket
  chk('step pair: the jacket, not the tie', pair(o1) === 'jacket');
  chk('step pair: a scarf gives way to the jacket beside it', pair(o2) === 'jacket');
  [o1, o2].forEach((o, i) => {
    const r = C.build({ analysis: aW, outfit: o, skin: D.demo.samples.skin, names: {}, kinds: {} });
    const t = r.label;
    chk('chart ' + (i + 1) + ': the bracket names the shirt (next to the neck) and the jacket', /next to the neck against jacket/i.test(t) && !/against tie|tie against/i.test(t) && !/against scarf|scarf against/i.test(t));
  });
}

// ---- 1.15: Flusser's rules (Dressing the Man): patterns by what is seen, contrast, build, squares, echo ----
{
  const chk = (name, ok, why) => { count++; if (!ok) { fails++; console.log('✗', name, why ? '\n   ' + why : ''); } else if (process.env.VERBOSE) console.log('✓', name); };
  const VP = window.VPAT, VC = window.VC, O = null;
  const prof = (skin, hair, eyes, style) => E.analyseProfile({ samples: { white: null, skin, hair, eyes }, manual: { skin: true, hair: true, eyes: true }, useWhite: true, hairStyle: style || 'short', season: 'winter' });
  const low = prof('#e8c4a8', '#c8a878', '#7a8a6a'), high = prof('#f0d0bc', '#1a1412', '#2a1c14');
  const ids = (cs, id) => cs.filter(c => c.id === id);
  const notes = (cs, id) => cs.filter(c => c.id === id && c.score < 0.85);
  const txt = cs => cs.filter(c => c.score < 0.85).map(c => c.id + ' ' + c.score + ': ' + c.text.slice(0, 120)).join('\n   ');

  // the share of the second colour
  const f0 = VP.mean('#f7e8d8', { type: 'foulard', hex2: '#6b3a24' }), f5 = VP.mean('#f7e8d8', { type: 'foulard', hex2: '#6b3a24', cover: 0.5 });
  chk('share: a half-and-half foulard adds up darker than the usual one', VC.hexToLab(f5)[0] < VC.hexToLab(f0)[0] - 15);
  chk('share: kept by norm, rounded', VP.norm({ type: 'foulard', hex2: '#6b3a24', cover: 0.333 }).cover === 0.33);
  chk('share: out of range or nonsense is dropped', VP.norm({ type: 'foulard', cover: 0.99 }).cover === undefined && VP.norm({ type: 'foulard', cover: 'x' }).cover === undefined && VP.norm({ type: 'foulard', cover: 0.01 }).cover === undefined);
  chk('share: the default is the drawing\'s', VP.coverOf({ type: 'gingham' }) === VP.byId.gingham.cover && VP.coverOf({ type: 'solid' }) === 0);
  chk('checks on neckwear: gingham and tattersall for ties, bow ties and cravats, in silk twill and wool', ['tie', 'bowtie', 'cravat'].every(k => G.byKey.tie.kinds.find(x => x.id === k).pats.indexOf('gingham') >= 0) && G.patOK('silktwill', 'tattersall') && G.patOK('woolchallis', 'gingham'));

  // a pattern that reads at 3 m is judged by its main colours
  const grid = P('#fbe6d6', 'cravat', 'silktwill', { pat: { type: 'gingham', scale: 1.2, hex2: '#7a4a32', cover: 0.5 } });
  const lk = E.look(grid);
  chk('seen colours: a half-and-half grid that reads at 3 m shows both its colours', lk.visible && E.seenColours(lk).length === 2);
  const thin = E.look(P('#1d2a44', 'tie', 'silktwill', { pat: { type: 'foulard', scale: 1.5, hex2: '#f7f6f2' } }));
  chk('seen colours: a navy foulard with small white motifs is seen as its navy ground', E.seenColours(thin).length === 1 && E.seenColours(thin)[0] === '#1d2a44');
  const tex = E.look(P('#1d2a44', 'jacket', 'worsted', { pat: { type: 'birdseye', scale: 0.3, hex2: '#3a4a64' } }));
  chk('seen colours: a pattern that reads as texture is its average', !tex.visible && E.seenColours(tex)[0] === tex.mean);
  const cream = base({ shirt: P('#ede4d6', 'shirt', 'poplin'), tie: grid });
  chk('tie against shirt: a cream-and-rust grid stands clear of a cream shirt by its rust', !notes(E.checkOutfit(cream, aW), 'tie').length, txt(E.checkOutfit(cream, aW)));
  const creamAvg = base({ shirt: P('#ede4d6', 'shirt', 'poplin'), tie: P('#fbe6d6', 'cravat', 'silktwill', { pat: { type: 'foulard', scale: 1.2, hex2: '#7a4a32' } }) });
  chk('tie against shirt: a sparse foulard on the same cream ground still merges with the shirt', notes(E.checkOutfit(creamAvg, aW), 'tie').length === 1);

  // temperature alone never fails
  const kyle = E.analyseProfile({ samples: { white: '#f2f2f2', skin: '#7f4a3e', hair: '#1a1412', eyes: '#2a1c14' }, manual: {}, useWhite: true, hairStyle: 'short', season: 'winter', undertone: 'cool' });
  const goldTie = base({ shirt: P('#f7f6f2', 'shirt', 'poplin'), tie: P('#d0bc87', 'tie', 'repsilk') });
  const fg = E.checkOutfit(goldTie, kyle).find(c => c.id === 'face');
  chk('temperature alone: a note with a measured skin too', fg && fg.score === 0.6 && /temperature alone is a note/.test(fg.text), fg && fg.text);

  // the outfit's contrast against the face's
  const stark = base({ jacket: P('#161616', 'jacket', 'worsted'), shirt: P('#f7f6f2', 'shirt', 'poplin'), trousers: P('#161616', 'trousers', 'worsted') });
  const cs1 = E.checkOutfit(stark, low);
  chk('outfit contrast: black and white on a muted face is noted (or the collar step says it)', notes(cs1, 'ocontrast').length === 1 || notes(cs1, 'step').length === 1, txt(cs1));
  const soft = base({ jacket: P('#8a7a68', 'jacket', 'linen'), shirt: P('#cdbfa8', 'shirt', 'poplin'), trousers: P('#a89880', 'trousers', 'cotton') });
  chk('outfit contrast: soft tones on a muted face are fine', !notes(E.checkOutfit(soft, low), 'ocontrast').length);
  const tonal = base({ jacket: null, shirt: P('#8e8a84', 'polo', 'pique'), trousers: P('#7f7b75', 'trousers', 'cotton'), socks: P('#7f7b75', 'socks'), shoes: P('#6a6058', 'loafer', 'suede') });
  const cs2 = E.checkOutfit(tonal, high);
  chk('outfit contrast: a tonal outfit with one layer on a high-contrast face is noted', notes(cs2, 'ocontrast').length === 1, txt(cs2));
  // 1.23: across the medium band the floor and the ceiling move with the face instead of jumping at its edges
  const OR = E.kit.outfitRange, at = c => OR({ contrast: c }, c * E.PARAMS.bandHiFactor + E.PARAMS.bandHiAdd);
  chk('outfit contrast: a low face has its ceiling and no floor; a high face the high band as its floor and no ceiling', at(20)[0] === 0 && at(20)[1] === 20 * 1.5 + 15 && at(50)[0] === E.PARAMS.contrastHigh && at(50)[1] === 100);
  chk('outfit contrast: no jump at either edge of the medium band', [E.PARAMS.contrastMedium, E.PARAMS.contrastHigh].every(c => Math.abs(at(c - 0.01)[0] - at(c + 0.01)[0]) < 0.1 && Math.abs(at(c - 0.01)[1] - at(c + 0.01)[1]) < 0.2));
  const mid = (E.PARAMS.contrastMedium + E.PARAMS.contrastHigh) / 2;
  chk('outfit contrast: the middle of the medium band asks for neither (Flusser: a medium face has the most latitude)', at(mid)[0] === 0 && at(mid)[1] === 100);
  chk('outfit contrast: towards the high end the floor only rises; towards the low end the ceiling only falls', [36, 39, 42, 44].every((c, i, l) => i === 0 || at(c)[0] > at(l[i - 1])[0]) && [34, 31, 28, 26].every((c, i, l) => i === 0 || at(c)[1] < at(l[i - 1])[1]));
  chk('outfit contrast: on the medium demo face, stark black and white is not too much, and a tonal grey outfit is noted as flat', aW.contrastLevel === 'medium' && !notes(E.checkOutfit(stark, aW), 'ocontrast').length && notes(E.checkOutfit(tonal, aW), 'ocontrast').length === 1, txt(E.checkOutfit(tonal, aW)));
  // the Palette's study says nothing of what is layered at the collar, so its accent is not the collar's frame
  const st2 = (face, acc) => E.checkOutfit({ study: true, shirt: { hex: face, name: face, kind: 'shirt', pat: { type: 'solid' } }, scarf: { hex: acc, name: acc, kind: 'scarf', pat: { type: 'solid' } } }, aW);
  chk('study: a navy piece with a petrol accent is not a flat frame (no collar step judged)', !st2('#1d2a44', '#1f4e5f').some(c => c.id === 'step'));
  chk('Dresser: a navy jacket over a navy shirt is still a flat frame', E.checkOutfit(base({ shirt: P('#1d2a44', 'shirt', 'poplin') }), aW).some(c => c.id === 'step' && c.score < 0.5));
  const boldTie = base({ tie: P('#161616', 'tie', 'repsilk', { pat: { type: 'repp', scale: 2.2, hex2: '#f7f6f2', cover: 0.5 } }) });
  chk('pattern contrast (existing rule): a bold black-and-white tie on a muted face is noted once', notes(E.checkOutfit(boldTie, low), 'pcontrast').length === 1);

  // top and trousers, by build
  const close = base({ jacket: P(col('Charcoal'), 'jacket', 'flannel'), trousers: P('#55575b', 'trousers', 'flannel') });
  const csA = E.checkOutfit(close, aW);
  chk('halves: close in lightness, no height known: a note about you that never counts', ids(csA, 'halves').length === 1 && E.kindOf(ids(csA, 'halves')[0]) === 'context' && !ids(csA, 'blur').length, txt(csA));
  const withH = h => Object.assign({}, close, { propOn: true, m: { height: h }, body: {} });
  chk('halves: the verdict does not change with or without that note', E.verdict(csA).title === E.verdict(csA.filter(c => c.id !== 'halves')).title);
  chk('halves: a tall frame gets a note to break the line', notes(E.checkOutfit(withH(190), aW), 'phalves').length === 1 && !ids(E.checkOutfit(withH(190), aW), 'halves').length);
  chk('halves: a short frame gets a tick', ids(E.checkOutfit(withH(165), aW), 'phalves').some(c => c.score === 1));
  chk('halves: an average frame gets a tick', ids(E.checkOutfit(withH(178), aW), 'phalves').some(c => c.score === 1));
  const strong = Object.assign(base({ jacket: P('#1d2a44', 'blazer', 'hopsack'), trousers: P('#e8e0d0', 'trousers', 'cotton') }), { propOn: true, m: { height: 165 }, body: {} });
  chk('halves: a strong step on a short frame is noted', notes(E.checkOutfit(strong, aW), 'phalves').length === 1);
  const suitO = Object.assign(base({ jacket: P(col('Charcoal'), 'jacket', 'flannel'), trousers: P(col('Charcoal'), 'trousers', 'flannel') }), { propOn: true, m: { height: 190 }, body: {} });
  chk('halves: a suit is one block, not judged', !ids(E.checkOutfit(suitO, aW), 'phalves').length && !ids(E.checkOutfit(suitO, aW), 'halves').length);

  // the pocket square with the tie (Flusser pp. 216-217)
  const sqBase = o => base(Object.assign({ jacket: P('#1d2a44', 'blazer', 'hopsack') }, o));
  const plainPlain = sqBase({ tie: P('#5e1f2c', 'tie', 'grenadine'), square: P('#c8a24a', 'square', 'silktwill') });
  chk('square: a plain square with a plain tie is noted', notes(E.checkOutfit(plainPlain, aW), 'hank').some(c => /patterned tie/.test(c.text)));
  const ground = sqBase({ tie: P('#5e1f2c', 'tie', 'silktwill', { pat: { type: 'foulard', scale: 1.2, hex2: '#c8a24a' } }), square: P('#5f202d', 'square', 'linen') });
  chk('square: a plain square in the tie\'s ground colour is noted', notes(E.checkOutfit(ground, aW), 'hank').some(c => /ground colour/.test(c.text)));
  const goodSq = sqBase({ tie: P('#5e1f2c', 'tie', 'silktwill', { pat: { type: 'foulard', scale: 1.2, hex2: '#c8a24a' } }), square: P('#c8a24a', 'square', 'linen') });
  const csG = E.checkOutfit(goodSq, aW);
  chk('square: a matte square echoing the tie\'s figure, with a silk patterned tie: a tick, no note', ids(csG, 'hank').some(c => c.score === 1) && !notes(csG, 'hank').length, txt(csG));
  const silkSilk = sqBase({ tie: P('#5e1f2c', 'tie', 'silktwill', { pat: { type: 'foulard', scale: 1.2, hex2: '#c8a24a' } }), square: P('#c8a24a', 'square', 'silktwill') });
  chk('square: a silk square with a silk tie is noted for the surface', notes(E.checkOutfit(silkSilk, aW), 'hank').some(c => /lustre/.test(c.text)));
  const woolLinen = sqBase({ tie: P('#5e1f2c', 'tie', 'woolchallis', { pat: { type: 'paisley', scale: 2.5, hex2: '#c8a24a' } }), square: P('#c8a24a', 'square', 'linen') });
  chk('square: a linen square with a wool tie is noted for the surface', notes(E.checkOutfit(woolLinen, aW), 'hank').some(c => /silk square/.test(c.text)));
  const whiteSq = sqBase({ tie: P('#5e1f2c', 'tie', 'grenadine'), square: P('#f7f6f2', 'square', 'linen') });
  chk('square: white linen is exempt from all of it', !ids(E.checkOutfit(whiteSq, aW), 'hank').length);
  const noEcho = sqBase({ tie: P('#5e1f2c', 'tie', 'silktwill', { pat: { type: 'foulard', scale: 1.2, hex2: '#c8a24a' } }), square: P('#2f6b3d', 'square', 'linen') });
  const csN = E.checkOutfit(noEcho, aW);
  chk('square: a square that echoes nothing gets a hint that never changes the verdict', ids(csN, 'hank').some(c => c.score === 0.9) && E.verdict(csN).title === E.verdict(csN.filter(c => c.id !== 'hank')).title);

  // your own colours echoed
  const auburn = prof('#f0cdb8', '#7a3a22', '#5a6a7a');
  const echoTie = base({ tie: P('#7d3b26', 'tie', 'grenadine') });
  chk('echo: a tie in the colour of auburn hair is a tick', ids(E.checkOutfit(echoTie, auburn), 'echo').some(c => c.score === 1 && /hair/.test(c.text)));
  const greyOnly = base({ jacket: P('#3d4045', 'jacket', 'flannel'), shirt: P('#f7f6f2', 'shirt', 'poplin'), tie: P('#8e9196', 'tie', 'grenadine'), trousers: P('#8e9196', 'trousers', 'flannel') });
  const csE = E.checkOutfit(greyOnly, auburn);
  chk('echo: nothing repeated gets a hint that never changes the verdict', ids(csE, 'echo').some(c => c.score === 0.9) && E.verdict(csE).title === E.verdict(csE.filter(c => c.id !== 'echo')).title);
  chk('echo: black hair and dark brown eyes, nothing to echo, no check', !ids(E.checkOutfit(echoTie, high), 'echo').length || ids(E.checkOutfit(echoTie, high), 'echo').every(c => !/hair/.test(c.text)));
}

// ---- 1.16: a skin colour typed in, accents echoing the tie ----
{
  const chk = (name, ok, why) => { count++; if (!ok) { fails++; console.log('✗', name, why ? '\n   ' + why : ''); } else if (process.env.VERBOSE) console.log('✓', name); };
  const samples = { skin: '#ecc9bd', hair: '#3b322c', eyes: '#8a9aa6' };
  const typed = E.analyseProfile({ samples: Object.assign({ white: null }, samples), manual: { skin: true, hair: true, eyes: true }, useWhite: true, hairStyle: 'short', season: 'winter' });
  const measured = E.analyseProfile({ samples: Object.assign({ white: '#f2f2f2' }, samples), manual: {}, useWhite: true, hairStyle: 'short', season: 'winter' });
  const pale = base({ shirt: P('#ead8cc', 'shirt', 'poplin') });   // a shirt very close to this skin
  const fT = E.checkOutfit(pale, typed).find(c => c.id === 'face'), fM = E.checkOutfit(pale, measured).find(c => c.id === 'face');
  // 1.27: the source no longer decides; the range does. 1.28: closeness to the skin alone is a note. This shirt is too
  // close to every skin near the one read: a note both ways, saying why; a clash the range cannot change (too vivid) fails both ways
  chk('a closeness clash that holds across the whole skin range is a note, typed in or measured, and says so', typed.skinFrom === 'words' && measured.skinFrom === 'photo' && fT && fT.score === 0.6 && fM && fM.score === 0.6 && /Close to your skin alone is a note/.test(fT.text), fT && fT.text);
  const tom = base({ shirt: P('#d9472b', 'shirt', 'poplin') }), tT = E.checkOutfit(tom, typed).find(c => c.id === 'face'), tM = E.checkOutfit(tom, measured).find(c => c.id === 'face');
  chk('a clash that is not closeness or temperature and holds across the range fails, typed in or measured (a tomato shirt)', tT && tT.score === 0.3 && tM && tM.score === 0.3, tT && tT.text);
  // greige is too close to this skin as read, but not to a skin a little different: it depends on the exact skin, a note
  const gr = E.checkOutfit(base({ shirt: P('#b6ad9f', 'shirt', 'poplin') }), typed).find(c => c.id === 'face'), gs = E.scoreColour('#b6ad9f', typed);
  chk('a clash that holds only somewhere in the skin range is a note that says so, and the Palette marks it', gs.tier > 2 && gs.tierSkinBest <= 2 && gr && gr.score === 0.6 && /exact skin/.test(gr.text), gr && gr.text);
  chk('a colour at the face that a skin close to this one would lose is marked "depends on your exact skin"', D.colours.some(c => { const x = E.scoreColour(c.hex, typed); return x.tier <= 2 && x.checkSkin && E.dependsOnSkin(x) && !E.dependsOnTest(x); }));
  // a flower close to the tie: no near match; the same colour exactly: a note
  const fl = (h) => base({ jacket: P('#1d2a44', 'blazer', 'hopsack'), tie: P('#c17eac', 'tie', 'grenadine'), boutonniere: P(h, 'flower') });
  const csN = E.checkOutfit(fl('#ce97d2'), aW);
  chk('a flower in a similar shade to the tie is not a near match', !csN.some(c => c.id === 'near' && c.slots.indexOf('boutonniere') >= 0) && !csN.some(c => c.id === 'accentmatch'));
  const csE = E.checkOutfit(fl('#c17eac'), aW);
  chk('a flower in the tie\'s exact colour is a note', csE.some(c => c.id === 'accentmatch' && c.score === 0.8));
  chk('near matches between cloths still fail (navy and midnight)', E.checkOutfit(base({ jacket: P(col('Navy'), 'jacket', 'hopsack'), trousers: P(col('Midnight') || col('Ink'), 'trousers', 'flannel') }), aW).some(c => c.id === 'near'));
}

// ---- 1.16.1: a tie and square cut from one cloth fail (Flusser pp. 216-217); outfit contrast is judged at the face ----
{
  const sq = (cloth) => base({ occasion: 'business', tie: P('#555045', 'tie', 'woolchallis'), square: P('#565243', 'square', cloth) });
  const one = E.checkOutfit(sq('woolchallis'), aW), other = E.checkOutfit(sq('silktwill'), aW);
  count++; if (!one.some(c => c.id === 'sqmatch' && c.score < 0.5)) { fails++; console.log('✗ a tie and square of one cloth, one colour, should fail'); }
  count++; if (other.some(c => c.id === 'sqmatch')) { fails++; console.log('✗ the same colour in another cloth is tone on tone, not an exact match'); }
  // a high-contrast face, a pale top: dark trousers far below no longer count as contrast at the face
  const hi = E.analyseProfile({ samples: { skin: '#e8c8b0', hair: '#1a1410', eyes: '#3a2a20' }, manual: { skin: true, hair: true, eyes: true }, named: {}, hairStyle: 'short', season: 'winter' });
  hi.confidence = 'medium';
  const tonal = base({ shirt: P('#f1f1f1', 'shirt', 'poplin'), jacket: P('#9c9288', 'jacket', 'worsted'), trousers: P('#3d4045', 'trousers', 'worsted') });
  count++; if (hi.contrastLevel !== 'high') { fails++; console.log('✗ the test face should read as high contrast, read ' + hi.contrastLevel); }
  // noted once: by the light-dark step at the collar if it is short, otherwise by the outfit's contrast
  else if (!E.checkOutfit(tonal, hi).some(c => (c.id === 'ocontrast' || c.id === 'step') && c.score < 0.85)) { fails++; console.log('✗ a pale tonal top on a high-contrast face should be noted, whatever the trousers'); }
}

// ---- 1.16.1: the belt, braces and the waistcoat ----
{
  const vest = (acc) => base({ occasion: 'business', mid: P('#3d4045', 'waistcoat', 'worsted'), acc: acc });
  const fl = (o, id) => E.checkOutfit(o, aW).some(c => c.id === id && c.score < 0.5);
  const tst = (name, ok) => { count++; if (!ok) { fails_++; console.log('✗ ' + name); } };
  var fails_ = 0;
  tst('a belt with a waistcoat fails', fl(vest({ buckle: { on: true, metal: 'silver' }, braces: { on: false } }), 'beltvest'));
  tst('braces with a waistcoat pass', !fl(vest({ buckle: { on: false, metal: 'silver' }, braces: { on: true } }), 'beltvest'));
  tst('a belt and braces together fail', fl(base({ acc: { buckle: { on: true, metal: 'silver' }, braces: { on: true } } }), 'beltbraces'));
  tst('a belt without a waistcoat is fine', !fl(base({ acc: { buckle: { on: true, metal: 'silver' }, braces: { on: false } } }), 'beltvest'));
  fails += fails_;
}
// ---- 1.17: the shirt's collar (style, band, contrast colour) ----
{
  const sh = (extra, hex) => P(hex || '#c3d7ee', 'shirt', 'poplin', extra);
  const tie = P('#5e1f2c', 'tie', 'grenadine'), bow = P('#5e1f2c', 'bowtie', 'silktwill'), cravat = P('#5e1f2c', 'cravat', 'silktwill');
  const face = (cls, extra) => base({ shirt: sh(extra), propOn: true, body: { faceClass: cls } });
  const suit = (extra, over) => base(Object.assign({ occasion: 'smart', shirt: sh(extra), jacket: P('#3d4045', 'jacket', 'worsted'), trousers: P('#3d4045', 'trousers', 'worsted') }, over || {}));
  // the default is read exactly as before: no collar rule speaks for a semi-spread self collar
  T('a shirt with no collar recorded: no collar rule fires', base({ tie: tie }), [[/^collar(tie|open|formal|face):/, false]]);
  T('a semi-spread collar open under a jacket: nothing said', base(), [[/^collaropen:/, false]]);
  // against the face (Flusser pp. 124, 126)
  T('a broad face in a cutaway collar: noted', face('broad', { collar: 'cutaway' }), [[/^collarface: Your face is broad/, true]]);
  T('a broad face in a point collar: fine', face('broad', { collar: 'point' }), [[/^collarface:/, false]]);
  T('a long face in a point collar: noted', face('long', { collar: 'point' }), [[/^collarface: Your face is long/, true]]);
  T('a long face in a spread collar: fine', face('long', { collar: 'spread' }), [[/^collarface:/, false]]);
  T('a middle face: the collar is not judged against it', face('middle', { collar: 'cutaway' }), [[/^collarface:/, false]]);
  { const ck = E.checkOutfit(face('broad', {}), aW); count++; if (ck.some(c => c.id === 'collarface') || !ck.some(c => c.id === 'pcollar' && /broad/.test(c.text))) { fails++; console.log('✗ a shirt with no collar chosen gets the advice, not a judgement'); } }
  // open under a jacket (Flusser p. 273)
  T('a camp collar open under a jacket: noted', base({ shirt: sh({ collar: 'camp' }), occasion: 'casual' }), [[/^collaropen: A camp collar/, true]]);
  T('a camp collar with a cravat under a jacket: the cravat fills the neck', base({ shirt: sh({ collar: 'camp' }), tie: cravat, occasion: 'casual' }), [[/^collaropen:/, false], [/^collartie:/, false]]);
  T('a camp collar without a jacket: nothing about the jacket', base({ shirt: sh({ collar: 'camp' }), jacket: null, occasion: 'casual' }), [[/^collaropen:/, false]]);
  // a tie and the collar
  T('a tie with a camp collar fails', base({ shirt: sh({ collar: 'camp' }), tie: tie }), [[/^collartie: A tie with a camp collar/, true]]);
  T('a bow tie with a camp collar fails', base({ shirt: sh({ collar: 'camp' }), tie: bow }), [[/^collartie:/, true]]);
  T('a tab collar worn open fails', base({ shirt: sh({ collar: 'tab' }) }), [[/^collartie: A tab collar worn open/, true]]);
  T('a tab collar with a tie is fine', base({ shirt: sh({ collar: 'tab' }), tie: tie }), [[/^collartie:/, false]]);
  // formality (Gentleman's Gazette)
  T('a button-down with a suit: noted', suit({ collar: 'buttondown' }), [[/^collarformal: A button-down with a suit/, true]]);
  T('a button-down with a blazer and odd trousers: fine', base({ shirt: sh({ collar: 'buttondown' }), jacket: P('#1d2a44', 'blazer', 'hopsack') }), [[/^collarformal:/, false]]);
  T('a button-down at a business occasion: the occasion rule names the collar', suit({ collar: 'buttondown' }, { occasion: 'business', tie: tie }), [[/^occasion: .*button-down shirt/, true], [/^collarformal:/, false]]);
  T('a camp collar with a suit: too casual for it', suit({ collar: 'camp' }), [[/^formal: .*camp shirt/, true]]);
  T('a contrast collar on a casual day: noted', base({ shirt: sh({ collarHex: '#f7f6f2' }), occasion: 'casual' }), [[/^collarformal: A contrast collar/, true]]);
  T('a contrast collar with a tie at business: fine', suit({ collarHex: '#f7f6f2' }, { occasion: 'business', tie: tie }), [[/^collarformal:/, false]]);
  T('a collar colour equal to the body is no contrast collar', base({ shirt: sh({ collarHex: '#c3d7ee' }), occasion: 'casual' }), [[/^collarformal:/, false]]);
}
{
  // a contrast collar is what meets the jacket at the neck: a white collar on a mid-grey body under a
  // mid-grey jacket rescues a flat step, and the step's text names the collar
  const flat = base({ shirt: P('#8e9196', 'shirt', 'poplin'), jacket: P('#8a8d92', 'jacket', 'flannel') });
  const white = base({ shirt: P('#8e9196', 'shirt', 'poplin', { collarHex: '#f7f6f2' }), jacket: P('#8a8d92', 'jacket', 'flannel') });
  const st = o => E.checkOutfit(o, aW).find(c => c.id === 'step');
  count++; if (!(st(flat).score < 0.5 && st(white).score >= 0.85 && /\(#f7f6f2 collar\)/.test(st(white).text))) { fails++; console.log('✗ a white collar sets the step at the neck', st(flat), st(white)); }
  // the skin is checked against the collar as well as the body: a collar in a clashing colour is named
  const bad = base({ shirt: P('#f7f6f2', 'shirt', 'poplin', { collarHex: '#e0218a' }) });   // a vivid magenta: too strong at the face (a gold one was a clash of temperature alone, which since 1.23 needs the daylight test)
  const f = E.checkOutfit(bad, aW).find(c => c.id === 'face');
  count++; if (!(f && f.score < 0.85 && /collar/.test(f.text))) { fails++; console.log('✗ a clashing collar colour is named at the face', f); }
  count++; if (!E.skinClashes(bad, aW).some(x => x.piece === 'shirt collar')) { fails++; console.log('✗ skinClashes lists the collar'); }
  // the formality ceiling: a button-down poplin shirt is smart casual, a camp shirt relaxed
  count++; if (!(G.formality('shirt', { kind: 'shirt', cloth: 'poplin', collar: 'buttondown' }) === 3 && G.formality('shirt', { kind: 'shirt', cloth: 'poplin', collar: 'camp' }) === 2 && G.formality('shirt', { kind: 'shirt', cloth: 'poplin' }) === 5)) { fails++; console.log('✗ the collar formality ceiling'); }
  // what Valet cannot see is said as advice (collarhint), never counted, and only for a chosen collar
  const hints = o => E.checkOutfit(o, aW).filter(c => c.id === 'collarhint');
  const hb = (extra, over) => base(Object.assign({ shirt: P('#c3d7ee', 'shirt', 'poplin', extra), propOn: true }, over || {}));
  const tie2 = P('#5e1f2c', 'tie', 'grenadine');
  count++; if (!hints(hb({ collar: 'cutaway' })).some(c => /^Not judged: no source says how a cutaway/.test(c.text))) { fails++; console.log('✗ a cutaway worn open: the mirror test, said as not judged'); }
  count++; if (hints(hb({ collar: 'buttondown' })).some(c => /behaves worn open/.test(c.text))) { fails++; console.log('✗ a button-down worn open is judged, so no hint'); }
  count++; if (hints(hb({ collar: 'cutaway' }, { tie: tie2 })).some(c => /knot/.test(c.text))) { fails++; console.log('✗ the knot advice is in How it works, not on every outfit (1.18)'); }
  count++; if (!hints(hb({ collar: 'point' })).some(c => /face width and length/.test(c.text))) { fails++; console.log('✗ no face measurements: said so'); }
  count++; if (!hints(hb({ collar: 'point' }, { body: { faceClass: 'middle' } })).some(c => /neither clearly broad/.test(c.text))) { fails++; console.log('✗ a middle face: no collar has to counterbalance it'); }
  count++; if (!hints(hb({ collarHex: '#f7f6f2', collar: 'spread' }, { jacket: null })).some(c => /no source covers a contrast collar worn without a tie.*jacket kept on/.test(c.text))) { fails++; console.log('✗ a contrast collar open, no jacket'); }
  count++; if (!hints(hb({ collarHex: '#f7f6f2', collar: 'spread' }, { tie: tie2, occasion: 'business' })).some(c => /Permanent Style: a tie dark or colourful/.test(c.text))) { fails++; console.log('✗ a contrast collar with a tie: the tie advice'); }
  count++; if (hints(hb({}, { tie: tie2 })).length) { fails++; console.log('✗ no collar chosen: no hints'); }
  { const a = E.checkOutfit(hb({ collar: 'cutaway' }, { tie: tie2 }), aW), b = a.filter(c => c.id !== 'collarhint'); count++; if (E.verdict(a).title !== E.verdict(b).title) { fails++; console.log('✗ hints never change the verdict'); } }
  // a polo records no collar: the fields are ignored
  count++; if (G.contrastCollar('shirt', { kind: 'polo', hex: '#1d2a44', collarHex: '#f7f6f2' }) !== null) { fails++; console.log('✗ a polo has no contrast collar'); }
}
// ---- 1.18: a tall frame with short legs gets one message about a contrasting jacket, not a tick and a note ----
{
  const legs = (legRatio, height) => base({ jacket: P('#1d2a44', 'jacket', 'hopsack'), trousers: P('#8e9196', 'trousers', 'flannel'), propOn: true, body: { legRatio }, m: { height } });
  const ids = o => E.checkOutfit(o, aW).filter(c => /^p(line|halves)$/.test(c.id));
  const both = ids(legs(10, 190));
  count++; if (both.some(c => c.id === 'phalves' && c.score >= 0.85) || !both.some(c => c.id === 'pline' && /Your height takes a contrast/.test(c.text))) { fails++; console.log('✗ tall and short-legged: one message', both); }
  const tallLong = ids(legs(60, 190));
  count++; if (!tallLong.some(c => c.id === 'phalves' && /tall frame/.test(c.text)) || tallLong.some(c => /Your height takes/.test(c.text))) { fails++; console.log('✗ tall with ordinary legs: the tick stays', tallLong); }
  const shortLegsOnly = ids(legs(10, 172));
  count++; if (shortLegsOnly.some(c => /Your height takes/.test(c.text))) { fails++; console.log('✗ not tall: no height clause', shortLegsOnly); }
}
// ---- 1.19: a knit's construction apart from its yarn; broguing apart from the shoe ----
{
  const ok = (name, cond) => { count++; if (!cond) { fails++; console.log('✗ ' + name); } };
  const cg = (cloth, knit) => ({ kind: 'cardigan', hex: '#1d2a44', cloth, knit });
  ok('a fine lambswool cardigan is relaxed and winter', G.formality('mid', cg('lambswool')) === 3 && G.cloth('mid', cg('lambswool')).season === 'winter');
  ok('a chunky knit is casual whatever its yarn', G.formality('mid', cg('cashmere', 'chunky')) === 1 && G.formality('mid', cg('lambswool', 'chunky')) === 1);
  ok('a chunky knit is named by its yarn', G.cloth('mid', cg('merino', 'chunky')).name === 'Chunky merino' && G.cloth('mid', cg('merino', 'chunky')).id === 'merino');
  ok('a chunky cotton knit is all year, not summer', G.cloth('mid', { kind: 'crew', hex: '#1d2a44', cloth: 'cottonknit', knit: 'chunky' }).season === 'all');
  ok('a chunky knit is no longer a yarn', G.byKey.mid.kinds.every(k => (k.cloths || []).indexOf('chunky') < 0) && !G.CLOTHS.chunky);
  // an outfit saved before 1.19 with a "Chunky cable knit" cardigan: lambswool knitted chunky, judged the same, same identity
  const was = O.normOutfit({ mid: { on: true, kind: 'cardigan', hex: '#1d2a44', cloth: 'chunky' } });
  ok('old chunky cable knit becomes chunky lambswool', was.mid.cloth === 'lambswool' && was.mid.knit === 'chunky' && G.formality('mid', was.mid) === 1);
  const sig = O.outfitSig(was);
  ok('its identity is what it was, so its marks still match', sig.indexOf('"chunky"') >= 0 && sig.indexOf('knit:') < 0);
  ok('a knit setting on a type that is not knitted is dropped', O.normOutfit({ shirt: { kind: 'oxfordshirt', hex: '#ffffff', knit: 'chunky' } }).shirt.knit === undefined);
  // broguing: a step less formal (Flusser, p. 198)
  const sh = (kind, brogue) => ({ kind, hex: '#3b2417', cloth: 'calf', brogue });
  ok('a plain oxford is business, a brogued one smart', G.formality('shoes', sh('oxford')) === 5 && G.formality('shoes', sh('oxford', 'brogue')) === 4);
  ok('a brogued derby is a step below a plain one', G.formality('shoes', sh('derby', 'brogue')) === G.formality('shoes', sh('derby')) - 1);
  ok('a loafer is not brogued', O.normOutfit({ shoes: { kind: 'loafer', hex: '#3b2417', brogue: 'brogue' } }).shoes.brogue === undefined);
  const t = E.checkOutfit(base({ occasion: 'business', shoes: P('#3b2417', 'derby', 'calf', { brogue: 'brogue' }) }), aW).filter(c => /brogue derby/.test(c.text));
  ok('a brogued derby at business is named as a brogue', t.length > 0);
}
// ---- 1.19: tartan ----
{
  const ok = (name, cond) => { count++; if (!cond) { fails++; console.log('✗ ' + name); } };
  const VP = window.VPAT;
  ok('tartan is woven in wool, not in shirting or silk repp', G.patOK('flannel', 'tartan') && G.patOK('tweed', 'tartan') && G.patOK('lambswool', 'tartan') && !G.patOK('poplin', 'tartan') && !G.patOK('repsilk', 'tartan'));
  ok('tartan goes on jackets, trousers, coats and scarves, not shirts', ['jacket', 'trousers', 'coat', 'scarf'].every(k => G.byKey[k].kinds.some(t => t.pats.indexOf('tartan') >= 0)) && !G.byKey.shirt.kinds.some(t => t.pats.indexOf('tartan') >= 0));
  ok('a tartan has a measured spectrum and share', VP.SPECTRA.tartan && VP.SPECTRA.tartan.length === 24 && Math.abs(VP.byId.tartan.cover - 0.235) < 0.01);
  // Black Watch as navy and green on a jacket: a medium pattern, read as a pattern at the jacket's distance
  const bw = base({ jacket: P('#1d2a44', 'jacket', 'flannel', { pat: { type: 'tartan', scale: 7, hex2: '#24453a' } }) });
  const ch = E.checkOutfit(bw, aW);
  ok('Black Watch jacket: a visible medium pattern by the face, and its green is seen', ch.some(c => c.id === 'pcount' && /^1 visible pattern/.test(c.text)) && ch.some(c => c.id === 'pecho' && /jacket/.test(c.text)) && VP.scaleClass(7).id === 'medium');
  ok('a jacket-scale tartan is not too large for a jacket', !ch.some(c => c.id === 'psize' && (c.slots || []).indexOf('jacket') >= 0));
}
// ---- 1.20: four seasons (How it works, #h-season-mid and Season) ----
{
  const ok = (name, cond, info) => { count++; if (!cond) { fails++; console.log('✗ ' + name, info !== undefined ? JSON.stringify(info) : ''); } };
  const at = se => E.analyseProfile(E.seasonProfile(Object.assign({}, D.demo, { summer: { mode: 'estimate' } }), se));
  const aSp = at('spring'), aAu = at('autumn'), aWi = at('winter'), aSu = at('summer');
  ok('spring uses the winter skin', aSp.hex.skin === aWi.hex.skin && aSp.season === 'spring', [aSp.hex.skin, aWi.hex.skin]);
  ok('autumn skin lies halfway between winter and summer', Math.abs(aAu.lab.skin[0] - (aWi.lab.skin[0] + aSu.lab.skin[0]) / 2) < 0.3 && aAu.lab.skin[0] < aWi.lab.skin[0] && aAu.lab.skin[0] > aSu.lab.skin[0], [aWi.lab.skin[0], aAu.lab.skin[0], aSu.lab.skin[0]]);
  const same = se => E.analyseProfile(E.seasonProfile(Object.assign({}, D.demo, { summer: { mode: 'same' } }), se));
  ok('with "same as winter", autumn is the winter skin too', same('autumn').hex.skin === same('winter').hex.skin);
  const mix = base({ jacket: P('#6b4f36', 'jacket', 'tweed'), trousers: P('#d8cfbd', 'trousers', 'linen') });
  const tweedSuit = base({ jacket: P('#6b4f36', 'jacket', 'tweed'), trousers: P('#6b4f36', 'trousers', 'tweed') });
  const linen = base({ jacket: P('#d8cfbd', 'jacket', 'linen'), trousers: P('#8e9196', 'trousers', 'cotton') });
  T('spring: a tweed jacket with linen trousers is the in-between mix, no note', mix, [[/^season:/, false]], aSp);
  T('autumn: the same mix, no note', mix, [[/^season:/, false]], aAu);
  T('winter: the same mix is still noted', mix, [[/^season:/, true]], aWi);
  T('summer: the same mix is still noted', mix, [[/^season:/, true]], aSu);
  T('autumn: a tweed suit is in season', tweedSuit, [[/^season:/, false]], aAu);
  T('spring: a linen jacket is in season', linen, [[/^season:/, false]], aSp);
  T('summer: a tweed suit is still noted', tweedSuit, [[/^season:/, true]], aSu);
  const txt = E.checkOutfit(mix, aAu).find(c => c.id === 'season').text;
  ok('the autumn mix says why', /in-between mix/.test(txt), txt);
}
// ---- 1.35: a matching top half on a muted face (Flusser, Dressing the Man, pp. 26, 28, 33) ----
const lcM=(L,C,h)=>{const r=h*Math.PI/180;return window.VC.labToHex([L,C*Math.cos(r),C*Math.sin(r)]);};
const aMuted=E.analyseProfile({samples:{white:null,skin:lcM(70,16,55),hair:lcM(58,14,60),eyes:'#7d8f66'},manual:{skin:true,hair:true,eyes:true},named:{},useWhite:true,hairStyle:'none',season:'winter',undertone:'cool'});
if (aMuted.contrastLevel!=='low') { fails++; console.log('✗ 1.35 scenarios: the muted test face no longer reads low ('+aMuted.contrast+')'); }
T('muted face, mid grey shirt under a mid grey jacket: a note, the collar frames the face (p. 33)', base({shirt:P('#8e9196','shirt','poplin'),jacket:P('#8e9196','jacket','worsted')}), [[/^step:.*can work/,true],[/^step:.*frame goes flat/,false]], aMuted);
T('muted face, charcoal roll neck under a charcoal jacket: too stark for the face (p. 28)', base({shirt:P('#3d4045','rollneck','merino'),jacket:P('#3d4045','jacket','flannel')}), [[/^step:.*starker than your muted face/,true],[/^step:.*can work/,false]], aMuted);
T('medium face, mid grey shirt under a mid grey jacket: flat, as Flusser shows Trevor (p. 26)', base({shirt:P('#8e9196','shirt','poplin'),jacket:P('#8e9196','jacket','worsted')}), [[/^step:.*frame goes flat/,true],[/^step:.*can work/,false]]);
T('medium face, black roll neck under a black jacket: flat', base({shirt:P('#161616','rollneck','merino'),jacket:P('#161616','jacket','flannel')}), [[/^step:.*frame goes flat/,true]]);
// ---- 1.36: herringbone is also a cotton twill and a shirting; pile cloth still carries no weave ----
{ const ok=G.patOK('cotton','herringbone') && G.patOK('shirttwill','herringbone') && !G.patOK('corduroy','herringbone') && !G.patOK('denim','herringbone') && !G.patOK('poplin','herringbone') && G.byKey.shirt.kinds.find(x=>x.id==='shirt').pats.indexOf('herringbone')>=0;
  count++; if(!ok){ fails++; console.log('✗ 1.36: herringbone in cotton twill and shirt twill, never in corduroy, denim or poplin'); } }
console.log((fails ? fails + ' scenario(s) failed' : 'all scenarios pass') + ' (' + count + ' run)');
if (fails) process.exit(1);
