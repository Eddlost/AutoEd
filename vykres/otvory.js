// Dveře a okna: blok, který se vygeneruje z rozměrů. Rozměry nese název bloku, takže přežijí uložení do DXF.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS, { abs, max, min, hypot, atan2, cos, sin, PI } = Math;
const TYPY = { DVERE: { J: 'jednokřídlé', D: 'dvoukřídlé', A: 'dvoukřídlé asymetrické', P: 'posuvné', O: 'jen otvor' }, OKNO: { 1: 'jedno křídlo', 2: 'dvě křídla', 3: 'tři křídla', 4: 'čtyři křídla' } };
const VYCHOZI = { DVERE: { druh: 'DVERE', typ: 'J', s: 800, v: 1970, t: 115, zaves: 'L', smer: 'V' }, OKNO: { druh: 'OKNO', typ: '1', s: 1500, v: 1500, t: 300, zaves: 'L', smer: 'S', par: 900, pi: 40, pn: 50 } };
// smer: V/N = na jednu a druhou stranu, S = střed stěny, P/Q = okno předsazené před líc na straně +y / −y (na kotvách, v zateplení); zub = ostění dveří se zubem, šířka zubu v mm; par = parapet; značka: m = měřítko výkresu, d = poloha bubliny od osy stěny, ot = natočení dělicí čáry ve stupních
// pi/pn = o kolik mm zateplení přesahuje přes rám do otvoru: pi po stranách a u parapetu, pn v nadpraží. Platí jen v zateplené stěně, v půdorysu je vidět pi.
// Členění dveří: hk = šířka hlavního křídla (typ A), bl/bp = pevný díl vlevo/vpravo i se sloupkem, nv = výška nadsvětlíku. s je vždy celá šířka mezi ostěními (zárubněmi), průchod = s − pevné díly; v je výška průchodu.
const nazev = o => `OS-${o.druh}-${o.typ}-${o.s}x${o.v}${o.par ? 'p' + o.par : ''}-${o.t}-${o.zaves}${o.smer}${o.m ? `-M${o.m}D${o.d}U${o.ot || 0}` : ''}${o.iz ? `-I${o.iz}${o.izs === 'B' ? 'B' : 'A'}` : ''}${+o.zub > 0 && o.druh === 'DVERE' ? `-Z${Math.round(+o.zub)}` : ''}${o.hk ? `-K${o.hk}` : ''}${boky(o) ? `-F${o.bl || 0}x${o.bp || 0}` : ''}${o.nv ? `-N${o.nv}` : ''}${o.iz && (o.pi || o.pn) ? `-P${o.pi || 0}x${o.pn || 0}` : ''}`; // I = zateplení v mm, A = na straně +y bloku, B = na straně −y
const otvor = e => { const m = e && e.t === 'blok' && /^OS-(DVERE|OKNO)-(\w)-(\d+)x(\d+)(?:p(\d+))?-(\d+)-([LP])([VNSPQ])(?:-M([\d.]+)D(-?\d+)U(\d+))?(?:-I(\d+)([AB]))?(?:-Z(\d+))?(?:-K(\d+))?(?:-F(\d+)x(\d+))?(?:-N(\d+))?(?:-P(\d+)x(\d+))?$/.exec(e.nazev); return m ? { druh: m[1], typ: m[2], s: +m[3], v: +m[4], ...(m[5] ? { par: +m[5] } : {}), t: +m[6], zaves: m[7], smer: m[8], ...(m[9] ? { m: +m[9], d: +m[10], ot: +m[11] } : {}), ...(m[12] ? { iz: +m[12], izs: m[13] } : {}), ...(m[14] ? { zub: +m[14] } : {}), ...(m[15] ? { hk: +m[15] } : {}), ...(m[16] ? { bl: +m[16], bp: +m[17] } : {}), ...(m[18] ? { nv: +m[18] } : {}), ...(m[19] ? { pi: +m[19], pn: +m[20] } : {}) } : null; };
const PEVNY = 150, KRIDLO = 100, boky = o => (o.bl || 0) + (o.bp || 0), pruchod = o => o.s - boky(o), minPruchod = o => o.typ === 'A' ? 2 * KRIDLO : KRIDLO, stredPruchodu = o => ((o.bl || 0) - (o.bp || 0)) / 2; // nejmenší pevný díl a křídlo v mm
// Opraví nesmyslné členění a zahodí, co k typu nepatří. Dveře bez členění a okna vrátí beze změny.
const cleneni = o => {
  if (o.druh !== 'DVERE' || o.typ !== 'A' && !o.hk && !o.bl && !o.bp && !o.nv) return o;
  const n = { ...o }, cele = (h, od) => h > 0 ? max(od, Math.round(h)) : 0; for (const k of ['bl', 'bp']) n[k] = /[JDA]/.test(o.typ) ? cele(o[k], PEVNY) : 0; n.nv = o.typ === 'O' ? 0 : cele(o.nv, 100);
  n.s = max(Math.round(o.s), boky(n) + minPruchod(n)); const c = pruchod(n); n.hk = o.typ === 'A' ? min(c - KRIDLO, max(Math.ceil(c / 2), Math.round(o.hk || Math.round(c / 75) * 50))) : 0; return n; // hlavní křídlo bez zadání = 2/3 průchodu
};
// Stejný klíč = stejný výrobek. Strana závěsu ho nemění, proto se pevné díly berou od závěsu.
const vyrobek = o => { o = cleneni(o); const b = [o.bl || 0, o.bp || 0]; if (o.typ === 'D') b.sort((x, y) => x - y); else if (o.zaves === 'P') b.reverse(); return [o.druh, o.typ, o.s, o.v, o.par || 0, o.hk || 0, ...b, o.nv || 0].join(); };

// Kresba: osa x podél stěny, y napříč, počátek uprostřed otvoru
const ZARUBEN = 50; // šířka i hloubka zárubně v ostění se zubem (mm)
const kresba = (v, o) => {
  const U = 1 / v.naMm(), w = o.s / 2, t = o.t / 2, p = [], z = { hl: '0', barva: 0 }, b = q => q.map(([x, y]) => [x * U, y * U]), cara = (q, tl, uz) => p.push({ t: 'cara', b: b(q), uz: !!uz, ...z, tl }), obd = (x0, y0, x1, y1, tl) => cara([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], tl, true);
  const L = o.zaves === 'L' ? -1 : 1, S = o.smer === 'N' ? -1 : 1, y0 = S * t, ram = min(80, o.t), pred = o.druh === 'OKNO' ? (o.smer === 'P' ? 1 : o.smer === 'Q' ? -1 : 0) : 0, zub = o.druh === 'DVERE' && o.typ !== 'O' && +o.zub > 0 ? +o.zub : 0, hz = min(t, 100), yz = S * (t - hz), zar = zub ? ZARUBEN : 0, wn = w + zar, ww = wn + zub, yk = zub ? S * (t - hz / 2 + zar / 2) : y0;
  // Ostění se zubem (podle Edova vzoru 19. 12. 2026): na straně křídla je otvor do hloubky hz užší o zub na každé straně. V užší části sedí zárubeň ZARUBEN × ZARUBEN, světlost mezi zárubněmi je šířka dveří. Křídlo visí na líci zárubně (yk).
  const ki = o.iz ? o.izs === 'B' ? -1 : 1 : 0, yi = t + (pred && pred === ki ? ram : 0), pi = o.iz && t + o.iz > yi ? max(0, min(+o.pi || 0, w - 50)) : 0, wi = w - pi; // přesah začíná před rámem: u předsazeného okna až před jeho lícem
  const pres = k => pi && k === ki ? yi - t : 20 + (o.iz && (o.izs === 'B' ? -1 : 1) === k ? o.iz : 0) + (pred === k ? ram + 10 : 0); // o kolik maska přesáhne líc na straně k
  p.push({ t: 'srafa', maska: true, vzor: 'MASKA', rady: [], hr: [b(zub ? [[-ww, -S * (t + pres(-S))], [ww, -S * (t + pres(-S))], [ww, yz], [wn, yz], [wn, S * (t + pres(S))], [-wn, S * (t + pres(S))], [-wn, yz], [-ww, yz]] : [[-w, -t - pres(-1)], [w, -t - pres(-1)], [w, t + pres(1)], [-w, t + pres(1)]])], ...z }); // zakryje stěnu, zateplení i šrafu, čáry pod tím zůstanou celé
  if (pi) p.push({ t: 'srafa', maska: true, vzor: 'MASKA', rady: [], hr: [b([[-wi, ki * (yi - 20)], [wi, ki * (yi - 20)], [wi, ki * (t + o.iz + 20)], [-wi, ki * (t + o.iz + 20)]])], ...z }); // zateplení přesahuje do otvoru, zakryje se jen průhled mezi přesahy
  if (o.iz) { const y1 = ki * (pi ? yi : t), y2 = ki * (t + o.iz); for (const k of [-1, 1]) cara(pi ? [[k * w, y1], [k * wi, y1], [k * wi, y2]] : [[k * w, y1], [k * w, y2]], .6); if (o.druh === 'OKNO') cara([[-wi, y2], [wi, y2]], .15); } // ostění v zateplení je předěl hmoty a vzduchu, stejně silné jako ve zdivu; u okna hrana parapetu
  if (zub) { const ya = S * (t - hz / 2 - zar / 2); for (const k of [-1, 1]) { cara([[k * ww, -S * t], [k * ww, yz], [k * wn, yz], [k * wn, S * t]], .6); obd(k * w, ya, k * wn, yk, .3); } cara([[-w, ya], [w, ya]], .15); cara([[-w, yk], [w, yk]], .15); } // zub v ostění, v něm zárubeň a mezi zárubněmi hrany prahu
  else { cara([[-w, -t], [-w, t]], .6); cara([[w, -t], [w, t]], .6); }
  if (o.druh === 'DVERE') {
    cara([[-(zub ? ww : w), -S * t], [zub ? ww : w, -S * t]], .15); cara([[-wn, S * t], [wn, S * t]], .15);
    const kridlo = (x, k, d) => { // závěs v x, k = směr do otvoru, d = šířka křídla
      obd(x, yk, x + k * 40, yk + S * d, .3); const a = k * S > 0 ? [0, PI / 2] : [PI / 2, PI], q = S > 0 ? a : k > 0 ? [-PI / 2, 0] : [PI, PI * 1.5]; p.push({ t: 'oblouk', s: [x * U, yk * U], r: d * U, a0: S > 0 ? (k > 0 ? 0 : PI / 2) : q[0], a1: S > 0 ? (k > 0 ? PI / 2 : PI) : q[1], ...z, tl: .15 });
    };
    const pl = -w + (o.bl || 0), pp = w - (o.bp || 0), c = pp - pl, zavesX = L < 0 ? pl : pp; // průchod od pl do pp
    const hr = min(50, o.t); for (const [x, k, d] of [[-w, 1, o.bl], [w, -1, o.bp]]) if (d) { const x1 = x + k * d, x0 = zub ? x : x + k * 50, ys = yk - S * hr / 2; if (!zub) obd(x, yk - S * hr, x0, yk, .3); obd(x1 - k * 50, yk - S * hr, x1, yk, .3); for (const q of [-10, 10]) cara([[x0, ys + q], [x1 - k * 50, ys + q]], .15); } // pevný díl: sloupek u průchodu, rám u rovného ostění a mezi nimi dvě čáry výplně, bez oblouku
    if (o.typ === 'J') kridlo(zavesX, -L, c); else if (o.typ === 'D') { kridlo(pl, 1, c / 2); kridlo(pp, -1, c / 2); } else if (o.typ === 'A') { kridlo(zavesX, -L, o.hk); kridlo(L < 0 ? pp : pl, L, c - o.hk); }
    else if (o.typ === 'P') { const x = L * o.s * .9; obd(-w + x, y0 + S * 25, w + x, y0 + S * 65, .3); const y = y0 + S * 130, a = -L * 70; cara([[w * .5 * L, y], [-w * .5 * L, y]], .15); cara([[-w * .5 * L - a, y - 35], [-w * .5 * L, y], [-w * .5 * L - a, y + 35]], .15); }
  } else {
    cara([[-w, -t], [w, -t]], .3); cara([[-w, t], [w, t]], .3); const r = ram, y = pred ? pred * (t + r / 2) : o.smer === 'S' ? 0 : S * (t - r / 2), n = +o.typ, d = o.s / n;
    if (pred) for (const k of [-1, 1]) { cara([[k * w, pred * t], [k * w, pred * (t + r)]], .3); cara([[k * (w - 120), pred * (t - 60)], [k * (w - 120), pred * t], [k * (w - 60), pred * t]], .3); } // předsazené okno: boky rámu před lícem a kotvy do stěny
    for (let i = 0; i <= n; i++) { const x = -w + i * d, a = i === 0 ? 0 : i === n ? -60 : -40, c = i === 0 ? 60 : i === n ? 0 : 40; obd(x + a, y - r / 2, x + c, y + r / 2, .3); }
    for (const q of [-10, 10]) cara([[-w + 60, y + q], [w - 60, y + q]], .15);
  }
  if (o.m) { // osa otvoru s bublinou: poloměr 4 mm na papíře, u dveří dělená na druh a číslo
    const k = o.m, z1 = o.d < 0 ? -1 : 1, r = 4 * k; cara([[0, -z1 * (t + k)], [0, o.d - z1 * r]], .15); p.push({ t: 'kruh', s: [0, o.d * U], r: r * U, ...z, tl: .15 });
    if (o.druh === 'DVERE') { const a = (o.ot || 0) * PI / 180; cara([[-r * cos(a), o.d - r * sin(a)], [r * cos(a), o.d + r * sin(a)]], .15); }
    for (const a of znacka(v, o, [0, 0], 0, {}, 'Standard')) p.push({ ...a, s: '', sablona: true, vyzva: VYZVY[a.tag] });
  }
  return p;
};
// Výkresy do prosince 2026 mají ostění v zateplení jen 0,3 mm. Blok se stejným jménem se srovná, jakmile se na otvor sáhne, jiné úpravy bloku zůstanou.
const srovnejOsteni = (v, o, b) => {
  if (!o.iz) return; const tol = 1e-3 / v.naMm(), nove = kresba(v, o).filter(q => q.t === 'cara' && q.tl === .6), stare = new Set(b.prvky.filter(e => e.t === 'cara' && !e.uz && e.tl === .3 && nove.some(q => q.b.length === e.b.length && q.b.every((p, i) => abs(p[0] - e.b[i][0]) < tol && abs(p[1] - e.b[i][1]) < tol)))); if (!stare.size) return;
  v.bloky.set(b.nazev, { ...b, prvky: b.prvky.map(e => stare.has(e) ? { ...e, tl: .6, z: undefined } : e), zm: true, puv: b.puv || b.prvky.map(e => e.z).filter(Boolean) }); v.zahod();
};
const zaloz = (v, o) => { const n = nazev(o), b = v.bloky.get(n); if (b) srovnejOsteni(v, o, b); else v.bloky.set(n, { nazev: n, baze: [0, 0], prvky: kresba(v, o) }); return n; };
const uhelCteni = u => { while (u > PI / 2 + 1e-6) u -= PI; while (u <= -PI / 2 + 1e-6) u += PI; return u; };
const VYZVY = { TYP: 'Druh', CISLO: 'Číslo', OZN: 'Označení', SIRKA: 'Šířka', VYSKA: 'Výška' };
// Texty značky. Bublina se čte vždy vodorovně. Dveře mají podél osy i rozměry: šířka nad čarou, výška pod ní.
const znacka = (v, o, p, u, h, styl) => {
  const U = 1 / v.naMm(), k = o.m, n = [-sin(u), cos(u)], B = [p[0] + n[0] * o.d * U, p[1] + n[1] * o.d * U], z1 = o.d < 0 ? -1 : 1, st = z1 * (o.t / 2 + (Math.abs(o.d) - 4 * k - o.t / 2) / 2) * U, S = [p[0] + n[0] * st, p[1] + n[1] * st], a = uhelCteni(u + PI / 2), q = [-sin(a) * 2.2 * k * U, cos(a) * 2.2 * k * U];
  const t = (tag, x, vyska, s, uhel) => ({ t: 'text', tag, s: String(s), p: x, v: vyska * k * U, uhel, zar: 1, svis: 2, styl, hl: '0', barva: 0, tl: -2 });
  return [...(o.druh === 'DVERE' ? [t('TYP', [B[0], B[1] + 1.9 * k * U], 1.9, h.TYP ?? 'D', 0), t('CISLO', [B[0], B[1] - 1.9 * k * U], 1.9, h.CISLO ?? '01', 0)] : [t('OZN', B, 1.9, h.OZN ?? 'O01', 0)]), ...(o.druh === 'DVERE' ? [t('SIRKA', [S[0] + q[0], S[1] + q[1]], 2, h.SIRKA ?? sirkaText(o), a), t('VYSKA', [S[0] - q[0], S[1] - q[1]], 2, h.VYSKA ?? vyskaText(o), a)] : [])]; // okno nese jen bublinu, rozměry jsou ve Vlastnostech
};
const vyskaText = o => o.par ? `${o.v}(${o.par})` : o.nv ? `${o.v}+${o.nv}` : String(o.v), sirkaText = o => boky(o) ? `${pruchod(o)}+${boky(o)}` : String(o.s); // první číslo je průchod, za + nadsvětlík nebo pevné díly
const presZ = (o, z) => o.iz && (o.izs !== 'B') === (z > 0) ? o.iz : 0, minD = o => o.t / 2 + presZ(o, o.d) + (o.par ? 19 : 13) * o.m, vychoziD = (o, z) => z * Math.round((o.t / 2 + presZ(o, z) + (o.par ? 21 : 16) * o.m) / 10) * 10; // značka až za zateplením
// Nový prvek z rozměrů. zn = {hodnoty: {CISLO…}, styl} nebo nic; natočení dělicí čáry se dopočítá, aby byla vodorovná
const vytvor = (v, o, p, u, hl, zn) => { o = cleneni(o); if (o.m) o = { ...o, ot: (Math.round(-u * 180 / PI) % 180 + 180) % 180 }; return { t: 'blok', nazev: zaloz(v, o), hl, p, sx: 1, sy: 1, uhel: u, at: o.m ? znacka(v, o, p, u, (zn || {}).hodnoty || {}, (zn || {}).styl) : [] }; };
const uprav = (v, e, zm) => {
  const puv = otvor(e), o = cleneni({ ...puv, ...zm }), zn = { hodnoty: {}, styl: undefined }; delete o.p; delete o.hodnoty; for (const a of e.at || []) { zn.hodnoty[a.tag] = a.s; zn.styl = a.styl; } if (zn.hodnoty.SIRKA === sirkaText(puv)) delete zn.hodnoty.SIRKA; if (zn.hodnoty.VYSKA === vyskaText(puv)) delete zn.hodnoty.VYSKA; Object.assign(zn.hodnoty, zm.hodnoty);
  if (o.m && zm.smer && zm.smer !== puv.smer && o.druh === 'DVERE' && zm.d === undefined) o.d = -o.d; if (o.m && Math.abs(o.d) < minD(o)) o.d = vychoziD(o, o.d < 0 ? -1 : 1); // bublina zůstává na druhé straně než křídlo
  const px = (stredPruchodu(puv) - stredPruchodu(o)) / v.naMm(), p = zm.p || (px ? [e.p[0] + cos(e.uhel) * px, e.p[1] + sin(e.uhel) * px] : e.p); // přidaný pevný díl nesmí posunout průchod
  const n = vytvor(v, o, p, e.uhel, e.hl, zn); for (const k of ['barva', 'tl', 'typ', 'mt']) if (e[k] !== undefined) n[k] = e[k]; return n;
};
// Po otočení nebo zrcadlení: popis zase vodorovně, zrcadlený blok jako obyčejný s přehozenou stranou
const srovnej = (v, e) => { const o = otvor(e); if (!o || abs(abs(e.sx) - 1) > 1e-9) return e; if (e.sy < 0) { const z = { smer: { V: 'N', N: 'V', S: 'S', P: 'Q', Q: 'P' }[o.smer], ...(o.m ? { d: -o.d } : {}), ...(o.iz ? { izs: o.izs === 'B' ? 'A' : 'B' } : {}) }; return uprav(v, { ...e, sy: 1 }, z); } return o.m ? uprav(v, e, {}) : e; };
const uchopy = (v, e) => { // ostění mění šířku a protější strana stojí; bublina jede po ose
  const o = otvor(e), U = 1 / v.naMm(), c = [cos(e.uhel), sin(e.uhel)], bub = o.m ? [[[e.p[0] - c[1] * o.d * U, e.p[1] + c[0] * o.d * U], q => { let d = (-(q[0] - e.p[0]) * c[1] + (q[1] - e.p[1]) * c[0]) / U; d = (d < 0 ? -1 : 1) * max(minD(o), Math.round(abs(d) / 10) * 10); return uprav(v, e, { d: Math.round(d) }); }, 'značka']] : []; return [...bub, ...[-1, 1].map(k => [[e.p[0] + c[0] * k * o.s / 2 * U, e.p[1] + c[1] * k * o.s / 2 * U], q => { const pev = [e.p[0] - c[0] * k * o.s / 2 * U, e.p[1] - c[1] * k * o.s / 2 * U], s = max(boky(o) + minPruchod(o), Math.round(((q[0] - pev[0]) * c[0] + (q[1] - pev[1]) * c[1]) * k / U / 10) * 10); return uprav(v, e, { s, p: [pev[0] + c[0] * k * s / 2 * U, pev[1] + c[1] * k * s / 2 * U] }); }, 'ostění'])];
};
// Najde stěnu pod bodem: dvě rovnoběžné hrany. Vrací osu, tloušťku v mm a rozsah úseku.
const NENI = /^(osy?|axis|guidelines?|kóty|koty|texty?|výřezy|defpoints|rozpiska)$/i, CARA_NENI = /cerch|čerch|dash|center|izol|batt/i;
const stena = (v, seznam, p, dosah) => {
  const U = 1 / v.naMm(), R = 900 * U, us = v.rovne({ prvky: seznam }, [p[0] - R, p[1] - R, p[0] + R, p[1] + R]).filter(([a, b, e]) => e.t === 'cara' && !NENI.test(e.hl) && !CARA_NENI.test((e.typ || '') + ' ' + v.hladina(e.hl).typ) && OS.vzd(a, b) > 50 * U); let nej = max(dosah, 60 * U), A = null;
  for (const q of us) { const d = OS.doUsecky(p, q[0], q[1]); if (d < nej) { nej = d; A = q; } }
  if (!A) { nej = 450 * U; for (const q of us) { const d = OS.doUsecky(p, q[0], q[1]); if (d < nej) { nej = d; A = q; } } } if (!A) return null;
  const l = OS.vzd(A[0], A[1]); let u = uhelCteni(atan2(A[1][1] - A[0][1], A[1][0] - A[0][0])); if (abs(sin(u)) < 1e-9) u = 0; if (abs(cos(u)) < 1e-9) u = PI / 2; const d = [abs(cos(u)) < 1e-12 ? 0 : cos(u), abs(sin(u)) < 1e-12 ? 0 : sin(u)], n = [-d[1], d[0]], N = [];
  for (const [a, b] of us) { const L = OS.vzd(a, b); if (abs((b[0] - a[0]) * d[1] - (b[1] - a[1]) * d[0]) / L > 2e-3) continue; const t = [a, b].map(q => (q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1]).sort((x, y) => x - y); if (t[0] > 0 || t[1] < 0) continue; N.push({ s: (a[0] - p[0]) * n[0] + (a[1] - p[1]) * n[1], t }); }
  N.sort((a, b) => a.s - b.s); const ja = (A[0][0] - p[0]) * n[0] + (A[0][1] - p[1]) * n[1], pod = N.filter(q => q.s <= 1e-6 * U).pop(), nad = N.find(q => q.s > 1e-6 * U), sir = (a, b) => a && b && abs(a.s - b.s) >= 40 * U && abs(a.s - b.s) <= 800 * U; let X = null;
  if (sir(pod, nad)) X = [pod, nad]; else { const i = N.findIndex(q => abs(q.s - ja) < 1e-6 * U), m = N[i]; for (const q of [N[i + 1], N[i - 1], N[i + 2], N[i - 2]].filter(Boolean).sort((a, b) => abs(a.s - ja) - abs(b.s - ja))) if (sir(m, q)) { X = [m, q].sort((a, b) => a.s - b.s); break; } }
  if (!X) return null; let iz = 0, izs; // zateplení: další rovnoběžná čára 30 až 400 mm za lícem nosné stěny, jen z jedné strany
  if (abs(X[0].s - X[1].s) >= 150 * U) { const i0 = N.indexOf(X[0]), i1 = N.indexOf(X[1]), pod2 = N[i0 - 1], nad2 = N[i1 + 1], je = (q, m) => q && abs(q.s - m.s) >= 30 * U && abs(q.s - m.s) <= 400 * U, B = je(pod2, X[0]), A = je(nad2, X[1]); if (A !== B) { iz = Math.round(abs(A ? nad2.s - X[1].s : X[0].s - pod2.s) / U); izs = A ? 'A' : 'B'; } }
  const c = (X[0].s + X[1].s) / 2, od = max(X[0].t[0], X[1].t[0]), doo = min(X[0].t[1], X[1].t[1]); return { o: [p[0] + n[0] * c, p[1] + n[1] * c], d, n, u, t: Math.round(abs(X[0].s - X[1].s) / U), od, do: doo, strana: c <= 0 ? 1 : -1, iz, izs };
};
// Osa se značkou: čára od a do b s přesahem 8 mm papíru a kroužek s označením před bodem a. k = jednotek výkresu na 1 mm papíru
const osa = (v, a, b, ozn, k, hl, styl) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], p = 8 * k, r = 4 * k, A = [a[0] - d[0] * p, a[1] - d[1] * p], B = [b[0] + d[0] * p, b[1] + d[1] * p], S = [A[0] - d[0] * r, A[1] - d[1] * r]; return [{ t: 'cara', hl, b: [A, B], uz: false }, { t: 'kruh', hl, s: S, r, typ: 'Continuous' }, { t: 'text', hl, s: String(ozn), p: S, v: 3.5 * k, uhel: 0, zar: 1, svis: 2, styl }]; };
const dalsiOsa = (znacky, svisla) => { if (svisla) return String(znacky.reduce((m, s) => /^\d+$/.test(s) ? max(m, +s) : m, 0) + 1); const m = znacky.reduce((m, s) => /^[A-Z]$/.test(s) ? max(m, s.charCodeAt(0)) : m, 64); return String.fromCharCode(min(90, m + 1)); }; // svislé osy číslem, vodorovné písmenem
Object.assign(OS, { osa, dalsiOsa, TYPY_OTVORU: TYPY, VYCHOZI_OTVOR: VYCHOZI, otvor, vytvorOtvor: vytvor, upravOtvor: uprav, srovnejOtvor: srovnej, vychoziZnacka: vychoziD, nejmensiZnacka: minD, uchopyOtvoru: uchopy, stena, cleneniOtvoru: cleneni, pruchodOtvoru: pruchod, stredPruchodu, vyrobekOtvoru: vyrobek, vyskaOtvoru: vyskaText, MIN_PEVNY: PEVNY, MIN_KRIDLO: KRIDLO });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
