// node test/vykres.js
const OS = require('../vykres/dxf.js'); require('../vykres/podpora.js'); require('../vykres/otvory.js'); require('../vykres/skica.js'); require('../vykres/pdf.js'); require('../vykres/znacky.js'); require('../vykres/teren.js'); require('../vykres/sablona.js'); require('../vykres/koty.js'); globalThis.OS = OS; require('../pluginy/architektura.js'); const a = require('assert'), fs = require('fs'), path = require('path');
let n = 0; const t = (jm, f) => { f(); n++; console.log('OK  ' + jm); }, H = 'Konstrukce v řezu', blizko = (x, y, e = 1e-6) => a(Math.abs(x - y) < e, `${x} ≠ ${y}`);
const cara = (b, uz = false) => ({ t: 'cara', hl: H, b, uz }), obd = (x, y, w, h) => cara([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
const us = v => v.rovne(v.model);

t('prázdný výkres má hladiny a jde zapsat a znovu načíst', () => { const v = OS.prazdny('m'), w = OS.cti(OS.zapis(v)); a.equal(w.jednotka, 'm'); a(w.hladiny.has(H)); blizko(w.hladiny.get(H).tl, .6); });
t('všechny tvary přežijí uložení', () => {
  const v = OS.prazdny(); v.zmen(v.model, [], [obd(0, 0, 6000, 4000), { t: 'cara', hl: H, b: [[0, 0, 1], [100, 0]], uz: false }, { t: 'kruh', hl: H, s: [1, 2], r: 3 }, { t: 'oblouk', hl: H, s: [0, 0], r: 5, a0: 0, a1: 2 }, { t: 'text', hl: 'Texty', p: [5, 6], v: 125, s: 'Příčka Ø 115 ±0,000', uhel: 0, zar: 1, svis: 2, styl: 'Standard' }, { t: 'text', hl: 'Texty', p: [5, 6], v: 125, s: 'a\nb {c}', mtext: true, uhel: 0, zar: 0, svis: 3, styl: 'Standard' }, { t: 'srafa', hl: 'Šrafy', hr: [[[0, 0], [10, 0], [10, 10]]], vzor: 'Zdivo', rady: OS.radyVzoru('Zdivo', 50) }, { t: 'kota', hl: 'Kóty', a: [0, 0], b: [6000, 0], p: [0, -500], uhel: 0, v: 125, styl: 'Standard' }]);
  const p = OS.cti(OS.zapis(v)).model.prvky; a.deepEqual(p.map(e => e.t), ['cara', 'cara', 'kruh', 'oblouk', 'text', 'text', 'srafa', 'kota']); a.equal(p[4].s, 'Příčka Ø 115 ±0,000'); a.equal(p[5].s, 'a\nb {c}'); a.equal(p[1].b[0][2], 1); blizko(p[3].a1, 2); a.equal(p[6].rady.length, 2); a(p[7].g.some(g => g.s === '6000'));
});
t('uložení beze změny vrátí stejný soubor', () => { const v = OS.prazdny(); v.zmen(v.model, [], [obd(0, 0, 10, 10)]); const s = OS.zapis(v), w = OS.zapis(OS.cti(s)); const bez = x => x.replace(/\$HANDSEED\r\n\s*5\r\n\w+/, ''); a.equal(bez(w), bez(s)); });
t('měřítko výkresu se uloží do DXF jako $DIMSCALE a po otevření se nehádá (#32)', () => { const v = OS.prazdny(); a.equal(OS.cti(OS.zapis(v)).meritko, undefined, 'nový výkres měřítko nemá, dokud ho program nenastaví');
  v.meritko = 100; const s = OS.zapis(v); a(/\$DIMSCALE\r\n 40\r\n100\r\n/.test(s)); const w = OS.cti(s); a.equal(w.meritko, 100); const bez = x => x.replace(/\$HANDSEED\r\n\s*5\r\n\w+/, ''); a.equal(bez(OS.zapis(w)), bez(s), 'beze změny stejný soubor');
  w.meritko = 50; const s2 = OS.zapis(w); a.equal(OS.cti(s2).meritko, 50); a.equal(s2.match(/\$DIMSCALE/g).length, 1, 'hodnota se přepíše, nepřidá podruhé');
  const m = OS.prazdny('m'); m.meritko = 200; const sm = OS.zapis(m); a(/\$DIMSCALE\r\n 40\r\n0\.2\r\n/.test(sm), 'v metrech je to 0,2 m na 1 mm papíru'); a.equal(OS.cti(sm).meritko, 200);
  a.equal(OS.cti(s.replace('$DIMSCALE\r\n 40\r\n100', '$DIMSCALE\r\n 40\r\n1')).meritko, undefined, 'výchozí $DIMSCALE 1 z cizího výkresu nic neříká');
});
const bezZ = e => JSON.parse(JSON.stringify(e, (k, w) => k === 'z' || k === 'hnd' ? undefined : typeof w === 'number' ? +w.toFixed(6) + 0 : w));
t('výšková kóta je jeden blok s atributem, řez a půdorys mají jinou značku (#38)', () => { const v = OS.prazdny(), P = [1000, 3000], e = OS.vytvorVysku(v, 'rez', P, 50, '+3,000', 'Kóty', 'Standard'), stare = OS.nahledVysky('rez', P, 50);
  a.deepEqual([e.t, e.sx, e.at.length, e.at[0].tag, e.at[0].s, e.at[0].v], ['blok', 50, 1, 'VYSKA', '+3,000', 125]); blizko(e.at[0].p[0], 1110); blizko(e.at[0].p[1], 3160);
  const b = v.bloky.get(e.nazev); a.equal(b.prvky.filter(q => q.sablona && q.tag === 'VYSKA' && q.vyzva === 'Výška').length, 1, 'definice nemá atribut');
  a.deepEqual(bezZ(stare[0]).b, [[910, 3120], [1000, 3000], [1090, 3120]], 'značka v řezu vypadá jako dřív'); const g = v.rozloz(e).g.filter(q => q.k === 'cara'); a.deepEqual(bezZ(g[0].b), [[910, 3120], [1000, 3000], [1090, 3120]]);
  const n = OS.upravVysku(v, e, { druh: 'pudorys' }); a.deepEqual([OS.vyska(n).druh, OS.vyska(n).s, n.sx, n.p], ['pudorys', '+3,000', 50, P]); a.notEqual(n.nazev, e.nazev); a.equal(v.bloky.get(n.nazev).prvky.filter(q => q.t === 'srafa' && q.vzor === 'SOLID').length, 2); a.equal(OS.vyska(OS.upravVysku(v, n, { s: '±0,000' })).s, '±0,000'); });
t('osa je jeden blok s atributem: konce, úprava, otočení a zrcadlení (#38)', () => { const v = OS.prazdny(), A = [100, 200], B = [100, 9000.5], e = OS.vytvorOsu(v, A, B, '1', 50, 'Osy', 'Standard'), o = OS.osaBlok(v, e), blB = (p, q) => { blizko(p[0], q[0]); blizko(p[1], q[1]); };
  blB(o.a, A); blB(o.b, B); a.deepEqual([o.k, o.s, e.at[0].tag, e.at[0].uhel], [50, '1', 'OZN', 0]); blB(e.at[0].p, [100, -400]);
  const volne = OS.osa(v, A, B, '1', 50, 'Osy', 'Standard'), g = v.rozloz(e).g, c = g.find(q => q.k === 'cara' && !q.uz); blB(c.b[0], volne[0].b[0]); blB(c.b[1], volne[0].b[1]);
  const [ua, ub, us] = OS.uchopyOsy(v, e), t1 = ub[1]([5000, 200]); blB(OS.osaBlok(v, t1).b, [5000, 200]); blB(OS.osaBlok(v, t1).a, A); blB(t1.at[0].p, [-500, 200]); a.equal(ua[1](B), e, 'osa nulové délky nevznikne'); blB(OS.osaBlok(v, us[1]([us[0][0] + 10, us[0][1]])).b, [110, 9000.5]);
  const M = OS.M, ot = OS.srovnejZnacku(v, OS.preved(e, M.otoc(Math.PI / 2, A))); a.equal(ot.at[0].uhel, 0, 'označení se čte vodorovně'); blB(OS.osaBlok(v, ot).b, [100 - 8800.5, 200]); const zr = OS.srovnejZnacku(v, OS.preved(e, M.zrcadli([0, 0], [1, 0]))); blB(OS.osaBlok(v, zr).b, [100, -9000.5]); a.deepEqual([zr.sx, zr.sy], [1, 1]);
  const dv = OS.srovnejZnacku(v, OS.preved(e, M.meritko(2, A))); blizko(OS.osaBlok(v, dv).b[1], 200 + 2 * 8800.5); a.equal(OS.osaBlok(v, dv).k, 50, 'značka drží velikost na papíře'); });
t('výšková kóta a osa jako blok: přepočet měřítkem je stejný jako nové nakreslení (#38)', () => { const v = OS.prazdny(), mk = k => [OS.vytvorVysku(v, 'rez', [10, 20], k, '+1,000', 'Kóty', 'Standard'), OS.vytvorVysku(v, 'pudorys', [10, 20], k, '+1,000', 'Kóty', 'Standard', Math.PI, true), OS.vytvorOsu(v, [0, 0], [3000, 4000], 'A', k, 'Osy', 'Standard')], s = mk(50), n = mk(100);
  s.forEach((e, i) => a.deepEqual(bezZ(OS.znackaNaMeritko(v, e, 50, 2)), bezZ(n[i]))); a.equal(OS.znackaNaMeritko(v, n[0], 50, 2), null, 'značka v jiném měřítku se nemění'); a.equal(OS.znackaNaMeritko(v, { t: 'blok', nazev: 'Dveře', sx: 50, at: [] }, 50, 2), null);
  const z = OS.upravVysku(v, { ...s[0], barva: 1, tl: .3 }, { k: 100 }); a.deepEqual([z.barva, z.tl], [1, .3], 'vlastní barva a tloušťka zůstanou'); });
t('výšková kóta a osa jako blok přežijí uložení do DXF (#38)', () => { const v = OS.prazdny(), s = [OS.vytvorVysku(v, 'pudorys', [10, 20], 50, '−0,450', 'Kóty', 'Standard'), OS.vytvorOsu(v, [0, 0], [3000, 4000], 'B', 50, 'Osy', 'Standard')]; v.zmen(v.model, [], s); const w = OS.cti(OS.zapis(v)), p = w.model.prvky; a.equal(p.length, 2); a.deepEqual([OS.vyska(p[0]).druh, OS.vyska(p[0]).s, OS.vyska(p[0]).k], ['pudorys', '−0,450', 50]); const o = OS.osaBlok(w, p[1]); blizko(o.b[0], 3000); blizko(o.b[1], 4000); a.equal(o.s, 'B'); a.equal(w.bloky.get(p[1].nazev).prvky.filter(q => q.sablona).length, 1); });
t('číslování os čte volné texty ze starých výkresů i atributy bloků (#38)', () => { const v = OS.prazdny(), p = [...OS.osa(v, [0, 0], [0, 100], '3', 1, 'Osy', 'Standard'), OS.vytvorOsu(v, [0, 0], [0, 100], '4', 1, 'Osy', 'Standard'), OS.vytvorOsu(v, [0, 0], [100, 0], 'C', 1, 'Osy', 'Standard'), { t: 'blok', nazev: 'Bublina', hl: 'Osy', p: [0, 0], sx: 1, sy: 1, uhel: 0, at: [{ t: 'text', s: ' 7 ', tag: 'X' }] }, { t: 'text', hl: 'Texty', s: '99', p: [0, 0], v: 1 }]; a.deepEqual(OS.oznaceniOs(p), ['3', '4', 'C', '7']); a.equal(OS.dalsiOsa(OS.oznaceniOs(p), true), '8'); a.equal(OS.dalsiOsa(OS.oznaceniOs(p), false), 'D'); });
t('značka osy po změně měřítka vypadá jako nově nakreslená v novém měřítku (#32)', () => { const v = OS.prazdny(), a0 = [100, 200], b0 = [100, 9000], o50 = OS.osa(v, a0, b0, 'A', 50, 'Osy', 'S'), o100 = OS.osa(v, a0, b0, 'A', 100, 'Osy', 'S');
  const Z = OS.znackyNaMeritko(o50, 50, 2), m = new Map(Z.stare.map((e, i) => [e, Z.nove[i]])); a.equal(Z.stare.length, 3, 'nepoznal čáru, kruh i text');
  const bl = (p, q, c) => a(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6, c); o50.forEach((e, i) => { const n = m.get(e), q = o100[i]; if (e.t === 'cara') { bl(n.b[0], q.b[0], 'začátek osy'); bl(n.b[1], q.b[1], 'konec osy'); } if (e.t === 'kruh') { bl(n.s, q.s, 'střed kruhu'); a(Math.abs(n.r - q.r) < 1e-9); } if (e.t === 'text') { bl(n.p, q.p, 'text'); a.equal(n.v, q.v); } });
  a.equal(OS.znackyNaMeritko(o100, 50, 2).stare.length, 0, 'značka v jiném měřítku se nemění');
});
t('smazaný prvek v souboru není, ostatní zůstanou', () => { const v = OS.prazdny(); v.zmen(v.model, [], [obd(0, 0, 10, 10), { t: 'kruh', hl: H, s: [0, 0], r: 1 }]); const w = OS.cti(OS.zapis(v)); w.zmen(w.model, [w.model.prvky[0]], []); a.deepEqual(OS.cti(OS.zapis(w)).model.prvky.map(e => e.t), ['kruh']); });
const sBlokem = () => { const v = OS.prazdny(), hr = [[[0, 0], [1000, 0], [1000, 1000], [0, 1000]]]; v.meritko = 50; v.bloky.set('Vnitřní', { nazev: 'Vnitřní', baze: [0, 0], prvky: [{ t: 'srafa', hl: '0', hr, vzor: 'Zdivo', rady: OS.radyVzoru('Zdivo', 50) }] }); v.bloky.set('Stěna', { nazev: 'Stěna', baze: [0, 0], prvky: [{ t: 'cara', hl: '0', b: [[0, 0], [9000, 0]], uz: false, typ: 'Čerchovaná' }, { t: 'blok', hl: '0', nazev: 'Vnitřní', p: [0, 0], sx: 1, sy: 1, uhel: 0, at: [] }] }); v.bloky.set('Čára', { nazev: 'Čára', baze: [0, 0], prvky: [{ t: 'cara', hl: '0', b: [[0, 0], [9000, 0]], uz: false, typ: 'Continuous' }] });
  const bl = (n, x) => ({ t: 'blok', hl: '0', nazev: n, p: [x, 0], sx: 1, sy: 1, uhel: 0, at: [] }); v.zmen(v.model, [], [bl('Stěna', 0), bl('Stěna', 50000), bl('Čára', 0)]); return v; }, krokSrafy = (v, e) => { const g = v.rozloz(e).g.find(q => q.k === 'srafa'), r = g.rady[0]; return Math.hypot(r[3], r[4]); };
t('šrafa uvnitř bloku se změní s měřítkem výkresu, kus v oblasti si nechá svoje (#32)', () => { const v = sBlokem(), [e, f] = v.model.prvky, k0 = krokSrafy(v, e), c = v.bloky.get('Čára'), B = OS.blokyNaMeritko(v, 50, 100, q => q === f ? 20 : 0);
  a.deepEqual([B.stare.length, B.nove[0].nazev, B.nove[0].p], [1, 'Stěna M1_20', [50000, 0]]); a.equal(OS.meritkoBloku(B.nove[0]), 20); a.equal(B.bloky.get('Čára'), c, 'blok bez šrafy se nemění'); v.zmen(v.model, B.stare, B.nove); v.bloky = B.bloky; v.zahod();
  blizko(krokSrafy(v, e), k0 * 2); blizko(krokSrafy(v, B.nove[0]), k0 * 20 / 50); const C = OS.blokyNaMeritko(v, 100, 50); v.bloky = C.bloky; v.zahod(); a.equal(C.stare.length, 0); blizko(krokSrafy(v, e), k0); blizko(krokSrafy(v, B.nove[0]), k0 * 20 / 50); });
t('blok s vlastním měřítkem: šrafa má svou hustotu, jde vrátit na měřítko výkresu a přežije uložení (#32)', () => { const v = sBlokem(), [e, f] = v.model.prvky, k0 = krokSrafy(v, e); a(OS.maMeritko(v, e)); a(!OS.maMeritko(v, v.model.prvky[2]), 'plná čára se měřítkem neřídí'); const B = OS.blokyDoMeritka(v, [e], 10, 50); v.zmen(v.model, [e], B.nove); v.bloky = B.bloky; v.zahod(); blizko(krokSrafy(v, B.nove[0]), k0 / 5); blizko(krokSrafy(v, f), k0);
  v.zmen(v.model, [f], []); const w = OS.cti(OS.zapis(v)), q = w.model.prvky.find(x => OS.meritkoBloku(x) === 10); blizko(krokSrafy(w, q), k0 / 5); a(!w.bloky.has('Stěna'), 'nepoužitý základ se neukládá'); const Z = OS.blokyDoMeritka(w, [q], 0, 50); w.bloky = Z.bloky; a.equal(Z.nove[0].nazev, 'Stěna'); blizko(krokSrafy(w, Z.nove[0]), k0); const D = OS.blokyDoMeritka(w, [Z.nove[0]], 20, 50); w.bloky = D.bloky; blizko(krokSrafy(w, D.nove[0]), k0 * 20 / 50); });
t('blok ze souboru: změna měřítka přepíše jen šrafu v definici (#32)', () => { const v0 = sBlokem(), v = OS.cti(OS.zapis(v0)), e = v.model.prvky[0], k0 = krokSrafy(v, e), B = OS.blokyNaMeritko(v, 50, 100); v.bloky = B.bloky; v.zahod(); const w = OS.cti(OS.zapis(v)); a.equal(w.bloky.get('Vnitřní').prvky.length, 1); a.equal(w.bloky.get('Stěna').prvky.length, 2); blizko(krokSrafy(w, w.model.prvky[0]), 2 * k0); });
t('výřez v jiném měřítku: kontrola najde popisy a šrafy pro jiné měřítko (#32)', () => { const v = sBlokem(), T = (x, y, hl = '0') => ({ t: 'text', hl, p: [x, y], v: 125, s: 'A', uhel: 0, zar: 0, svis: 0 }); v.zmen(v.model, [], [T(500, 500), T(600, 500), T(90000, 90000), { t: 'cara', hl: '0', b: [[0, 0], [1, 1]], uz: false }]); const vy = m => ({ t: 'vyrez', hl: '0', s: [100, 100], w: 100, h: 50, stred: [1000, 1000], vm: 50 * m, uhel: 0 });
  a.equal(OS.kontrolaVyrezu(v, vy(50), 50), null); const q = OS.kontrolaVyrezu(v, vy(100), 50); a.equal(q.m, 100); a.deepEqual(q.jina, [[50, 3]], 'dva texty a jeden blok se šrafou, vzdálený text ne'); a.equal(OS.kontrolaVyrezu(v, vy(100), 50, () => 100), null, 'v oblasti měřítka 1:100 všechno sedí');
  a.deepEqual(OS.kontrolaVyrezu(v, { ...vy(100), zmraz: new Set(['0']) }, 50), null, 'zmrazené hladiny se nepočítají'); a.equal(OS.meritkoVyrezu(v, vy(20)), 20); });
t('list s výřezem a rozpiskou drží měřítko', () => { const v = OS.prazdny(); v.listy.push({ nazev: 'Půdorys', w: 420, h: 297, x: 0, y: 0, prvky: [{ t: 'vyrez', hl: 'Výřezy', s: [200, 150], w: 300, h: 200, stred: [3000, 2000], vm: 10000 }, OS.rozpiska(v, [410, 10], { STAVBA: 'RD', MERITKO: '1:50' })] }); const l = OS.cti(OS.zapis(v)).listy.find(q => q.nazev === 'Půdorys'); a.equal(l.prvky.length, 2); blizko(l.prvky[0].vm / l.prvky[0].h, 50); a.equal(l.prvky[1].at.find(q => q.tag === 'STAVBA').s, 'RD'); });
t('zpět a vpřed', () => { const v = OS.prazdny(); v.zmen(v.model, [], [obd(0, 0, 1, 1)]); v.zpet(); a.equal(v.model.prvky.length, 0); v.vpred(); a.equal(v.model.prvky.length, 1); });
t('odsazení obdélníku dovnitř a ven', () => { const e = obd(0, 0, 6000, 4000); blizko(Math.abs(OS.plocha(OS.rovnobezka(e, 300, [100, 2000]).b)), 5400 * 3400, 1e-3); blizko(Math.abs(OS.plocha(OS.rovnobezka(e, 300, [-100, 2000]).b)), 6600 * 4600, 1e-3); });
t('hledání plochy pro šrafu neporovnává každou úsečku s každou', () => {
  const sit = m => { const u = []; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const x = i * 100, y = j * 100; u.push([[x, y], [x + 80, y]], [[x + 80, y], [x + 80, y + 80]], [[x + 80, y + 80], [x, y + 80]], [[x, y + 80], [x, y]]); } return u; };
  const cas = m => { const u = sit(m), p = [m * 50 - m * 50 % 100 + 40, m * 50 - m * 50 % 100 + 40]; let n = 1 / 0; for (let k = 0; k < 3; k++) { const t0 = performance.now(), h = OS.oblast(p, u); n = Math.min(n, performance.now() - t0); a.equal(h.length, 1); blizko(Math.abs(OS.plocha(h[0])), 6400, 1e-6); } return n; };
  cas(20); const k = cas(64) / cas(16); a(k < 50, `16× víc úseček trvá ${k.toFixed(1)}× déle`); // lineárně 16×, každá s každou přes 100×
  const sikme = [[[0, 0], [900, 900]], [[900, 900], [900, 0]], [[900, 0], [0, 0]], [[0, 450], [900, 450]]], h = OS.oblast([800, 200], sikme); blizko(Math.abs(OS.plocha(h[0])), 303750, 1e-6); // šikmá čára přes celou mřížku
});
t('oblast mezi dvěma obdélníky má díru', () => { const v = OS.prazdny(); v.model.prvky = [obd(0, 0, 6000, 4000), obd(300, 300, 5400, 3400)]; const h = OS.oblast([100, 2000], us(v)); a.equal(h.length, 2); blizko(Math.abs(OS.plocha(h[0])) - Math.abs(OS.plocha(h[1])), 6000 * 4000 - 5400 * 3400, 1); a.equal(OS.oblast([1000, 1000], us(v)).length, 1); a.equal(OS.oblast([-5, -5], us(v)), null); });
t('šrafa zůstane uvnitř a má správnou rozteč', () => { const u = OS.srafuj([[[0, 0], [100, 0], [100, 100], [0, 100]]], [[0, 0, 0, 0, 10, []]]); a(u.length >= 9 && u.length <= 11); for (const [p, q] of u) { a(p[0] >= -1e-6 && q[0] <= 100 + 1e-6); blizko(p[1] % 10, 0); } });
t('oříznutí vyřízne kus mezi dvěma čarami', () => { const v = OS.prazdny(), e = cara([[0, 0], [100, 0]]); v.model.prvky = [e, cara([[30, -5], [30, 5]]), cara([[60, -5], [60, 5]])]; const r = OS.orizni(e, [45, 0], us(v)); a.deepEqual(r.map(q => q.b), [[[0, 0], [30, 0]], [[60, 0], [100, 0]]]); });
t('prodloužení k nejbližší hraně', () => { const v = OS.prazdny(), e = cara([[0, 0], [10, 0]]); v.model.prvky = [e, cara([[30, -5], [30, 5]]), cara([[60, -5], [60, 5]])]; a.deepEqual(OS.prodluz(e, [9, 0], us(v)).b[1], [30, 0]); });
t('kóta: milimetry bez desetin, metry na dvě', () => { const v = OS.prazdny('mm'), m = OS.prazdny('m'); a.equal(v.hodnotaKoty(6039.7), '6040'); a.equal(m.hodnotaKoty(9.04), '9,04'); });
t('kótovací styl výkresu přežije úpravu i uložení', () => {
  const v = OS.prazdny(); v.kotStyly.set('ISO-50', { txt: 125, asz: 125, exo: 75, exe: 100, dle: 0, gap: 31.25, lfac: 1, dec: 2, nuly: false, lwd: -2, lwe: -2, tmove: 0 });
  const k = { t: 'kota', hl: 'Kóty', a: [0, 0], b: [1500, 0], p: [0, -500], uhel: 0, v: 125, styl: 'Standard', ks: 'ISO-50', text: '<>\\X1500(900)' }; v.zmen(v.model, [], [k]); a.deepEqual(v.textKoty(k), ['1500', '1500(900)']);
  const w = OS.cti(OS.zapis(v)), e = w.model.prvky[0]; a.equal(e.ks, 'ISO-50'); a.equal(w.kotStyly.get('ISO-50').txt, 125); a.deepEqual(w.textKoty(e), ['1500', '1500(900)']);
  const n = OS.uchopy(e)[1][1]([1800, 0]); a.equal(w.textKoty(n)[0], '1800'); n.tp = [400, -900]; w.zmen(w.model, [e], [n]); const x = OS.cti(OS.zapis(w)).model.prvky; a.equal(x.length, 1); a.equal(x[0].text, '<>\\X1500(900)'); blizko(x[0].b[0], 1800); a(x[0].tp);
});
t('WIPEOUT z převodníku dostane uzavřený obrys a odkazy, jinak ho jiný CAD odmítne', () => {
  const w = ['0', 'WIPEOUT', '5', 'F0', '330', '10', '100', 'AcDbEntity', '8', '0', '100', 'AcDbWipeout', '90', '0', '10', '0', '20', '0', '11', '10', '21', '0', '12', '0', '22', '10', '13', '1', '23', '1', '70', '7', '71', '2', '91', '4', '14', '-0.5', '24', '0.5', '14', '0.5', '24', '0.5', '14', '0.5', '24', '-0.5', '14', '-0.5', '24', '-0.5'].join('\r\n');
  const r = OS.zapis(OS.cti(OS.zapis(OS.prazdny()).replace(/ENTITIES\r\n/, 'ENTITIES\r\n' + w + '\r\n'))), u = r.slice(r.indexOf('WIPEOUT'), r.indexOf('ENDSEC', r.indexOf('WIPEOUT'))); a(/\r\n340\r\n0\r\n/.test(u) && /\r\n360\r\n0\r\n/.test(u)); a(/ 91\r\n5\r\n/.test(u)); a.equal(u.match(/^ *14\r$/gm).length, 5);
});
t('úsečka má tři úchopy, prostřední ji posune; kružnice pět', () => { const u = OS.uchopy(cara([[0, 0], [10, 0]])); a.equal(u.length, 3); a.deepEqual(u[2][1]([5, 7]).b, [[0, 7], [10, 7]]); a.equal(OS.uchopy({ t: 'kruh', s: [0, 0], r: 2 }).length, 5); });
const ex = (e, p, ...h) => { const v = OS.prazdny(); v.model.prvky = [e, ...h]; return OS.prodluz(e, p, us(v)); };
t('prodloužení: pomyslná hranice, oblouk i přesná kružnice', () => {
  a.deepEqual(ex(cara([[0, 0], [50, 0]]), [48, 0], cara([[60, 3], [60, 9]])).b[1], [60, 0]); // hranice by protla až po svém prodloužení
  a.deepEqual(ex(cara([[0, 0], [50, 0]]), [48, 0], cara([[60, 3], [60, 9]]), cara([[80, -1], [80, 1]])).b[1], [80, 0]); // skutečná má přednost
  a.equal(ex(cara([[0, 0], [50, 0]]), [48, 0], cara([[30, -5], [30, 5]])), null);
  blizko(ex(cara([[0, 0], [50, 0]]), [48, 0], { t: 'kruh', hl: H, s: [100, 3], r: Math.sqrt(109) }).b[1][0], 90, 1e-9);
  const o = ex({ t: 'oblouk', hl: H, s: [0, 0], r: 10, a0: 0, a1: 1 }, [5, 8], cara([[-5, 0], [-5, 20]])); blizko(10 * Math.cos(o.a1), -5); a.equal(o.a0, 0);
});
t('spojení: obdélník z úseček, mezera na přímce, oblouk', () => {
  let r = OS.spoj([cara([[0, 0], [10, 0]]), cara([[10, 5], [10, 0]]), cara([[10, 5], [0, 5]]), cara([[0, 0], [0, 5]])]); a.equal(r.nove.length, 1); a(r.nove[0].uz); a.equal(r.nove[0].b.length, 4); blizko(Math.abs(OS.plocha(r.nove[0].b)), 50);
  r = OS.spoj([cara([[0, 0], [10, 0]]), cara([[20, 0], [15, 0]])]); a.deepEqual(r.nove[0].b, [[0, 0], [20, 0]]);
  r = OS.spoj([cara([[0, 0], [10, 0]]), { t: 'oblouk', hl: H, s: [10, 5], r: 5, a0: -Math.PI / 2, a1: 0 }]); a.equal(r.nove[0].b.length, 3); blizko(r.nove[0].b[1][2], Math.tan(Math.PI / 8)); a.equal(OS.spoj([cara([[0, 0], [1, 0]]), cara([[5, 5], [6, 7]])]).nove.length, 0);
});
t('zaoblení: ostrý roh i poloměr', () => {
  const A = cara([[0, 0], [8, 0]]), B = cara([[10, 3], [10, 20]]); let n = OS.zaobli(A, [2, 0], B, [10, 10], 0); a.deepEqual(n.map(e => e.b), [[[0, 0], [10, 0]], [[10, 0], [10, 20]]]);
  n = OS.zaobli(A, [2, 0], B, [10, 10], 2); blizko(n[0].b[1][0], 8); blizko(n[1].b[0][1], 2); blizko(n[2].s[0], 8); blizko(n[2].s[1], 2); const stred = (n[2].a0 + ((n[2].a1 - n[2].a0 + 4 * Math.PI) % (2 * Math.PI)) / 2); a(Math.cos(stred) > 0 && Math.sin(stred) < 0);
  const q = obd(0, 0, 10, 10), m = OS.zaobli(q, [5, 0], q, [10, 5], 2)[0]; a.equal(m.b.length, 5); blizko(Math.abs(OS.plocha(OS.narovnej(m.b, true))), 100 - 4 + Math.PI, .02);
});
t('protažení posune jen konce v okně', () => { a.deepEqual(OS.protahni(obd(0, 0, 10, 5), [8, -1, 12, 6], [3, 0]).b, [[0, 0], [13, 0], [13, 5], [0, 5]]); });
t('dveře a okno: najdou stěnu, přežijí DXF a jdou dál měnit', () => {
  const v = OS.prazdny(); v.model.prvky = [obd(0, 0, 6000, 4000), obd(300, 300, 5400, 3400)]; const w = OS.stena(v, v.model.prvky, [2000, 120], 50); a.equal(w.t, 300); blizko(w.o[1], 150); a.equal(w.u, 0); blizko(w.od, -1700); blizko(w.do, 3700);
  const s = OS.stena(v, v.model.prvky, [5800, 2000], 50); a.equal(s.t, 300); blizko(Math.abs(s.u), Math.PI / 2); a.equal(OS.stena(v, v.model.prvky, [3000, 2000], 50), null);
  const d = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.DVERE, t: 300, m: 50, d: -950 }, [2000, 150], 0, 'Okna a dveře', { hodnoty: { CISLO: '03' }, styl: 'Standard' }); v.zmen(v.model, [], [d, OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.OKNO, typ: '2' }, [4000, 150], 0, 'Okna a dveře')]); OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.OKNO, s: 999 }, [0, 0], 0, '0'); // nepoužitý náhled do souboru nepatří
  const t1 = OS.zapis(v), r = OS.cti(t1), e = r.model.prvky.filter(q => q.t === 'blok'); a.equal(e.length, 2); a.equal(OS.otvor(e[0]).s, 800); const tx = k => Object.fromEntries(k.at.map(q => [q.tag, q.s])); a.deepEqual(tx(e[0]), { TYP: 'D', CISLO: '03', SIRKA: '800', VYSKA: '1970' }); a.equal(OS.otvor(e[1]).par, 900); a(!/999x/.test(t1)); a(/WIPEOUTVARIABLES/.test(t1) && /ACAD_WIPEOUT_VARS/.test(t1)); a(r.bloky.get(e[0].nazev).prvky[0].maska); const h = r.bloky.get(e[0].nazev).prvky[0].hr[0].map(q => q.map(Math.round)).sort().join(); a.equal(h, [[-400, -170], [400, -170], [400, 170], [-400, 170], [-400, -170]].sort().join());
  const n = OS.upravOtvor(r, e[0], { s: 900, zaves: 'P' }); a.equal(OS.otvor(n).s, 900); a.equal(tx(n).SIRKA, '900'); a.equal(tx(n).CISLO, '03'); const z = OS.srovnejOtvor(r, OS.preved(e[0], OS.M.otoc(Math.PI / 2))); a.equal(OS.otvor(z).ot, 90); blizko(z.at[0].uhel, 0); blizko(z.at[0].p[0] - z.at[1].p[0], 0); const zr = OS.srovnejOtvor(r, OS.preved(e[0], OS.M.zrcadli([0, 150], [1, 150]))); a.equal(OS.otvor(zr).smer, 'N'); a.equal(OS.otvor(zr).d, 950); a.equal(zr.sy, 1); const u = OS.uchopyOtvoru(r, e[0])[2][1]([2600, 150]); a.equal(OS.otvor(u).s, 1000); blizko(u.p[0], 2100);
});
t('přerušení v bodě i mezi dvěma body', () => {
  a.deepEqual(OS.prerus(cara([[0, 0], [10, 0]]), [4, 1]).map(e => e.b), [[[0, 0], [4, 0]], [[4, 0], [10, 0]]]); a.deepEqual(OS.prerus(cara([[0, 0], [10, 0], [10, 10]]), [10, 2], [6, 0]).map(e => e.b), [[[0, 0], [6, 0]], [[10, 2], [10, 10]]]);
  const q = OS.prerus(obd(0, 0, 10, 10), [5, 0]); a.equal(q.length, 1); a.deepEqual(q[0].b, [[5, 0], [10, 0], [10, 10], [0, 10], [0, 0], [5, 0]]); a.equal(OS.prerus(cara([[0, 0], [10, 0]]), [0, 0]), null);
  a.deepEqual(OS.prerus(obd(0, 0, 10, 10), [2, 0], [6, 0])[0].b, [[6, 0], [10, 0], [10, 10], [0, 10], [0, 0], [2, 0]]);
  const k = OS.prerus({ t: 'cara', hl: H, b: [[0, 0, 1], [10, 0]], uz: false }, [5, -5]); k.forEach(e => blizko(e.b[0][2], Math.tan(Math.PI / 8))); blizko(k[0].b[1][1], -5); a.equal(OS.prerus({ t: 'kruh', hl: H, s: [0, 0], r: 5 }, [5, 0]), null); const o = OS.prerus({ t: 'oblouk', hl: H, s: [0, 0], r: 5, a0: 0, a1: 2 }, [5 * Math.cos(1), 5 * Math.sin(1)]); blizko(o[0].a1, 1); blizko(o[1].a0, 1);
});
t('šrafa: měřítko, úhel a tahání rohu polygonu', () => { const r = OS.upravRady([[0, 0, 1, 0, 2, [3, -1]]], 2, Math.PI / 2)[0]; blizko(r[0], Math.PI / 2); blizko(r[1], -2); blizko(r[3], -4); a.deepEqual(r[5], [6, -2]); const e = { t: 'srafa', hl: 'Šrafy', hr: [[[0, 0], [9, 0], [9, 9]]], rady: [] }; a.deepEqual(OS.uchopy(e)[1][1]([12, 1]).hr[0][1], [12, 1]); });
const mist = (v, x, y, w, h, n) => OS.vytvorMistnost(v, { w, h, m: 50 }, [x, y], 0, 'Místnosti', { CISLO: '1.0' + n, NAZEV: 'M' + n });
t('místnost: plocha, úchop, otočení, uložení', () => {
  const v = OS.prazdny(), e = mist(v, 0, 0, 4000, 3000, 1); a.equal(OS.hodnotyBloku(e).PLOCHA, '12,00 m²'); const r = OS.uchopyMistnosti(v, e)[2][1]([5000, 3500]); a.deepEqual(OS.mistnost(r), { w: 5000, h: 3500, m: 50 }); a.equal(OS.hodnotyBloku(r).PLOCHA, '17,50 m²'); a.equal(OS.hodnotyBloku(r).NAZEV, 'M1');
  const l = OS.uchopyMistnosti(v, e)[7][1]([1000, 0]); a.deepEqual(l.p, [1000, 0]); a.equal(OS.mistnost(l).w, 3000); const o = OS.srovnejMistnost(v, OS.preved(e, OS.M.otoc(Math.PI / 2))); a.deepEqual(OS.mistnost(o), { w: 3000, h: 4000, m: 50 }); blizko(o.p[0], -3000); a.equal(o.uhel, 0);
  v.zmen(v.model, [], [e]); const w = OS.cti(OS.zapis(v)).model.prvky[0]; a.equal(OS.mistnost(w).w, 4000); a.equal(OS.hodnotyBloku(w).NAZEV, 'M1');
});
t('místnost: popis zůstane uvnitř po zrcadlení i otočení, posunutý se zrcadlí s ní', () => {
  const v = OS.prazdny(), e = mist(v, 1000, 500, 4000, 3000, 1), { zrcadli, otoc } = OS.M, stred = (q, d) => { const s = OS.srovnejMistnost(v, q), r = OS.ramMistnosti(v, s), N = s.at.find(x => x.tag === 'NAZEV').p; blizko(N[0], (r[0] + r[2]) / 2 + d[0]); blizko(N[1], (r[1] + r[3]) / 2 + d[1]); };
  for (const m of [zrcadli([0, 0], [0, 1]), zrcadli([0, 0], [1, 0]), zrcadli([0, 0], [1, 1]), otoc(Math.PI / 2), otoc(Math.PI)]) stred(OS.preved(e, m), [0, 0]);
  stred(OS.preved(OS.posunPopis(e, [700, 300]), zrcadli([0, 0], [0, 1])), [-700, 300]);
});
t('magnety: zarovnání i mezera na příčku', () => { const v = OS.prazdny(), m = OS.magnety(v, [mist(v, 0, 0, 4000, 3000, 1)], new Set(), 150); blizko(OS.prichyt(m, 100, { x0: 4120 }), 30); blizko(OS.prichyt(m, 100, { y1: 2950 }), 50); a.equal(OS.prichyt(m, 100, { x0: 2000 }), null); });
t('stěny z místností: obvod, příčka a správná plocha', () => {
  const v = OS.prazdny(), b = OS.stenyZMistnosti(v, [mist(v, 0, 0, 4000, 3000, 1), mist(v, 4150, 0, 2000, 3000, 2)], 300); a.equal(b.length, 3); const S = b.map(OS.plocha), P = S.filter(x => x > 0).reduce((x, y) => x + y, 0), D = S.filter(x => x < 0).reduce((x, y) => x + y, 0); blizko(P, 6750 * 3600, 1); blizko(-D, 4000 * 3000 + 2000 * 3000, 1); b.forEach(q => a.equal(q.length, 4));
});
t('tabulka místností sečte plochy', () => { const v = OS.prazdny(), s = OS.tabulkaMistnosti(v, [mist(v, 0, 0, 4000, 3000, 1), mist(v, 0, 0, 2000, 1500, 2)], 50, 'Standard').filter(e => e.t === 'text').map(e => e.s); a(s.includes('15,00') && s.includes('Celkem') && s.includes('3,00')); });
t('schody a všechny bloky knihovny přežijí uložení', () => {
  const v = OS.prazdny(), s = OS.vytvorSchody(v, { n: 18, b: 270, v: 175, s: 1000, rez: true }, [0, 0], 0, 'Schody', 50, 'Standard'); a(OS.KNIHOVNA.length > 30); const p = [s, ...OS.KNIHOVNA.map((b, i) => ({ ...OS.zKnihovny(v, b, b.hl || 'Vybavení'), p: [i * 3000, 0] }))]; v.zmen(v.model, [], p); const w = OS.cti(OS.zapis(v)); a.equal(w.model.prvky.length, p.length); a.equal(OS.schody(w.model.prvky[0]).n, 18);
  for (const b of w.bloky.values()) a(!/[<>/\\":;?*|,=`]/.test(b.nazev) || b.nazev[0] === '*', b.nazev); for (const e of w.model.prvky) { const o = w.rozloz(e).o; a(o[0] <= o[2] && isFinite(o[0]), e.nazev); }
});
t('hladká křivka projde body a vrátí se z DXF jako křivka', () => { const v = OS.prazdny(), b = [[0, 0], [100, 80], [250, -20], [400, 60]]; v.zmen(v.model, [], [{ t: 'krivka', hl: H, b, uz: false }, { t: 'krivka', hl: H, b, uz: true }]); const h = OS.hladka(b, false); for (const q of b) a(h.some(w => OS.vzd(w, q) < 1e-9)); const r = OS.cti(OS.zapis(v)).model.prvky; a.deepEqual(r.map(e => [e.t, e.uz, e.b.length]), [['krivka', false, 4], ['krivka', true, 4]]); });
t('hladina: přejmenování a typ čáry projdou do původního souboru', () => {
  const z = OS.prazdny(); z.zmen(z.model, [], [obd(0, 0, 9, 9)]); const v = OS.cti(OS.zapis(z)); v.prejmenujHladinu(H, 'Nosné stěny'); v.zmenHladinu('Nosné stěny', { typ: 'Hranice' }); v.ltscale = 2; v.ltZmena = true; const w = OS.cti(OS.zapis(v)); a(!w.hladiny.has(H)); a.equal(w.model.prvky[0].hl, 'Nosné stěny'); a.equal(w.hladiny.get('Nosné stěny').typ, 'Hranice'); a(w.typy.get('Hranice').vzor.length === 6); a.equal(w.ltscale, 2); v.zpet(); v.zpet(); a.equal(v.model.prvky[0].hl, H);
});
t('zkratky příkazů se nepletou', () => { const q = require('fs').readFileSync(require('path').join(__dirname, '../vykres/app.js'), 'utf8'), z = {}; for (const m of q.matchAll(/^  (\w+): \{ n: '[^']+', k: '([^']+)'(?:, i: \[([^\]]*)\])?/gm)) for (const k of [m[2], ...(m[3] || '').replace(/[' ]/g, '').split(',').filter(Boolean)]) { a(!z[k.toLowerCase()], `${k}: ${z[k.toLowerCase()]} a ${m[1]}`); z[k.toLowerCase()] = m[1]; } a(z.sc === 'meritko' && z.sch === 'schody'); });
t('řez mění jen vybranou vložku a po uložení lze obnovit půdorys', () => {
  const bloky = OS.KNIHOVNA.filter(b => b.rez);
  a(bloky.some(b => b.n === 'WC'));
  a(OS.KNIHOVNA.filter(b => ['Koupelna', 'Kuchyně'].includes(b.sk)).every(b => b.rez));
  for (const jednotka of ['mm','m']) {
    const v = OS.prazdny(jednotka);
    for (const b of bloky) {
      const puvodni = { ...OS.zKnihovny(v,b,'ZTI'), p:[15,30], uhel:Math.PI/2, sx:-1, sy:1.2 };
      const rez = OS.upravZarizeni(v,puvodni,{ rez:true });
      a.deepEqual({ ...rez, nazev:puvodni.nazev },puvodni);
      a.notDeepEqual(v.bloky.get(rez.nazev).prvky,v.bloky.get(puvodni.nazev).prvky);
      a.deepEqual(OS.uchopyZarizeni(v,rez),[]);
      v.zmen(v.model,[],[puvodni,rez]);
    }
    const w = OS.cti(OS.zapis(v));
    a.equal(w.model.prvky.length,2*bloky.length);
    for (let i=0; i<w.model.prvky.length; i+=2) {
      const [p,r] = w.model.prvky.slice(i,i+2);
      a.equal(OS.zarizeni(p).rez,false);
      a.equal(OS.zarizeni(r).rez,true);
      a.equal(OS.upravZarizeni(w,r,{ rez:false }).nazev,p.nazev);
      const o = w.rozloz(r).o;
      a(o.every(Number.isFinite) && o[2]>o[0] && o[3]>o[1],r.nazev);
      if (p.nazev === 'WC') {
        // Nerovnoměrné měřítko aproximuje kruhové oblouky. Samotná definice má přesně 625 mm.
        const zaklad = w.rozloz({ ...r, sx:1, sy:1, uhel:0 }).o;
        blizko((zaklad[2]-zaklad[0])*w.naMm(),625);
        blizko((o[3]-o[1])*w.naMm(),625,.1);
      }
    }
  }
});
t('změna rozměru umyvadla zachová řez a přepnutí zpět nové rozměry', () => {
  const v = OS.prazdny(), b = OS.KNIHOVNA.find(q => q.n === 'Umyvadlo');
  const e = OS.zKnihovny(v,b,'ZTI',{ rez:true });
  const n = OS.upravZarizeni(v,e,{ h:520 });
  a(OS.zarizeni(n).rez);
  a.equal(OS.upravZarizeni(v,n,{ rez:false }).nazev,'Umyvadlo 600x520');
  a.equal(OS.zarizeni({ t:'blok', nazev:'Neznámý - REZ' }),null);
});
t('zařízení: rozměry z názvu, úchop drží protější hranu', () => {
  const v = OS.prazdny(), b = OS.KNIHOVNA.find(q => q.n === 'Skříň'), e = { ...OS.zKnihovny(v, b, 'Vybavení', { s: 1200, h: 600 }), p: [5000, 0] }; a.equal(e.nazev, 'Skříň 1200x600'); const n = OS.uchopyZarizeni(v, e)[0][1]([6000, -100]); a.equal(n.nazev, 'Skříň 1600x600'); blizko(n.p[0] - 800, 4400); const d = OS.uchopyZarizeni(v, e)[2][1]([5000, -450]); a.equal(d.nazev, 'Skříň 1200x450'); a.deepEqual(d.p, [5000, 0]);
  const o = { ...e, uhel: Math.PI / 2 }, w = OS.uchopyZarizeni(v, o)[0][1]([5000, 900]); a.equal(w.nazev, 'Skříň 1500x600'); blizko(w.p[1], 150); for (const q of OS.KNIHOVNA) if (q.par) a(OS.zarizeni(OS.zKnihovny(v, q, 'Vybavení')), q.n);
  v.zmen(v.model, [], [n]); a.equal(OS.zarizeni(OS.cti(OS.zapis(v)).model.prvky[0]).s, 1600); a.equal(OS.zarizeni({ t: 'blok', nazev: 'Skříň 1200' }).h, 600);
});
t('blok ze souboru jde upravit a zbytek v něm zůstane', () => {
  const z = OS.prazdny(); z.bloky.set('LOGO', { nazev: 'LOGO', baze: [0, 0], prvky: [obd(0, 0, 10, 10), { t: 'kruh', hl: '0', s: [5, 5], r: 3 }] }); z.zmen(z.model, [], [{ t: 'blok', hl: H, nazev: 'LOGO', p: [0, 0], sx: 1, sy: 1, uhel: 0, at: [] }]);
  const v = OS.cti(OS.zapis(z)), b = v.bloky.get('LOGO'); v.bloky.set('LOGO', { ...b, prvky: [b.prvky[0], { t: 'kruh', hl: '0', s: [5, 5], r: 4 }], zm: true, puv: b.prvky.map(e => e.z) }); const w = OS.cti(OS.zapis(v)); a.deepEqual(w.bloky.get('LOGO').prvky.map(e => [e.t, e.r]), [['cara', undefined], ['kruh', 4]]); a.equal(w.model.prvky.length, 1);
});
t('podklad: jeden blok, skryté hladiny ven, metry na milimetry, stěny ho neberou', () => {
  const z = OS.prazdny('m'); z.hladiny.set('Skryté', { nazev: 'Skryté', barva: 1, tl: .2, typ: 'Continuous', vid: false, tisk: true }); z.bloky.set('BOD', { nazev: 'BOD', baze: [0, 0], prvky: [{ t: 'kruh', hl: H, s: [0, 0], r: .1 }] }); z.zmen(z.model, [], [obd(-100, -200, 20, 10), { ...obd(0, 0, 1, 1), hl: 'Skryté' }, { t: 'blok', hl: H, nazev: 'BOD', p: [-90, -195], sx: 1, sy: 1, uhel: 0, at: [] }, { t: 'kota', hl: 'Kóty', a: [-100, -200], b: [-80, -200], p: [-90, -199], v: .2, uhel: 0 }]);
  const v = OS.prazdny(), r = OS.podklad(v, z, 'Podklad kat'); a(r.prvku > 5); v.zmen(v.model, [], [{ t: 'blok', spod: true, hl: '0', nazev: 'Podklad kat', p: [0, 0], sx: 1000, sy: 1000, uhel: 0, at: [] }]); const w = OS.cti(OS.zapis(v)), o = w.rozsah(w.model); blizko(o[0], 0, 1); blizko(o[2], 20000, 400); a(![...w.hladiny.keys()].includes('Skryté')); a.equal(w.rovne(w.model).length, 0); a(w.rozloz(w.model.prvky[0]).chyt.length > 4);
});
t('velký podklad jde uložit a znovu otevřít', () => { const z = OS.prazdny(), n = 40000; z.zmen(z.model, [], Array.from({ length: n }, (_, i) => obd(i * 10, 0, 5, 5))); const v = OS.prazdny(); OS.podklad(v, z, 'Podklad velký'); v.zmen(v.model, [], [{ t: 'blok', spod: true, hl: '0', nazev: 'Podklad velký', p: [0, 0], sx: 1, sy: 1, uhel: 0, at: [] }]); const w = OS.cti(OS.zapis(v)); a.equal(w.bloky.get('Podklad velký').prvky.length, n); a.equal(w.rozloz(w.model.prvky[0]).g.length, n); });
t('připomínka pro agenta projde souborem tam i zpět a netiskne se', () => {
  require('../vykres/pripominky.js'); const fs = require('fs'), f = require('path').join(fs.mkdtempSync(require('os').tmpdir() + '/os-'), 'a.dxf'), A = require('../nastroje/agent.js'), v = OS.prazdny(); v.zmen(v.model, [], [obd(0, 0, 900, 900), OS.vytvorPripominku(v, { cislo: 1, text: 'Posuň okno\no 200 mm; víc doleva', stav: 'predano', druh: 'aplikace', oblast: [0, 0, 1000, 1000] }, [1000, 1000], 50, 'Standard')]); fs.writeFileSync(f, OS.zapis(v));
  const w = A.otevri(f), [q] = OS.vsechnyPripominky(w); a.deepEqual([q.cislo, q.text, q.stav, q.oblast], [1, 'Posuň okno / o 200 mm; víc doleva', 'predano', [0, 0, 1000, 1000]]); a.equal(w.hladiny.get('Připomínky').tisk, false); a.equal(A.okoli(w, q).prvky.length, 1);
  a.equal(q.druh, 'aplikace'); A.vyrid(w, 1, 'Posunuto o 200 mm'); A.uloz(w); const [z] = OS.vsechnyPripominky(A.otevri(f)); a.deepEqual([z.stav, z.odpoved], ['hotovo', 'Posunuto o 200 mm']); a.equal(fs.readdirSync(require('path').join(f, '../zálohy')).length, 1); fs.utimesSync(f, 1, 1); a.throws(() => A.uloz(w), /mezitím/);
});
t('text kóty s odkazem přežije uložení', () => { const v = OS.prazdny(), k = { t: 'kota', hl: 'Kóty', a: [0, 0], b: [300, 0], p: [0, -500], v: 125, uhel: 0, tp: [900, -900], odk: true, styl: 'Standard' }; const n = v.kresbaKoty(k).length, m = v.kresbaKoty({ ...k, odk: false }).length; a.equal(n - m, 2); v.zmen(v.model, [], [k]); const w = OS.cti(OS.zapis(v)).model.prvky[0]; a.equal(w.odk, true); blizko(w.tp[0], 900, 5); });
t('náhledy bloků z cizího CADu se zahodí, výkres zůstane', () => { const v = OS.prazdny(); v.zmen(v.model, [], [obd(0, 0, 9, 9)]); const t = OS.zapis(v), i = t.indexOf('BLOCK_RECORD', t.indexOf('AcDbBlockTableRecord')), k = t.indexOf('\r\n  0', t.indexOf('AcDbBlockTableRecord')) > 0 ? t.indexOf('\r\n  0', t.indexOf('AcDbBlockTableRecord')) : t.search(/\r\n\s*0\r\nENDTAB/); const z = t.lastIndexOf('AcDbBlockTableRecord') + 'AcDbBlockTableRecord'.length, velky = t.slice(0, z) + '\r\n310\r\n' + Array(50000).fill('A'.repeat(250)).join('\r\n310\r\n') + t.slice(z); a(velky.length > 1e7); const c = OS.bezNahledu(velky); a(c.length < 1e5, c.length); a.equal(OS.cti(velky).model.prvky.length, 1); });
t('tloušťka čáry mimo řadu DXF se zaokrouhlí', () => { const v = OS.prazdny(); v.zmen(v.model, [], [{ ...obd(0, 0, 9, 9), tl: .52 }, { ...obd(0, 0, 5, 5), tl: .715 }]); a.deepEqual(OS.cti(OS.zapis(v)).model.prvky.map(e => e.tl), [.53, .7]); });
t('ořezávací čára ořízne všechno, co kříží', () => {
  const v = OS.prazdny(), x = [10, 20, 30].map(i => cara([[i, 0], [i, 100]])), hrana = cara([[0, 50], [40, 50]]), mimo = cara([[90, 0], [90, 100]]); v.model.prvky = [...x, hrana, mimo]; const f = (e, p, z) => OS.orizni(e, p, us(v).filter(q => q[2] !== z)), { st, no } = OS.podelCary(v, v.model.prvky, [0, 80], [40, 80], f);
  a.equal(st.length, 3); a.deepEqual(no.map(q => q.b), [10, 20, 30].map(i => [[i, 0], [i, 50]])); const d = cara([[0, 0], [100, 0]]), w = OS.prazdny(); w.model.prvky = [d, ...[20, 40, 60, 80].map(i => cara([[i, -5], [i, 5]]))]; const r = OS.podelCary(w, [d], [-1, 0], [0, 1], f); a.equal(r.st.length, 0);
});
t('zapracovaná připomínka se nekreslí', () => { const v = OS.prazdny(); v.zmen(v.model, [], [OS.vytvorPripominku(v, { cislo: 1, text: 'a', stav: 'hotovo' }, [0, 0], 1), OS.vytvorPripominku(v, { cislo: 2, text: 'b', stav: 'dotaz' }, [0, 0], 1)]); a.deepEqual(OS.vsechnyPripominky(OS.cti(OS.zapis(v))).map(q => !!q.e.skryty), [true, false]); });
t('přesun do zrcadla a zpět vrátí původní čáru', () => { const e = cara([[1, 2, .5], [7, 3]]), z = OS.M.zrcadli([0, 0], [3, 1]), r = OS.preved(OS.preved(e, z), z); e.b.forEach((p, i) => p.forEach((c, j) => blizko(c, r.b[i][j]))); });
t('DWG se odmítne srozumitelně', () => a.throws(() => OS.dekoduj(new TextEncoder().encode('AC1032\0\0\0').buffer), /DWG/));
t('šrafa jde v souboru pod čáry', () => { const v = OS.cti(OS.zapis((() => { const w = OS.prazdny(); w.zmen(w.model, [], [obd(0, 0, 9, 9)]); return w; })())); v.zmen(v.model, [], [{ t: 'srafa', spod: true, hl: 'Šrafy', hr: [[[0, 0], [9, 0], [9, 9]]], vzor: 'Zdivo', rady: OS.radyVzoru('Zdivo', 1) }]); a.deepEqual(OS.cti(OS.zapis(v)).model.prvky.map(e => e.t), ['srafa', 'cara']); });
t('výkresy nikam nic neposílají (síť jen pro hlášení chyb) a nemají balíčky', () => { const k = path.join(__dirname, '..'), h = fs.readFileSync(path.join(k, 'index.html'), 'utf8'); a(/default-src 'none'/.test(h)); const cs = /connect-src ([^;"]*)/.exec(h); a(!cs || cs[1].trim() === 'https://api.github.com https://*.workers.dev', 'síť smí jen hlášení chyb'); a(!fs.existsSync(path.join(k, 'package.json')) && !fs.existsSync(path.join(k, 'node_modules'))); for (const f of fs.readdirSync(path.join(k, 'vykres'))) a(!/\bfetch\(|XMLHttpRequest|https?:\/\/(?!www\.w3\.org)/.test(fs.readFileSync(path.join(k, 'vykres', f), 'utf8')), f); });
const svah = v => { const L = []; for (let i = 0; i <= 20; i++) L.push({ t: 'cara', hl: '0', b: [[-30000, i * 2000 - 20000], [0, i * 2000 - 20000], [30000, i * 2000 - 20000]], uz: false, ev: 100000 + i * 200 }); v.zmen(v.model, [], L); }; // svah 10 %, v y = 0 je 102,00
t('výška prvku přežije uložení, i po zkrácení skloněné čáry', () => {
  const v = OS.prazdny(); v.zmen(v.model, [], [{ ...cara([[0, 0], [5, 5], [9, 0]]), ev: 793200 }, { ...cara([[0, 0], [10, 0]]), vz3: [[0, 0, 100], [10, 0, 200]] }]); const w = OS.cti(OS.zapis(v)), [a1, b1] = w.model.prvky; a.equal(a1.ev, 793200); a.equal(OS.vyskaBodu(b1, 1), 200);
  w.zmen(w.model, [b1], [{ ...OS.kopie(b1), b: [[0, 0], [5, 0]] }]); blizko(OS.vyskaBodu(OS.cti(OS.zapis(w)).model.prvky[1], 1), 150);
});
t('terén: výška na svahu, rovina, kubatury proti přesnému výpočtu', () => {
  const v = OS.prazdny(); svah(v); const T = OS.teren(v); a.equal(T.krok, .2); blizko(T.h([1234, 0]), 102, .002); blizko(T.h([0, 5500]), 102.55, .002); a.equal(T.h([0, 99000]), null);
  const b = [[-5000, -5000], [5000, -5000], [5000, 5000], [-5000, 5000]], r = { b, p: [0, 0], vyska: 102, spad: 0, smer: 0, vykop: 0, nasyp: 0 }, g = OS.spoctiTeren(T, [r]); blizko(g.vykop, 12.5, .4); blizko(g.nasyp, 12.5, .4); blizko(OS.vyrovnejRovinu(T, [r], 0), 102, .03);
  const s = OS.spoctiTeren(T, [{ ...r, vykop: 2, nasyp: 2 }]); a(s.vykop > 13 && s.nasyp > 13); const R = OS.pripravRoviny({ model: { prvky: [] } }, T); a.equal(R.length, 0);
});
t('terén: rovina ve spádu, výšky v rozích a nové vrstevnice se uloží', () => {
  const v = OS.prazdny(); svah(v); const o = obd(-4000, -4000, 8000, 8000); v.zmen(v.model, [], [o, OS.vytvorRovinu(v, { vyska: 102, spad: 5, smer: 0, vykop: 1, nasyp: 1 }, [0, 0], 100, 'Standard')]); const T = OS.teren(v), R = OS.pripravRoviny(v, T); blizko(OS.vyskaV(T, R, [2000, 0]).nova, 101.9, 1e-6); blizko(OS.vyskaV(T, R, [0, 15000]).nova, OS.vyskaV(T, R, [0, 15000]).puvodni);
  const q = OS.prepoctiTeren(v, { k: 100, styl: 'Standard' }); v.zmen(v.model, q.smaz, q.nove); const w = OS.cti(OS.zapis(v)), n = w.model.prvky.filter(e => e.hl === OS.HLADINY_TERENU.nove && e.t === 'cara'); a(n.length > 3); a(n.every(e => e.ev > 1e5)); a.equal(OS.roviny(w)[0].spad, 5); a.equal(OS.teren(w).car, 21); a.equal(OS.prepoctiTeren(w, { k: 100, styl: 'Standard' }).smaz.length, q.nove.length);
  const z = OS.prazdny(); svah(z); z.zmen(z.model, [], [o, OS.vytvorRovinu(z, { vyska: 102, spad: 0, vykop: 1, nasyp: 1, rohy: [101, 101, 103, 103] }, [0, 0], 100, 'Standard')]); const U = OS.teren(z), Q = OS.pripravRoviny(z, U); blizko(OS.vyskaV(U, Q, [1000, 0]).nova, 102, 1e-6); blizko(OS.vyskaV(U, Q, [0, 2000]).nova, 102.5, 1e-6);
});
t('kóta z cizího souboru drží svou velikost, i když styl v souboru nesedí', () => {
  const v = OS.prazdny(); v.kotStyly.set('K50', { txt: 125, asz: 75, exo: 250, exe: 62.5, dle: 0, gap: 31.25, lfac: 1, dec: 0, nuly: false, lwd: -2, lwe: -2, tmove: 0 }); v.zmen(v.model, [], [{ t: 'kota', hl: 'Kóty', a: [0, 0], b: [4000, 0], p: [0, -900], uhel: 0, v: 125, styl: 'Standard', ks: 'K50' }]);
  const zly = OS.zapis(v).replace(/(DIMSTYLE[\s\S]*?\r\n  2\r\nK50\r\n[\s\S]*?\r\n 41\r\n)[\d.]+([\s\S]*?\r\n140\r\n)[\d.]+/, '$12.5$22.5'), w = OS.cti(zly), e = w.model.prvky[0]; a.equal(w.kotStyly.get('K50').txt, 2.5); a.equal(e.v, 125); blizko(w.stylKoty(e).txt, 125); blizko(w.stylKoty(e).asz, 75);
  const n = OS.uchopy(e)[2][1]([2000, -1500]); a(!n.g); blizko(w.kresbaKoty(n).find(q => q.t === 'text').v, 125); w.zmen(w.model, [e], [n]); blizko(OS.cti(OS.zapis(w)).model.prvky[0].v, 125);
  blizko(OS.preved(e, OS.M.meritko(2, [0, 0])).kp.txt, 250);
});
t('šablona: hladiny sítí, typy čar i vlnovka izolace přežijí uložení', () => {
  const v = OS.sablona(OS.prazdny()); a(v.hladiny.has('SIT_vodovod') && v.hladiny.has('KO NN') && v.hladiny.has('Konstrukce v řezu')); a.equal(v.hladiny.get('MW').typ, 'IZOLACE'); a(v.kotStyly.has('KS_50'));
  v.zmen(v.model, [], [{ t: 'cara', hl: 'MW', b: [[0, 0], [5000, 0]], uz: false }, { t: 'cara', hl: 'SIT_kanal_spl', b: [[0, 500], [5000, 500]], uz: false, typ: 'CSN_CERCH_2T' }]); const t = OS.zapis(v), w = OS.cti(t); a.equal(w.hladiny.get('SIT_kanal_spl').barva, '#964b00'); a.equal(w.typy.get('IZOLACE').vzor.filter(q => q.tvar === 134).length, 2); a(/ltypeshp\.shx/.test(t)); a.equal(w.typy.get('CSN_CERCH_2T').vzor.length, 6); a.equal(OS.cti(OS.zapis(w)).hladiny.size, w.hladiny.size);
  blizko(OS.sablona(OS.prazdny('m')).kotStyly.get('KS_50').txt * 1000, v.kotStyly.get('KS_50').txt);
});
t('hydroizolace: jedna čára s typem, přežije uložení', () => { const v = OS.sablona(OS.prazdny()); a.equal(v.hladiny.get('Hydroizolace').typ, 'Hydroizolace'); v.zmen(v.model, [], [{ t: 'cara', hl: 'Hydroizolace', b: [[0, 0], [3000, 0], [3000, 2000]], uz: false, mt: 2 }]); const w = OS.cti(OS.zapis(v)); a.equal(w.model.prvky.length, 1); a.equal(w.hladiny.get('Hydroizolace').typ, 'Hydroizolace'); a.equal(w.model.prvky[0].mt, 2); a.equal(w.typy.get('Hydroizolace').vzor[0].d, 5); a.equal(w.typy.get('Hydroizolace').vzor[1].d, -5); });
t('šrafa u pásu hydroizolace končí na kraji pásu, ne na ose; okraje jen počítá, ukládá se osa', () => {
  const v = OS.sablona(OS.prazdny()), k = 50, d = .5 * k; v.zmen(v.model, [], [obd(0, 0, 1000, 1000), { t: 'cara', hl: 'Hydroizolace', b: [[0, 500], [1000, 500]], uz: false }]);
  blizko(OS.pulPasu(v.typy.get('Hydroizolace'), k), d); const ys = h => h[0].map(q => q[1]), u = v.rovne(v.model, null, () => k);
  const dole = OS.oblast([500, 200], u), nahore = OS.oblast([500, 800], u); blizko(Math.max(...ys(dole)), 500 - d, 1e-6); blizko(Math.min(...ys(nahore)), 500 + d, 1e-6);
  const pas = OS.oblast([500, 505], u); blizko(Math.min(...ys(pas)), 500 - d, 1e-6); blizko(Math.max(...ys(pas)), 500 + d, 1e-6);
  blizko(Math.max(...ys(OS.oblast([500, 200], us(v)))), 500, 1e-6); // bez měřítka popisů zůstává osa (ořez a ostatní příkazy)
  const o = v.okrajePasu(v.model.prvky[1], k); a.equal(o.cary.length, 4); a.deepEqual(o.cary[0][0], [[0, 500 + d], [1000, 500 + d]]); a.deepEqual(o.cary[1][0], [[0, 500 - d], [1000, 500 - d]]);
  a.equal(v.okrajePasu(v.model.prvky[0], k), null); const w = OS.cti(OS.zapis(v)); a.deepEqual(w.model.prvky[1].b, [[0, 500], [1000, 500]]); a.equal(w.model.prvky.length, 2);
  v.typy.set('IZOLACE', { nazev: 'IZOLACE', popis: '', vzor: [{ d: .00254, f: 0 }, { d: -2.54, f: 4, tvar: 134, s: 2.54, x: -2.54 }] }); const iz = { t: 'cara', hl: '0', typ: 'IZOLACE', b: [[0, 0], [100, 0]], uz: false };
  blizko(v.okrajePasu(iz, 2).cary[0][0][0][1], 2.54 * 5 * 2); blizko(v.pasIzolace(iz, 2).map(q => q[1]).reduce((x, y) => Math.max(x, y)), 2.54 * 5 * 2); // vlnovka: stejná šířka jako kresba a převod na šrafu
});
t('šrafa: hustota se řídí měřítkem', () => { const krok = r => Math.hypot(r[0][3], r[0][4]), a5 = OS.radyVzoru('Zdivo', 5), a50 = OS.radyVzoru('Zdivo', 50); blizko(krok(a50) / krok(a5), 10); blizko(krok(OS.upravRady(a50, .1)), krok(a5)); });
t('otvor projde i zateplením', () => { const v = OS.prazdny(); v.zmen(v.model, [], [cara([[0, 0], [6000, 0]]), cara([[0, 300], [6000, 300]]), cara([[0, -200], [6000, -200]])]); const w = OS.stena(v, v.model.prvky, [3000, 150], 10); a.equal(w.t, 300); a.equal(w.iz, 200); a.equal(w.izs, 'B');
  const e = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.OKNO, t: w.t, iz: w.iz, izs: w.izs }, w.o, w.u, H), o = OS.otvor(e); a.equal(o.iz, 200); a.equal(o.izs, 'B'); const y = v.bloky.get(e.nazev).prvky.filter(q => q.maska).flatMap(q => q.hr[0].map(w => w[1])); a(Math.min(...y) <= -350 && Math.max(...y) >= 150, 'maska musí zakrýt stěnu i zateplení');
  const bez = OS.stena(v, [v.model.prvky[0], v.model.prvky[1]], [3000, 150], 10); a.equal(bez.iz, 0); a.equal(OS.otvor(OS.srovnejOtvor(v, { ...e, sy: -1 })).izs, 'A'); });
t('přesah izolace přes rám: průhled v zateplení je užší o přesah, stěna zůstane, bez zateplení nic nedělá', () => {
  const v = OS.prazdny(), O = { ...OS.VYCHOZI_OTVOR.OKNO, s: 1500, t: 300 }, okno = o => { const e = OS.vytvorOtvor(v, { ...O, ...o }, [0, 0], 0, H), P = v.bloky.get(e.nazev).prvky, M = P.filter(q => q.maska).map(q => OS.ram(q.hr[0])); return { e, M, P }; };
  for (const [izs, k] of [['A', 1], ['B', -1]]) { const { e, M, P } = okno({ iz: 200, izs }); a(e.nazev.endsWith('-P40x50')); a.deepEqual([OS.otvor(e).pi, OS.otvor(e).pn], [40, 50]); a.equal(M.length, 2); blizko(M[0][2], 750); blizko(M[1][2], 710); blizko(k > 0 ? M[0][3] : -M[0][1], 150); blizko(k > 0 ? M[1][3] : -M[1][1], 370); a(P.some(q => q.b && q.b.length === 3 && Math.abs(q.b[2][0] - 710) < 1e-6 && Math.abs(q.b[2][1] - k * 350) < 1e-6)); a.equal(OS.otvor(OS.srovnejOtvor(v, { ...e, sy: -1 })).izs, izs === 'A' ? 'B' : 'A'); }
  const pred = okno({ iz: 200, izs: 'A', smer: 'P' }); blizko(pred.M[0][3], 230); blizko(pred.M[1][3], 370); a.equal(okno({ iz: 60, izs: 'A', smer: 'P' }).M.length, 1, 'rám vyplní celou izolaci, není přes co přesahovat');
  const { e } = okno({ iz: 200, izs: 'A' }), nula = OS.upravOtvor(v, e, { pi: 0, pn: 0 }); a(!/-P/.test(nula.nazev)); a.equal(v.bloky.get(nula.nazev).prvky.filter(q => q.maska).length, 1); a.equal(OS.vyrobekOtvoru(OS.otvor(e)), OS.vyrobekOtvoru(OS.otvor(nula)), 'přesah nemění výrobek'); a(!/-P/.test(okno({}).e.nazev));
  const d = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.DVERE, s: 900, t: 300, zub: 50, iz: 160, izs: 'B', pi: 40, pn: 50 }, [0, 0], 0, H); a.equal(v.bloky.get(d.nazev).prvky.filter(q => q.maska).length, 2); v.zmen(v.model, [], [e, d]); const w = OS.cti(OS.zapis(v)); a.deepEqual(w.model.prvky.map(q => OS.otvor(q)), [e, d].map(q => OS.otvor(q)));
});
t('osa se značkou: čára, kroužek a označení', () => { const v = OS.prazdny(), o = OS.osa(v, [0, 0], [0, 8000], '1', 50, 'Osy', 'Standard'); a.deepEqual(o.map(e => e.t), ['cara', 'kruh', 'text']); a.equal(o[2].s, '1'); blizko(o[0].b[0][1], -400); blizko(o[0].b[1][1], 8400); blizko(o[1].s[1], -600); a.equal(OS.dalsiOsa(['1', '2', 'A'], true), '3'); a.equal(OS.dalsiOsa(['1', 'A', 'B'], false), 'C'); a.equal(OS.dalsiOsa([], false), 'A'); });
t('soubor .lin: čárky, text a vlnovka', () => { const T = OS.ctiLin(';komentář\r\n*ZKOUŠKA,Zkouška __ . __\r\nA,3,-1.5,0,-1.5\r\n*VODA_Z,Voda ---- V ----\nA,12,-5,["V",STANDARD,S=2.5,R=0.0,X=-2,Y=-1.25],-5\n*VLNA_Z,vlnovka\nA,.01,-2.5,[BAT,ltypeshp.shx,x=-2.5,s=2.5],-5,[BAT,ltypeshp.shx,r=180,x=2.5,s=2.5],-2.5\n*CIZI,tvar\nA,25,[PLOT,cizi.shx,s=3.5],25\n*PRAZDNA,nic\nA\n'); a.deepEqual(T.map(q => q.nazev), ['ZKOUŠKA', 'VODA_Z', 'VLNA_Z', 'CIZI']); a.deepEqual(T[0].vzor.map(q => q.d), [3, -1.5, 0, -1.5]); a.equal(T[1].vzor[1].text, 'V'); a.equal(T[1].vzor[1].s, 2.5); a.equal(T[1].vzor[1].x, -2); a.equal(T[2].vzor[1].tvar, 134); blizko(T[2].vzor[2].r, Math.PI); a.equal(T[3].vzor[0].cizi, 'PLOT'); a.equal(T[3].vzor.length, 2);
  const v = OS.prazdny(); v.typy.set('VODA_Z', T[1]); v.zmen(v.model, [], [{ t: 'cara', hl: H, b: [[0, 0], [5000, 0]], uz: false, typ: 'VODA_Z' }]); const w = OS.cti(OS.zapis(v)).typy.get('VODA_Z'); a.equal(w.vzor.length, 3); a.equal(w.vzor[1].text, 'V'); });
t('typ čáry se značkou z cizího .shx: hlásí jen použité a po výměně za přednastavený už ne', () => { const v = OS.prazdny(), c = typ => ({ t: 'cara', hl: H, b: [[0, 0], [5000, 0]], uz: false, typ }), z = (n, tvar) => v.typy.set(n, { nazev: n, popis: '', vzor: [{ d: 7 }, { d: -7, f: 4, tvar }, { d: -7 }] });
  z('CIZI_VODA', 2); z('CIZI_NEPOUZITY', 3); z('VLNA', 134); v.zmen(v.model, [], [c('VLNA')]); a.deepEqual(v.typyBezZnacky().typy, []); v.zmen(v.model, [], [c('CIZI_VODA')]); a.deepEqual(v.typyBezZnacky().typy, ['CIZI_VODA']);
  const w = OS.cti(OS.zapis(v)); a.deepEqual(w.typyBezZnacky(), { typy: ['CIZI_VODA'], soubory: ['ltypeshp.shx'] }); w.zmen(w.model, w.model.prvky.filter(e => e.typ === 'CIZI_VODA'), [c('VODOVOD')]); a.deepEqual(w.typyBezZnacky().typy, []);
  w.zmenHladinu(H, { typ: 'CIZI_VODA' }); a.deepEqual(w.typyBezZnacky().typy, []); w.zmen(w.model, [], [c()]); a.deepEqual(w.typyBezZnacky().typy, ['CIZI_VODA'], 'typ z hladiny'); });
t('soubor .pat: řady šrafy a jejich měřítko', () => { const m = OS.ctiPat(';;\r\n*SOLID, výplň\r\n45, 0,0, 0,.125\r\n*ZKOUŠKA 1, dvě řady\r\n45, 0, 0, 0, 2\r\n135, 0, 0, 0, 4, 3, -1\r\n*PRAZDNY, nic\r\n'); a.deepEqual([...m.keys()], ['ZKOUŠKA 1']); const q = m.get('ZKOUŠKA 1'); a.equal(q.length, 2); a.deepEqual(q[1][5], [3, -1]); OS.VZORY['ZKOUŠKA 1'] = q; const rr = OS.radyVzoru('ZKOUŠKA 1', 50); blizko(Math.hypot(rr[0][3], rr[0][4]), 100); blizko(rr[0][0], Math.PI / 4); delete OS.VZORY['ZKOUŠKA 1']; });
t('výchozí knihovna: support/ a vykres/podpora.js jsou stejné, všechno jde přečíst', () => { const K = path.join(__dirname, '..', 'support'), lin = fs.readFileSync(path.join(K, 'autoed.lin'), 'utf8'), pat = fs.readFileSync(path.join(K, 'autoed.pat'), 'utf8'); a.equal(OS.PODPORA.shp, fs.readFileSync(path.join(K, 'autoed.shp'), 'utf8'), 'spusť node nastroje/podpora.js'); a.equal(OS.PODPORA.lin, lin, 'spusť node nastroje/podpora.js'); a.equal(OS.PODPORA.pat, pat, 'spusť node nastroje/podpora.js');
  const T = OS.TYPY_PODPORY, P = OS.ctiPat(pat); a.equal(T.length, (lin.match(/^\*/gm) || []).length); a.equal(P.size, (pat.match(/^\*/gm) || []).length); a(T.length >= 45 && P.size >= 25); a(!T.some(q => q.vzor.some(w => w.cizi)), 'typy čar nesmí chtít cizí soubor tvarů');
  for (const q of T) { a(/^[A-Z0-9_]+$/.test(q.nazev), q.nazev); a(q.vzor.length >= 2 && q.vzor[0].d >= 0, q.nazev); } for (const [n, q] of P) { a(/^[A-Z0-9_]+$/.test(n), n); a(OS.VZORY[n] && OS.POPISY_VZORU[n], n); for (const w of q) a(w[4] !== 0, n + ': rozteč nesmí být nula'); a(OS.radyVzoru(n, 50).length === q.length); }
  for (const n of ['ZDIVO_STREDNI', 'EPS', 'IZOLACE_MEKKA']) a(OS.VZORY[n]); for (const n of ['IZOLACE_VLNOVKA', 'VODOVOD', 'KANALIZACE_SPLASKOVA', 'PLYN_NTL', 'ELEKTRO_NN', 'ELEKTRO_NN_NADZ']) a(T.find(q => q.nazev === n), n); a.equal(T.find(q => q.nazev === 'PLYN_NTL').vzor[1].znak, 'PLYN_1'); a.equal(T.find(q => q.nazev === 'HORKOVOD').vzor[1].text, 'HV'); for (const q of T) for (const w of q.vzor) if (w.znak) a(OS.TVARY.has(w.znak), q.nazev + ': chybí značka ' + w.znak); a.equal(T.find(q => q.nazev === 'IZOLACE_VLNOVKA').vzor[1].tvar, 134); });
t('značky sítí: soubor tvarů, oblouk a návrat značky po uložení', () => { const m = OS.ctiShp(';; zkouška\n*130,12,ZK\n002,008,(10,0),001,008,(20,0),00C,\n(0,-20,-127),0\n'); const c = m.get('ZK'); a.equal(c.length, 1); a.deepEqual(c[0][0], [10, 0]); a.deepEqual(c[0][1], [30, 0]); const k = c[0][c[0].length - 1]; blizko(k[0], 30); blizko(k[1], -20); const nej = Math.max(...c[0].map(q => q[0])); blizko(nej, 40, .2);
  a(OS.TVARY.size >= 15); for (const [n, q] of OS.TVARY) { const x = q.flat().map(w => w[0]), y = q.flat().map(w => w[1]); a(Math.max(...x) <= 90.01 && Math.min(...x) >= -10.01 && Math.max(...y) <= 15 && Math.min(...y) >= -15, n + ': značka je mimo rozměr'); }
  const v = OS.prazdny(), T = OS.TYPY_PODPORY.find(q => q.nazev === 'VODOVOD'); v.typy.set('VODOVOD', { ...T, vzor: T.vzor.map(q => ({ ...q })) }); v.zmen(v.model, [], [{ t: 'cara', hl: H, b: [[0, 0], [9000, 0]], uz: false, typ: 'VODOVOD' }]); const t = OS.zapis(v); a(!/autoed\.shx/i.test(t), 'do DXF nesmí jít odkaz na soubor tvarů'); a.equal(OS.cti(t).typy.get('VODOVOD').vzor[1].znak, 'VODOVOD'); });
t('vlnovka izolace drží skutečnou tloušťku i po změně měřítka, hydroizolace se dál řídí papírem', () => {
  const v = OS.prazdny(), T = OS.TYPY_PODPORY.find(q => q.nazev === 'IZOLACE_VLNOVKA'); v.typy.set(T.nazev, { ...T, vzor: T.vzor.map(q => ({ ...q })) }); v.meritko = 50; const sire = m => 2 * OS.pulPasu(v.typy.get(T.nazev), v.ltscale * m, v.model.prvky[0].mt || 1);
  v.zmen(v.model, [], [{ t: 'cara', hl: H, typ: T.nazev, b: [[0, 0], [5000, 0]], uz: false, mt: 160 / (2 * OS.pulPasu(T, v.ltscale * 50)) }, { t: 'cara', hl: H, typ: 'Hydroizolace', b: [[0, 500], [5000, 500]], uz: false }]); blizko(sire(50), 160, 1e-6);
  OS.zmenMeritko(v, 50, 100); blizko(sire(100), 160, 1e-6); a.equal(v.model.prvky.find(e => e.typ === 'Hydroizolace').mt, undefined); v.zpet(); blizko(sire(50), 160, 1e-6);
});
t('ostění v zateplení je stejně silné jako ve zdivu, starší výkres se srovná při úpravě otvoru', () => {
  for (const [D, dal] of [['OKNO', { pi: 40, pn: 50 }], ['OKNO', { pi: 0, pn: 0 }], ['DVERE', {}]]) for (const izs of 'AB') {
    const v = OS.prazdny(), k = izs === 'A' ? 1 : -1, e = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR[D], s: 1000, t: 300, zub: 0, iz: 160, izs, ...dal }, [0, 0], 0, H), venku = w => w.bloky.get(e.nazev).prvky.filter(q => q.t === 'cara' && !q.uz && q.b.some(p => Math.abs(p[1] - k * 310) < 1e-6) && q.b.some(p => Math.abs(p[1] - k * 150) < 1e-6));
    a.deepEqual(venku(v).map(q => q.tl), [.6, .6]); venku(v).forEach(q => { q.tl = .3; }); v.zmen(v.model, [], [e]);
    const w = OS.cti(OS.zapis(v)), f = w.model.prvky[0], pocet = w.bloky.get(e.nazev).prvky.length; a.deepEqual(venku(w).map(q => q.tl), [.3, .3], 'otevření výkres nemění'); w.zmen(w.model, [f], [OS.upravOtvor(w, f, {})]);
    const x = OS.cti(OS.zapis(w)); a.deepEqual(venku(x).map(q => q.tl), [.6, .6]); a.equal(x.bloky.get(e.nazev).prvky.length, pocet, 'v bloku nic nepřibylo ani nezmizelo'); }
});
t('dveře v nosné stěně: ostění se zubem a zárubeň podle vzoru (800 ve stěně 300: otvor 1000, u křídla 900 do hloubky 100, zárubně 50 × 50)', () => { const v = OS.prazdny(), e = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.DVERE, s: 800, t: 300, zub: 50, smer: 'V', zaves: 'P' }, [0, 0], 0, H), o = OS.otvor(e); a.equal(o.zub, 50); a(/-Z50$/.test(e.nazev)); const P = v.bloky.get(e.nazev).prvky, C = P.filter(q => q.t === 'cara'), ma = (q, ...b) => q.b.length === b.length && b.every((w, i) => Math.abs(q.b[i][0] - w[0]) < 1e-6 && Math.abs(q.b[i][1] - w[1]) < 1e-6);
  for (const k of [-1, 1]) { a(C.some(q => q.tl === .6 && !q.uz && ma(q, [k * 500, -150], [k * 500, 50], [k * 450, 50], [k * 450, 150])), 'ostění se zalomením'); a(C.some(q => q.uz && q.tl === .3 && ma(q, [k * 400, 75], [k * 450, 75], [k * 450, 125], [k * 400, 125])), 'zárubeň 50 × 50, 25 mm od líce'); }
  for (const y of [75, 125]) a(C.some(q => q.tl === .15 && ma(q, [-400, y], [400, y])), 'hrana prahu mezi zárubněmi'); const ob = P.find(q => q.t === 'oblouk'); blizko(ob.s[0], 400); blizko(ob.s[1], 125); blizko(ob.r, 800); a(C.some(q => q.uz && ma(q, [400, 125], [360, 125], [360, 925], [400, 925])), 'křídlo visí na líci zárubně');
  const m = P.find(q => q.maska).hr[0]; a.equal(m.length, 8); blizko(Math.max(...m.map(q => q[0])), 500); a(m.some(q => Math.abs(q[0] - 450) < 1e-6 && q[1] > 150)); const rovne = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.DVERE, s: 900, t: 300, zub: 0 }, [0, 0], 0, H); a(!/-Z/.test(rovne.nazev)); a.equal(OS.otvor(rovne).zub, undefined); blizko(Math.max(...v.bloky.get(rovne.nazev).prvky.filter(q => q.t === 'cara').flatMap(q => q.b.map(w => Math.abs(w[0])))), 450); a.equal(OS.otvor(OS.cti(OS.zapis((v.zmen(v.model, [], [e]), v))).model.prvky[0]).zub, 50); });
const dvere = (z, v = OS.prazdny()) => { const e = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.DVERE, ...z }, [0, 0], 0, H), P = v.bloky.get(e.nazev).prvky; return { v, e, o: OS.otvor(e), P, C: P.filter(q => q.t === 'cara'), O: P.filter(q => q.t === 'oblouk').map(q => [...q.s, q.r].map(Math.round)).sort((a, b) => a[0] - b[0]) }; };
t('dveře a okna bez nového členění mají stejný název i kresbu jako dřív', () => { const v = OS.prazdny(), o = [], D = OS.VYCHOZI_OTVOR.DVERE; // otisk vznikl z programu před přidáním asymetrických křídel, pevných dílů a nadsvětlíku
  const dej = z => { const e = OS.vytvorOtvor(v, z, [10, 20], .3, '0'), P = v.bloky.get(e.nazev).prvky; o.push([e.nazev, e.at, P]); const w = OS.prazdny(), n = OS.vytvorOtvor(w, OS.otvor(e), [10, 20], .3, '0'); a.equal(n.nazev, e.nazev); a.deepEqual(w.bloky.get(n.nazev).prvky, P); };
  for (const typ of 'JDPO') for (const zaves of 'LP') for (const smer of 'VN') for (const dal of [{}, { t: 300, zub: 50 }, { t: 300, zub: 80, iz: 200, izs: 'B', m: 50, d: -950 }]) dej({ ...D, s: 900, typ, zaves, smer, ...dal });
  for (const typ of '1234') for (const smer of 'SVNPQ') dej({ ...OS.VYCHOZI_OTVOR.OKNO, typ, smer });
  a.equal(o[0][0], 'OS-DVERE-J-900x1970-115-LV'); a.equal(o.length, 68); a.equal(require('crypto').createHash('sha1').update(JSON.stringify(o, (k, h) => typeof h === 'number' ? +h.toFixed(4) + 0 : h)).digest('hex'), 'ab9a174f292d32ebd7e2b09000035a4862613abc'); });
t('asymetrické dveře: hlavní křídlo na straně závěsu, vedlejší se dopočítá, nesmyslná šířka se opraví', () => {
  const l = dvere({ typ: 'A', s: 1250, hk: 900, zaves: 'L' }); a(/-K900$/.test(l.e.nazev)); a.deepEqual(l.O, [[-625, 58, 900], [625, 58, 350]]); a.deepEqual(dvere({ typ: 'A', s: 1250, hk: 900, zaves: 'P' }).O, [[-625, 58, 350], [625, 58, 900]]);
  a.equal(dvere({ typ: 'A', s: 1250 }).o.hk, 850, 'bez zadání dvě třetiny'); a.equal(dvere({ typ: 'A', s: 1250, hk: 2000 }).o.hk, 1150); a.equal(dvere({ typ: 'A', s: 1250, hk: 200 }).o.hk, 625); a.equal(OS.otvor(OS.upravOtvor(l.v, l.e, { s: 900 })).hk, 800); a.equal(OS.otvor(OS.upravOtvor(l.v, l.e, { typ: 'J' })).hk, undefined); });
t('pevný díl: křídla jsou jen v průchodu, pevný díl nemá oblouk, funguje i v ostění se zubem', () => {
  const j = dvere({ s: 1300, bl: 400, zaves: 'L' }); a(/-F400x0$/.test(j.e.nazev)); a.deepEqual(j.O, [[-250, 58, 900]]); a(j.C.some(q => q.tl === .15 && Math.abs(q.b[0][0] + 600) < 1e-6 && Math.abs(q.b[1][0] + 300) < 1e-6), 'výplň mezi rámem a sloupkem');
  a.deepEqual(dvere({ typ: 'D', s: 2100, bl: 300, bp: 300 }).O, [[-750, 58, 750], [750, 58, 750]]); a.deepEqual(dvere({ typ: 'A', s: 1650, hk: 900, bp: 400, zaves: 'P' }).O, [[-825, 58, 350], [425, 58, 900]]);
  const z = dvere({ s: 1300, bp: 400, t: 300, zub: 50, zaves: 'P' }); a(/-Z50-F0x400$/.test(z.e.nazev)); a.deepEqual(z.O, [[250, 125, 900]], 'křídlo visí na sloupku v rovině zárubně'); blizko(Math.max(...z.C.flatMap(q => q.b.map(w => w[0]))), 750); a(z.C.some(q => q.uz && [[250, 75], [300, 125]].every(r => q.b.some(w => Math.hypot(w[0] - r[0], w[1] - r[1]) < 1e-6))), 'sloupek 50 × 50 v hloubce zárubně');
  a.equal(dvere({ s: 900, bl: 50 }).o.bl, 150); a.equal(OS.pruchodOtvoru(dvere({ s: 500, bl: 450 }).o), 100); for (const typ of 'PO') a(!/-F/.test(dvere({ typ, s: 1300, bl: 400 }).e.nazev), 'k typu ' + typ + ' pevný díl nepatří'); });
t('pevný díl: přidání nechá průchod na místě, úchop ostění mění průchod a zrcadlení i otočení drží strany', () => {
  const { v, e } = dvere({ s: 900, zaves: 'L' }), n = OS.upravOtvor(v, e, { bl: 400, s: 1300 }); blizko(n.p[0], -200); blizko(n.p[0] + v.bloky.get(n.nazev).prvky.find(q => q.t === 'oblouk').s[0], -450);
  const u = OS.uchopyOtvoru(v, n), s = u[u.length - 1][1]([650, 0]), o = OS.otvor(s); a.equal(o.s, 1500); a.equal(o.bl, 400); a.equal(OS.otvor(u[u.length - 1][1]([-2000, 0])).s, 500, 'průchod se nesmí ztratit');
  for (const [m, x] of [[OS.M.zrcadli([0, 0], [1, 0]), -450], [OS.M.zrcadli([0, 0], [0, 1]), 450], [OS.M.otoc(Math.PI), 450]]) { const w = OS.srovnejOtvor(v, OS.preved(n, m)), q = OS.otvor(w), ob = v.bloky.get(w.nazev).prvky.find(q => q.t === 'oblouk'); a.equal(w.sy, 1); a.equal(q.bl, 400); blizko(w.p[0] + Math.cos(w.uhel) * ob.s[0] - Math.sin(w.uhel) * ob.s[1], x); } });
t('nadsvětlík: do půdorysu nic nepřidá, je v popisu výšky a přežije uložení do DXF i s členěním', () => { const zn = { m: 50, d: -950 }, tx = e => Object.fromEntries(e.at.map(q => [q.tag, q.s]));
  const bez = dvere({ s: 900, ...zn }), s = dvere({ s: 900, nv: 500, ...zn }); a(/-N500$/.test(s.e.nazev)); a.deepEqual(s.P.map(q => q.b || q.s), bez.P.map(q => q.b || q.s)); a.equal(tx(s.e).VYSKA, '1970+500'); a.equal(tx(OS.upravOtvor(s.v, s.e, { nv: 0 })).VYSKA, '1970'); a.equal(dvere({ typ: 'O', nv: 500 }).o.nv, undefined);
  const c = dvere({ typ: 'A', s: 1650, hk: 900, bl: 400, nv: 600, t: 300, zub: 50, iz: 160, izs: 'A', ...zn }); a.deepEqual([tx(c.e).SIRKA, tx(c.e).VYSKA], ['1250+400', '1970+600']); c.v.zmen(c.v.model, [], [c.e]); const w = OS.cti(OS.zapis(c.v)), r = w.model.prvky[0]; a.equal(r.nazev, c.e.nazev); a.deepEqual(OS.otvor(r), c.o); a.deepEqual(tx(r), tx(c.e)); a.equal(w.bloky.get(r.nazev).prvky.filter(q => q.t === 'oblouk').length, 2);
  const k = OS.upravOtvor(w, r, { bl: 0, bp: 300, s: 1550 }); a.equal(tx(k).SIRKA, '1250+300'); });
t('jiné členění nebo nadsvětlík jsou jiný výrobek, otočené stejné dveře jsou stejný', () => { const D = OS.VYCHOZI_OTVOR.DVERE, k = z => OS.vyrobekOtvoru({ ...D, s: 1300, ...z });
  const ruzne = [{}, { bl: 400 }, { bp: 400 }, { nv: 500 }, { nv: 600 }, { typ: 'A', hk: 900 }, { typ: 'A', hk: 800 }, { typ: 'D' }]; a.equal(new Set(ruzne.map(k)).size, ruzne.length);
  a.equal(k({ bl: 400, zaves: 'L' }), k({ bp: 400, zaves: 'P' })); a.equal(k({ typ: 'D', bl: 400 }), k({ typ: 'D', bp: 400 })); a.equal(k({ zaves: 'L', t: 115 }), k({ zaves: 'P', t: 300 })); });
t('okno předsazené před stěnu leží za lícem a zrcadlení ho přehodí', () => { const v = OS.prazdny(), e = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.OKNO, t: 300, smer: 'P' }, [0, 0], 0, H), P = v.bloky.get(e.nazev).prvky, ram = P.filter(q => q.t === 'cara' && q.uz); a(ram.length >= 2); for (const q of ram) a(Math.min(...q.b.map(w => w[1])) >= 150 - 1e-9, 'rám musí být před lícem stěny'); a(Math.max(...P.find(q => q.maska).hr[0].map(q => q[1])) >= 230); a.equal(OS.otvor(e).smer, 'P'); a.equal(OS.otvor(OS.srovnejOtvor(v, { ...e, sy: -1 })).smer, 'Q'); });
t('schody: s podestou, do L, do U a zakřivené mají správný počet stupňů a rozměr', () => { const v = OS.prazdny(), zakl = { n: 16, b: 270, v: 175, s: 1000, rez: false }, sch = z => { const e = OS.vytvorSchody(v, { ...zakl, ...z }, [0, 0], 0, 'Schody', 50, 'Standard'); return { e, o: OS.schody(e), P: v.bloky.get(e.nazev).prvky }; }, rozsah = P => { const b = P.filter(q => q.t === 'cara' && q.tl === .3).flatMap(q => q.b); return [Math.min(...b.map(q => q[0])), Math.min(...b.map(q => q[1])), Math.max(...b.map(q => q[0])), Math.max(...b.map(q => q[1]))]; }, stupne = P => P.filter(q => q.t === 'cara' && q.tl === .3 && q.b.length === 2 && Math.abs(Math.hypot(q.b[1][0] - q.b[0][0], q.b[1][1] - q.b[0][1]) - 1000) < 1e-6).length;
  const I = sch({}); a.equal(I.e.nazev, 'OS-SCHODY-16-270x175-1000'); a.equal(I.o.tvar, 'I'); a.equal(stupne(I.P), 16);
  const Pd = sch({ tvar: 'P', n1: 8 }); a.equal(Pd.o.n1, 8); a.equal(stupne(Pd.P), 16); blizko(rozsah(Pd.P)[2], 7 * 270 + 1000 + 7 * 270);
  const Ll = sch({ tvar: 'L', n1: 8, strana: 'L' }), r1 = rozsah(Ll.P); a.equal(stupne(Ll.P), 16); blizko(r1[2], 7 * 270 + 1000); blizko(r1[3], 1000 + 7 * 270); blizko(r1[1], 0); const Lp = sch({ tvar: 'L', n1: 8, strana: 'P' }), r2 = rozsah(Lp.P); a.equal(Lp.o.strana, 'P'); blizko(r2[1], -7 * 270); blizko(r2[3], 1000);
  const Uu = sch({ tvar: 'U', n1: 8, strana: 'L' }), r3 = rozsah(Uu.P); a.equal(stupne(Uu.P), 16); blizko(r3[3], 2100); blizko(r3[2], 7 * 270 + 1000); blizko(r3[0], 0);
  const Kk = sch({ tvar: 'K', r: 800, strana: 'L' }); a.equal(Kk.o.r, 800); a.equal(Kk.P.filter(q => q.t === 'oblouk').length, 3); a.equal(stupne(Kk.P), 16); const kr = Kk.P.filter(q => q.t === 'oblouk').map(q => q.r).sort((x, y) => x - y); a.deepEqual(kr, [800, 1300, 1800]); blizko((Kk.P.find(q => q.t === 'oblouk').a1 - Kk.P.find(q => q.t === 'oblouk').a0) * 1300, 15 * 270);
  const w = OS.cti(OS.zapis((v.zmen(v.model, [], [Uu.e, Kk.e]), v))); a.deepEqual(w.model.prvky.map(q => OS.schody(q).tvar), ['U', 'K']); });
t('schody s kosými stupni: na výstupní čáře šířka b, u vnitřní hrany aspoň 130 mm, počet výšek sedí', () => { const v = OS.prazdny(), zakl = { n: 16, b: 280, v: 175, s: 1000, rez: false }, sch = z => { const e = OS.vytvorSchody(v, { ...zakl, ...z }, [0, 0], 0, 'Schody', 50, 'Standard'); return { e, o: OS.schody(e), P: v.bloky.get(e.nazev).prvky }; }, hrany = P => P.filter(q => q.t === 'cara' && q.tl === .3 && q.b.length === 2).map(q => q.b);
  const S = sch({ tvar: 'S', n1: 6 }), V = sch({ tvar: 'V', n1: 3 }); a.equal(S.e.nazev, 'OS-SCHODY-16-280x175-1000-TSL6-K6'); a.equal(V.e.nazev, 'OS-SCHODY-16-280x175-1000-TVL3-K11'); a.equal(S.o.n1, 6); a.equal(V.o.tvar, 'V'); a.equal(hrany(S.P).length, 16); a.equal(hrany(V.P).length, 16);
  a.equal(S.P.filter(q => q.t === 'oblouk').length, 1); a.equal(V.P.filter(q => q.t === 'oblouk').length, 2);
  for (const s of [800, 900, 1000, 1200]) for (const [tvar, n] of [['S', 16], ['V', 20]]) { const o = { ...zakl, tvar, n, s }, r = OS.rozvrhSchodu(o); a(r.uvnitr >= 130 - 1e-6, `${tvar} ${s}: u vnitřní hrany ${r.uvnitr}`); a.equal(r.n1 + r.nk + r.n2, n); const D = r.d1 + r.e1, G = tvar === 'V' ? 100 : 0; // délka výstupní čáry přes kosé stupně je počet stupňů × b
    blizko(r.e1 + r.e2 + G + (tvar === 'V' ? 2 : 1) * Math.PI / 4 * s, r.kosych * 280); const H = hrany(sch(o).P), vn = H.map(q => q[0].map(x => x)).filter(([x, y]) => Math.abs(y - s) < 1e-6 && x <= D + 1e-6).map(q => q[0]).sort((x, y) => x - y); for (let i = 1; i < vn.length; i++) a(vn[i] - vn[i - 1] >= 130 - 1e-6 || vn[i] - vn[i - 1] < 1e-6, 'vnitřní hrana ' + (vn[i] - vn[i - 1])); }
  a(OS.rozvrhSchodu({ ...zakl, tvar: 'V', n: 9 }).uvnitr < 130, 'málo výšek: šířka vyjde menší a panel na to upozorní');
  for (const n of [3, 5, 7, 9]) for (const tvar of ['S', 'V']) for (const q of hrany(sch({ tvar, n }).P)) a(q.flat().every(Number.isFinite), `${tvar} ${n}`);
  a.equal(OS.schody({ t: 'blok', nazev: 'OS-SCHODY-16-280x175-1000-R-TSL7' }).n1, 7, 'schody ze staršího výkresu se poznají'); const w = OS.cti(OS.zapis((v.zmen(v.model, [], [S.e, V.e]), v))); a.deepEqual(w.model.prvky.map(q => OS.schody(q).tvar), ['S', 'V']); });
t('schody se zatáčkou: hrany výšek se nikde nekříží ani nepotkají, jalový stupeň jde do horního i dolního ramene', () => { const v = OS.prazdny(), Z = { n: 18, b: 280, v: 175, s: 1000, rez: false }, H = o => v.bloky.get(OS.vytvorSchody(v, { ...Z, ...o }, [0, 0], 0, 'Schody', 50, 'Standard').nazev).prvky.filter(q => q.t === 'cara' && q.tl === .3 && q.b.length === 2).map(q => q.b);
  const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), na = (p, q, r) => Math.abs(s(p, q, r)) < 1e-3 && r[0] >= Math.min(p[0], q[0]) - 1e-6 && r[0] <= Math.max(p[0], q[0]) + 1e-6 && r[1] >= Math.min(p[1], q[1]) - 1e-6 && r[1] <= Math.max(p[1], q[1]) + 1e-6, kriz = ([p, q], [r, t]) => s(p, q, r) * s(p, q, t) < 0 && s(r, t, p) * s(r, t, q) < 0 || na(p, q, r) || na(p, q, t) || na(r, t, p) || na(r, t, q), pocet = h => { let k = 0; for (let i = 0; i < h.length; i++) for (let j = 0; j < i; j++) if (kriz(h[i], h[j])) k++; return k; };
  for (const strana of ['L', 'P']) for (const sir of [800, 1000, 1200]) { for (const tvar of ['L', 'U']) for (const jal of ['P', 'C']) for (const kde of ['H', 'D', 'O']) { const h = H({ tvar, strana, s: sir, jal, kde }); a.equal(h.length, 18); a.equal(pocet(h), 0, `${tvar} ${jal}${kde}`); } for (const tvar of ['S', 'V']) for (const n1 of [1, 3, 6]) { const h = H({ tvar, strana, s: sir, n1 }); a.equal(h.length, 18); a.equal(pocet(h), 0, `${tvar} ${sir} ${n1}`); } }
  a(pocet(H({ tvar: 'L' })) > 0, 'bez jalového stupně se hrany potkají v rohu');
  const o = { ...Z, tvar: 'L', n1: 9, jal: 'P', kde: 'D', od: 'vnejsi' }, e = OS.vytvorSchody(v, o, [0, 0], 0, 'Schody', 50, 'Standard'); a.equal(e.nazev, 'OS-SCHODY-18-280x175-1000-TLL9-JPD'); a.deepEqual([OS.schody(e).jal, OS.schody(e).kde], ['P', 'D']); a.deepEqual(OS.delkySchodu(o), [8 * 280 + 140 + 1000, 8 * 280 + 1000]); a.deepEqual(OS.delkySchodu({ ...o, kde: 'H', jal: 'C' }), [8 * 280 + 1000, 8 * 280 + 280 + 1000]); a.equal(OS.zatacka(o).zN1(OS.zatacka(o).delka), 9); });
t('schody: začátek zatáčky jde posunout úchopem, i otočené a ve výkresu v metrech', () => { for (const jedn of ['mm', 'm']) for (const tvar of ['L', 'U', 'S', 'V']) for (const strana of ['L', 'P']) { const v = OS.prazdny(jedn), U = 1 / v.naMm(), u = Math.PI / 2, e = OS.vytvorSchody(v, { n: 20, b: 280, v: 175, s: 1000, rez: true, tvar, strana, n1: 4, jal: 'P', kde: 'H' }, [5 * U, 7 * U], u, 'Schody', 50 * U, 'Standard'), g = OS.uchopySchodu(v, e); a.equal(g.length, 1);
    blizko(g[0][0][1], (7 + 3 * 280) * U, 1e-6); blizko(g[0][0][0], (5 - 500) * U, 1e-6); const n = g[0][1]([g[0][0][0], (7 + 5 * 280 + 60) * U]); a.equal(OS.schody(n).n1, 6); a.equal(OS.schody(n).n, 20); a.deepEqual(n.p, e.p); a.equal(OS.schody(n).jal, /[LU]/.test(tvar) ? 'P' : undefined); }
  const v = OS.prazdny(); a.equal(OS.uchopySchodu(v, OS.vytvorSchody(v, { n: 16, b: 280, v: 175, s: 1000 }, [0, 0], 0, 'Schody', 50, 'Standard')).length, 0); });
t('zakřivené schody s řezem: průsečnice pod 30° k hraně stupně, za ní čerchovaná', () => { const v = OS.prazdny(), bl = z => v.bloky.get(OS.vytvorSchody(v, { n: 16, b: 270, v: 175, s: 1000, rez: true, tvar: 'K', r: 800, ...z }, [0, 0], 0, 'Schody', 50, 'Standard').nazev).prvky, uh = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (const strana of ['L', 'P']) { const P = bl({ strana }), k = strana === 'P' ? -1 : 1, C = [0, 500 + k * 1300], R = w => Math.hypot(w[0] - C[0], w[1] - C[1]), rez = P.filter(q => q.t === 'cara' && q.tl === .15 && q.b.length === 6); a.equal(rez.length, 1); const b = rez[0].b; a(Math.abs(R(b[0]) - 800) < 1e-6 && Math.abs(R(b[5]) - 1800) < 1e-6);
    const M = [(b[2][0] + b[3][0]) / 2, (b[2][1] + b[3][1]) / 2]; a(Math.abs(R(M) - 1300) < 1e-6); let d = Math.abs(uh(b[0], b[5]) - uh(C, M)); d = Math.min(d, 2 * Math.PI - d); a(Math.abs(d - Math.PI / 6) < 1e-6, 'úhel ' + d * 180 / Math.PI);
    const ob = P.filter(q => q.t === 'oblouk' && q.tl === .3); a.equal(ob.length, 4); a.equal(ob.filter(q => q.typ === 'DASHDOTX2').length, 2); const hr = P.filter(q => q.t === 'cara' && q.tl === .3); a(hr.length > 16, 'hrany přes průsečnici se dělí'); a(hr.some(q => q.typ === 'DASHDOTX2') && hr.some(q => !q.typ));
    const f = w => { const x = Math.atan2(w[0] - C[0], -k * (w[1] - C[1])); return x < -1e-9 ? x + 2 * Math.PI : x; }, fz = f(M); for (const q of hr) { const s = [(q.b[0][0] + q.b[1][0]) / 2, (q.b[0][1] + q.b[1][1]) / 2]; if (Math.abs(f(s) - fz) > .5) a.equal(!!q.typ, f(s) > fz); } }
  const bez = bl({ rez: false }); a(!bez.some(q => q.typ)); a.equal(bez.filter(q => q.t === 'oblouk').length, 3); a.equal(bez.filter(q => q.t === 'cara' && q.tl === .3).length, 16);
  const maly = bl({ r: 200 }).filter(q => q.t === 'cara' && q.tl === .15 && q.b.length === 6)[0].b; a(Math.abs(Math.hypot(maly[0][0], maly[0][1] - 1200) - 200) < 1e-6, 'u malého poloměru průsečnice končí na vnitřní hraně'); });
t('schody do L a U: měří se od vnější hrany, osy nebo vnitřní hrany, délka do zatáčky nastaví počet výšek (hlášení #31)', () => { const v = OS.prazdny(), U = 1 / v.naMm(), o = { n: 18, b: 270, v: 175, s: 1000, tvar: 'L', strana: 'L', n1: 9 };
  a.deepEqual(OS.pocatekSchodu(v, { ...o, od: 'vnejsi' }, [0, 0], 0), [0, 0], 'vnější hrana doleva zatáčejícího ramene je jeho pravá hrana, počátek bloku');
  const osa = OS.pocatekSchodu(v, { ...o, od: 'osa' }, [0, 0], 0); a(Math.abs(osa[0]) < 1e-9 && Math.abs(osa[1] + 500 * U) < 1e-9, 'bod leží na ose');
  const vn = OS.pocatekSchodu(v, { ...o, strana: 'P', od: 'vnitrni' }, [0, 0], 0); a(Math.abs(vn[1]) < 1e-9, 'u ramene zatáčejícího doprava je vnitřní hrana v počátku bloku');
  const ot = OS.pocatekSchodu(v, { ...o, od: 'vnitrni' }, [0, 0], Math.PI / 2); a(Math.abs(ot[0] - 1000 * U) < 1e-9 && Math.abs(ot[1]) < 1e-9, 'posun se otočí s ramenem');
  a.deepEqual(OS.pocatekSchodu(v, { ...o, tvar: 'I', od: 'vnejsi' }, [0, 0], 0), [0, 0], 'přímé: bod na pravé hraně'); const io = OS.pocatekSchodu(v, { ...o, tvar: 'I', od: 'osa' }, [0, 0], 0); a(Math.abs(io[1] + 500 * U) < 1e-9, 'přímé: bod na ose (#39)');
  a.equal(OS.zatacka({ ...o, od: 'vnejsi' }).delka, 8 * 270 + 1000); a.equal(OS.zatacka({ ...o, od: 'osa' }).delka, 8 * 270 + 500); a.equal(OS.zatacka({ ...o, od: 'vnitrni' }).delka, 8 * 270);
  a.equal(OS.zatacka({ ...o, od: 'osa' }).zN1(2000), 7, 'délka 2000 po ose: 1500 mm stupňů ≈ 6 šířek, tedy 7 výšek');
  const e = OS.vytvorSchody(v, { ...o, n1: OS.zatacka({ ...o, od: 'osa' }).zN1(2000) }, [0, 0], 0, 'Schody', 50, 'Standard'); a.equal(OS.schody(e).n1, 7, 'počet výšek v 1. rameni je v názvu bloku');
});
t('schody z konstrukční výšky a délek ramen: 2h + b = 630, ramena sedí na délky (#39)', () => { const o = { s: 1000, od: 'vnejsi' };
  const I = OS.navrhSchodu({ ...o, kv: 3150, tvar: 'I' }, [17 * 280]); a.deepEqual(I, { n: 18, v: 175, b: 280 });
  for (const [tvar, jal] of [['L'], ['U'], ['L', 'P'], ['U', 'C'], ['S'], ['V']]) for (const od of ['vnejsi', 'osa', 'vnitrni']) for (const n1 of tvar === 'V' ? [2, 5] : [6, 9, 12]) { const d = OS.delkySchodu({ ...o, od, tvar, jal, kde: 'H', n: 18, v: 3000 / 18, b: 297, n1 }), n = OS.navrhSchodu({ ...o, od, kv: 3000, tvar, jal, kde: 'H' }, d), q = { ...o, od, tvar, jal, kde: 'H', ...n };
    a(Math.abs(2 * n.v + n.b - 630) <= 1, '2h + b'); a(Math.abs(n.n * n.v - 3000) < n.n * .05 + 1e-9, 'výška sedí'); const D = OS.delkySchodu(q); a(Math.abs(D[0] - d[0]) <= n.b + 1 && Math.abs(D[1] - d[1]) <= n.b + 1, `${tvar} ${od}: ramena ${D} proti ${d}`); }
  const v = OS.prazdny(), e = OS.vytvorSchody(v, { n: 17, v: 176.5, b: 277, s: 1000 }, [0, 0], 0, 'Schody', 50, 'S'); a.equal(OS.schody(e).v, 176.5, 'výška stupně s desetinou projde názvem bloku'); a.equal(e.at[0].s, '17 × 176,5 × 277');
});
t('schody nad rovinou řezu: čerchovaná DASHDOTX2 s měřítkem 0,12, průsečnice jedna tenká čára pod 30°', () => { const v = OS.prazdny(), vse = z => v.bloky.get(OS.vytvorSchody(v, { n: 16, b: 270, v: 175, s: 1000, rez: true, ...z }, [0, 0], 0, 'Schody', 50, 'Standard').nazev).prvky.filter(q => q.t === 'cara'), sch = z => vse(z).filter(q => q.tl === .3), T = Math.tan(Math.PI / 6), f = (w, zl) => w[0] - zl - (w[1] - 500) * T;
  const zl = 15 * 270 * .55, I = sch({}); a(!I.some(q => q.typ === 'Čárkovaná')); const nadI = I.filter(q => q.typ === 'DASHDOTX2'), podI = I.filter(q => !q.typ); a(nadI.length && podI.length); for (const q of nadI) a.equal(q.mt, .12, 'měřítko typu čáry');
  a.deepEqual(v.typy.get('DASHDOTX2').vzor.map(q => q.d), [25.4, -12.7, 0, -12.7], 'typ čáry se do výkresu doplní');
  for (const q of nadI) for (const w of q.b) a(f(w, zl) >= -1e-6, 'čerchovaná jen za průsečnicí'); for (const q of podI) for (const w of q.b) a(f(w, zl) <= 1e-6, 'plná jen před průsečnicí'); blizko(Math.min(...nadI.flatMap(q => q.b).filter(w => Math.abs(w[1]) < 1e-6).map(w => w[0])), zl - 500 * T); blizko(Math.min(...nadI.flatMap(q => q.b).filter(w => Math.abs(w[1] - 1000) < 1e-6).map(w => w[0])), zl + 500 * T);
  a(I.some(q => !q.typ && Math.abs(q.b[0][0] - q.b[1][0]) < 1e-6 && Math.abs(f(q.b[1], zl)) < 1e-6 || !q.typ && Math.abs(f(q.b[0], zl)) < 1e-6), 'hrana stupně, kterou průsečnice protíná, se dělí');
  const pr = vse({}).filter(q => q.tl === .15 && q.b.length === 6); a.equal(pr.length, 1, 'průsečnice je jedna čára'); blizko(pr[0].b[0][0], zl - 500 * T); blizko(pr[0].b[0][1], 0); blizko(pr[0].b[5][0], zl + 500 * T); blizko(pr[0].b[5][1], 1000); blizko(Math.atan2(pr[0].b[5][0] - pr[0].b[0][0], 1000) * 180 / Math.PI, 30);
  const L = sch({ tvar: 'L', n1: 8 }), x = 7 * 270 - 405; a(!L.some(q => q.typ === 'Čárkovaná')); for (const q of L) { const nad = q.b.some(w => w[1] > 1000 + 1e-6 || f(w, x) > 1e-6); a.equal(q.typ === 'DASHDOTX2', nad, 'L: ' + JSON.stringify(q.b)); }
  const S = sch({ tvar: 'S', n1: 8 }); a(S.filter(q => q.typ === 'DASHDOTX2').length >= 10 && S.filter(q => !q.typ).length >= 6); a.equal(sch({ tvar: 'L', n1: 8, rez: false }).filter(q => q.typ).length, 0); a.equal(vse({ tvar: 'L', n1: 8, rez: false }).filter(q => q.tl === .15 && q.b.length === 6).length, 0); });
t('celý výkres: čára k nule S-JTSK pohled nerozhodí', () => { const v = OS.prazdny(), L = []; for (let i = 0; i < 40; i++) L.push(obd(i * 100, 0, 90, 4000)); v.zmen(v.model, [], [...L, cara([[0, 0], [9e8, 6e8]])]); const o = v.rozsahPohledu(v.model); a(o[2] < 5000); v.zmen(v.model, [v.model.prvky[40]], []); a.deepEqual(v.rozsahPohledu(v.model), v.rozsah(v.model)); });
t('připojený výkres v metrech se ukáže, dá terén a do souboru se nezapíše', () => {
  const u = OS.prazdny('m'), L = []; for (let i = 0; i <= 10; i++) L.push({ t: 'cara', hl: 'VRST', b: [[0, i], [20, i]], uz: false, ev: 790 + i * .2 }); u.zmen(u.model, [], L); const v = OS.prazdny(); v.bloky.set('Geo', { nazev: 'Geo', baze: [0, 0], prvky: [], xref: '..\\x\\Zaměření.dwg' }); v.zmen(v.model, [], [{ t: 'blok', hl: '0', nazev: 'Geo', p: [1000, 0], sx: 1000, sy: 1000, uhel: 0, at: [] }]);
  a.equal(OS.xrefy(v)[0].chybi, true); a.equal(OS.pripojXrefy(v, new Map([[OS.jmenoSouboru('Zaměření.dxf'.normalize('NFD')), u]])), 1); const T = OS.teren(v); a.equal(T.zdroj, 'Geo'); blizko(T.h([11000, 5000]), 791, .002); a(!/VRST/.test(OS.zapis(v))); const n = OS.vrstevniceDoVykresu(v); a.equal(n.length, 11); blizko(n[5].ev, 791000, 1e-6); v.zmen(v.model, [], n); a.equal(OS.teren(v).zdroj, OS.HLADINY_TERENU.puvodni);
});
t('starý DXF bez tabulek a bez $HANDSEED jde upravit a uložit celý', () => {
  const r12 = ['0', 'SECTION', '2', 'ENTITIES', '0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '5', '21', '5', '0', 'ENDSEC', '0', 'EOF'].join('\n'), v = OS.cti(r12); v.zmen(v.model, [], [cara([[0, 0], [1, 1]])]); a.equal(OS.cti(OS.overZapis(v, OS.zapis(v))).model.prvky.length, 2);
  const s = OS.zapis(OS.prazdny()).replace(/\r\n *9\r\n\$HANDSEED\r\n *5\r\n\w+/, ''), w = OS.cti(s); w.zmen(w.model, [], [cara([[0, 0], [1, 1]])]); const x = OS.zapis(w); a(/\$HANDSEED/.test(x)); a.equal(OS.cti(x).model.prvky.length, 1);
});
t('DXF 2000 v cp1250 neztratí po uložení češtinu', () => {
  const v = OS.prazdny(); v.zmen(v.model, [], [{ t: 'text', hl: H, p: [0, 0], v: 2.5, s: 'Žluťoučký kůň', uhel: 0 }]); const s = OS.zapis(v).replace(/AC1032/, 'AC1015'), cp = new TextDecoder('windows-1250').decode(Uint8Array.from({ length: 256 }, (_, i) => i));
  const b = Uint8Array.from([...s].map(c => c.charCodeAt(0) < 128 ? c.charCodeAt(0) : cp.indexOf(c))), w = OS.cti(OS.dekoduj(b.buffer)); a.equal(w.model.prvky[0].s, 'Žluťoučký kůň');
  const z = new TextEncoder().encode(OS.zapis(w)), u = OS.cti(OS.dekoduj(z.buffer)); a.equal(u.model.prvky[0].s, 'Žluťoučký kůň'); a(u.hladiny.has(H));
});
t('useknutý DXF vyhodí českou chybu a nezamrzne', () => { const s = OS.zapis(OS.prazdny()); for (const k of [20, 300, 1000, 1400]) a.throws(() => OS.cti(s.split('\r\n').slice(0, k).join('\r\n')), /neúplný/); });
t('starý $HANDSEED nedá dva prvky se stejným handlem', () => {
  const v = OS.prazdny(); v.zmen(v.model, [], [cara([[0, 0], [1, 1]])]); const w = OS.cti(OS.zapis(v).replace(/(\$HANDSEED\r\n *5\r\n)\w+/, '$120')); w.zmen(w.model, [], Array.from({ length: 30 }, (_, i) => cara([[i, 0], [i, 1]])));
  const R = OS.zapis(w).split('\r\n'), h = []; for (let i = 0; i + 1 < R.length; i += 2) if (+R[i] === 5 || +R[i] === 105) h.push(R[i + 1]); a.equal(new Set(h).size, h.length);
});
t('odsazení uzavřené křivky s opakovaným prvním bodem, zaoblení s nulovým úsekem', () => {
  const r = OS.rovnobezka(cara([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]], true), 10, [50, 50]); a(r.b.every(q => Number.isFinite(q[0]) && Number.isFinite(q[1]))); blizko(Math.abs(OS.plocha(r.b)), 6400, 1e-6);
  a.equal(OS.rovnobezka(cara([[5, 5], [5, 5]]), 10, [0, 0]), null); const z = OS.zaobli(cara([[0, 0], [0, 0]]), [0, 0], cara([[0, 5], [5, 5]]), [3, 5], 1); a(!z || z.every(e => !JSON.stringify(e).includes('null')));
});
t('zmen s prvkem, který v listu už není, přidané prvky neztratí', () => { const v = OS.prazdny(), b = cara([[0, 0], [1, 0]]); v.zmen(v.model, [cara([[5, 5], [6, 6]])], [b]); a(v.model.prvky.includes(b)); const c = cara([[0, 1], [1, 1]]), d = cara([[0, 2], [1, 2]]); v.zmen(v.model, [b, b], [c, d]); a(v.model.prvky.includes(c) && v.model.prvky.includes(d)); });
t('popisek místnosti jde posunout zvlášť a posun přežije změnu rozměrů i uložení', () => {
  const v = OS.prazdny(), e = mist(v, 0, 0, 4000, 3000, 1), u = OS.uchopyMistnosti(v, e), g = u[u.length - 1]; a.equal(g[2], 'popis'); const N = e.at.find(q => q.tag === 'NAZEV');
  const p = g[1]([N.p[0] + 800, N.p[1] - 500]); a.deepEqual(OS.mistnost(p), OS.mistnost(e)); a.deepEqual(p.p, e.p); blizko(p.at.find(q => q.tag === 'CISLO').p[0] - e.at.find(q => q.tag === 'CISLO').p[0], 800);
  const r = OS.uchopyMistnosti(v, p)[2][1]([5000, 3500]), Nr = r.at.find(q => q.tag === 'NAZEV'); blizko(Nr.p[0], 2500 + 800); blizko(Nr.p[1], 1750 - 500);
  v.zmen(v.model, [], [r]); const w = OS.cti(OS.zapis(v)), x = w.model.prvky[0].at.find(q => q.tag === 'NAZEV'); blizko(x.p[0], 3300, 1e-6); blizko(x.p[1], 1250, 1e-6);
});
t('okno má jen bublinu, dveře i rozměry; přežije uložení', () => {
  const v = OS.prazdny(); v.model.prvky = [obd(0, 0, 6000, 4000), obd(300, 300, 5400, 3400)]; const ok = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.OKNO, t: 300, m: 50, d: 1200 }, [4000, 150], 0, 'Okna a dveře'), dv = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.DVERE, t: 300, m: 50, d: -950 }, [2000, 150], 0, 'Okna a dveře');
  a.deepEqual(ok.at.map(q => q.tag), ['OZN']); a.deepEqual(dv.at.map(q => q.tag).sort(), ['CISLO', 'SIRKA', 'TYP', 'VYSKA']); v.zmen(v.model, [], [ok, dv]);
  const w = OS.cti(OS.zapis(v)), b = w.model.prvky.filter(q => q.t === 'blok'); a.deepEqual(b[0].at.map(q => q.tag), ['OZN']); a.equal(OS.otvor(b[0]).s, OS.VYCHOZI_OTVOR.OKNO.s); a.equal(OS.upravOtvor(w, b[0], { s: 1500 }).at.length, 1); a.equal(b[1].at.length, 4);
});
t('šikmá kóta ukáže skutečnou délku, úhlová kóta úhel ve stupních', () => {
  const v = OS.prazdny(), k = { t: 'kota', hl: 'Kóty', a: [0, 0], b: [3000, 4000], p: [-1000, 1000], uhel: null, v: 125, styl: 'Standard' }; a.deepEqual(v.textKoty(k), ['5000']); v.zmen(v.model, [], [k]); const w = OS.cti(OS.zapis(v)); a.equal(w.model.prvky[0].uhel, null); a.deepEqual(w.textKoty(w.model.prvky[0]), ['5000']);
  const o = { hl: 'Kóty', v: 125, asz: 125, exo: 75, exe: 100, gap: 31 }, s = (q, b = [3000, 3000]) => OS.uhlovaKota([0, 0], [4000, 0], [0, 0], b, q, o).find(e => e.t === 'text').s;
  a.equal(s([2000, 600]), '45°'); a.equal(s([-2000, 600]), '135°'); a.equal(s([2000, 600], [3000, 4000]), '53,1°'); a.equal(OS.uhlovaKota([0, 0], [1, 0], [0, 1], [1, 1], [2, 2], o), null);
  const g = OS.uhlovaKota([0, 0], [1000, 0], [0, 0], [0, 1000], [3000, 3000], o), ob = g.find(e => e.t === 'oblouk'); blizko(ob.a1 - ob.a0, Math.PI / 2); a.equal(g.filter(e => e.t === 'cara').length, 4); // krátké úsečky: vynášecí čáry k oblouku a dvě čárky
});
const kurz = require('../vykres/pruvodce.js');
t('průvodce má šest samostatných kapitol a u každého kroku pokyn, ukázku a kontrolu', () => {
  a.deepEqual(kurz.kapitoly.map(k => k.id), ['zaklady','pudorys','nastaveni','automatizace','podklad','agent']);
  for (const k of kurz.kapitoly) {
    a(k.nazev.trim() && k.kroky.length);
    for (const krok of k.kroky) {
      a(krok.nadpis.trim() && krok.pokyn.trim());
      a.equal(typeof krok.hotovo, 'function');
      a(krok.ukazka.length);
      for (const cil of krok.ukazka) {
        a(cil.na || cil.model || cil.mistnost || cil.zarizeni || cil.kota || cil.vyrez || cil.okrajVyrezu || cil.dvere || cil.schody || cil.podklad || cil.klavesy?.length, krok.nadpis);
      }
    }
  }
});
t('průvodce ukazuje jeden krátký pokyn a vybírá ho podle stavu programu', () => {
  const nic = { zmeny:new Set(), nove:[], pred:new Set(), vyber:[], pripominky:[], psano:'', ptam:'', pole:'d', bodu:0, l:{ model:true, prvky:[] },
    nahled:() => null, vidim:q => q === '#zHl', aktivni:() => false, hodnota:() => '', zmeneno:() => '' };
  for (const k of kurz.kapitoly) {
    const v = OS.prazdny('mm'); kurz.priprav(v,k.id);
    for (const krok of k.kroky) {
      for (const [i,q] of krok.dilci.entries()) { a(q.text.length <= 60,q.text); a(q.ukazka.length,q.text); a(!i || typeof q.kdy === 'function',q.text); }
      a(kurz.aktualni(krok,{ ...nic,v }).pokyn.text,krok.nadpis);
    }
  }
  const rec = kurz.kapitoly[0].kroky.find(k => k.nadpis.startsWith('Obdélník')), s = { ...nic, v:OS.prazdny('mm') }, text = z => kurz.aktualni(rec,{ ...s,...z }).pokyn.text;
  const bezi = { bezi:'obdelnik', ptam:'Protější roh, nebo rozměry 4000,3000', od:[0,0], kurzor:[0,0] };
  a.equal(text({}),'Klikni na „Obdélník“ nebo napiš REC.'); a.equal(text({ psano:'rec' }),'Potvrď Enter.');
  a.equal(text({ bezi:'obdelnik', ptam:'První roh' }),'Klikni na první roh.'); a.equal(text({ bezi:'cara', ptam:'První bod' }),'Klikni na „Obdélník“ nebo napiš REC.');
  a.equal(text(bezi),'Posuň myš šikmo doprava nahoru.'); a.equal(text({ ...bezi, psano:'400' }),'Napiš šířku 4000.'); a.equal(text({ ...bezi, psano:'4000' }),'Stiskni Tab.');
  a.equal(text({ ...bezi, pole:'u' }),'Napiš výšku 3000.'); a.equal(text({ ...bezi, pole:'u', psano:'2500' }),'Potvrď Enter.'); a.equal(text({ ...bezi, psano:'4000,3000' }),'Potvrď Enter.');
});
t('cvičné výkresy přežijí uložení a nezačínají splněným úkolem', () => {
  for (const k of kurz.kapitoly) {
    const cvicny = OS.prazdny('mm');
    kurz.priprav(cvicny,k.id);
    const v = OS.cti(OS.zapis(cvicny));
    a.equal(v.model.prvky.length, cvicny.model.prvky.length);
    if (['nastaveni','automatizace','agent'].includes(k.id)) {
      a(v.model.prvky.some(e => e.t === 'srafa' && e.hl === 'Šrafy'));
      const m = OS.mistnost(v.model.prvky.find(OS.mistnost));
      a.equal(m.w * m.h, 12000000);
    }
    const stav = { v, l:v.model, hladina:'0', mer:50, zmeny:new Set(), nove:[], pripominky:[] };
    for (const krok of k.kroky) a(!krok.hotovo(stav),krok.nadpis);
  }
});
t('převzít vzhled (MA) dá kótě i měřítko popisu z jiné kóty (hlášení #23)', () => { const z = { t: 'kota', hl: 'Kóty', a: [0, 0], b: [1000, 0], p: [0, 500], v: 250, ks: 'OS_250', kp: { txt: 250, asz: 250 }, barva: 1 }, c = { t: 'kota', hl: '0', a: [0, 0], b: [2000, 0], p: [0, 300], v: 125, g: [{ t: 'cara' }] }, n = OS.prevezmiVzhled(z, c);
  a.deepEqual([n.v, n.ks, n.kp, n.hl, n.barva, n.a, n.b, n.p, n.g], [250, 'OS_250', { txt: 250, asz: 250 }, 'Kóty', 1, [0, 0], [2000, 0], [0, 300], undefined]); n.kp.txt = 1; a.equal(z.kp.txt, 250);
  const t2 = OS.prevezmiVzhled({ t: 'cara', hl: 'X', b: [] }, { t: 'kota', hl: '0', a: [0, 0], b: [500, 0], p: [0, 100], v: 125, barva: 3 }); a.deepEqual([t2.v, t2.hl, t2.barva], [125, 'X', undefined]); });
t('$PSLTSCALE se z DXF čte: 0 znamená typy čar na listu podle modelu', () => { const v = OS.prazdny(), d = OS.zapis(v).replace(/(\$PSLTSCALE\r?\n\s*70\r?\n\s*)\d+/, '$10'); a(/\$PSLTSCALE\r?\n\s*70\r?\n\s*0/.test(d), 'hlavička nemá $PSLTSCALE'); a.equal(OS.cti(d).psltscale, 0); a.equal(OS.cti(OS.zapis(v)).psltscale, 1); });
t('úchopy mají kotvu: délka se měří od druhého konce a od protější hrany (hlášení #26)', () => {
  const c = OS.uchopy({ t: 'cara', hl: H, b: [[0, 0], [3000, 0]], uz: false }); a.deepEqual([c[0].kotva, c[1].kotva, c[2].kotva], [[3000, 0], [0, 0], undefined]);
  const r = OS.uchopy(obd(0, 0, 4000, 3000)), hr = r.filter(q => q[2] === 'strana'); a.equal(hr.length, 4);
  const pr = hr.find(q => q[0][0] === 4000); a.deepEqual(pr.kotva, [0, 1500]); a.deepEqual(pr.smer, [1, 0]); const ho = hr.find(q => q[0][1] === 3000); a.deepEqual(ho.kotva, [2000, 0]); a.deepEqual(ho.smer, [0, 1]);
  const n = pr[1]([pr.kotva[0] + 5000 * pr.smer[0], pr.kotva[1]]); blizko(n.b[1][0], 5000); blizko(n.b[2][0], 5000); blizko(n.b[0][0], 0); // napsaná šířka 5000 = celá šířka
  a.deepEqual(r.find(q => !q[2] && q[0][0] === 4000 && q[0][1] === 3000).kotva, [4000, 0]);
  const h = OS.uchopy({ t: 'cara', hl: 'Hydroizolace', b: [[0, 0], [1000, 0], [1000, 2000]], uz: false }); a.deepEqual(h[2].kotva, [1000, 0]);
  const v = OS.prazdny(), e = mist(v, 0, 0, 4000, 3000, 1), u = OS.uchopyMistnosti(v, e); a.deepEqual(u[5].kotva.map(Math.round), [0, 1500]); a.deepEqual(u[5].smer.map(Math.round), [1, 0]); a.deepEqual(u[2].kotva.map(Math.round), [0, 0]); a(u[2].rozmer);
  a.equal(OS.mistnost(u[5][1]([5000, 1500])).w, 5000);
});
t('vlnovka izolace dá obrys pásu pro šrafu a vzor EPS je včelí plástev', () => {
  const v = OS.prazdny(); v.typy.set('IZOLACE', { nazev: 'IZOLACE', popis: '', vzor: [{ d: .00254, f: 0 }, { d: -2.54, f: 4, tvar: 134, s: 2.54, x: -2.54 }, { d: -5.08, f: 4, tvar: 134, s: 2.54, r: 180, x: 2.54 }, { d: -2.54, f: 0 }] });
  const e = { t: 'cara', hl: '0', typ: 'IZOLACE', mt: 140 / 25.4, b: [[0, 0], [1000, 0]], uz: false }, p = v.pasIzolace(e); a(p && p.length === 4); a.deepEqual(p.map(q => q.map(Math.round)).sort((x, y) => x[0] - y[0] || x[1] - y[1]), [[0, -70], [0, 70], [1000, -70], [1000, 70]]);
  a.equal(v.pasIzolace({ ...e, typ: 'Continuous' }), null); a.equal(v.pasIzolace({ ...e, uz: true }), null);
  const r = OS.VZORY.EPS; a.equal(r.length, 3); a.deepEqual(r.map(q => q[0]).sort((x, y) => x - y), [0, 60, 120]); for (const q of r) { a.equal(q[3], 3); a(Math.abs(q[4] - Math.sqrt(3)) < 1e-9, 'rozteč řad musí být přesná, jinak se plástev daleko od počátku rozpadne'); a.deepEqual(q[5], [2, -4]); } // strana šestiúhelníku 2 mm
  const u = OS.srafuj([[[173000, 100600], [173200, 100600], [173200, 100800], [173000, 100800]]], OS.radyVzoru('EPS', 10)), kon = u.flatMap(q => [q[0], q[1]]).filter(p => p[0] > 173050 && p[0] < 173150 && p[1] > 100650 && p[1] < 100750); a(kon.length > 20); for (const p of kon) a(kon.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < .01).length === 3, 'v každém vrcholu plástve se mají sejít tři čáry');
});
t('šrafa Štěrk jsou uzavřené oblázky: každý konec čárky navazuje na další, i daleko od počátku a v jiném měřítku', () => {
  for (const k of [1, 10, 50]) { const u = OS.srafuj([[[173000, 100600], [173000 + 40 * k, 100600], [173000 + 40 * k, 100600 + 40 * k], [173000, 100600 + 40 * k]]], OS.radyVzoru('Štěrk', k)), kon = u.flatMap(q => [q[0], q[1]]).filter(p => p[0] > 173000 + 10 * k && p[0] < 173000 + 30 * k && p[1] > 100600 + 10 * k && p[1] < 100600 + 30 * k);
    a(kon.length > 100, 'málo čárek'); for (const p of kon) a.equal(kon.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < .001 * k).length, 2, 'v rohu kamene se mají sejít právě dvě čárky'); }
});
t('rozpiska s prázdnou definicí (obsah smazaný přes Upravit blok) se při vložení postaví znovu a přežije uložení (hlášení #11)', () => { const v = OS.prazdny(); OS.rozpiska(v, [0, 0], {}); const cele = v.bloky.get('OS_ROZPISKA').prvky.length;
  v.listy.push({ nazev: 'Půdorys', w: 420, h: 297, x: 0, y: 0, prvky: [OS.rozpiska(v, [410, 10], { OBSAH: 'Půdorys' })] }); const w = OS.cti(OS.zapis(v)); const b1 = w.bloky.get('OS_ROZPISKA'); w.bloky.set('OS_ROZPISKA', { ...b1, prvky: [], zm: true, puv: b1.prvky.map(e => e.z).filter(Boolean) }); // jako po Upravit blok a smazání všeho
  const e = OS.rozpiska(w, [410, 10], { OBSAH: 'Znovu' }), b = w.bloky.get('OS_ROZPISKA'); a.equal(b.prvky.length, cele, 'definice zůstala prázdná'); a(b.zm, 'blok ze souboru se musí zapsat znovu'); a.equal(e.at.find(t => t.tag === 'OBSAH').s, 'Znovu');
  const l = w.listy.find(q => q.nazev === 'Půdorys'); l.prvky.push(e); const x = OS.cti(OS.zapis(w)); a.equal(x.bloky.get('OS_ROZPISKA').prvky.filter(q => q.t === 'cara').length, b.prvky.filter(q => q.t === 'cara').length, 'po uložení chybí čáry rozpisky');
  const vlastni = OS.prazdny(); vlastni.bloky.set('OS_ROZPISKA', { nazev: 'OS_ROZPISKA', baze: [0, 0], prvky: [{ t: 'cara', hl: '0', b: [[0, 0], [-100, 0]] }] }); OS.rozpiska(vlastni, [0, 0], {}); a.equal(vlastni.bloky.get('OS_ROZPISKA').prvky.length, 1, 'upravená rozpiska se nemá přepsat'); });
t('list, jehož blok někdo označil za změněný, se neuloží dvakrát', () => {
  const v = OS.prazdny(); for (const n of ['A', 'B']) v.listy.push({ nazev: n, w: 420, h: 297, x: 0, y: 0, prvky: [{ t: 'cara', hl: '0', b: [[0, 0], [100, 0]] }] }); const w = OS.cti(OS.zapis(v));
  for (const n of ['A', 'B']) { const l = w.listy.find(q => q.nazev === n), b = w.bloky.get(l.blok); w.zmen(l, l.prvky, [{ t: 'kruh', hl: '0', s: [5, 5], r: 3 }, { t: 'kruh', hl: '0', s: [9, 9], r: 4 }]); if (b) w.bloky.set(l.blok, { ...b, prvky: l.prvky, zm: true, puv: b.prvky.map(e => e.z).filter(Boolean) }); }
  const x = OS.cti(OS.overZapis(w, OS.zapis(w))); for (const n of ['A', 'B']) a.deepEqual(x.listy.find(q => q.nazev === n).prvky.map(e => e.t), ['kruh', 'kruh']);
});
t('list ze souboru jde přejmenovat a uložit', () => {
  const v = OS.prazdny(); v.listy.push({ nazev: 'Původní', w: 420, h: 297, x: 0, y: 0, prvky: [{ t: 'cara', hl: '0', b: [[0, 0], [100, 0]] }] }); const w = OS.cti(OS.zapis(v)), jm = w.listy.map(l => l.nazev); w.listy.at(-1).nazev = 'Půdorys 1NP';
  const t = OS.overZapis(w, OS.zapis(w)), x = OS.cti(t); a.deepEqual(x.listy.map(l => l.nazev), [...jm.slice(0, -1), 'Půdorys 1NP']); a.equal(x.listy.at(-1).prvky.length, 1); a(!t.includes('Původní'), 'staré jméno zůstalo v seznamu listů'); x.listy.at(-1).nazev = 'Řez'; a.equal(OS.cti(OS.zapis(x)).listy.at(-1).nazev, 'Řez');
});
t('změna měřítka výkresu přepočítá popisy mimo oblast měřítka a jde vrátit jedním krokem', () => {
  const v = OS.sablona(OS.prazdny()); v.meritko = 50; const txt = p => ({ t: 'text', hl: 'Popisky', p, v: 125, uhel: 0, s: 'A', zar: 0, svis: 0, styl: 'Standard' }); v.hladiny.set('Měřítko 1_20', { nazev: 'Měřítko 1_20', barva: 8, tl: .13, typ: 'Continuous', vid: true, zamek: false, tisk: false });
  v.zmen(v.model, [], [txt([0, 0]), txt([10000, 10000]), { t: 'cara', hl: 'Měřítko 1_20', uz: true, b: [[9000, 9000], [12000, 9000], [12000, 12000], [9000, 12000]] }]); const vysky = () => v.model.prvky.filter(e => e.t === 'text').map(e => e.v).sort((x, y) => x - y);
  a.equal(OS.zmenMeritko(v, 50, 100), 1); a.equal(v.meritko, 100); a.deepEqual(vysky(), [125, 250]); a.equal(OS.cti(OS.zapis(v)).meritko, 100); v.zpet(); a.equal(v.meritko, 50); a.deepEqual(vysky(), [125, 125]);
});
t('typ čáry: čára začíná i končí celou čárkou a rohy jsou plné, vzor se přizpůsobí délce', () => {
  globalThis.document = { createElement: () => ({ getContext: () => ({ measureText: q => ({ width: q.length * 50 }) }) }) }; require('../vykres/kresba.js'); /* poslední test: kresba.js mění měření textu */ const v = OS.prazdny(), Z = { hl: '0', barva: 256, typ: 'DASHDOTX2', mt: .12, tl: .3 }; v.typy.set('DASHDOTX2', { nazev: 'DASHDOTX2', popis: '', vzor: [25.4, -12.7, 0, -12.7].map(d => ({ d })) });
  const kresba = b => { const o = []; OS.kresli(v, [{ t: 'cara', b, uz: false, ...Z }], { cara: (k, q) => o.push([k.split('|')[2].split(' ').filter(Boolean).map(Number), q]), text() {}, plocha() {} }, [1, 0, 0, -1, 0, 0], { tisk: true, tlk: 1, okno: [-500, -500, 500, 500] }); return o; }, delka = q => q.slice(1).reduce((l, p, i) => l + Math.hypot(p[0] - q[i][0], p[1] - q[i][1]), 0);
  const uplne = ([d, q]) => { const per = d.reduce((x, y) => x + y, 0), zb = (delka(q) - d[0]) / per; a(Math.abs(zb - Math.round(zb)) < .01, 'poslední čárka není celá: ' + zb); };
  for (const l of [20, 23.7, 31, 88.8]) { const o = kresba([[0, 0], [l, 0]]); a.equal(o.length, 1); uplne(o[0]); }
  const L = kresba([[0, 0], [40, 0], [40, 27]]); a.equal(L.length, 2, 'lomená čára se v rohu dělí'); L.forEach(uplne);
  a.deepEqual(kresba([[0, 0], [2, 0]])[0][0], [], 'čára kratší než čárka je plná');
  a.equal(kresba([...Array(40)].map((_, i) => [i, i % 2])).length, 1, 'drobně lomená čára drží vzor přes rohy');
  const pas = OS.sablona(OS.prazdny()), Zp = { hl: 'Hydroizolace' }; let ploch = 0; // zaokrouhlení nesmí smyčku obdélníků zastavit na místě
  for (let i = 1; i <= 400; i++) OS.kresli(pas, [{ t: 'cara', b: [[50900.3 + i, 20000.1], [50000.7, 20014.3 + i / 7]], uz: false, ...Zp }], { cara() {}, text() {}, plocha() { ploch++; } }, [1, 0, 0, -1, 0, 0], { okno: [-1e6, -1e6, 1e6, 1e6], tisk: true, tlk: 1, lts: 6 + i / 97 }); a(ploch > 400 * 5, 'obdélníků je ' + ploch);
});
// ── kóty navázané na prvky ──
const domekKot = (jed = 'mm', uhel = 0) => { // stěna 300 se zateplením 160 délky 7160, okno 1500 a řetězec kót na líci zateplení
  const v = OS.prazdny(jed), U = 1 / v.naMm(), R = OS.M.otoc(uhel), f = q => OS.M.bod(R, q.map(x => x * U)), us = (a, b) => cara([f(a), f(b)]), kota = (a, b, o = {}) => ({ t: 'kota', hl: 'Kóty', a: f([a, 460]), b: f([b, 460]), p: f([0, 1500]), uhel, v: 125 * U, ...o });
  const steny = [us([0, 0], [7160, 0]), us([0, 300], [7160, 300]), us([0, 460], [7160, 460]), us([0, 0], [0, 460]), us([7160, 0], [7160, 460])], okno = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.OKNO, s: 1500, v: 1200, par: 1200, t: 300, iz: 160, izs: 'A', m: 50, d: 900 }, f([2460, 150]), uhel, H);
  const koty = [kota(0, 1710), kota(1710, 3210, { text: '<>\\X1200(1200)' }), kota(3210, 7160), kota(0, 7160, { p: f([0, 2000]) })]; v.zmen(v.model, [], [...steny, okno, ...koty]); return { v, okno, steny, koty, f, U, kota };
};
const koty = v => v.model.prvky.filter(e => e.t === 'kota').map(e => v.textKoty(e).join('/')), pozor = v => OS.vsechnaVarovani(v).map(q => q.duvod), D = OS.DUVODY_KOT, KOTY0 = ['1710', '1500/1200(1200)', '3950', '7160'];
t('okno 1500 → 1800: řetězec kót se přepočítá, celková kóta zůstane, Zpět vrátí všechno', () => {
  for (const u of [0, Math.PI / 2, .7]) { const { v, okno } = domekKot('mm', u); a.deepEqual(koty(v), KOTY0); v.zmen(v.model, [okno], [OS.upravOtvor(v, okno, { s: 1800 })]); a.deepEqual(koty(v), ['1560', '1800/1200(1200)', '3800', '7160']); a.deepEqual(pozor(v), []); a.equal(v.koty.zmenene.length, 3); v.zpet(); a.deepEqual(koty(v), KOTY0); v.vpred(); a.equal(koty(v)[1], '1800/1200(1200)'); }
  const m = domekKot('m'); m.v.zmen(m.v.model, [m.okno], [OS.upravOtvor(m.v, m.okno, { s: 1800 })]); a.deepEqual(koty(m.v).slice(0, 3), ['1,56', '1,80/1200(1200)', '3,80']); });
t('posun okna přepočítá kóty vedle něj, výška a parapet se přepíšou pod čarou', () => { const { v, okno, U } = domekKot(); const n = OS.preved(okno, OS.M.posun(200, 0)); v.zmen(v.model, [okno], [n]); a.deepEqual(koty(v), ['1910', '1500/1200(1200)', '3750', '7160']);
  v.zmen(v.model, [n], [OS.upravOtvor(v, n, { v: 1500, par: 900 })]); a.equal(koty(v)[1], '1500/1500(900)'); a.deepEqual(pozor(v), []); });
t('dveře se zubem v ostění: kóta drží na okraji, na kterém ležela', () => { const v = OS.prazdny(), d = OS.vytvorOtvor(v, { ...OS.VYCHOZI_OTVOR.DVERE, s: 800, t: 300, zub: 50 }, [2000, 0], 0, H), k = (a, b) => ({ t: 'kota', hl: 'Kóty', a: [a, 150], b: [b, 150], p: [0, 900], uhel: 0, v: 125 }); v.zmen(v.model, [], [d, k(1600, 2400), k(1550, 2450), k(1500, 2500), k(0, 2000)]);
  v.zmen(v.model, [d], [OS.upravOtvor(v, d, { s: 900 })]); a.deepEqual(koty(v), ['900', '1000', '1100', '2000']); a.deepEqual(pozor(v), []); });
t('ručně přepsaná kóta se nezmění a dostane varování, které přežije uložení', () => { const { v, okno, koty: k } = domekKot(), r = { ...OS.kopie(k[1]), text: '1500' }; v.zmen(v.model, [k[1]], [r]); a.deepEqual(pozor(v), []); v.zmen(v.model, [okno], [OS.upravOtvor(v, okno, { s: 1800 })]);
  a.deepEqual(koty(v), ['1560', '1500', '3800', '7160']); a.deepEqual(pozor(v), [D.rucne]); a.equal(v.koty.pozor[0].kota, r); a.equal(v.hladiny.get(OS.HLADINA_KONTROLY).tisk, false, 'varování se netiskne');
  const w = OS.cti(OS.zapis(v)); a.deepEqual(pozor(w), [D.rucne]); a.equal(OS.vsechnaVarovani(w)[0].kota.text, '1500'); const s = OS.zapis(w); a.deepEqual(pozor(OS.cti(s)), [D.rucne]);
  const q = OS.vsechnaVarovani(w)[0].kota; w.zmen(w.model, [q], [{ ...OS.kopie(q), text: undefined, a: [1560, 460], b: [3360, 460] }]); a.deepEqual(pozor(w), [], 'opravená kóta varování ztratí'); a(!w.model.prvky.some(e => e.nazev === 'OS-KOTA-POZOR'));
  const vse = v.model.prvky.slice(); v.zmen(v.model, vse, vse.map(e => OS.preved(e, OS.M.posun(1e5, 5e4)))); a.deepEqual(pozor(v), [D.rucne], 'posunutý výkres si varování nese'); a.deepEqual(koty(v), ['1560', '1500', '3800', '7160']); v.zpet(); v.zpet(); a.deepEqual(pozor(v), []); });
t('smazané okno: kóty zůstanou s varováním, vrácené okno ho zruší, smazaná kóta ho vezme s sebou', () => { const { v, okno, koty: k } = domekKot(); v.zmen(v.model, [okno], []); a.deepEqual(koty(v), KOTY0); a.deepEqual(pozor(v), [D.smazano, D.smazano, D.smazano]);
  v.zmen(v.model, [k[0]], []); a.equal(pozor(v).length, 2); v.zmen(v.model, [], [OS.kopie(okno)]); a.deepEqual(pozor(v), []); const x = domekKot(); x.v.zmen(x.v.model, [x.okno, ...x.koty.slice(0, 3)], []); a.deepEqual(pozor(x.v), []); });
t('stěna: posunutý líc přepočítá kóty, tloušťku i celek; nejasný a volný bod dostane varování', () => { const { v, steny, kota } = domekKot(); v.zmen(v.model, steny, steny.map(e => OS.protahni(e, [7000, -100, 8000, 600], [500, 0]))); a.deepEqual(koty(v), ['1710', '1500/1200(1200)', '4450', '7660']); a.deepEqual(pozor(v), []); v.zpet();
  v.zmen(v.model, [steny[4]], [OS.preved(steny[4], OS.M.posun(500, 0))]); a.deepEqual(koty(v), KOTY0); a.deepEqual(pozor(v), [D.nejasne, D.nejasne], 'ostatní čáry v rohu zůstaly');
  const w = OS.prazdny(), s = [cara([[0, 0], [3000, 0]]), cara([[0, 300], [3000, 300]])], tl = { t: 'kota', hl: 'Kóty', a: [1000, 0], b: [1000, 300], p: [-500, 0], uhel: Math.PI / 2, v: 125 }; w.zmen(w.model, [], [...s, tl]); w.zmen(w.model, [s[1]], [OS.preved(s[1], OS.M.posun(0, 140))]); a.deepEqual(koty(w), ['440']); a.deepEqual(pozor(w), []);
  const x = domekKot(); x.v.zmen(x.v.model, [], [OS.kopie(x.steny[4])]); x.v.zmen(x.v.model, [x.steny[4]], [OS.preved(x.steny[4], OS.M.posun(500, 0))]); a.deepEqual(koty(x.v), KOTY0); a.deepEqual(pozor(x.v), [D.nejasne, D.nejasne]);
  const y = domekKot(); const volna = { ...kota(1710, 3210), a: [1710, 900], b: [3210, 900] }; y.v.zmen(y.v.model, y.koty, [volna]); y.v.zmen(y.v.model, [y.okno], [OS.upravOtvor(y.v, y.okno, { s: 1800 })]); a.deepEqual(koty(y.v), ['1500']); a.deepEqual(pozor(y.v), [D.volna]); });
t('skříň přisazená ke stěně: posun stěny jen varuje, posun skříně kótu stěny nechá', () => { const v = OS.prazdny(); v.bloky.set('Skříň', { nazev: 'Skříň', baze: [0, 0], prvky: [{ ...obd(0, 0, 600, 1200), hl: '0' }] }); const st = [0, 3000].map(x => cara([[x, 0], [x, 4000]])), sk = { t: 'blok', nazev: 'Skříň', hl: '0', p: [2400, 0], sx: 1, sy: 1, uhel: 0, at: [] }, k = (a, b) => ({ t: 'kota', hl: 'Kóty', a: [a, 0], b: [b, 0], p: [0, -500], uhel: 0, v: 125 });
  v.zmen(v.model, [], [...st, sk, k(0, 3000), k(0, 2400)]); v.zmen(v.model, [st[1]], [OS.preved(st[1], OS.M.posun(200, 0))]); a.deepEqual(koty(v), ['3000', '2400']); a.deepEqual(pozor(v), [D.nejasne]); v.zpet(); v.zmen(v.model, [sk], [OS.preved(sk, OS.M.posun(-500, 0))]); a.deepEqual(koty(v), ['3000', '1900']); a.deepEqual(pozor(v), []); });
t('kóta se nemění, když se prvek jen přepíše, přebarví, rozbije nebo ořízne jinde, a když ji mění sám uživatel', () => { const { v, okno, steny, koty: k } = domekKot(); v.zmen(v.model, [okno], [{ ...OS.kopie(okno), hl: 'Kóty' }]); a.equal(v.model.prvky.filter((e, i) => k.includes(e)).length, 4);
  v.zmen(v.model, [steny[4]], [cara([[7160, 0], [7160, 200]]), cara([[7160, 200], [7160, 460]])]); a.deepEqual(koty(v), KOTY0); a.deepEqual(pozor(v), []);
  const x = domekKot(), o = [1000, -100, 9000, 600], s = x.v.model.prvky.slice(); x.v.zmen(x.v.model, s, s.map(e => OS.protahni(e, o, [100, 0]))); a.deepEqual(koty(x.v), ['1810', '1500/1200(1200)', '3950', '7260']); a.deepEqual(pozor(x.v), []);
  const m = domekKot(); m.v.meritko = 50; OS.zmenMeritko(m.v, 50, 100); a.deepEqual(koty(m.v), KOTY0, 'změna měřítka kóty nemění'); a.deepEqual(pozor(m.v), []); });
t('okno posunuté za druhý konec kóty, zamčená hladina a kóta na listu dostanou varování', () => { const { v, okno } = domekKot(); v.zmen(v.model, [okno], [OS.preved(okno, OS.M.posun(-1800, 0))]); a(pozor(v).includes(D.prohozeni)); const z = domekKot(); z.v.zmenHladinu('Kóty', { zamek: true }); z.v.zmen(z.v.model, [z.okno], [OS.upravOtvor(z.v, z.okno, { s: 1800 })]); a.deepEqual(koty(z.v), KOTY0); a.deepEqual(pozor(z.v), [D.zamek, D.zamek, D.zamek]);
  const l = domekKot(), L = { nazev: 'A3', w: 420, h: 297, x: 0, y: 0, prvky: [{ t: 'vyrez', hl: '0', s: [200, 150], w: 300, h: 200, stred: [3000, 0], vm: 10000, uhel: 0 }] }, na = x => [200 + (x - 3000) / 50, 150 + 460 / 50]; l.v.listy.push(L); L.prvky.push({ t: 'kota', hl: 'Kóty', a: na(1710), b: na(3210), p: [0, 200], uhel: 0, v: 2.5, text: '1500' }, { t: 'kota', hl: 'Kóty', a: na(0), b: na(7160), p: [0, 210], uhel: 0, v: 2.5 }); const L0 = L.prvky;
  l.v.zmen(l.v.model, [l.okno], [OS.upravOtvor(l.v, l.okno, { s: 1800 })]); a.deepEqual(OS.vsechnaVarovani(l.v).map(q => [q.l.nazev, q.duvod, q.kota.text]), [['A3', D.list, '1500']]); l.v.zpet(); a.equal(L.prvky, L0); });
// Při pochybnosti se kóta nepřepisuje, jen označí. Nálezy z kontroly PR 93.
const zmenOkno = (v, e, z) => { const n = OS.upravOtvor(v, e, z); v.zmen(v.model, [e], [n]); return n; }, dveOkna = (o = {}) => { // okna 1500 na 2460 a 5460, kóta mezery 3210 až 4710
  const { v, okno, koty: k, kota, f } = domekKot(), druhe = OS.preved(okno, OS.M.posun(3000, 0)); delete druhe.hnd; const mezera = kota(3210, 4710, o); v.zmen(v.model, k, [druhe, mezera]); v.koty = null; return { v, okno, druhe, mezera, f }; };
t('nález 1: kóta cizí úsečky na straně bez izolace se s oknem nezmění, ani ruční popis pod čarou', () => {
  for (const [uhel, zrc] of [[0, 0], [.67, 0], [0, 1]]) { const { v, okno, koty: k, kota, f } = domekKot('mm', uhel), Z = zrc ? OS.M.zrcadli(f([0, 0]), f([1, 0])) : null, z = e => Z ? OS.preved(e, Z) : e; let w = okno;
    const us = cara([f([1710, -150]), f([3210, -150])]), cizi = { ...kota(1710, 3210, { text: '<>\\X1200(1200)' }), a: f([1710, -150]), b: f([3210, -150]), p: f([0, -900]) }; v.zmen(v.model, k, [us, cizi]); if (Z) { const p = v.model.prvky.slice(); v.zmen(v.model, p, p.map(z)); w = v.model.prvky.find(OS.otvor); }
    zmenOkno(v, w, { s: 1800 }); a.deepEqual(koty(v), ['1500/1200(1200)']); a.deepEqual(pozor(v), []); v.zpet(); zmenOkno(v, w, { v: 1500 }); a.deepEqual(koty(v), ['1500/1200(1200)']); a.deepEqual(pozor(v), []); }
  // cizí úsečka přímo na líci stěny: vazba není jistá, kóta i popis zůstanou a dostanou varování
  const x = domekKot(), us = cara([[1710, 460], [3210, 460]]); x.v.zmen(x.v.model, [x.koty[0], x.koty[2], x.koty[3]], [us]); zmenOkno(x.v, x.okno, { s: 1800 }); a.deepEqual(koty(x.v), ['1500/1200(1200)']); a.deepEqual(pozor(x.v), [D.nejasne]); x.v.zpet(); zmenOkno(x.v, x.okno, { v: 1500 }); a.deepEqual(koty(x.v), ['1500/1200(1200)']); a.deepEqual(pozor(x.v), [D.podtext]); });
t('nález 2: varování nezmizí, když se změní jiný prvek; kóta s varováním se sama nepřepočítá', () => { const { v, okno, druhe } = dveOkna(); v.zmen(v.model, [okno], []); a.deepEqual(pozor(v), [D.smazano]); zmenOkno(v, druhe, { s: 1800 }); a.deepEqual(koty(v), ['1500']); a.deepEqual(pozor(v), [D.smazano]); a.deepEqual(pozor(OS.cti(OS.zapis(v))), [D.smazano]);
  v.zmen(v.model, [], [OS.kopie(okno)]); a.deepEqual(pozor(v), [D.smazano], 'druhý konec pořád nesedí');
  const x = domekKot(); const r = { ...OS.kopie(x.koty[1]), text: '<>\\X1300(1200)' }; x.v.zmen(x.v.model, x.koty, [r]); const w = zmenOkno(x.v, x.okno, { v: 1400 }); a.deepEqual(pozor(x.v), [D.podtext]); const w2 = zmenOkno(x.v, w, { s: 1800 }); a.deepEqual(koty(x.v), ['1500/1300(1200)']); a.deepEqual(pozor(x.v), [D.podtext]);
  // uživatel opraví jen délku: popis pod čarou pořád nesedí; po opravě obojího varování zmizí
  const q = x.v.model.prvky.find(e => e.t === 'kota'), q1 = { ...OS.kopie(q), a: [1560, 460], b: [3360, 460] }; x.v.zmen(x.v.model, [q], [q1]); a.deepEqual(pozor(x.v), [D.podtext]); x.v.zmen(x.v.model, [q1], [{ ...OS.kopie(q1), text: '<>\\X1400(1200)' }]); a.deepEqual(pozor(x.v), []); a.equal(OS.otvor(w2).s, 1800);
  // uživatel posune jen jeden konec kóty, u které první okno chybí
  const y = dveOkna(); y.v.zmen(y.v.model, [y.okno], []); y.v.zmen(y.v.model, [y.mezera], [{ ...OS.kopie(y.mezera), b: [4600, 460] }]); a.deepEqual(pozor(y.v), [D.smazano]); });
t('nález 3: kóta na listu ohlásí i změnu výšky a parapetu', () => { for (const m of [20, 50, 100, 200]) for (const [z, ceka] of [[{ v: 1500 }, 1], [{ par: 900 }, 1], [{ s: 1800 }, 1], [{ typ: 'O' }, 0]]) { const { v, okno } = domekKot(), na = x => [200 + (x - 2460) / m, 150 + 460 / m], L = { nazev: 'A3', w: 420, h: 297, x: 0, y: 0, prvky: [{ t: 'vyrez', hl: '0', s: [200, 150], w: 300, h: 200, stred: [2460, 0], vm: 200 * m, uhel: 0 }, { t: 'kota', hl: 'Kóty', a: na(1710), b: na(3210), p: [0, 200], uhel: 0, v: 2.5, text: '1500\\X1200(1200)' }] }; v.listy.push(L);
  zmenOkno(v, okno, z); const o = OS.vsechnaVarovani(v).filter(q => q.l === L); a.deepEqual(o.map(q => q.duvod), ceka ? [D.list] : [], `1:${m} ${JSON.stringify(z)}`); a.equal(L.prvky[1].text, '1500\\X1200(1200)'); } });
t('nález 4: okno posunuté napříč si svou kótu vezme s sebou, sousední kóty dostanou varování', () => { for (const x of [0, 200]) { const { v, okno } = domekKot(), n = OS.preved(okno, OS.M.posun(x, 2000)); v.zmen(v.model, [okno], [n]); a.deepEqual(koty(v), KOTY0); a.deepEqual(pozor(v), [D.napric, D.napric]); const q = v.model.prvky.filter(e => e.t === 'kota')[1]; a.deepEqual([q.a, q.b], [[1710 + x, 2460], [3210 + x, 2460]]);
    zmenOkno(v, n, { s: 1800 }); a.deepEqual(koty(v), ['1710', '1800/1200(1200)', '3950', '7160']); a.equal(pozor(v).length, 2); }
  const y = domekKot(), vse = [...y.steny, y.okno]; y.v.zmen(y.v.model, vse, vse.map(e => OS.preved(e, OS.M.posun(0, 2000)))); a.deepEqual(koty(y.v), KOTY0); a.deepEqual(pozor(y.v), [], 'celá stěna napříč vezme kóty s sebou'); a.equal(y.v.model.prvky.find(e => e.t === 'kota').a[1], 2460); });
t('nález 5: šikmá kóta pozná prohozené konce', () => { for (const uhel of [0, null]) { const { v, okno } = dveOkna({ uhel }); v.zmen(v.model, [okno], [OS.preved(okno, OS.M.posun(5000, 0))]); a.deepEqual(koty(v), ['1500']); a.deepEqual(pozor(v), [D.prohozeni]); }
  const { v, okno } = dveOkna({ uhel: null }); v.zmen(v.model, [okno], [OS.preved(okno, OS.M.posun(500, 0))]); a.deepEqual(koty(v), ['1000']); a.deepEqual(pozor(v), []);
  const x = domekKot(), k = { ...x.kota(0, 1710), uhel: null, a: [0, 0] }; x.v.zmen(x.v.model, x.koty, [k]); const d0 = koty(x.v); zmenOkno(x.v, x.okno, { s: 1800 }); a.deepEqual(koty(x.v), d0); a.deepEqual(pozor(x.v), [D.tvar], 'kóta šikmo ke stěně se nepřepočítá, jen varuje'); });
t('po Zpět nezůstane hladina ani blok varování, Znovu je vrátí', () => { const { v, okno } = domekKot(), s0 = OS.zapis(v); v.zmen(v.model, [okno], []); a(v.hladiny.has(OS.HLADINA_KONTROLY)); v.zpet(); a(!v.hladiny.has(OS.HLADINA_KONTROLY)); a(!v.bloky.has('OS-KOTA-POZOR')); a.equal(OS.zapis(v).length, s0.length); v.vpred(); a(v.hladiny.has(OS.HLADINA_KONTROLY)); a.equal(pozor(v).length, 3); a.equal(pozor(OS.cti(OS.zapis(v))).length, 3); });
t('popis pod čarou neprochází u každé kóty všechny změny', () => { const { v, okno, kota } = domekKot(), N = 3000, dal = [...Array(N)].map((_, i) => cara([[i * 10, 9000], [i * 10, 9500]])), k = [...Array(300)].map((_, i) => ({ ...kota(1710, 3210, { text: '<>\\X1200(1200)' }), p: [0, 2000 + i] })); v.zmen(v.model, [], [...dal, ...k]); let cteni = 0; const f = OS.otvor; OS.otvor = e => { cteni++; return f(e); };
  try { v.zmen(v.model, [okno, ...dal], [OS.upravOtvor(v, okno, { v: 1500 }), ...dal.map(e => OS.preved(e, OS.M.posun(0, 10)))]); } finally { OS.otvor = f; } a(cteni < 60000, 'čtení otvorů: ' + cteni); a.equal(koty(v).filter(q => q === '1500/1500(1200)').length, 301); });
t('otevření starého výkresu s nesedící kótou nic nezmění', () => { const { v, okno } = domekKot(), f = OS.navazKoty; OS.navazKoty = null; v.zmen(v.model, [okno], [OS.upravOtvor(v, okno, { s: 1800 })]); OS.navazKoty = f; const s = OS.zapis(v), w = OS.cti(s), bez = x => x.replace(/\$HANDSEED\r\n\s*5\r\n\w+/, ''); a.deepEqual(koty(w), KOTY0); a.equal(bez(OS.zapis(w)), bez(s)); });
console.log(`\n${n} testů v pořádku`);
