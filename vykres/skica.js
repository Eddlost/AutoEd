// Skica místností, schody, stěny z místností, tabulka a legenda. Místnost je blok, rozměry nese jeho název.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS, { abs, max, min, round, hypot, cos, sin, PI } = Math, Z0 = { hl: '0', barva: 0 };
const text = (tag, p, v, s, styl, o) => ({ t: 'text', tag, s: String(s), p, v, uhel: 0, zar: 1, svis: 2, styl, ...Z0, tl: -2, ...o });
// ── místnost: počátek vlevo dole ──
const MIST = /^OS-MISTNOST-(\d+)x(\d+)-M([\d.]+)$/, mistnost = e => { const m = e && e.t === 'blok' && MIST.exec(e.nazev); return m ? { w: +m[1], h: +m[2], m: +m[3] } : null; };
const plocha = o => OS.cislo(o.w * o.h / 1e6, 2) + ' m²', POPIS = { CISLO: 'Číslo', NAZEV: 'Název', PLOCHA: 'Plocha' };
const radky = (v, o, h, styl) => { const U = 1 / v.naMm(), k = o.m * U, x = o.w / 2 * U, y = o.h / 2 * U; return [text('CISLO', [x, y + 3.8 * k], 2.5 * k, h.CISLO ?? '', styl), text('NAZEV', [x, y], 2.2 * k, h.NAZEV ?? '', styl), text('PLOCHA', [x, y - 3.6 * k], 2 * k, plocha(o), styl)]; };
const vytvorMistnost = (v, o, p, u, hl, h = {}, styl = 'Standard') => {
  o = { w: max(100, round(o.w)), h: max(100, round(o.h)), m: o.m }; const U = 1 / v.naMm(), n = `OS-MISTNOST-${o.w}x${o.h}-M${o.m}`, c = cos(u), s = sin(u), na = q => [p[0] + c * q[0] - s * q[1], p[1] + s * q[0] + c * q[1]];
  if (!v.bloky.has(n)) v.bloky.set(n, { nazev: n, baze: [0, 0], prvky: [{ t: 'cara', b: [[0, 0], [o.w * U, 0], [o.w * U, o.h * U], [0, o.h * U]], uz: true, ...Z0, tl: .3 }, ...radky(v, o, {}, 'Standard').map(a => ({ ...a, s: '', sablona: true, vyzva: POPIS[a.tag] }))] });
  return { t: 'blok', nazev: n, hl, p, sx: 1, sy: 1, uhel: u, at: radky(v, o, h, styl).map(a => ({ ...a, p: na(a.p) })) };
};
const hodnoty = e => Object.fromEntries((e.at || []).map(a => [a.tag, a.s]));
// Popisek (číslo, název, plocha) jde posunout zvlášť; posun od středu místnosti zůstane i po změně rozměrů
const posunPopis = (e, d) => ({ ...e, at: (e.at || []).map(a => ({ ...a, p: [a.p[0] + d[0], a.p[1] + d[1]] })) });
const odsazeniPopisu = (v, e) => { const o = mistnost(e), N = (e.at || []).find(a => a.tag === 'NAZEV'); if (!o || !N) return [0, 0]; const U = 1 / v.naMm(), x = o.w / 2 * U, y = o.h / 2 * e.sy * U, c = cos(e.uhel), s = sin(e.uhel); return [N.p[0] - (e.p[0] + c * x - s * y), N.p[1] - (e.p[1] + s * x + c * y)]; };
const upravMistnost = (v, e, zm) => { const o = { ...mistnost(e), ...zm }, d = odsazeniPopisu(v, e); let n = vytvorMistnost(v, o, zm.p || e.p, e.uhel, e.hl, { ...hodnoty(e), ...zm.hodnoty }, ((e.at || [])[0] || {}).styl); if (abs(d[0]) + abs(d[1]) > 1e-9) n = posunPopis(n, d); for (const k of ['barva', 'tl', 'typ']) if (e[k] !== undefined) n[k] = e[k]; return n; };
const ramMistnosti = (v, e) => { const o = mistnost(e), U = 1 / v.naMm(); return OS.ram([[0, 0], [o.w, 0], [o.w, o.h], [0, o.h]].map(([x, y]) => [e.p[0] + (cos(e.uhel) * x - sin(e.uhel) * y) * U, e.p[1] + (sin(e.uhel) * x + cos(e.uhel) * y) * U])); };
// Otočenou nebo zrcadlenou skicu vrátí na pravoúhlou s vodorovným popisem
const srovnejMistnost = (v, e) => { const o = mistnost(e); if (!o || abs(sin(2 * e.uhel)) > 1e-6 || abs(abs(e.sx) - 1) > 1e-9) return e; const U = v.naMm(), r = OS.ram([[0, 0], [o.w, 0], [o.w, o.h], [0, o.h]].map(([x, y]) => { y *= e.sy; return [e.p[0] + (cos(e.uhel) * x - sin(e.uhel) * y) / U, e.p[1] + (sin(e.uhel) * x + cos(e.uhel) * y) / U]; }));
  const rovna = { ...e, uhel: 0, sy: 1 }, d = odsazeniPopisu(v, e), d0 = odsazeniPopisu(v, rovna); // popis zůstane stejně daleko od středu místnosti
  return upravMistnost(v, posunPopis(rovna, [d[0] - d0[0], d[1] - d0[1]]), { w: (r[2] - r[0]) * U, h: (r[3] - r[1]) * U, p: [r[0], r[1]] }); };
const uchopyMistnosti = (v, e) => { const o = mistnost(e), U = v.naMm(), c = cos(e.uhel), s = sin(e.uhel), na = (x, y) => [e.p[0] + (c * x - s * y) / U, e.p[1] + (s * x + c * y) / U], zp = q => [((q[0] - e.p[0]) * c + (q[1] - e.p[1]) * s) * U, (-(q[0] - e.p[0]) * s + (q[1] - e.p[1]) * c) * U];
  const N = (e.at || []).find(a => a.tag === 'NAZEV'), popis = N ? [[N.p, q => posunPopis(e, [q[0] - N.p[0], q[1] - N.p[1]]), 'popis']] : [];
  return [...[[0, 0], [1, 0], [1, 1], [0, 1], [.5, 0], [1, .5], [.5, 1], [0, .5]].map(([i, j], n) => [na(i * o.w, j * o.h), q => { const [x, y] = zp(q); let x0 = 0, x1 = o.w, y0 = 0, y1 = o.h; if (i === 0) x0 = min(x, x1 - 100); if (i === 1) x1 = max(x, 100); if (j === 0) y0 = min(y, y1 - 100); if (j === 1) y1 = max(y, 100); return upravMistnost(v, e, { w: x1 - x0, h: y1 - y0, p: na(x0, y0) }); }, n > 3 ? 'strana' : 'roh', n === 5 || n === 7]).map((q, n) => { // kotva = protější hrana nebo roh: dynamické zadání ukáže celou šířku, u rohu šířku × výšku
    const [i, j] = [[0, 0], [1, 0], [1, 1], [0, 1], [.5, 0], [1, .5], [.5, 1], [0, .5]][n], k = na((1 - i) * o.w, (1 - j) * o.h), d = hypot(q[0][0] - k[0], q[0][1] - k[1]) || 1;
    return n > 3 ? Object.assign(q, { kotva: k, smer: [(q[0][0] - k[0]) / d, (q[0][1] - k[1]) / d] }) : abs(s) < 1e-9 ? Object.assign(q, { kotva: k, rozmer: true }) : q; }), ...popis]; };
// Magnety: hrany ostatních místností (zarovnání) a hrany s mezerou na příčku
const magnety = (v, seznam, krome, mezera) => { const m = { x0: [], x1: [], y0: [], y1: [] }, g = mezera / v.naMm(); for (const e of seznam) { if (krome.has(e)) continue; if (e.t === 'cara' && e.b.length < 60) { e.b.forEach((q, i) => { const n = e.b[i + 1] || (e.uz && e.b[0]); if (!n || q[2]) return; if (abs(q[0] - n[0]) < 1e-6) { m.x0.push(q[0]); m.x1.push(q[0]); } if (abs(q[1] - n[1]) < 1e-6) { m.y0.push(q[1]); m.y1.push(q[1]); } }); continue; } if (!mistnost(e)) continue; const r = ramMistnosti(v, e); for (const [a, i, j] of [['x', 0, 2], ['y', 1, 3]]) { m[a + '0'].push(r[i], r[j] + g); m[a + '1'].push(r[j], r[i] - g); } } return m; };
const prichyt = (m, tol, h) => { let d = null; for (const [k, x] of Object.entries(h)) for (const q of m[k]) if (abs(q - x) < tol && (d === null || abs(q - x) < abs(d))) d = q - x; return d; }; // h = {x0: souřadnice…}

// ── stěny z místností: obvod nafoukne, mezery mezi místnostmi zaplní, vrátí uzavřené obrysy ──
const stenyZMistnosti = (v, es, obvod) => {
  const R = es.map(e => ramMistnosti(v, e)), t = obvod / v.naMm(), eps = t * 1e-6, N = R.map(r => [r[0] - t, r[1] - t, r[2] + t, r[3] + t]), os = i => [...R, ...N].flatMap(r => [r[i], r[i + 2]]).sort((a, b) => a - b).filter((x, k, a) => !k || x - a[k - 1] > eps), X = os(0), Y = os(1), je = (S, x, y) => S.some(r => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
  const plny = X.slice(1).map((x, i) => Y.slice(1).map((y, j) => { const q = [(X[i] + x) / 2, (Y[j] + y) / 2]; return je(N, ...q) && !je(R, ...q); })), P = (i, j) => !!(plny[i] && plny[i][j]), hr = new Map(), dej = (a, b) => { const k = a.join(); hr.has(k) ? hr.get(k).push(b) : hr.set(k, [b]); };
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) if (P(i, j)) { if (!P(i, j - 1)) dej([i, j], [i + 1, j]); if (!P(i + 1, j)) dej([i + 1, j], [i + 1, j + 1]); if (!P(i, j + 1)) dej([i + 1, j + 1], [i, j + 1]); if (!P(i - 1, j)) dej([i, j + 1], [i, j]); }
  const sm = []; while (hr.size) { const [k] = hr.keys(), z = k.split(',').map(Number); let a = z, pr = null; const b = []; do { const s = hr.get(a.join()); if (!s) break; let q = s.length - 1; if (s.length > 1 && pr) { const d = [a[0] - pr[0], a[1] - pr[1]]; q = s.findIndex(w => d[0] * (w[1] - a[1]) - d[1] * (w[0] - a[0]) > 0); if (q < 0) q = 0; } const n = s.splice(q, 1)[0]; if (!s.length) hr.delete(a.join()); b.push(a); pr = a; a = n; } while (a[0] !== z[0] || a[1] !== z[1]);
    const c = b.filter((q, i) => { const p = b[(i + b.length - 1) % b.length], n = b[(i + 1) % b.length]; return (q[0] - p[0]) * (n[1] - q[1]) - (q[1] - p[1]) * (n[0] - q[0]) !== 0; }); sm.push(c.map(([i, j]) => [X[i], Y[j]])); } return sm;
};
// ── tabulka a legenda; k = jednotek výkresu na 1 mm papíru, p = levý horní roh ──
const tabulka = (sloupce, data, p, k, styl, nadpis) => {
  const o = [], R = 6, w = sloupce.reduce((s, q) => s + q.w, 0), na = (x, y) => [p[0] + x * k, p[1] - y * k], cara = (a, b, tl) => o.push({ t: 'cara', b: [na(...a), na(...b)], uz: false, ...Z0, tl }), pis = (x, y, s, z, v = 2) => o.push({ t: 'text', p: na(x, y), v: v * k, s: String(s), uhel: 0, zar: z, svis: 2, styl, ...Z0, tl: -2 });
  pis(0, -4, nadpis, 0, 3.5); const n = data.length + 1; for (let i = 0; i <= n; i++) cara([0, i * R], [w, i * R], i < 2 || i === n ? .3 : .15); let x = 0; for (const q of [...sloupce, null]) { cara([x, 0], [x, n * R], q && x ? .15 : .3); if (q) x += q.w; }
  [sloupce.map(q => q.n), ...data].forEach((r, i) => { let x = 0; r.forEach((s, j) => { const q = sloupce[j], z = q.zar || 0; pis(x + (z === 2 ? q.w - 1.5 : z === 1 ? q.w / 2 : 1.5), (i + .5) * R, s, z); x += q.w; }); }); return o;
};
const tabulkaMistnosti = (v, es, k, styl) => { const d = es.map(e => ({ ...hodnoty(e), m: mistnost(e).w * mistnost(e).h / 1e6 })).sort((a, b) => (a.CISLO || '').localeCompare(b.CISLO || '', 'cs', { numeric: true })); return tabulka([{ n: 'Č.', w: 14 }, { n: 'Místnost', w: 46 }, { n: 'Plocha (m²)', w: 22, zar: 2 }], [...d.map(q => [q.CISLO || '', q.NAZEV || '', OS.cislo(q.m, 2)]), ['', 'Celkem', OS.cislo(d.reduce((s, q) => s + round(q.m * 100) / 100, 0), 2)]], [0, 0], k, styl, 'TABULKA MÍSTNOSTÍ'); };

// ── schody: výstup začíná v počátku a jde ve směru +x. tvar: I přímé, P přímé s podestou, L a U s podestou, S a V do L a do U s kosými stupni místo podesty, K zakřivené ──
// název bloku nese všechny rozměry: -R3 = zlom řezu (starší kresba má -R nebo -R2), -J = jalový stupeň u podesty (P půl, C celý; H v horním rameni, D v dolním, O v obou), -K = počet kosých stupňů (starší kresba ho nemá)
const SCH = /^OS-SCHODY-(\d+)-(\d+)x(\d+(?:\.\d+)?)-(\d+)(-R[23]?)?(?:-T([PLUKSV])([LP])(\d+)(?:-J([PC])([HDO]))?(?:-K\d+)?)?$/, schody = e => { const m = e && e.t === 'blok' && SCH.exec(e.nazev); return m ? { n: +m[1], b: +m[2], v: +m[3], s: +m[4], rez: !!m[5], tvar: m[6] || 'I', strana: m[7] || 'L', ...(m[6] === 'K' ? { r: +m[8] } : m[6] ? { n1: +m[8] } : {}), ...(m[9] ? { jal: m[9], kde: m[10] } : {}) } : null; };
const KOSY_MIN = 130; // nejmenší šířka kosého stupně na vnitřní straně (mm)
const ZRCADLO = 100; // mezera mezi rameny u schodiště do U
const CARA_NAD = { typ: 'DASHDOTX2', mt: .12 }, VZOR_NAD = [25.4, -12.7, 0, -12.7]; // čára nad rovinou řezu: typ a měřítko typu čáry
const rozvrhSchodu = o => { // rozdělení schodiště se zatáčkou: n1 a n2 = výšek v rovných ramenech, nk = výšek mezi nimi, d1 a d2 = délky stupňů v ramenech, e1 a e2 = kus od konce stupňů k vnitřnímu rohu
  const zatacek = { S: 1, V: 2 }[o.tvar] || 0; let nk = 0, e1 = 0, e2 = 0, kosych = 0, uvnitr = 0;
  if (zatacek) { // kosé stupně: na výstupní čáře mají všechny šířku b. Vnitřní hrana je kratší než výstupní čára, proto se zatáčka roztáhne na tolik stupňů, aby u vnitřní hrany zbylo aspoň KOSY_MIN
    const g = zatacek > 1 ? ZRCADLO : 0, oblouk = zatacek * PI / 4 * o.s, treba = o.b > KOSY_MIN ? Math.ceil(oblouk / (o.b - KOSY_MIN) - 1e-9) : 1 / 0;
    kosych = max(1, min(o.n - 1, max(treba, Math.ceil((oblouk + g) / o.b)))); nk = kosych - 1; e1 = e2 = max(0, kosych * o.b - oblouk - g) / 2; uvnitr = (e1 + e2 + g) / kosych;
  } else if (/[LU]/.test(o.tvar || 'I') && o.jal) { const j = o.jal === 'C' ? o.b : o.b / 2; if (o.kde !== 'H') e1 = j; if (o.kde !== 'D') e2 = j; } // jalový stupeň posune hranu výšky od rohu, ať se hrany obou ramen nepotkají
  const n1 = max(1, min(o.n - 1 - nk, round(o.n1 || (o.n - nk) / 2))), n2 = o.n - n1 - nk; return { n1, n2, nk, d1: (n1 - 1) * o.b, d2: (n2 - 1) * o.b, e1, e2, kosych, uvnitr };
};
const kresbaSchodu = (o, U) => { // n = počet výšek, b = šířka stupně, v = výška stupně, s = šířka ramene, n1 = výšek v prvním rameni, r = vnitřní poloměr
  const P = [], tvar = o.tvar || 'I', k = o.strana === 'P' ? -1 : 1, zr = ([x, y]) => [x, k < 0 ? o.s - y : y], B = q => q.map(w => { const [x, y] = zr(w); return [x * U, y * U]; }), car = CARA_NAD; let rezX = 1 / 0; // nad rovinou řezu se viditelné hrany kreslí čerchovanou (ČSN 01 3420, čl. 6.8.3 d)
  const T30 = Math.tan(PI / 6), fr = w => w[0] - rezX - (w[1] - o.s / 2) * T30, vRameni = w => w[1] >= -1e-6 && w[1] <= o.s + 1e-6, nad = w => !(fr(w) <= 1e-6 && vRameni(w)), // průsečnice řezové roviny jde přes rameno šikmo pod 30° k hranám stupňů (čl. 6.8.3 a)
     kus = (q, tl, e) => P.push({ t: 'cara', b: B(q), uz: false, ...Z0, tl, ...e });
  const c = (q, tl, e) => { if (tl !== .3 || !isFinite(rezX) || e && e.typ) { kus(q, tl, e); return; } let cast = [q[0]], st = nad(q[0]); for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], sb = nad(b); const fa = fr(a), fb = fr(b); if (sb !== st && Math.abs(fa - fb) > 1e-9 && vRameni(a) && vRameni(b)) { const t = fa / (fa - fb), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; cast.push(m); kus(cast, tl, st ? car : e); cast = [m]; st = sb; } else if (sb !== st) { kus(cast, tl, st ? car : e); cast = [a]; st = sb; } cast.push(b); } kus(cast, tl, st ? car : e); };
  const sipka = (q, d) => { const m = [-d[1], d[0]]; c([[q[0] - 130 * d[0] + 50 * m[0], q[1] - 130 * d[1] + 50 * m[1]], q, [q[0] - 130 * d[0] - 50 * m[0], q[1] - 130 * d[1] - 50 * m[1]]], .15); }, zacatek = () => P.push({ t: 'kruh', s: B([[0, o.s / 2]])[0], r: 40 * U, ...Z0, tl: .15 });
  const zlom = zl => { const h = o.s / 2, u = [T30 / Math.hypot(T30, 1), 1 / Math.hypot(T30, 1)], n = [u[1], -u[0]], na = (a, b) => [zl + u[0] * a + n[0] * b, h + u[1] * a + n[1] * b]; c([[zl - h * T30, 0], na(-45, 0), na(-15, 40), na(15, -40), na(45, 0), [zl + h * T30, o.s]], .15); }; // jedna tenká plná čára se zlomem uprostřed
  if (tvar === 'K') { // zakřivené: průsečnice řezu je přímá tenká čára přes střed ramene, k hraně stupně (poloměru) svírá 30°; u malého vnitřního poloměru méně, ať neprojde zrcadlem
    const r = max(100, o.r || 800), Rm = r + o.s / 2, da = o.b / Rm, F = (o.n - 1) * da, C = [0, o.s / 2 + k * Rm], bod = (R, f) => [C[0] + R * sin(f), C[1] - k * R * cos(f)], BU = q => q.map(([x, y]) => [x * U, y * U]);
    const fz = o.rez ? F * .55 : 1 / 0, be = min(PI / 6, Math.asin(min(1, .85 * r / Rm))), cb = cos(be), sb = sin(be), pol = (er, et) => bod(Math.hypot(er, et), fz + Math.atan2(et, er)), tR = R => -Rm * cb + Math.sqrt(max(0, R * R - Rm * Rm * sb * sb)), fR = R => max(0, min(F, fz + Math.atan2(tR(R) * sb, Rm + tR(R) * cb)));
    const ob = (R, f0, f1, e) => { if (f1 - f0 > 1e-9) P.push({ t: 'oblouk', s: [C[0] * U, C[1] * U], r: R * U, a0: k > 0 ? f0 - PI / 2 : PI / 2 - f1, a1: k > 0 ? f1 - PI / 2 : PI / 2 - f0, ...Z0, tl: R === Rm ? .15 : .3, ...e }); }, hr = (q, e) => P.push({ t: 'cara', b: BU(q), uz: false, ...Z0, tl: .3, ...e });
    for (let i = 0; i < o.n; i++) { const f = i * da, a = bod(r, f), b = bod(r + o.s, f); if (!o.rez) { hr([a, b]); continue; } const d = f - fz, t = Math.abs(sin(be - d)) > 1e-9 ? Rm * sin(d) / sin(be - d) : 1 / 0, R = Math.hypot(Rm + t * cb, t * sb); if (Math.abs(d) < PI / 2 && R > r + 1e-6 && R < r + o.s - 1e-6) { const m = bod(R, f); hr([a, m], f > fR(r) ? car : undefined); hr([m, b], f > fR(r + o.s) ? car : undefined); } else hr([a, b], f > fz ? car : undefined); }
    for (const R of [r, r + o.s]) if (o.rez) { ob(R, 0, fR(R)); ob(R, fR(R), F, car); } else ob(R, 0, F);
    ob(Rm, 0, F); P.push({ t: 'kruh', s: BU([bod(Rm, 0)])[0], r: 40 * U, ...Z0, tl: .15 });
    if (o.rez) { const na = (x, y) => pol(Rm + x * cb - y * sb, x * sb + y * cb); P.push({ t: 'cara', b: BU([bod(r, fR(r)), na(-45, 0), na(-15, 40), na(15, -40), na(45, 0), bod(r + o.s, fR(r + o.s))]), uz: false, ...Z0, tl: .15 }); }
    const q = bod(Rm, F), d = [cos(F), k * sin(F)], m = [-d[1], d[0]]; P.push({ t: 'cara', b: BU([[q[0] - 130 * d[0] + 50 * m[0], q[1] - 130 * d[1] + 50 * m[1]], q, [q[0] - 130 * d[0] - 50 * m[0], q[1] - 130 * d[1] - 50 * m[1]]]), uz: false, ...Z0, tl: .15 }); return { P, popis: bod(Rm, o.rez ? F * .3 : F / 2) }; } // popis pod řezem, ať neleží na průsečnici
  if (tvar === 'I') { const d = (o.n - 1) * o.b, zl = o.rez ? d * .55 : 1 / 0; rezX = zl; c([[0, 0], [d, 0]], .3); c([[0, o.s], [d, o.s]], .3); for (let i = 0; i < o.n; i++) c([[i * o.b, 0], [i * o.b, o.s]], .3); zacatek(); c([[40, o.s / 2], [d, o.s / 2]], .15); sipka([d, o.s / 2], [1, 0]); if (o.rez) zlom(zl); return { P, popis: [d / 2, o.s / 2] }; }
  const { n1, n2, d1, d2, e1, e2, kosych } = rozvrhSchodu(o), s = o.s, g = ZRCADLO, D = d1 + e1, nadE = o.rez ? car : {}; // D = vnitřní roh zatáčky; druhé rameno je nad rovinou řezu
  if (o.rez) { const x = d1 > 2 * o.b ? d1 - o.b * 1.5 : kosych ? D - s / 2 * T30 - 60 : 0; if (x > s / 2 * T30) rezX = x; } // krátké rovné rameno před kosými stupni: řez jde přes kosé stupně
  for (let i = 0; i < n1; i++) c([[i * o.b, 0], [i * o.b, s]], .3); zacatek();
  if (tvar === 'P') { const x0 = d1 + s; c([[0, 0], [x0 + d2, 0]], .3); c([[0, s], [x0 + d2, s]], .3); for (let j = 0; j < n2; j++) c([[x0 + j * o.b, 0], [x0 + j * o.b, s]], .3, nadE); c([[40, s / 2], [x0 + d2, s / 2]], .15); sipka([x0 + d2, s / 2], [1, 0]); }
  else { const doU = tvar === 'U' || tvar === 'V', H = 2 * s + g, z2 = doU ? D - e2 : s + e2, k2 = doU ? z2 - d2 : z2 + d2; // z2 a k2 = první a poslední hrana druhého ramene
    if (doU) { c([[0, 0], [D + s, 0], [D + s, H], [k2, H]], .3); c([[0, s], [D, s], [D, s + g], [k2, s + g]], .3); for (let j = 0; j < n2; j++) c([[z2 - j * o.b, s + g], [z2 - j * o.b, H]], .3, nadE); }
    else { c([[0, 0], [D + s, 0], [D + s, k2]], .3); c([[0, s], [D, s], [D, k2]], .3); for (let j = 0; j < n2; j++) c([[D, z2 + j * o.b], [D + s, z2 + j * o.b]], .3, nadE); }
    if (kosych) { const r = s / 2, q = PI / 2 * r, G = doU ? g : 0, dV = (e1 + e2 + G) / kosych, dC = (e1 + e2 + G + q * (doU ? 2 : 1)) / kosych; // dV a dC = šířka stupně u vnitřní hrany a na výstupní čáře
      const vnitrni = t => t <= e1 ? [d1 + t, s] : !doU || t <= e1 + G ? [D, s + t - e1] : [D - (t - e1 - G), s + G];
      const osa = t => { let u = t - e1; if (u <= 0) return [D + u, r]; if (u <= q) return [D + r * sin(u / r), s - r * cos(u / r)]; u -= q; if (!doU || u <= G) return [D + r, s + u]; u -= G; return u <= q ? [D + r * cos(u / r), s + G + r * sin(u / r)] : [D - (u - q), s + G + r]; };
      for (let i = 1; i < kosych; i++) { const a = vnitrni(i * dV), w = osa(i * dC), x = w[0] - a[0], y = w[1] - a[1], t = min(x > 1e-9 ? (D + s - a[0]) / x : 1 / 0, y < -1e-9 ? -a[1] / y : 1 / 0, doU && y > 1e-9 ? (H - a[1]) / y : 1 / 0); c([a, [a[0] + x * t, a[1] + y * t]], .3); } // hrana jde z vnitřní hrany přes výstupní čáru na vnější hranu
      const ob = (C, a0, a1) => { const w = zr(C); P.push({ t: 'oblouk', s: [w[0] * U, w[1] * U], r: r * U, a0: k > 0 ? a0 : -a1, a1: k > 0 ? a1 : -a0, ...Z0, tl: .15 }); };
      c([[40, r], [D, r]], .15); ob([D, s], -PI / 2, 0); if (doU) { c([[D + r, s], [D + r, s + g]], .15); ob([D, s + g], 0, PI / 2); c([[D, s + g + r], [k2, s + g + r]], .15); } else c([[D + r, s], [D + r, k2]], .15); }
    else c(doU ? [[40, s / 2], [D + s / 2, s / 2], [D + s / 2, 1.5 * s + g], [k2, 1.5 * s + g]] : [[40, s / 2], [D + s / 2, s / 2], [D + s / 2, k2]], .15);
    if (doU) sipka([k2, 1.5 * s + g], [-1, 0]); else sipka([D + s / 2, k2], [0, 1]); }
  if (isFinite(rezX)) zlom(rezX); return { P, popis: zr([(kosych ? D : d1) / 2, s / 2]) };
};
const ODSAZENI = { vnejsi: 1, osa: .5, vnitrni: 0 }; // kolik šířky ramene leží mezi čarou, od které se schodiště měří, a vnitřní hranou
const zatacka = o => { const { n1, d1, e1 } = rozvrhSchodu(o), x = (ODSAZENI[o.od] ?? 1) * o.s + e1; return { n1, delka: d1 + x, zN1: d => max(1, round((d - x) / o.b) + 1) }; }; // délka 1. ramene po zvolené čáře: od nástupní hrany k rohu zatáčky
const pocatekSchodu = (v, o, p, u) => { if (!/[LUSVK]/.test(o.tvar || 'I')) { const y = (o.od === 'osa' ? .5 : o.od === 'vnitrni' ? 1 : 0) * o.s / v.naMm(); return [p[0] + sin(u) * y, p[1] - cos(u) * y]; } /* přímé: bod na pravé hraně, na ose, nebo na levé hraně */ const vl = o.strana === 'P', y = (o.od === 'osa' ? .5 : (o.od === 'vnitrni') !== vl ? 1 : 0) * o.s / v.naMm(); return [p[0] + sin(u) * y, p[1] - cos(u) * y]; }; // bod p leží na zvolené čáře: vnější hrana, osa, nebo vnitřní hrana
const STUPEN = 630; // 2h + b = 630 mm (ČSN 73 4130)
const delkySchodu = o => { if (!/[LUSV]/.test(o.tvar || 'I')) return [(o.n - 1) * o.b]; const { d1, d2, e1, e2 } = rozvrhSchodu(o), x = (ODSAZENI[o.od] ?? 1) * o.s; return [d1 + e1 + x, d2 + e2 + x]; }; // délky ramen po referenční čáře
const navrhSchodu = (o, delky) => { // z konstrukční výšky a délek ramen po referenční čáře: počet výšek, výška a šířka stupně, aby platilo 2h + b = 630
  const kv = o.kv || o.n * o.v, lom = /[LUSV]/.test(o.tvar || 'I'), x = lom ? (ODSAZENI[o.od] ?? 1) * o.s : 0; let nej = null;
  for (let n = max(3, Math.ceil(kv / 190)); n <= max(3, Math.floor(kv / 150)); n++) { /* výška stupně 150 až 190 mm */ const h = kv / n, b = STUPEN - 2 * h; let n1 = n, chyba;
    if (lom) { const { nk, e1, e2, kosych } = rozvrhSchodu({ ...o, n, b, n1: 0 }), a1 = max(0, delky[0] - x - e1), a2 = max(0, delky[1] - x - e2), od = kosych ? 1 : 2, st = n - nk - 2; n1 = max(od, min(n - nk - od, round(st * a1 / (a1 + a2 || 1)) + 1)); /* stupně se rozdělí v poměru délek ramen */ chyba = abs((n1 - 1) * b + x + e1 - delky[0]) + abs((n - nk - n1 - 1) * b + x + e2 - delky[1]); } else chyba = abs((n - 1) * b - delky[0]);
    chyba += abs(h - 172) * 5; /* pohodlná výška má přednost před přesnou délkou */ if (!nej || chyba < nej.chyba) nej = { chyba, n, v: round(h * 10) / 10, b: round(b), ...(lom ? { n1 } : {}) }; }
  if (!nej) return null; delete nej.chyba; return nej; };
const vytvorSchody = (v, o, p, u, hl, k, styl) => {
  const tvar = o.tvar && o.tvar !== 'I' ? o.tvar : '', R = rozvrhSchodu(o), n = `OS-SCHODY-${o.n}-${o.b}x${o.v}-${o.s}${o.rez ? '-R3' : ''}${tvar ? `-T${tvar}${o.strana === 'P' ? 'P' : 'L'}${tvar === 'K' ? max(100, round(o.r || 800)) : R.n1}` : ''}${/[LU]/.test(tvar) && o.jal ? `-J${o.jal}${o.kde || 'H'}` : ''}${R.kosych ? `-K${R.kosych}` : ''}`, U = 1 / v.naMm(), K = kresbaSchodu(schody({ t: 'blok', nazev: n }), U);
  if (o.rez && !v.typy.has(CARA_NAD.typ)) v.typy.set(CARA_NAD.typ, { nazev: CARA_NAD.typ, popis: 'čerchovaná (2×)', vzor: VZOR_NAD.map(d => ({ d })) });
  if (!v.bloky.has(n)) v.bloky.set(n, { nazev: n, baze: [0, 0], prvky: K.P });
  const c0 = cos(u), s0 = sin(u), q = [K.popis[0] * U, K.popis[1] * U + 2 * k]; return { t: 'blok', nazev: n, hl, p, sx: 1, sy: 1, uhel: u, at: [{ ...text('POPIS', [p[0] + c0 * q[0] - s0 * q[1], p[1] + s0 * q[0] + c0 * q[1]], 2 * k, `${o.n} × ${String(o.v).replace('.', ',')} × ${o.b}`, styl), uhel: u }] };
};
const uchopySchodu = (v, e) => { // úchop na výstupní čáře tam, kde končí rovné stupně: tažením se posune začátek zatáčky, počet výšek zůstane
  const o = schody(e); if (!o || !/[LUSV]/.test(o.tvar)) return []; const U = 1 / v.naMm(), c = cos(e.uhel), s = sin(e.uhel), x = rozvrhSchodu(o).d1 * e.sx * U, y = o.s / 2 * e.sy * U, a = e.at[0];
  return [[[e.p[0] + c * x - s * y, e.p[1] + s * x + c * y], q => { const d = ((q[0] - e.p[0]) * c + (q[1] - e.p[1]) * s) / e.sx / U, n = vytvorSchody(v, { ...o, n1: max(1, round(d / o.b) + 1) }, e.p, e.uhel, e.hl, a ? a.v / 2 : 1, a ? a.styl : 'Standard'); return { ...n, sx: e.sx, sy: e.sy, at: a ? n.at : [] }; }, 'strana', abs(c) > .7]];
};
// ── značky z volných prvků (šipka odkazu LE, výšková kóta VK, značka osy) pro jiné měřítko: k = mm papíru ve starém měřítku, f = poměr nového a starého; každá část se zvětší kolem svého bodu ──
const znackyNaMeritko = (prvky, k, f, ven = () => true) => {
  const tol = .05 * k, bl = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol, kolem = (o, q) => [o[0] + (q[0] - o[0]) * f, o[1] + (q[1] - o[1]) * f], stare = [], nove = [], vzato = new Set();
  const vezmi = (e, n) => { vzato.add(e); stare.push(e); nove.push(n); }, txt = (e, o) => vezmi(e, { ...e, p: kolem(o, e.p), v: e.v * f, ...(e.sl ? { sl: e.sl * f } : {}) });
  const C = prvky.filter(e => e.t === 'cara'), T = prvky.filter(e => e.t === 'text');
  for (const e of prvky) { if (vzato.has(e)) continue;
    if (e.t === 'cara' && e.uz && e.b.length === 3) { const p = e.b[1]; if (!bl(e.b[0], [p[0] - 1.8 * k, p[1] + 2.4 * k]) || !bl(e.b[2], [p[0] + 1.8 * k, p[1] + 2.4 * k]) || !ven(p)) continue; // výšková kóta
      vezmi(e, { ...e, b: e.b.map(q => kolem(p, q)) }); const l = C.find(q => !q.uz && q.b.length === 2 && !vzato.has(q) && bl(q.b[0], e.b[0])); if (l) vezmi(l, { ...l, b: l.b.map(q => kolem(p, q)) });
      const t = T.find(q => !vzato.has(q) && bl(q.p, [p[0] + 2.2 * k, p[1] + 3.2 * k])); if (t) txt(t, p); continue; }
    if (e.t === 'srafa' && e.vzor === 'SOLID' && e.hr && e.hr.length === 1 && e.hr[0].length === 4 && !e.maska) { const h = e.hr[0], a = h[0]; if (Math.hypot(h[3][0] - a[0], h[3][1] - a[1]) > 1e-9 || !ven(a)) continue; // šipka odkazu
      const l = C.find(q => q.b.length === 3 && !q.uz && Math.hypot(q.b[0][0] - a[0], q.b[0][1] - a[1]) < 1e-6 && !vzato.has(q)), L = Math.hypot(h[1][0] - a[0], h[1][1] - a[1]); if (!l || L > 3.2 * k || L < .3 * k) continue;
      const b = l.b[1], c = l.b[2]; vezmi(e, { ...e, hr: [h.map(q => kolem(a, q))] }); vezmi(l, { ...l, b: [a, b, kolem(b, c)] });
      const t = T.find(q => !vzato.has(q) && Math.abs(q.p[1] - b[1] - .8 * k) < tol && q.p[0] >= Math.min(b[0], c[0]) - 1.5 * k && q.p[0] <= Math.max(b[0], c[0]) + 1.5 * k); if (t) txt(t, b); continue; }
    if (e.t === 'kruh' && Math.abs(e.r - 4 * k) < tol) { const S = e.s, l = C.find(q => q.b.length === 2 && !vzato.has(q) && q.b.some(w => Math.abs(Math.hypot(w[0] - S[0], w[1] - S[1]) - e.r) < tol)); if (!l || !ven(S)) continue; // značka osy
      const i = l.b.findIndex(w => Math.abs(Math.hypot(w[0] - S[0], w[1] - S[1]) - e.r) < tol), A = l.b[i], B = l.b[1 - i], d = [(A[0] - S[0]) / e.r, (A[1] - S[1]) / e.r], a = [A[0] + d[0] * 8 * k, A[1] + d[1] * 8 * k], bb = [B[0] - d[0] * 8 * k, B[1] - d[1] * 8 * k];
      vezmi(e, { ...e, s: kolem(a, S), r: e.r * f }); const nb = [kolem(a, A), kolem(bb, B)]; vezmi(l, { ...l, b: i ? nb.reverse() : nb });
      const t = T.find(q => !vzato.has(q) && bl(q.p, S)); if (t) txt(t, a); }
  }
  return { stare, nove, vzato };
};
// ── knihovna bloků z pluginů: kreslí se v milimetrech, plugin jen popíše tvary ──
const KNIHOVNA = [], pevneSRezem = new Map();
const plugin = ({ nazev, bloky = [] }) => {
  for (const b of bloky) {
    const blok = { ...b, plugin:nazev };
    KNIHOVNA.push(blok);
    if (!b.par && b.rez) pevneSRezem.set(cistyBlok(b.n),blok);
  }
};
const prvkyBloku = (v, b, o = b.par || {}) => { const U = 1 / (v ? v.naMm() : 1); const kresba = o.rez && b.rez ? b.rez : b.kresba;
  return (typeof kresba === 'function' ? kresba(o.s, o.h) : kresba).map(q => { const z = { ...Z0, tl: .15 }, [t, ...a] = q; if (t === 'o') { const [x, y, w, h, tl] = a; return { t: 'cara', b: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(q => q.map(c => c * U)), uz: true, ...z, ...(tl ? { tl } : {}) }; } if (t === 'k') return { t: 'kruh', s: [a[0] * U, a[1] * U], r: a[2] * U, ...z }; if (t === 'a') return { t: 'oblouk', s: [a[0] * U, a[1] * U], r: a[2] * U, a0: a[3] * PI / 180, a1: a[4] * PI / 180, ...z }; return { t: 'cara', b: a[0].map(([x, y, k]) => k ? [x * U, y * U, k] : [x * U, y * U]), uz: t === 'u', ...z }; }); };
const cistyBlok = n => n.replace(/[<>/\\":;?*|,=`]/g, '');
// Jedna definice DXF na kombinaci rozměrů a pohledu. Půdorysy si nechávají
// dosavadní názvy. Změní se pouze odkaz vybrané vložky, ne ostatní kopie.
const priznakRezu = ' - REZ';
const zKnihovny = (v, b, hl, o = b.par || {}) => {
  const par = { ...b.par, ...o };
  const rozmer = b.par ? ' ' + round(par.s) + (b.par.h ? 'x' + round(par.h) : '') : '';
  const n = cistyBlok(b.n) + rozmer + (b.rez && par.rez ? priznakRezu : '');
  if (!v.bloky.has(n)) v.bloky.set(n, { nazev:n, baze:[0,0], prvky:prvkyBloku(v,b,par) });
  return { t:'blok', nazev:n, hl, p:[0,0], sx:1, sy:1, uhel:0, at:[] };
};
const zarizeni = e => {
  if (!e || e.t !== 'blok' || !e.nazev) return null;
  const rez = e.nazev.endsWith(priznakRezu);
  const n = rez ? e.nazev.slice(0,-priznakRezu.length) : e.nazev;
  // Pevné názvy jako „Umývátko 400“ mají přednost před rozměrem v názvu.
  const pevny = pevneSRezem.get(n);
  if (pevny) return { b:pevny, rez };
  const m = /^(.+?) (\d{2,5})(?:[x×](\d{2,5}))?$/.exec(n);
  const b = m && KNIHOVNA.find(q => q.par && cistyBlok(q.n) === m[1]);
  if (!b || (rez && !b.rez) || (!b.par.h && m[3])) return null;
  return { b, rez, s:+m[2], ...(b.par.h ? { h:+(m[3] || b.par.h) } : {}) };
};
const upravZarizeni = (v, e, zm) => {
  const { b, s, h, rez } = { ...zarizeni(e), ...zm };
  const par = b.par ? { s:max(30,s), h:max(30,h || 0), rez } : { rez };
  return { ...OS.kopie(e), nazev:zKnihovny(v,b,e.hl,par).nazev, p:zm.p || e.p };
};
const uchopyZarizeni = (v, e) => { // hrana se táhne, protější stojí; kulaté věci rostou ze středu
  const o = zarizeni(e);
  if (!o?.b.par || o.rez) return []; // půdorysné úchopy v řezu neleží na hranách
  const U = 1 / v.naMm(), c = cos(e.uhel), s = sin(e.uhel), na = (x, y) => [e.p[0] + (c * x * e.sx - s * y * e.sy) * U, e.p[1] + (s * x * e.sx + c * y * e.sy) * U], zp = q => { const a = (q[0] - e.p[0]) / U, b = (q[1] - e.p[1]) / U; return [(a * c + b * s) / e.sx, (-a * s + b * c) / e.sy]; }, z = (x, k) => max(30, round(round(x / k) * k)), sv = abs(c) > .7;
  if (!o.h) return [[na(o.s / 2, 0), (q, k = 10) => upravZarizeni(v, e, { s: z(2 * hypot(...zp(q)), k) }), 'strana', sv]];
  const y0 = o.b.stred ? -o.h / 2 : o.b.vpred ? 0 : -o.h, y1 = y0 + o.h, yS = (y0 + y1) / 2, sir = i => (q, k = 10) => { const w = z(i * zp(q)[0] + o.s / 2, k); return upravZarizeni(v, e, { s: w, p: na(i * (w - o.s) / 2, 0) }); }, hl = i => (q, k = 10) => { const y = zp(q)[1], h = z(i > 0 ? y - y0 : y1 - y, k), d = i * (h - o.h); return upravZarizeni(v, e, { h, p: na(0, o.b.stred ? d / 2 : o.b.vpred ? (i > 0 ? 0 : d) : i > 0 ? d : 0) }); };
  return [[na(o.s / 2, yS), sir(1), 'strana', sv], [na(-o.s / 2, yS), sir(-1), 'strana', sv], [na(0, y0), hl(-1), 'strana', !sv], [na(0, y1), hl(1), 'strana', !sv]];
};
// ── měřítko obsahu bloků a kontrola výřezů ──
// Šrafa uvnitř bloku má hustotu v definici, takže ji sdílí všechny kusy.
// Blok „podle výkresu“ má definici v měřítku výkresu. Kus s vlastním měřítkem (nebo v oblasti měřítka) má svou definici „Název M1_20“, proto to platí i v jiném CADu.
const VLASTNI = /^(.+) M1_([\d.]+)$/, zaklad = n => { const m = VLASTNI.exec(n); return m ? m[1] : n; }, jmenoVMeritku = (n, m) => m ? `${zaklad(n)} M1_${+(+m).toFixed(3)}` : zaklad(n);
const meritkoBloku = e => { const m = e && e.t === 'blok' && VLASTNI.exec(e.nazev); return m && +m[2] > 0 ? +m[2] : 0; }; // vlastní měřítko, 0 = podle výkresu
const cizi = b => !b || b.xref || b.docasny || /^Podklad /.test(b.nazev), srafa = e => e.t === 'srafa' && !e.maska && e.rady && e.rady.length > 0;
const maSrafu = (v, n, h = 0) => { const b = v.bloky.get(n); return !cizi(b) && h < 9 && b.prvky.some(e => srafa(e) || e.t === 'blok' && maSrafu(v, e.nazev, h + 1)); };
const maMeritko = (v, e) => e.t === 'blok' && !cizi(v.bloky.get(e.nazev)) && v.rozloz(e).g.some(g => g.k === 'srafa' || g.k === 'cara' && ((v.typy.get(g.vz.typ) || {}).vzor || []).length > 0); // má uvnitř něco, co se měřítkem řídí
const hustota = (e, f) => { const n = OS.kopie(e); if (srafa(e)) n.rady = OS.upravRady(e.rady, f); return n; };
// Definice bloku pro měřítko m (0 = podle výkresu). M = měřítko výkresu, bloky = rozdělaná mapa definic. Vnořené bloky se šrafou dostanou stejné měřítko
const definice = (v, bloky, n, m, M, h = 0) => {
  const cil = jmenoVMeritku(n, m); if (bloky.has(cil) || h > 8) return cil; const b0 = bloky.get(zaklad(n)), z = b0 || bloky.get(n); if (!z) return n;
  const f = (m || M) / (b0 ? M : meritkoBloku({ t: 'blok', nazev: n })), w = { bloky };
  bloky.set(cil, { nazev: cil, baze: [...z.baze], ...(z.vlastni ? { vlastni: true } : {}), prvky: z.prvky.map(e => { const q = hustota(e, f); if (e.t === 'blok' && maSrafu(w, e.nazev)) q.nazev = definice(v, bloky, e.nazev, m, M, h + 1); return q; }) }); return cil;
};
const sMeritkem = (e, nazev) => { const n = OS.kopie(e); n.nazev = nazev; return n; };
// Kusy bloku do jiného měřítka → { bloky, nove }
const blokyDoMeritka = (v, kusy, m, M) => { const bloky = new Map(v.bloky); return { bloky, nove: kusy.map(e => sMeritkem(e, definice(v, bloky, e.nazev, m, M))) }; };
// Změna měřítka výkresu a → b: definice se šrafou se přepočítají, kusy v oblasti měřítka (oblast(e) > 0) si svoje měřítko nechají v samostatné definici
const blokyNaMeritko = (v, a, b, oblast = () => 0) => {
  const bloky = new Map(v.bloky), stare = [], nove = [], uzite = new Set(), jdi = (p, s) => { for (const e of p) if (e.t === 'blok' && !s.has(e.nazev)) { s.add(e.nazev); const q = v.bloky.get(e.nazev); if (q) jdi(q.prvky, s); } return s; };
  jdi(v.model.prvky, uzite); const papir = new Set(); for (const l of v.listy) if (!l.model) jdi(l.prvky, papir);
  for (const e of v.model.prvky) { if (e.t !== 'blok' || meritkoBloku(e) || !maSrafu(v, e.nazev)) continue; const m = oblast(e); if (m > 0) { stare.push(e); nove.push(sMeritkem(e, definice(v, bloky, e.nazev, m, a))); } }
  for (const [n, q] of v.bloky) { if (cizi(q) || VLASTNI.test(n) || papir.has(n) && !uzite.has(n) || !q.prvky.some(srafa)) continue; bloky.set(n, { ...q, zm: true, puv: q.puv || q.prvky.map(e => e.z).filter(Boolean), prvky: q.prvky.map(e => srafa(e) ? hustota(e, b / a) : e) }); }
  return { bloky, stare, nove };
};

// ── výřez na listu: popisy a šrafy v něm mají být pro stejné měřítko, v jakém výřez kreslí ──
const meritkoVyrezu = (v, e) => round(e.vm / e.h * v.naMm() * 100) / 100;
// Pro jaké měřítko je prvek udělaný. 0 = měřítkem se neřídí. oblast(e) = měřítko oblasti v místě prvku, M = měřítko výkresu
const meritkoPrvku = (v, e, M, oblast) => {
  if (e.t === 'blok') { const w = meritkoBloku(e), o = (OS.mistnost && OS.mistnost(e) || OS.otvor && OS.otvor(e) || {}).m, z = OS.vyska && (OS.vyska(e) || OS.osaBlok(v, e)); if (w || o) return w || o; if (z) return z.k * v.naMm(); if (!maSrafu(v, e.nazev)) return 0; }
  else if (e.t !== 'kota' && e.t !== 'text' && !srafa(e)) return 0;
  return oblast(e) || M;
};
// → { m: měřítko výřezu, jina: [[měřítko, počet prvků]…] od nejčastějšího } nebo null, když všechno sedí
const kontrolaVyrezu = (v, vyrez, M, oblast = () => 0) => {
  const m = meritkoVyrezu(v, vyrez), c = Math.cos(vyrez.uhel || 0), s = Math.sin(vyrez.uhel || 0), k = vyrez.vm / vyrez.h, w = vyrez.w * k / 2, h = vyrez.vm / 2, P = new Map();
  for (const e of v.model.prvky) { const H = v.hladina(e.hl); if (e.skryty || !H.vid || vyrez.zmraz && vyrez.zmraz.has(e.hl)) continue; const x = meritkoPrvku(v, e, M, oblast); if (!x || abs(Math.log(x / m)) < .02) continue;
    const o = v.rozloz(e).o, d = [(o[0] + o[2]) / 2 - vyrez.stred[0], (o[1] + o[3]) / 2 - vyrez.stred[1]]; if (abs(d[0] * c - d[1] * s) > w || abs(d[0] * s + d[1] * c) > h) continue; const j = round(x * 100) / 100; P.set(j, (P.get(j) || 0) + 1); }
  return P.size ? { m, jina: [...P].sort((a, b) => b[1] - a[1]) } : null;
};
Object.assign(OS, { meritkoBloku, maSrafu, maMeritko, blokyDoMeritka, blokyNaMeritko, meritkoVyrezu, kontrolaVyrezu });
// ── podklad: cizí výkres jako jeden blok v barvě své hladiny; místo xrefu, nic se nepřipojuje ──
// Měřítko typů čar se mezi výkresy liší; poměr drží čárky stejně dlouhé. k = měřítko vložení, papir = jednotek na 1 mm papíru v cíli
const pomerCar = (z, v, k, papir) => z.ltscale / v.ltscale * (z.psltscale ? 1 : k / (v.psltscale ? papir : 1));
const podklad = (v, z, nazev, k = 1, papir = 1) => {
  const car = pomerCar(z, v, k, papir);
  const hotove = new Set(), dej = (n, baze, prvky) => { const s = v.bloky.get(n); v.bloky.set(n, { nazev: n, baze, prvky, ...(s ? { zm: true, puv: s.puv || s.prvky.map(e => e.z).filter(Boolean) } : {}) }); };
  const jdi = e => {
    const h = z.hladina(e.hl); if (e.hl !== '0' && !h.vid || e.skryty || e.sablona || e.t === 'vyrez' || e.t === 'bod') return []; if (e.t === 'kota') return (e.g || z.kresbaKoty(e)).flatMap(jdi);
    const n = OS.kopie(e), typ = e.typ && !/^by(layer|block)$/i.test(e.typ) ? e.typ : h.typ; for (const k of ['z', 'zr', 'hnd', 'g', 'spod', 'tag']) delete n[k]; Object.assign(n, Z0); delete n.typ;
    if (typ && !/^continuous$/i.test(typ) && z.typy.has(typ)) { n.typ = typ; n.mt = (e.mt || 1) * car; if (!v.typy.has(typ)) v.typy.set(typ, z.typy.get(typ)); } if (e.styl && !v.styly.has(e.styl) && z.styly.has(e.styl)) v.styly.set(e.styl, { ...z.styly.get(e.styl), h: undefined });
    if (e.t !== 'blok') return [n]; const b = z.bloky.get(e.nazev); if (!b) return []; n.nazev = `${nazev}$${e.nazev.replace(/^\*/, '')}`; n.at = []; if (!hotove.has(e.nazev)) { hotove.add(e.nazev); dej(n.nazev, b.baze, b.prvky.flatMap(jdi)); } return [n, ...(e.at || []).flatMap(jdi)];
  };
  const o = z.rozsah(z.model), s = v.bloky.get(nazev), prvky = z.model.prvky.flatMap(jdi); if (!o || !prvky.length) return null; dej(nazev, s ? s.baze : [o[0], o[1]], prvky); return { o, prvku: prvky.length };
};

Object.assign(OS, { mistnost, vytvorMistnost, upravMistnost, posunPopis, ramMistnosti, srovnejMistnost, uchopyMistnosti, magnety, prichyt, hodnotyBloku: hodnoty, stenyZMistnosti, tabulka, tabulkaMistnosti, schody, vytvorSchody, navrhSchodu, delkySchodu, STUPEN, znackyNaMeritko, pocatekSchodu, zatacka, rozvrhSchodu, uchopySchodu, KOSY_MIN, KNIHOVNA, plugin, prvkyBloku, cistyBlok, zKnihovny, zarizeni, upravZarizeni, uchopyZarizeni, podklad, pomerCar });
// ── změna měřítka výkresu ──
// Oblast měřítka: uzavřená čára na hladině „Měřítko 1_N“. Od nejmenší → [{ r: [x0, y0, x1, y1], m }]
const JE_OBLAST = /^Měřítko 1_([\d.]+)$/, oblastiMeritka = v => v.model.prvky.filter(e => e.t === 'cara' && e.uz && JE_OBLAST.test(e.hl)).map(e => ({ r: OS.ram(e.b), m: parseFloat(JE_OBLAST.exec(e.hl)[1]) })).filter(q => q.m > 0).sort((a, b) => (a.r[2] - a.r[0]) * (a.r[3] - a.r[1]) - (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]));
const oblastVBode = (o, p) => (o.find(q => p[0] >= q.r[0] && p[0] <= q.r[2] && p[1] >= q.r[1] && p[1] <= q.r[3]) || { m: 0 }).m, stredPrvku = (v, e) => { const q = v.rozloz(e).o; return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; };
const prepoctiPopisy = (v, s, f) => s.map(e => { // kóty, texty a šrafy pro jiné měřítko; poloha zůstane
  const k = OS.kopie(e); if (e.t === 'srafa') { k.rady = OS.upravRady(e.rady, f); return k; } k.v = e.v * f; if (e.t === 'text') { if (e.sl) k.sl = e.sl * f; return k; }
  const S = v.stylKoty(e); k.kp = { ...(e.kp || {}), ...Object.fromEntries(['txt', 'asz', 'exo', 'exe', 'gap', 'dle'].map(w => [w, S[w] * f])) }; delete k.g;
  if (e.tp) { const O = v.osaKoty(e), m = [(O.A[0] + O.B[0]) / 2, (O.A[1] + O.B[1]) / 2], h = [-O.d[1], O.d[0]], z = (e.tp[0] - m[0]) * h[0] + (e.tp[1] - m[1]) * h[1]; k.tp = [e.tp[0] + h[0] * z * (f - 1), e.tp[1] + h[1] * z * (f - 1)]; } return k; });
const prvkyNaMeritko = (v, a, b, kde = (o => p => !oblastVBode(o, p))(oblastiMeritka(v))) => { // prvky modelu mimo oblasti měřítka přejdou z měřítka a na b: kóty, texty, šrafy, místnosti, značky oken a dveří, popis schodů, šipky LE, výškové kóty a značky os
  const f = b / a, ven = e => kde(stredPrvku(v, e)), stare = [], nove = [], blizko = m => m > 0 && abs(Math.log(m / a)) < .05;
  const Z = OS.znackyNaMeritko(v.model.prvky, a / v.naMm(), f, kde); stare.push(...Z.stare); nove.push(...Z.nove);
  const pop = v.model.prvky.filter(e => !Z.vzato.has(e) && (e.t === 'kota' || e.t === 'text' || e.t === 'srafa' && !e.maska && e.rady && e.rady.length) && ven(e)); stare.push(...pop); nove.push(...prepoctiPopisy(v, pop, f));
  for (const e of v.model.prvky) { if (e.t !== 'blok' || !ven(e)) continue; const mi = OS.mistnost(e), ot = OS.otvor(e), sch = OS.schody(e); let n = OS.znackaNaMeritko(v, e, a / v.naMm(), f);
    if (mi && blizko(mi.m)) n = OS.upravMistnost(v, e, { m: b });
    else if (ot && ot.m && blizko(ot.m)) n = OS.upravOtvor(v, e, { m: b, d: OS.vychoziZnacka({ ...ot, m: b }, ot.d < 0 ? -1 : 1) });
    else if (sch && e.at[0]) { n = OS.kopie(e); const q = n.at[0], d = q.v * (f - 1); q.p = [q.p[0] - sin(e.uhel) * d, q.p[1] + cos(e.uhel) * d]; q.v *= f; } // jen popis; kresba schodiště na měřítku nezávisí a starší schody se nesmí překreslit
    if (n) { for (const k of ['barva', 'tl', 'typ']) if (e[k] !== undefined) n[k] = e[k]; stare.push(e); nove.push(n); } }
  for (const e of v.model.prvky) if (e.t === 'cara' && (v.typy.get(v.vzhled(e).typ) || { vzor: [] }).vzor.some(q => q.tvar === 134) && ven(e)) { stare.push(e); nove.push({ ...OS.kopie(e), mt: (e.mt || 1) / f }); } // vlnovka izolace má skutečnou tloušťku, ta se s měřítkem nemění
  return [stare, nove]; };
// Celý výkres z měřítka a na b jako jeden krok zpět. nastav(m) řekne programu, jaké měřítko platí, par(starý, nový) dostane každou dvojici → počet přepočítaných prvků
const zmenMeritko = (v, a, b, nastav = m => { v.meritko = m; }, par = null) => { const O = oblastiMeritka(v), [s, n] = prvkyNaMeritko(v, a, b), B = blokyNaMeritko(v, a, b, e => O.length ? oblastVBode(O, stredPrvku(v, e)) : 0), b0 = v.bloky; s.push(...B.stare); n.push(...B.nove); if (par) s.forEach((e, i) => par(e, n[i])); v.zmen(v.model, s, n); const k = v.zpetne.pop(); v.zapis({ u: () => { k.u(); v.bloky = b0; v.zahod(); nastav(a); }, d: () => { k.d(); v.bloky = B.bloky; v.zahod(); nastav(b); }, list: v.model }); return s.length; };
Object.assign(OS, { oblastiMeritka, prepoctiPopisy, prvkyNaMeritko, zmenMeritko });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
