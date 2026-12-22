// DWG_VZORKY=/cesta/ke/vzorkum node test/dwg.js
// Zkušební výkresy nejsou v repozitáři (jsou cizí). Složka má obsahovat soubory *.dwg a ke každému *.ref.dxf = převod jiným programem.
// Bez složky proběhnou jen zkoušky chybových hlášek a test skončí kódem 0.
const OS = require('../vykres/dxf.js'); require('../vykres/dwg.js'); require('../vykres/skica.js'); const a = require('assert'), fs = require('fs'), path = require('path');
let n = 0; const t = (jm, f) => { f(); n++; console.log('OK  ' + jm); };
const hazi = (buf, vzor) => { let e = null; try { OS.dwgNaDxf(buf); } catch (x) { e = x; } a(e instanceof Error, 'měla přijít chyba'); a(vzor.test(e.message), 'hláška: ' + e.message); a(!/undefined|TypeError|RangeError|Cannot read/.test(e.message), 'hláška z hloubi kódu: ' + e.message); };
const hlava = (jm, vel = 4096) => { const b = new Uint8Array(vel); for (let i = 0; i < 6; i++) b[i] = jm.charCodeAt(i); return b; };

t('co není DWG, vyhodí srozumitelnou chybu', () => { hazi(new TextEncoder().encode('  0\nSECTION\n  2\nHEADER\n'), /není soubor DWG/); hazi(new Uint8Array(0), /není soubor DWG/); hazi(null, /nepodařilo načíst/); });
t('staré a nepodporované verze vyhodí chybu se jménem verze', () => { hazi(hlava('AC1009'), /R11\/R12 \(AC1009\)/); hazi(hlava('AC1014'), /R14 \(AC1014\)/); hazi(hlava('AC1099'), /AC1099 \(neznámá verze\).*DWG 2018/); });
t('nesmyslná data vyhodí chybu česky', () => {
  hazi(hlava('AC1032'), /poškozený/); hazi(hlava('AC1032', 64), /poškozený/); hazi(hlava('AC1015'), /poškozený/); // formát 2000 se čte, prázdná hlavička je jen poškozený soubor
  let s = 12345; const b = hlava('AC1032', 200000); for (let i = 6; i < b.length; i++) { s = (s * 1103515245 + 12345) >>> 0; b[i] = s >>> 16; } hazi(b, /poškozený/);
});

// Výkresy z jiného programu (test/dwg-vzorky.js): stejný obsah v několika formátech
const VZ = require('./dwg-vzorky.js'), bezZ = e => JSON.stringify(e, (k, w) => k === 'z' ? undefined : w), nactiVz = b => { const r = OS.dwgNaDxf(b, { info: true }), v = OS.cti(r.dxf); return { r, v }; };
const bl = (x, y, tol = 1e-6) => a(Math.abs(x - y) < tol, x + ' ≠ ' + y), blB = (p, q) => { a.strictEqual(p.length, q.length); p.forEach((x, i) => { bl(x[0], q[i][0]); bl(x[1], q[i][1]); }); };
for (const verze of Object.keys(VZ)) t('DWG ' + verze.slice(1) + ': odkaz s popisem je čára, šipka a text jako příkaz LE', () => {
  const { r, v } = nactiVz(VZ[verze]), P = v.model.prvky.filter(e => e.hl === 'Texty' && (e.t !== 'text' || e.mtext)); a.strictEqual(r.chyby, 0); a.deepStrictEqual(r.preskoceno, {});
  const cary = P.filter(e => e.t === 'cara'), sip = P.filter(e => e.t === 'srafa'), txt = P.find(e => e.t === 'text' && /Potrubí/.test(e.s)), blok = P.find(e => e.t === 'blok');
  blB(cary[0].b, [[6000, 1000], [7000, 2000], [7400, 2000]]); a.strictEqual(cary[0].hnd, '1E5'); // první část nese původní číslo prvku
  a.strictEqual(txt.s, 'Potrubí DN 100\nspád 2 %'); bl(txt.v, 125); blB([txt.p], [[7445, 2062.5]]);
  a.strictEqual(sip.length, 3); for (const s of sip) { a.strictEqual(s.vzor, 'SOLID'); const h = s.hr[0]; bl(Math.hypot((h[1][0] + h[2][0]) / 2 - h[0][0], (h[1][1] + h[2][1]) / 2 - h[0][1]), 150); } blB([sip[0].hr[0][0]], [[6000, 1000]]);
  // druhý odkaz: dvě čáry do jednoho bloku s atributem
  a.strictEqual(cary.length, 3); blB(cary[1].b, [[6000, 4000], [7000, 5000], [7400, 5000]]); blB(cary[2].b, [[6000, 6000], [6500, 5800], [7000, 5000], [7400, 5000]]);
  a.strictEqual(blok.nazev, 'Dvere'); blB([blok.p], [[7600, 5000]]); bl(blok.sx, 2); a.strictEqual(blok.at.length, 1); a.strictEqual(blok.at[0].tag, 'CISLO'); a.strictEqual(blok.at[0].s, 'D7'); bl(blok.at[0].v, 200); blB([blok.at[0].p], [[7800, 5100]]);
});
t('převedený odkaz s popisem jde uložit, přečíst a přepočítat měřítkem jako LE', () => {
  const { r, v } = nactiVz(VZ.v2018), zpet = OS.cti(OS.zapis(v)); a.deepStrictEqual(zpet.model.prvky.map(bezZ), v.model.prvky.map(bezZ));
  const L = r.dxf.split(/\r?\n/), cisla = new Set(); for (let i = L.indexOf('TABLES') + 1; i < L.length - 1; i += 2) if (L[i].trim() === '5') { a(!cisla.has(L[i + 1]), 'číslo prvku ' + L[i + 1] + ' je v souboru dvakrát'); cisla.add(L[i + 1]); }
  const m = OS.znackyNaMeritko(v.model.prvky.filter(e => e.hl === 'Texty'), 50, 2), sip = m.nove.find(e => e.t === 'srafa'); a.deepStrictEqual(m.nove.map(e => e.t).slice(0, 2), ['srafa', 'cara']); blB([sip.hr[0][0]], [[6000, 1000]]); bl(Math.hypot((sip.hr[0][1][0] + sip.hr[0][2][0]) / 2 - 6000, (sip.hr[0][1][1] + sip.hr[0][2][1]) / 2 - 1000), 300);
});
t('DWG 2007: poškozený nebo useknutý soubor skončí srozumitelnou chybou, nezasekne se', () => {
  const b = VZ.v2007; for (const vel of [0x100, 0x480, 0x1000, b.length >> 1]) hazi(b.slice(0, vel), /poškozený/); hazi(hlava('AC1021', 60000), /poškozený/);
  let s = 7; const nah = () => (s = (s * 1103515245 + 12345) >>> 0) >>> 8, zac = Date.now(); let chyb = 0;
  for (let k = 0; k < 150; k++) { const c = b.slice(); for (let q = 0; q < 6; q++) c[0x80 + nah() % (c.length - 0x80)] = nah() & 255; try { OS.dwgNaDxf(c); } catch (e) { chyb++; a(/poškozený/.test(e.message), e.message); } }
  a(chyb > 0, 'žádné poškození nevadilo'); a(Date.now() - zac < 20000, 'poškozený soubor se čte moc dlouho');
});
t('všechny formáty DWG dají stejný výkres', () => {
  const [prvni, ...dalsi] = Object.values(VZ).map(b => nactiVz(b).v.model.prvky.map(bezZ)); a(prvni.length > 310); for (const d of dalsi) a.deepStrictEqual(d, prvni);
});

const slozka = process.env.DWG_VZORKY, soubory = slozka && fs.existsSync(slozka) ? fs.readdirSync(slozka).filter(f => /\.dwg$/i.test(f)).sort() : [];
if (!soubory.length) { console.log(`\n${n} testů v pořádku. Porovnání se vzorky přeskočeno: proměnná DWG_VZORKY neukazuje na složku s výkresy.`); process.exit(0); }

const TYPY = ['cara', 'krivka', 'kruh', 'oblouk', 'text', 'blok', 'kota', 'srafa', 'bod', 'sit', 'vyrez'];
const pocty = p => { const c = {}; for (const e of p) c[e.t] = (c[e.t] || 0) + 1; return c; };
const sedi = (x, y, tol = .02) => Math.abs(x - y) <= Math.max(x, y) * tol + 1e-9; // počty na 2 %
const blizko = (x, y) => Math.abs(x - y) <= 1e-6 + Math.abs(y) * 1e-9;
const body = e => e.t === 'cara' ? e.b.flatMap(q => [q[0], q[1]]) : e.t === 'kruh' ? [e.s[0], e.s[1], e.r] : e.t === 'text' ? [e.p[0], e.p[1], e.v] : e.t === 'blok' ? [e.p[0], e.p[1], e.sx, e.sy, e.uhel] : null;
let zle = 0; const chyba = s => { zle++; console.log('  CHYBA ' + s); };

for (const f of soubory) {
  const cesta = path.join(slozka, f), ref = cesta.replace(/\.dwg$/i, '.ref.dxf'), buf = new Uint8Array(fs.readFileSync(cesta));
  if (!fs.existsSync(ref)) { // bez reference: buď stará verze (chyba česky), nebo aspoň musí jít načíst
    let r; try { r = OS.dwgNaDxf(buf, { info: true }); } catch (e) { console.log(`\n${f}: ${e.message}`); a(/Tohle DWG je ve formátu|poškozený/.test(e.message)); n++; continue; }
    const v = OS.cti(r.dxf); console.log(`\n${f}: ${r.verze}, bez reference, v modelu ${v.model.prvky.length} prvků`); n++; continue;
  }
  const t0 = process.hrtime.bigint(), r = OS.dwgNaDxf(buf, { info: true }), ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const v = OS.cti(r.dxf), w = OS.cti(fs.readFileSync(ref, 'utf8')); n++;
  console.log(`\n${f}: ${r.verze}, ${(buf.length / 1e6).toFixed(2)} MB, převod ${ms.toFixed(0)} ms, DXF ${(r.dxf.length / 1e6).toFixed(1)} MB, chyb při čtení ${r.chyby}`);
  if (Object.keys(r.preskoceno).length) console.log('  přeskočené entity: ' + Object.entries(r.preskoceno).map(q => q.join(' ')).join(', '));
  if (/^kk01/.test(f) && ms > 3000) chyba(`převod trval ${ms.toFixed(0)} ms, limit je 3000 ms`);
  if (r.chyby) chyba(`${r.chyby} objektů se nepodařilo přečíst`);
  // hladiny
  if (v.hladiny.size !== w.hladiny.size) chyba(`hladin ${v.hladiny.size}, v referenci ${w.hladiny.size}`);
  let hlZle = 0; for (const [jm, h] of w.hladiny) { const m = v.hladiny.get(jm); if (!m) { hlZle++; if (hlZle < 4) chyba(`chybí hladina „${jm}“`); } else if (String(m.barva) !== String(h.barva) || m.typ.toLowerCase() !== h.typ.toLowerCase()) { hlZle++; if (hlZle < 4) chyba(`hladina „${jm}“: barva ${m.barva} / ${h.barva}, typ ${m.typ} / ${h.typ}`); } }
  console.log(`  hladiny: ${v.hladiny.size} / ${w.hladiny.size}, rozdílných ${hlZle}; typy čar ${v.typy.size} / ${w.typy.size}; kótovací styly ${v.kotStyly.size} / ${w.kotStyly.size}`);
  // prvky v modelu podle typu
  const pm = pocty(v.model.prvky), pr = pocty(w.model.prvky), radky = [];
  for (const typ of new Set([...TYPY, ...Object.keys(pm), ...Object.keys(pr)])) { const x = pm[typ] || 0, y = pr[typ] || 0; if (!x && !y) continue; radky.push(`${typ} ${y} / ${x}`); if (!sedi(x, y)) chyba(`model, typ ${typ}: v referenci ${y}, tady ${x}`); }
  console.log('  model (reference / tady): ' + radky.join(', '));
  // souřadnice u 200 náhodných čar, kružnic, textů a vložení bloků; párují se podle handle
  const podle = new Map(); for (const e of v.model.prvky) if (e.hnd) podle.set(e.hnd, e);
  const kandidati = w.model.prvky.filter(e => e.hnd && body(e)); let s = 20261218, vzorek = 0, nesedi = 0, chybi = 0;
  for (let k = 0; k < 200 && kandidati.length; k++) { s = (s * 1103515245 + 12345) >>> 0; const e = kandidati[s % kandidati.length], m = podle.get(e.hnd); vzorek++;
    if (!m || m.t !== e.t) { chybi++; if (chybi < 4) chyba(`prvek ${e.hnd} (${e.t}) tady ${m ? 'je typu ' + m.t : 'chybí'}`); continue; }
    const p = body(e), q = body(m); if (p.length !== q.length || p.some((x, i) => !blizko(q[i], x))) { nesedi++; if (nesedi < 4) chyba(`prvek ${e.hnd} (${e.t}): ${JSON.stringify(q).slice(0, 120)} ≠ ${JSON.stringify(p).slice(0, 120)}`); } }
  console.log(`  souřadnice: vzorek ${vzorek}, nesedí ${nesedi}, chybí ${chybi}`);
  // bloky
  let prvkuM = 0, prvkuR = 0, blZle = 0; for (const [jm, bl] of w.bloky) { const m = v.bloky.get(jm); prvkuR += bl.prvky.length; if (!m) { blZle++; continue; } if (!sedi(m.prvky.length, bl.prvky.length)) blZle++; } for (const bl of v.bloky.values()) prvkuM += bl.prvky.length;
  console.log(`  bloky: ${w.bloky.size} / ${v.bloky.size}, prvků v nich ${prvkuR} / ${prvkuM}, bloků s jiným počtem prvků ${blZle}, připojených výkresů ${[...w.bloky.values()].filter(q => q.xref).length} / ${[...v.bloky.values()].filter(q => q.xref).length}`);
  if (!sedi(v.bloky.size, w.bloky.size)) chyba(`bloků ${v.bloky.size}, v referenci ${w.bloky.size}`); if (!sedi(prvkuM, prvkuR)) chyba(`prvků v blocích ${prvkuM}, v referenci ${prvkuR}`); if (!sedi(w.bloky.size - blZle, w.bloky.size)) chyba(`${blZle} bloků má jiný počet prvků než reference`);
  // listy
  const li = x => x.listy.map(l => `${l.nazev} (${l.prvky.filter(e => e.t === 'vyrez').length})`).join(', ');
  console.log(`  listy (výřezy): ${li(v) || 'žádné'}`); if (li(v) !== li(w)) chyba(`listy v referenci: ${li(w)}`);
  if (v.jednotka !== w.jednotka) chyba(`jednotka ${v.jednotka}, v referenci ${w.jednotka}`);
  // převedený výkres musí jít uložit a znovu načíst
  const zpet = OS.cti(OS.zapis(v)); if (zpet.model.prvky.length !== v.model.prvky.length || zpet.listy.length !== v.listy.length) chyba(`po uložení a načtení je v modelu ${zpet.model.prvky.length} prvků místo ${v.model.prvky.length}`);
}
console.log(zle ? `\n${zle} rozdílů proti referenci` : `\n${n} testů v pořádku`); process.exit(zle ? 1 : 0);
