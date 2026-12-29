// Kóty navázané na prvky. Kóta v DXF nese jen dva měřené body, o oknu ani stěně neví. Proto se při každé změně výkresu
// podíváme, na čem její body ležely, a posuneme je s tím prvkem. Změnit cizí kótu je horší než ji nechat starou: jakmile je v měřeném
// bodě ještě něco, co se nehnulo stejně, kótu necháme být a označíme. Kóta s varováním se sama nemění, dokud ji neopraví uživatel.
// Volá se z Vykres.zmen. Pouhé otevření výkresu nic nezmění.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS, { M, kopie, vzd } = OS, { abs, max, min, hypot, cos, sin } = Math;
const POZOR = 'OS-KOTA-POZOR', HL = 'Kontrola kót', Z0 = { hl: '0', barva: 0 };
const DUVODY = {
  rucne: 'Číslo je napsané ručně a měřený prvek se změnil.', podtext: 'Text pod kótou je napsaný ručně a výška nebo parapet otvoru se změnily.', smazano: 'Měřený prvek je smazaný.',
  nejasne: 'V měřeném bodě je víc prvků a změnil se jen některý.', tvar: 'Měřený prvek má jiný tvar, nový bod nejde určit.', prohozeni: 'Prvek se posunul až za druhý konec kóty.',
  napric: 'Prvek se posunul napříč a kóta ho už neměří.', volna: 'Bod kóty neleží na prvku, který se změnil, jen v jeho prodloužení.', zamek: 'Hladina kóty je zamčená.', list: 'Kóta je na listu a s modelem se nepřepočítá.'
};
const jeZnacka = e => e.t === 'blok' && e.nazev === POZOR, bokem = e => /^(kota|text|srafa|vyrez|obraz)$/.test(e.t) || e.t === 'blok' && (/^(Podklad |OS-PRIPOMINKA$|OS-KOTA-POZOR$|OS-TABMIST-|OS_ROZPISKA)/.test(e.nazev) || e.dim); // co kótu nedrží

// ── na čem bod kóty leží ──
// Otvor: svislice ostění (w), zárubně (z), zubu (u), přesahu zateplení (i) a pevného dílu dveří (b = líc sloupku u průchodu, c = jeho druhý líc, r = rám u ostění) v mm od středu. Okraj platí přes celou stěnu i zateplení, i když tam čára není.
const mezeOtvoru = o => { const w = o.s / 2, r = { osa: 0, wL: -w, wP: w }, dvoje = (k, x) => { r[k + 'L'] = -x; r[k + 'P'] = x; }; if (o.druh === 'DVERE' && o.typ !== 'O' && +o.zub > 0) { dvoje('z', w + 50); dvoje('u', w + 50 + +o.zub); } if (o.iz && o.pi) dvoje('i', w - min(o.pi, w - 50));
  for (const [k, z, d] of [['L', -1, o.bl], ['P', 1, o.bp]]) if (d) { r['b' + k] = z * (w - d); r['c' + k] = z * (w - d + 50); if (!r.zL) r['r' + k] = z * (w - 50); } return r; };
// Osy otvoru ve výkresu: c podél stěny, n napříč na stranu +y bloku, křídlo je na straně n × S
const osyOtvoru = (e, o) => { const x = e.sx < 0 ? -1 : 1, y = e.sy < 0 ? -1 : 1; return { c: [cos(e.uhel) * x, sin(e.uhel) * x], n: [-sin(e.uhel) * y, cos(e.uhel) * y], S: o.smer === 'N' ? -1 : 1 }; }, krat = (a, b) => a[0] * b[0] + a[1] * b[1], DRUHA = { L: 'P', P: 'L' };
const prostyOtvor = e => abs(abs(e.sx) - 1) < 1e-9 && abs(abs(e.sy) - 1) < 1e-9 ? OS.otvor(e) : null;
const usek = (a, b, q) => { const l = vzd(a, b), t = l ? ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (l * l) : 0, k = max(0, min(1, t)); return { l, t, d: hypot(q[0] - a[0] - (b[0] - a[0]) * k, q[1] - a[1] - (b[1] - a[1]) * k), p: hypot(q[0] - a[0] - (b[0] - a[0]) * t, q[1] - a[1] - (b[1] - a[1]) * t) }; };
const kolmo = (a, b, d, l) => abs((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]) < .01 * l, hrany = r => r.g.filter(g => g.k === 'cara' && g.b.length > 1);
// Místa prvku, na kterých bod q leží. sila 2 = hrana kolmo na kótu (tu kóta měří), 1 = konec nebo střed. dal = dosah v prodloužení hrany.
const mista = (v, e, q, d, tol, dal = 0) => {
  if (bokem(e)) return []; const U = 1 / v.naMm(), o = e.t === 'blok' && prostyOtvor(e), r = [];
  if (o) {
    const { c, n } = osyOtvoru(e, o), w = [q[0] - e.p[0], q[1] - e.p[1]], x = krat(w, c) / U, y = krat(w, n) / U, cd = abs(krat(c, d)), pul = o.t / 2, iz = o.iz || 0, vule = (tol + dal) / U;
    if (cd < .001 || y > pul + (o.izs === 'B' ? 0 : iz) + vule || y < -pul - (o.izs === 'B' ? iz : 0) - vule) return []; // zateplení je jen na jedné straně stěny
    for (const [k, m] of Object.entries(mezeOtvoru(o))) if (abs(x - m) * U < tol) r.push({ k, y, o, sila: 2, sikma: cd < .999 }); return r;
  }
  const R = v.rozloz(e), m = tol + dal, S = e.t === 'blok' && !/^OS-OSA-/.test(e.nazev) ? 1 : 2; // vybavení a místnost u stěny kótu stěně nevezmou
  if (q[0] < R.o[0] - m || q[0] > R.o[2] + m || q[1] < R.o[1] - m || q[1] > R.o[3] + m) return [];
  hrany(R).forEach((g, i) => { for (let j = 0; j < g.b.length - (g.uz ? 0 : 1); j++) { const a = g.b[j], b = g.b[(j + 1) % g.b.length], u = usek(a, b, q); if (u.l > tol && kolmo(a, b, d, u.l) && (dal ? u.p < tol && u.d <= dal : u.d < tol)) r.push({ i, j, sila: S }); } });
  if (!dal) R.chyt.forEach((c, i) => { if (c[2] !== 'střed' && vzd(c, q) < tol) r.push({ i, bod: true, sila: 1 }); }); return r;
};
// Kam se to místo dostalo na změněném prvku; null = nejde poznat
const cil = (v, e, n, m, q, d) => {
  if (m.k) { // otočený nebo zrcadlený otvor má levou stranu bloku vpravo; kóta drží stranu, na které ležela ve výkresu
    const o = prostyOtvor(n); if (!o) return null; const E = osyOtvoru(e, m.o), F = osyOtvoru(n, o), z = mezeOtvoru(o), U = 1 / v.naMm(), pp = krat(E.c, F.c) < 0, y = krat(E.n, F.n) < 0 ? -m.y : m.y, k = m.k === 'osa' || !pp ? m.k : m.k[0] + DRUHA[m.k[1]];
    if (/^[zu]/.test(m.k) && krat(E.n, F.n) * E.S * F.S < 0) return null; // zub přešel na druhý líc stěny, šířka na tomhle líci je jiná
    const x = z[k] ?? (/^[zui]/.test(k) || k[0] === 'b' && !pp ? z['w' + k[1]] : undefined); return x === undefined || !m.sikma && abs(krat(F.c, d)) < .999 ? null : [n.p[0] + (F.c[0] * x + F.n[0] * y) * U, n.p[1] + (F.c[1] * x + F.n[1] * y) * U]; }
  const A = v.rozloz(e), B = v.rozloz(n); if (m.bod) return A.chyt.length === B.chyt.length && A.chyt[m.i][2] === B.chyt[m.i][2] ? [B.chyt[m.i][0], B.chyt[m.i][1]] : null;
  const g = hrany(A), h = hrany(B); if (g.length !== h.length || g[m.i].b.length !== h[m.i].b.length) return null; const a = h[m.i].b[m.j], b = h[m.i].b[(m.j + 1) % h[m.i].b.length], a0 = g[m.i].b[m.j], b0 = g[m.i].b[(m.j + 1) % g[m.i].b.length]; if (!kolmo(a, b, d, vzd(a, b))) return null;
  if (vzd([a[0] - a0[0], a[1] - a0[1]], [b[0] - b0[0], b[1] - b0[1]]) < 1e-6) return [q[0] + a[0] - a0[0], q[1] + a[1] - a0[1]]; // celá hrana se posunula
  const s = (a[0] - q[0]) * d[0] + (a[1] - q[1]) * d[1]; return [q[0] + d[0] * s, q[1] + d[1] * s]; // hrana je jen delší nebo kratší: platí její poloha ve směru kóty
};

// Bod na ostění otvoru, který je teď napříč užší (bez zateplení, tenčí): nejbližší místo na stejné svislici.
const naLic = (v, n, q, d, tol) => { const o = prostyOtvor(n); if (!o) return null; const F = osyOtvoru(n, o), U = 1 / v.naMm(), y = krat([q[0] - n.p[0], q[1] - n.p[1]], F.n) / U, pul = o.t / 2, iz = o.iz || 0, z = max(-pul - (o.izs === 'B' ? iz : 0), min(pul + (o.izs === 'B' ? 0 : iz), y)) - y, w = [q[0] + F.n[0] * z * U, q[1] + F.n[1] * z * U];
  return abs(krat(F.c, d)) > .999 && mista(v, n, w, d, tol).some(m => m.k && m.k !== 'osa') ? w : null; };

// ── varování ve výkresu: blok na hladině, která se netiskne. Kterou kótu hlídá, říkají polohy atributů A, B a P (kótovací čára), takže vazba přežije posun i uložení ──
const atribut = (tag, s, p, k, styl = 'Standard') => ({ t: 'text', tag, s, p, v: 2.5 * k, uhel: 0, zar: 0, svis: 0, styl, ...Z0, tl: -2, skryty: true });
const zalozZnacky = v => { // hladina a blok varování; patří do kroku historie, ať po Zpět nic nezůstane
  const h = !v.hladiny.has(HL) && { nazev: HL, barva: 30, tl: .35, typ: 'Continuous', vid: true, zamek: false, tisk: false, zm: true }, b = !v.bloky.has(POZOR) && { nazev: POZOR, baze: [0, 0], prvky: [{ t: 'cara', b: [[-3, 0], [3, 0], [0, 5.2]], uz: true, ...Z0, tl: .35 }, { t: 'cara', b: [[0, 3.6], [0, 1.7]], uz: false, ...Z0, tl: .5 }, { t: 'cara', b: [[0, 1], [0, .7]], uz: false, ...Z0, tl: .5 }, ...[['DUVOD', 'Proč kóta nesedí'], ['A', 'Měřený bod'], ['B', 'Měřený bod'], ['P', 'Kótovací čára']].map(([tag, vyzva]) => ({ ...atribut(tag, '', [0, 0], 1), sablona: true, vyzva }))] };
  return h || b ? { d() { if (h) v.hladiny.set(HL, h); if (b) v.bloky.set(POZOR, b); }, u() { if (h) v.hladiny.delete(HL); if (b) v.bloky.delete(POZOR); } } : null;
};
const znacka = (p, k, duvod, a, b, styl, drzi = ['A', 'B']) => ({ t: 'blok', nazev: POZOR, hl: HL, p, sx: k, sy: k, uhel: 0, at: [atribut('DUVOD', duvod, p, k, styl), atribut('A', drzi[0], [...a], k, styl), atribut('B', drzi[1], [...b], k, styl)] });
const vytvorZnacku = (v, e, duvod, drzi) => { // drzi: konec, který ležel na otvoru, má místo jména konce druh toho místa
  const k = v.stylKoty(e).txt / 2.5 || 1, { d } = v.osaKoty(e), T = v.stredTextu(e), s = d[0] < -1e-9 || abs(d[0]) <= 1e-9 && d[1] < 0 ? -1 : 1, n = [-d[1] * s, d[0] * s], p = [T[0] + n[0] * 5 * k, T[1] + n[1] * 5 * k];
  const z = znacka(p, k, DUVODY[duvod], e.a, e.b, e.styl, drzi); z.at.push(atribut('P', 'P', [...e.p], k, e.styl)); return z;
};
const konce = z => { const b = k => (z.at || []).find(a => a.tag === k); return b('A') && b('B') ? [b('A').p, b('B').p] : null; }, drziZnacky = z => ['A', 'B'].map(k => ((z.at || []).find(a => a.tag === k) || {}).s || k), textZnacky = z => ((z.at || []).find(a => a.tag === 'DUVOD') || {}).s || '';
// Dvě kóty mohou měřit stejné body a lišit se jen polohou kótovací čáry. P po uložení leží na čáře jinde, proto se porovnává jen vzdálenost napříč.
const patri = (v, z, e) => { const k = konce(z), t = 1 / v.naMm(); if (!k || vzd(k[0], e.a) >= t || vzd(k[1], e.b) >= t) return false; const P = z.at.find(a => a.tag === 'P'), { d } = v.osaKoty(e); return !P || abs((e.p[1] - P.p[1]) * d[0] - (e.p[0] - P.p[0]) * d[1]) < t; };
const parujZnacky = (v, prvky) => { const m = new Map(), z = prvky.filter(jeZnacka), maji = new Set(); if (!z.length) return m; const koty = prvky.filter(e => e.t === 'kota'); for (const q of z) { const e = koty.find(k => !maji.has(k) && patri(v, q, k)); if (e) { m.set(q, e); maji.add(e); } } return m; }; // každá značka hlídá jednu kótu
const varovaniKoty = (v, prvky, e) => { if (e.t !== 'kota' || !prvky.some(q => jeZnacka(q) && patri(v, q, e))) return null; for (const [z, k] of parujZnacky(v, prvky)) if (k === e) return { znacka: z, duvod: textZnacky(z) }; return null; };
const vsechnaVarovani = v => v.listy.flatMap(l => [...parujZnacky(v, l.prvky)].map(([znacka, kota]) => ({ l, znacka, duvod: textZnacky(znacka), kota })));

// Měří kóta oběma konci celý otvor, nebo průchod vedle pevného dílu? Potom má pod čarou jeho výšku a parapet.
const strany = (v, s, q, d, tol) => mista(v, s, q, d, tol).filter(m => !m.sikma && /[LP]$/.test(m.k || '')).flatMap(m => m.k[0] === 'w' && (m.o.bl || m.o.bp) && !m.o[m.k === 'wL' ? 'bl' : 'bp'] ? [m.k, 'b' + m.k[1]] : [m.k]);
const celyOtvor = (v, s, e, d, tol) => { const b = strany(v, s, e.b, d, tol); return strany(v, s, e.a, d, tol).some(x => b.includes(x[0] + DRUHA[x[1]])); };
// Průchod měřený od sloupku k ostění: když u toho ostění přibude druhý pevný díl, nejde poznat, jestli má kóta končit u něj, nebo u ostění
const pribylDil = (v, s, n, e, d, tol) => { const o = prostyOtvor(s), p = o && prostyOtvor(n); if (!p || !o.bl === !o.bp || !celyOtvor(v, s, e, d, tol)) return false; const k = o.bl ? 'P' : 'L'; return ![e.a, e.b].some(q => strany(v, s, q, d, tol).includes('w' + DRUHA[k])) && !!p[(krat(osyOtvoru(s, o).c, osyOtvoru(n, p).c) < 0 ? DRUHA[k] : k) === 'L' ? 'bl' : 'bp']; };
// Na kterém místě otvoru bod leží: 'otvor' = ostění, 'osa' = střed, null = na žádném otvoru
const naOtvoru = (v, prvky, q, d, tol) => { let r = null; for (const x of prvky) if (x.t === 'blok') for (const m of mista(v, x, q, d, tol)) if (m.k) { if (m.k !== 'osa') return 'otvor'; r = 'osa'; } return r; };
// Sedí kóta? Oba konce na něčem leží a čísla odpovídají. Jen potom varování zmizí samo. Konec, který ležel na otvoru, musí zase podpírat otvor, úsečka na jeho místě nestačí.
const sedi = (v, prvky, e, tol, drzi = ['A', 'B']) => {
  const { d } = v.osaKoty(e), c = (e.text || '<>').split('\\X'), na = q => prvky.some(x => mista(v, x, q, d, tol).some(m => !m.sikma)); if (!na(e.a) || !na(e.b) || [e.a, e.b].some((q, i) => drzi[i].length > 1 && naOtvoru(v, prvky, q, d, tol) !== drzi[i]) || !c[0].includes('<>') && c[0].trim() !== v.textKoty({ ...e, text: '<>' })[0]) return false;
  if (!/\d/.test(c[1] || '')) return true; const o = prvky.filter(x => x.t === 'blok' && prostyOtvor(x) && celyOtvor(v, x, e, d, tol)); return o.length > 0 && o.every(x => c[1].trim() === OS.vyskaOtvoru(OS.otvor(x)));
};

// ── přepočet ──
// Rozdělí prvky k bodům, u kterých leží, ať se u každé kóty neprochází celý výkres. Vrací bod → položky z okolí; pro bod mimo seznam všechny.
const okoliBodu = (v, body, polozky, prvek, dal) => {
  const U = 1 / v.naMm(), o = OS.ram(body), n = max(1, Math.ceil(Math.sqrt(body.length))), kx = n / max(o[2] - o[0], U), ky = n / max(o[3] - o[1], U), cx = x => max(0, min(n - 1, Math.floor((x - o[0]) * kx))), cy = y => max(0, min(n - 1, Math.floor((y - o[1]) * ky))), sit = new Map(), r = new Map(body.map(q => [q, []]));
  for (const q of body) { const c = cx(q[0]) * n + cy(q[1]); if (!sit.has(c)) sit.set(c, []); sit.get(c).push(q); }
  for (const p of polozky) { const e = prvek(p), R = v.rozloz(e).o, m = dal + (e.t === 'blok' && OS.otvor(e) ? 1000 * U : 0), [x0, y0, x1, y1] = [R[0] - m, R[1] - m, R[2] + m, R[3] + m]; if (!(x0 <= o[2] && x1 >= o[0] && y0 <= o[3] && y1 >= o[1])) continue;
    for (let i = cx(x0); i <= cx(x1); i++) for (let j = cy(y0); j <= cy(y1); j++) for (const q of sit.get(i * n + j) || []) if (q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1) r.get(q).push(p); }
  return q => r.get(q) || polozky;
};
const dvojice = (smaz, pridej) => { // starý prvek → nový; když to není jisté, žádná dvojice
  const m = new Map(), puv = new Map(pridej.filter(q => q.puvodni).map(q => [q.puvodni, q])), sedi = (a, b) => a && b && a.t === b.t && !(a.hnd && b.hnd && a.hnd !== b.hnd) && !(a.hnd && !b.hnd && a.t !== 'blok') && (a.t !== 'blok' || (OS.otvor(a) || {}).druh === (OS.otvor(b) || {}).druh);
  if (smaz.some(e => e.hnd && puv.has(e.hnd))) { for (const e of smaz) { const n = e.hnd && puv.get(e.hnd); if (n && n.t === e.t) m.set(e, n); } } else if (smaz.length === pridej.length) smaz.forEach((e, i) => { if (sedi(e, pridej[i])) m.set(e, pridej[i]); }); return m;
};
const stejnaKota = (a, b) => vzd(a.a, b.a) < 1e-6 && vzd(a.b, b.b) < 1e-6 && (a.text || '') === (b.text || ''), delka = (v, e) => { const { d } = v.osaKoty(e); return (e.b[0] - e.a[0]) * d[0] + (e.b[1] - e.a[1]) * d[1]; };
// Vrátí { po, dalsi: [{ list, po }] } nebo null, když se kóty nemění. Co se stalo, připíše do v.koty = { zmenene: [[stará, nová]], pozor: [{ kota, duvod, list }] }.
const navazKoty = (v, list, pred, smaz, pridej, po, navic = []) => { // navic: další dvojice stará → nová, které přibyly přepočtem místností
  const U = 1 / v.naMm(), tol = U, eps = .01 * U, znackyPred = pred.filter(jeZnacka), listy = list.model ? v.listy.filter(l => !l.model && l.prvky.some(e => e.t === 'kota') && l.prvky.some(e => e.t === 'vyrez')) : []; if (!smaz.length && !znackyPred.length || !po.some(e => e.t === 'kota') && !znackyPred.length && !listy.length) return null;
  const dv = new Map([...dvojice(smaz, pridej), ...navic]), pryc = smaz.filter(e => !dv.has(e) && !bokem(e)), zmen = [...dv].filter(([e]) => !bokem(e)), noveZ = new Set(zmen.map(q => q[1])), stoji = po.filter(e => !noveZ.has(e) && !bokem(e)), zpet = new Map([...dv].map(([a, b]) => [b, a])), nahrad = new Map(), pozor = new Map(), novych = new Set(pridej), info = v.koty || (v.koty = { zmenene: [], pozor: [] });
  const body = zmen.length || pryc.length ? po.filter(e => e.t === 'kota').flatMap(e => [e.a, e.b]) : [], blizko = (s, prvek, dal) => body.length ? okoliBodu(v, body, s, prvek, dal) : () => s;
  const uZmen = blizko(zmen, q => q[0], 1001 * U), uNovych = blizko(zmen, q => q[1], 2 * tol), uPryc = blizko(pryc, e => e, 2 * tol); let uStoji = q => (uStoji = blizko(stoji, e => e, 2 * tol))(q); // stojící prvky jsou potřeba, jen když se něco u kóty hnulo
  const sila = m => m.reduce((s, x) => max(s, x.sila), 0);
  const vysky = new Set(zmen.filter(([s, n]) => { const o = OS.otvor(s), p = o && OS.otvor(n); return p && OS.vyskaOtvoru(o) !== OS.vyskaOtvoru(p); })); // otvory, u kterých se změnil údaj pod čarou
  const jine = (q, d, T, e) => uStoji(q).some(x => mista(v, x, q, d, T).length) || uZmen(q).some(([x]) => x !== e && mista(v, x, q, d, T).length); // drží bod ještě něco jiného než prvek e?
  // Co se stalo s jedním bodem kóty: { al, kol: posun podél a napříč, op: bod by na prvku přestal ležet, pochyb } | { duvod } | null = beze změny
  const bod = (q, d, T = tol) => {
    const N = [-d[1], d[0]], posun = (e, n, m) => { const c = cil(v, e, n, m, q, d); if (!c) return { hne: true, neni: true, tvar: /^[zu]/.test(m.k || '') }; const w = [c[0] - q[0], c[1] - q[1]], al = w[0] * d[0] + w[1] * d[1], kol = w[0] * N[0] + w[1] * N[1]; // Bod, který na otvoru ležel přesně, na něm musí přesně zůstat. Na samé hraně tolerance by se teď zdálo, že drží, a příští změna by ho nechala viset.
      const mimo = p => !mista(v, n, p, d, T).length || !!m.k && !!mista(v, e, q, d, .6 * T).length && !mista(v, n, p, d, .6 * T).length; if (m.sikma) return { hne: hypot(al, kol) > eps || mimo(c), neni: true };
      const op = mimo([q[0] + d[0] * al, q[1] + d[1] * al]);
      const l = op && m.k && abs(al) <= eps && abs(kol) <= eps ? naLic(v, n, q, d, T) : null; // otvor zůstal na místě, jen je napříč užší
      return { al, kol, op, hne: abs(al) > eps || op, ...(l ? { lic: krat([l[0] - q[0], l[1] - q[1]], N) } : {}) }; };
    const h = []; for (const [e, n] of uZmen(q)) { const M0 = mista(v, e, q, d, T), s = sila(M0); for (const m of M0) if (m.sila === s) h.push({ sila: s, otvor: !!m.k, ...posun(e, n, m) }); } // u jednoho prvku rozhoduje jeho hrana, ne konec
    const hne = h.filter(x => x.hne), stoji = h.filter(x => !x.hne); let drzi = null; const opora = () => drzi ?? (drzi = max(sila(stoji), uStoji(q).reduce((s, e) => max(s, sila(mista(v, e, q, d, T))), 0)));
    if (hne.length) {
      if (hne.some(x => x.otvor && x.op) && opora()) return { duvod: 'nejasne' }; // otvor bod opustil a zůstalo tam něco jiného: to není důkaz, že kóta pořád sedí
      if (opora()) return hne.every(x => !x.neni && abs(x.al) <= eps) ? null : opora() > sila(hne) ? { al: 0, kol: 0, pochyb: true } : { duvod: 'nejasne' };
      if (hne.some(x => x.tvar)) return { duvod: 'tvar' }; if (hne.some(x => x.neni)) return uNovych(q).some(([, n]) => mista(v, n, q, d, T).length) ? null : { duvod: 'tvar' };
      return hne.some(x => abs(x.al - hne[0].al) > eps || abs(x.kol - hne[0].kol) > eps || abs((x.lic || 0) - (hne[0].lic || 0)) > eps) ? { duvod: 'nejasne' } : hne[0];
    }
    if (h.length) return stoji.every(x => abs(x.kol - h[0].kol) <= eps) && !uStoji(q).some(e => mista(v, e, q, d, T).length) ? h[0] : null; // hnul se jen napříč a bod na něm pořád leží
    const pry = uPryc(q).filter(e => mista(v, e, q, d, T).length), byl = naOtvoru(v, pry, q, d, T); if (byl && naOtvoru(v, [...uStoji(q), ...uNovych(q).map(w => w[1])], q, d, T) !== byl) return { duvod: 'smazano' };
    if (pry.length) return opora() || uNovych(q).some(([, n]) => mista(v, n, q, d, T).length) ? null : { duvod: 'smazano' };
    for (const [e, n] of uZmen(q)) for (const m of mista(v, e, q, d, T, 1000 * U)) { const x = posun(e, n, m); if (!(x.neni ? x.hne : abs(x.al) > eps || !mista(v, n, q, d, T, 1000 * U).length)) continue; return opora() ? null : { duvod: 'volna' }; }
    return null;
  };
  // Otvor na místě, jen napříč užší: konec kóty smí na jeho nový líc, když se číslo nezmění a oba konce drží právě jedna jasná opora. Při pochybnosti null.
  const naUzsi = (e, x, y, d, N) => {
    const n = {}; for (const [k, z] of [['a', x], ['b', y]]) { if (abs(z.al) > eps || abs(z.kol) > eps || z.pochyb || z.op && z.lic === undefined) return null; const w = z.lic || 0; n[k] = [e[k][0] + N[0] * w, e[k][1] + N[1] * w]; const drzi = po.filter(p => mista(v, p, n[k], d, tol).length); if (!drzi.length || z.lic !== undefined && (drzi.length > 1 || !noveZ.has(drzi[0]))) return null; }
    const m = { ...e, ...n }; return abs(delka(v, m) - delka(v, e)) <= eps && abs(sin(v.osaKoty(m).u - v.osaKoty(e).u)) < 1e-9 && v.textKoty(m).join() === v.textKoty(e).join() ? n : null;
  };
  // kóty, které už varování mají: samy se nemění, důvod by se tím ztratil
  const hlidane = znackyPred.length ? [...parujZnacky(v, pred)] : [], stojici = new Set(hlidane.map(([, k]) => k));
  if (zmen.length || pryc.length) for (const e of po) {
    if (e.t !== 'kota') continue; const stara = zpet.get(e); if (stara && !stejnaKota(stara, e) || !stara && novych.has(e)) continue; // kótu změnil ten, kdo mění výkres
    if (stojici.has(stara || e)) continue;
    const { d } = v.osaKoty(e), N = [-d[1], d[0]], A = bod(e.a, d), B = bod(e.b, d), nic = { al: 0, kol: 0 }, x = A || nic, y = B || nic, L0 = delka(v, e), n = kopie(e); let duvod = x.duvod || y.duvod || (uZmen(e.a).some(w => pribylDil(v, w[0], w[1], e, d, tol)) ? 'nejasne' : null);
    if (!duvod) { const L1 = L0 + y.al - x.al, op = x.op || y.op; // délka v původním směru, ať se pozná prohození i u šikmé kóty
      if (op && abs(x.kol - y.kol) > eps) duvod = 'napric'; else if (x.pochyb && abs(y.al) > eps || y.pochyb && abs(x.al) > eps) duvod = 'nejasne'; else if (L0 * L1 <= 0 || abs(L1) < tol) duvod = 'prohozeni'; else if (abs(L1 - L0) > eps && e.text && !e.text.includes('<>')) duvod = 'rucne';
      for (const [k, z] of [['a', x], ['b', y]]) n[k] = [e[k][0] + d[0] * z.al + (op ? N[0] * z.kol : 0), e[k][1] + d[1] * z.al + (op ? N[1] * z.kol : 0)];
      const uzsi = !duvod && (x.lic !== undefined || y.lic !== undefined) && naUzsi(e, x, y, d, N);
      if (uzsi) Object.assign(n, uzsi); else if (op && !duvod && [[n.a, x], [n.b, y]].some(([q]) => !zmen.some(([, w]) => mista(v, w, q, d, tol).length))) duvod = 'napric'; }
    // text pod čarou: výška a parapet otvoru, který kóta měří celý. Přepíše se, jen když je vazba jistá a dosud seděl.
    if (e.text && !duvod && vysky.size) for (const w of uZmen(e.a)) { if (!vysky.has(w)) continue; const c = e.text.split('\\X'), s = w[0]; if (!/\d/.test(c[1] || '') || !celyOtvor(v, s, e, d, tol)) continue; if (c[1].trim() !== OS.vyskaOtvoru(OS.otvor(s)) || jine(e.a, d, tol, s) || jine(e.b, d, tol, s)) duvod = 'podtext'; else n.text = [c[0], OS.vyskaOtvoru(OS.otvor(w[1])), ...c.slice(2)].join('\\X'); }
    if (!duvod && /\d/.test((e.text || '').split('\\X')[1] || '')) { const pry = uPryc(e.a).some(w => OS.otvor(w) && celyOtvor(v, w, e, d, tol)); if (pry && !uStoji(e.a).some(w => { const o = OS.otvor(w); return o && OS.vyskaOtvoru(o) === e.text.split('\\X')[1].trim() && celyOtvor(v, w, e, d, tol); })) duvod = 'smazano'; } // okno nahradilo jiné
    if (!duvod && vzd(n.a, e.a) <= eps && vzd(n.b, e.b) <= eps && n.text === e.text) continue; if (!duvod && v.hladina(e.hl).zamek) duvod = 'zamek';
    if (duvod) { const na = q => [...uStoji(q), ...uPryc(q), ...uZmen(q).map(w => w[0])]; pozor.set(e, [duvod, [e.a, e.b].map((q, i) => naOtvoru(v, na(q), q, d, tol) || 'AB'[i])]); continue; }
    delete n.g; if (e.tp) { const s = (x.al + y.al) / 2; n.tp = [e.tp[0] + d[0] * s, e.tp[1] + d[1] * s]; } if (e.puvodni) n.puvodni = e.puvodni; nahrad.set(e, n); const i = pridej.indexOf(e); if (i >= 0) pridej[i] = n; info.zmenene.push([stara || e, n]);
  }
  // značky, které už ve výkresu jsou: s posunutou kótou se posunou, zmizí s ní, nebo když ji uživatel opravil a teď opravdu sedí
  const zPryc = new Set(), zNove = [];
  for (const [z, k] of hlidane) {
    const ted = dv.get(z) || z, n = dv.get(k) || k, t = textZnacky(z); if (!po.includes(ted)) continue; if (!po.includes(n)) { zPryc.add(ted); continue; }
    const zmenil = (n.text || '') !== (k.text || '') || abs(delka(v, n) - delka(v, k)) > eps; if ((zmenil && t !== DUVODY.list || t === DUVODY.smazano) && sedi(v, po, n, tol, drziZnacky(z))) zPryc.add(ted);
    else if (!patri(v, ted, n)) { zPryc.add(ted); zNove.push(vytvorZnacku(v, n, Object.keys(DUVODY).find(q => DUVODY[q] === t) || 'tvar', drziZnacky(z))); }
  }
  const maji = pozor.size ? new Set(parujZnacky(v, po.filter(e => !zPryc.has(e))).values()) : null; for (const [e, [duvod, drzi]] of pozor) { if (maji.has(e)) continue; zNove.push(vytvorZnacku(v, e, duvod, drzi)); info.pozor.push({ kota: e, duvod: DUVODY[duvod], list }); }
  // kóty na listech, které měří model přes výřez
  const dalsi = []; if (zmen.length || pryc.length) for (const l of listy) { const nz = []; for (const e of l.prvky) if (e.t === 'kota' && !varovaniKoty(v, l.prvky, e)) for (const w of l.prvky) {
    if (w.t !== 'vyrez') continue; const k = w.vm / w.h, c = cos(w.uhel || 0), s = sin(w.uhel || 0), T = max(tol, .2 * k), dn = v.osaKoty(e).d, dm = [c * dn[0] - s * dn[1], s * dn[0] + c * dn[1]], uvn = q => abs(q[0] - w.s[0]) < w.w / 2 && abs(q[1] - w.s[1]) < w.h / 2, na = ([x, y]) => [w.stred[0] + (c * (x - w.s[0]) - s * (y - w.s[1])) * k, w.stred[1] + (s * (x - w.s[0]) + c * (y - w.s[1])) * k];
    const m = uvn(e.a) && uvn(e.b) && /\d/.test((e.text || '').split('\\X')[1] || '') && { a: na(e.a), b: na(e.b) }; if ([e.a, e.b].some(q => { if (!uvn(q)) return false; const r = bod(na(q), dm, T); return r && (r.duvod || abs(r.al) > eps || r.op); }) || m && [...vysky].some(([s]) => celyOtvor(v, s, m, dm, T))) { nz.push(vytvorZnacku(v, e, 'list')); info.pozor.push({ kota: e, duvod: DUVODY.list, list: l }); break; } } if (nz.length) dalsi.push({ list: l, po: [...l.prvky, ...nz] }); }
  if (!nahrad.size && !zPryc.size && !zNove.length && !dalsi.length) return null;
  return { zaklad: zNove.length || dalsi.length ? zalozZnacky(v) : null, po: [...po.filter(e => !zPryc.has(e)).map(e => nahrad.get(e) || e), ...zNove], dalsi };
};
Object.assign(OS, { kontrola: { bokem, hrany, dvojice, jeZnacka, zalozZnacky, znacka, konce, textZnacky }, navazKoty, varovaniKoty, vsechnaVarovani, DUVODY_KOT: DUVODY, HLADINA_KONTROLY: HL });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
