// node test/pdf.js
'use strict';
const OS = require('../vykres/dxf.js'); require('../vykres/pdf.js'); const a = require('assert').strict, zlib = require('zlib'), { slozPdf, vektor, sken, mm } = require('./pdf-vzorek.js');
let n = 0; const fronta = [], t = (jm, f) => fronta.push([jm, f]), bl = (x, y, e = .01) => a.ok(Math.abs(x - y) < e, `${x} ≠ ${y}`), hazi = (b, v) => a.throws(() => OS.ctiPdf(b).strana(0), e => v.test(e.message) && !/undefined|Cannot|not a function/.test(e.message)), bezZ = e => JSON.parse(JSON.stringify(e, (k, w) => ['z', 'hnd', 'data'].includes(k) ? undefined : typeof w === 'number' ? +w.toFixed(6) : w));

t('rozbalení dat: stejný výsledek jako zlib, useknutá data dají začátek', () => {
  let s = 3; const nah = () => (s = (s * 1103515245 + 12345) >>> 0) >>> 16; for (const [vel, mez] of [[0, 1], [1, 255], [5000, 4], [70000, 255], [200000, 20]]) for (const level of [0, 1, 9]) { const d = Buffer.from(Array.from({ length: vel }, () => nah() % mez)); a.deepEqual(Buffer.from(OS.rozbalDeflate(zlib.deflateSync(d, { level }))), d); }
  const d = Buffer.from('Půdorys '.repeat(3000)), z = zlib.deflateSync(d), k = Buffer.from(OS.rozbalDeflate(z.subarray(0, z.length >> 1))); a.ok(k.length > 0 && k.equals(d.subarray(0, k.length)));
});
t('vektorové PDF: čáry, kružnice, plocha a texty jsou v mm papíru na svém místě', () => {
  const p = OS.ctiPdf(vektor()), S = p.strana(0), P = S.prvky; a.equal(p.stran, 1); bl(S.w, 420); bl(S.h, 297); a.deepEqual(S.meritka, [50]); a.deepEqual(S.obrazy, []);
  a.equal(P[0].t, 'cara'); a.equal(P[0].uz, true, 'čtyři navazující čáry jsou jeden obrys'); a.equal(P[0].b.length, 4); [[20, 20], [120, 20], [120, 80], [20, 80]].forEach((q, i) => { bl(P[0].b[i][0], q[0]); bl(P[0].b[i][1], q[1]); }); bl(P[0].tl, .5); a.equal(P[0].barva, 0);
  const k = P.find(e => e.t === 'kruh'); bl(k.s[0], 200); bl(k.s[1], 100); bl(k.r, 20, .02); a.equal(k.barva, '#ff0000'); const f = P.filter(e => e.t === 'srafa'); a.equal(f.length, 1, 'bílé pozadí se nebere'); a.equal(f[0].barva, '#808080');
  const c = P.find(e => e.car); bl(c.car[0], 6); bl(c.car[1], 3); const o = P.find(e => e.t === 'cara' && Math.abs(e.b[0][1] - 225) < .1); bl(o.b[0][0], 300); bl(o.b[1][0], 350); // ořez
  const fm = P.find(e => e.t === 'cara' && Math.abs(e.b[0][0] - 300) < .1 && Math.abs(e.b[0][1] - 20) < .1); bl(fm.b[1][0], 320); a.ok(!P.some(e => e.t === 'cara' && Math.abs(e.b[0][0] - 10) < .1), 'skrytá hladina se nekreslí');
});
t('texty: kousky se spojí, české znaky, převodní tabulka, otočení, neviditelný text se vynechá', () => {
  const T = OS.ctiPdf(vektor()).strana(0).prvky.filter(e => e.t === 'text'); a.deepEqual(T.map(e => e.s), ['Pudorys 1.NP', 'Měřítko 1:50', 'Půabc'].map((s, i) => i === 2 ? 'P' + 'ů' + 'abc' : s)); bl(T[0].p[0], 30); bl(T[0].p[1], 60); bl(T[0].v, 5 * .716); bl(T[2].uhel, Math.PI / 2, 1e-6);
});
t('otočená stránka a zmenšená jednotka', () => { const S = OS.ctiPdf(vektor('/Rotate 90 /UserUnit 2')).strana(0); bl(S.w, 594); bl(S.h, 840); const b = S.prvky[0].b; bl(b[0][0], 40); bl(b[0][1], 800); });
t('objekty ve stlačeném proudu, soubor bez tabulky odkazů', () => {
  const O = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Contents 4 0 R >>'], H = O.map((s, i) => `${i + 1} ${O.slice(0, i).join(' ').length + (i ? 1 : 0)}`).join(' ') + ' ';
  const b = slozPdf({ 4: ['', '0 0 m 50 50 l S', true], 5: [`/Type /ObjStm /N 3 /First ${H.length}`, H + O.join(' '), true] }, '', false), S = OS.ctiPdf(b).strana(0); a.equal(S.prvky.length, 1); bl(S.prvky[0].b[1][0], 50 * 25.4 / 72);
});
t('chyby česky: jiný soubor, zamčené PDF, prázdno; poškozené PDF se nezasekne', () => {
  hazi(new Uint8Array(50), /není soubor PDF/); hazi(slozPdf({ 1: '<< /Type /Catalog /Pages 2 0 R >>', 7: '<< /Filter /Standard /V 4 >>' }, '/Root 1 0 R /Encrypt 7 0 R'), /zamčené/); hazi(slozPdf({ 1: '<< >>' }), /chybí seznam stránek|není žádná stránka/);
  const b = vektor(); let s = 11; const nah = () => (s = (s * 1103515245 + 12345) >>> 0) >>> 8, zac = Date.now(); for (let k = 0; k < 300; k++) { const c = k % 3 ? b.slice() : b.slice(0, nah() % b.length); for (let q = 0; q < 8 && c.length; q++) c[nah() % c.length] = nah() & 255; try { OS.ctiPdf(c).strana(0); } catch (e) { a.ok(!/undefined|Cannot|not a function|not iterable|call stack/.test(e.message), e.message); } } a.ok(Date.now() - zac < 20000);
});
const nakresli = (S, nazev = 'Podklad plan PDF', k = 50) => { const v = OS.prazdny(); OS.podkladPdf(v, nazev, S); v.zmen(v.model, [], [{ t: 'blok', spod: true, hl: '0', nazev, p: [1000, 2000], sx: k, sy: k, uhel: 0, at: [] }]); return v; };
t('podklad z PDF v měřítku 1:50 má skutečné délky a přežije uložení', () => {
  const v = nakresli(OS.ctiPdf(vektor()).strana(0)), g = v.rozloz(v.model.prvky[0]).g[0]; bl(g.b[0][0], 1000 + 20 * 50, .1); bl(g.b[1][0] - g.b[0][0], 5000, .1); const B = v.bloky.get('Podklad plan PDF').prvky, c = B.find(e => e.typ); a.equal(c.typ, 'Čárkovaná'); bl(c.mt, 2, .001);
  const w = OS.cti(OS.zapis(v)); a.equal(w.bloky.get('Podklad plan PDF').prvky.length, B.length); bl(w.rozloz(w.model.prvky[0]).g[0].b[2][1], 2000 + 80 * 50, .1);
});
t('kalibrace dvěma body: první bod zůstane, délka sedí', () => {
  const v = nakresli(OS.ctiPdf(vektor()).strana(0)), e = v.model.prvky[0], b = v.rozloz(e).g[0].b, k = OS.kalibruj(e, b[0], b[1], 10000), q = v.rozloz(k).g[0].b; bl(q[0][0], b[0][0], 1e-6); bl(q[0][1], b[0][1], 1e-6); bl(q[1][0] - q[0][0], 10000, 1e-6); bl(k.sx, 100, .01); a.equal(OS.kalibruj(e, b[0], b[0], 10), null); a.equal(OS.kalibruj(e, b[0], b[1], 0), null);
});
t('rozložení: čáry, texty a šrafy mají své hladiny, řada rovnoběžek je šrafa, stupně schodů ne', () => {
  const v = nakresli(OS.ctiPdf(vektor()).strana(0)), N = OS.rozlozPodklad(v, v.model.prvky[0]), H = h => N.filter(e => e.hl === h); a.equal(N.length, v.bloky.get('Podklad plan PDF').prvky.length); a.deepEqual(H('PDF Texty').map(e => e.t), ['text', 'text', 'text']); a.equal(H('PDF Šrafy').filter(e => e.t === 'cara').length, 12); a.equal(H('PDF Šrafy').filter(e => e.t === 'srafa').length, 1);
  bl(N[0].b[1][0] - N[0].b[0][0], 5000, .1); a.equal(N[0].barva, undefined, 'černá je barva hladiny'); bl(H('PDF Texty')[0].v, 5 * .716 * 50, .5); a.ok(OS.jdeRozlozit(v, 'Podklad plan PDF')); const w = OS.cti(OS.zapis(v)); a.deepEqual(OS.rozlozPodklad(w, w.model.prvky[0]).map(e => e.hl), N.map(e => e.hl), 'po uložení se rozloží stejně');
});
t('sken: otočený obrázek, uložení do DXF a zpět beze změny dat', async () => {
  const S = OS.ctiPdf(sken()).strana(0), o = S.obrazy[0]; bl(S.w, 297); bl(S.h, 210); a.equal(S.obrazy.length, 1); a.equal(o.typ, 'raw'); [[0, 210], [0, 0], [297, 210]].forEach((q, i) => { bl(o.b[i][0], q[0]); bl(o.b[i][1], q[1]); });
  o.data = await OS.png(o.w, o.h, o.kan, o.data); o.typ = 'image/png'; a.deepEqual([...o.data.subarray(0, 4)], [137, 80, 78, 71]); const v = nakresli(S, 'Podklad sken PDF'), ob = w => w.bloky.get('Podklad sken PDF').prvky.filter(e => e.t === 'obraz'); a.ok(OS.maObraz(v, 'Podklad sken PDF')); a.ok(!OS.jdeRozlozit(v, 'Podklad sken PDF'));
  const x1 = OS.zapis(v), w = OS.cti(x1), x2 = OS.zapis(w), w2 = OS.cti(x2); for (const q of [w, w2]) { a.equal(ob(q).length, 1); a.deepEqual(Buffer.from(ob(q)[0].data.data), Buffer.from(o.data)); a.deepEqual(bezZ(ob(q)), bezZ(ob(v))); } a.equal((x2.match(/AUTOED_OBRAZKY/g) || []).length, 1); a.equal((x2.match(/^AUTOED_OBRAZ$/gm) || []).length, 1);
  const L = x2.split(/\r?\n/), c = new Set(); for (let i = L.indexOf('TABLES') + 1; i < L.length - 1; i += 2) if (L[i].trim() === '5') { a.ok(!c.has(L[i + 1]), 'číslo prvku dvakrát'); c.add(L[i + 1]); }
  w2.zmen(w2.model, w2.model.prvky, []); w2.bloky.delete('Podklad sken PDF'); a.ok(!/^AUTOED_OBRAZ$/m.test(OS.zapis(w2)), 'smazaný podklad nechal data v souboru');
});
t('obrázky: šedý 1 bit, paleta, JPEG beze změny, nepodporovaný typ se ohlásí', () => {
  const str = (s, d, st) => OS.ctiPdf(slozPdf({ 1: '<< /Type /Catalog /Pages 2 0 R >>', 2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', 3: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> >> >>`, 4: ['', 'q 100 0 0 100 0 0 cm /Im Do Q'], 5: [`/Subtype /Image /Width 8 /Height 2 ${s}`, d, st] })).strana(0);
  a.deepEqual([...str('/ColorSpace /DeviceGray /BitsPerComponent 1', Buffer.from([0xF0, 0x0F]), true).obrazy[0].data], [255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255]); a.deepEqual([...str('/ColorSpace [/Indexed /DeviceRGB 1 <FF000000FF00>] /BitsPerComponent 1', Buffer.from([0x80, 0]), true).obrazy[0].data.subarray(0, 6)], [0, 255, 0, 255, 0, 0]);
  const j = str('/Filter /DCTDecode /ColorSpace /DeviceRGB /BitsPerComponent 8', Buffer.from([255, 216, 255, 1, 2])).obrazy[0]; a.equal(j.typ, 'image/jpeg'); a.deepEqual([...j.data], [255, 216, 255, 1, 2]); const x = str('/Filter /CCITTFaxDecode', Buffer.from([1])); a.equal(x.obrazy.length, 0); a.deepEqual(x.preskoceno, { 'obrázek CCITTFax': 1 });
});
(async () => { for (const [jm, f] of fronta) { await f(); n++; console.log('OK  ' + jm); } console.log(`\n${n} testů PDF v pořádku`); })().catch(e => { console.error(e); process.exit(1); });
