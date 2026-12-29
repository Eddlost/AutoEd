// Obrazovka a příkazy. Příkaz je funkce, která si postupně řekne o body a prvky.
(function () {
'use strict';
const { M, Vykres, VZORY, radyVzoru, preved, kopie, ram, vzd, uvnitr, prusecik, kolmice, doUsecky, plocha, cislo, maticeVyrezu, rohy } = OS, { abs, max, min, round, hypot, atan2, cos, sin, PI } = Math;
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], el = (t, a = {}, ...d) => { const e = document.createElement(t); for (const k in a) k in e && k !== 'list' ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...d); return e; };
const platno = $('#platno'), vrch = $('#vrch'), X = platno.getContext('2d'), Y = vrch.getContext('2d'), stred = $('#stred'), prikaz = $('#prikaz');
let V, L, jmeno = 'Nový výkres', handle = null, W = 0, H = 0, D = 1, pohledy = new Map(), vyber = new Set(), hladina = '0', MER = 50, mys = [0, 0], uvnitrVyrezu = null, ceka = null, bezi = null, posledni = null, neulozeno = false, prekresli = true, sipka = true;
const prep = { ver: 2, chyt: true, orto: false, polar: true, tloustky: false, tma: true, body: { konec: true, střed: true, osa: true, kvadrant: true, průsečík: true, kolmo: true, vložení: false, nejbližší: false } }; let shift = false, srafaVzor = 'Železobeton', textVyska = 2.5;
try { const u = JSON.parse(localStorage.os_prep || '{}'); if (u.ver === 2) Object.assign(prep, u, { chyt: u.body ? u.chyt : true, body: { ...prep.body, ...u.body } }); } catch { /* nic */ }

// ── pohled: k = px na jednotku, x y = bod výkresu uprostřed ──
const P = () => uvnitrVyrezu ? pv() : pohledy.get(L), pv = () => { const p = pohledy.get(L), e = uvnitrVyrezu, k = e.h / e.vm; return { k: p.k * k, x: e.stred[0] + (p.x - e.s[0]) / k, y: e.stred[1] + (p.y - e.s[1]) / k }; };
const mat = p => [p.k, 0, 0, -p.k, W / 2 - p.x * p.k, H / 2 + p.y * p.k], naPx = q => { const p = P(); return [W / 2 + (q[0] - p.x) * p.k, H / 2 - (q[1] - p.y) * p.k]; }, naVykres = q => { const p = P(); return [p.x + (q[0] - W / 2) / p.k, p.y - (q[1] - H / 2) / p.k]; };
// Oblast měřítka: uzavřená čára na hladině „Měřítko 1_N“ (dvojtečka v názvu hladiny být nesmí). Uvnitř se čáry kreslí a popisy zakládají v tom měřítku, jinde platí „Měřítko výkresu“.
let drzPsani = null; // náhled, který zůstane vidět, když se píše text do výkresu (odkaz LE)
let oblK = null, tuV = null; const oblasti = () => { if (!oblK || oblK.v !== V || oblK.z !== V.verze) oblK = { v: V, z: V.verze, o: OS.oblastiMeritka(V) }; return oblK.o; };
const oblastV = p => { if (V && p) for (const q of oblasti()) if (p[0] >= q.r[0] && p[0] <= q.r[2] && p[1] >= q.r[1] && p[1] <= q.r[3]) return q.m; return 0; }, merT = () => L && (L.model || uvnitrVyrezu) && oblastV(tuV) || MER; // měřítko v místě kurzoru
// Měřítko popisů u prvku, jak s ním počítá kresba (šířka pásu hydroizolace a vlnovky). vr = výřez, přes který se na model díváš
const ltsK = (e, vr = uvnitrVyrezu) => !V.psltscale ? 1 : vr ? vr.vm / vr.h : !L.model ? 1 : (OS.meritkoBloku(e) || oblastE(e) || MER) / V.naMm();
const oblastE = e => { if (!oblasti().length) return 0; const q = V.rozloz(e).o; return oblastV([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]); }; // měřítko oblasti, ve které prvek leží; 0 = mimo
const ltsE = () => L.model && V.psltscale && (oblasti().length || L.prvky.some(OS.meritkoBloku)) ? (q, e) => (OS.meritkoBloku(e) || oblastV([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]) || MER) / V.naMm() : null; // typy čar v modelu: vlastní měřítko bloku, oblast, měřítko výkresu
const papir = () => L.k1 ? 1 : L.model ? merT() / V.naMm() : uvnitrVyrezu ? merT() / V.naMm() : 1; // kolik jednotek je 1 mm na papíře
const ukazVse = () => { const p = pohledy.get(L); let o = L.model ? V.rozsahPohledu(L) : [L.x, L.y, L.x + L.w, L.y + L.h]; if (!o) o = [0, 0, 297 * papir(), 210 * papir()]; p.k = min(W / max(1e-9, o[2] - o[0]), H / max(1e-9, o[3] - o[1])) * .9; p.x = (o[0] + o[2]) / 2; p.y = (o[1] + o[3]) / 2; kresli(); };
const kresli = () => { prekresli = true; }, zmena = () => { if (lekce && V === cvicny && bezi) lekce.zmeny.add(bezi.n); neulozeno = true; if (dok) dok.zmen = (dok.zmen || 0) + 1; kresli(); panely(); zalohuj(); ohlasKoty(); };
// Kóty, které se posunuly s prvkem nebo přestaly sedět (vykres/koty.js). Počká na hlášku příkazu a řekne to až po ní.
const ohlasKoty = () => { const k = V.koty, m = V.mistnosti; if (!k && !m) return; V.koty = V.mistnosti = null; const z = k ? k.zmenene.length : 0, p = k ? k.pozor : [], zm = m ? m.zmenene.length : 0, pm = m ? m.pozor : [], tab = m ? m.tabulky.length : 0; if (!z && !p.length && !zm && !pm.length && !tab || V === cvicny) return; setTimeout(() => hlas([z ? `Přepočítané kóty: ${z}.` : '', zm ? `Přepočítané místnosti: ${zm}.` : '', tab ? 'Tabulka místností je obnovená.' : '', p.length ? `Pozor, nesedící kóty: ${p.length}. ${p[0].duvod}` : '', pm.length ? `Pozor, nejisté plochy: ${pm.length}. ${pm[0].duvod}` : '', p.length || pm.length ? 'Ve výkresu mají trojúhelník s vykřičníkem.' : ''].filter(Boolean).join(' '))); };

const PODKLAD = '#111922', tmavy = () => L && L.model && prep.tma;
const mrizka = p => { let k = Math.pow(10, Math.ceil(Math.log10(14 / p.k))); if (!prep.tma) return; for (const [r, b] of [[k, '#182330'], [k * 5, '#213141']]) { X.strokeStyle = b; X.lineWidth = 1; X.beginPath(); const x0 = p.x - W / 2 / p.k, y0 = p.y - H / 2 / p.k; for (let x = Math.ceil(x0 / r) * r; x < x0 + W / p.k; x += r) { const q = round((x - x0) * p.k) + .5; X.moveTo(q, 0); X.lineTo(q, H); } for (let y = Math.ceil(y0 / r) * r; y < y0 + H / p.k; y += r) { const q = round(H - (y - y0) * p.k) + .5; X.moveTo(0, q); X.lineTo(W, q); } X.stroke(); } };
const TONY = [[/obýv|kuch|jídel|kk/i, '#e0a13a'], [/pokoj|ložn|prac/i, '#4f9ee8'], [/koup|wc|toal|sprch/i, '#3fb7a6'], [/chod|zádv|hala|schod/i, '#9aa4ae'], [/tech|sklad|spíž|garáž|kotel/i, '#a685d8']], ton = e => { const n = (e.at || []).find(a => a.tag === 'NAZEV'); return (TONY.find(q => n && q[0].test(n.s)) || [0, '#8fae5d'])[1]; };
const tonuj = (C, prvky, m, a = .16) => { for (const e of prvky) if (OS.mistnost(e) && V.hladina(e.hl).vid) { const r = OS.ramMistnosti(V, e), A = M.bod(m, [r[0], r[3]]), B = M.bod(m, [r[2], r[1]]); C.globalAlpha = a; C.fillStyle = ton(e); C.fillRect(A[0], A[1], B[0] - A[0], B[1] - A[1]); C.globalAlpha = 1; } }; // jen na obrazovce, do PDF nejde
function snimek() {
  requestAnimationFrame(snimek); if (stojM && !stojPlati()) zavriStoj(); if (prehra && (prehra.V !== V || prehra.L !== L || V.zpetne.length !== prehra.z)) konecPrehry(); if (!prekresli || !V) { if (sipka || prehra) nadplocha(); sipka = false; return; } prekresli = false; sipka = false;
  const p = pohledy.get(L), m = mat(p); X.setTransform(D, 0, 0, D, 0, 0); X.clearRect(0, 0, W, H); X.lineCap = 'round'; X.lineJoin = 'round';
  const pero = new OS.Platno(X), o = { okno: [0, 0, W, H], tma: L.model && prep.tma, podklad: L.model && prep.tma ? PODKLAD : '#fff', tloustky: !L.model || prep.tloustky, tlk: L.model ? min(5, p.k * MER / V.naMm()) : p.k, lts: L.model && V.psltscale ? MER / V.naMm() : 1, ltsE: ltsE() };
  const bledne = ceka && ceka.skryj; if (bledne) o.vynech = bledne; else if (prehra) o.vynech = prehra.skryte;
  if (L.model) { mrizka(p); OS.kresli(V, L.prvky, pero, m, o); pero.ven(); tonuj(X, L.prvky, m, .13); }
  else { const a = M.bod(m, [L.x, L.y + L.h]); X.fillStyle = '#0003'; X.fillRect(a[0] + 3, a[1] + 3, L.w * p.k, L.h * p.k); X.fillStyle = '#fff'; X.fillRect(a[0], a[1], L.w * p.k, L.h * p.k); OS.kresliList(V, L, pero, m, o); znackyVyrezu(m); }
  if (bledne) { X.globalAlpha = .3; OS.kresli(V, bledne, pero, mat(P()), { ...o, vynech: null }); pero.ven(); X.globalAlpha = 1; }
  nadplocha();
}
// Přehrání: když agent vrátí výkres, nové prvky aktivního listu se ukážou po dávkách a kurzor ukazuje, kde se kreslí.
// Je to jen zobrazení. Data výkresu ani zpětné kroky se nemění. Klávesa nebo klik přehrání ukončí a ukáže vše.
let prehra = null;
const klicPrvku = (w, e) => e.t + '|' + e.hl + '|' + w.rozloz(e).o.map(x => x.toFixed(3)).join(',');
const konecPrehry = () => { if (!prehra) return; clearTimeout(prehra.cas); prehra = null; kresli(); sipka = true; };
const prehraj = stare => { konecPrehry(); if (!stare || !L) return 0; const byl = new Set(stare.prvky), pocet = new Map(); for (const e of stare.prvky) { const k = klicPrvku(stare.V, e); pocet.set(k, (pocet.get(k) || 0) + 1); }
  const nove = L.prvky.filter(e => { if (byl.has(e) || !viditelny(e)) return false; const k = klicPrvku(V, e), c = pocet.get(k); if (c) { pocet.set(k, c - 1); return false; } return true; }), n = nove.length; if (!n) return 0;
  const kroku = min(60, max(min(n, 6), Math.ceil(n / 30))), vel = Math.ceil(n / kroku), krok = min(300, 9000 / kroku), p = prehra = { V, L, z: V.zpetne.length, skryte: new Set(nove), davky: [], i: 0, kurzor: null, cil: null, posl: [], n };
  for (let i = 0; i < n; i += vel) p.davky.push(nove.slice(i, i + vel));
  const strD = d => { const r = ram(d.flatMap(e => { const o = V.rozloz(e).o; return [[o[0], o[1]], [o[2], o[3]]]; })); return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; };
  const dalsi = () => { if (prehra !== p) return; if (p.i >= p.davky.length) return konecPrehry(); const d = p.posl = p.davky[p.i++]; for (const e of d) p.skryte.delete(e); p.cil = strD(d); kresli(); p.cas = setTimeout(dalsi, krok); };
  p.kurzor = p.cil = strD(p.davky[0]); kresli(); p.cas = setTimeout(dalsi, 400); return n; };
const kresliPrehru = (pero, m, o) => { const p = prehra; if (!p || !p.cil) return; p.kurzor = [p.kurzor[0] + (p.cil[0] - p.kurzor[0]) * .3, p.kurzor[1] + (p.cil[1] - p.kurzor[1]) * .3];
  if (p.posl.length) { Y.globalAlpha = .55; OS.kresli(V, p.posl, pero, m, { ...o, barva: ZELENA, pridej: 1.5 }); pero.ven(); Y.globalAlpha = 1; }
  const [x, y] = naPx(p.kurzor); Y.setLineDash([]); Y.fillStyle = '#fff'; Y.strokeStyle = '#11161b'; Y.lineWidth = 1.5; Y.beginPath(); Y.moveTo(x, y); Y.lineTo(x, y + 18); Y.lineTo(x + 4.5, y + 13.5); Y.lineTo(x + 8, y + 21); Y.lineTo(x + 11, y + 19.5); Y.lineTo(x + 7.5, y + 12.5); Y.lineTo(x + 13, y + 12.5); Y.closePath(); Y.fill(); Y.stroke();
  Y.font = '11px system-ui,sans-serif'; const t = 'agent kreslí', w = Y.measureText(t).width + 10; Y.fillStyle = '#ff9d2e'; Y.fillRect(x + 14, y + 20, w, 17); Y.fillStyle = '#11161b'; Y.textBaseline = 'middle'; Y.fillText(t, x + 19, y + 29); Y.textBaseline = 'alphabetic'; };
for (const u of ['keydown', 'pointerdown']) addEventListener(u, konecPrehry, true);
// Nadplocha: výběr, úchopy, náhled příkazu, rozměry u kurzoru, kříž
const MODRA = '#3b82f6', ZELENA = '#3fae49'; let horky = null, dyn = { d: null, u: null, pole: 'd' }, sledovane = [], vodice = [], jednou = null;
const popisek = (t, x, y, stav) => { // rámeček s hodnotou: 'pise' = sem se píše, 'drzi' = zamčená, jinak jen údaj
  Y.font = '12px system-ui,sans-serif'; const w = Y.measureText(t).width + (stav === 'drzi' ? 24 : 12), x0 = round(max(4, min(W - w - 4, x - w / 2))), y0 = round(max(4, min(H - 24, y - 10))); // pole zůstane na obrazovce, i když je střed čáry mimo
  Y.fillStyle = stav === 'pise' ? '#fff' : '#a7adb3'; Y.strokeStyle = '#11161b'; Y.lineWidth = 1; Y.fillRect(x0, y0, w, 20); Y.strokeRect(x0 + .5, y0 + .5, w, 20);
  if (stav === 'pise') { Y.fillStyle = '#1d4f9e'; Y.fillRect(x0 + 4, y0 + 3, w - 8, 14); } Y.fillStyle = stav === 'pise' ? '#fff' : '#11161b'; Y.textBaseline = 'middle'; Y.fillText(t, x0 + 6, y0 + 10.5); if (stav === 'drzi') { Y.fillStyle = '#c77700'; Y.fillRect(x0 + w - 13, y0 + 9, 8, 6); Y.strokeStyle = '#c77700'; Y.beginPath(); Y.arc(x0 + w - 9, y0 + 9, 2.6, PI, 0); Y.stroke(); } Y.textBaseline = 'alphabetic';
};
const kresliDyn = () => {
  if (!ceka || !ceka.bod || !cil || !nadPlatnem || ceka.bezChytu) return; if (ceka.uKurzoru) return; const tr = trasa(); if (tr) { const a = naPx(tr[0]), c = naPx(cil), w = prikaz.value.trim(); Y.setLineDash([]); popisek(w || cislo(vzd(tr[0], cil), V.jednotka === 'm' ? 2 : 0), (a[0] + c[0]) / 2 + (abs(tr[1][1]) > .9 ? 34 : 0), (a[1] + c[1]) / 2 - (abs(tr[1][1]) > .9 ? 0 : 18), 'pise'); return; }
  if (!ceka.od) return; const a = naPx(ceka.od), c = naPx(cil), n = V.jednotka === 'm' ? 2 : 0, psane = (w => /^[\d.,-]/.test(w) ? w : '')(prikaz.value.trim()), hodn = (k, t) => psane && dyn.pole === k ? psane : t, stav = k => dyn.pole === k ? 'pise' : dyn[k] !== null ? 'drzi' : '';
  const dx = cil[0] - ceka.od[0], dy = cil[1] - ceka.od[1]; Y.strokeStyle = '#8d959c'; Y.lineWidth = 1;
  if (ceka.smer) { const z = ceka.smer, l = abs(dx * z[0] + dy * z[1]); popisek(hodn('d', cislo(l, n)), (a[0] + c[0]) / 2 + 18, (a[1] + c[1]) / 2 - 18, stav('d')); return; }
  if (ceka.rozmer) { const yb = max(a[1], c[1]) + 26, xb = min(a[0], c[0]) - 34; popisek(hodn('d', cislo(abs(dx), n)), (a[0] + c[0]) / 2, yb, stav('d')); popisek(hodn('u', cislo(abs(dy), n)), xb, (a[1] + c[1]) / 2, stav('u')); return; }
  const l = hypot(c[0] - a[0], c[1] - a[1]); if (ceka.cislo) { popisek(psane || (ceka.hodnota ? ceka.hodnota(cil) : cislo(ceka.uhlove ? (atan2(dy, dx) * 180 / PI + 360) % 360 : hypot(dx, dy), ceka.uhlove ? 1 : n)) + (psane || !ceka.uhlove ? '' : '°'), (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 22, 'pise'); return; }
  if (l < 12 && !psane) return; const u = [(c[0] - a[0]) / (l || 1), (c[1] - a[1]) / (l || 1)], N = dy >= 0 ? (dx >= 0 ? [u[1], -u[0]] : [-u[1], u[0]]) : dx >= 0 ? [-u[1], u[0]] : [u[1], -u[0]], o = 30, A = [a[0] + N[0] * o, a[1] + N[1] * o], C = [c[0] + N[0] * o, c[1] + N[1] * o];
  Y.setLineDash([2, 2]); Y.beginPath(); Y.moveTo(...a); Y.lineTo(...A); Y.lineTo(...C); Y.lineTo(...c); Y.stroke(); const uh = atan2(dy, dx); if (l > 40) { Y.beginPath(); Y.moveTo(...a); Y.lineTo(a[0] + l, a[1]); Y.stroke(); Y.beginPath(); Y.arc(a[0], a[1], l, 0, -uh, uh > 0); Y.stroke(); } Y.setLineDash([]);
  if (l > 40 || dyn.pole === 'u') popisek(hodn('u', cislo(abs(uh) * 180 / PI, abs(uh * 180 / PI % 1) < .05 ? 0 : 1) + '°'), a[0] + (l + 4) * cos(uh / 2), a[1] - (l + 4) * sin(uh / 2), stav('u')); popisek(hodn('d', cislo(hypot(dx, dy), n)), (A[0] + C[0]) / 2, (A[1] + C[1]) / 2, stav('d'));
};
function nadplocha() {
  const tma = tmavy(), inkoust = tma ? '#e8ecef' : '#11161b'; Y.setTransform(D, 0, 0, D, 0, 0); Y.clearRect(0, 0, W, H); Y.lineCap = 'round'; Y.lineJoin = 'round'; const pero = new OS.Platno(Y), m = mat(P()), o = { okno: [0, 0, W, H], tloustky: false, tlk: 1, tma, podklad: tma ? PODKLAD : '#fff', lts: L.model && V.psltscale ? MER / V.naMm() : 1, ltsE: ltsE() };
  if (uvnitrVyrezu) { Y.strokeStyle = MODRA; Y.lineWidth = 3; const b = rohy(uvnitrVyrezu).map(q => M.bod(mat(pohledy.get(L)), q)); Y.beginPath(); b.forEach((q, i) => i ? Y.lineTo(...q) : Y.moveTo(...q)); Y.closePath(); Y.stroke(); }
  if (vyber.size) { Y.globalAlpha = tma ? .6 : .45; OS.kresli(V, vyber, pero, m, { ...o, barva: MODRA, pridej: 3.5 }); pero.ven(); Y.globalAlpha = 1; }
  if ((!ceka || horky) && vyber.size && vyber.size <= 100) { Y.lineWidth = 1; for (const u of vsechnyUchopy()) { const q = naPx(u[0]), h = horky && vzd(u[0], horky[0]) * P().k < 1.5; Y.fillStyle = h ? '#d0342c' : MODRA; Y.strokeStyle = '#11161b80'; const [w, v] = u[2] === 'strana' ? u[3] ? [4, 12] : [12, 4] : [9, 9]; Y.fillRect(q[0] - w / 2, q[1] - v / 2, w, v); Y.strokeRect(q[0] - w / 2, q[1] - v / 2, w, v); } }
  if (edB) { const [x, y] = naPx(edB.b.baze); Y.strokeStyle = ZELENA; Y.lineWidth = 1; Y.beginPath(); Y.arc(x, y, 5, 0, 7); Y.moveTo(x - 11, y); Y.lineTo(x + 11, y); Y.moveTo(x, y - 11); Y.lineTo(x, y + 11); Y.stroke(); } // bod vložení bloku
  for (const e of prostor().prvky) if (e.t === 'blok' && e.nazev === 'OS-PRIPOMINKA' && V.hladina(e.hl).vid) { const q = OS.pripominka(e); if (q.oblast && q.stav !== 'hotovo') { const A = naPx([q.oblast[0], q.oblast[3]]), B = naPx([q.oblast[2], q.oblast[1]]); Y.strokeStyle = '#ff9d2e'; Y.lineWidth = 1.5; Y.setLineDash([6, 4]); Y.strokeRect(A[0], A[1], B[0] - A[0], B[1] - A[1]); Y.setLineDash([]); } }
  const b = cil, ps = ceka && ceka.posun && b ? ceka.posun(b) : null; let n = null; if (ps) n = null; else if (ceka && ceka.nahled && b) { try { n = ceka.nahled(b); } catch { n = null; } } else if (ceka && ceka.drz) n = ceka.drz; else if (drzPsani) n = drzPsani; // drz = náhled, který zůstane vidět i při dotazu na číslo nebo volbu
  if (ceka && ceka.nahledNad && nadPlatnem && !ramecek) { const e = podMysi(mys, ceka.jen); if (e) { let w = null; try { w = ceka.nahledNad(e); } catch { w = null; } if (w) { Y.globalAlpha = .75; OS.kresli(V, ceka.puvod(e), pero, m, { ...o, barva: '#e5484d', pridej: 1 }); pero.ven(); Y.globalAlpha = 1; n = w.map(q => ({ ...q, barva: '#3fae49' })); } } }
  if (tahM && tahM.novy) { n = tahM.novy; tonuj(Y, n, m, .35); } else if (n && n.length) tonuj(Y, n, m, .3);
  if (n && n.length) { OS.kresli(V, n.map(e => ({ hl: hladina, ...e, _: undefined })), pero, m, o); pero.ven(); }
  if (ps) for (const d of ps.d) { OS.kresli(V, ps.s, pero, M.nasob(m, M.posun(d[0], d[1])), o); pero.ven(); } // stejné prvky, jen posunuté: rozklad zůstane v paměti prvku
  if (ceka && ceka.od && b && ceka.bod && (!n && !ps || ceka.skryj || horky || ceka.zaklad)) { const a = naPx(ceka.od), c = naPx(b); Y.strokeStyle = '#c9a227'; Y.lineWidth = 1; Y.setLineDash([7, 5]); Y.beginPath(); Y.moveTo(...a); Y.lineTo(...c); Y.stroke(); Y.setLineDash([]); }
  Y.strokeStyle = ZELENA; Y.lineWidth = 1; for (const q of sledovane) { const [x, y] = naPx(q); Y.beginPath(); Y.moveTo(x - 4, y); Y.lineTo(x + 4, y); Y.moveTo(x, y - 4); Y.lineTo(x, y + 4); Y.stroke(); }
  for (const [T, d] of vodice) { const a = naPx(T), z = (cil[0] - T[0]) * d[0] + (cil[1] - T[1]) * d[1] >= 0 ? 1 : -1; Y.setLineDash([2, 4]); Y.beginPath(); Y.moveTo(...a); Y.lineTo(a[0] + d[0] * z * 4000, a[1] - d[1] * z * 4000); Y.stroke(); Y.setLineDash([]); }
  if (ramecek) { const [x, y] = ramecek, z = mys[0] >= x; Y.fillStyle = z ? '#2563eb55' : '#2f9e4455'; Y.strokeStyle = inkoust; Y.lineWidth = 1; Y.setLineDash(z ? [] : [4, 3]); Y.fillRect(x, y, mys[0] - x, mys[1] - y); Y.strokeRect(x + .5, y + .5, mys[0] - x, mys[1] - y); Y.setLineDash([]); }
  if (chyceny) { const [x, y] = naPx(chyceny), t = chyceny[2]; Y.strokeStyle = ZELENA; Y.lineWidth = 2; Y.beginPath(); if (t === 'konec') Y.rect(x - 6, y - 6, 12, 12); else if (t === 'střed') { Y.moveTo(x - 7, y + 6); Y.lineTo(x + 7, y + 6); Y.lineTo(x, y - 7); Y.closePath(); } else if (t === 'osa') Y.arc(x, y, 7, 0, 7); else if (t === 'průsečík') { Y.moveTo(x - 6, y - 6); Y.lineTo(x + 6, y + 6); Y.moveTo(x + 6, y - 6); Y.lineTo(x - 6, y + 6); } else if (t === 'nejbližší') { Y.moveTo(x - 6, y - 7); Y.lineTo(x + 6, y - 7); Y.lineTo(x - 6, y + 7); Y.lineTo(x + 6, y + 7); Y.closePath(); } else if (t === 'kolmo') { Y.moveTo(x - 7, y - 7); Y.lineTo(x - 7, y + 7); Y.lineTo(x + 7, y + 7); Y.moveTo(x - 7, y); Y.lineTo(x, y); Y.lineTo(x, y + 7); } else { Y.moveTo(x, y - 7); Y.lineTo(x + 7, y); Y.lineTo(x, y + 7); Y.lineTo(x - 7, y); Y.closePath(); } Y.stroke(); }
  kresliDyn(); kresliPrehru(pero, m, o);
  if (nadPlatnem) { // zaměřovací kříž: v klidu s terčíkem, při zadávání bodu bez něj, při výběru jen terčík
    const [x, y] = ceka && ceka.bod && cil && chyceny ? naPx(cil) : mys, r = v => round(v) + .5, l = 38, jen = ceka && (ceka.vyber || ceka.jeden), c = ceka && ceka.bod ? 0 : jen ? 5 : 4; Y.strokeStyle = inkoust; Y.lineWidth = 1; Y.beginPath();
    if (!jen) { Y.moveTo(r(x - l), r(y)); Y.lineTo(r(x - c), r(y)); Y.moveTo(r(x + c), r(y)); Y.lineTo(r(x + l), r(y)); Y.moveTo(r(x), r(y - l)); Y.lineTo(r(x), r(y - c)); Y.moveTo(r(x), r(y + c)); Y.lineTo(r(x), r(y + l)); } if (c) Y.rect(r(x - c), r(y - c), 2 * c, 2 * c); Y.stroke();
  }
}

// ── hledání pod kurzorem ──
const prostor = () => uvnitrVyrezu ? V.model : L, viditelny = e => { const h = V.hladina(e.hl); return !e.skryty && (h.vid || e.t === 'blok' && !h.zmraz); };
const blizko = (e, p, r) => { const q = V.rozloz(e), o = q.o; if (o[0] > p[0] + r || o[2] < p[0] - r || o[1] > p[1] + r || o[3] < p[1] - r) return 1 / 0; let d = 1 / 0;
  for (const g of q.g) { if (g.k === 'cara') for (let i = 0; i < g.b.length - (g.uz ? 0 : 1); i++) d = min(d, doUsecky(p, g.b[i], g.b[(i + 1) % g.b.length])); else if (g.k === 'text') { if (uvnitr(p, [V.ramTextu(g.e)])) d = min(d, r * .3); } else if (g.hr) { if (uvnitr(p, g.hr)) d = min(d, r * .9); } if (d < r * .1) break; } return d; };
const podMysi = (px = mys, f) => { const p = naVykres(px), r = 6 / P().k; let nej = r, n = null; for (const e of prostor().prvky) { if (f && !f(e) || !viditelny(e) || V.hladina(e.hl).zamek) continue; let d = blizko(e, p, r); if (d > r * .85 && OS.mistnost(e)) { const o = OS.ramMistnosti(V, e); if (p[0] > o[0] && p[0] < o[2] && p[1] > o[1] && p[1] < o[3]) d = r * .85; } if (d <= nej) { nej = d; n = e; } } return n; };
const vOkne = (a, b) => { const A = naVykres(a), B = naVykres(b), o = ram([A, B]), cele = b[0] >= a[0], R = [[o[0], o[1]], [o[2], o[1]], [o[2], o[3]], [o[0], o[3]]]; return prostor().prvky.filter(e => { if (!viditelny(e) || V.hladina(e.hl).zamek) return false; const r = V.rozloz(e), q = r.o; if (q[0] > o[2] || q[2] < o[0] || q[1] > o[3] || q[3] < o[1]) return false; const ce = q[0] >= o[0] && q[2] <= o[2] && q[1] >= o[1] && q[3] <= o[3]; if (cele || ce) return ce; return r.g.some(g => { const b = g.k === 'text' ? V.ramTextu(g.e) : g.b, h = b ? [[b, g.k === 'text' || g.uz]] : g.hr.map(h => [h, true]); return h.some(([b, uz]) => b.some(p => p[0] >= o[0] && p[0] <= o[2] && p[1] >= o[1] && p[1] <= o[3]) || b.some((p, i) => (uz || i < b.length - 1) && R.some((c, j) => prusecik(p, b[(i + 1) % b.length], c, R[(j + 1) % 4])))); }); }); };
let chyceny = null, cil = null, nadPlatnem = false, ramecek = null;
const NAZVY = { konec: 'Konec čáry', střed: 'Střed čáry', osa: 'Střed kružnice', kvadrant: 'Kvadrant kružnice', průsečík: 'Průsečík', kolmo: 'Kolmo na čáru', vložení: 'Vložení textu a bloku', nejbližší: 'Nejbližší bod na čáře' };
// Úchopové body kolem p v jednom prostoru. r = dosah, vrací [x, y, druh, vzdálenost]
const hledejUchop = (seznam, p, r, od, krome, dalsi, zmraz, vr) => {
  const b = jednou ? { [jednou]: true } : prep.body; let nej = r, n = null; const bl = [], zkus = (q, t, vaha = 1) => { if (!b[t === 'bod' ? 'konec' : t]) return; const d = hypot(q[0] - p[0], q[1] - p[1]) * vaha; if (d < nej) { nej = d; n = [q[0], q[1], t, d]; } };
  const usek = (A, B, e) => { if (bl.length < 150 && doUsecky(p, A, B) < r) bl.push([A, B, e]); };
  for (const e of seznam) {
    if (e === krome || !viditelny(e) || zmraz && zmraz.has(e.hl)) continue; const q = V.rozloz(e), pas = V.okrajePasu(e, ltsK(e, vr)), o = pas ? pas.o : q.o, uvn = !(o[0] > p[0] + r || o[2] < p[0] - r || o[1] > p[1] + r || o[3] < p[1] - r); if (!uvn && e.t !== 'oblouk') continue;
    if (pas) for (const [b, uz] of pas.cary) { if (!uz) { zkus(b[0], 'konec', .7); zkus(b[b.length - 1], 'konec', .7); } for (let i = 0; i < b.length - (uz ? 0 : 1); i++) usek(b[i], b[(i + 1) % b.length], e); } // okraje pásu hydroizolace a vlnovky
    for (const c of q.chyt) if (abs(c[0] - p[0]) < r && abs(c[1] - p[1]) < r) zkus(c, c[2], c[2] === 'konec' ? .7 : 1);
    if (uvn) for (const g of q.g) if (g.k === 'cara') for (let i = 0; i < g.b.length - (g.uz ? 0 : 1); i++) usek(g.b[i], g.b[(i + 1) % g.b.length], e);
  }
  for (let i = 0; i < (dalsi || []).length; i++) { zkus(dalsi[i], 'konec', .7); if (i) { const A = dalsi[i - 1], B = dalsi[i]; zkus([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], 'střed'); usek(A, B); } }
  if (b.průsečík) for (let i = 0; i < bl.length; i++) for (let j = 0; j < i; j++) { const a = bl[i], c = bl[j], kr = q => q[2] && /kruh|oblouk/.test(q[2].t); if (kr(a) && a[2] === c[2]) continue; let q = prusecik(a[0], a[1], c[0], c[1]); if (q) q = kr(c) && !kr(a) ? OS.zpresni(a[0], a[1], q, c[2]) : kr(a) && !kr(c) ? OS.zpresni(c[0], c[1], q, a[2]) : q; if (q) zkus(q, 'průsečík', .9); }
  if (od && !n) for (const [A, B] of bl) { const q = kolmice(od, A, B); if (q.t >= 0 && q.t <= 1 && vzd(q, od) > r) zkus(q, 'kolmo'); }
  if (!n && b.nejbližší) for (const [A, B] of bl) { const q = kolmice(p, A, B), t = max(0, min(1, q.t)); zkus([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], 'nejbližší'); }
  return n;
};
let kandT; const sleduj = () => { // bod, u kterého se na chvíli zastavíš, dá vodorovný a svislý směr
  clearTimeout(kandT); if (!prep.polar || !chyceny || /kolmo|nejbližší/.test(chyceny[2])) return; const q = chyceny; kandT = setTimeout(() => { if (!ceka || !chyceny || vzd(chyceny, q) > 1e-9) return; const i = sledovane.findIndex(w => vzd(w, q) < 1e-9); if (i < 0) { sledovane.push([q[0], q[1]]); if (sledovane.length > 4) sledovane.shift(); } sipka = true; }, 200); };
const odstup = q => { ceka.od = q; ceka.zaklad = true; ceka.cekaZaklad = false; ceka.text = 'Odstup od bodu: napiš vzdálenost, nebo klikni'; $('#vyzva').textContent = ceka.text; dyn = { d: null, u: null, pole: 'd' }; sipka = true; }; let stisk = null; // stisk na bodu a tah = měří se odstup od něj
const trasa = () => ceka && ceka.bod && !ceka.cislo && vodice.length === 1 && dyn.d === null && dyn.u === null && dyn.pole === 'd' && !ceka.od ? vodice[0] : null, poTrase = (t, l) => { const z = (cil[0] - t[0][0]) * t[1][0] + (cil[1] - t[0][1]) * t[1][1] >= 0 ? 1 : -1; return [t[0][0] + t[1][0] * l * z, t[0][1] + t[1][1] * l * z]; };
const SMERY = [[1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1], [-Math.SQRT1_2, Math.SQRT1_2]];
const uchopit = (od, krome, dalsi) => { // bod pod kurzorem: úchop, orto, polár po 45°, trasování
  let p = naVykres(mys); chyceny = null; vodice = []; const k = P().k, r = 12 / k;
  if (prep.chyt || jednou) {
    chyceny = hledejUchop(prostor().prvky, p, r, od, krome, dalsi);
    if (!L.model && !uvnitrVyrezu) for (const v of L.prvky) if (v.t === 'vyrez' && uvnitr(p, [rohy(v)])) { // z listu se chytá i na výkres ve výřezu
      const m = maticeVyrezu(v), d = m[0] * m[3] - m[1] * m[2], z = q => [(m[3] * (q[0] - m[4]) - m[2] * (q[1] - m[5])) / d, (-m[1] * (q[0] - m[4]) + m[0] * (q[1] - m[5])) / d], kv = v.h / v.vm, n = hledejUchop(V.model.prvky, z(p), r / kv, od && z(od), null, null, v.zmraz, v);
      if (n && (!chyceny || n[3] * kv < chyceny[3])) chyceny = [...M.bod(m, n), n[2], n[3] * kv];
    }
  }
  if (chyceny) { sleduj(); return [chyceny[0], chyceny[1]]; } clearTimeout(kandT);
  const cary = [], zkus = (T, d, jiste) => { const a = [p[0] - T[0], p[1] - T[1]], x = abs(a[0] * d[1] - a[1] * d[0]) * k; if (jiste || x < 7 && abs(a[0] * d[0] + a[1] * d[1]) * k > 14) cary.push([T, d, jiste ? -1 : x]); }, orto = od && prep.orto !== shift;
  if (orto) { const d = [p[0] - od[0], p[1] - od[1]]; zkus(od, abs(d[0]) > abs(d[1]) ? SMERY[0] : SMERY[2], true); } else if (od && prep.polar) SMERY.forEach(d => zkus(od, d));
  if (prep.polar) for (const T of sledovane) { if (od && vzd(T, od) < 1e-9) continue; zkus(T, SMERY[0]); zkus(T, SMERY[2]); } if (!cary.length) return p;
  cary.sort((a, b) => a[2] - b[2]); const [A] = cary, na = (T, d) => { const t = (p[0] - T[0]) * d[0] + (p[1] - T[1]) * d[1]; return [T[0] + d[0] * t, T[1] + d[1] * t]; }, B = cary.find(q => abs(q[1][0] * A[1][1] - q[1][1] * A[1][0]) > .1);
  if (B) { const q = prusecik(A[0], [A[0][0] + A[1][0], A[0][1] + A[1][1]], B[0], [B[0][0] + B[1][0], B[0][1] + B[1][1]], false); if (q && vzd(q, p) * k < (orto ? 1e9 : 14)) { const v = [q[0], q[1]]; for (const [T, d] of [A, B]) { if (d[0] === 1) v[1] = T[1]; if (d[1] === 1) v[0] = T[0]; } vodice = [A, B]; return v; } }
  vodice = orto && A[2] < 0 ? [] : [A]; return na(A[0], A[1]);
};
// Hodnoty zamčené klávesou Tab: délka a úhel, u obdélníku šířka a výška
const omez = p => {
  const o = ceka && ceka.od; if (!o || dyn.d === null && dyn.u === null) return p; const d = [p[0] - o[0], p[1] - o[1]]; vodice = [];
  if (ceka.rozmer) return [dyn.d === null ? p[0] : o[0] + (d[0] < 0 ? -1 : 1) * dyn.d, dyn.u === null ? p[1] : o[1] + (d[1] < 0 ? -1 : 1) * dyn.u];
  if (ceka.smer && dyn.d !== null) { const z = ceka.smer, k = d[0] * z[0] + d[1] * z[1] < 0 ? -1 : 1; return [o[0] + z[0] * k * dyn.d, o[1] + z[1] * k * dyn.d]; } // hrana: napsaná délka je celá šířka ve směru hrany
  let u = dyn.u === null ? atan2(d[1], d[0]) : dyn.u * PI / 180; if (dyn.u !== null && d[1] < 0 && dyn.u > 0 && dyn.u < 180) u = -u; const l = dyn.d === null ? max(0, d[0] * cos(u) + d[1] * sin(u)) : dyn.d, c = cos(u), q = sin(u); return [o[0] + (abs(c) < 1e-12 ? 0 : c) * l, o[1] + (abs(q) < 1e-12 ? 0 : q) * l];
};

// ── dotazy příkazů ──
class Konec extends Error {} let dole = false; addEventListener('mousedown', e => { if (e.button === 0) dole = true; }, true); addEventListener('mouseup', e => { if (e.button === 0) dole = false; }, true);
const dotaz = o => new Promise((splnit, zrusit) => { navrhy = []; $('#naseptavac').hidden = true; ceka = { ...o, splnit, zrusit, px0: dole ? mys : null }; obnovLekci(); dyn = { d: null, u: null, pole: 'd' }; sledovane = []; if (o.skryj) kresli(); $('#vyzva').textContent = o.text; prikaz.value = ''; $('#volby').replaceChildren(...Object.entries(o.volby || {}).map(([k, n]) => el('button', { textContent: n, onmousedown: e => { e.preventDefault(); odpovez(k); } }))); pohyb(); });
const odpovez = h => { const c = ceka; if (!c) return; if (bezi && h !== null && typeof h !== 'string') bezi.krok = V.verze; ceka = null; cil = chyceny = jednou = null; vodice = []; sledovane = []; if (c.skryj) kresli(); $('#volby').replaceChildren(); c.splnit(h); sipka = true; };
const bod = (text, o = {}) => dotaz({ text, bod: true, ...o }), cisloZ = async (text, vych, drz) => { for (;;) { const h = await dotaz({ text: vych !== undefined ? `${text} <${vych}>` : text, cislo: true, drz }); if (h === null && vych !== undefined) return vych; if (typeof h === 'number') return h; if (h === null) throw new Konec(); } };
const prvky = async (text, f) => { if (vyber.size && !f) { const v = [...vyber].filter(e => !V.hladina(e.hl).zamek); return v; } vyber.clear(); const h = await dotaz({ text: text + ' (Enter = hotovo)', vyber: true }); if (!vyber.size) throw new Konec(); return [...vyber]; };
const jeden = text => dotaz({ text, jeden: true });
let posledniV; // varianta, se kterou panel příkaz spustil, ať ji Enter zopakuje. Psaný příkaz ji nemá a začne základní.
async function spust(n, varianta) {
  if (n !== 'knihovna' && !$('#knihovna').hidden) zobrazKnihovnu(false);
  if (bezi) zrus(); ramecek = null; stisk = null; const p = PRIKAZY[n]; if (!p) return; if (OS.hlaseni && OS.hlaseni.prikaz) OS.hlaseni.prikaz(n); posledni = n; posledniV = varianta; const ja = bezi = { n }; $$('#nastroje button').forEach(b => b.classList.toggle('ted', b.dataset.n === n)); hlas('');
  try { const h = p.f(varianta); if (bezi === ja && p.s === 'Kreslit' && n !== 'srafa') varujSkrytou(hladina); await h; } catch (e) { if (!(e instanceof Konec)) { console.error(e); hlas('Tohle se nepovedlo: ' + e.message); } }
  if (bezi === ja) { bezi = null; klid(); }
}
// Rozkreslená čára se zapíše hned tady (ceka.dopis), ne až po odmítnutí dotazu: kdo volá zrus(), pracuje hned dál s celým výkresem (uložení, předání, jiná záložka).
const zrus = () => { const c = ceka; ceka = null; if (c && c.dopis) c.dopis(); bezi = null; if (c) c.zrusit(new Konec()); klid(); };
const klid = () => { ceka = null; cil = chyceny = jednou = null; vodice = []; sledovane = []; $('#vyzva').textContent = uvnitrVyrezu ? 'Ve výřezu' : edB ? `Upravuješ blok ${edB.n}` : 'Příkaz'; $('#volby').replaceChildren(...(uvnitrVyrezu ? [el('button', { textContent: 'Zpět na list', onmousedown: e => { e.preventDefault(); ven(); } })] : edB ? [['Hotovo', true], ['Zahodit změny', false]].map(([t, u]) => el('button', { textContent: t, onmousedown: e => { e.preventDefault(); konecBloku(u); } })) : [])); prikaz.value = ''; $$('#nastroje .ted').forEach(b => b.classList.remove('ted')); $('#tip').textContent = ''; kresli(); panely(); };
let hlasT; const hlas = t => { $('#hlaska').textContent = t; clearTimeout(hlasT); if (t) hlasT = setTimeout(() => { $('#hlaska').textContent = ''; }, Math.max(6000, t.length * 90)); }; // dlouhá hláška (třeba jak uložit DWG jinak) zůstane déle, ať se dá dočíst
const varujSkrytou = hl => { if (!V.hladina(hl).vid) hlas(`Hladina „${hl}“ je skrytá. Co do ní nakreslíš, neuvidíš. Zobrazíš ji vpravo v seznamu hladin.`); };
const pridej = (...e) => { const n = e.map(x => ({ hl: hladina, ...x })); V.zmen(prostor(), [], n); zmena(); const s = n.find(e => !V.hladina(e.hl).vid); if (s) varujSkrytou(s.hl); return n; };
const zamen = (s, n) => { V.zmen(prostor(), s, n); zmena(); };
const naHladinu = (...j) => { for (const n of j) if (V.hladiny.has(n)) return n; return hladina; }; // popisy jdou na svou hladinu, když ve výkresu je
const pismoV = () => { for (const s of V.styly.values()) if (s.nazev && /^arial\.ttf$/i.test(s.font)) return s.nazev; V.styly.set('OS Arial', { nazev: 'OS Arial', font: 'arial.ttf', sirka: 1 }); return 'OS Arial'; };
const odhadMer = s => { const N = V.naMm(), K = s.filter(e => e.t === 'kota').map(e => V.stylKoty(e).txt * N / 2.5).sort((a, b) => a - b); return K.length ? MERITKA.reduce((a, b) => abs(b - K[K.length >> 1]) < abs(a - K[K.length >> 1]) ? b : a) : MER; }; // pro jaké měřítko jsou popisy teď
const prepoctiPopisy = (s, f) => OS.prepoctiPopisy(V, s, f);
const stylNoveKoty = () => { // nejčastější styl ve výkresu, který sedí na měřítko popisů
  const v = 2.5 * papir(), p = {}; for (const e of prostor().prvky) if (e.t === 'kota' && e.ks && V.kotStyly.has(e.ks)) { const S = V.kotStyly.get(e.ks); if (abs(S.txt - v) < v * .02 && S.lfac === 1) { const k = e.ks + '|' + (e.styl || ''); p[k] = p[k] || [0, e]; p[k][0]++; } }
  const n = Object.values(p).sort((a, b) => b[0] - a[0])[0]; return n ? { v, ks: n[1].ks, styl: n[1].styl, ...(n[1].dec !== undefined ? { dec: n[1].dec } : V.jednotka === 'mm' ? { dec: 0 } : {}) } : { v, styl: pismoV() };
};
const sipkaLE = (a, b, k) => { const dl = hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / dl, (b[1] - a[1]) / dl], L = min(3 * k, dl * .6); return { t: 'srafa', hr: [[a, [a[0] + d[0] * L - d[1] * L / 5, a[1] + d[1] * L + d[0] * L / 5], [a[0] + d[0] * L + d[1] * L / 5, a[1] + d[1] * L - d[0] * L / 5], a]], vzor: 'SOLID', rady: [] }; }; // šipka odkazu LE: 3 mm na papíře, kratší čára ji zkrátí
const obd = (a, b) => [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];

const prv = (e, m) => { const n = preved(e, m); return OS.otvor(n) ? OS.srovnejOtvor(V, n) : OS.mistnost(n) ? OS.srovnejMistnost(V, n) : OS.srovnejZnacku(V, n); };
// Měřítko: napsat násobek, táhnout myší (největší vzdálenost prvků od pevného bodu = 1), nebo reference: stará a nová délka
const dosahOd = (s, a) => { const o = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; for (const e of s) { const r = V.rozloz(e).o; if (r[0] <= r[2]) ram([[r[0], r[1]], [r[2], r[3]]], o); } return max(...obd([o[0], o[1]], [o[2], o[3]]).map(q => vzd(q, a)), 1e-9); };
const nasobek = (p, a, dosah) => max(.01, round(vzd(p, a) / dosah * 100) / 100);
const ptejReferenci = async (a, f, skryj) => { const d = await bod('Původní délka: napiš ji, nebo klikni první bod', { cislo: true }); let r = d; if (Array.isArray(d)) { const b = await bod('Druhý bod původní délky', { od: d, nahled: p => [{ t: 'cara', b: [d, p] }] }); r = Array.isArray(b) ? vzd(d, b) : 0; } if (!(r > 0)) return null; const h = await bod(`Nová délka místo ${cislo(r, V.jednotka === 'm' ? 2 : 0)}: napiš ji, nebo ukaž od pevného bodu`, { od: a, cislo: true, skryj, nahled: p => vzd(p, a) > 1e-9 ? f(vzd(p, a) / r) : [] }); return h === null ? null : (typeof h === 'number' ? h : vzd(h, a)) / r; };
const ptejMeritko = async (s, a, f, skryj) => { const D = dosahOd(s, a), h = await bod('Kolikrát: napiš číslo, nebo táhni', { od: a, cislo: true, skryj, hodnota: p => '× ' + cislo(nasobek(p, a, D), 2), nahled: p => f(nasobek(p, a, D)), volby: { r: 'Reference' } }); return h === null ? null : h === 'r' ? ptejReferenci(a, f, skryj) : typeof h === 'number' ? h : nasobek(h, a, D); };
// Umístění kopie nebo posunu: cestou jde prvek otočit, zrcadlit, zvětšit, u kopie i rozdělit do řady
const umisti = async (s, a, { text = 'Do bodu', kop, jednou: jen, lehke } = {}) => {
  let T = [1, 0, 0, 1, 0, 0], rada = 0; const f = (b, z = s) => Array.from({ length: max(1, rada - 1) }, (_, i) => z.map(e => prv(e, M.nasob(M.posun((b[0] - a[0]) * (i + 1), (b[1] - a[1]) * (i + 1)), T)))).flat();
  // Náhled: prvky se převedou jen při změně otočení nebo měřítka. Při pohybu myši se jen posunou, takže se bloky a šrafy znovu nerozkládají.
  // Dveře, okna a místnosti se srovnávají podle polohy, ty jdou starou cestou.
  const z0 = lehke || s, rychle = !z0.some(e => OS.otvor(e) || OS.mistnost(e) || OS.osaBlok(V, e)); let zT = null, zS = null;
  const zaklad = () => { if (zT !== T) { zT = T; zS = z0.map(e => { const n = prv(e, T); if (n.hl === undefined) n.hl = hladina; return n; }); } return zS; };
  const posun = b => ({ s: zaklad(), d: Array.from({ length: max(1, rada - 1) }, (_, i) => [(b[0] - a[0]) * (i + 1), (b[1] - a[1]) * (i + 1)]) });
  for (;;) {
    const h = await bod(text + (rada ? `, ${rada} ks v řadě` : ''), { od: a, nahled: b => f(b, z0), ...(rychle ? { posun } : {}), skryj: kop ? null : new Set(s), volby: { r: 'Otočit', o: 'O 90°', z: 'Zrcadlit', m: 'Měřítko', ...(kop ? { p: 'Řada' } : {}) } }); if (h === null) return;
    if (h === 'o') T = M.nasob(M.otoc(PI / 2, a), T); else if (h === 'z') T = M.nasob(M.zrcadli(a, [a[0], a[1] + 1]), T);
    else if (h === 'r') { const g = u => M.nasob(M.otoc(u, a), T), w = await bod('Úhel: napiš stupně, nebo ukaž', { od: a, cislo: true, uhlove: true, nahled: p => s.map(e => prv(e, g(atan2(p[1] - a[1], p[0] - a[0])))) }); if (w !== null) T = g(typeof w === 'number' ? w * PI / 180 : atan2(w[1] - a[1], w[0] - a[0])); }
    else if (h === 'm') { const k = await ptejMeritko(s.map(e => prv(e, T)), a, k => s.map(e => prv(e, M.nasob(M.meritko(k, a), T))), kop ? null : new Set(s)); if (k > 0) T = M.nasob(M.meritko(k, a), T); } else if (h === 'p') rada = max(0, round(await cisloZ('Kolik kusů celkem i s původním', rada || 3, nadPlatnem ? f(naVykres(mys), lehke || s) : null)));
    else { const n = f(h); if (kop) { V.zmen(prostor(), [], n); zmena(); if (jen) return n; } else { vyber.clear(); zamen(s, n); return n; } }
  }
};
// Čára (samostatné úsečky) a křivka (jeden celek). Esc i Enter nechají, co už je nakreslené.
const lomena = async celek => {
  const kde = prostor(), b = [await bod('První bod')]; if (!b[0]) return; let uz = false, chyba = null, zapsano = false;
  const dopis = () => { if (zapsano || b.length < 2 || !(V.listy.includes(kde) || edB && kde === edB.l)) return; zapsano = true; const k = uz ? [...b, b[0]] : b, n = celek ? [{ t: 'cara', hl: hladina, b, uz }] : k.slice(1).map((p, i) => ({ t: 'cara', hl: hladina, b: [k[i], p], uz: false })); V.zmen(kde, [], n); zmena(); };
  try {
    let obl = false; const tecna = () => { const n = b.length; if (n < 2) return null; const a = b[n - 2], c = b[n - 1], k = a[2] || 0, u = atan2(c[1] - a[1], c[0] - a[0]) + 2 * Math.atan(k); return u; }, vyd = p => { const t = tecna(), c = b[b.length - 1]; if (!obl || t === null) return 0; let d = atan2(p[1] - c[1], p[0] - c[0]) - t; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return abs(d) < 1e-6 ? 0 : Math.tan(max(-PI * .49, min(PI * .49, d / 2))); }, sV = p => { const c = b[b.length - 1], k = vyd(p); return [...b.slice(0, -1), k ? [c[0], c[1], k] : c, [p[0], p[1]]]; };
    for (;;) { const h = await bod(obl ? 'Konec oblouku' : 'Další bod', { od: b[b.length - 1], dalsi: b, dopis, volby: { ...(celek && b.length > 1 ? { a: obl ? 'Rovně' : 'Oblouk' } : {}), ...(b.length > 2 ? { z: 'Zavřít' } : {}), ...(b.length > 1 ? { u: 'Krok zpět' } : {}) }, nahled: p => [{ t: 'cara', b: sV(p) }] }); if (h === null) break; if (h === 'a') { obl = !obl; continue; } if (h === 'z') { uz = true; break; } if (h === 'u') { b.pop(); const q = b[b.length - 1]; if (q[2]) b[b.length - 1] = [q[0], q[1]]; continue; } if (typeof h === 'string') continue; if (b.length > 2 && vzd(h, b[0]) < 1e-6) { uz = true; break; } if (vzd(h, b[b.length - 1]) > 1e-9) { const q = sV(h); b.length = 0; b.push(...q); } }
  } catch (e) { if (!(e instanceof Konec)) throw e; chyba = e; }
  dopis(); if (chyba) throw chyba;
};

// ── příkazy ──
const PRIKAZY = {
  cara: { n: 'Čára', k: 'L', i: ['usecka'], s: 'Kreslit', f: () => lomena(false) },
  krivka: { n: 'Lomená čára', k: 'PL', i: ['krivka', 'křivka', 'polyline'], s: 'Kreslit', f: () => lomena(true) },
  hydro: { n: 'Hydroizolace', k: 'HI', i: ['izolace'], s: 'Kreslit', async f() { typyCar(); const n = 'Hydroizolace'; if (!V.hladiny.has(n)) V.zmenHladinu(n, { nazev: n, barva: 7, tl: .5, typ: n, vid: true, zamek: false, tisk: true }); const puv = hladina; hladina = n; panely(); hlas('Veď hydroizolaci jako lomenou čáru. Na papíře má vždy stejnou šířku, řídí se měřítkem popisů.'); try { await lomena(true); } finally { hladina = puv; panely(); } } },
  spline: { n: 'Hladká křivka', k: 'SPL', s: 'Kreslit', async f() { const b = [await bod('První bod')], kde = prostor(); if (!b[0]) return; let uz = false, ch = null, zapsano = false; const dopis = () => { if (zapsano || b.length < 2) return; zapsano = true; V.zmen(kde, [], [b.length > 2 ? { t: 'krivka', hl: hladina, b, uz } : { t: 'cara', hl: hladina, b, uz: false }]); zmena(); }; try { for (;;) { const h = await bod('Další bod křivky', { od: b[b.length - 1], dalsi: b, dopis, volby: { ...(b.length > 2 ? { z: 'Zavřít' } : {}), ...(b.length > 1 ? { u: 'Krok zpět' } : {}) }, nahled: p => [{ t: 'krivka', b: [...b, p] }] }); if (h === null) break; if (h === 'z' || b.length > 2 && Array.isArray(h) && vzd(h, b[0]) < 1e-6) { uz = true; break; } if (h === 'u') { b.pop(); continue; } if (Array.isArray(h) && vzd(h, b[b.length - 1]) > 1e-9) b.push([h[0], h[1]]); } } catch (e) { if (!(e instanceof Konec)) throw e; ch = e; } dopis(); if (ch) throw ch; } },
  zlom: { n: 'Čára se zlomem', k: 'LB', i: ['breakline'], s: 'Kreslit', async f() { const a = await bod('Začátek'); if (!a) return; const f = b => { const l = vzd(a, b) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], k = papir(), q = (x, y) => [a[0] + d[0] * x - d[1] * y, a[1] + d[1] * x + d[0] * y], s = l / 2; return { t: 'cara', hl: hladina, uz: false, tl: .15, b: [q(-2 * k, 0), q(s - 1.5 * k, 0), q(s - .75 * k, 3 * k), q(s + .75 * k, -3 * k), q(s + 1.5 * k, 0), q(l + 2 * k, 0)] }; }, b = await bod('Konec', { od: a, nahled: p => [f(p)] }); if (b) pridej(f(b)); } },
  obdelnik: { n: 'Obdélník', k: 'REC', s: 'Kreslit', async f() { const a = await bod('První roh'); if (!a) return; const b = await bod('Protější roh, nebo rozměry 4000,3000', { od: a, orto: false, rozmer: true, nahled: p => [{ t: 'cara', b: obd(a, p), uz: true }] }); if (b) pridej({ t: 'cara', b: obd(a, b), uz: true }); } },
  kruh: { n: 'Kružnice', k: 'C', s: 'Kreslit', async f(jak) { let kruhJak = jak || 's'; // způsob platí jen pro toto spuštění; tlačítka nebo písmeno ho přepnou
    const Z = { s: 'Střed a poloměr', d: '2 body (průměr)', t: '3 body' }, prvni = async t => { for (;;) { const h = await bod(`${t} · ${Z[kruhJak]}`, { volby: Z }); if (typeof h === 'string') { if (Z[h]) kruhJak = h; continue; } return h; } };
    for (;;) { const a = await prvni(kruhJak === 's' ? 'Střed' : 'První bod kružnice'); if (!a) return;
      if (kruhJak === 's') { const h = await bod('Poloměr: klikni, nebo napiš', { od: a, cislo: true, nahled: p => [{ t: 'kruh', s: a, r: vzd(a, p) }] }); if (h === null) return; const r = typeof h === 'number' ? h : vzd(a, h); if (r > 0) pridej({ t: 'kruh', s: a, r }); }
      else if (kruhJak === 'd') { const k = p => ({ t: 'kruh', s: [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2], r: vzd(a, p) / 2 }), b = await bod('Protější bod (průměr)', { od: a, nahled: p => [k(p)] }); if (!b) return; if (vzd(a, b) > 0) pridej(k(b)); }
      else { const b = await bod('Druhý bod kružnice', { od: a, nahled: p => [{ t: 'cara', b: [a, p] }] }); if (!b) return; const k = p => { const o = opsana(a, b, p); return o ? { t: 'kruh', s: o.s, r: o.r } : { t: 'cara', b: [a, p] }; }, c = await bod('Třetí bod kružnice', { od: b, nahled: p => [k(p)] }); if (!c) return; if (opsana(a, b, c)) pridej(k(c)); else hlas('Tři body leží v přímce, kružnice jimi nevede.'); }
      return; } } },
  oblouk: { n: 'Oblouk', k: 'A', s: 'Kreslit', async f(jak) { let obloukJak = jak || 'b'; // čtyři způsoby zadání pod jedním příkazem, volba platí jen pro toto spuštění
    const Z = { b: '3 body', s: 'Začátek, střed, konec', c: 'Střed, začátek, konec', r: 'Začátek, konec, poloměr' }, uh = (s, p) => atan2(p[1] - s[1], p[0] - s[0]), prvni = async () => { for (;;) { const h = await bod(`${obloukJak === 'c' ? 'Střed oblouku' : 'Začátek oblouku'} · ${Z[obloukJak]}`, { volby: Z }); if (typeof h === 'string') { if (Z[h]) obloukJak = h; continue; } return h; } };
    const tri = (a, b, c) => { const o = opsana(a, b, c); if (!o) return { t: 'cara', b: [a, c] }; return { t: 'oblouk', s: o.s, r: o.r, ...(o.d > 0 ? { a0: uh(o.s, a), a1: uh(o.s, c) } : { a0: uh(o.s, c), a1: uh(o.s, a) }) }; };
    const stred = (s, a, k, obr) => ({ t: 'oblouk', s, r: vzd(s, a), ...(obr ? { a0: uh(s, k), a1: uh(s, a) } : { a0: uh(s, a), a1: uh(s, k) }) }); // proti směru hodin, „obr“ ho otočí
    const a = await prvni(); if (!a) return;
    if (obloukJak === 'b') { const b = await bod('Bod na oblouku', { od: a, nahled: p => [{ t: 'cara', b: [a, p] }] }); if (!b) return; const c = await bod('Konec oblouku', { od: b, nahled: p => [tri(a, b, p)] }); if (c) pridej(tri(a, b, c)); return; }
    if (obloukJak === 's' || obloukJak === 'c') { const sPrvni = obloukJak === 'c', b = await bod(sPrvni ? 'Začátek oblouku' : 'Střed oblouku', { od: a, nahled: p => [{ t: 'cara', b: [a, p] }] }); if (!b) return; const s = sPrvni ? a : b, z = sPrvni ? b : a; if (vzd(s, z) < 1e-9) return; let obr = false;
      for (;;) { const k = await bod(`Konec oblouku (${obr ? 'po směru' : 'proti směru'} hodin)`, { od: s, volby: { o: 'Otočit směr' }, nahled: p => [stred(s, z, p, obr), { t: 'cara', b: [s, p] }] }); if (k === null) return; if (k === 'o') { obr = !obr; continue; } if (typeof k === 'string') continue; pridej(stred(s, z, k, obr)); return; } }
    const k = await bod('Konec oblouku', { od: a, nahled: p => [{ t: 'cara', b: [a, p] }] }); if (!k) return; const t = vzd(a, k) / 2; if (t < 1e-9) return; // poloměr: strana podle kurzoru, číslo jde napsat
    const zR = (r, p) => { r = max(r, t); const m = [(a[0] + k[0]) / 2, (a[1] + k[1]) / 2], n = [-(k[1] - a[1]) / (2 * t), (k[0] - a[0]) / (2 * t)], str = (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1] >= 0 ? 1 : -1, v = Math.sqrt(max(0, r * r - t * t)), s = [m[0] - n[0] * v * str, m[1] - n[1] * v * str]; return { t: 'oblouk', s, r, ...(str > 0 ? { a0: uh(s, k), a1: uh(s, a) } : { a0: uh(s, a), a1: uh(s, k) }) }; }, zMysi = p => { const o = opsana(a, p, k); return o ? o.r : t; };
    const h = await bod(`Poloměr (nejméně ${cislo(t, V.jednotka === 'm' ? 2 : 0)}): ukaž vyboulení, nebo napiš`, { od: a, cislo: true, hodnota: p => 'R ' + cislo(zMysi(p), V.jednotka === 'm' ? 2 : 0), nahled: p => [zR(zMysi(p), p)] }); if (h === null) return; const kde = cil || naVykres(mys); pridej(typeof h === 'number' ? zR(h, kde) : zR(zMysi(h), h)); } },
  srafa: { n: 'Šrafa', k: 'H', s: 'Kreslit', async f(jak) {
    const uz = [...vyber].filter(e => e.t === 'cara' && e.uz || e.t === 'kruh'); if (uz.length) { vyber.clear(); const n = pridejSrafu(...uz.map(e => srafaZ([V.rozloz(e).g[0].b]))); vyber = new Set(n); return; }
    const iz = [...vyber].map(e => [e, V.pasIzolace(e, ltsK(e))]).filter(q => q[1]); if (iz.length) { vyber.clear(); const n = iz.map(q => ({ hl: 'Šrafy', ...srafaZ([q[1]]) })); hladinaSraf(); V.zmen(prostor(), iz.map(q => q[0]), n); zmena(); vyber = new Set(n); hlas(`Vlnovka izolace je teď šrafa (${n.length}). Vzor změníš vpravo.`); return; } // vlnovka → pás se šrafou
    const polozene = [], dej = n => { // klik do stejné plochy znovu (třeba po změně vzoru vpravo) šrafu vymění, nevrství
      const i = polozene.findIndex(q => prostor().prvky.includes(q) && JSON.stringify(q.hr) === JSON.stringify(n.hr)); if (i < 0) { polozene.push(...pridejSrafu(n)); return; } zamen([polozene[i]], [n]); polozene[i] = n; };
    for (;;) { vlastnosti(); const p = jak || await bod('Klikni dovnitř plochy; vzor, měřítko a úhel jsou vpravo', { bezChytu: true, volby: { b: 'Obrys po bodech' }, nahled: q => { const hr = oblastU(q, 2500); return Array.isArray(hr) ? [srafaZ(hr)] : []; } }); jak = null; if (!p) return;
      if (p === 'b') { const b = []; for (;;) { const h = await bod(b.length ? 'Další roh (Enter = hotovo)' : 'První roh', { ...(b.length ? { od: b[b.length - 1] } : {}), dalsi: b, nahled: q => b.length > 1 ? [srafaZ([[...b, q]])] : b.length ? [{ t: 'cara', b: [...b, q] }] : [] }); if (h === null || b.length > 2 && vzd(h, b[0]) < 1e-6) break; b.push([h[0], h[1]]); } if (b.length > 2) pridejSrafu(srafaZ([b])); continue; }
      const hr = oblastU(p);
      if (hr === 'moc') hlas('V okolí je moc čar. Přibliž si plochu, kterou chceš vyšrafovat.'); else if (!hr) hlas('Kolem toho bodu není uzavřená plocha. Zkontroluj rohy, nebo si plochu oddal, ať je vidět celá.'); else dej(srafaZ(hr)); }
  } },
  dvere: { n: 'Dveře', k: 'DV', s: 'Bloky', f: () => vlozOtvor('DVERE') },
  okno: { n: 'Okno', k: 'OK', s: 'Bloky', f: () => vlozOtvor('OKNO') },
  mistnost: { n: 'Místnost', k: 'MS', i: ['room'], s: 'Bloky', f: () => skicuj() },
  schody: { n: 'Schody', k: 'SCH', i: ['stairs'], s: 'Bloky', async f(tvar) { // tvar, pak body na referenční čáře: rovné 2 (začátek a konec), do L a do U (s podestou i s kosými stupni) 3 (začátek, roh, konec); počet a velikost stupňů dopočítá konstrukční výška
    for (;;) { vlastnosti(); const t = tvar || await dotaz({ text: 'Jaké schodiště', volby: { i: 'Rovné', l: 'Do L', u: 'Do U', s: 'Do L, kosé stupně', v: 'Do U, kosé stupně', j: 'Jiný tvar, jedním klikem' } }); if (t === null) return; if (typeof t !== 'string') continue;
      if (t === 'j') { for (;;) { const p = await bod('Kam: začátek ramene', { volby: { o: 'O 90°' }, nahled: q => [OS.vytvorSchody(V, nastSch, OS.pocatekSchodu(V, nastSch, q, schU), schU, zalozHl('Schody', 7, .3), papir(), pismoV())] }); if (p === null) return; if (p === 'o') { schU = (schU + PI / 2) % (2 * PI); continue; } pridej(OS.vytvorSchody(V, nastSch, OS.pocatekSchodu(V, nastSch, p, schU), schU, zalozHl('Schody', 7, .3), papir(), pismoV())); } }
      nastSch.tvar = t.toUpperCase(); vlastnosti(); const lom = nastSch.tvar !== 'I', odN = (lom ? { vnejsi: 'vnější hraně', osa: 'ose', vnitrni: 'vnitřní hraně' } : { vnejsi: 'pravé hraně', osa: 'ose', vnitrni: 'levé hraně' })[nastSch.od] || 'vnější hraně';
      const sestav = (a, b, c) => { const l1 = vzd(a, b); if (l1 < 1e-6) return null; const d = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], u = atan2(d[1], d[0]); let o = { ...nastSch }; const delky = [l1 * V.naMm()]; if (lom) { if (!c) return null; const w = [c[0] - b[0], c[1] - b[1]], x = d[0] * w[1] - d[1] * w[0]; if (abs(x) < 1e-9) return null; o.strana = x > 0 ? 'L' : 'P'; const l2 = /[LS]/.test(o.tvar) ? abs(x) : -(d[0] * w[0] + d[1] * w[1]); if (l2 <= 0) return null; delky.push(l2 * V.naMm()); }
        const n = OS.navrhSchodu(o, delky); if (!n) return null; o = { ...o, ...n }; return { o, delky, e: postav(o, a, u) }; };
      const postav = (o, a, u) => OS.vytvorSchody(V, o, OS.pocatekSchodu(V, o, a, u), u, V.hladiny.has('Schody') ? 'Schody' : '0', papir(), pismoV()); // hladinu založí až hotové schodiště, náhled ne
      const odhad = (a, b) => { // náhled po prvním bodu: druhé rameno do L a do U dostane zbytek délky podle posledních rozměrů, nejméně tolik, co zabere zatáčka s jedním stupněm
        if (!lom) return sestav(a, b); const l1 = vzd(a, b); if (l1 < 1e-6) return null; const N = V.naMm(), D = OS.delkySchodu(nastSch), l2 = max(D[0] + D[1] - l1 * N, OS.delkySchodu({ ...nastSch, n1: nastSch.n })[1] + nastSch.b) / N, d = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], k = nastSch.strana === 'P' ? -1 : 1, m = [-d[1] * k, d[0] * k];
        return sestav(a, b, /[LS]/.test(nastSch.tvar) ? [b[0] + m[0] * l2, b[1] + m[1] * l2] : [b[0] - d[0] * l2 + m[0], b[1] - d[1] * l2 + m[1]]); };
      const p1 = await bod(`Začátek schodiště: bod na ${odN}`, { nahled: q => [postav(nastSch, q, 0)] }); if (!p1) return;
      const p2 = await bod(lom ? `Roh zatáčky na ${odN}` : `Konec ramene na ${odN}`, { od: p1, nahled: q => { const z = odhad(p1, q); return z ? [z.e] : [{ t: 'cara', b: [p1, q] }]; } }); if (!p2) return;
      let p3 = null; if (lom) { p3 = await bod(`Konec 2. ramene na ${odN}`, { od: p2, nahled: q => { const z = sestav(p1, p2, q); return z ? [z.e] : [{ t: 'cara', b: [p1, p2, q] }]; } }); if (!p3) return; }
      const z = sestav(p1, p2, p3); if (!z) { hlas('Z těchto bodů schodiště nejde. Druhé rameno musí jít do strany (do L) nebo zpět (do U).'); continue; }
      z.e.hl = zalozHl('Schody', 7, .3); pridej(z.e); Object.assign(nastSch, { n: z.o.n, v: z.o.v, b: z.o.b, ...(z.o.n1 ? { n1: z.o.n1 } : {}), strana: z.o.strana || nastSch.strana }); const D = OS.delkySchodu(z.o), roz = D.map((x, i) => round(x - z.delky[i])).filter(x => abs(x) > z.o.b / 2); hlas(`Schodiště ${z.o.n} × ${cislo(z.o.v, 1)} × ${z.o.b} mm, 2h + b = ${cislo(2 * z.o.v + z.o.b, (2 * z.o.v + z.o.b) % 1 ? 1 : 0)}.${roz.length ? ` Ramena vychází ${D.map(x => round(x)).join(' a ')} mm, kliknuto ${z.delky.map(x => round(x)).join(' a ')} mm.` : ''}${uzkeKose(z.o)}`); } } },
  knihovna: { n: 'Knihovna bloků', k: 'KN', i: ['i', 'insert', 'library'], s: 'Bloky', f: () => zobrazKnihovnu($('#knihovna').hidden) },
  novyBlok: { n: 'Nový blok z výběru', k: 'B', i: ['block'], s: 'Bloky', async f() {
    const s = (await prvky('Z čeho udělat blok')).filter(e => e.t !== 'vyrez'); if (!s.length) return; const a = await bod('Bod, za který se bude blok vkládat'); if (!a) return; const q = await formular('Nový blok', [{ id: 'n', n: 'Název', h: '' }, { id: 'm', n: 'Dát i do Mých bloků', v: ['ano', 'ne'], h: dok.cviceni ? 'ne' : 'ano' }], 'Vytvořit'), n = q && OS.cistyBlok(q.n).trim(); if (!n) return;
    if (V.bloky.has(n)) { hlas(`Blok „${n}“ už ve výkresu je. Zvol jiný název.`); return; } const l = prostor(), st = new Set(s), puv = l.prvky, e = { t: 'blok', hl: hladina, nazev: n, p: [a[0], a[1]], sx: 1, sy: 1, uhel: 0, at: [] }, B = { nazev: n, baze: [a[0], a[1]], vlastni: true, prvky: puv.filter(q => st.has(q)).map(kopie) };
    zmenBloky(() => { V.bloky.set(n, B); l.prvky = [...puv.filter(q => !st.has(q)), e]; }, () => { l.prvky = puv; }, l); vyber = new Set([e]); zmena(); if (q.m === 'ano') await doMych(n); else hlas(`Blok „${n}“ je hotový.`); } },
  zmenBlok: { n: 'Úprava bloku', k: 'BE', i: ['bedit', 'refedit'], s: 'Bloky', async f() { const e = [...vyber].find(q => q.t === 'blok') || await dotaz({ text: 'Který blok upravit', jeden: true, jen: q => q.t === 'blok' }); if (e) upravBlok(e.nazev); } },
  podklad: { n: 'Podklad (DXF, DWG, PDF, obrázek)', k: 'PK', i: ['xref', 'xa', 'attach'], s: 'Bloky', f: () => vlozPodklad() },
  rozpiskaB: { n: 'Rozpiska', k: 'RZ', s: 'Bloky', async f() { const k = papir(), e = prv(OS.rozpiska(V, [0, 0], { ...udaje(), ...udajeListu(L) }), M.meritko(k)), n = await umisti([e], [0, 0], { text: 'Pravý dolní roh rozpisky', kop: true, jednou: true }); if (n) uprav(n[0]); } },
  steny: { n: 'Stěny z místností', k: 'SM', s: 'Automatizace', async f() { const s = vsechnyMist(); if (!s.length) { hlas('Nejdřív naskicuj místnosti, příkaz MS.'); return; } const h = await formular('Stěny z místností', [{ id: 't', n: 'Obvodová stěna (mm)', h: 300 }, { id: 'v', n: 'Šrafa', v: ['Zdivo', 'Železobeton', 'bez šrafy'], h: 'Zdivo' }], 'Vytvořit'); if (!h) return; const t = parseFloat(h.t.replace(',', '.')); if (!(t > 0)) return; const b = OS.stenyZMistnosti(V, s, t), hl = zalozHl('Konstrukce v řezu', 7, .6); const prvky = b.map(q => ({ t: 'cara', hl, b: q, uz: true }));
    if (h.v !== 'bez šrafy') {
      zalozHl('Šrafy',7,.15);
      prvky.push({ ...srafaZ(b), ...vzorSrafy(h.v,1,0) });
    }
    pridej(...prvky); hlas('Stěny hotové. Příčky vznikly v mezerách mezi místnostmi, dveře vložíš přes DV.'); } },
  tabMist: { n: 'Tabulka místností', k: 'TM', s: 'Automatizace', async f() { const s = vsechnyMist(); if (!s.length) { hlas('Ve výkresu nejsou žádné místnosti, příkaz MS.'); return; } if (obnovTabulku(true)) { hlas('Tabulka místností aktualizovaná.'); return; } await umisti([blokTabulky(s, [0, 0])], [0, 0], { text: 'Kam s tabulkou', kop: true, jednou: true }); } },
  legenda: { n: 'Legenda šraf', k: 'LG', s: 'Automatizace', async f() { const m = new Map(); for (const e of V.model.prvky) if (e.t === 'srafa' && !e.maska && e.rady && !m.has(e.vzor)) m.set(e.vzor, e); if (!m.size) { hlas('Ve výkresu nejsou žádné šrafy.'); return; } const k = papir(), kp = L.model || uvnitrVyrezu ? 1 : V.naMm() / MER, hl = naHladinu('Legenda', 'Texty'), st = pismoV(), f = p => [{ t: 'text', hl, p: [p[0], p[1] + 3 * k], v: 3.5 * k, s: 'LEGENDA MATERIÁLŮ', uhel: 0, zar: 0, svis: 0, styl: st }, ...[...m.values()].flatMap((e, i) => { const y = p[1] - (i * 10 + 7) * k, r = obd([p[0], y], [p[0] + 18 * k, y + 7 * k]); return [{ t: 'srafa', hl: e.hl, spod: true, hr: [r], vzor: e.vzor, mer: e.mer, natoceni: e.natoceni, rady: OS.upravRady(e.rady, kp) }, { t: 'cara', hl, b: r, uz: true, tl: .3 }, { t: 'text', hl, p: [p[0] + 22 * k, y + 3.5 * k], v: 2.5 * k, s: VZORY[e.vzor] !== undefined ? e.vzor : e.vzor.toLowerCase(), uhel: 0, zar: 0, svis: 2, styl: st }]; })], p = await bod('Kam s legendou', { nahled: f }); if (p) { pridej(...f(p)); hlas('Názvy materiálů upravíš dvojklikem.'); } } },
  text: { n: 'Text', k: 'T', i: ['dt', 'mt'], s: 'Popsat', async f() { for (;;) { vlastnosti(); const p = await bod('Kam s textem'); if (!p) return; const s = await pis(p, '', textVyska * papir(), 0); if (s) pridej({ t: 'text', hl: naHladinu('Texty'), p, v: textVyska * papir(), s, uhel: 0, zar: 0, svis: s.includes('\n') ? 3 : 0, styl: pismoV(), ...(s.includes('\n') ? { mtext: true, p: [p[0], p[1] + textVyska * papir()] } : {}) }); } } },
  predat: { n: 'Předat agentovi', k: 'PA', s: 'Agent', f: () => predej() },
  pripominka: { n: 'Připomínka pro agenta', k: 'KM', i: ['comment', 'pr'], s: 'Agent', async f() { for (;;) {
    const a = await bod('Klikni na místo, nebo táhni přes oblast', { bezChytu: true }); if (!a) return; const b = await bod('Protější roh oblasti', { od: a, rozmer: true, orto: false, tazeno: 'klik', bezChytu: true, nahled: q => [{ t: 'cara', uz: true, barva: 30, b: obd(a, q) }] }), o = Array.isArray(b) ? ram([a, b]) : null;
    const q = await ptejPripominku('Nová připomínka', ''); if (q === null) continue; const p = o ? [o[2], o[3]] : a, c = OS.vsechnyPripominky(V).reduce((m, w) => max(m, w.cislo), 0) + 1; pridej(OS.vytvorPripominku(V, { cislo: c, ...q, oblast: o, stopa: q.druh === 'aplikace' ? stopa.join(' | ') : '' }, p, papir(), pismoV())); hlas(`Připomínka ${c} zapsaná. Až budeš mít všechny, dej „Předat agentovi“.`); } } },
  osa: { n: 'Osa se značkou', k: 'OS', i: ['axis', 'osy'], s: 'Popsat', async f() { // svislé osy dostanou číslo, vodorovné písmeno; značka je u prvního bodu
    typyCar(); if (!V.hladiny.has('Osy')) V.zmenHladinu('Osy', { nazev: 'Osy', barva: 7, tl: .15, typ: V.typy.has('Čerchovaná') ? 'Čerchovaná' : 'Continuous', vid: true, zamek: false, tisk: true });
    for (;;) { const a = await bod('Osa: první bod, u něj bude značka'); if (!a) return; const b = await bod('Osa: druhý bod', { od: a, nahled: p => vzd(a, p) > 1e-9 ? OS.osa(V, a, p, '', papir(), 'Osy', pismoV()) : [] }); if (!b) return; if (vzd(a, b) < 1e-9) continue;
      pridej(OS.vytvorOsu(V, a, b, OS.dalsiOsa(OS.oznaceniOs(prostor().prvky), abs(b[0] - a[0]) < abs(b[1] - a[1])), papir(), 'Osy', pismoV())); } } },
  oblast: { n: 'Oblast měřítka', k: 'MO', i: ['scalearea', 'zona'], s: 'Popsat', async f() { // detail 1:5 vedle půdorysu 1:50 v jednom modelu
    if (!L.model) { hlas('Oblast měřítka se kreslí v modelu. Na listu určuje měřítko výřez.'); return; }
    const a = await bod('Oblast měřítka: první roh. Obtáhni část výkresu, která má jiné měřítko'); if (!a) return; const b = await bod('Protější roh', { od: a, nahled: p => [{ t: 'cara', hl: '0', uz: true, b: obd(a, p) }] }); if (!b) return;
    const h = await dotaz({ text: 'Měřítko uvnitř 1 : napiš číslo, například 5', cislo: true, drz: [{ t: 'cara', hl: '0', uz: true, b: obd(a, b) }] }); if (typeof h !== 'number' || !(h > 0)) { hlas('Měřítko musí být kladné číslo.'); return; }
    const x = zalozOblast(obd([min(a[0], b[0]), min(a[1], b[1])], [max(a[0], b[0]), max(a[1], b[1])]), h); hlas(`Oblast 1:${String(h).replace('.', ',')} je hotová.${x ? ` Přepočítáno ${x} prvků.` : ''} Uvnitř se tloušťky a typy čar, šrafy, kóty, texty a značky řídí tímto měřítkem. Rámeček se netiskne.`); } },
  merPopisu: { n: 'Měřítko popisů výběru', k: 'MP', i: ['scaletext', 'annoscale'], s: 'Popsat', async f() { // v jednom modelu bývá víc výkresů v různých měřítkách: vybrané kóty a texty se přepočítají, poloha zůstane
    const s = (await prvky('Které kóty a texty přepočítat')).filter(e => e.t === 'kota' || e.t === 'text'); if (!s.length) { hlas('Ve výběru není žádná kóta ani text.'); return; } const N = V.naMm(), K = s.filter(e => e.t === 'kota').map(e => V.stylKoty(e).txt * N / 2.5).sort((a, b) => a - b), ted = K.length ? MERITKA.reduce((a, b) => abs(b - K[K.length >> 1]) < abs(a - K[K.length >> 1]) ? b : a) : MER, c = x => parseFloat(String(x).replace(/^1\s*:/, '').replace(',', '.'));
    const q = await formular(`Měřítko popisů: ${s.length} prvků`, [{ id: 'z', n: 'Teď jsou pro měřítko 1 :', h: ted }, { id: 'n', n: 'Mají být pro měřítko 1 :', h: ted === MER ? '' : MER }], 'Přepočítat'); if (!q) return; const f = c(q.n) / c(q.z); if (!(f > 0) || abs(f - 1) < 1e-9) { hlas('Napiš obě měřítka jako čísla, například 50 a 100.'); return; }
    const n = prepoctiPopisy(s, f);
    zamen(s, n); vyber = new Set(n); kresli(); panely(); hlas(`Přepočítáno ${n.length} popisů z 1:${c(q.z)} na 1:${c(q.n)}. Nové kóty se řídí volbou „Měřítko výkresu“ dole.`); } },
  kotaDal: { n: 'Pokračovat v řetězci', k: 'DCO', s: 'Popsat', async f() { const od = dalOd; dalOd = null; let e = od ? od.e : [...vyber].find(q => q.t === 'kota') || await dotaz({ text: 'Na kterou kótu navázat (klikni u konce)', jeden: true, jen: q => q.t === 'kota' }); if (!e) return; const O = V.osaKoty(e), m = naVykres(mys); vyber.clear(); let a = od ? od.a : vzd(m, O.A) < vzd(m, O.B) ? e.a : e.b; const z = { t: 'kota', hl: e.hl, v: e.v, ks: e.ks, styl: e.styl, ...(e.dec !== undefined ? { dec: e.dec } : {}), p: e.p, uhel: e.uhel == null ? O.u : e.uhel }; for (const k of ['barva', 'tl']) if (e[k] !== undefined) z[k] = e[k]; for (;;) { const c = a, b = await bod('Další bod řetězce', { od: c, nahled: q => [{ ...z, a: c, b: q }] }); if (!b) return; pridej({ ...z, a: c, b }); a = b; } } },
  autokoty: { n: 'Autokóty', k: 'AK', i: ['qdim'], s: 'Automatizace', f: () => autokoty() },
  kota: { n: 'Kóta', k: 'D', i: ['dli'], s: 'Popsat', async f(sikmo0) {
    let a = await bod('Odkud'); if (!a) return; let b = await bod('Kam', { od: a }); if (!b) return; const z = { t: 'kota', hl: naHladinu('Kóty'), ...stylNoveKoty() }; let sikmo = !!sikmo0;
    const ko = p => { if (sikmo) return { ...z, a, b, p, uhel: null }; const o = ram([a, b]), vod = abs(a[0] - b[0]) < 1e-6 ? false : abs(a[1] - b[1]) < 1e-6 ? true : p[0] > o[0] && p[0] < o[2] || !(p[1] > o[1] && p[1] < o[3]) && max(o[1] - p[1], p[1] - o[3]) > max(o[0] - p[0], p[0] - o[2]); return { ...z, a, b, p, uhel: vod ? 0 : PI / 2 }; };
    let p; for (;;) { p = await bod('Poloha kótovací čáry', { volby: { s: sikmo ? 'Vodorovně/svisle' : 'Šikmo podle bodů' }, nahled: q => [ko(q)] }); if (p !== 's') break; sikmo = !sikmo; } if (!p) return; const k = ko(p), u = k.uhel == null ? atan2(b[1] - a[1], b[0] - a[0]) : k.uhel; pridej(k);
    for (;;) { a = b; b = await bod('Další bod řetězce', { od: a, nahled: q => [{ ...z, a, b: q, p, uhel: u }] }); if (!b) return; pridej({ ...z, a, b, p, uhel: u }); }
  } },
  kotaSikma: { n: 'Kóta šikmá', k: 'DAL', i: ['dia', 'kos'], s: 'Popsat', f: () => PRIKAZY.kota.f(true) },
  kotaUhel: { n: 'Úhlová kóta', k: 'DAN', i: ['uhel', 'dua'], s: 'Popsat', async f() {
    const usek = async t => { const e = await dotaz({ text: t, jeden: true, jen: q => q.t === 'cara' && q.b.length > 1 }); if (!e) return null; const m = naVykres(mys); let nej = 1 / 0, u = null; for (let i = 0; i < e.b.length - (e.uz ? 0 : 1); i++) { const a = e.b[i], b = e.b[(i + 1) % e.b.length], l = OS.doUsecky(m, a, b); if (l < nej) { nej = l; u = [a, b]; } } vyber.clear(); return u; };
    const s1 = await usek('První úsečka'); if (!s1) return; const s2 = await usek('Druhá úsečka'); if (!s2) return; if (!OS.prusecik(...s1, ...s2, false)) { hlas('Úsečky jsou rovnoběžné, úhel nesvírají.'); return; }
    const st = stylNoveKoty(), S = V.stylKoty(st), o = { hl: naHladinu('Kóty'), v: S.txt, asz: S.asz, exo: S.exo, exe: S.exe, gap: S.gap, styl: st.styl || pismoV() };
    const p = await bod('Poloha kótovacího oblouku', { nahled: q => OS.uhlovaKota(...s1, ...s2, q, o) || [] }); if (!p) return; const g = OS.uhlovaKota(...s1, ...s2, p, o); if (g) pridej(...g);
  } },
  vyska: { n: 'Výšková kóta', k: 'VK', s: 'Popsat', async f() { let druhVysky = 'rez'; for (;;) {
    const p = await bod(`Bod výškové kóty (${OS.DRUHY_VYSKY[druhVysky]})`, { volby: { r: 'Řez', p: 'Půdorys' }, nahled: q => OS.nahledVysky(druhVysky, q, papir()) }); if (!p) return; if (typeof p === 'string') { druhVysky = p === 'p' ? 'pudorys' : 'rez'; continue; }
    const k = papir(); drzPsani = OS.nahledVysky(druhVysky, p, k); kresli(); let s; try { s = await pis(OS.mistoVysky(druhVysky, p, k), '±0,000', 2.5 * k, 0); } finally { drzPsani = null; kresli(); } if (!s) return; pridej(OS.vytvorVysku(V, druhVysky, p, k, s, naHladinu('Výškové kóty', 'Kóty'), pismoV())); } } },
  odkaz: { n: 'Odkaz', k: 'LE', s: 'Popsat', async f() { const a = await bod('Na co ukazuje'); if (!a) return; const b = await bod('Kde je popis', { od: a, nahled: p => [{ t: 'cara', b: [a, p] }, sipkaLE(a, p, papir())] }); if (!b) return; const k = papir(), z = b[0] >= a[0] ? 1 : -1; drzPsani = [{ t: 'cara', b: [a, b] }, sipkaLE(a, b, k)]; kresli(); const s = await pis([b[0] + (z > 0 ? 1 : -30) * k, b[1] + .8 * k], '', 2.5 * k, 0); drzPsani = null; kresli(); if (!s) return; const hl = naHladinu('Texty'), st = pismoV(), r = s.split('\n'), w = max(...r.map(t => Vykres.sirka(t, 2.5 * k, V.styly.get(st)))), x0 = z > 0 ? b[0] + k : b[0] - k - w;
    pridej({ t: 'cara', hl, b: [a, b, [b[0] + z * (w + 2 * k), b[1]]], uz: false }, { ...sipkaLE(a, b, k), hl }, { t: 'text', hl, p: [x0, b[1] + .8 * k], v: 2.5 * k, s, uhel: 0, zar: 0, svis: r.length > 1 ? 1 : 0, styl: st, ...(r.length > 1 ? { mtext: true } : {}) }); } },
  presun: { n: 'Posun', k: 'M', s: 'Upravit', async f() { const s = await prvky('Co posunout'), a = await bod('Z bodu'); if (a) await umisti(s, a); } },
  kopie: { n: 'Kopie', k: 'CO', i: ['cp'], s: 'Upravit', async f() { const s = await prvky('Co kopírovat'), a = await bod('Z bodu'); if (a) await umisti(s, a, { kop: true }); } },
  pole: { n: 'Pole', k: 'AR', i: ['array'], s: 'Upravit', async f(jak) { // počet, pak směr a rozteč myší s náhledem; bez okna s tabulkou
    const s = await prvky('Co rozmnožit'), o = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; for (const e of s) { const q = V.rozloz(e).o; ram([[q[0], q[1]], [q[2], q[3]]], o); } const S = [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2], lehky = s.length > 150 ? [{ t: 'cara', hl: '0', uz: true, b: obd([o[0], o[1]], [o[2], o[3]]) }] : s, pocet = async (t, v) => { const h = await dotaz({ text: `${t} <${v}>: napiš číslo, Enter = ${v}`, cislo: true, volby: { k: 'Do kruhu' } }); return h === 'k' ? 'k' : typeof h === 'number' ? min(500, max(1, round(h))) : v; };
    let A = jak || await pocet('Kolik kusů v řadě, i s původním', polePocet), n = []; const kop = (m, z = s) => z.map(e => prv(e, m));
    if (A === 'k') { const a = await bod('Střed kruhu'); if (!a) return; const k = max(2, await cisloZ('Kolik kusů dokola, i s původním', 6)), h = await dotaz({ text: 'Úhel celkem <360>: napiš stupně, Enter = celý kruh', cislo: true }), U = (typeof h === 'number' ? h : 360) * PI / 180, d = abs(abs(U) - 2 * PI) < 1e-6 ? U / k : U / (k - 1); for (let i = 1; i < k; i++) n.push(...kop(M.otoc(d * i, a))); }
    else { polePocet = A; const rada = (p, od, N, z) => Array.from({ length: N - 1 }, (_, i) => kop(M.posun((p[0] - od[0]) * (i + 1), (p[1] - od[1]) * (i + 1)), z)).flat();
      const p1 = A > 1 ? await bod(`Kam první kopie: klikni, nebo ukaž směr a napiš rozteč (${A} ks)`, { od: S, nahled: p => rada(p, S, A, lehky) }) : S; if (!p1) return; const r1 = A > 1 ? rada(p1, S, A) : []; if (r1.length) { V.zmen(prostor(), [], r1); zmena(); } // první řada je hned ve výkresu, ať při zadávání druhého směru nezmizí
      const B = await dotaz({ text: 'Kolik řad <1>: napiš číslo, Enter = jen tahle řada', cislo: true }); n = []; if (typeof B === 'number' && B > 1) { const N = min(500, round(B)); if (A * N * s.length > 20000) { hlas('To je moc kusů najednou.'); return; } const vse = [...s, ...r1], leh = vse.length > 150 ? lehky : vse, p2 = await bod(`Kam druhá řada: klikni, nebo ukaž směr a napiš rozteč (${N} řad)`, { od: S, nahled: p => rada(p, S, N, leh) }); if (!p2) return; n = rada(p2, S, N, vse); } }
    if (n.length) { V.zmen(prostor(), [], n); zmena(); } vyber.clear(); hlas('Pole je hotové.'); } },
  otoc: { n: 'Otočení', k: 'RO', s: 'Upravit', async f() { const s = await prvky('Co otočit'), a = await bod('Střed otáčení'); if (!a) return; const f = u => s.map(e => prv(e, M.otoc(u, a))), uh = p => atan2(p[1] - a[1], p[0] - a[0]), h = await bod('Úhel ve stupních', { od: a, cislo: true, uhlove: true, skryj: new Set(s), nahled: p => f(uh(p)), volby: { r: 'Reference' } }); if (h === null) return;
    if (h === 'r') { const b = await bod('Původní směr: první bod'); if (!b) return; const c = await bod('Původní směr: druhý bod', { od: b, nahled: p => [{ t: 'cara', b: [b, p] }] }); if (!c) return; const u0 = atan2(c[1] - b[1], c[0] - b[0]), n = await bod('Nový směr: ukaž, nebo napiš stupně', { od: a, cislo: true, uhlove: true, skryj: new Set(s), nahled: p => f(uh(p) - u0) }); if (n === null) return; zamen(s, f((typeof n === 'number' ? n * PI / 180 : uh(n)) - u0)); vyber.clear(); return; } zamen(s, f(typeof h === 'number' ? h * PI / 180 : atan2(h[1] - a[1], h[0] - a[0]))); vyber.clear(); } },
  zrcadli: { n: 'Zrcadlení', k: 'MI', s: 'Upravit', async f() { const s = await prvky('Co zrcadlit'), a = await bod('První bod osy'); if (!a) return; const f = b => s.map(e => prv(e, M.zrcadli(a, b))), b = await bod('Druhý bod osy', { od: a, nahled: p => vzd(a, p) > 1e-9 ? f(p) : [] }); if (!b) return; V.zmen(prostor(), [], f(b)); zmena(); kresli(); let h = null; try { h = await dotaz({ text: 'Smazat původní?', volby: { n: 'Nechat', a: 'Smazat' } }); } finally { if (h === 'a') { V.zmen(prostor(), s, []); zmena(); } vyber.clear(); } } }, // kopie je ve výkresu hned, ať při dotazu nezmizí
  meritko: { n: 'Změna měřítka', k: 'SC', s: 'Upravit', async f() { const s = await prvky('Co zvětšit nebo zmenšit'), a = await bod('Pevný bod'); if (!a) return; const f = k => s.map(e => prv(e, M.meritko(k, a))), k = await ptejMeritko(s, a, f, new Set(s)); if (!(k > 0)) return; zamen(s, f(k)); vyber.clear(); hlas(`Měřítko × ${cislo(k, 3).replace(/,?0+$/, '')}.`); } },
  odsad: { n: 'Odsazení', k: 'O', s: 'Upravit', async f() { // předem vybraná čára se už znovu nevybírá a jde odsazovat dál a dál
    let e = vyber.size === 1 ? [...vyber][0] : null; const drz = !!e, d = odsazeni = await cisloZ('O kolik', odsazeni); if (!drz) vyber.clear();
    for (;;) { if (!e) { e = await jeden('Kterou čáru'); if (!e) return; vyber = new Set([e]); sipka = true; } const c = e, p = await bod(`Na kterou stranu (o ${cislo(d, V.jednotka === 'm' ? 3 : 0)})`, { bezChytu: true, nahled: q => [OS.rovnobezka(c, d, q)].filter(Boolean) }); if (!p) { vyber.clear(); return; } const n = OS.rovnobezka(c, d, p); if (!n) { hlas('Tenhle tvar odsadit neumím.'); vyber.clear(); e = null; continue; } V.zmen(prostor(), [], [n]); zmena(); e = drz ? n : null; vyber = new Set(drz ? [n] : []); }
  } },
  prerus1: { n: 'Přerušení v bodě', k: 'BP', i: ['breakatpoint'], s: 'Upravit', f: () => prerusit(false) },
  prerus2: { n: 'Přerušení', k: 'BR', s: 'Upravit', f: () => prerusit(true) },
  orizni: { n: 'Oříznutí', k: 'TR', s: 'Upravit', f: () => orezy(true) },
  prodluz: { n: 'Prodloužení', k: 'EX', s: 'Upravit', f: () => orezy(false) },
  spoj: { n: 'Spojení', k: 'J', s: 'Upravit', async f() { const s = await prvky('Co spojit'), r = OS.spoj(s, .01 * (V.jednotka === 'm' ? .001 : 1)); if (!r.nove.length) { hlas('Konce na sebe nenavazují, není co spojit.'); return; } const st = new Set(r.pouzite); vyber.clear(); V.zapis((l => { const p = l.prvky, po = []; let d = false; for (const e of p) if (!st.has(e)) po.push(e); else if (!d) { po.push(...r.nove); d = true; } return { u: () => { l.prvky = p; }, d: () => { l.prvky = po; }, list: l }; })(prostor())); zmena(); hlas(`Spojeno ${r.pouzite.length} → ${r.nove.length}${r.nove.some(e => e.uz) ? ', uzavřeno' : ''}.`); } },
  zaobli: { n: 'Zaoblení rohu', k: 'F', s: 'Upravit', async f() {
    const pol = () => cislo(polomer, V.jednotka === 'm' ? 2 : 0), ptejR = async t => { const h = await dotaz({ text: `${t}: poloměr ${pol()}, Enter = potvrdit, nebo napiš jiný`, cislo: true }); if (typeof h === 'number') polomer = max(0, h); };
    const pred = [...vyber].filter(e => e.t === 'cara' && !V.hladina(e.hl).zamek); // dvě vybrané úsečky: rovnou zaoblit, nic se nevybírá znovu
    if (pred.length === 2 && vyber.size === 2 && pred.every(e => e.b.length === 2 && !e.uz)) { const [a, b] = pred, I = OS.prusecik(a.b[0], a.b[1], b.b[0], b.b[1], false), dal = e => vzd(e.b[0], I) > vzd(e.b[1], I) ? e.b[0] : e.b[1]; if (I) { await ptejR('Zaoblení vybraných čar'); const n = OS.zaobli(a, dal(a), b, dal(b), polomer); if (!n) { hlas(`Poloměr ${pol()} se mezi ty čáry nevejde.`); return; } vyber.clear(); V.zmen(prostor(), [a, b], n); zmena(); hlas(polomer ? `Zaobleno poloměrem ${pol()}.` : 'Čáry spojené do ostrého rohu. Oblouk dostaneš, když napíšeš poloměr.'); return; } hlas('Vybrané čáry jsou rovnoběžné, roh z nich neudělám.'); }
    vyber.clear(); for (;;) { const a = await dotaz({ text: `První čára · poloměr ${pol()} (jiný rovnou napiš)`, jeden: true, cislo: true }); if (!a && a !== 0) return; if (typeof a === 'number') { polomer = max(0, a); continue; } const pa = naVykres(mys), f = (e, p) => OS.zaobli(a, pa, e, p, polomer), b = await dotaz({ text: `Druhá čára · poloměr ${pol()}`, jeden: true, nahledNad: e => f(e, naVykres(mys)), puvod: e => [a, e] }); if (!b) return; const n = f(b, naVykres(mys)); if (!n) { hlas('Tenhle roh zaoblit nejde. Funguje to na dvě úsečky nebo na roh jedné lomené čáry.'); continue; } V.zmen(prostor(), a === b ? [a] : [a, b], a === b ? n : n.slice(0, 2)); if (n.length > 2) V.zmen(prostor(), [], n.slice(2)); zmena(); } } },
  protahni: { n: 'Protažení', k: 'S', s: 'Upravit', async f() { vyber.clear(); posledniOkno = null; await dotaz({ text: 'Okno zprava doleva přes konce, které se mají posunout (Enter = hotovo)', vyber: true, oknem: true }); if (!vyber.size || !posledniOkno) throw new Konec(); const o = posledniOkno, s = [...vyber], a = await bod('Z bodu'); if (!a) return; const f = b => s.map(e => OS.protahni(e, o, [b[0] - a[0], b[1] - a[1]])), b = await bod('Do bodu', { od: a, nahled: f, skryj: new Set(s) }); if (!b) return; vyber.clear(); zamen(s, f(b)); } },
  rozbij: { n: 'Rozbití', k: 'X', s: 'Upravit', async f() { const s = await prvky('Co rozbít'), n = []; for (const e of s) { if (e.t === 'cara' && (e.b.length > 2 || e.uz)) n.push(...OS.naUseky(e)); else if (e.t === 'blok' && V.bloky.get(e.nazev) && !OS.maObraz(V, e.nazev)) { const b = V.bloky.get(e.nazev), m = M.nasob([cos(e.uhel) * e.sx, sin(e.uhel) * e.sx, -sin(e.uhel) * e.sy, cos(e.uhel) * e.sy, ...e.p], M.posun(-b.baze[0], -b.baze[1])), vz = q => { const r = { ...q }; if (q.hl === '0') r.hl = e.hl; if (r.barva === 0) delete r.barva; if (r.tl === -2) delete r.tl; delete r.z; return r; }; n.push(...b.prvky.filter(q => !q.sablona).map(q => vz(V.prevedVBloku(q, m))), ...(e.at || []).map(t => { const r = vz(t); delete r.tag; return r; })); } else if (e.t === 'kota') n.push(...V.kresbaKoty(e).map(q => { const r = { ...q, hl: e.hl }; delete r.barva; delete r.tl; return r; })); else n.push(e); } const l = prostor(), puv = new Set(s); V.zmen(l, s.filter(e => !n.includes(e)), n.filter(e => !puv.has(e))); zmena(); vyber.clear(); } },
  smaz: { n: 'Smazání', k: 'E', s: 'Upravit', async f() { const s = await prvky('Co smazat'); vyber.clear(); zamen(s, []); } },
  vzor: { n: 'Převzít vzhled', k: 'MA', s: 'Upravit', async f() { vyber.clear(); const e = await jeden('Odkud vzít vzhled'); if (!e) return; for (;;) { const c = await jeden('Komu ho dát'); if (!c) return; zamen([c], [OS.prevezmiVzhled(e, c)]); } } },
  vloz: { n: 'Vložení', k: 'VLOZ', s: '', async f() { const c = schranka; if (!c) { hlas('Schránka je prázdná.'); return; } const k = c.V.naMm() / V.naMm(), a = [c.o[0] * k, c.o[1] * k], q = prevezmi(c.V, c.p).map(e => k === 1 ? e : prv(e, M.meritko(k))), n = await umisti(q, a, { text: 'Kam vložit', kop: true, jednou: true }); if (n) { vyber = new Set(n); sipka = true; panely(); } } },
  zmer: { n: 'Vzdálenost', k: 'DI', s: 'Změřit', async f() { const a = await bod('Odkud'); if (!a) return; const b = await bod('Kam', { od: a }); if (b) { const j = ' ' + V.jednotka, d = V.jednotka === 'm' ? 3 : 1; hlas(`Délka ${cislo(vzd(a, b), d)}${j}, vodorovně ${cislo(abs(b[0] - a[0]), d)}, svisle ${cislo(abs(b[1] - a[1]), d)}`); } } },
  plocha: { n: 'Plocha', k: 'AA', s: 'Změřit', async f() { for (;;) { const p = await bod('Klikni dovnitř plochy', { bezChytu: true }); if (!p) return; const hr = oblastU(p); if (!Array.isArray(hr)) { hlas('Kolem toho bodu není uzavřená plocha.'); continue; } const k = V.naMm() / 1000; hlas('Plocha ' + cislo((abs(plocha(hr[0])) - hr.slice(1).reduce((s, h) => s + abs(plocha(h)), 0)) * k * k, 2) + ' m²'); } } },
  terenJak: { n: 'Jak na terén', k: 'TN', s: 'Terén', f: () => napoveda('Terén') },
  kalibruj: { n: 'Kalibrace podkladu', k: 'KP', i: ['calibrate'], f: () => kalibrujPodklad() },
  rozlozPdf: { n: 'Rozložit PDF', k: 'RP', i: ['pdfimport'], f: () => rozlozPdf() },
  xref: { n: 'Připojené výkresy', k: 'XR', i: ['externalreferences', 'reference'], s: 'Terén', f: () => pripojVykresy() },
  rovina: { n: 'Rovina v terénu', k: 'RV', i: ['grading', 'plato'], s: 'Terén', f: () => zadejRovinu() },
  prepocet: { n: 'Přepočítat terén', k: 'PT', s: 'Terén', f: () => prepoctiTeren() },
  vyskaT: { n: 'Výška terénu', k: 'VT', s: 'Terén', async f() { const T = terenV(); if (!T) return; const R = OS.pripravRoviny(V, T), c = h => OS.cislo(h, 2), tx = p => { const h = OS.vyskaV(T, R, p); return h ? c(h.nova) + (abs(h.nova - h.puvodni) > .005 ? ` (původně ${c(h.puvodni)}, ${h.nova > h.puvodni ? 'násyp' : 'výkop'} ${c(abs(h.nova - h.puvodni))})` : '') : 'mimo terén'; }; for (;;) { const p = await bod('Najeď na místo, klik zapíše výšku', { uKurzoru: tx }); if (!p) return; const h = OS.vyskaV(T, R, p); if (!h) { hlas('Tady terén není.'); continue; } const k = papir(), hl = naHladinu('Výškové kóty', 'Popis', 'Texty'); pridej({ t: 'cara', hl, b: [[p[0] - k, p[1]], [p[0] + k, p[1]]], uz: false }, { t: 'cara', hl, b: [[p[0], p[1] - k], [p[0], p[1] + k]], uz: false }, { t: 'text', hl, s: c(h.nova), v: 2 * k, p: [p[0] + 1.5 * k, p[1] + .6 * k], uhel: 0, zar: 0, svis: 1, styl: pismoV() }); hlas(tx(p)); } } },
  rezT: { n: 'Řez terénem', k: 'RT', s: 'Terén', async f() { const T = terenV(); if (!T) return; const a = await bod('Odkud řez'); if (!a) return; const b = await bod('Kam', { od: a, nahled: p => [{ t: 'cara', b: [a, p] }] }); if (!b) return; const o = OS.rezTerenem(V, T, a, b); if (o.length < 2) { hlas('V tom místě terén není.'); return; } await umisti(OS.kresliRez(V, T, o, papir(), pismoV()), [0, 0], { text: 'Kam řez vložit', kop: true, jednou: true }); } },
  vrstevnice: { n: 'Vrstevnice do výkresu', k: 'VV', i: ['contours'], s: 'Terén', f() { if (V.model.prvky.some(e => e.hl === OS.HLADINY_TERENU.puvodni)) { hlas('Vrstevnice už ve výkresu jsou, na hladině „' + OS.HLADINY_TERENU.puvodni + '“.'); return; } const n = OS.vrstevniceDoVykresu(V); if (!n) { hlas('Nenašla se žádná vrstevnice s výškou. Připoj výkres s vrstevnicemi (XR).'); return; } V.zmen(V.model, [], n.map(e => ({ ...e, spod: true }))); zmena(); hlas(`Zkopírováno ${n.length} čar. Táhni je za úchopy, pak PT. Terén se teď počítá z nich.`); } },
};
// ── panel nástrojů: skupiny podle toho, co člověk dělá ──
// Pole ve skupině = jedno tlačítko se šipkou. První je výchozí, pak platí poslední vybraný v nabídce. Psané příkazy se tím neřídí.
const PANEL = [
  ['Kreslení', ['cara', ['krivka', 'spline', 'hydro', 'zlom'], 'obdelnik', 'kruh', 'oblouk', 'srafa']],
  ['Stavba a bloky', ['knihovna', 'mistnost', 'steny', 'dvere', 'okno', 'schody', ['novyBlok', 'zmenBlok'], ['podklad', 'xref']]],
  ['Úpravy', ['presun', 'kopie', 'otoc', 'zrcadli', 'odsad', ['orizni', 'prodluz'], 'zaobli', 'smaz', 'pole', ['protahni', 'meritko'], ['spoj', 'rozbij', 'prerus2', 'prerus1'], 'vzor']],
  ['Kóty a popisy', [['kota', 'kotaSikma', 'kotaUhel', 'kotaDal'], 'text', 'odkaz', 'vyska', 'osa', ['zmer', 'plocha'], ['oblast', 'merPopisu']]],
  ['Automatizace', ['autokoty', 'tabMist', 'legenda', 'rozpiskaB']],
  ['Terén', ['rovina', 'vyskaT', 'rezT', 'vrstevnice', 'prepocet', 'terenJak']],
  ['Agent', ['pripominka', 'predat']]
];
// Varianty, na které se příkaz ptá na začátku. Klíč je písmeno volby, prázdný = příkaz se spustí běžně. Psaný příkaz variantu nedostane: začne první, schody se na tvar zeptají.
const VARIANTY = {
  kruh: [['s', 'Střed a poloměr'], ['d', '2 body (průměr)'], ['t', '3 body']],
  oblouk: [['b', '3 body'], ['s', 'Začátek, střed, konec'], ['c', 'Střed, začátek, konec'], ['r', 'Začátek, konec, poloměr']],
  srafa: [['', 'Klik do plochy'], ['b', 'Obrys po bodech']],
  schody: [['i', 'Rovné'], ['l', 'Do L'], ['u', 'Do U'], ['s', 'Do L, kosé stupně'], ['v', 'Do U, kosé stupně'], ['j', 'Jiný tvar, jedním klikem']],
  pole: [['', 'V řadě'], ['k', 'Do kruhu']]
};
{ // příkaz, který v rozdělení chybí, se přidá na konec své skupiny, ať z panelu nezmizí
  const kam = { Kreslit: 0, Bloky: 1, Upravit: 2, Popsat: 3, 'Změřit': 3, Automatizace: 4, 'Terén': 5, Agent: 6 }, jsou = PANEL.flat(3);
  for (const [k, p] of Object.entries(PRIKAZY)) if (p.s && !jsou.includes(k)) PANEL[kam[p.s] ?? 4][1].push(k);
}
const opsana = (a, b, c) => { const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (abs(d) < 1e-9) return null; const q = p => p[0] * p[0] + p[1] * p[1], s = [(q(a) * (b[1] - c[1]) + q(b) * (c[1] - a[1]) + q(c) * (a[1] - b[1])) / d, (q(a) * (c[0] - b[0]) + q(b) * (a[0] - c[0]) + q(c) * (b[0] - a[0])) / d]; return { s, r: vzd(s, a), d }; }; // kružnice třemi body
let polePocet = 3, odsazeni = 100, polomer = 0, posledniOkno = null;
const prerusit = async dva => { let e = vyber.size === 1 ? [...vyber][0] : null; for (;;) { if (!e) { vyber.clear(); e = await jeden(dva ? 'Kterou čáru přerušit' : 'Kterou čáru rozdělit'); if (!e) return; } vyber = new Set([e]); sipka = true; const c = e, p = await bod(dva ? 'První bod mezery' : 'Ve kterém bodě'); if (!p) { vyber.clear(); return; } const q = dva ? await bod('Druhý bod mezery', { od: p, nahled: w => OS.prerus(c, p, w) || [], skryj: new Set([c]) }) : undefined; vyber.clear(); if (q === null) return; const n = OS.prerus(c, p, q); if (n) { zamen([c], n); hlas(dva ? 'Přerušeno.' : `Rozděleno na ${n.length}.`); } else hlas(c.t === 'kruh' && !dva ? 'Kružnice jde přerušit jen mezi dvěma body, příkaz BR.' : 'V tomhle místě to rozdělit nejde.'); e = null; } };
const orezy = async rez => { // Shift při kliknutí udělá opak
  vyber.clear(); const protina = (e, h) => h.some(q => q[2] !== e && e.b.some((w, i) => i && prusecik(e.b[i - 1], w, q[0], q[1])));
  const f = (e, p, z = e) => { if (rez !== shift) { const h = V.rovne(prostor(), V.rozloz(e).o).filter(q => q[2] !== z), n = OS.orizni(e, p, h); return n || (e.t === 'cara' && !e.uz && !protina(e, h) ? [] : null); } const n = OS.prodluz(e, p, V.rovne(prostor()).filter(q => q[2] !== z)); return n && [n]; }; // úsečka, kterou nic neprotíná, zmizí celá
  const text = rez ? 'Klikni na kus, který má zmizet, nebo do prázdna a veď ořezávací čáru (Shift = prodloužit)' : 'Klikni u konce, který se má protáhnout, nebo do prázdna a veď čáru přes konce (Shift = oříznout)', jen = e => /^(cara|kruh|oblouk)$/.test(e.t);
  for (;;) {
    const e = await dotaz({ text, jeden: true, jen, mimo: true, nahledNad: q => f(q, naVykres(mys)), puvod: q => [q] }); if (!e) return;
    if (e.mimo) { // ořezávací čára: vezme všechno, co kříží
      const a = e.mimo, cara = b => OS.podelCary(V, prostor().prvky, a, b, f), b = await bod('Druhý konec ořezávací čáry', { od: a, bezChytu: true, tazeno: true, nahled: q => { const { st, no } = cara(q); return [...st.map(w => ({ ...w, barva: '#e5484d', tl: .5 })), ...no.map(w => ({ ...w, barva: '#3fae49', tl: .5 })), { t: 'cara', uz: false, hl: hladina, b: [a, q], barva: '#ff9d2e', typ: 'Continuous' }]; } });
      if (!b) continue; const { st, no } = cara(b); if (st.length) { V.zmen(prostor(), st, no); zmena(); hlas(`${rez !== shift ? 'Oříznuto' : 'Prodlouženo'}: ${st.length}.`); } else hlas('Ořezávací čára nic nekříží.'); continue;
    }
    const n = f(e, naVykres(mys)); if (n) { V.zmen(prostor(), [e], n); zmena(); } else hlas(rez !== shift ? 'Tenhle kus oříznout nejde.' : 'V tom směru není nic, k čemu prodloužit.');
  }
};
// ── autokóty: čára přes stěny, nebo vybrané prvky ──
const autokoty = async () => {
  const s = [...vyber], T = 1 / V.naMm(), z = { t: 'kota', hl: naHladinu('Kóty'), ...stylNoveKoty() }; let celk = true, pr = null, u = null, body = [];
  if (s.length) { for (const e of s) { const o = OS.otvor(e); if (o) for (const k of [-1, 1]) body.push([e.p[0] + cos(e.uhel) * k * o.s / 2 * T, e.p[1] + sin(e.uhel) * k * o.s / 2 * T]); else if (OS.mistnost(e)) { const r = OS.ramMistnosti(V, e); body.push([r[0], r[1]], [r[2], r[3]], [r[0], r[3]], [r[2], r[1]]); } else if (e.b) body.push(...e.b.map(q => [q[0], q[1]])); else if (e.s) body.push(e.s); } vyber.clear(); }
  else {
    const a = await bod('Začátek čáry přes to, co chceš okótovat'); if (!a) return; const b = await bod('Konec čáry', { od: a, nahled: p => [{ t: 'cara', b: [a, p] }] }); if (!b) return; const l = vzd(a, b), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; u = atan2(d[1], d[0]); pr = d;
    for (const [p, q, e] of V.rovne(prostor(), ram([a, b]))) { if (OS.otvor(e) || e.t === 'blok' && !OS.mistnost(e) || /^(osy?|guidelines?|kóty|texty?|popis|defpoints|vybavení|zti)/i.test(e.hl) || /cerch|čerch|izol/i.test((e.typ || '') + V.hladina(e.hl).typ)) continue; const w = prusecik(a, b, p, q), lp = vzd(p, q); if (w && abs(((q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1]) / lp) < .9) body.push([w[0], w[1]]); }
    for (const e of prostor().prvky) { const o = OS.otvor(e); if (!o || abs(sin(e.uhel - u)) > .02) continue; const t = (e.p[0] - a[0]) * d[0] + (e.p[1] - a[1]) * d[1], n = abs((e.p[0] - a[0]) * d[1] - (e.p[1] - a[1]) * d[0]); if (n < o.t / 2 * T * 1.5 + 5 * T) for (const k of [-1, 1]) { const x = t + k * o.s / 2 * T; if (x > 0 && x < l) body.push([a[0] + d[0] * x, a[1] + d[1] * x]); } }
  }
  const retez = p => { let D = pr; if (!D) { const o = ram(body), svisle = p[1] > o[1] && p[1] < o[3] && (p[0] < o[0] || p[0] > o[2]); D = svisle ? [0, 1] : [1, 0]; } const n = [-D[1], D[0]], t = q => q[0] * D[0] + q[1] * D[1], h = q => (q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1], r = []; for (const q of body.slice().sort((a, b) => t(a) - t(b))) { const m = r[r.length - 1]; if (m && abs(t(q) - t(m)) < 2 * T) { if (abs(h(q)) < abs(h(m))) r[r.length - 1] = q; } else r.push(q); } if (r.length < 2) return []; const U = atan2(D[1], D[0]), o = r.slice(1).map((b, i) => ({ ...z, a: r[i], b, p, uhel: U })); if (celk && r.length > 2) { const sm = h(r[0]) > 0 ? -1 : 1, w = 8 * papir() * sm; o.push({ ...z, a: r[0], b: r[r.length - 1], p: [p[0] + n[0] * w, p[1] + n[1] * w], uhel: U }); } return o; };
  if (body.length < 2) { hlas('Nenašla jsem dva body ke kótování. Veď čáru přes stěny, nebo nejdřív prvky vyber.'); return; }
  for (;;) { const p = await bod('Kam s řetězcem', { nahled: retez, volby: { c: celk ? 'Bez celkové kóty' : 'S celkovou kótou' } }); if (p === null) return; if (p === 'c') { celk = !celk; continue; } const n = retez(p); if (n.length) pridej(...n); return; }
};
// ── skica místností ──
const NAZVY_M = ['Obývací pokoj + KK', 'Kuchyně', 'Ložnice', 'Pokoj', 'Koupelna', 'WC', 'Chodba', 'Zádveří', 'Technická místnost', 'Sklad', 'Pracovna', 'Garáž']; let nazevM = NAZVY_M[0], schU = 0; const nastSch = { n: 18, b: 280, v: 175, kv: 3150, s: 1000, rez: true, tvar: 'I', strana: 'L', n1: 9, r: 800, od: 'vnejsi', jal: 'P', kde: 'H' }, uzkeKose = o => { const r = OS.rozvrhSchodu(o); return r.kosych && r.uvnitr < OS.KOSY_MIN - .5 ? ` Kosé stupně mají u vnitřní hrany jen ${round(r.uvnitr)} mm, má být aspoň ${OS.KOSY_MIN}. Přidej výšky, nebo zúž rameno.` : ''; };
const zalozHl = (n, barva, tl) => { if (!V.hladiny.has(n)) V.hladiny.set(n, { nazev: n, barva, tl, typ: 'Continuous', vid: true, zamek: false, tisk: true, zm: true }); return n; }, vsechnyMist = () => V.model.prvky.filter(OS.mistnost), dalsiM = () => '1.' + String(vsechnyMist().reduce((m, e) => max(m, +(OS.hodnotyBloku(e).CISLO || '').split('.').pop() || 0), 0) + 1).padStart(2, '0');
const maSteny = () => V.model.prvky.some(e => e.hl === 'Konstrukce v řezu' || OS.otvor(e)); // výkres, který už stěny nebo otvory má, další stěny nenabízí
const skicuj = async () => {
  let poprve = true; vlastnosti(); const hl = () => zalozHl('Místnosti', 7, .3), U = 1 / V.naMm(), K = 50 * U;
  for (;;) {
    const m = OS.magnety(V, prostor().prvky, new Set(), mezera), t = () => 10 / P().k, prvni = q => { const x = OS.prichyt(m, t(), { x0: q[0], x1: q[0] }), y = OS.prichyt(m, t(), { y0: q[1], y1: q[1] }); return [x === null ? round(q[0] / K) * K : q[0] + x, y === null ? round(q[1] / K) * K : q[1] + y]; };
    const A = await bod(`${nazevM}: první roh (nebo táhni)`, { magnet: prvni, nahled: q => [{ t: 'kruh', s: q, r: 3 / P().k }], volby: vsechnyMist().length && !maSteny() ? { sm: 'Udělat z místností stěny' } : {} }); if (!A) return; if (A === 'sm') { setTimeout(() => spust('steny')); return; } const a = A;
    const druhy = q => { const L0 = q[0] < a[0], D0 = q[1] < a[1], x = OS.prichyt(m, t(), { [L0 ? 'x0' : 'x1']: q[0] }), y = OS.prichyt(m, t(), { [D0 ? 'y0' : 'y1']: q[1] }), z = dyn.d !== null, w = dyn.u !== null; return [z ? q[0] : x === null ? a[0] + round((q[0] - a[0]) / K) * K : q[0] + x, w ? q[1] : y === null ? a[1] + round((q[1] - a[1]) / K) * K : q[1] + y]; };
    const f = q => { const r = ram([a, q]); return OS.vytvorMistnost(V, { w: (r[2] - r[0]) / U, h: (r[3] - r[1]) / U, m: merT() }, [r[0], r[1]], 0, hl(), { CISLO: dalsiM(), NAZEV: nazevM }, pismoV()); };
    const B = await bod('Protější roh, nebo napiš šířku, Tab a výšku', { od: a, rozmer: true, orto: false, tazeno: true, magnet: druhy, nahled: q => [f(q)] }); if (!B) return; if (vzd(a, B) > 100 * U) { pridej(f(B)); panely(); if (cvicny === V) return; if (poprve && !maSteny()) hlas('Kresli další místnost. Až budou všechny, klikni dole na „Udělat z místností stěny“.'); poprve = false; }
  }
};
const panelMist = () => { const s = vsechnyMist(), c = s.reduce((q, e) => { const o = OS.mistnost(e); return q + o.w * o.h / 1e6; }, 0); return [...radek('Mezera (mm)', el('input', { value: mezera, 'aria-label': 'Mezera mezi místnostmi', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); if (h >= 0) mezera = h; prikaz.focus(); } })), el('i', { className: 'cele', textContent: `Místností ${s.length}, celkem ${cislo(c, 2)} m²` })]; };
const blokTabulky = (s, p) => { const k = papir(), n = 'OS-TABMIST-' + Date.now().toString(36).toUpperCase(); V.bloky.set(n, { nazev: n, baze: [0, 0], prvky: OS.tabulkaMistnosti(V, s, k, pismoV()) }); return { t: 'blok', nazev: n, hl: naHladinu('Tabulka', 'Texty'), p, sx: 1, sy: 1, uhel: 0, at: [] }; };
const obnovTabulku = tvrde => { const s = vsechnyMist(); let z = false; if (!s.length) return z; for (const l of V.listy) { if (tvrde && l.prvky.some(q => q.t === 'blok' && /^OS-TABMIST-/.test(q.nazev))) z = true; const m = OS.obnovTabulky(V, l.prvky, s); if (m) { V.zmen(l, [...m.keys()], [...m.values()]); z = true; } } if (z) zmena(); return z; }; // po změně místnosti se přepočítá sama, před uložením a tiskem pro jistotu znovu
// ── bloky: vlastní, z výkresu a z pluginů ──
const zmenBloky = (d, u, list) => { const pred = V.bloky; V.zapis({ d: () => { V.bloky = new Map(V.bloky); d(); V.zahod(); }, u: () => { V.bloky = pred; if (u) u(); V.zahod(); }, list }); };
const sRozmery = e => !!(OS.otvor(e) || OS.mistnost(e) || OS.schody(e) || OS.zarizeni(e)?.b.par || OS.pripominka(e) || OS.jeZnacka(e) || /^OS-TABMIST-/.test(e.nazev)), vlozka = n => { const b = V.bloky.get(n); return { t: 'blok', hl: hladina, nazev: n, p: [0, 0], sx: 1, sy: 1, uhel: 0, at: b.prvky.filter(q => q.sablona).map(q => { const t = kopie(q); delete t.sablona; delete t.vyzva; return { ...t, p: [q.p[0] - b.baze[0], q.p[1] - b.baze[1]] }; }) }; };
let edB = null; // rozdělaná úprava bloku: blok se otevře jako samostatná plocha
const upravBlok = n => {
  const b = V.bloky.get(n); if (!b) return; if (b.xref || b.docasny) { hlas('Tenhle blok je připojený výkres, tady upravit nejde.'); return; } if (sRozmery({ t: 'blok', nazev: n })) { hlas('Tenhle blok má rozměry, změníš je vpravo ve Vlastnostech. Na čáry ho rozbije X.'); return; }
  if (edB) konecBloku(true); const k1 = !L.model && !uvnitrVyrezu, l = { nazev: `Blok ${n}`, model: true, k1, prvky: b.prvky.slice() }; edB = { n, b, l, p0: l.prvky, zpet: L, znacka: V.zpetne[V.zpetne.length - 1] }; V.dalsi = []; prejdi(l); hlas('Kreslíš uvnitř bloku. Hotovo změní všechny jeho kusy ve výkresu.');
};
const konecBloku = (uloz, kam) => {
  const q = edB; if (!q) return; if (bezi) zrus(); edB = null; V.zpetne.length = V.zpetne.lastIndexOf(q.znacka) + 1; V.dalsi = []; pohledy.delete(q.l); const ma = (p, v = new Set()) => p.some(e => e.t === 'blok' && (e.nazev === q.n || !v.has(e.nazev) && (v.add(e.nazev), V.bloky.has(e.nazev) && ma(V.bloky.get(e.nazev).prvky, v))));
  if (uloz && q.l.prvky !== q.p0) { const p = q.l.prvky.filter(e => !ma([e])), nb = { ...q.b, prvky: p, zm: true, puv: q.b.puv || q.b.prvky.map(e => e.z).filter(Boolean) }; zmenBloky(() => V.bloky.set(q.n, nb)); neulozeno = true; zalohuj(); hlas(p.length < q.l.prvky.length ? 'Blok je změněný. Sám sebe v sobě mít nemůže, tu část jsem vynechala.' : `Blok „${q.n}“ je změněný všude.`); }
  prejdi(kam || q.zpet);
};
let mojeB = []; const nactiMoje = async () => { try { mojeB = (await db(s => s.getAll())).filter(q => q && q.moje).sort((a, b) => a.moje.localeCompare(b.moje, 'cs')); } catch { mojeB = []; } if (!$('#knihovna').hidden) kresliKnihovnu(); };
const doMych = async n => { const z = OS.prazdny(V.jednotka === 'm' ? 'm' : 'mm'), k = V.naMm() / z.naMm(), b = V.bloky.get(n); z.zmen(z.model, [], prevezmi(V, [vlozka(n)], z).map(e => k === 1 ? e : preved(e, M.meritko(k)))); await db(s => s.put({ moje: n, dxf: OS.zapis(z), d: obrysVykresu(b) }, 'moje ' + n)); await nactiMoje(); hlas(`„${n}“ je v Mých blocích, najdeš ho v každém výkresu přes KN.`); };
const cesta = d => { const o = ram(d.flatMap(q => q[0])), k = 46 / max(o[2] - o[0], o[3] - o[1], 1e-9), kr = Math.ceil(d.reduce((q, w) => q + w[0].length, 0) / 5000); return d.map(([b, uz]) => 'M' + b.filter((_, i) => i % kr === 0 || i === b.length - 1).map(q => `${((q[0] - (o[0] + o[2]) / 2) * k + 27).toFixed(1)} ${(27 - (q[1] - (o[1] + o[3]) / 2) * k).toFixed(1)}`).join('L') + (uz ? 'Z' : '')).join(''); };
const obrysBloku = p => cesta(p.map(e => [e.t === 'cara' ? OS.narovnej(e.b, e.uz) : e.t === 'kruh' ? OS.oblouk(e.s, e.r, 0, 2 * PI) : OS.oblouk(e.s, e.r, e.a0, e.a1), e.uz]));
const obrysy = new WeakMap(), obrysVykresu = b => { if (!obrysy.has(b)) obrysy.set(b, cesta(V.rozloz({ t: 'blok', hl: '0', nazev: b.nazev, p: [0, 0], sx: 1, sy: 1, uhel: 0, at: [] }).g.flatMap(g => g.k === 'cara' ? [[g.b, g.uz]] : g.hr ? g.hr.map(h => [h, true]) : []))); return obrysy.get(b); };
let kategorie = '';
const rezySkupin = new Set();
const zobrazKnihovnu = otevrit => {
  $('#knihovna').hidden = !otevrit;
  $('#katalog').setAttribute('aria-expanded', String(otevrit));
  if (otevrit) {
    kategorie = '';
    $('#hledejBlok').value = '';
    kresliKnihovnu();
    $('#obsahKnihovny').scrollTop = 0;
    $('#hledejBlok').focus();
  } else prikaz.focus();
  obnovLekci();
};
const kartaBloku = b => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 54 54');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', b.d);
  s.append(p);
  return el('button', {
    title: b.n + (b.m ? ' – pravým tlačítkem další možnosti' : ' – vložit do výkresu'),
    onclick: () => { zobrazKnihovnu(false); b.f(); },
    oncontextmenu: e => { e.preventDefault(); if (b.m) ukazNabidku(b.m, e); }
  }, s, el('span', { textContent: b.n }), ...(b.rozmer ? [el('small', { textContent: b.rozmer })] : []));
};
const synonymaBloku = {
  'WC':'toaleta záchod klozet', 'WC závěsné':'toaleta záchod klozet',
  'Gauč':'pohovka sedačka', 'Stůl':'jídelní', 'Stůl kulatý':'jídelní',
  'Květina':'kytka kytky kyticky květináč', 'Pokojová rostlina':'kytka květina květináč',
  'Sprcha':'sprchový kout', 'Lednice':'chladnička', 'Varná deska':'sporák'
};
const kresliKnihovnu = () => {
  const q = bezHacku($('#hledejBlok').value.trim()), G = new Map(), skupiny = new Set();
  const dej = (g, n, d, f, m, rozmer, alias = '') => {
    skupiny.add(g);
    if ((kategorie && kategorie !== g) || !bezHacku(n + ' ' + g + ' ' + alias).includes(q)) return;
    if (!G.has(g)) G.set(g, []);
    G.get(g).push({ n, d: typeof d === 'function' ? d() : d, f, m, rozmer });
  };
  const znam = new Set(OS.KNIHOVNA.filter(b => !b.par).map(b => OS.cistyBlok(b.n)));
  for (const m of mojeB) dej('Moje bloky', m.moje, m.d, () => vlozMuj(m), [['Vložit', () => vlozMuj(m)], null, ['Odebrat z Mých bloků', async () => { await db(s => s.delete('moje ' + m.moje)); await nactiMoje(); hlas(`„${m.moje}“ je z Mých bloků pryč. Ve výkresech zůstal.`); }]]);
  for (const b of V.bloky.values()) if (!/^\*|^_|^OS[-_]|^Podklad /.test(b.nazev) && !b.xref && !b.docasny && !znam.has(b.nazev) && !OS.zarizeni({ t: 'blok', nazev: b.nazev })) dej('V tomhle výkresu', b.nazev, () => obrysVykresu(b), () => vlozBlok(b.nazev), [['Vložit', () => vlozBlok(b.nazev)], ['Upravit blok', () => upravBlok(b.nazev)], ['Dát do Mých bloků', () => doMych(b.nazev)]]);
  for (const b of OS.KNIHOVNA) {
    const par = { ...b.par, ...b.posl, rez:!!b.rez && rezySkupin.has(b.sk) };
    const velikost = b.par ? (par.h ? par.s + ' × ' + par.h : 'Ø ' + par.s) + ' mm' : '';
    const rozmer = velikost || (b.rez ? (par.rez ? 'Řez' : 'Půdorys') : '');
    dej(b.sk, b.n, () => obrysBloku(OS.prvkyBloku(null, b, par)), () => vlozZKnihovny(b, par), null, rozmer, synonymaBloku[b.n]);
  }
  if (kategorie && !skupiny.has(kategorie)) { kategorie = ''; kresliKnihovnu(); return; }
  const obsah = $('#obsahKnihovny');
  $('#kategorie').replaceChildren(...['', ...skupiny].map(g => el('button', {
    textContent: g || 'Vše', 'aria-pressed': String(g === kategorie),
    onclick: () => { kategorie = g; kresliKnihovnu(); obsah.scrollTop = 0; $('#hledejBlok').focus(); }
  })));
  obsah.replaceChildren(...[...G].flatMap(([g, x]) => [
    el('h3', { textContent: g + ' · ' + x.length },
      ...(OS.KNIHOVNA.some(b => b.sk === g && b.rez) ? [
        prepinacPohledu(rezySkupin.has(g), rez => {
          if (rez) rezySkupin.add(g); else rezySkupin.delete(g);
          kresliKnihovnu();
        }, 'Náhledy – ' + g)
      ] : [])),
    el('div', {}, ...x.map(kartaBloku))
  ]));
  if (!G.size) obsah.append(el('p', { textContent: 'Žádné bloky. Zkus jiné slovo nebo změň kategorii.' }));
};
const vlozJako = async (n, f, co) => { if (bezi) zrus(); const ja = bezi = { n, ...co }; try { await f(); } catch (e) { if (!(e instanceof Konec)) { console.error(e); hlas('Tohle se nepovedlo: ' + e.message); } } if (bezi === ja) { bezi = null; klid(); } };
const vlozZKnihovny = (b, par) => {
  const s = [];
  const obnov = () => { s[0] = OS.zKnihovny(V,b,zalozHl(b.hl || 'Vybavení',8,.15),par); };
  return vlozJako('knihovna', async () => {
    vlastnosti();
    for (;;) {
      obnov();
      const vlozeno = await umisti(s, [0,0], { text:b.n + ': kam', kop:true, jednou:true });
      if (!vlozeno || cvicny === V) return;
    }
  }, { b, par, zmen: z => {
    Object.assign(par,z);
    if (b.par) b.posl = { s:par.s, h:par.h };
    obnov();
    vlastnosti();
    prikaz.focus();
    sipka = true;
  } });
};
const prepinacPohledu = (rez, zmen, popis) => el('div', {
  className:'pohled', role:'group', 'aria-label':popis
}, ...['Půdorys','Řez'].map((nazev,i) => el('button', {
  textContent:nazev, 'aria-pressed':String(rez === !!i),
  onclick:() => { if (rez !== !!i) zmen(!!i); }
})));
const poleZarizeni = (q, f) => {
  const pohled = q.b.rez ? radek('Zobrazení', prepinacPohledu(q.rez, rez => {
    zaznamLekce('prepnuto');
    f({ rez });
    prikaz.focus();
  }, 'Zobrazení předmětu')) : [];
  return [...pohled, ...rozmeryZarizeni(q,f)];
};
const rozmeryZarizeni = (q, f) => [['s', q.h ? 'Šířka (mm)' : 'Průměr (mm)'], ['h', 'Hloubka (mm)']].filter(([k]) => q[k]).flatMap(([k, n]) => radek(n, el('input', { value: q[k], inputMode: 'numeric', 'aria-label': n, onchange: x => { const h = round(parseFloat(x.target.value.replace(',', '.'))); if (h >= 30 && h < 1e5) f({ [k]: h }); else x.target.value = q[k]; } })));
const vlozBlok = n => vlozJako('blok', () => umisti([vlozka(n)], [0, 0], { text: n + ': kam', kop: true, jednou: true }));
const vlozMuj = m => vlozJako('blok', async () => { const z = OS.cti(m.dxf), k = z.naMm() / V.naMm(), s = prevezmi(z, z.model.prvky).map(e => ({ ...(k === 1 ? e : prv(e, M.meritko(k))), hl: hladina })); await umisti(s, [0, 0], { text: m.moje + ': kam', kop: true, jednou: true }); });
// ── připojené výkresy a terén ──
const refy = new Map(); // výkresy načtené v tomhle okně, podle jména; obsah reference se do souboru nezapisuje
const chybiRefy = () => OS.xrefy(V).filter(q => q.chybi).map(q => q.b.xref.replace(/^.*[\\/]/, '').replace(/\.dwg$/i, ''));
const pripojVykresy = async () => {
  const L0 = OS.xrefy(V); if (!L0.length) { hlas('Tenhle výkres žádné reference nemá. Cizí DXF pod výkres dáš příkazem PK.'); return; }
  const s = await new Promise(ok => { const i = el('input', { type: 'file', accept: '.dxf,.dwg', multiple: true }); i.onchange = () => ok([...i.files]); i.oncancel = () => ok([]); hlas('Vyber DXF: ' + L0.map(q => q.b.xref.replace(/^.*[\\/]/, '').replace(/\.dwg$/i, '')).join(', ')); i.click(); }); if (!s.length) return;
  for (const f of s) refy.set(OS.jmenoSouboru(f.name), OS.cti(textVykresu(await f.arrayBuffer()))); const n = OS.pripojXrefy(V, refy), ch = chybiRefy(); terenPam = null; zmena(); ukazVse(); hlas(n ? `Připojeno: ${n}.${ch.length ? ` Chybí: ${ch.join(', ')}.` : ''}` : `Jména nesedí. Výkres hledá: ${ch.join(', ')}.`);
};
let refVyb = null; const jmenoRefu = q => q.xref.replace(/^.*[\\/]/, '').replace(/\.(dwg|dxf)$/i, '');
const seznamRefu = () => { const b = $('#refy'); if (!b || !V) return; const X = OS.xrefy(V), P = [...new Set(V.model.prvky.filter(e => e.t === 'blok' && e.nazev.startsWith('Podklad ')).map(e => e.nazev))], oko = (vid, f, n) => el('button', { textContent: vid ? '●' : '○', title: vid ? 'Skrýt' : 'Ukázat', 'aria-label': `${n}: ${vid ? 'skrýt' : 'ukázat'}`, onclick: e => { e.stopPropagation(); f(); } }), chybi = X.filter(q => q.chybi).length, pc = $('#refPocet'); pc.textContent = X.length + P.length ? String(X.length + P.length) + (chybi ? ' !' : '') : ''; pc.className = chybi ? 'chybi' : '';
  if (refVyb && !X.some(q => q.b.nazev === refVyb) && !P.includes(refVyb)) refVyb = null; const rad = (kl, deti) => el('div', { className: 'dite' + (refVyb === kl ? ' vyb' : ''), onclick: () => { refVyb = refVyb === kl ? null : kl; seznamRefu(); }, ondblclick: () => { const e = V.model.prvky.find(q => q.t === 'blok' && q.nazev === kl); if (e) { const o = V.rozloz(e).o, p = pohledy.get(L); if (o[0] <= o[2] && L.model) { p.x = (o[0] + o[2]) / 2; p.y = (o[1] + o[3]) / 2; p.k = min(W / max(1e-9, o[2] - o[0]), H / max(1e-9, o[3] - o[1])) * .9; kresli(); } } } }, ...deti);
  const r = [el('div', { className: 'koren' }, el('span', { textContent: jmeno })), ...X.map(({ b: q, chybi }) => { const n = jmenoRefu(q), hl = [...V.hladiny.values()].filter(h => h.nazev.startsWith(q.nazev + '|')), vid = hl.some(h => h.vid); return rad(q.nazev, [chybi ? el('button', { textContent: '+', title: 'Vybrat soubor', 'aria-label': `Připojit ${n}`, onclick: e => { e.stopPropagation(); pripojVykresy(); } }) : oko(vid, () => { for (const h of hl) V.zmenHladinu(h.nazev, { vid: !vid }); zmena(); }, n), el('span', { textContent: n, title: q.xref }), el('small', { className: chybi ? 'chybi' : '', textContent: chybi ? 'chybí' : 'připojeno' })]); }), ...P.map(n => { const h = V.hladina('Podklad'); return rad(n, [oko(h.vid, () => { V.zmenHladinu('Podklad', { vid: !h.vid }); zmena(); }, n), el('span', { textContent: n.slice(8) }), el('small', { textContent: OS.maObraz(V, n) ? OS.jePdf(n) ? 'PDF sken' : 'obrázek' : OS.jePdf(n) ? 'PDF' : 'podklad' })]); })];
  b.replaceChildren(...r, ...(r.length > 1 ? [] : [el('i', { textContent: 'Výkres žádné reference nemá. „Připojit“ dosadí výkresy, na které se soubor odkazuje, „Podklad“ vloží cizí výkres, PDF nebo obrázek pod kresbu.' })]));
  const q = X.find(w => w.b.nazev === refVyb), e = refVyb && V.model.prvky.find(w => w.t === 'blok' && w.nazev === refVyb), bl = refVyb && V.bloky.get(refVyb); $('#refInfo').replaceChildren(...(refVyb ? [el('b', { textContent: q ? jmenoRefu(q.b) : refVyb.slice(8) }), el('span', { textContent: q ? `Cesta v souboru: ${q.b.xref}` : 'Podklad vložený do výkresu' }), el('br'), el('span', { textContent: `${q && q.chybi ? 'Soubor není připojený.' : `Prvků: ${bl ? bl.prvky.length : 0}.`}${e ? ` Měřítko vložení ${cislo(abs(e.sx), 3).replace(/,?0+$/, '')}, otočení ${cislo(e.uhel * 180 / PI, 1)}°.` : ' Ve výkresu není vložená.'}` }), el('br'), el('span', { textContent: 'Dvojklik na řádek ji najde ve výkresu.' }), ...(!q && e ? [el('div', { className: 'radaB' }, el('button', { textContent: 'Kalibrovat dvěma body', onclick: () => spust('kalibruj') }), ...(OS.jdeRozlozit(V, refVyb) ? [el('button', { textContent: 'Rozložit na čáry', onclick: () => spust('rozlozPdf') })] : []))] : [])] : [el('span', { textContent: 'Klikni na referenci a uvidíš podrobnosti.' })])); };
let terenPam = null; const terenV = () => { if (!L.model) { hlas('Terén se upravuje v modelu.'); return null; } if (!terenPam || terenPam.v !== V || terenPam.p !== V.model.prvky) { const T = OS.teren(V); if (!T) { const ch = chybiRefy(); hlas(ch.length ? `Vrstevnice nevidím. Připoj je příkazem XR: ${ch.join(', ')}.` : 'Ve výkresu nejsou vrstevnice s výškou.'); return null; } terenPam = { v: V, p: V.model.prvky, T }; } return terenPam.T; };
const prepoctiTeren = () => { const T = terenV(); if (!T) return; const { smaz, nove, info: q } = OS.prepoctiTeren(V, { k: papir(), styl: pismoV() }); if (!smaz.length && !nove.length) { hlas('Ve výkresu není žádná rovina, zadáš ji příkazem RV.'); return; } V.zmen(V.model, smaz, nove); zmena(); hlas(q.roviny ? `Rovin ${q.roviny}: výkop ${cislo(q.vykop, 0)} m³, násyp ${cislo(q.nasyp, 0)} m³, upraveno ${cislo(q.plocha, 0)} m².${q.mimo > .5 ? ` Pozor, ${cislo(q.mimo, 0)} m² leží mimo zaměřený terén a nepočítá se.` : ''}${q.bez ? ` ${q.bez}× značka neleží v uzavřené čáře.` : ''}${q.chyby.length ? ' Rovina ' + q.chyby.join(', ') + '.' : ''}` : 'Žádná rovina nemá obrys, nové vrstevnice jsou pryč.'); };
const VYR = 'vyrovnat výkop a násyp', zadejRovinu = async () => {
  const T = terenV(); if (!T) return; let o = [...vyber].find(e => e.t === 'cara' && e.uz); if (!o) { vyber.clear(); o = await dotaz({ text: 'Obrys roviny (uzavřená čára)', jeden: true, jen: e => e.t === 'cara' && e.uz }); } if (!o) return;
  const b = OS.narovnej(o.b, true), stara = OS.roviny(V).find(q => q.obrys === o), p = stara ? stara.e.p : OS.stredObrysu(b), h0 = T.h(p), tx = OS.vyskyURohu(V, o, T), d = stara || { vyska: h0 === null ? 0 : round(h0 * 20) / 20, spad: 0, smer: 0, vykop: 1, nasyp: 1.5, rohy: null }, f = x => String(round(x * 100) / 100).replace('.', ',');
  const q = await formular('Rovina v terénu', [{ id: 'v', n: 'Výška (m n. m.)', h: cislo(d.vyska, 2) }, { id: 'j', n: 'Jak', v: ['podle výšky nahoře', VYR, ...(o.b.length < 13 ? ['výšky v rozích'] : [])], h: d.rohy ? 'výšky v rozích' : 'podle výšky nahoře' }, { id: 's', n: 'Spád (%)', h: f(d.spad) }, { id: 'vy', n: 'Svah výkopu 1 : (0 = zeď)', h: f(d.vykop) }, { id: 'na', n: 'Svah násypu 1 : (0 = zeď)', h: f(d.nasyp) }, ...(o.b.length < 13 ? [{ id: 'r', n: `Výšky v ${o.b.length} rozích po řadě`, h: (d.rohy || tx || o.b.map(w => T.h(w) ?? d.vyska)).map(w => cislo(w, 2)).join(' ') }] : [])], 'Spočítat'); if (!q) return;
  const n = { vyska: OS.cisloZ(q.v, d.vyska), spad: max(0, OS.cisloZ(q.s, 0)), smer: d.smer, vykop: max(0, OS.cisloZ(q.vy, 1)), nasyp: max(0, OS.cisloZ(q.na, 1.5)), rohy: null };
  if (q.j === 'výšky v rozích') { n.rohy = q.r.trim().split(/[;\s]+/).map(w => OS.cisloZ(w)); if (n.rohy.length !== o.b.length || !n.rohy.every(isFinite)) { hlas(`Obrys má ${o.b.length} rohů, napiš ${o.b.length} výšek oddělených mezerou.`); return; } n.vyska = n.rohy.reduce((a, w) => a + w, 0) / n.rohy.length; }
  else if (n.spad) { vyber.clear(); const k = await bod('Kam má rovina klesat', { od: p, nahled: w => [{ t: 'cara', b: [p, w] }] }); if (!k) return; n.smer = atan2(k[1] - p[1], k[0] - p[0]); }
  if (q.j === VYR) { const j = OS.pripravRoviny(V, T).filter(w => w.obrys !== o), v = OS.vyrovnejRovinu(T, [...j, { ...n, b, p }], j.length); if (v === null) { hlas('Pod obrysem není zaměřený terén.'); return; } n.vyska = v; }
  const e = OS.vytvorRovinu(V, n, p, papir(), pismoV()); V.zmen(V.model, stara ? [stara.e] : [], [e]); vyber.clear(); prepoctiTeren(); kresli();
};
// ── podklad: cizí DXF pod výkresem, zamčený ──
const vyberSoubor = () => new Promise(ok => { const i = el('input', { type: 'file', accept: '.dxf,.dwg,.pdf,.png,.jpg,.jpeg,.webp' }); i.onchange = () => ok(i.files[0] || null); i.oncancel = () => ok(null); i.click(); });
const vlozPodklad = async () => {
  if (!L.model || edB) { hlas('Podklad se vkládá do modelu.'); return; } const f = await vyberSoubor(); if (!f) return; hlas(`Čtu ${f.name}…`); await new Promise(r => setTimeout(r, 30)); if (/\.(pdf|png|jpe?g|webp)$/i.test(f.name) || /^(image\/|application\/pdf)/.test(f.type)) { await vlozPdf(f); return; } const z = OS.cti(textVykresu(await f.arrayBuffer())), n = 'Podklad ' + OS.cistyBlok(bezPripony(f.name)), o = z.rozsah(z.model); if (!o) { hlas('V tom souboru není nic vidět.'); return; }
  const je = V.model.prvky.find(e => e.t === 'blok' && e.nazev === n), zaloz = k => { const pred = V.bloky; V.bloky = new Map(V.bloky); OS.podklad(V, z, n, k, merT() / V.naMm()); const po = V.bloky; V.bloky = pred; zmenBloky(() => { V.bloky = po; }); };
  if (je) { zaloz(abs(je.sx)); zmena(); hlas('Podklad je aktualizovaný na stejném místě.'); return; }
  const ju = z.zaklad.hlav.$INSUNITS ? z.naMm() : 0, malo = max(o[2] - o[0], o[3] - o[1]) < 3000, q = await formular('Podklad', [{ id: 'j', n: 'Jednotky souboru', v: ['metry', 'centimetry', 'milimetry'], h: ju === 1000 || ju < 10 && malo ? 'metry' : ju === 10 ? 'centimetry' : 'milimetry' }, { id: 'k', n: 'Umístění', v: ['ukážu myší', 'na původní souřadnice'], h: 'ukážu myší' }], 'Vložit'); if (!q) return; const k = { metry: 1000, centimetry: 10, milimetry: 1 }[q.j] / V.naMm(), w = (o[2] - o[0]) * k, v = (o[3] - o[1]) * k;
  zaloz(k); if (!V.hladiny.has('Podklad')) V.zmenHladinu('Podklad', { nazev: 'Podklad', barva: 8, tl: .09, typ: 'Continuous', vid: true, zamek: true, tisk: true }); const e = { t: 'blok', spod: true, hl: 'Podklad', nazev: n, p: [0, 0], sx: k, sy: k, uhel: 0, at: [] };
  if (q.k !== 'ukážu myší') pridej({ ...e, p: [o[0] * k, o[1] * k] }); else { const p = pohledy.get(L); if (w * p.k < 40 || w * p.k > W * 3) p.k = min(W / w, H / v) * .6; kresli(); if (!await umisti([e], [0, 0], { text: 'Kam s levým dolním rohem podkladu', kop: true, jednou: true, lehke: V.bloky.get(n).prvky.length > 1500 ? [{ t: 'cara', hl: '0', uz: true, b: obd([0, 0], [w, v]) }] : undefined })) { hlas('Podklad zůstal nevložený.'); return; } }
  ukazVse(); hlas('Podklad leží pod výkresem na zamčené hladině. Posuneš ho po odemčení hladiny Podklad.');
};
// PDF a obrázek: blok v mm papíru. Vektorové PDF jsou čáry a texty, rastr je obrázek uložený v DXF
OS.poObrazku = () => kresli();
const DVA_BODY = 'změřím dvěma body', nactiObrazek = async f => { const data = new Uint8Array(await f.arrayBuffer()), i = await createImageBitmap(f), w = i.width * 25.4 / 150, h = i.height * 25.4 / 150; i.close(); return { w, h, prvky: [], obrazy: [{ b: [[0, 0], [w, 0], [0, h]], typ: f.type || (/png$/i.test(f.name) ? 'image/png' : /webp$/i.test(f.name) ? 'image/webp' : 'image/jpeg'), data }], meritka: [], preskoceno: {} }; }; // velikost odhadem pro 150 bodů na palec, přesně ji dá kalibrace
const vlozPdf = async f => {
  const pdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf', zaklad = OS.cistyBlok(f.name.replace(/\.[^.]*$/, '')) || 'soubor'; let S, n, P;
  try { if (pdf) { P = OS.ctiPdf(await f.arrayBuffer()); let i = 0; if (P.stran > 1) { const q = await formular('PDF má víc stránek', [{ id: 's', n: `Stránka (1 až ${P.stran})`, h: '1' }], 'Načíst'); if (!q) return; i = min(P.stran, max(1, parseInt(q.s) || 1)) - 1; } S = P.strana(i); n = `Podklad ${zaklad} PDF${P.stran > 1 ? ' s. ' + (i + 1) : ''}`; for (const o of S.obrazy) if (o.typ === 'raw') { o.data = await OS.png(o.w, o.h, o.kan, o.data); o.typ = 'image/png'; } } else { S = await nactiObrazek(f); n = 'Podklad ' + zaklad + ' obrázek'; } }
  catch (e) { hlas(pdf ? e.message : 'Obrázek se nepodařilo přečíst. Zkus PNG nebo JPG.'); return; }
  const sk = Object.entries(S.preskoceno).map(([k, p]) => `${k} (${p}×)`).join(', '), pozn = sk ? ` Přeskočeno: ${sk}.` : ''; if (!S.prvky.length && !S.obrazy.length) { hlas(`Na stránce není nic, co umím zobrazit.${pozn}`); return; }
  if (S.obrazy.reduce((a, o) => a + o.data.length, 0) > 4e7) { hlas('Obrázek má přes 40 MB, výkres by byl moc velký. Zmenši ho a vlož znovu.'); return; }
  const zaloz = () => { const pred = V.bloky; V.bloky = new Map(V.bloky); OS.podkladPdf(V, n, S, pismoV()); const po = V.bloky; V.bloky = pred; zmenBloky(() => { V.bloky = po; }); };
  if (V.model.prvky.some(e => e.t === 'blok' && e.nazev === n)) { zaloz(); zmena(); hlas('Podklad je aktualizovaný na stejném místě a ve stejném měřítku.' + pozn); return; }
  const nab = [...new Set([...S.meritka, MER, ...MERITKA])].map(m => '1:' + m), q = await formular(pdf ? 'Podklad z PDF' : 'Podklad z obrázku', [{ id: 'm', n: 'Měřítko', v: [...nab, DVA_BODY], h: S.meritka.length ? '1:' + S.meritka[0] : DVA_BODY }], 'Vložit'); if (!q) return;
  const k = (q.m === DVA_BODY ? MER : +q.m.slice(2)) / V.naMm(), w = S.w * k, v = S.h * k; zaloz(); if (!V.hladiny.has('Podklad')) V.zmenHladinu('Podklad', { nazev: 'Podklad', barva: 8, tl: .09, typ: 'Continuous', vid: true, zamek: true, tisk: true });
  const e = { t: 'blok', spod: true, hl: 'Podklad', nazev: n, p: [0, 0], sx: k, sy: k, uhel: 0, at: [] }, p = pohledy.get(L); if (w * p.k < 40 || w * p.k > W * 3) p.k = min(W / w, H / v) * .6; kresli();
  if (!await umisti([e], [0, 0], { text: 'Kam s levým dolním rohem podkladu', kop: true, jednou: true, lehke: S.prvky.length > 1500 || S.obrazy.length ? [{ t: 'cara', hl: '0', uz: true, b: obd([0, 0], [w, v]) }] : undefined })) { hlas('Podklad zůstal nevložený.'); return; }
  ukazVse(); if (q.m === DVA_BODY) await kalibrujPodklad(V.model.prvky.find(x => x.t === 'blok' && x.nazev === n)); else hlas(`Podklad leží pod výkresem v měřítku ${q.m}. Zkontroluj známou délku, měřítko opravíš příkazem KP.` + pozn);
};
const vybranyPodklad = jen => { const P = V.model.prvky.filter(e => e.t === 'blok' && e.nazev.startsWith('Podklad ') && (!jen || jen(e))); return P.find(e => e.nazev === refVyb) || P.find(e => vyber.has(e)) || (P.length === 1 ? P[0] : null); };
const kalibrujPodklad = async (e = vybranyPodklad()) => {
  if (!L.model) { hlas('Podklad se kalibruje v modelu.'); return; } if (!e) { hlas('Vyber podklad v seznamu Reference a spusť kalibraci znovu.'); return; }
  const a = await bod('Kalibrace: první bod známé délky v podkladu'); if (!a) return; const b = await bod('Druhý bod známé délky', { od: a, nahled: w => [{ t: 'cara', b: [a, w] }] }); if (!b) return; const l = hypot(b[0] - a[0], b[1] - a[1]); if (!l) { hlas('Body jsou na stejném místě.'); return; }
  const m = V.jednotka === 'm', h = await cisloZ(`Skutečná délka (${m ? 'm' : 'mm'})`, round(l * (m ? 1000 : 1)) / (m ? 1000 : 1)), n = OS.kalibruj(e, a, b, h); if (!n) { hlas('Délka musí být větší než nula.'); return; }
  V.zmen(V.model, [e], [n]); zmena(); kresli(); hlas(`Podklad je přepočítaný ${cislo(n.sx / e.sx, 4)}×.${/ (PDF( s\. \d+)?)$/.test(e.nazev) ? ` Odpovídá měřítku 1:${cislo(abs(n.sx) * V.naMm(), 1).replace(/,0$/, '')}.` : ''} První bod zůstal na místě.`); };
const rozlozPdf = async () => {
  const e = vybranyPodklad(q => OS.jePdf(q.nazev)); if (!e) { hlas('Vyber vektorové PDF v seznamu Reference a spusť příkaz znovu.'); return; } if (!OS.jdeRozlozit(V, e.nazev)) { hlas('Tohle PDF je sken. Na čáry ho rozložit nejde.'); return; } const N = OS.rozlozPodklad(V, e), sken = OS.maObraz(V, e.nazev); if (sken) N.pop(); // rámeček skenu zůstane v podkladu
  const po = t => N.filter(q => q.hl === OS.HL_PDF[t]).length, kolik = [po('cara'), po('text'), po('srafa')];
  for (const [h, b, tl] of [[OS.HL_PDF.cara, 7, .18], [OS.HL_PDF.text, 7, .18], [OS.HL_PDF.srafa, 8, .09]]) if (!V.hladiny.has(h) && N.some(q => q.hl === h)) V.zmenHladinu(h, { nazev: h, barva: b, tl, typ: 'Continuous', vid: true, zamek: false, tisk: true });
  V.zmen(V.model, sken ? [] : [e], N); refVyb = null; vyber.clear(); zmena(); kresli(); hlas(`PDF je rozložené: čáry ${kolik[0]}, texty ${kolik[1]}, šrafy ${kolik[2]}. Leží na hladinách PDF Čáry, PDF Texty a PDF Šrafy. Ctrl+Z vrátí podklad.`); };
// ── dveře a okna ──
const nastOtvor = { DVERE: { ...OS.VYCHOZI_OTVOR.DVERE }, OKNO: { ...OS.VYCHOZI_OTVOR.OKNO } }; let sPopisem = true, oznaceni = '';
const dalsiCislo = o => { let m = 0; for (const e of V.model.prvky) { const q = OS.otvor(e); if (!q || q.druh !== o.druh) continue; const a = (e.at || []).find(a => a.tag === (o.druh === 'DVERE' ? 'CISLO' : 'OZN')), c = a && a.s.match(/\d+/); if (!c) continue; if (OS.vyrobekOtvoru(q) === OS.vyrobekOtvoru(o)) return a.s; m = max(m, +c[0]); } return (o.druh === 'DVERE' ? '' : 'O') + String(m + 1).padStart(2, '0'); }; // stejný výrobek = stejné číslo
const vlozOtvor = async druh => {
  const hl = naHladinu('Okna a dveře', ...(druh === 'DVERE' ? ['Dveře'] : ['OKNA', 'Okna'])), U = 1 / V.naMm(), sZn = (o, z) => sPopisem && (L.model || uvnitrVyrezu) ? { ...o, m: merT(), d: OS.vychoziZnacka({ ...o, m: MER }, z) } : o, hod = o => ({ styl: pismoV(), hodnoty: { [druh === 'DVERE' ? 'CISLO' : 'OZN']: oznaceni || dalsiCislo(o) } }), novy = (o, p, u, z) => OS.vytvorOtvor(V, sZn(o, z), p, u, hl, hod(o));
  const misto = (q, vzdal) => { // kam otvor padne: do stěny pod kurzorem, jinak volně
    const o = OS.cleneniOtvoru(nastOtvor[druh]), w = OS.stena(V, prostor().prvky, q, 14 / P().k); if (!w) return { p: q, u: 0, o: { ...o } }; const pul = o.s / 2 * U, stred = (w.od + w.do) / 2; let t = 0; const A = -pul - w.od, B = w.do - pul;
    if (vzdal !== undefined) t = A < B ? w.od + vzdal * U + pul : w.do - vzdal * U - pul; else if (abs(stred) * P().k < 9) t = stred; else { const kr = (10 * U * P().k < 1.5 ? 50 : 10) * U; t = A < B ? w.od + pul + round(A / kr) * kr : w.do - pul - round(B / kr) * kr; if (w.do - w.od >= o.s * U) t = max(w.od + pul, min(w.do - pul, t)); } return { w, t, p: [w.o[0] + w.d[0] * t, w.o[1] + w.d[1] * t], u: w.u, o: { ...o, t: w.t, iz: w.iz || 0, izs: w.izs, zub: druh === 'DVERE' ? o.zub ?? (w.t >= 200 ? 50 : 0) : 0, ...(druh === 'OKNO' && /[PQ]/.test(o.smer) && w.iz ? { smer: w.izs === 'B' ? 'Q' : 'P' } : {}) } }; // v nosné stěně má dveřní otvor zub pro zárubeň; předsazené okno jde na stranu zateplení // otvor projde i zateplením
  };
  const kotky = m => !m.w ? [] : [[m.w.od, m.t - m.o.s / 2 * U], [m.t + m.o.s / 2 * U, m.w.do]].filter(([a, b]) => b - a > 1e-6).map(([a, b]) => { const na = t => [m.w.o[0] + m.w.d[0] * t, m.w.o[1] + m.w.d[1] * t], z = m.o.t / 2 * U + 6 * papir(), A = na(a), B = na(b); return { t: 'kota', hl, v: 2.5 * papir(), styl: pismoV(), a: A, b: B, p: [A[0] - m.w.n[0] * z, A[1] - m.w.n[1] * z], uhel: null, dec: 0 }; });
  for (;;) {
    vlastnosti(); const h = await bod(druh === 'DVERE' ? 'Klikni na stěnu, nebo napiš odstup od bližšího konce' : 'Klikni na stěnu, nebo napiš odstup od bližšího konce', { bezChytu: true, cislo: true, nahled: q => { const m = misto(q); return [novy(m.o, m.p, m.u, m.o.smer === 'V' ? -1 : 1), ...kotky(m)]; } }); if (h === null) return; if (typeof h === 'string') continue;
    const m = typeof h === 'number' ? misto(naVykres(mys), h) : misto(h), d = [cos(m.u), sin(m.u)], n = [-d[1], d[0]]; let o = m.o, z = -1;
    if (druh === 'DVERE' && o.typ !== 'O') { const f = q => { const x = (q[0] - m.p[0]) * d[0] + (q[1] - m.p[1]) * d[1], y = (q[0] - m.p[0]) * n[0] + (q[1] - m.p[1]) * n[1]; return { ...m.o, zaves: x < OS.stredPruchodu(m.o) * U ? 'L' : 'P', smer: y < 0 ? 'N' : 'V' }; }, q = await bod('Kam se otevírají: ukaž stranu a závěs', { bezChytu: true, nahled: q => { const w = f(q); return [novy(w, m.p, m.u, w.smer === 'V' ? -1 : 1)]; } }); if (!q) return; o = f(q); z = o.smer === 'V' ? -1 : 1; Object.assign(nastOtvor[druh], { zaves: o.zaves, smer: o.smer }); }
    else if (sPopisem) { const f = q => (q[0] - m.p[0]) * n[0] + (q[1] - m.p[1]) * n[1] < 0 ? -1 : 1, q = await bod('Na kterou stranu dát značku', { bezChytu: true, nahled: q => [novy(o, m.p, m.u, f(q))] }); if (!q) return; z = f(q); }
    pridej(novy(o, m.p, m.u, z));
  }
};
let srafaM = 1, srafaU = 0; // měřítko 1 = obvyklá hustota pro měřítko výkresu
const vzorSrafy = (n = srafaVzor, m = srafaM, u = srafaU) => { const ve = vzoryVykresu().get(n), [vzor, z, m0, u0] = ve ? [ve.vzor, ve.rady, ve.mer || 1, ve.natoceni || 0] : [n, radyVzoru(n, papir()), 1, 0]; return { vzor, rady: OS.upravRady(z, m, u * PI / 180), mer: m0 * m, natoceni: u0 + u }; };
const ukazky = new Map(), ukazka = (n, rady) => { // obrázek vzoru
  if (!ukazky.has(n)) { let d = ''; if (rady && rady.length) { const r = min(...rady.map(q => abs(-sin(q[0]) * q[3] + cos(q[0]) * q[4])).filter(q => q > 1e-9)), k = max(4.5, rady.length > 3 ? 8 : 4.5) / r, us = OS.srafuj([[[0, 0], [54, 0], [54, 30], [0, 30]]], OS.upravRady(rady, k), 900) || []; d = us.map(([a, b]) => `M${a[0].toFixed(1)} ${(30 - a[1]).toFixed(1)}L${(b[0] + (vzd(a, b) < .3 ? .8 : 0)).toFixed(1)} ${(30 - b[1]).toFixed(1)}`).join(''); } ukazky.set(n, d); }
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 54 30'); if (!ukazky.get(n)) s.classList.add('plna'); p.setAttribute('d', ukazky.get(n)); s.append(p); return s;
};
let srafaHledej = '', srafaSkok = 0;
const panelSraf = (vybr, mer, uhel, f) => { const ve = vzoryVykresu(), n = [...Object.keys(VZORY).map(k => [k, radyVzoru(k, 1)]), ...[...ve].map(([k, e]) => [k, e.rady])];
  const vl = $('#vlast'), y0 = vl.scrollTop; queueMicrotask(() => { sez.scrollTop = srafaSkok; vl.scrollTop = y0; sez.onscroll = () => { srafaSkok = sez.scrollTop; }; }); // klik na vzor panel překreslí: seznam nesmí skočit nahoru
  const filtr = () => { const q = bezHacku(srafaHledej.trim()); let je = 0; for (const b of sez.children) { b.hidden = !!q && !bezHacku(b.title).includes(q); if (!b.hidden) je++; } nic.hidden = je > 0; }, nic = el('small', { className: 'cele', textContent: 'Žádná šrafa tomu neodpovídá.' }), hled = el('input', { className: 'cele', type: 'search', placeholder: 'Hledat šrafu: název nebo materiál', 'aria-label': 'Hledat šrafu', value: srafaHledej, oninput: x => { srafaHledej = x.target.value; filtr(); } });
  const sez = el('div', { className: 'vzory cele' }, ...n.map(([k, r]) => el('button', { title: (OS.POPISY_VZORU || {})[k] ? `${k}: ${OS.POPISY_VZORU[k]}` : k, 'data-vzor': k, 'aria-label': k, className: k === vybr ? 'ted' : '', onclick: () => f({ n: k }) }, ukazka(k, r), el('span', {}, el('b', { textContent: (OS.POPISY_VZORU || {})[k] ? OS.POPISY_VZORU[k].split(':')[0] : k }), el('small', { textContent: (OS.POPISY_VZORU || {})[k] ? `${k} · ${OS.POPISY_VZORU[k].split(':').slice(1).join(':').trim()}` : '' }))))); filtr();
  return [hled, sez, nic, el('button', { className: 'cele', textContent: 'Načíst šrafy ze souboru (.pat)…', onclick: () => { $('#soubor').value = ''; $('#soubor').click(); } }), ...radek('Měřítko', el('div', { className: 'krokuj' }, el('button', { textContent: '−', 'aria-label': 'Hustší', onclick: () => f({ m: .8 }) }), el('input', { value: cislo(mer, 2).replace(/,?0+$/, ''), 'aria-label': 'Měřítko šrafy', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); if (h > 0) f({ m: h / mer }); } }), el('button', { textContent: '+', 'aria-label': 'Řidší', onclick: () => f({ m: 1.25 }) }))), ...radek('Úhel (°)', el('input', { value: cislo(uhel, 1).replace(',0', '').replace('−', '-'), 'aria-label': 'Úhel šrafy', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.').replace('−', '-')); if (!isNaN(h)) f({ u: h - uhel }); } }))]; };
// Uzavřená oblast kolem bodu; hledá nejdřív v blízkém okolí, pak v celém pohledu
let oblastN = null; const oblastU = (p, strop = 9000) => {
  if (oblastN && oblastN.v === V.verze && oblastN.l === prostor() && oblastN.m === MER && uvnitr(p, oblastN.hr)) return oblastN.hr; const sir = max(W, H) / P().k;
  for (const c of [.04, .12, .35, 1]) { const r = sir * c, o = [p[0] - r, p[1] - r, p[0] + r, p[1] + r], us = V.rovne(prostor(), o, e => ltsK(e)).filter(q => !q[2].typ || !/cerch|čerch|dash|center|osa/i.test(q[2].typ)); if (us.length > strop) return 'moc'; const hr = OS.oblast(p, us); if (hr) { const b = ram(hr[0]); if (c === 1 || b[0] > o[0] && b[1] > o[1] && b[2] < o[2] && b[3] < o[3]) { oblastN = { v: V.verze, l: prostor(), m: MER, hr }; return hr; } } } return null;
};
const vzoryVykresu = () => { const m = new Map(); for (const e of prostor().prvky) if (e.t === 'srafa' && e.rady && e.rady.length && !e.maska) { const n = `${e.vzor} (z výkresu)`; if (!VZORY[e.vzor] && !m.has(n)) m.set(n, e); } return m; };
const srafaZ = hr => ({ t: 'srafa', spod: true, hl: 'Šrafy', hr, ...vzorSrafy() }), hladinaSraf = () => { if (!V.hladiny.has('Šrafy')) V.zmenHladinu('Šrafy', { nazev: 'Šrafy', barva: 7, tl: .15, typ: 'Continuous', vid: true, zamek: false, tisk: true }); }, pridejSrafu = (...n) => { hladinaSraf(); return pridej(...n); }; // samostatný polygon, na čáry kolem se neváže
const vsechnyUchopy = () => [...vyber].filter(e => !V.hladina(e.hl).zamek).flatMap(e => e._uch && e._uch.V === V.verze ? e._uch.u : (() => { const u = OS.uchopy(e); if (e.t === 'kota') { const c = V.stredTextu(e); u.unshift([c, p => { const n = kopie(e); n.tp = [p[0], p[1]]; delete n.g; return n; }, 'text']); } if (OS.otvor(e)) u.push(...OS.uchopyOtvoru(V, e)); if (OS.schody(e)) u.push(...OS.uchopySchodu(V, e)); if (OS.zarizeni(e)) u.push(...OS.uchopyZarizeni(V, e).map(([b, f, d, sv]) => [b, p => f(p, chyceny || dyn.d !== null ? 1 : 50), d, sv])); if (OS.osaBlok(V, e)) { u.length = 0; u.push(...OS.uchopyOsy(V, e)); } if (OS.mistnost(e)) { u.length = 0; u.push(...OS.uchopyMistnosti(V, e).map(q => { const [b, f, d, sv] = q; return Object.assign([b, p => f(magnetUchopu(e, b, d, sv, p)), d, sv], { kotva: q.kotva, smer: q.smer, rozmer: q.rozmer }); })); } u.forEach(q => Object.assign(q, { e })); Object.defineProperty(e, '_uch', { value: { V: V.verze, u }, configurable: true, writable: true, enumerable: false }); return u; })());

// Sousední kóty v řetězci, i nevybrané: společný měřený bod se posune u všech najednou
const sousedi = u => { if (u.e.t !== 'kota' || u[2] !== 'bod') return []; const k = vzd(u[0], u.e.a) < 1e-9 ? 'a' : 'b'; return OS.sousedniKoty(prostor().prvky.filter(viditelny), u.e, k, prostor().model && !L.k1 ? 1 / V.naMm() : .01); }; // na listu je 1 mm už jiná kótovací čára
// Řetěz vybraných kót se tahá najednou: společný měřený bod, nebo celá kótovací čára
const spolecne = u => {
  const o = [[u.e, u[1]]], tol = 1.5 / P().k; if (u.e.t !== 'kota' || u[2] === 'bod') { if (u[2] !== 'posun') for (const w of vsechnyUchopy()) if (w.e !== u.e && !/posun|strana|text|čára|ostění|značka|roh/.test(w[2] || '') && vzd(w[0], u[0]) < tol && !o.some(q => q[0] === w.e)) o.push([w.e, w[1]]); return o; }
  for (const e of vyber) { if (e === u.e || e.t !== 'kota') continue; const q = vsechnyUchopy().find(w => w.e === e && w[2] === u[2] && vzd(w[0], u[0]) < tol); if (q) { o.push([e, q[1]]); continue; }
    if (u[2] === 'čára') { const a = V.osaKoty(u.e), b = V.osaKoty(e); if (abs(sin(a.u - b.u)) < 1e-6 && abs((b.A[0] - a.A[0]) * -a.d[1] + (b.A[1] - a.A[1]) * a.d[0]) < tol) { const w = vsechnyUchopy().find(w => w.e === e && w[2] === 'čára'); o.push([e, p => w[1]([w[0][0] + p[0] - u[0][0], w[0][1] + p[1] - u[0][1]])]); } } }
  return o;
};

let tahM = null, mezera = 150; // mezera mezi místnostmi v mm, na ni se při tažení přichytí
const magnetUchopu = (e, b, druh, svisla, p) => { if (druh === 'popis') return p; const r = OS.ramMistnosti(V, e), m = OS.magnety(V, prostor().prvky, new Set([e]), mezera), t = 10 / P().k, K = 50 / V.naMm(), o = (os, x, lo, x0) => { const v = OS.prichyt(m, t, { [os + (lo ? '0' : '1')]: x }); return v !== null ? x + v : x0 + round((x - x0) / K) * K; }; if (chyceny || dyn.d !== null) return p; const L0 = abs(b[0] - r[0]) < 1e-6, D0 = abs(b[1] - r[1]) < 1e-6; return [druh === 'roh' || svisla ? o('x', p[0], L0, L0 ? r[2] : r[0]) : p[0], druh === 'roh' || !svisla ? o('y', p[1], D0, D0 ? r[3] : r[1]) : p[1]]; };
// Úchop se chytí klikem, visí na kurzoru a potvrdí se druhým klikem. Mezerník přepíná protažení, posun, otočení, měřítko, zrcadlení.
const uchopem = async (u, sama = false) => {
  const vse0 = spolecne(u), soused = sousedi(u), zamcene = soused.filter(q => V.hladina(q[0].hl).zamek), retez = soused.filter(q => !zamcene.includes(q)), sRetezem = [...vse0.filter(q => !retez.some(w => w[0] === q[0])), ...retez];
  const maSouseda = retez.length > 0, vic = maSouseda || vse0.length > 1 && u.e.t === 'kota' && u[2] === 'bod', tazene = () => sama && vic ? [[u.e, u[1]]] : !maSouseda ? vse0 : kop ? sRetezem.filter(q => vyber.has(q[0])) : sRetezem, od = u[0], ja = bezi = { n: 'uchop' }, vse = [...vyber].filter(e => !V.hladina(e.hl).zamek), kde = prostor(); let r = 0, kop = false; horky = u;
  if (zamcene.length && !sama) hlas('Sousední kóta je v zamčené hladině, zůstane na místě.');
  const i = u.e.t === 'cara' && !u[2] ? u.e.b.findIndex(q => vzd(q, od) < 1e-9) : -1, zaklad = { od, volby: { k: 'Kopie' } };
  const D = dosahOd(vse, od), R = [
    { get text() { return vic && sama ? 'Nová poloha jen téhle kóty' : maSouseda ? 'Nová poloha i sousední kóty' : 'Nová poloha'; }, get s() { return tazene().map(q => q[0]); }, f: p => tazene().map(q => q[1](p)), ...(u.kotva ? { od: u.kotva, smer: u.smer, rozmer: u.rozmer } : {}), get volby() { return { k: 'Kopie', ...(vic ? { j: sama ? 'I ostatní kóty' : 'Jen tahle kóta' } : {}), ...(i >= 0 && (u.e.b.length > 2 || u.e.uz) ? { p: 'Přidat vrchol', ...(u.e.b.length > (u.e.uz ? 3 : 2) ? { o: 'Odebrat vrchol' } : {}) } : {}) }; } },
    { text: 'Posun: kam', s: vse, f: p => vse.map(e => prv(e, M.posun(p[0] - od[0], p[1] - od[1]))) },
    { text: 'Otočení: úhel', s: vse, cislo: true, uhlove: true, f: p => vse.map(e => prv(e, M.otoc(typeof p === 'number' ? p * PI / 180 : atan2(p[1] - od[1], p[0] - od[0]), od))) },
    { text: 'Měřítko: kolikrát', s: vse, cislo: true, volby: { k: 'Kopie', r: 'Reference' }, hodnota: p => '× ' + cislo(nasobek(p, od, D), 2), f: p => { const k = typeof p === 'number' ? p : nasobek(p, od, D); return k > 0 ? vse.map(e => prv(e, M.meritko(k, od))) : []; } },
    { text: 'Zrcadlení: druhý bod osy', s: vse, f: p => vzd(p, od) > 1e-9 ? vse.map(e => prv(e, M.zrcadli(od, p))) : [] },
  ];
  const hotovo = (st, n) => { const byl = st.map(e => vyber.delete(e)), rucne = st.find(e => e !== u.e && e.t === 'kota' && e.text && !e.text.includes('<>')); V.zmen(kde, st, n); n.forEach((e, j) => { if (n.length !== st.length || byl[j]) vyber.add(e); }); zmena(); if (rucne && r === 0) hlas(`Sousední kóta má číslo „${rucne.text.split('\\X')[0]}“ napsané ručně. Zkontroluj ho.`); }; // soused v řetězci zůstane nevybraný
  try { for (;;) {
    const q = R[r], h = await bod(q.text + (kop ? ' (kopie)' : ''), { ...zaklad, ...q, nahled: q.f, skryj: kop ? null : new Set(q.s), uchop: true });
    if (h === null) { if (kop) break; r = (r + 1) % R.length; continue; } if (h === 'k') { kop = !kop; continue; } if (h === 'j') { sama = !sama; continue; }
    if (h === 'r') { const k = await ptejReferenci(od, q.f, kop ? null : new Set(q.s)); if (k > 0) { const n = q.f(k); if (kop) { V.zmen(kde, [], n); zmena(); } else hotovo(q.s, n); } break; }
    if (h === 'p') { const w = await bod('Kam nový vrchol', { od, nahled: p => { const n = kopie(u.e); n.b.splice(i + 1, 0, [p[0], p[1]]); return [n]; } }); if (w) { const n = kopie(u.e); n.b.splice(i + 1, 0, [w[0], w[1]]); hotovo([u.e], [n]); } break; }
    if (h === 'o') { const n = kopie(u.e); n.b.splice(i, 1); hotovo([u.e], [n]); break; } if (typeof h === 'string') continue;
    const n = q.f(h); if (!n.length) continue; if (kop) { V.zmen(kde, [], n); zmena(); } else { hotovo(q.s, n); break; }
  } } catch (e) { if (!(e instanceof Konec)) throw e; } horky = null; if (bezi === ja) { bezi = null; klid(); } else sipka = true;
};

// ── psaní textu přímo do výkresu ──
// Pole může přijít o klávesnici bez události blur. Proto ho umí ukončit i klik, Esc a hlídač klávesnice (konecPsani).
let konecPsani = null;
const pis = (p, s, v, uhel) => new Promise(ok => { if (konecPsani) konecPsani(null); const a = $('#psani'), q = naPx(p), px = max(11, v * P().k / OS.VERZALKA); Object.assign(a.style, { left: q[0] - 4 + 'px', top: q[1] - px * 1.02 + 'px', font: `${px}px Arial`, lineHeight: 1.2 }); a.value = s; a.hidden = false; const vel = () => { a.style.width = '60px'; a.style.height = '10px'; a.style.width = a.scrollWidth + 20 + 'px'; a.style.height = a.scrollHeight + 4 + 'px'; }; vel(); setTimeout(() => { a.focus(); a.select(); }); let hot = false; const konec = t => { if (hot) return; hot = true; konecPsani = null; a.hidden = true; a.onblur = a.onkeydown = null; prikaz.focus(); ok(t); }; konecPsani = t => konec(t === undefined ? (a.value.trim() ? a.value : null) : t);
  $('#vyzva').textContent = 'Enter = hotovo, Shift+Enter = nový řádek'; a.oninput = vel; a.onblur = () => konec(a.value.trim() ? a.value : null); a.onkeydown = e => { if ((e.metaKey || e.ctrlKey) && /^[sop]$/i.test(e.key)) { konec(a.value.trim() ? a.value : null); return; } /* Uložit, Otevřít a Tisk: text se zapíše do výkresu a zkratka jde dál */ e.stopPropagation(); if (e.key === 'Escape') konec(null); else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); konec(a.value.trim() ? a.value : null); } }; });

// ── myš ──
const poloha = e => { const r = stred.getBoundingClientRect(); mys = [e.clientX - r.left, e.clientY - r.top]; };
const bodMysi = () => ceka.bezChytu || ceka.magnet ? (chyceny = null, vodice = [], ceka.magnet ? ceka.magnet(naVykres(mys)) : naVykres(mys)) : uchopit(ceka.od, null, ceka.dalsi);
const pohyb = () => {
  sipka = true; if (!V) return; const tip = $('#tip'), psane = prikaz.value.trim(); let t = '', trida = '';
  if (ceka && ceka.bod) cil = omez(bodMysi());
  if (psane && !(ceka && ceka.bod && ceka.od && !ceka.bezChytu && /^[\d.,-]/.test(psane))) { t = psane; trida = 'psane'; } else if (ceka && ceka.uKurzoru && cil) t = ceka.uKurzoru(cil); else if (chyceny) t = NAZVY[chyceny[2]] || ''; else if (ceka) t = ceka.text; else if (popisek0) t = popisek0;
  const s = cil || naVykres(mys), n = V.jednotka === 'm' ? 2 : 0; if (nadPlatnem) tuV = s; const ob = L.model ? oblastV(s) : 0; $('#souradnice').textContent = `${ob ? 'oblast 1:' + String(ob).replace('.', ',') + '   ' : ''}${cislo(s[0], n)}; ${cislo(s[1], n)}`; tip.textContent = nadPlatnem ? t : ''; tip.className = trida; tip.style.transform = `translate(${round(mys[0] + 16)}px,${round(mys[1] + 20)}px)`;
};
prikaz.addEventListener('input', () => { pohyb(); naseptej(); });
let pan = null;
stred.addEventListener('mouseenter', () => { nadPlatnem = true; sipka = true; }); stred.addEventListener('mouseleave', () => { nadPlatnem = false; pohyb(); });
addEventListener('mousemove', e => {
  poloha(e); shift = e.shiftKey; if (e.target.closest) nadPlatnem = !!e.target.closest('#stred');
  if (pan) { const d = [mys[0] - pan[0], mys[1] - pan[1]]; pan = mys; posunPohled(d[0], d[1]); }
  if (tahM) { if (tahM.novy || vzd(mys, tahM.px) > 5) { const q = naVykres(mys); let d = [q[0] - tahM.od[0], q[1] - tahM.od[1]]; const t = 10 / P().k, K = 50 / V.naMm(), b = (o, i, j) => { let w = null; for (const r of tahM.r) { for (const [k, x] of [[o + '0', r[i]], [o + '1', r[j]]]) { const v = OS.prichyt(tahM.m, t, { [k]: x + d[i] }); if (v !== null && (w === null || abs(v) < abs(w))) w = v; } } return w; }; const mx = b('x', 0, 2), my = b('y', 1, 3); d = [mx === null ? round(d[0] / K) * K : d[0] + mx, my === null ? round(d[1] / K) * K : d[1] + my]; tahM.novy = tahM.s.map(w => preved(w, M.posun(d[0], d[1]))); } sipka = true; return; }
  if (stisk && ceka && !ceka.zaklad && vzd(mys, stisk.px) > 6) odstup(stisk.q);
  pohyb();
});
const posunPohled = (dx, dy) => { if (dx || dy) zaznamLekce('posun'); const p = pohledy.get(L); if (uvnitrVyrezu) { const e = uvnitrVyrezu, k = p.k * e.h / e.vm; e.stred = [e.stred[0] - dx / k, e.stred[1] + dy / k]; } else { p.x -= dx / p.k; p.y += dy / p.k; } kresli(); };
const naUchopu = () => vyber.size > 100 ? null : vsechnyUchopy().map(u => [u, vzd(naPx(u[0]), mys) - (u[2] === 'čára' ? 4 : 0)]).filter(q => q[1] < 7).sort((a, b) => a[1] - b[1]).map(q => q[0])[0]; // leží-li úchopy na sobě, má přednost kótovací čára
stred.addEventListener('mousedown', e => {
  if (e.target.id === 'psani') return; e.preventDefault(); zavriNabidku(); if (!$('#psani').hidden) { if (konecPsani) konecPsani(); else $('#psani').hidden = true; return; } poloha(e); shift = e.shiftKey; prikaz.focus();
  if (e.button === 1 || e.button === 0 && e.altKey) { if (e.detail === 2 && !uvnitrVyrezu) ukazVse(); pan = mys; stred.style.cursor = 'grabbing'; return; }
  if (e.button === 2) { nabidka(e); return; } if (e.button) return;
  if (!ceka && !bezi && prikaz.value.trim()) { zadej(prikaz.value.trim()); if (!ceka) return; } // napsaná zkratka a hned klik
  if (ceka && ceka.bod && !ceka.od && !ceka.bezChytu && !prikaz.value.trim() && !ceka.magnet) { const q = uchopit(null, null, ceka.dalsi); if (ceka.cekaZaklad) { odstup(q); return; } if (chyceny) { stisk = { q, px: mys }; return; } }
  if (ceka && ceka.bod && ceka.cekaZaklad) { odstup(uchopit(ceka.od, null, ceka.dalsi)); return; }
  if (ceka && ceka.bod) { if (prikaz.value.trim() && ceka.od) zamkni(); cil = omez(bodMysi()); odpovez(cil); return; }
  if (ceka && ceka.jeden) { const n = podMysi(mys, ceka.jen); if (n) odpovez(n); else if (ceka.mimo) odpovez({ mimo: naVykres(mys) }); return; } if (ceka && !ceka.vyber) return;
  if (ramecek && !ceka && !L.model && e.detail === 2) ramecek = null;
  if (ramecek) { zavriRam(e); return; }
  if (!ceka && e.detail === 2) { const n = podMysi(mys, q => /text|kota/.test(q.t) || q.t === 'blok' && q.at.length); if (n) { uprav(n); return; } }
  if (!ceka) { const u = naUchopu(); if (u) { uchopem(u, e.metaKey || e.ctrlKey); return; } const q = !e.shiftKey && podMysi(); if (q && OS.mistnost(q)) { if (!vyber.has(q)) { if (![...vyber].every(OS.mistnost)) vyber.clear(); else if (!e.metaKey) vyber.clear(); vyber.add(q); } const s = [...vyber].filter(OS.mistnost); tahM = { od: naVykres(mys), px: mys, s, r: s.map(w => OS.ramMistnosti(V, w)), m: OS.magnety(V, prostor().prvky, new Set(s), mezera) }; sipka = true; panely(); return; } }
  const n = podMysi(); if (n) { if (e.detail === 2 && !ceka) { uprav(n); return; } if (e.shiftKey) vyber.delete(n); else vyber.add(n); sipka = true; panely(); }
  else { if (e.detail === 2 && !ceka && !L.model) { const v = L.prvky.find(q => q.t === 'vyrez' && uvnitr(naVykres(mys), [rohy(q)])); if (v && !uvnitrVyrezu) { vejdi(v); return; } if (!v && uvnitrVyrezu) { ven(); return; } } ramecek = mys; sipka = true; } // klik do prázdna začne okno, výběr zůstává
});
const zavriRam = e => { const a = ramecek; ramecek = null; posledniOkno = ram([naVykres(a), naVykres(mys)]); if (hypot(mys[0] - a[0], mys[1] - a[1]) >= 3) for (const n of vOkne(a, mys)) e.shiftKey ? vyber.delete(n) : vyber.add(n); sipka = true; panely(); };
addEventListener('mouseup', e => { if (ceka && ceka.tazeno === 'klik' && e.button === 0 && ceka.px0 && vzd(mys, ceka.px0) <= 12) { odpovez(null); return; } if (tahM && e.button === 0) { const t = tahM; tahM = null; if (t.novy) { zamen(t.s, t.novy); vyber = new Set(t.novy); } kresli(); panely(); return; } if (ceka && ceka.tazeno && e.button === 0 && ceka.px0 && vzd(mys, ceka.px0) > 12) { cil = omez(bodMysi()); odpovez(cil); return; } if (stisk && e.button === 0) { const z = stisk; stisk = null; if (ceka && ceka.bod && !ceka.zaklad) { cil = z.q; odpovez(z.q); } return; } if (pan) { pan = null; stred.style.cursor = ''; if (uvnitrVyrezu) zmena(); return; } if (ramecek && e.button === 0 && hypot(mys[0] - ramecek[0], mys[1] - ramecek[1]) > 5) zavriRam(e); });
addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea,select')) e.preventDefault(); });
let kolT = 0; // myš: každý zub kolečka zoomuje, i když bez ovladače posílá jen drobné kroky. Trackpad se zapíná dole: dva prsty posouvají, štípnutí zoomuje.
stred.addEventListener('wheel', e => { e.preventDefault(); poloha(e); const dt = min(1, (performance.now() - kolT) / 45); kolT = performance.now(); if (uvnitrVyrezu || prep.trackpad && !e.ctrlKey) { posunPohled(-e.deltaX, -e.deltaY); pohyb(); return; } if (!e.deltaY) return;
  zaznamLekce('zoom'); const p = pohledy.get(L), a = naVykres(mys), d = e.deltaY * (e.deltaMode === 1 ? 16 : 1), krok = e.ctrlKey ? max(-1, min(1, d * .01)) : Math.sign(d) * max(.14 * dt, min(.35, abs(d) * .0025)); p.k *= Math.exp(-krok); const b = naVykres(mys); p.x += a[0] - b[0]; p.y += a[1] - b[1]; kresli(); pohyb(); }, { passive: false });

// ── nabídka pravého tlačítka ──
const zavriNabidku = () => { $('#nabidka').hidden = true; };
const podobne = () => { const k = e => [e.t, e.hl, e.nazev || ''].join('|'), z = new Set([...vyber].map(k)); vyber = new Set(prostor().prvky.filter(e => z.has(k(e)) && viditelny(e) && !V.hladina(e.hl).zamek)); sipka = true; panely(); hlas(`Vybráno ${vyber.size}.`); };
const nabidka = e => {
  const n = [], zn = posledni && PRIKAZY[posledni] && PRIKAZY[posledni].n, pr = k => [PRIKAZY[k].n, () => spust(k)];
  if (ceka) { n.push(['Hotovo (Enter)', () => enter()], ['Zrušit (Esc)', () => zrus()]); const o = Object.entries(ceka.volby || {}); if (o.length) n.push(null, ...o.map(([k, t]) => [t, () => odpovez(k)])); if (ceka.bod) n.push(null, ['Odstup od bodu…', () => { ceka.cekaZaklad = true; ceka.text = 'Od kterého bodu měřit'; $('#vyzva').textContent = ceka.text; pohyb(); }], null, 'Chytit jednou jen', ...['konec', 'střed', 'průsečík', 'kolmo', 'osa', 'nejbližší'].map(k => [NAZVY[k], () => { jednou = k; pohyb(); }])); n.push(null, ['Celý výkres', ukazVse]); }
  else {
    if (zn) n.push([`Zopakovat: ${zn}`, () => spust(posledni, posledniV)], null);
    if (vyber.size) { const e1 = [...vyber][0], ot = [...vyber].filter(e => OS.otvor(e) && OS.otvor(e).druh === 'DVERE'); if (ot.length) { const pre = (k, a, b) => () => { const n = ot.map(e => OS.upravOtvor(V, e, { [k]: OS.otvor(e)[k] === a ? b : a })); V.zmen(prostor(), ot, n); ot.forEach(e => vyber.delete(e)); n.forEach(e => vyber.add(e)); zmena(); }; n.push(['Přehodit závěs', pre('zaves', 'L', 'P')], ['Přehodit otevírání', pre('smer', 'V', 'N')], null); } if (vyber.size === 1 && (/text|kota|vyrez/.test(e1.t) || e1.t === 'blok' && e1.at.length)) n.push(['Upravit', () => uprav(e1)]); if (vyber.size === 1 && e1.t === 'blok' && !sRozmery(e1)) n.push(['Upravit blok', () => upravBlok(e1.nazev)], ['Dát do Mých bloků', () => doMych(e1.nazev)], null); if (!edB && [...vyber].every(q => q.t !== 'vyrez')) n.push(['Udělat z výběru blok', () => spust('novyBlok')], null); n.push(...['presun', 'kopie', 'otoc', 'zrcadli', 'meritko', 'spoj', 'rozbij'].map(pr), ['Smazat', smazVybrane], null, [`Dát do hladiny ${hladina}`, () => doHladiny(hladina)], [`Nastavit hladinu ${e1.hl}`, () => { hladina = e1.hl; panely(); }], ['Vybrat podobné', podobne], null, ['Kopírovat', kopiruj], ['Zrušit výběr', () => { vyber.clear(); sipka = true; panely(); }]); }
    else n.push(...(schranka ? [['Vložit', () => spust('vloz')]] : []), ...(!L.model && !uvnitrVyrezu && !edB && !maRozpisku(L) ? [['Přidat rozpisku', () => vlozRozpisku()]] : []), ['Zpět', zpet], ['Vpřed', vpred], null, ['Vybrat vše', () => { vyber = new Set(prostor().prvky.filter(q => viditelny(q) && !V.hladina(q.hl).zamek)); sipka = true; panely(); }], ['Celý výkres', ukazVse]);
  }
  ukazNabidku(n, e);
};
const ukazNabidku = (n, e) => {
  const m = $('#nabidka'); m.replaceChildren(...n.map(q => q === null ? el('hr') : typeof q === 'string' ? el('b', { textContent: q }) : el('button', { textContent: q[0], onmousedown: x => { x.preventDefault(); x.stopPropagation(); }, onclick: () => { zavriNabidku(); prikaz.focus(); q[1](); } }))); m.hidden = false; m.style.left = min(e.clientX + 2, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = max(8, min(e.clientY + 2, innerHeight - m.offsetHeight - 8)) + 'px';
};
addEventListener('mousedown', e => { if (!e.target.closest('#nabidka') && !e.target.closest('#stred')) zavriNabidku(); });
const doHladiny = h => { const s = [...vyber], n = s.map(e => ({ ...kopie(e), hl: h })); V.zmen(prostor(), s, n); vyber = new Set(n); zmena(); };
const vejdi = v => { const n = kopie(v); V.zmen(L, [v], [n]); n.zmraz = v.zmraz; uvnitrVyrezu = n; vyber.clear(); klid(); hlas('Jsi ve výřezu. Táhni kolečkem a posuneš obsah, měřítko zůstane.'); }, ven = () => { uvnitrVyrezu = null; vyber.clear(); klid(); zmena(); };

// ── našeptávač příkazů ──
const ANGLICKY = { cara: 'LINE', krivka: 'PLINE', hydro: 'WATERPROOFING', oblast: 'SCALEAREA', osa: 'AXIS', obdelnik: 'RECTANG', kruh: 'CIRCLE', oblouk: 'ARC', srafa: 'HATCH', text: 'TEXT', kota: 'DIMLINEAR', kotaSikma: 'DIMALIGNED', kotaUhel: 'DIMANGULAR', vyska: '', odkaz: 'LEADER', presun: 'MOVE', kopie: 'COPY', otoc: 'ROTATE', zrcadli: 'MIRROR', meritko: 'SCALE', odsad: 'OFFSET', orizni: 'TRIM', prodluz: 'EXTEND', spoj: 'JOIN', zaobli: 'FILLET', protahni: 'STRETCH', rozbij: 'EXPLODE', smaz: 'ERASE', spline: 'SPLINE', zlom: 'BREAKLINE', pole: 'ARRAY', pripominka: 'COMMENT', kotaDal: 'DIMCONTINUE', merPopisu: 'SCALETEXT', autokoty: 'QDIM', mistnost: 'ROOM', schody: 'STAIRS', knihovna: 'INSERT', novyBlok: 'BLOCK', zmenBlok: 'BEDIT', podklad: 'XREF', kalibruj: 'CALIBRATE', rozlozPdf: 'PDFIMPORT', rozpiskaB: 'TITLEBLOCK', steny: 'WALLS', tabMist: 'TABLE', legenda: 'LEGEND', prerus1: 'BREAKATPOINT', prerus2: 'BREAK', vzor: 'MATCHPROP', zmer: 'DIST', plocha: 'AREA', dvere: 'DOOR', okno: 'WINDOW', vloz: 'PASTECLIP' };
const bezHacku = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), DALSI = [['Správce hladin', 'LA', 'LAYER', () => otevriSpravce()], ['Celý výkres', 'Z', 'ZOOM', () => ukazVse()], ['Uložit', 'SAVE', 'QSAVE', () => uloz()], ['Vytisknout PDF', 'PLOT', 'PRINT', () => tiskni()], ['Nový list', 'LIST', 'LAYOUT', () => novyList()], ['Zpět', 'U', 'UNDO', () => zpet()]];
const VSE = () => [...Object.entries(PRIKAZY).map(([k, p]) => ({ n: p.n, k: p.k, a: ANGLICKY[k] || '', i: p.i || [], ik: k, f: () => spust(k) })), ...DALSI.map(([n, k, a, f]) => ({ n, k, a, i: [], f }))];
const najdiPrikazy = t => { const q = bezHacku(t); if (!q) return []; return VSE().map(p => { const z = [p.k, ...p.i].map(bezHacku), n = bezHacku(p.n), a = p.a.toLowerCase(); return [z.includes(q) || a === q ? 0 : z.some(w => w.startsWith(q)) ? 1 + p.k.length / 10 : n.startsWith(q) ? 2 : a.startsWith(q) ? 3 : n.split(' ').some(w => w.startsWith(q)) ? 4 : q.length > 2 && (n.includes(q) || a.includes(q)) ? 5 : 9, p]; }).filter(p => p[0] < 9).sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n, 'cs')).map(p => p[1]).slice(0, 9); };
let navrhy = [], navrh = 0; const naseptej = () => {
  const b = $('#naseptavac'), t = prikaz.value.trim(), n = ceka || bezi || !t ? [] : najdiPrikazy(t); if (n.map(p => p.n).join() !== navrhy.map(p => p.n).join()) navrh = 0; navrhy = n; b.hidden = !n.length; if (!n.length) return;
  b.replaceChildren(...n.map((p, i) => el('button', { className: i === navrh ? 'ted' : '', onmousedown: e => { e.preventDefault(); e.stopPropagation(); }, onclick: () => { prikaz.value = ''; naseptej(); prikaz.focus(); p.f(); } }, ikona(p.ik), el('kbd', { textContent: p.k }), el('span', { textContent: p.n }), el('small', { textContent: p.a })))); const r = stred.getBoundingClientRect(), [x, y] = nadPlatnem ? [mys[0] + 16, mys[1] + 44] : [12, r.height - b.offsetHeight - 6]; b.style.left = max(6, min(x, r.width - b.offsetWidth - 6)) + 'px'; b.style.top = (y + b.offsetHeight > r.height - 4 ? max(6, min(mys[1] - 12, r.height) - b.offsetHeight) : y) + 'px';
};
// ── klávesnice a příkazový řádek ──
addEventListener('change', e => { const t = e.target; if ((t.tagName === 'SELECT' || t.type === 'checkbox') && !t.closest('#okno')) setTimeout(() => { if (document.activeElement === t || document.activeElement === document.body) prikaz.focus(); }); }); // po výběru z panelu se zase píšou příkazy
const zamkni = () => { const h = parseFloat(prikaz.value.replace(',', '.')); if (!isNaN(h)) dyn[dyn.pole] = h; prikaz.value = ''; };
const enter = () => { if (ramecek) { ramecek = null; kresli(); if (!prikaz.value.trim()) return; } if (ceka) { const t = prikaz.value.trim(); if (t) return zadej(t); odpovez(null); } else if (prikaz.value.trim()) zadej(prikaz.value.trim()); else if (posledni) spust(posledni, posledniV); };
const zadej = t => {
  prikaz.value = ''; const c = ceka;
  if (c) {
    if (c.bod && /^(od|from)$/i.test(t)) { c.cekaZaklad = true; c.text = 'Od kterého bodu měřit'; $('#vyzva').textContent = c.text; pohyb(); return; }
    const tr = trasa(); if (tr && /^\d*[.,]?\d+$/.test(t)) return odpovez(poTrase(tr, parseFloat(t.replace(',', '.'))));
    if (c.bod && c.od && !c.cislo && (V.jednotka === 'm' && !c.rozmer ? /^-?\d*[.,]?\d+$/ : /^-?\d*[.]?\d+$/).test(t)) { dyn[dyn.pole] = parseFloat(t.replace(',', '.')); return odpovez(omez(cil || [c.od[0] + 1, c.od[1]])); }
    const k = t.toLowerCase(); if (c.volby && k in c.volby) return odpovez(k); const n = t.replace(/\s/g, '');
    if (/^-?[\d.]+(<-?[\d.]+)?$/.test(n) || /^-?\d+,\d+$/.test(n) && (c.cislo || !c.od) || /^[@#]?-?[\d.]+[,;]-?[\d.]+$/.test(n)) {
      const dv = n.match(/^([@#]?)(-?[\d.]+)[,;](-?[\d.]+)$/), po = n.match(/^(-?[\d.]+)<(-?[\d.]+)$/);
      if (c.cislo && !po && !(dv && c.bod && /;/.test(n))) return odpovez(parseFloat(n.replace(',', '.')));
      if (c.bod) { if (dv) { const p = [+dv[2], +dv[3]]; return odpovez(c.od && dv[1] !== '#' ? [c.od[0] + p[0], c.od[1] + p[1]] : p); } if (po && c.od) return odpovez([c.od[0] + po[1] * cos(po[2] * PI / 180), c.od[1] + po[1] * sin(po[2] * PI / 180)]); if (c.od && cil) { const l = vzd(c.od, cil) || 1, d = +n / l; return odpovez([c.od[0] + (cil[0] - c.od[0]) * d, c.od[1] + (cil[1] - c.od[1]) * d]); } }
    }
    const q = bezHacku(t), jiny = VSE().find(p => [p.k, ...p.i].some(w => bezHacku(w) === q)); if (jiny) { zrus(); jiny.f(); return; } // zkratka jiného příkazu ten rozdělaný ukončí
    hlas(`„${t}“ tady nedává smysl.`); return;
  }
  const p = navrhy[navrh] && najdiPrikazy(t).some(q => q.n === navrhy[navrh].n) ? navrhy[navrh] : najdiPrikazy(t)[0]; navrhy = []; naseptej(); if (p) p.f(); else hlas(`Příkaz „${t}“ neznám.`);
};
const CESKE = '+ěščřžýáíé', ceskaCislice = e => { const m = /^Digit(\d)$/.exec(e.code || ''); return m && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && CESKE.includes(e.key) ? m[1] : null; }; // česká klávesnice: řada číslic bez Shiftu píše +ěščřžýáíé
const vepis = t => { // jako psaní rukou, pole pak ohlásí změnu
  const p = document.activeElement; let psano = false; const h = () => { psano = true; }; p.addEventListener('input', h);
  try { document.execCommand('insertText', false, t); } catch (e) {} p.removeEventListener('input', h); if (psano || !p.setRangeText) return;
  // prohlížeč někdy příkaz insertText odmítne a nic neohlásí; znak pak vložíme sami, jinak řádek vypadá jako zaseknutý
  p.setRangeText(t, p.selectionStart, p.selectionEnd, 'end'); p.dispatchEvent(new InputEvent('input', { bubbles: true, data: t, inputType: 'insertText' })); };
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if (e.target.closest?.('#lekce') && ['Tab','Enter',' '].includes(e.key)) return;
  if (e.key === 'Escape' && !$('#spravce').hidden && $('#typyCar').hidden && $('#nabidka').hidden) { e.preventDefault(); otevriSpravce(); return; }
  if (e.key === ' ' && bezi?.n === 'knihovna' && ceka?.volby?.o && e.target === prikaz && !prikaz.value) {
    e.preventDefault(); if (!e.repeat) odpovez('o'); return;
  }
  if (e.key === 'Escape' && !$('#knihovna').hidden && $('#nabidka').hidden) { e.preventDefault(); zobrazKnihovnu(false); return; }
  if (e.key === 'Enter' && e.target === $('#hledejBlok')) { e.preventDefault(); $('#obsahKnihovny>div button')?.click(); return; }
  if (e.target.closest?.('button:focus-visible') && (e.key === 'Enter' || e.key === ' ')) return;
  shift = e.shiftKey; const a = document.activeElement, pole = a && a !== prikaz && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' && !/^(checkbox|color|radio|range|button|file)$/.test(a.type)), cmd = e.metaKey || e.ctrlKey;
  const cif = ceskaCislice(e); if (cif && (pole ? a.tagName === 'INPUT' && /^[\d\s.,-]*\d[\d\s.,-]*$/.test(a._v || '') && !/Název/.test(a.getAttribute('aria-label') || '') : ceka && (ceka.bod || ceka.cislo))) { e.preventDefault(); if (!pole) prikaz.focus(); vepis(cif); return; }
  if (cmd) { const k = e.key.toLowerCase(); if (pole && /^[sop]$/.test(k) && a.closest('#vlast')) a.blur(); /* rozepsaná hodnota platí hned */ const f = { c: () => pole || getSelection().toString() ? false : kopiruj(), v: () => pole || !schranka || prikaz.value ? false : (spust('vloz'), true), x: () => pole || kopiruj() === false ? false : smazVybrane(), z: () => e.shiftKey ? vpred() : zpet(), s: () => uloz(e.shiftKey), o: otevri, p: tiskni, a: () => { if (pole || prikaz.value) return false; vyber = new Set(prostor().prvky.filter(q => viditelny(q) && !V.hladina(q.hl).zamek)); kresli(); panely(); } }[k]; if (f && !(pole && k === 'z') && f() !== false) e.preventDefault(); return; }
  if (e.key === 'F3' || e.key === 'F8') { e.preventDefault(); prepni(e.key === 'F3' ? 'chyt' : 'orto'); return; }
  if (pole) { if (e.key === 'Escape' || e.key === 'Enter' && a.tagName !== 'TEXTAREA') a.blur(); return; }
  if (e.key === 'Tab' && ceka && ceka.bod && ceka.od && !ceka.cislo) { e.preventDefault(); zamkni(); dyn.pole = dyn.pole === 'd' ? 'u' : 'd'; pohyb(); return; }
  if (navrhy.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); navrh = (navrh + (e.key === 'ArrowDown' ? 1 : navrhy.length - 1)) % navrhy.length; naseptej(); return; }
  if (navrhy.length && e.key === 'Tab') { e.preventDefault(); prikaz.value = navrhy[navrh].k; pohyb(); naseptej(); return; }
  if (e.key === 'Escape') { if (bezi) zaznamLekce('esc'); // jedno Esc vždycky vrátí program do klidu
    if (konecPsani) konecPsani(null); else $('#psani').hidden = true;
    if (!$('#typyCar').hidden) { $('#typyCar').hidden = true; return; }
    const neco = !$('#nabidka').hidden || prikaz.value || ramecek || bezi || ceka || tahM; zavriNabidku(); stojM = null; prikaz.value = ''; ramecek = stisk = tahM = pan = null; stred.style.cursor = ''; naseptej(); if (bezi || ceka) zrus(); else if (!neco) { if (vyber.size) { vyber.clear(); kresli(); panely(); } else if (uvnitrVyrezu) ven(); } prikaz.focus(); pohyb(); return; }
  if (e.key === 'Backspace' && prikaz.value && a !== prikaz) { e.preventDefault(); prikaz.focus(); prikaz.value = prikaz.value.slice(0, -1); pohyb(); naseptej(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && !prikaz.value && !bezi && vyber.size) { e.preventDefault(); smazVybrane(); return; }
  if (e.key === 'Enter' || e.key === ' ' && !e.repeat) { if (a && a.tagName === 'BUTTON' && e.key === 'Enter' && a !== document.body) a.blur(); e.preventDefault(); enter(); return; }
  if (e.key.length === 1 && !e.isComposing) { e.preventDefault(); if (e.repeat && !/\d/.test(e.key)) return; if (a !== prikaz) prikaz.focus(); vepis(e.key); }
}); // nahoře: znak vkládáme sami, takže se neztratí, ani když měl kurzor někdo jiný, a delší stisk neotevře nabídku háčků z macOS
// ── kde je klávesnice ──
// Okno nebo pole, které není vidět, nesmí držet klávesnici: hlídač ho zavře nebo opustí.
const textove = a => a && a !== prikaz && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' && !/^(checkbox|color|radio|range|button|file)$/.test(a.type)), naPrikaz = () => { if (!document.querySelector('dialog[open]') && $('#psani').hidden && !textove(document.activeElement) && document.activeElement !== prikaz) prikaz.focus({ preventScroll: true }); };
let psaniBez = 0; const opustenePsani = () => { const a = $('#psani'); if (a.hidden) { psaniBez = 0; return; } const r = a.getBoundingClientRect(), s = stred.getBoundingClientRect(), mimo = r.right < s.left || r.left > s.right || r.bottom < s.top || r.top > s.bottom; if (document.activeElement === a && !mimo) { psaniBez = 0; return; } if (++psaniBez < 2) return; psaniBez = 0; if (konecPsani) konecPsani(); else a.hidden = true; }; // dvě kontroly po sobě, ať se nezavře pole, které se právě otevírá
let bezKlaves = null; const hlidejKlaves = () => { const b = !document.hasFocus(); if (!b) { for (const d of document.querySelectorAll('dialog[open]')) if (!d.getClientRects().length) d.removeAttribute('open'); const a = document.activeElement; if (textove(a) && !a.getClientRects().length) a.blur(); opustenePsani(); } if (b !== bezKlaves) { bezKlaves = b; $('#radek').classList.toggle('jinde', b); prikaz.placeholder = b ? 'Klávesnice je jinde. Klikni do výkresu.' : 'Zadej příkaz nebo zkratku…'; } if (!b && !document.querySelector('dialog[open]') && document.activeElement === document.body) naPrikaz(); };
addEventListener('focus', () => { hlidejKlaves(); naPrikaz(); }); stred.addEventListener('pointerdown', () => { if (!document.hasFocus()) window.focus(); queueMicrotask(() => { hlidejKlaves(); naPrikaz(); }); }, true); addEventListener('blur', hlidejKlaves); setInterval(hlidejKlaves, 500);
stred.addEventListener('mouseenter', () => { if (textove(document.activeElement) && document.activeElement.value !== document.activeElement._v && document.activeElement._v !== undefined) return; if (document.activeElement.tagName !== 'INPUT' || document.activeElement.type === 'color') naPrikaz(); });
// Stopa posledních kláves pro hlášení chyby aplikace. Znaky psané do textových polí nezapisuje.
const stopa = []; const zapisStopu = e => { const a = document.activeElement; if (textove(a) || $('#okno').open) return; stopa.push([round(performance.now() / 100) / 10, e.key, a === prikaz ? 'P' : a.tagName + (a.id ? '#' + a.id : ''), ceka ? 'ceka' : bezi ? 'bezi' : 'klid', prikaz.value.length].join(' ')); if (stopa.length > 40) stopa.shift(); };
addEventListener('keydown', zapisStopu, true); for (const u of ['focus', 'blur']) addEventListener(u, () => zapisStopu({ key: u === 'focus' ? '<okno má klávesnici>' : '<okno ztratilo klávesnici>' }));
addEventListener('keyup', e => { if (e.key === 'Shift') { shift = false; pohyb(); } });
const smazVybrane = () => { const s = [...vyber].filter(q => !V.hladina(q.hl).zamek); vyber.clear(); zamen(s, []); };
// Zpět uprostřed kreslení se týká jen rozdělané věci: u čáry vezme poslední bod, jinak příkaz zruší (bezi.krok: něco je zadané a ještě se nezapsalo). Hotové prvky vrací až mimo ni.
const zpet = () => { if (ceka && ceka.volby && ceka.volby.u === 'Krok zpět') { odpovez('u'); return; } if (ceka && (ceka.od || bezi && bezi.krok === V.verze)) { zrus(); hlas('Příkaz je zrušený. Další Zpět vrátí předchozí změnu.'); return; } if (bezi) zrus(); if (edB && V.zpetne[V.zpetne.length - 1] === edB.znacka) return hlas('V bloku už není co vrátit.'); const k = V.zpet(); if (!k) return hlas('Není co vrátit.'); if (lekce) lekce.zmeny.add('zpet'); poKroku(k); }, vpred = () => { if (bezi) zrus(); const k = V.vpred(); if (!k) return; poKroku(k); };
const poKroku = k => { zavriStoj(); vyber.clear(); uvnitrVyrezu = null; if (k.list && V.listy.includes(k.list) && !(k.list.model && !L.model)) { if (k.list !== L) prejdi(k.list); } if (!V.listy.includes(L) && !edB) prejdi(V.model); klid(); zmena(); };
const prepni = k => { prep[k] = !prep[k]; localStorage.os_prep = JSON.stringify(prep); stavPrep(); stred.classList.toggle('svetly', !prep.tma); kresli(); }, stavPrep = () => $$('[data-prep]').forEach(b => b.setAttribute('aria-pressed', prep[b.dataset.prep]));

// ── nabídka při najetí: stačí chvíli stát na vybraném prvku nebo na jeho úchopu ──
const DRUHY = { cara: 'Čára', kruh: 'Kružnice', oblouk: 'Oblouk', text: 'Text', srafa: 'Šrafa', kota: 'Kóta', blok: 'Blok', vyrez: 'Výřez', krivka: 'Křivka', sit: 'Plocha', bod: 'Bod', obraz: 'Obrázek' };
const druhPrvku = e => { if (e.t !== 'blok') return DRUHY[e.t] || 'Prvek'; const o = OS.otvor(e), z = OS.zarizeni(e);
  return o ? o.druh === 'DVERE' ? 'Dveře' : 'Okno' : OS.mistnost(e) ? 'Místnost' : OS.schody(e) ? 'Schody' : OS.vyska(e) ? 'Výšková kóta' : OS.osaBlok(V, e) ? 'Osa' : OS.pripominka(e) ? 'Připomínka' : z ? z.b.n : e.nazev.startsWith('Podklad ') ? 'Podklad' : /^OS-TABMIST-/.test(e.nazev) ? 'Tabulka místností' : /^\*|^OS-/.test(e.nazev) ? 'Blok' : 'Blok ' + e.nazev; };
const popisVyberu = s => { const hl = new Set(s.map(e => e.hl)); return `${s.length > 1 ? `Vybráno: ${s.length}` : druhPrvku(s[0])} · ${hl.size > 1 ? 'různé hladiny' : 'hladina ' + s[0].hl}`; };
let dalOd = null, stojT = null, stojM = null; const zavriStoj = () => { clearTimeout(stojT); stojT = null; if (stojM) { stojM = null; zavriNabidku(); } };
// Nabídka platí jen pro stav, ve kterém se otevřela: stejný výkres bez další změny, stejný výběr, žádný příkaz
const stojPlati = () => stojM.v === V && stojM.verze === V.verze && stojM.kde === prostor() && !bezi && !ceka && vyber.size === stojM.s.length && stojM.s.every(e => vyber.has(e) && !V.hladina(e.hl).zamek);
const ukazStoj = (q, n) => { const r = stred.getBoundingClientRect(), s = [...vyber], krok = f => () => { const plati = stojM && stojPlati(); zavriStoj(); if (plati) f(); }, pr = k => [PRIKAZY[k].n, () => spust(k)], kolik = s.length > 1 ? ` (${s.length})` : '', e = s[0];
  const upravy = s.length === 1 && maUpravu(e) ? [[e.t === 'vyrez' ? 'Upravit obsah výřezu' : 'Upravit', () => uprav(e)]] : [], spolecne = s.some(q => q.t === 'vyrez') ? ['presun'] : ['presun', 'kopie', 'otoc', 'zrcadli'];
  ukazNabidku([popisVyberu(s), ...n, ...(n.length ? [null] : []), ...upravy, ...spolecne.map(pr), null, ['Smazat' + kolik, smazVybrane]].map(w => Array.isArray(w) ? [w[0], krok(w[1])] : w), { clientX: r.left + q[0] + 12, clientY: r.top + q[1] + 12 }); stojM = { px: q, v: V, verze: V.verze, kde: prostor(), s }; };
const maUpravu = e => /text|kota|vyrez/.test(e.t) || e.t === 'blok' && (e.at && e.at.length > 0 || !sRozmery(e) && !/^(\*|OS-|Podklad )/.test(e.nazev));
const upravyBodu = u => { // bod čáry: smazat bod, přidat bod
  const e = u.e, i = e.b.findIndex(q => vzd(q, u[0]) < 1e-6), nej = e.uz ? 3 : 2; if (i < 0) return []; const zm = n => { V.zmen(prostor(), [e], [n]); vyber.delete(e); vyber.add(n); zmena(); };
  return [...(e.b.length > nej ? [['Smazat bod', () => { const n = kopie(e); n.b.splice(i, 1); zm(n); }]] : []), ...(i < e.b.length - 1 || e.uz ? [['Přidat bod za tento', () => { const n = kopie(e), b = e.b[(i + 1) % e.b.length]; n.b.splice(i + 1, 0, [(e.b[i][0] + b[0]) / 2, (e.b[i][1] + b[1]) / 2]); zm(n); }]] : [])];
};
const upravyKoty = u => { const k = u.e, O = V.osaKoty(k), tah = f => () => uchopem(Object.assign([u[0], f || u[1], f ? 'text' : u[2]], { e: k }));
  const text = odk => p => { const n = kopie(k); n.tp = [p[0], p[1]]; delete n.g; if (odk) n.odk = true; else delete n.odk; return n; }, zpetText = ['Vrátit text doprostřed', () => { const n = kopie(k); delete n.tp; delete n.odk; delete n.g; zamen([k], [n]); vyber = new Set([n]); panely(); }];
  return u[2] === 'text' ? [['Posunout jen text', tah(text(false))], ['Posunout text s odkazem', tah(text(true))], ['Posunout i s kótovací čárou', () => { const w = vsechnyUchopy().find(q => q.e === k && q[2] === 'čára'), z = u[0]; uchopem(Object.assign([z, p => w[1]([w[0][0] + p[0] - z[0], w[0][1] + p[1] - z[1]]), 'posunčáry'], { e: k })); }], ...(k.tp ? [zpetText] : [])] : [['Protáhnout', tah()], ['Pokračovat v řetězci', () => { dalOd = { e: k, a: vzd(u[0], u[2] === 'bod' ? k.a : O.A) < vzd(u[0], u[2] === 'bod' ? k.b : O.B) ? k.a : k.b }; spust('kotaDal'); }]]; };
let popisek0 = null; // nevybraný prvek pod stojící myší: jen popisek u kurzoru, nabídka by překážela při klikání
const stojNaUchopu = e => {
  if (stojM) { if (!e.target.closest('#nabidka') && vzd(mys, stojM.px) > 24) { const r = $('#nabidka').getBoundingClientRect(), d = hypot(max(r.left - e.clientX, 0, e.clientX - r.right), max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d > 40) zavriStoj(); } return; }
  clearTimeout(stojT); if (popisek0) { popisek0 = null; pohyb(); } const klidne = () => !ceka && !bezi && !ramecek && !tahM && !pan; if (!klidne() || e.buttons || !e.target.closest('#stred')) return; stojT = setTimeout(() => {
    if (!klidne() || !nadPlatnem || !$('#nabidka').hidden || !$('#psani').hidden || document.querySelector('dialog[open]')) return; const u = vyber.size ? naUchopu() : null;
    if (u) { ukazStoj(naPx(u[0]), u.e.t === 'kota' ? upravyKoty(u) : [['Protáhnout', () => uchopem(u)], ...(u.e.t === 'cara' ? upravyBodu(u) : [])]); return; }
    if (vyber.size && podMysi(mys, q => vyber.has(q))) { ukazStoj(mys, []); return; }
    const n = podMysi(); if (n) { popisek0 = `${popisVyberu([n])} · klikni pro úpravy`; pohyb(); }
  }, 350);
};
addEventListener('mousemove', e => { if (V) stojNaUchopu(e); }); addEventListener('mousedown', e => { if (!e.target.closest('#nabidka')) { clearTimeout(stojT); stojM = null; } }, true);

// ── připomínky pro agenta ──
let druhP = 'vykres'; const ptejPripominku = (nadpis, text, druh = druhP) => new Promise(ok => { const d = $('#okno'), tl = Object.entries(OS.DRUHY_PRIPOMINEK).map(([k, n]) => el('button', { type: 'button', textContent: n, className: k === druh ? 'ted' : '', onclick: () => { druh = k; tl.forEach((b, i) => { b.className = Object.keys(OS.DRUHY_PRIPOMINEK)[i] === k ? 'ted' : ''; }); t.focus(); } })), t = el('textarea', { value: text, rows: 4, 'aria-label': 'Text připomínky' }), f = el('form', { method: 'dialog' }, el('div', { className: 'stitky druh' }, ...tl), t, el('div', { className: 'konec' }, el('button', { type: 'button', textContent: 'Zrušit', onclick: () => d.close('ne') }), el('button', { value: 'ok', textContent: 'Uložit' }))); t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); d.close('ok'); } }; f.className = 'prip'; d.replaceChildren(el('h2', { textContent: nadpis }), f); d.returnValue = ''; d.onclose = () => { prikaz.focus(); if (d.returnValue !== 'ok' || !t.value.trim()) return ok(null); druhP = druh; ok({ text: t.value.trim(), druh }); }; d.showModal(); t.focus(); });
const zmenPripominku = (q, zm) => { V.zmen(q.l, [q.e], [OS.upravPripominku(V, q.e, zm)]); vyber.clear(); zmena(); };
const ukazPripominku = q => { if (q.l !== L) prejdi(q.l); const p = pohledy.get(L), o = q.oblast || [q.e.p[0] - 60 * papir(), q.e.p[1] - 40 * papir(), q.e.p[0] + 60 * papir(), q.e.p[1] + 40 * papir()]; p.k = min(W / max(1e-9, o[2] - o[0]), H / max(1e-9, o[3] - o[1])) * .5; p.x = (o[0] + o[2]) / 2; p.y = (o[1] + o[3]) / 2; vyber = new Set([q.e]); kresli(); panely(); };
const predej = async () => { if (bezi) zrus(); const nove = () => OS.vsechnyPripominky(V).filter(q => q.stav === 'nova'); let n = nove(), sama = 0;
  if (!n.length) { // předání bez připomínky: agent se má podívat, co uživatel nakreslil
    const c = OS.vsechnyPripominky(V).reduce((m, w) => max(m, w.cislo), 0) + 1; V.zmen(prostor(), [], [OS.vytvorPripominku(V, { cislo: c, text: 'Pokračuj. Podívej se, co jsem ve výkresu změnil.' }, naVykres([W / 2, H / 2]), papir(), pismoV())]); sama = 1; n = nove(); }
  for (const q of n) V.zmen(q.l, [q.e], [OS.upravPripominku(V, q.e, { stav: 'predano' })]); zmena();
  if (dok.cviceni) {
    hlas('Cvičné předání bez ukládání souboru. Čekám na ukázkovou odpověď.');
    simulujOdpoved();
    return;
  }
  if (OSapp.naPredani) { uschovej(); let ok = false; try { ok = await OSapp.naPredani(n.length); } catch (e) { console.warn('předání agentovi', e); } if (ok) return; } // program kolem AutoEdu může mít agenta přímo v okně, ten soubor na disku nepotřebuje
  if (await uloz()) hlas(`Předáno: ${n.length}. Teď chvíli nekresli, opravený výkres se načte sám.`); else { for (const q of n) V.zpet(); if (sama) V.zpet(); vyber.clear(); zmena(); hlas('Nepředáno, soubor se neuložil. Zkus „Předat agentovi“ znovu a vyber, kam ho uložit.'); } };
let hotoveVidet = false; const seznamPripominek = () => {
  const p = V ? OS.vsechnyPripominky(V) : [], b = $('#pripominky'), n = p.filter(q => q.stav === 'nova').length, ziv = p.filter(q => q.stav !== 'hotovo'), hot = p.filter(q => q.stav === 'hotovo'); b.hidden = !p.length; if (!p.length) return;
  const radky = s => el('div', {}, ...s.map(q => el('div', { className: 'pr1 ' + q.stav }, el('button', { title: 'Ukázat ve výkresu', onclick: () => ukazPripominku(q) }, el('b', { textContent: q.cislo }), el('span', { textContent: q.text }), el('small', { textContent: (q.druh === 'aplikace' ? 'aplikace, ' : '') + OS.STAVY_PRIPOMINEK[q.stav] + (q.odpoved ? ': ' + q.odpoved : '') })), el('button', { className: 'zavri', textContent: '×', title: 'Smazat připomínku', 'aria-label': 'Smazat připomínku ' + q.cislo, onclick: () => { V.zmen(q.l, [q.e], []); vyber.clear(); zmena(); } }))));
  b.replaceChildren(el('h2', {}, `Připomínky (${ziv.length})`, el('button', { textContent: dok.cviceni ? 'Předat agentovi (ukázka)' : 'Předat agentovi', title: n ? '' : 'Bez nové připomínky: výkres se uloží a agent se podívá, co jsi změnil', 'data-predat':'', onclick: predej })), ...(ziv.length ? [radky(ziv)] : []), ...(hot.length ? [el('h2', {}, el('button', { textContent: `${hotoveVidet ? '▾' : '▸'} Zapracované (${hot.length})`, 'aria-expanded': String(hotoveVidet), onclick: () => { hotoveVidet = !hotoveVidet; seznamPripominek(); } }), el('button', { textContent: 'Smazat', title: 'Smazat zapracované připomínky z výkresu', onclick: () => { for (const l of new Set(hot.map(q => q.l))) V.zmen(l, hot.filter(q => q.l === l).map(q => q.e), []); vyber.clear(); zmena(); } })), ...(hotoveVidet ? [radky(hot)] : [])] : []));
};
// Soubor na disku změnil někdo jiný (agent): načte se sám. Rozdělaná práce se nikdy nezahodí.
// Co je na disku: seznamy prvků a poslední zásah v historii. Podle toho se pozná, co uživatel nakreslil potom.
const znacUlozene = (d, v) => { d.naDisku = new Map(v.listy.map(l => [l, l.prvky])); d.znacka = v.zpetne[v.zpetne.length - 1] || null; };
// Uživatel kreslil dál, zatímco agent pracoval: jeho zásahy od posledního uložení se přenesou do verze od agenta.
// Vrací počet přenesených prvků, nebo null, když to bezpečně nejde (změna hladin a bloků, nový list, oba změnili stejný prvek).
const slucDoAgenta = (d, v) => { const m = d.V, z = m.zpetne, i = d.znacka ? z.lastIndexOf(d.znacka) : -1; if (!d.naDisku || d.znacka && i < 0 || !d.znacka && z.length >= 300) return null;
  const moje = z.slice(i + 1); if (moje.some(k => !k.list)) return null; const kroky = []; let n = 0;
  for (const l of new Set(moje.map(k => k.list))) { const zakl = d.naDisku.get(l), vl = v.listy.find(q => q.nazev === l.nazev); if (!zakl || !vl || !m.listy.includes(l)) return null;
    const ted = new Set(l.prvky), byl = new Set(zakl), pryc = zakl.filter(e => !ted.has(e)), nove = l.prvky.filter(e => !byl.has(e)), o = (w, e) => w.rozloz(e).o, stejne = (a, b) => a.every((x, k) => abs(x - b[k]) < 1e-6), smaz = [];
    for (const e of pryc) { const a = o(m, e), c = vl.prvky.filter(q => !smaz.includes(q) && q.t === e.t && q.hl === e.hl && (e.hnd ? q.hnd === e.hnd : true) && stejne(o(v, q), a)); if (c.length !== 1) return null; smaz.push(c[0]); }
    for (const e of nove) if (!v.hladiny.has(e.hl) || e.t === 'blok' && !v.bloky.has(e.nazev)) return null;
    kroky.push([vl, smaz, nove]); n += max(smaz.length, nove.length); }
  znacUlozene(d, v); for (const [vl, smaz, nove] of kroky) v.zmen(vl, smaz, nove); return n; };
const vymenDok = (d, v) => { const na = (a, f) => { const m = new Map(); for (const [l, p] of a) { const n = f(l); if (n) m.set(n, p); } return m; }, jmL = l => v.listy.find(q => q.nazev === l.nazev); const ja = d === dok; if (ja) { if (edB) konecBloku(false); if (bezi) zrus(); if (uvnitrVyrezu) ven(); uschovej(); } if (!v.zpetne.length) znacUlozene(d, v); d.pohledy = na(d.pohledy, jmL); d.L = jmL(d.L) || v.model; d.V = v; d.neulozeno = false; if (!v.hladiny.has(d.hladina)) d.hladina = '0'; if (!ja) return; ({ V, L, pohledy, hladina, neulozeno } = d); if (!pohledy.has(L)) { pohledy.set(L, { k: 1, x: 0, y: 0 }); ukazVse(); } vyber.clear(); klid(); };
let hlida = false; const hlidej = async () => { if (hlida) return; hlida = true; try { uschovej(); for (const d of [...doky]) { if (!d.handle || !d.cas || d === dok && (bezi || ceka || prikaz.value || $('#okno').open || !$('#psani').hidden || $('#vlast').contains(document.activeElement))) continue; const f = await d.handle.getFile(); if (f.lastModified <= d.cas) continue; const t = await f.arrayBuffer(); if (!t.byteLength) continue; const v = OS.cti(OS.dekoduj(t)), o = OS.vsechnyPripominky(v); uschovej(); d.cas = f.lastModified; const st = d === dok ? { V, prvky: L.prvky } : null, uk = () => prehraj(st) ? ' Přehrávám, co nakreslil. Klávesa nebo klik ukáže vše hned.' : '';
  const sl = d.neulozeno ? slucDoAgenta(d, v) : null; if (sl !== null) { vymenDok(d, v); d.neulozeno = true; if (d === dok) { neulozeno = true; panely(); hlas(`Agent vrátil výkres. Tvoje změny z doby, kdy pracoval, v něm zůstaly (${sl}). Ulož ho.${uk()}`); } } else if (d.neulozeno) { const j = d.jmeno; d.handle = null; if (d === dok) handle = null; nacti(v, j + ' – od agenta'); handle = null; hlas('Agent vrátil výkres, ale ty máš neuložené změny. Jeho verze je v nové záložce, tvoje zůstala.'); } else { vymenDok(d, v); if (d === dok) hlas(`Výkres se načetl znovu. Hotové připomínky: ${o.filter(q => q.stav === 'hotovo').length}${o.some(q => q.stav === 'dotaz') ? ', agent se na něco ptá' : ''}.${uk()}`); } } } catch (e) { console.warn('hlídání souboru', e); } hlida = false; };
setInterval(hlidej, 2000);

// ── úprava dvojklikem ──
const uprav = async e => {
  if (OS.pripominka(e)) { const q = { l: prostor(), e, ...OS.pripominka(e) }, d0 = druhP, t = await ptejPripominku(`Připomínka ${q.cislo}`, q.text, q.druh); druhP = d0; if (t && (t.text !== q.text || t.druh !== q.druh)) zmenPripominku(q, { ...t, stav: 'nova', odpoved: '' }); return; }
  if (OS.mistnost(e)) { const h = OS.hodnotyBloku(e), q = await formular('Místnost', [{ id: 'CISLO', n: 'Číslo', h: h.CISLO }, { id: 'NAZEV', n: 'Název', h: h.NAZEV }]); if (q) zamen([e], [OS.upravMistnost(V, e, { hodnoty: q })]); return; }
  if (e.t === 'text') { vyber.clear(); const n = e.s.split('\n').length, s = await pis(e.svis === 3 ? [e.p[0], e.p[1] - e.v] : e.p, e.s, e.v, e.uhel); klid(); if (s && s !== e.s) zamen([e], [{ ...kopie(e), s, ...(s.includes('\n') ? { mtext: true, svis: e.svis || 1 } : {}) }]); }
  else if (e.t === 'blok' && e.at && e.at.length) { const b = V.bloky.get(e.nazev), pop = t => ((b && b.prvky.find(q => q.sablona && q.tag === t.tag)) || {}).vyzva || t.tag, h = await formular(OS.vyska(e) ? 'Výšková kóta' : OS.osaBlok(V, e) ? 'Osa' : OS.otvor(e) ? 'Popis' : /ROZPISKA/i.test(e.nazev) ? 'Rozpiska' : 'Popisy bloku', e.at.map(t => ({ id: t.tag, n: pop(t), h: t.s }))); if (h) zamen([e], [{ ...kopie(e), at: e.at.map(t => ({ ...kopie(t), s: h[t.tag] })) }]); }
  else if (e.t === 'blok' && !sRozmery(e)) upravBlok(e.nazev);
  else if (e.t === 'vyrez') vejdi(e);
  else if (e.t === 'kota') { const [a, b] = (e.text || '<>').split('\\X'), m = V.hodnotaKoty(vzd(V.osaKoty(e).A, V.osaKoty(e).B), e), h = await formular('Kóta, skutečná míra ' + m, [{ id: 'a', n: 'Nad čarou', h: a.replace('<>', m) }, { id: 'b', n: 'Pod čarou', h: b || '' }]); if (h) { const n = kopie(e); delete n.g; delete n.text; const A = h.a.trim() === m || !h.a.trim() ? '<>' : a.includes('<>') && h.a.includes(m) ? h.a.replace(m, '<>') : h.a; const t = A + (h.b.trim() ? '\\X' + h.b.trim() : ''); if (t !== '<>') n.text = t; zamen([e], [n]); } }
};

// ── okna ──
const formular = (nadpis, pole, ok = 'Použít') => new Promise(hotovo => { const d = $('#okno'), f = el('form', { method: 'dialog' }); for (const p of pole) { const i = p.v ? el('select', {}, ...p.v.map(v => el('option', { value: v, textContent: v, selected: v === p.h }))) : el('input', { value: p.h ?? '', autocomplete: 'off' }); i.name = p.id; i.id = 'f_' + p.id; if (p.uk) { const b = el('div', { className: 'sUk' }, i, p.uk(i.value)); i.onchange = () => b.lastChild.replaceWith(p.uk(i.value)); f.append(el('label', { htmlFor: i.id, textContent: p.n }), b); } else f.append(el('label', { htmlFor: i.id, textContent: p.n }), i); } f.append(el('div', { className: 'konec' }, el('button', { value: 'ne', type: 'button', textContent: 'Zrušit', onclick: () => d.close('ne') }), el('button', { value: 'ok', textContent: ok }))); d.className = ''; d.replaceChildren(el('h2', { textContent: nadpis }), f); d.returnValue = ''; d.onclose = () => { hotovo(d.returnValue === 'ok' ? Object.fromEntries(new FormData(f)) : null); queueMicrotask(naPrikaz); }; if (d.open) d.close(); d.showModal(); });
const NAPOVEDA = [ // [oddíl, [[klávesa nebo heslo, co to dělá]…]]
  ['Myš a klávesy', [['Kolečko', 'točením zoom, stiskem posun, dvojstiskem celý výkres'], ['Enter, mezerník', 'potvrdí; v klidu zopakuje poslední příkaz'], ['Esc', 'ukončí příkaz; co je nakreslené, zůstane. Druhé Esc zruší výběr.'], ['Pravé tlačítko', 'nabídka k tomu, na co ukazuješ'], ['Najetí myší', 'zůstaň chvíli stát na prvku a uvidíš jeho druh a hladinu. Na vybraném prvku se otevře nabídka s nejčastějšími úpravami, na úchopu i s úpravou bodu'], ['Šipka u nástroje', 'ukáže další varianty, třeba tvary schodiště nebo způsoby kružnice. Klik na nástroj spustí tu, kterou jsi v nabídce vybral naposledy. Napsaný příkaz se panelem neřídí a začne vždy základní variantou. Jinou napíšeš za zkratku: C T, SCH L'], ['Dvojklik', 'upraví text, rozpisku, blok nebo obsah výřezu'], ['Shift', 'při kreslení jen vodorovně a svisle'], ['Cmd+Z, Cmd+Shift+Z', 'zpět a vpřed. Při kreslení čáry vezme Cmd+Z poslední bod, v jiném rozdělaném příkazu příkaz zruší. Hotové prvky vrací až potom'], ['Cmd+C, Cmd+V', 'kopie, i mezi výkresy'], ['Cmd+S', 'uložit'], ['F3, F8', 'úchop a orto']]],
  ['Rozměry a body', [['3500', 'délka ve směru kurzoru'], ['3500 Tab 30', 'délka a úhel; u obdélníku šířka a výška'], ['4000,3000', 'o kolik doprava a nahoru od posledního bodu'], ['#4000,3000', 'přesné souřadnice ve výkresu'], ['Odstup od bodu', 'v příkazu stiskni myš na bodu a táhni, pak napiš vzdálenost'], ['Trasování', 'zastav se na bodu a jeď od něj vodorovně nebo svisle'], ['Úchop', 'kurzor se chytá na konec, střed, průsečík, kolmici; nastavíš šipkou u tlačítka Úchop dole']]],
  ['Výběr a úchopy', [['Klik', 'přidá prvek do výběru'], ['Shift + klik', 'odebere ho'], ['Okno zleva doprava', 'vybere jen prvky, které jsou v okně celé'], ['Okno zprava doleva', 'vybere i prvky, kterých se okno jen dotkne'], ['Modrý úchop', 'klikni na něj, posuň, klikni; mezerník cestou přepne posun, otočení, měřítko a zrcadlení'], ['Bod v řetězci kót', 'klikni na úchop měřeného bodu: posune se i u sousední kóty. Jen jednu kótu posuneš, když úchop chytíš s klávesou Cmd (ve Windows Ctrl), nebo cestou zvolíš J'], ['Nejdřív výběr, pak příkaz', 'funguje u všech úprav; F rovnou zaoblí dvě vybrané čáry'], ['Vlastnosti', 'vpravo dole: hladina, barva, typ čáry, rozměry vybraného prvku']]],
  ['Hladiny a čáry', [['Správce hladin (LA)', 'tlačítko Správce vpravo: všechny hladiny ve velké tabulce, skupiny podle předpony, hledání'], ['Víc hladin najednou', 'v okně vyber Cmd nebo Shift + klikem; změna platí pro všechny vybrané'], ['Typ čáry', 'klikni na ukázku čáry, vybereš ze seznamu s náhledy. Značky ze souborů .shx program nenačítá: v čáře zůstane mezera, vyber místo ní přednastavený typ'], ['Skrytá hladina', 'program upozorní, když kreslíš do hladiny, která není vidět'], ['Tloušťky', 'tlačítko dole ukáže skutečné tloušťky čar'], ['Šablona', 'nový výkres má hladiny pro stavbu, situaci i sítě (SIT_, KO)']]],
  ['Kóty a popisy', [['D', 'kóta; klikej dál a vznikne řetězec'], ['DAL', 'šikmá kóta rovnoběžná s hranou, ukáže skutečnou délku'], ['DAN', 'úhlová kóta: vyber dvě úsečky a umísti oblouk'], ['DCO', 'naváže na hotovou kótu'], ['AK', 'okótuje všechny stěny pod čarou'], ['Měřítko výkresu', 'volba dole: řídí velikost kót, textů a značek a hustotu šraf a typů čar. Po změně se přepočítá i to, co už je nakreslené. Uloží se do výkresu'], ['Změna prvku', 'když změníš, posuneš nebo smažeš okno, dveře nebo stěnu, kóty na jejich hranách se přepočítají samy. Kótu s ručně napsaným číslem nebo bez jasné vazby program nechá být a dá k ní trojúhelník s vykřičníkem, který se netiskne. Taková kóta se už sama nemění, dokud ji neopravíš nebo varování nezrušíš. Důvod najdeš ve Vlastnostech kóty. Zmizí, když kótu opravíš, nebo tlačítkem „Kóta je v pořádku“'], ['Změna stěny a plocha', 'když posuneš stěnu, místnost (MS), která na ní leží, se zvětší nebo zmenší, plocha se přepočítá a tabulka místností se obnoví. Když to není jisté nebo je plocha obyčejný text, zůstane stará a dostane stejný trojúhelník. Důvod je ve Vlastnostech místnosti'], ['MP', 'přepočítá jen vybrané kóty a texty na jiné měřítko'], ['VK', 'výšková kóta. Začne značkou pro řez. Na půdorys přepneš tlačítkem nad příkazovým řádkem, hotovou kótu ve Vlastnostech, výšku upravíš dvojklikem'], ['LE, T', 'odkaz se šipkou a text']]],
  ['Stavební prvky', [['MS', 'místnost: táhni obdélník, hrany se přichytí na mezeru pro příčku'], ['SM', 'z místností udělá stěny'], ['DV, OK', 'dveře a okno: najeď na stěnu, odstup od konce můžeš napsat. Dveře ve stěně od 200 mm mají ostění se zubem 50 mm a zárubeň. V poli Ostění zvolíš rovné ostění nebo vlastní šířku zubu. Typ dveří vybereš vpravo ve Vlastnostech: u asymetrických zadáš hlavní křídlo a pole Závěs určí jeho stranu. K otevíravým dveřím přidáš pevný díl vlevo, vpravo nebo na obou stranách, k dveřím i nadsvětlík. Šířka a výška jsou průchod; ve značce je za + šířka pevných dílů a výška nadsvětlíku, třeba 900+400 a 1970+500. Bublina s označením má velikost podle Měřítka výkresu. Okno jde v poli Rám dát doprostřed, k líci nebo předsadit před stěnu do zateplení. Otvor prořízne i zateplení. Okno v zateplené stěně má přesah izolace přes rám 40 mm po stranách a 50 mm v nadpraží, změníš ho ve Vlastnostech'], ['SCH', 'schody: tvar vybereš šipkou u nástroje. Rovné zadáš dvěma body, do L a do U třemi: začátek, roh, konec. Počet a rozměry stupňů program spočítá z konstrukční výšky ve Vlastnostech. Schody přímé s podestou a zakřivené vložíš volbou „Jiný tvar, jedním klikem“'], ['SCH: jalový stupeň', 'u schodů do L a do U s podestou. Ve Vlastnostech zvolíš půl stupně nebo celý stupeň a rameno: horní, dolní nebo obě'], ['SCH: kosé stupně', 'jejich počet určí program. Pole Začátek točení, nebo úchop na výstupní čáře, posune místo, kde se schody začnou točit. Program upozorní, když je stupeň u vnitřní hrany užší než 130 mm'], ['KN', 'knihovna bloků. V Koupelně a Kuchyni přepni Půdorys / Řez v knihovně nebo ve Vlastnostech vybraného předmětu.'], ['B, BE', 'nový blok z výběru, úprava bloku'], ['Měřítko bloku', 'pole ve Vlastnostech bloku, který má šrafy nebo typy čar: řídí se výkresem, nebo mu dáš vlastní měřítko'], ['OS', 'osa se značkou: dva body, značka je u prvního. Svislé osy dostanou číslo, vodorovné písmeno. Osa je jeden prvek: tažením za konec změníš délku, dvojklikem označení'], ['MO', 'oblast měřítka: obtáhneš část výkresu a napíšeš měřítko, třeba 5. Uvnitř se čáry, kóty a texty řídí tímto měřítkem, jinde platí Měřítko výkresu dole'], ['H', 'šrafa: klikni dovnitř uzavřené plochy; s vybranou vlnovkou izolace ji vymění za pás se šrafou'], ['Typy čar a šrafy', 'program má vlastní sadu: šrafy materiálů v příkazu H a typy čar včetně inženýrských sítí ve výběru typu čáry. Zdroj je ve složce support/ (autoed.lin, autoed.pat) a jde použít i v jiném CADu. Vlastní soubor .lin nebo .pat přetáhni do okna, program si ho pamatuje v prohlížeči'], ['HI', 'hydroizolace: vedeš jednu lomenou čáru, kreslí se jako plné obdélníky mezi dvěma tenkými čarami; šířku na papíře drží Měřítko výkresu, u jedné čáry ji změní „Měř. čáry“ ve Vlastnostech'], ['A', 'oblouk čtyřmi způsoby: 3 body, začátek–střed–konec, střed–začátek–konec, začátek–konec–poloměr; vybereš šipkou u nástroje, nebo napiš A a písmeno B, S, C, R'], ['C', 'kružnice: střed a poloměr, 2 body, nebo 3 body; vybereš šipkou u nástroje, nebo napiš C a písmeno S, D, T'], ['TR, EX', 'klik do prázdna a čára: ořízne nebo prodlouží všechno, co kříží; Shift je prohodí']]],
  ['Listy a tisk', [['+ List', 'nový list s výřezem a rozpiskou'], ['Výřez', 'ukazuje kus modelu v měřítku; dvojklik posune obsah'], ['Přepočítat obsah výřezu', 'když jsou popisy ve výřezu pro jiné měřítko, vyber výřez a vpravo ve Vlastnostech uvidíš upozornění a tohle tlačítko. Změna platí i v ostatních výřezech stejného místa'], ['Vytisknout PDF', 'vektorové PDF, černobíle i barevně. Když výkres ještě nemá list, program ho nejdřív založí'], ['Komu co poslat', 'kdo má CAD, tomu pošli DXF z tlačítka Uložit a výkres si otevře a upraví. Kdo CAD nemá, tomu pošli PDF'], ['RZ', 'rozpiska; údaje vyplníš dvojklikem. Měřítka všech výřezů na listu doplní program']]],
  ['Reference a podklady', [['XR', 'připojí výkresy, na které se soubor odkazuje'], ['PK', 'vloží cizí DXF nebo DWG (katastr, zaměření) pod výkres, zamčený. PDF a obrázek mají vlastní oddíl'], ['DWG', 'otevřeš rovnou (formáty 2000 až 2018); uložení vytvoří DXF, původní DWG zůstane. Odkazy s textem se převedou na čáru, šipku a text'], ['Záložka Reference', 'vpravo vedle Hladin: strom připojených výkresů, stav, skrytí, odpojení; dvojklik referenci najde']]],
  ['AI agent', [['KM', 'napiš připomínku přímo do místa, které má agent opravit'], ['Předat agentovi · PA', 'uloží výkres sám; agent ho opraví a program ho načte do stejné záložky. Jde i bez připomínky. Co nakreslíš, než agent skončí, ve výkresu zůstane'], ['1. Stáhni repozitář', 'AutoEd z GitHubu do počítače; jsou v něm nástroje, kterými agent výkres čte a ukládá'], ['2. Spusť agenta v té složce', 'programovací agent (Claude Code, Codex, Cursor…) musí běžet ve složce staženého repozitáře; chat v prohlížeči nestačí'], ['3. Řekni mu', '„Přečti AGENTS.md a zapracuj připomínky ve výkresu“ a přidej cestu k uloženému DXF']]],
  ['Terén', [['1. XR', 'připoj výkres s vrstevnicemi, pokud nejsou přímo ve výkresu'], ['2. REC, PL', 'nakresli uzavřenou čarou obrys budoucí roviny: terasa, stání, dům'], ['3. RV', 'klikni na obrys, napiš výšku, spád a sklon svahů; program dokreslí nové vrstevnice a spočítá výkop a násyp'], ['PT', 'přepočítat, když obrys nebo vrstevnici posuneš'], ['VT', 'výška pod kurzorem, původní i nová'], ['RT', 'řez terénem mezi dvěma body'], ['VV', 'zkopíruje vrstevnice do výkresu k ruční úpravě'], ['Pozor', 'kubatury jsou bez nakypření, ornice a skladeb; svah 0 znamená opěrnou zeď']]],
  ['PDF a obrázek pod výkresem', [['PK', 'vloží PDF, sken nebo obrázek; vektorové PDF jsou čáry, na které se dá chytat. Měřítko napsané na listu program nabídne sám'], ['PK znovu', 'stejný soubor vymění obsah, místo a měřítko zůstane'], ['KP', 'nastaví měřítko podkladu ze dvou bodů a známé délky'], ['RP', 'rozloží vektorové PDF na čáry, texty a šrafy']]],
];
const KROKY = [['Napiš příkaz', 'Nikam neklikej a piš: L čára, REC obdélník, D kóta. U kurzoru se ukáže nabídka, Enter potvrdí.'], ['Zadej rozměr', 'Ukaž směr myší a napiš 3500. Tab přepne na úhel.'], ['Vyber a uprav', 'Klikni na prvek, pak napiš M posun, CO kopie, TR oříznutí. Nebo chyť modrý úchop.'], ['Rozděl to do hladin', 'Vpravo zvol hladinu, do které kreslíš. Tlačítko Správce otevře všechny.'], ['Dej to na list', '+ List dole přidá papír s rozpiskou a výřezem v měřítku.'], ['Ulož nebo předej agentovi', 'Cmd+S uloží DXF. Připomínku pro AI agenta zapíšeš přes KM.']];
let napOddil = 'Začni tady'; const napoveda = oddil => { if (typeof oddil === 'string') napOddil = oddil; const d = $('#okno'), bez = t => bezHacku(t), obsah = el('div', { className: 'nObsah' }), nav = el('nav'), hled = el('input', { type: 'search', placeholder: 'Hledej: kóta, oříznout, hladina…', 'aria-label': 'Hledat v nápovědě' });
  const prikazy = () => PANEL.map(([sk, n]) => [sk, n.flat().map(k => VSE().find(p => p.ik === k))]), radekP = p => el('button', { className: 'nPrikaz', title: 'Spustit', onclick: () => { d.close(); prikaz.focus(); p.f(); } }, ikona(p.ik), el('kbd', { textContent: p.k }), el('span', { textContent: p.n }), el('small', { textContent: p.a })), tipy = L => el('dl', {}, ...L.flatMap(([a, b]) => [el('dt', {}, el('kbd', { textContent: a })), el('dd', { textContent: b })]));
  const kresli1 = () => { const q = bez(hled.value.trim()); [...nav.children].forEach(b => b.classList.toggle('ted', !q && b.textContent === napOddil));
    if (q) { const P = VSE().filter(p => p.ik && [p.n, p.k, p.a, ...p.i].some(w => bez(w).includes(q))), T = NAPOVEDA.flatMap(([n, L]) => L.filter(([a, b]) => bez(a + ' ' + b).includes(q)).map(([a, b]) => [a, `${b} (${n})`])); obsah.replaceChildren(el('h3', { textContent: P.length + T.length ? `Nalezeno: ${P.length + T.length}` : 'Nic takového tu není. Zkus jiné slovo.' }), ...P.map(radekP), ...(T.length ? [tipy(T)] : [])); return; }
    if (napOddil === 'Začni tady') obsah.replaceChildren(el('h3', { textContent: 'Šest kroků k prvnímu výkresu' }), el('ol', { className: 'nKroky' }, ...KROKY.map(([a, b]) => el('li', {}, el('b', { textContent: a }), el('span', { textContent: b })))), el('p', { textContent: 'Ovládání je stejné jako v CADu, na který jsi zvyklý. Co umíš tam, zkus i tady.' }));
    else if (napOddil === 'Všechny příkazy') obsah.replaceChildren(...prikazy().flatMap(([sk, L]) => [el('h3', { textContent: sk }), ...L.map(radekP)]));
    else { const o = NAPOVEDA.find(q => q[0] === napOddil) || NAPOVEDA[0]; obsah.replaceChildren(el('h3', { textContent: o[0] }), tipy(o[1])); } obsah.scrollTop = 0; };
  nav.replaceChildren(...['Začni tady', 'Všechny příkazy', ...NAPOVEDA.map(q => q[0])].map(n => el('button', { type: 'button', textContent: n, onclick: () => { napOddil = n; hled.value = ''; kresli1(); } }))); hled.oninput = kresli1; hled.onkeydown = e => e.stopPropagation();
  d.className = 'napoveda'; d.replaceChildren(el('header', {}, el('h2', { textContent: 'Nápověda' }), hled, el('form', { method: 'dialog' }, el('button', { textContent: 'Zavřít', 'aria-label': 'Zavřít nápovědu' }))), nav, obsah); d.onclose = () => { d.className = ''; d.onclose = null; }; kresli1(); d.showModal(); hled.focus(); };

// ── panely ──
const TL = [.05, .09, .13, .15, .18, .2, .25, .3, .35, .4, .5, .6, .7, .8, 1, 1.4, 2], MERITKA = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
const moznosti = (j, h, f) => j.map(v => el('option', { value: v, textContent: f ? f(v) : v, selected: String(v) === String(h) }));
let panelT; const panely = () => { clearTimeout(panelT); panelT = setTimeout(() => { obnovLekci(); vlastnosti(); seznamPripominek(); seznamHladin(); kresliSpravce(); seznamRefu(); seznamListu(); seznamDoku(); document.title = jmeno + ' – AutoEd'; }, 0); };
const radek = (n, ...p) => [el('label', { textContent: n }), ...p];
// Dveře: zadává se průchod, celá šířka i vedlejší křídlo se dopočítají. Pole jsou jen tam, kde k typu patří.
const poleDveri = (q, f) => {
  q = OS.cleneniOtvoru(q); const bl = q.bl || 0, bp = q.bp || 0, c = OS.pruchodOtvoru(q), kr = OS.MIN_KRIDLO, pv = OS.MIN_PEVNY, A = q.typ === 'A', O = q.typ === 'O', pevne = /[JDA]/.test(q.typ), jen = (n, h) => radek(n, el('i', { textContent: h + ' mm' }));
  const rozmer = (n, h0, od, doo, zm) => radek(n, el('input', { value: h0, inputMode: 'numeric', 'aria-label': n, onchange: x => { const h = round(parseFloat(x.target.value.replace(',', '.'))); if (h >= od && h <= doo) return f(zm(h)); x.target.value = h0; hlas(`${n}: zadej ${doo < Infinity ? `${od} až ${doo}` : `aspoň ${od}`} mm.`); } }));
  const vyb = (n, h0, m, zm) => radek(n, el('select', { 'aria-label': n, onchange: x => f(zm(x.target.value)) }, ...Object.entries(m).map(([w, t]) => el('option', { value: w, textContent: t, selected: h0 === w })))), strany = (l, p) => ({ bl: l, bp: p, s: c + l + p });
  return [...vyb('Typ', q.typ, OS.TYPY_OTVORU.DVERE, typ => ({ typ, ...(bl + bp && !/[JDA]/.test(typ) ? strany(0, 0) : {}) })),
    ...rozmer(O ? 'Šířka otvoru' : 'Šířka průchodu', c, A ? 2 * kr : kr, Infinity, h => { if (A && q.hk > h - kr) hlas(`Hlavní křídlo se zkrátilo na ${h - kr} mm, aby se vešlo do průchodu.`); return { s: h + bl + bp }; }),
    ...(A ? [...rozmer('Hlavní křídlo', q.hk, Math.ceil(c / 2), c - kr, hk => ({ hk })), ...jen('Vedlejší křídlo', c - q.hk)] : []),
    ...(pevne ? vyb('Pevný díl', bl && bp ? 'O' : bl ? 'L' : bp ? 'P' : '', { '': 'žádný', L: 'vlevo', P: 'vpravo', O: 'na obou stranách' }, w => strany(/[LO]/.test(w) ? bl || bp || 400 : 0, /[PO]/.test(w) ? bp || bl || 400 : 0)) : []),
    ...(bl ? rozmer('Pevný vlevo', bl, pv, Infinity, h => strany(h, bp)) : []), ...(bp ? rozmer('Pevný vpravo', bp, pv, Infinity, h => strany(bl, h)) : []), ...(bl + bp ? jen('Celá šířka', q.s) : []),
    ...rozmer(O ? 'Výška otvoru' : 'Výška průchodu', q.v, 100, Infinity, v => ({ v })),
    ...(O ? [] : vyb('Nadsvětlík', q.nv ? 'a' : 'n', { n: 'ne', a: 'ano' }, w => ({ nv: w === 'a' ? 500 : 0 }))), ...(q.nv ? [...rozmer('Výška nadsvětlíku', q.nv, 100, Infinity, nv => ({ nv })), ...jen('Celá výška', q.v + q.nv)] : [])];
};
const poleOtvoru = (q, f) => { const cis = (n, k, od) => radek(n, el('input', { value: q[k] ?? 0, inputMode: 'numeric', 'aria-label': n, onchange: x => { const h = round(parseFloat(x.target.value.replace(',', '.'))); if (h >= od) f({ [k]: h, ...(k === 'n' || k === 'v' ? { kv: undefined } : {}) }); else x.target.value = q[k] ?? 0; } })), vyb = (n, k, m) => radek(n, el('select', { 'aria-label': n, onchange: x => f({ [k]: x.target.value }) }, ...Object.entries(m).map(([w, t]) => el('option', { value: w, textContent: t, selected: q[k] === w })))); return [...(q.druh === 'DVERE' ? poleDveri(q, f) : [...vyb('Typ', 'typ', OS.TYPY_OTVORU[q.druh]), ...cis('Šířka (mm)', 's', 100), ...cis('Výška (mm)', 'v', 100)]), ...(q.druh === 'OKNO' ? cis('Parapet', 'par', 0) : []), ...cis('Tl. stěny', 't', 40), ...(q.iz || q.druh === 'OKNO' && !q.jeBlok ? [...cis('Přesah izolace (mm)', 'pi', 0), ...cis('Přesah v nadpraží (mm)', 'pn', 0)] : []), ...(q.druh === 'DVERE' ? [...vyb('Závěs', 'zaves', q.typ === 'A' ? { L: 'hlavní křídlo vlevo', P: 'hlavní křídlo vpravo' } : { L: 'vlevo', P: 'vpravo' }), ...vyb('Otevírání', 'smer', { V: 'na jednu stranu', N: 'na druhou stranu' }), ...radek('Ostění', el('select', { 'aria-label': 'Ostění', onchange: x => f({ zub: x.target.value === '' ? undefined : x.target.value === 'z' ? (q.zub > 0 ? q.zub : 50) : 0 }) }, ...[['', 'podle stěny'], ['0', 'rovné'], ['z', 'se zubem']].filter(w => w[0] !== '' || q.zub === undefined && !q.jeBlok).map(([w, t]) => el('option', { value: w, textContent: t, selected: (q.zub > 0 ? 'z' : String(q.zub ?? (q.jeBlok ? 0 : ''))) === w })))), ...(q.zub > 0 ? cis('Šířka zubu (mm)', 'zub', 10) : [])] : vyb('Rám', 'smer', { S: 'uprostřed', V: 'u jednoho líce', N: 'u druhého líce', P: 'předsazené před stěnu', Q: 'předsazené na druhé straně' }))]; };
const poleSchodu = (q, f) => { const c = (n, k, od) => radek(n, el('input', { value: q[k], 'aria-label': n, onchange: x => { const h = round(parseFloat(x.target.value.replace(',', '.'))); if (h >= od) f({ [k]: h }); else x.target.value = q[k]; } })), l = 2 * q.v + q.b; const tv = q.tvar || 'I', vyb = (n, kl, m) => radek(n, el('select', { 'aria-label': n, onchange: x => f({ [kl]: x.target.value }) }, ...Object.entries(m).map(([w, t]) => el('option', { value: w, textContent: t, selected: (q[kl] || Object.keys(m)[0]) === w })))); return [...vyb('Tvar', 'tvar', { I: 'přímé', P: 'přímé s podestou', L: 'do L s podestou', U: 'do U s podestou', S: 'do L s kosými stupni', V: 'do U s kosými stupni', K: 'zakřivené' }), ...(/[LUSVK]/.test(tv) ? vyb('Zatáčí', 'strana', { L: 'doleva', P: 'doprava' }) : []), ...radek('Konstrukční výška', el('input', { value: q.kv || q.n * q.v, 'aria-label': 'Konstrukční výška', title: 'Výška od podlahy k podlaze v mm. Program podle ní spočítá počet a výšku stupňů a šířku stupně, aby 2h + b = 630. Délky ramen zůstanou.', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); const n = h > 0 && OS.navrhSchodu({ ...q, kv: h }, OS.delkySchodu(q)); if (n) f({ kv: h, ...n }); else x.target.value = q.kv || q.n * q.v; } })), ...c('Počet výšek', 'n', 2), ...vyb('Měří se od', 'od', /[LUSVK]/.test(tv) ? { vnejsi: 'vnější hrany', osa: 'osy (výstupní čáry)', vnitrni: 'vnitřní hrany' } : { vnejsi: 'pravé hrany', osa: 'osy (výstupní čáry)', vnitrni: 'levé hrany' }), ...(/[PLUSV]/.test(tv) ? c('Výšek v 1. rameni', 'n1', 1) : []), ...(/[LUSV]/.test(tv) ? radek('Délka do zatáčky', el('input', { value: OS.zatacka(q).delka, 'aria-label': 'Délka do zatáčky', title: 'Délka 1. ramene po zvolené čáře, v mm. Program ji zaokrouhlí na celé stupně.', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); if (h > 0) f({ n1: OS.zatacka(q).zN1(h) }); else x.target.value = OS.zatacka(q).delka; } })) : []), ...(/[SV]/.test(tv) ? radek('Začátek točení', el('input', { value: OS.rozvrhSchodu(q).d1, 'aria-label': 'Začátek točení', title: 'Vzdálenost od první hrany k prvnímu kosému stupni, v mm. Program ji zaokrouhlí na celé stupně. Jde i tažením úchopu na výstupní čáře.', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); if (h >= 0) f({ n1: round(h / q.b) + 1 }); else x.target.value = OS.rozvrhSchodu(q).d1; } })) : []), ...(/[LU]/.test(tv) ? [...vyb('Jalový stupeň', 'jal', { ...(q.jal ? {} : { '': 'žádný' }), P: 'půl stupně', C: 'celý stupeň' }), ...(q.jal ? vyb('Jalový je', 'kde', { H: 'v horním rameni', D: 'v dolním rameni', O: 'v obou ramenech' }) : [])] : []), ...(tv === 'K' ? c('Vnitřní poloměr', 'r', 100) : []), ...c('Výška stupně', 'v', 50), ...c('Šířka stupně', 'b', 100), ...c('Šířka ramene', 's', 300), ...radek('Zlom řezu', el('input', { type: 'checkbox', title: 'Nad rovinou řezu se schodiště kreslí tlustou čerchovanou čarou', checked: q.rez, onchange: x => f({ rez: x.target.checked }) })), el('i', { className: 'cele', textContent: `Výška ${q.n * q.v} mm${tv === 'I' ? `, délka ${(q.n - 1) * q.b} mm` : tv === 'K' ? ', šířka stupně se měří na výstupní čáře' : /[SV]/.test(tv) ? `, kosých stupňů ${OS.rozvrhSchodu(q).kosych}, u vnitřní hrany ${round(OS.rozvrhSchodu(q).uvnitr)} mm` : `, podesta má délku šířky ramene${q.jal && tv !== 'P' ? ' a jalový stupeň' : ''}`}, 2h + b = ${cislo(l, l % 1 ? 1 : 0)}${abs(l - OS.STUPEN) > 2 ? ` (má být ${OS.STUPEN})` : ''}${uzkeKose(q)}` })]; };
let drzPomer = true, vlastS = []; const vlastnosti = () => {
  const v = $('#vlast'), s = [...vyber], o = []; const akt = v.contains(document.activeElement) ? document.activeElement : null, psane = akt && akt.tagName === 'INPUT' && akt._v !== undefined; if (akt && akt.tagName === 'TEXTAREA' || psane && akt.value !== akt._v && s.length === vlastS.length && s.every((e, i) => e === vlastS[i])) return; vlastS = s; // rozepsané pole se nepřekresluje
  const maVzorCary = q => ['cara', 'krivka', 'kruh', 'oblouk', 'sit'].includes(q.t) && ((V.typy.get(V.vzhled(q).typ) || {}).vzor || []).length > 0; // u plné čáry a u bloku nemá měřítko typu čáry co měnit
  const zm1 = f => { const n = s.map(e => { const q = kopie(e); f(q); return q; }); V.zmen(prostor(), s, n); vyber = new Set(n); zmena(); };
  if (bezi && bezi.n === 'srafa') o.push(...panelSraf(srafaVzor, srafaM, srafaU, z => { if (z.n) srafaVzor = z.n; if (z.m) srafaM = round(srafaM * z.m * 100) / 100; if (z.u) srafaU += z.u; vlastnosti(); prikaz.focus(); sipka = true; }));
  else if (bezi && (bezi.n === 'dvere' || bezi.n === 'okno')) { const q = nastOtvor[bezi.n === 'dvere' ? 'DVERE' : 'OKNO']; o.push(...poleOtvoru(q, z => { Object.assign(q, z); prikaz.focus(); sipka = true; if ('zub' in z || q.druh === 'DVERE') queueMicrotask(vlastnosti); }), ...radek('Označení', el('input', { value: oznaceni, placeholder: 'samo: ' + dalsiCislo(q), 'aria-label': 'Označení', onchange: x => { oznaceni = x.target.value.trim(); prikaz.focus(); sipka = true; } })), ...radek('Značka', el('input', { type: 'checkbox', checked: sPopisem, onchange: x => { sPopisem = x.target.checked; prikaz.focus(); sipka = true; } }))); }
  else if (bezi && bezi.n === 'mistnost') o.push(...radek('Název', el('input', { value: nazevM, 'aria-label': 'Název místnosti', onchange: x => { nazevM = x.target.value.trim() || 'Místnost'; vlastnosti(); prikaz.focus(); } })), el('div', { className: 'cele stitky' }, ...NAZVY_M.map(n => el('button', { textContent: n, className: n === nazevM ? 'ted' : '', onclick: () => { nazevM = n; vlastnosti(); if (ceka && !ceka.od) $('#vyzva').textContent = ceka.text = `${n}: první roh (nebo táhni)`; prikaz.focus(); sipka = true; } }))), ...panelMist());
  else if (bezi && bezi.n === 'knihovna' && bezi.b && (bezi.b.par || bezi.b.rez)) o.push(el('b', { className: 'cele', textContent: bezi.b.n }), ...poleZarizeni({ b:bezi.b, ...bezi.par }, bezi.zmen));
  else if (bezi && bezi.n === 'schody') o.push(...poleSchodu(nastSch, z => { Object.assign(nastSch, z); vlastnosti(); prikaz.focus(); sipka = true; }));
  else if (bezi && bezi.n === 'text') o.push(...radek('Výška (mm)', el('select', { onchange: e => { textVyska = +e.target.value; prikaz.focus(); } }, ...moznosti([1.8, 2, 2.5, 3.5, 5, 7, 10], textVyska, x => cislo(x, 1)))));
  else if (!s.length) { o.push(el('i', { className: 'cele', textContent: uvnitrVyrezu ? 'Obsah výřezu' : 'Nic není vybráno' })); if (!L.model && !uvnitrVyrezu) o.push(...radek('List', el('i', { textContent: `${L.w} × ${L.h} mm` })), el('button', { className: 'cele', textContent: 'Přidat výřez', onclick: () => novyVyrez() }), ...(maRozpisku(L) ? [] : [el('button', { className: 'cele', textContent: 'Přidat rozpisku', onclick: () => vlozRozpisku() })])); }
  else {
    const e = s[0], st = (f, j) => s.every(q => f(q) === f(e)) ? f(e) : j;
    o.push(el('i', { className: 'cele', textContent: s.length > 1 ? `${s.length} prvků` : (DRUHY[e.t] || 'Prvek') + (e.t === 'blok' ? ' ' + e.nazev : '') }));
    if (st(q => q.t) === 'vyrez') { o.push(...radek('Měřítko', el('select', { onchange: x => zm1(q => { q.vm = q.h * x.target.value / V.naMm(); q.zmraz = e.zmraz; }) }, ...moznosti([...new Set([...MERITKA, round(e.vm / e.h * V.naMm() * 100) / 100])].sort((a, b) => a - b), round(e.vm / e.h * V.naMm() * 100) / 100, x => '1:' + x)))); }
    o.push(...radek('Hladina', el('select', { onchange: x => zm1(q => { q.hl = x.target.value; }) }, ...(st(q => q.hl) === undefined ? [el('option', { textContent: 'různé', selected: true, disabled: true })] : []), ...moznosti([...V.hladiny.keys()], st(q => q.hl)))));
    if (e.t !== 'vyrez') {
      const b = st(q => q.barva), bar = el('select', { onchange: x => zm1(q => { const h = x.target.value; if (h === 'h') delete q.barva; else q.barva = isNaN(h) ? h : +h; }) }, el('option', { value: 'h', textContent: 'podle hladiny', selected: b === undefined }), ...moznosti([...new Set([7, 8, 1, 30, 2, 3, 4, 5, 6, ...(b !== undefined ? [b] : [])])], b, x => ({ 1: 'červená', 2: 'žlutá', 3: 'zelená', 4: 'azurová', 5: 'modrá', 6: 'fialová', 7: 'bílá / černá', 8: 'šedá', 30: 'oranžová' })[x] || (x === 0 ? 'podle bloku' : 'barva ' + x))); o.push(...radek('Barva', bar));
      const t = st(q => q.tl); o.push(...radek('Tloušťka', el('select', { onchange: x => zm1(q => { if (x.target.value === 'h') delete q.tl; else q.tl = +x.target.value; }) }, el('option', { value: 'h', textContent: 'podle hladiny', selected: t === undefined }), ...moznosti([...new Set([...TL, ...(t > 0 ? [t] : [])])].sort((a, b) => a - b), t, x => cislo(x, 2) + ' mm'))));
      const y = st(q => q.typ), TY = typyCar(); o.push(...radek('Typ čáry', el('button', { className: 'typCary', 'aria-label': 'Typ čáry: ' + (y || 'podle hladiny'), onclick: x => vyberTypCary(x.currentTarget, y, n => zm1(q => { if (n === null) delete q.typ; else q.typ = n; }), true) }, ukazkaCary(y || V.hladina(e.hl).typ, .35), el('span', { textContent: y || 'podle hladiny' })))); if (s.some(maVzorCary)) o.push(...radek('Měř. čáry', el('input', { value: cislo(st(q => q.mt || 1) || 1, 2).replace(/,?0+$/, ''), 'aria-label': 'Měřítko typu čáry', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); if (h > 0) zm1(q => { if (h === 1) delete q.mt; else q.mt = h; }); } })));
    }
    if (L.model && s.some(q => q.t === 'kota') && s.every(q => q.t === 'kota' || q.t === 'text')) o.push(el('button', { className: 'cele', textContent: 'Změnit měřítko popisů…', onclick: () => spust('merPopisu') }));
    if (s.length > 1 && s.every(OS.mistnost)) o.push(el('i', { className: 'cele', textContent: 'Vybrané ' + cislo(s.reduce((q, e) => { const w = OS.mistnost(e); return q + w.w * w.h / 1e6; }, 0), 2) + ' m²' }));
    if (s.every(q => q.t === 'srafa' && !q.maska)) { const jm = VZORY[e.vzor] !== undefined ? e.vzor : e.rady && e.rady.length ? `${e.vzor} (z výkresu)` : 'Plná výplň'; o.push(...panelSraf(jm, e.mer || 1, e.natoceni || 0, z => zm1(q => { if (z.n) Object.assign(q, vzorSrafy(z.n, 1, 0)); else if (q.rady && q.rady.length) { q.rady = OS.upravRady(q.rady, z.m || 1, (z.u || 0) * PI / 180); q.mer = (q.mer || 1) * (z.m || 1); q.natoceni = (q.natoceni || 0) + (z.u || 0); } }))); }
    if (s.length === 1) {
      const d = V.jednotka === 'm' ? 3 : 0, k = V.naMm() / 1000;
      if (e.t === 'text') o.push(...radek('Výška (mm)', el('input', { value: cislo(e.v / papir(), 2), onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); if (h > 0) zm1(q => { q.v = h * papir(); }); } })), el('textarea', { value: e.s, 'aria-label': 'Text', onchange: x => zm1(q => { q.s = x.target.value; if (q.s.includes('\n')) q.mtext = true; }) }));
      if (e.t === 'srafa' && !e.maska) { const a = abs(plocha(e.hr[0])) - e.hr.slice(1).reduce((q, h) => q + abs(plocha(h)), 0); o.push(...radek('Plocha', el('i', { textContent: cislo(a * k * k, 2) + ' m²' }))); }
      const dv = e.nazev === 'OS-KOTA-POZOR' ? ((e.at || []).find(q => q.tag === 'DUVOD') || {}).s || '' : null, vm = OS.varovaniMistnosti(V, prostor().prvky, e), vr = dv !== null ? { znacka: e, duvod: dv } : vm || OS.varovaniKoty(V, prostor().prvky, e), co = vm || Object.values(OS.DUVODY_MISTNOSTI).includes(dv) ? 'Plocha' : 'Kóta'; if (vr) o.push(el('i', { className: 'cele', style: 'color:#ff9d2e;font-weight:600', textContent: co + ' možná nesedí. ' + vr.duvod }), el('button', { className: 'cele', textContent: co + ' je v pořádku, zrušit varování', onclick: () => { V.zmen(prostor(), [vr.znacka], []); vyber.delete(vr.znacka); zmena(); } }));
      if (e.t === 'kota') { const O = V.osaKoty(e), m = V.hodnotaKoty(vzd(O.A, O.B), e), r = V.textKoty(e)[0], rucne = e.text && !e.text.includes('<>'); o.push(...radek('Skutečně', el('i', { textContent: m + (rucne && r !== m ? ` (napsáno ${r})` : ''), style: rucne && r !== m ? 'color:#ff8a7a;font-weight:600' : '' })), el('button', { className: 'cele', textContent: 'Upravit text kóty', onclick: () => uprav(e) })); if (e.tp) o.push(el('button', { className: 'cele', textContent: 'Vrátit text doprostřed', onclick: () => zm1(q => { delete q.tp; delete q.odk; delete q.g; }) })); }
      if (e.t === 'cara') { const b = OS.narovnej(e.b, e.uz), l = b.reduce((q, p, i) => q + (i ? vzd(p, b[i - 1]) : e.uz ? vzd(p, b[b.length - 1]) : 0), 0); o.push(...radek(e.uz ? 'Obvod' : 'Délka', el('i', { textContent: cislo(l, d) + ' ' + V.jednotka }))); if (e.uz && L.model) o.push(...radek('Plocha', el('i', { textContent: cislo(abs(plocha(b)) * k * k, 2) + ' m²' }))); if (L.model && (e.ev !== undefined || !e.vz3 && V.model.prvky.some(q => q.ev !== undefined))) o.push(...radek('Výška (m n. m.)', el('input', { value: e.ev === undefined ? '' : cislo(e.ev * k, 2), 'aria-label': 'Výška čáry', onchange: x => { const h = parseFloat(x.target.value.replace(',', '.')); zm1(q => { if (isFinite(h) && h) q.ev = h / k; else delete q.ev; }); } }))); }
      const ot = OS.otvor(e); if (ot) { const zot = z => { const n = OS.upravOtvor(V, e, z); V.zmen(prostor(), [e], [n]); vyber = new Set([n]); zmena(); }; o[0].textContent = ot.druh === 'DVERE' ? 'Dveře' : 'Okno'; o.push(...poleOtvoru({ ...ot, jeBlok: true }, zot)); const tg = (e.at || []).find(a => /CISLO|OZN/.test(a.tag)); if (tg) o.push(...radek('Označení', el('input', { value: tg.s, 'aria-label': 'Označení', onchange: x => zot({ hodnoty: { [tg.tag]: x.target.value.trim() } }) }))); else if (L.model) o.push(el('button', { className: 'cele', textContent: 'Přidat značku', onclick: () => zot({ m: MER, d: OS.vychoziZnacka({ ...ot, m: MER }, ot.smer === 'V' ? -1 : 1), hodnoty: { [ot.druh === 'DVERE' ? 'CISLO' : 'OZN']: dalsiCislo(ot) } }) })); }
      const ms = OS.mistnost(e), sch = OS.schody(e); if (ms) { const zm = z => { const n = OS.upravMistnost(V, e, z); V.zmen(prostor(), [e], [n]); vyber = new Set([n]); zmena(); }, h = OS.hodnotyBloku(e), cis = (n, k) => radek(n, el('input', { value: ms[k], 'aria-label': n, onchange: x => { const q = round(parseFloat(x.target.value.replace(',', '.'))); if (q >= 100) zm({ [k]: q }); } })); o[0].textContent = 'Místnost'; o.push(...radek('Číslo', el('input', { value: h.CISLO, 'aria-label': 'Číslo místnosti', onchange: x => zm({ hodnoty: { CISLO: x.target.value } }) })), ...radek('Název', el('input', { value: h.NAZEV, 'aria-label': 'Název místnosti', list: 'nazvyM', onchange: x => zm({ hodnoty: { NAZEV: x.target.value } }) })), ...cis('Šířka (mm)', 'w'), ...cis('Hloubka (mm)', 'h'), ...radek('Plocha', el('i', { textContent: h.PLOCHA })), ...panelMist()); }
      if (sch) { o[0].textContent = 'Schody'; o.push(...poleSchodu({ ...sch, od: nastSch.od }, z => { if (z.od) { nastSch.od = z.od; vlastnosti(); return; } const n = OS.vytvorSchody(V, { ...sch, od: nastSch.od, ...(z.tvar && !sch.jal ? { jal: nastSch.jal, kde: nastSch.kde } : {}), ...z }, e.p, e.uhel, e.hl, e.at[0] ? e.at[0].v / 2 : papir(), e.at[0] ? e.at[0].styl : pismoV()); V.zmen(prostor(), [e], [n]); vyber = new Set([n]); zmena(); })); }
      const vy = OS.vyska(e), os = OS.osaBlok(V, e), zmZ = n => { V.zmen(prostor(), [e], [n]); vyber = new Set([n]); zmena(); };
      if (vy) { o[0].textContent = 'Výšková kóta'; o.push(...radek('Výška', el('input', { value: vy.s, 'aria-label': 'Výška', onchange: x => zmZ(OS.upravVysku(V, e, { s: x.target.value.trim() || vy.s })) })), ...radek('Značka', el('select', { 'aria-label': 'Značka výškové kóty', onchange: x => zmZ(OS.upravVysku(V, e, { druh: x.target.value })) }, ...moznosti(Object.keys(OS.DRUHY_VYSKY), vy.druh, d => OS.DRUHY_VYSKY[d])))); }
      if (os) { o[0].textContent = 'Osa'; o.push(...radek('Označení', el('input', { value: os.s, 'aria-label': 'Označení osy', onchange: x => zmZ(OS.upravOsu(V, e, { s: x.target.value.trim() || os.s })) })), ...radek('Délka', el('i', { textContent: cislo(vzd(os.a, os.b), d) + ' ' + V.jednotka }))); }
      const zar = OS.zarizeni(e), bl = e.t === 'blok' && !sRozmery(e), zmE = n => { V.zmen(prostor(), [e], [n]); vyber = new Set([n]); zmena(); }; if (zar) { o[0].textContent = zar.b.n; o.splice(1, 0, ...poleZarizeni(zar, z => zmE(OS.upravZarizeni(V, e, z)))); }
      if (bl && !(e.at && e.at.length)) { const r = V.rozloz({ ...kopie(e), p: [0, 0], sx: 1, sy: 1, uhel: 0 }).o, w = r[2] - r[0], h = r[3] - r[1], N = V.naMm(), pole = (n, d, m, f) => d > 1e-9 ? radek(n, el('input', { value: cislo(d * abs(m) * N, 1).replace(',0', ''), 'aria-label': n, onchange: x => { const q = parseFloat(x.target.value.replace(',', '.')) / N / d; if (q > 0) zmE({ ...kopie(e), ...f(q) }); } })) : []; o[0].textContent = zar ? zar.b.n : e.nazev; o.push(...pole('Šířka (mm)', w, e.sx, q => ({ sx: Math.sign(e.sx) * q, ...(drzPomer ? { sy: e.sy * q / abs(e.sx) } : {}) })), ...pole('Výška (mm)', h, e.sy, q => ({ sy: Math.sign(e.sy) * q, ...(drzPomer ? { sx: e.sx * q / abs(e.sy) } : {}) })), ...radek('Držet poměr', el('input', { type: 'checkbox', checked: drzPomer, onchange: x => { drzPomer = x.target.checked; } }))); }
      if (bl) o.push(el('button', { className: 'cele', textContent: 'Upravit blok', onclick: () => upravBlok(e.nazev) }));
      if (e.t === 'blok' && !ot && !ms && !sch && !OS.jeZnacka(e) && e.at && e.at.length) o.push(el('button', { className: 'cele', textContent: 'Vyplnit rozpisku', onclick: () => uprav(e) }));
      if (e.t === 'vyrez') o.push(el('button', { className: 'cele', textContent: 'Posunout obsah výřezu', onclick: () => vejdi(e) }));
      if (e.t === 'blok' && L.model && !sRozmery(e) && OS.maMeritko(V, e)) { const m = OS.meritkoBloku(e); o.push(...radek('Měřítko', el('select', { 'aria-label': 'Měřítko obsahu bloku', title: 'Řídí se jím šrafy a typy čar uvnitř bloku', onchange: x => { const B = OS.blokyDoMeritka(V, [e], +x.target.value, MER), l = prostor(), po = l.prvky.map(q => q === e ? B.nove[0] : q), pred = l.prvky; zmenBloky(() => { V.bloky = B.bloky; l.prvky = po; }, () => { l.prvky = pred; }, l); vyber = new Set(B.nove); zmena(); } }, ...moznosti([0, ...new Set([...MERITKA, ...(m ? [m] : [])])], m, x => x ? mer1(x) : 'podle výkresu')))); }
      if (e.t === 'vyrez') { const q = kontrola(e); if (q) o.push(el('i', { className: 'cele', textContent: `⚠ ${textKontroly(q)} (${q.jina.reduce((a, b) => a + b[1], 0)} prvků).`, style: 'color:#ffb454' }), ...(e.uhel ? [] : [el('button', { className: 'cele', 'data-prepocet': '', textContent: `Přepočítat obsah výřezu na ${mer1(q.m)}`, title: 'Založí v modelu oblast měřítka. Změna se ukáže i v ostatních výřezech, které ukazují stejné místo.', onclick: () => { const k = e.vm / e.h, w = e.w * k / 2, h = e.vm / 2, n = zalozOblast(obd([e.stred[0] - w, e.stred[1] - h], [e.stred[0] + w, e.stred[1] + h]), q.m); vyber = new Set([e]); vlastnosti(); hlas(`V modelu je oblast ${mer1(q.m)}, přepočítáno ${n} prvků. Platí to i pro ostatní výřezy stejného místa. Ctrl+Z vrátí.`); } })])); }
    }
  }
  const jm = e => e.getAttribute('aria-label') || (e.previousElementSibling || e).textContent, klic = psane && jm(akt); v.replaceChildren(...o);
  v.querySelectorAll('input:not([type=checkbox])').forEach(i => { i._v = i.value; }); if (klic) { const n = [...v.querySelectorAll('input:not([type=checkbox])')].find(i => jm(i) === klic); if (n) { n.focus(); n.select(); } } // kurzor zůstane ve stejném poli
};
// Nový výkres začíná jen s hladinou „0“ (bílá, 0,15 mm). Další hladiny si příkazy založí, až je potřebují, nebo je přidá uživatel.
const novyVykres = j => { const v = OS.prazdny(j); for (const n of [...v.hladiny.keys()]) if (n !== '0') v.hladiny.delete(n); Object.assign(v.hladiny.get('0'), { barva: 7, tl: .15, typ: 'Continuous', vid: true, zamek: false, tisk: true }); return v; };
// Knihovna typů čar a šraf: výchozí sada ze složky support/ (vykres/podpora.js) a k ní soubory .lin a .pat z disku uživatele. Ty zůstávají v prohlížeči.
let mojeTypy = []; const slozTypy = t => { const m = new Map(); for (const q of [...(OS.TYPY_PODPORY || []), ...OS.ctiLin(t || '')]) m.set(q.nazev, q); return [...m.values()]; }, nactiKnihovnu = () => { try { mojeTypy = slozTypy(localStorage.os_lin); } catch (e) { mojeTypy = slozTypy(''); } try { for (const [n, q] of OS.ctiPat(localStorage.os_pat || '')) if (!VZORY[n]) VZORY[n] = q; } catch (e) {} }; nactiKnihovnu();
const knihovnaZeSouboru = (jm, b) => { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1250').decode(b); }
  if (/\.lin$/i.test(jm)) { const n = OS.ctiLin(t); if (!n.length) throw new Error('v souboru není žádný typ čáry'); const vse = (localStorage.os_lin || '') + '\n' + t; try { localStorage.os_lin = vse; } catch (e) {} mojeTypy = slozTypy(vse); hlas(`Načteno ${n.length} typů čar z ${jm}. Najdeš je ve výběru typu čáry u hladiny a ve Vlastnostech.`); }
  else { const m = OS.ctiPat(t); if (!m.size) throw new Error('v souboru není žádná šrafa'); try { localStorage.os_pat = (localStorage.os_pat || '') + '\n' + t; } catch (e) {} for (const [n, q] of m) VZORY[n] = q; hlas(`Načteno ${m.size} šraf z ${jm}. Najdeš je v příkazu Šrafa (H).`); } if (V) { vlastnosti(); kresli(); } };
const vezmiTyp = n => { const u = n && V && !V.typy.has(n) && mojeTypy.find(t => t.nazev === n); if (u) V.typy.set(n, { nazev: u.nazev, popis: u.popis, vzor: u.vzor.map(q => ({ ...q })) }); }; // typ z knihovny se do výkresu přidá, až když ho někdo vybere
const typyCar = () => { for (const [n, p, v] of OS.TYPY_CAR) if (!V.typy.has(n)) V.typy.set(n, { nazev: n, popis: p, vzor: v.map(d => ({ d })) }); return [...V.typy.keys()].filter(q => !/^by(layer|block)$/i.test(q)); };
const ukazkaCary = (typ, tl, b) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), T = V.typy.get(typ) || mojeTypy.find(q => q.nazev === typ), z = T ? T.vzor.map(q => abs(q.d)) : [], l = z.reduce((a, q) => a + q, 0); s.setAttribute('viewBox', '0 0 60 10'); s.classList.add('ukCara'); p.setAttribute('d', 'M2 5H58'); p.style.stroke = b || 'currentColor'; p.style.strokeWidth = max(1, min(4, tl * 5)); if (l) p.style.strokeDasharray = (z.length & 1 ? [...z, .01] : z).map(q => max(q * 24 / l, 1.2).toFixed(1)).join(' '); s.append(p); if (/^hydroizolace$/i.test(typ)) { p.style.strokeWidth = 4.4; p.style.strokeDasharray = '9 9'; p.style.strokeLinecap = 'butt'; for (const y of [2.6, 7.4]) { const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('d', `M2 ${y}H58`); q.style.stroke = b || 'currentColor'; q.style.strokeWidth = .8; s.append(q); } } return s; };
const nastavHladinu = async h => { // všechno o hladině v jednom okně
  const bar = { bílá: 7, šedá: 8, červená: 1, oranžová: 30, žlutá: 2, zelená: 3, azurová: 4, modrá: 5, fialová: 6 }, jmB = Object.keys(bar).find(k => bar[k] === h.barva) || (typeof h.barva === 'string' ? h.barva : 'barva ' + h.barva), q = await formular(`Hladina ${h.nazev}`, [{ id: 'n', n: 'Název', h: h.nazev }, { id: 'b', n: 'Barva', v: [...new Set([jmB, ...Object.keys(bar)])], h: jmB }, { id: 'tl', n: 'Tloušťka (mm)', v: [...new Set([...TL, h.tl])].sort((a, b) => a - b).map(x => cislo(x, 2)), h: cislo(h.tl, 2) }, { id: 'ty', n: 'Typ čáry', v: typyCar(), h: h.typ, uk: x => ukazkaCary(x, .3) }, { id: 'ti', n: 'Tisknout', v: ['ano', 'ne'], h: h.tisk ? 'ano' : 'ne' }, { id: 'lt', n: 'Měřítko čar, celý výkres', h: String(V.ltscale).replace('.', ',') }]); if (!q) return;
  const lt = parseFloat(q.lt.replace(',', '.')); if (lt > 0 && lt !== V.ltscale) { const a = V.ltscale; V.zapis({ u: () => { V.ltscale = a; }, d: () => { V.ltscale = lt; V.ltZmena = true; } }); }
  const zm = { barva: q.b in bar ? bar[q.b] : h.barva, tl: parseFloat(q.tl.replace(',', '.')), typ: q.ty, tisk: q.ti === 'ano' }; if (Object.keys(zm).some(k => zm[k] !== h[k])) V.zmenHladinu(h.nazev, zm); const n = cistyNazev(q.n); if (n && n !== h.nazev) prejmenuj(h.nazev, n); zmena();
};
// ── typy čar s náhledem ──
const vyberTypCary = (kotva, ted, f, sHladinou) => { const m = $('#typyCar'), rad = (n, popis, nazev) => el('button', { className: n === ted || n === null && ted === undefined ? 'ted' : '', onclick: () => { m.hidden = true; vezmiTyp(n); f(n); } }, n === null ? el('i') : ukazkaCary(n, .35), el('span', { textContent: nazev || n }), el('small', { textContent: popis || '' }));
  m.replaceChildren(...(sHladinou ? [rad(null, 'vezme si typ z hladiny', 'podle hladiny')] : []), ...typyCar().map(n => rad(n, (V.typy.get(n) || {}).popis)), ...mojeTypy.filter(t => !V.typy.has(t.nazev)).map(t => rad(t.nazev, t.popis)), el('button', { className: 'nacti', textContent: 'Načíst další typy čar ze souboru (.lin)…', onclick: () => { m.hidden = true; $('#soubor').value = ''; $('#soubor').click(); } })); m.hidden = false; const r = kotva.getBoundingClientRect(); m.style.left = max(8, min(r.left, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = max(8, min(r.bottom + 2, innerHeight - m.offsetHeight - 8)) + 'px'; };
addEventListener('mousedown', e => { if (!e.target.closest('#typyCar') && !e.target.closest('.typCary')) $('#typyCar').hidden = true; }, true);
// ── správce hladin: velké okno, víc hladin najednou ──
const sprH = { hledat: '', sk: '', vyb: new Set(), posl: null };
const otevriSpravce = () => { const d = $('#spravce'); d.hidden = !d.hidden; if (!d.hidden) { kresliSpravce(); const i = d.querySelector('input[type=search]'); if (i) i.focus(); } else prikaz.focus(); };
const kresliSpravce = () => {
  const d = $('#spravce'); if (d.hidden || !V) return; const stare = d.querySelector('.tab'), y = stare ? stare.scrollTop : 0, hex = b => typeof b === 'string' ? b : b === 7 && prep.tma ? '#ffffff' : OS.ACI[b] || '#000000', pocty = new Map(); for (const l of V.listy) for (const e of l.prvky) pocty.set(e.hl, (pocty.get(e.hl) || 0) + 1);
  const vse = [...V.hladiny.values()].filter(h => !h.docasna).sort((a, b) => a.nazev.localeCompare(b.nazev, 'cs', { numeric: true })), sk = {}; for (const h of vse) { const m = /^([^_ |]{2,})[_ ]/.exec(h.nazev); if (m) sk[m[1]] = (sk[m[1]] || 0) + 1; } const skupiny = Object.keys(sk).filter(k => sk[k] > 2), q = sprH.hledat.toLowerCase();
  const L = vse.filter(h => (!sprH.sk || (sprH.sk === '·' ? !skupiny.some(k => h.nazev.startsWith(k + '_') || h.nazev.startsWith(k + ' ')) : h.nazev.startsWith(sprH.sk + '_') || h.nazev.startsWith(sprH.sk + ' '))) && (!q || h.nazev.toLowerCase().includes(q))); for (const n of [...sprH.vyb]) if (!L.some(h => h.nazev === n)) sprH.vyb.delete(n);
  const komu = h => sprH.vyb.has(h.nazev) && sprH.vyb.size > 1 ? L.filter(w => sprH.vyb.has(w.nazev)) : [h], zm = (h, z) => { for (const w of komu(h)) V.zmenHladinu(w.nazev, typeof z === 'function' ? z(w) : z); zmena(); }, prep1 = (h, k, ano, ne, t) => el('button', { className: h[k] ? '' : 'pryc', textContent: h[k] ? ano : ne, title: t, 'aria-label': `${h.nazev}: ${t}`, onclick: e => { e.stopPropagation(); zm(h, { [k]: !h[k], ...(k === 'vid' && !h[k] ? { zmraz: false } : {}) }); } });
  const vyberR = (e, h) => { if (e.shiftKey && sprH.posl) { const a = L.findIndex(w => w.nazev === sprH.posl), b = L.indexOf(h); if (a >= 0) for (let i = min(a, b); i <= max(a, b); i++) sprH.vyb.add(L[i].nazev); } else if (e.metaKey || e.ctrlKey) sprH.vyb.has(h.nazev) ? sprH.vyb.delete(h.nazev) : sprH.vyb.add(h.nazev); else { sprH.vyb.clear(); sprH.vyb.add(h.nazev); } sprH.posl = h.nazev; kresliSpravce(); };
  const stitek = (k, n) => el('button', { textContent: n, className: sprH.sk === k ? 'ted' : '', onclick: () => { sprH.sk = k; kresliSpravce(); } }), hled = el('input', { type: 'search', placeholder: 'Hledat hladinu', value: sprH.hledat, 'aria-label': 'Hledat hladinu', oninput: e => { sprH.hledat = e.target.value; kresliSpravce(); const i = $('#spravce input[type=search]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
  const hromadne = (t, f) => el('button', { textContent: t, onclick: f }), cil = () => sprH.vyb.size ? L.filter(h => sprH.vyb.has(h.nazev)) : L;
  d.replaceChildren(
    el('header', { onmousedown: e => { if (e.target.closest('button,input')) return; const r = d.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, t = x => { d.style.transform = 'none'; d.style.left = max(0, min(innerWidth - 80, x.clientX - dx)) + 'px'; d.style.top = max(0, min(innerHeight - 40, x.clientY - dy)) + 'px'; }, k = () => { removeEventListener('mousemove', t); removeEventListener('mouseup', k); }; addEventListener('mousemove', t); addEventListener('mouseup', k); } }, el('b', { textContent: `Hladiny (${L.length}${L.length < vse.length ? ' z ' + vse.length : ''})` }), hled, el('span', { className: 'mezera' }), el('button', { textContent: 'Nová', onclick: () => akce.hladina() }), el('button', { textContent: '×', 'aria-label': 'Zavřít správce hladin', onclick: otevriSpravce })),
    el('div', { className: 'stitky' }, stitek('', 'Vše'), ...skupiny.map(k => stitek(k, `${k} (${sk[k]})`)), ...(skupiny.length ? [stitek('·', 'Ostatní')] : []), el('span', { className: 'mezera' }), hromadne(sprH.vyb.size ? `Jen vybrané (${sprH.vyb.size})` : 'Jen zobrazené', () => { const c = new Set(cil().map(h => h.nazev)); for (const h of vse) if (h.vid !== c.has(h.nazev)) V.zmenHladinu(h.nazev, { vid: c.has(h.nazev), zmraz: false }); zmena(); }), hromadne('Zapnout vše', () => { for (const h of vse) if (!h.vid) V.zmenHladinu(h.nazev, { vid: true, zmraz: false }); zmena(); }), hromadne('Vybrat vše', () => { L.forEach(h => sprH.vyb.add(h.nazev)); kresliSpravce(); })),
    el('div', { className: 'rad hlava' }, ...['', 'Název', 'Vidět', 'Zámek', 'Tisk', 'Barva', 'Typ čáry', 'Tloušťka', 'Prvků'].map(t => el('span', { textContent: t }))),
    el('div', { className: 'tab' }, ...L.map(h => el('div', { className: 'rad' + (sprH.vyb.has(h.nazev) ? ' vyb' : '') + (h.nazev === hladina ? ' akt' : ''), onclick: e => { if (!e.target.closest('button,input,select')) vyberR(e, h); }, ondblclick: e => { if (!e.target.closest('button,input,select')) { hladina = h.nazev; panely(); } }, oncontextmenu: e => { e.preventDefault(); nabidkaHladiny(e, h); } },
      el('span', { textContent: h.nazev === hladina ? '✓' : '', title: 'aktuální hladina' }), el('span', { textContent: h.nazev, title: 'dvojklik = kreslit do ní, pravé tlačítko = další možnosti' }), prep1(h, 'vid', '●', '○', 'viditelnost'), prep1(h, 'zamek', '🔒', '🔓', 'zámek'), prep1(h, 'tisk', '⎙', '∅', 'tisk'),
      el('input', { type: 'color', value: hex(h.barva), 'aria-label': 'Barva ' + h.nazev, onchange: e => zm(h, { barva: e.target.value }) }),
      el('button', { className: 'typCary', 'aria-label': `Typ čáry ${h.nazev}: ${h.typ}`, onclick: e => { e.stopPropagation(); vyberTypCary(e.currentTarget, h.typ, n => zm(h, { typ: n })); } }, ukazkaCary(h.typ, h.tl, hex(h.barva)), el('span', { textContent: h.typ })),
      el('select', { 'aria-label': 'Tloušťka ' + h.nazev, onchange: e => zm(h, { tl: +e.target.value }) }, ...moznosti([...new Set([...TL, h.tl])].sort((a, b) => a - b), h.tl, x => cislo(x, 2) + ' mm')), el('small', { textContent: pocty.get(h.nazev) || '–' })))),
    el('footer', { textContent: 'Klik vybere, Cmd nebo Shift přidá další. Změna u vybrané hladiny platí pro všechny vybrané. Dvojklik nastaví hladinu ke kreslení.' }));
  d.querySelector('.tab').scrollTop = y;
};
const cistyNazev = n => n.trim().replace(/[<>/\\":;?*|,=`]/g, '-'), prejmenuj = (a, b) => { if (a === '0' || V.hladiny.has(b)) { hlas(a === '0' ? 'Hladinu 0 přejmenovat nejde.' : `Hladina ${b} už existuje.`); return; } V.prejmenujHladinu(a, b); if (hladina === a) hladina = b; zmena(); };
const nabidkaHladiny = (e, h) => { const s = prostor().prvky.filter(q => q.hl === h.nazev), vse = f => { for (const q of [...V.hladiny.values()]) { const z = f(q); if (z !== null && z !== q.vid) V.zmenHladinu(q.nazev, { vid: z, zmraz: z ? false : q.zmraz }); } zmena(); }; ukazNabidku([['Nastavit jako aktuální', () => { hladina = h.nazev; panely(); }], ['Nastavení…', () => nastavHladinu(h)], ['Přejmenovat…', async () => { const q = await formular('Přejmenovat hladinu', [{ id: 'n', n: 'Název', h: h.nazev }]); const n = q && cistyNazev(q.n); if (n && n !== h.nazev) prejmenuj(h.nazev, n); }], ['Duplikovat', () => { let n = h.nazev + ' kopie', i = 2; while (V.hladiny.has(n)) n = `${h.nazev} kopie ${i++}`; V.zmenHladinu(n, { ...h, nazev: n, z: undefined, vid: true, zmraz: false }); hladina = n; zmena(); }], null, [`Vybrat vše v hladině (${s.length})`, () => { vyber = new Set(s.filter(viditelny)); kresli(); panely(); }], ...(vyber.size ? [['Přesunout sem výběr', () => doHladiny(h.nazev)]] : []), null, [h.vid ? 'Skrýt' : 'Zobrazit', () => { V.zmenHladinu(h.nazev, { vid: !h.vid, ...(h.vid ? {} : { zmraz: false }) }); zmena(); }], ['Nechat vidět jen tuhle', () => vse(q => q.nazev === h.nazev)], ['Zobrazit všechny', () => vse(() => true)], [h.zamek ? 'Odemknout' : 'Zamknout', () => { V.zmenHladinu(h.nazev, { zamek: !h.zamek }); zmena(); }], ...(!h.z && !s.length && h.nazev !== '0' ? [null, ['Smazat hladinu', () => { V.zapis({ u: () => V.hladiny.set(h.nazev, h), d: () => V.hladiny.delete(h.nazev) }); if (hladina === h.nazev) hladina = '0'; zmena(); }]] : [])], e); };
const seznamHladin = () => {
  const c = $('#hladiny'), y = c.scrollTop, poc = new Set([...prostor().prvky, ...V.model.prvky].map(e => e.hl)), hex = b => typeof b === 'string' ? b : b === 7 && prep.tma ? '#ffffff' : OS.ACI[b] || '#000000';
  const hv = vyber.size ? [...new Set([...vyber].map(e => e.hl))] : [hladina]; $('#aktualni').replaceChildren(...(hv.length > 1 ? [el('option', { textContent: 'různé', selected: true, disabled: true })] : []), ...moznosti([...V.hladiny.keys()].sort((a, b) => a.localeCompare(b, 'cs', { numeric: true })), hv.length > 1 ? undefined : hv[0]));
  const dotaz = bezHacku($('#hledejHladinu').value.trim());
  c.replaceChildren(...[...V.hladiny.values()].filter(h => bezHacku(h.nazev).includes(dotaz)).sort((a, b) => a.nazev.localeCompare(b.nazev, 'cs', { numeric: true })).map(h => { const zm = z => { V.zmenHladinu(h.nazev, z); zmena(); }; return el('div', { className: 'hl1' + (h.nazev === hladina ? ' ted' : ''), oncontextmenu: e => { e.preventDefault(); nabidkaHladiny(e, h); } },
    el('button', { title: h.vid ? 'Skrýt' : 'Zobrazit', 'aria-label': (h.vid ? 'Skrýt ' : 'Zobrazit ') + h.nazev, className: h.vid ? '' : 'pryc', onclick: () => zm({ vid: !h.vid }) }, ikona(h.vid ? 'oko' : 'skryte')),
    el('button', { title: h.zamek ? 'Odemknout' : 'Zamknout', 'aria-label': (h.zamek ? 'Odemknout ' : 'Zamknout ') + h.nazev, className: h.zamek ? '' : 'pryc', onclick: () => zm({ zamek: !h.zamek }) }, ikona(h.zamek ? 'zamceno' : 'volne')),
    el('input', { type: 'color', value: hex(h.barva), title: 'Barva', 'aria-label': 'Barva ' + h.nazev, onchange: e => zm({ barva: e.target.value }) }),
    el('span', { textContent: h.nazev, title: h.nazev + (poc.has(h.nazev) ? '' : ' (prázdná)') + ', dvojklikem ji nastavíš', className: poc.has(h.nazev) ? '' : 'prazdna', ondblclick: () => { hladina = h.nazev; panely(); } }),
    el('button', { className: 'typ', title: `Typ čáry: ${h.typ}. Klikni pro nastavení hladiny.`, 'aria-label': 'Nastavení ' + h.nazev, onclick: () => nastavHladinu(h) }, ukazkaCary(h.typ, h.tl)),
    el('select', { title: 'Tloušťka čáry', 'aria-label': 'Tloušťka ' + h.nazev, onchange: e => zm({ tl: +e.target.value }) }, ...moznosti([...new Set([...TL, h.tl])].sort((a, b) => a - b), h.tl, x => cislo(x, 2)))); }));
  if (!c.childElementCount) c.append(el('p',{textContent:'Žádná odpovídající hladina.'}));
  c.scrollTop = y;
};
$('#aktualni').onchange = e => { if (vyber.size) doHladiny(e.target.value); else { hladina = e.target.value; panely(); } prikaz.focus(); };
const jeList = (n, krome) => V.listy.some(l => l !== krome && l.nazev.toLowerCase() === n.toLowerCase()); // podle názvu se listy párují s verzí od agenta, proto musí být jen jeden
let zalozky = []; // záložky se nahradí, jen když se změní seznam: jinak by se tlačítko vyměnilo uprostřed dvojkliku
const seznamListu = () => { const S = [...V.listy, ...(edB ? [edB.l] : [])].filter(l => l.model || l === L || l.prvky.length), B = $('#listy').children;
  if (S.length === zalozky.length && S.length === B.length && S.every((l, i) => l === zalozky[i] && l.nazev === B[i].textContent)) S.forEach((l, i) => { B[i].className = l === L ? 'ted' : ''; });
  else $('#listy').replaceChildren(...S.map(l => el('button', { textContent: l.nazev, className: l === L ? 'ted' : '', onclick: () => prejdi(l), ondblclick: async () => { if (l.model) return; const h = await formular('List', [{ id: 'n', n: 'Název', h: l.nazev }]); const n = h && h.n.trim(); if (!n || n === l.nazev) return; if (jeList(n, l)) { hlas(`List „${n}“ už existuje. Zvol jiný název.`); return; } l.nazev = n; zmena(); } }))); zalozky = S; const t = $('#listy .ted'); if (t) t.scrollIntoView({ inline: 'nearest', block: 'nearest' }); };
$('#listy').addEventListener('wheel', e => { $('#listy').scrollLeft += e.deltaX || e.deltaY; }, { passive: true });
const prejdi = l => { if (edB && l !== edB.l) { konecBloku(true, l); return; } if (bezi) zrus(); L = l; stred.classList.toggle('list', !l.model); uvnitrVyrezu = null; vyber.clear(); if (!pohledy.has(l)) { pohledy.set(l, { k: 1, x: 0, y: 0 }); ukazVse(); } hladina = l.model ? hladina : V.hladiny.has('Rozpiska') ? 'Rozpiska' : hladina; klid(); };
const naMeritko = (a, b, kde = p => !oblastV(p)) => OS.prvkyNaMeritko(V, a, b, kde);
const zalozOblast = (r, h) => { // část modelu s vlastním měřítkem: rámeček a přepočet všeho, co v něm leží
  const n = 'Měřítko 1_' + h; if (!V.hladiny.has(n)) V.zmenHladinu(n, { nazev: n, barva: 8, tl: .13, typ: V.typy.has('Čárkovaná') ? 'Čárkovaná' : 'Continuous', vid: true, zamek: false, tisk: false });
  const uvn = p => p[0] >= r[0][0] && p[0] <= r[2][0] && p[1] >= r[0][1] && p[1] <= r[2][1], stred1 = e => { const q = V.rozloz(e).o; return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; }, pop = V.model.prvky.filter(e => e.t === 'kota' && uvn(stred1(e))), a = pop.length ? odhadMer(pop) : oblastV([(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2]) || MER;
  const [s, k] = abs(a / h - 1) > 1e-9 ? naMeritko(a, h, uvn) : [[], []], bl = V.model.prvky.filter(e => e.t === 'blok' && !OS.meritkoBloku(e) && OS.maSrafu(V, e.nazev) && uvn(stred1(e))), B = OS.blokyDoMeritka(V, bl, h, MER), b0 = V.bloky; if (bl.length) { s.push(...bl); k.push(...B.nove); }
  V.zmen(V.model, s, [{ t: 'cara', hl: n, uz: true, b: r }, ...k]); if (bl.length) { const z = V.zpetne.pop(); V.zapis({ u: () => { z.u(); V.bloky = b0; V.zahod(); }, d: () => { z.d(); V.bloky = B.bloky; V.zahod(); }, list: V.model }); } vyber.clear(); zmena(); return s.length; };
// Upozornění u výřezu: popisy uvnitř jsou pro jiné měřítko, než v jakém výřez kreslí
let kontrK = null; const kontrola = e => { if (!kontrK || kontrK.v !== V || kontrK.z !== V.verze || kontrK.m !== MER) kontrK = { v: V, z: V.verze, m: MER, k: new WeakMap() }; if (!kontrK.k.has(e)) kontrK.k.set(e, OS.kontrolaVyrezu(V, e, MER, oblastE)); return kontrK.k.get(e); }, mer1 = m => '1:' + String(m).replace('.', ','), textKontroly = q => `Výřez je ${mer1(q.m)}, popisy uvnitř jsou pro ${q.jina.slice(0, 3).map(([m]) => mer1(m)).join(', ')}`;
const znackyVyrezu = m => { X.font = '600 12px Arial'; X.textBaseline = 'middle'; for (const e of L.prvky) if (e.t === 'vyrez' && e.h > 0 && e !== uvnitrVyrezu) { const q = kontrola(e); if (!q) continue; const p = M.bod(m, [e.s[0] - e.w / 2, e.s[1] + e.h / 2]), t = '⚠ ' + textKontroly(q), w = X.measureText(t).width + 12; X.fillStyle = '#b45309'; X.fillRect(p[0], p[1] - 20, w, 18); X.fillStyle = '#fff'; X.fillText(t, p[0] + 6, p[1] - 11); } X.textBaseline = 'alphabetic'; }; // jen na obrazovce, netiskne se
$('#meritko').onchange = e => { if (edB) konecBloku(true); const b = +e.target.value, n = OS.zmenMeritko(V, MER, b, nastavMer); if (!dok.cviceni) localStorage.os_mer = MER; vyber.clear(); obnovLekci(); zmena(); if (n) hlas(`Měřítko výkresu 1:${b}. Přepočítáno ${n} prvků. Ctrl+Z vrátí.`); prikaz.focus(); }; // měřítko výkresu je změna výkresu: prvky se přepočítají, uloží se do DXF a jde to vrátit jedním krokem
const nastavMer = m => { MER = m; if (V) V.meritko = m; $('#meritko').replaceChildren(...moznosti(MERITKA, m, x => '1:' + x)); };

// ── listy ──
const novyVyrez = () => { const p = pohledy.get(V.model) || { x: 0, y: 0 }, o = V.rozsahPohledu(V.model), w = min(L.w - 35, 200), h = min(L.h - 25, 180), e = { t: 'vyrez', hl: V.hladiny.has('Výřezy') ? 'Výřezy' : '0', s: [L.x + 25 + w / 2, L.y + L.h - 10 - h / 2], w, h, stred: o ? [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2] : [p.x, p.y], vm: h * MER / V.naMm(), uhel: 0 }; V.zmen(L, [], [e]); vyber = new Set([e]); zmena(); };
const udaje = () => { try { return JSON.parse(localStorage.os_rozpiska || '{}'); } catch { return {}; } };
// Údaje do rozpisky z listu: stejné jako při + List (název, formát, měřítko výřezu, datum, pořadí listu)
const udajeListu = l => { const d = new Date(), DATUM = `${d.getMonth() + 1}/${d.getFullYear()}`; if (l.model) return { MERITKO: '1:' + MER, FORMAT: '', OBSAH: '', DATUM };
  const m = [...new Set(l.prvky.filter(e => e.t === 'vyrez' && e.h > 0).map(e => OS.meritkoVyrezu(V, e)))], i = V.listy.filter(q => !q.model && q.prvky.length).indexOf(l);
  return { OBSAH: l.nazev, FORMAT: Object.keys(OS.FORMATY).find(q => OS.FORMATY[q].includes(l.w) && OS.FORMATY[q].includes(l.h)) || '', MERITKO: m.map(mer1).join(', '), DATUM, ...(i >= 0 ? { CISLO: String(i + 1).padStart(2, '0') } : {}) }; };
// Rozpiska je na listu, jen když je i vidět: blok OS_ROZPISKA, jehož definice není prázdná
const maRozpisku = l => l.prvky.some(e => e.t === 'blok' && e.nazev === 'OS_ROZPISKA' && (V.bloky.get(e.nazev)?.prvky || []).some(q => !q.sablona));
const vlozRozpisku = () => { const st = L.prvky.filter(e => e.t === 'blok' && e.nazev === 'OS_ROZPISKA'), puv = Object.fromEntries(st.flatMap(e => (e.at || []).filter(t => t.s).map(t => [t.tag, t.s])));
  V.zmen(L, st, [OS.rozpiska(V, st.length ? st[0].p : [L.x + L.w - 10, L.y + 10], { ...udaje(), ...udajeListu(L), ...puv })]); zmena(); };
// Papír pro první tisk: měřítko výkresu zůstává, ať sedí velikost popisů. Hledá se nejmenší papír od A3, na který se kresba vejde.
const papirProTisk = () => { const o = V.rozsah(V.model), k = V.naMm(), vejde = (w, h, m) => (o[2] - o[0]) * k / m <= w - 30 && (o[3] - o[1]) * k / m <= h - 75, vych = { format: 'A3', or: 'na šířku', mer: MER }; if (!o) return vych;
  for (const m of [MER, ...MERITKA.filter(m => m > MER)]) for (const n of ['A3', 'A2', 'A1', 'A0']) { const f = OS.FORMATY[n], d = max(...f), s = min(...f); if (vejde(d, s, m)) return { format: n, or: 'na šířku', mer: m }; if (vejde(s, d, m)) return { format: n, or: 'na výšku', mer: m }; }
  return vych; };
const novyList = async tisk => { // tisk = list zakládá tlačítko Vytisknout PDF; vrací true, když list vznikl
  if (edB) konecBloku(true);  if (bezi) zrus(); const u = dok.cviceni ? {} : udaje(), M0 = pohledy.get(V.model), navrh = tisk ? papirProTisk() : { format: 'A3', or: 'na šířku', mer: MER }, h = await formular(tisk ? 'Na jaký papír to dát?' : 'Nový list', [{ id: 'nazev', n: 'Název výkresu', h: 'Půdorys 1.NP' }, { id: 'cislo', n: 'Číslo výkresu', h: String(V.listy.filter(l => l.prvky.length && !l.model).length + 1).padStart(2, '0') }, { id: 'format', n: 'Formát', v: Object.keys(OS.FORMATY), h: navrh.format }, { id: 'or', n: 'Orientace', v: ['na šířku', 'na výšku'], h: navrh.or }, { id: 'mer', n: 'Měřítko', v: MERITKA.map(m => '1:' + m), h: '1:' + navrh.mer }, { id: 'STAVBA', n: 'Stavba', h: u.STAVBA }, { id: 'MISTO', n: 'Místo', h: u.MISTO }, { id: 'INVESTOR', n: 'Investor', h: u.INVESTOR }, { id: 'VYPRACOVAL', n: 'Vypracoval', h: u.VYPRACOVAL }, { id: 'STUPEN', n: 'Stupeň', h: u.STUPEN }], tisk ? 'Vytvořit list a pokračovat' : 'Vytvořit'); if (!h) return;
  if (!dok.cviceni) localStorage.os_rozpiska = JSON.stringify(Object.fromEntries(['STAVBA', 'MISTO', 'INVESTOR', 'VYPRACOVAL', 'STUPEN'].map(k => [k, h[k]])));
  const f = OS.FORMATY[h.format], s = h.or === 'na šířku', w = s ? max(...f) : min(...f), v = s ? min(...f) : max(...f), m = +h.mer.slice(2), o = V.rozsah(V.model); let n = h.nazev.trim() || 'List', i = 2; while (jeList(n)) n = h.nazev.trim() + ' ' + i++;
  const d = new Date(), l = { nazev: n, w, h: v, x: 0, y: 0, prvky: [] }, vw = w - 30, vh = v - 20 - 55; // pod výřezem je pás pro rozpisku (50 mm) a mezeru
  l.prvky = [{ t: 'vyrez', hl: V.hladiny.has('Výřezy') ? 'Výřezy' : '0', s: [20 + vw / 2, 65 + vh / 2], w: vw, h: vh, stred: o && (o[2] - o[0]) * V.naMm() / m < vw * 1.6 ? [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2] : [M0.x, M0.y], vm: vh * m / V.naMm(), uhel: 0 }, OS.rozpiska(V, [w - 10, 10], { ...h, OBSAH: h.nazev, FORMAT: h.format, MERITKO: h.mer, DATUM: `${d.getMonth() + 1}/${d.getFullYear()}`, CISLO: h.cislo })];
  V.zapis({ u: () => { V.listy = V.listy.filter(q => q !== l); }, d: () => { V.listy = [...V.listy, l]; }, list: l }); prejdi(l); zmena(); const ma = m !== MER && naMeritko(MER, m)[0].length; if (!ma) nastavMer(m); hlas(ma ? `Výřez je 1:${m}, výkres je 1:${MER}. Popisy zůstaly beze změny. Přepočítáš je volbou „Měřítko výkresu“ dole, nebo jen pro tento výřez ve Vlastnostech výřezu.` : 'Obsah posuneš dvojklikem do výřezu a tažením kolečka.'); return true;
};

// ── soubory ──
const doky = []; let dok = null, dokId = Date.now();
const uschovej = () => { if (dok) Object.assign(dok, { V, L, jmeno, handle, pohledy, hladina, MER, neulozeno }); };
const prepniDok = d => { if (d === dok) return; if (lekce) ukonciLekci(); if (!$('#knihovna').hidden) zobrazKnihovnu(false); if (edB) konecBloku(true); if (bezi) zrus(); if (uvnitrVyrezu) ven(); dozalohuj(); uschovej(); dok = d; ({ V, L, jmeno, handle, pohledy, hladina, neulozeno } = d); vyber.clear(); ramecek = null; nastavMer(d.MER); stred.classList.toggle('list', !L.model); klid(); seznamDoku(); };
const nacti = (v, n, o = {}) => { // nový výkres do své záložky; prázdný nedotčený nahradí
  if (edB) konecBloku(true); if (bezi) zrus(); dozalohuj(); uschovej(); const hl = [...v.hladiny.keys()].find(k => k === 'Konstrukce v řezu') || (v.hladiny.has('0') ? '0' : [...v.hladiny.keys()][0]), poc = {}; for (const q of v.listy.slice(1).flatMap(l => l.prvky)) if (q.t === 'vyrez') { const k = round(q.vm / q.h * v.naMm()); poc[k] = (poc[k] || 0) + 1; } if (!Object.keys(poc).length) for (const q of v.model.prvky) if (q.t === 'kota' && q.v > 0) { const k = q.v * v.naMm() / 2.5, m = MERITKA.reduce((x, y) => abs(y - k) < abs(x - k) ? y : x); poc[m] = (poc[m] || 0) + 1; } // bez listů: podle nejčastější velikosti kót
  const m = +(Object.entries(poc).sort((a, b) => b[1] - a[1])[0] || [0])[0], d = { id: o.id || ++dokId, V: v, L: v.model, jmeno: n, handle: null, pohledy: new Map(), hladina: hl, MER: v.meritko > 0 ? MERITKA.reduce((a, b) => abs(Math.log(b / v.meritko)) < abs(Math.log(a / v.meritko)) ? b : a) : m ? MERITKA.reduce((a, b) => abs(Math.log(b / m)) < abs(Math.log(a / m)) ? b : a) : MER || 50, neulozeno: !!o.neulozeno, prazdny: !!o.prazdny, cviceni:o.cviceni };
  const pr = !o.cviceni && dok && dok.prazdny && !dok.V.verze ? dok : null; if (pr) { doky.splice(doky.indexOf(pr), 1, d); smazZalohu(pr.id); } else doky.push(d);
  dok = d; ({ V, jmeno, handle, pohledy, hladina, neulozeno } = d); nastavMer(d.MER); uvnitrVyrezu = null; vyber.clear(); L = null; prejdi(V.model); seznamDoku();
};
const zavriDok = d => { if (edB) konecBloku(true); if (d === dok) { if (bezi) zrus(); uschovej(); } if (d.neulozeno && !confirm(`Výkres „${d.jmeno}“ není uložený. Zavřít a změny zahodit?`)) return; const i = doky.indexOf(d); doky.splice(i, 1); smazZalohu(d.id); if (d !== dok) return seznamDoku(); clearTimeout(zalT); zalT = null; if (bezi) zrus(); dok = null; const n = doky[min(i, doky.length - 1)]; if (n) { uvnitrVyrezu = null; prepniDok(n); } else nacti(OS.prazdny('mm'), 'Nový výkres', { prazdny: true }); };
const seznamDoku = () => { $('#doky').replaceChildren(...doky.map(d => { const ja = d === dok; return el('div', { className: 'dok' + (ja ? ' ted' : '') }, el('button', { textContent: (ja ? jmeno : d.jmeno) + ((ja ? neulozeno : d.neulozeno) ? ' •' : ''), title: (ja ? neulozeno : d.neulozeno) ? 'Neuložené změny' : '', onclick: () => prepniDok(d), onauxclick: e => { if (e.button === 1) zavriDok(d); } }), el('button', { className: 'zavri', textContent: '×', title: 'Zavřít výkres', 'aria-label': 'Zavřít ' + d.jmeno, onclick: () => zavriDok(d) })); })); };
const KDE_TYP = 'Náhradu z přednastavených typů vybereš ve Správci hladin (LA), sloupec Typ čáry, nebo u vybraného prvku ve Vlastnostech.';
const otevriText = (t, n, o) => { const v = OS.cti(t), p = Object.entries(v.preskoceno); refy.set(OS.jmenoSouboru(n || ''), v); OS.pripojXrefy(v, refy); nacti(v, n, o); const xr = chybiRefy(), bz = o && o.id ? { typy: [] } : v.typyBezZnacky(); /* po obnovení ze zálohy už to uživatel ví */ hlas([p.length ? `Nezobrazím: ${p.map(([k, c]) => `${c}× ${k}`).join(', ')}. V souboru zůstanou.` : '', xr.length ? `Chybí připojené výkresy: ${xr.join(', ')}. Doplníš je příkazem XR.` : '', bz.typy.length ? `Značky v čarách ze souborů .shx AutoEd nenačítá${bz.soubory.length ? ` (${bz.soubory.join(', ')})` : ''}, místo nich je mezera. Typy čar: ${bz.typy.slice(0, 5).join(', ')}${bz.typy.length > 5 ? ` a další (${bz.typy.length - 5})` : ''}. ${KDE_TYP}` : ''].filter(Boolean).join(' ')); };
const jeDwg = b => b.byteLength > 6 && /^AC1\d{3}/.test(String.fromCharCode(...new Uint8Array(b, 0, 6))), textVykresu = (b, ztraty) => { if (!jeDwg(b)) return OS.dekoduj(b); const z = OS.dwgNaDxf(b, { info: true }), p = Object.entries(z.preskoceno); if (ztraty && p.length) ztraty.push(`Z DWG se nepřevedlo: ${p.map(([k, c]) => `${c}× ${NEPREVEDENE[k] || k}`).join(', ')}. V uloženém DXF to nebude.`); return z.dxf; }, NEPREVEDENE = { '3DSOLID': '3D těleso', REGION: 'plocha (region)', BODY: '3D těleso', MLINE: 'násobná čára', XLINE: 'přímka', RAY: 'polopřímka', ACAD_TABLE: 'tabulka', SHAPE: 'značka z písma', TOLERANCE: 'geometrická tolerance', OLE2FRAME: 'vložený objekt', MESH: 'síť', PDFUNDERLAY: 'podklad PDF' }, bezPripony = n => n.replace(/\.(dxf|dwg)$/i, ''); // DWG se cestou převede na DXF, dál se s ním pracuje stejně
const precti = async (fs, h) => { for (const f of fs) { try { if (/\.sh[xp]$/i.test(f.name)) { hlas(`${f.name}: soubory .shx a .shp AutoEd nenačítá. ${KDE_TYP}`); continue; } if (/\.(lin|pat)$/i.test(f.name)) { knihovnaZeSouboru(f.name, await f.arrayBuffer()); continue; } hlas(`Otevírám ${f.name}…`); await new Promise(r => setTimeout(r, 30)); { const b = await f.arrayBuffer(), dwg = jeDwg(b), ztraty = []; otevriText(textVykresu(b, ztraty), bezPripony(f.name)); if (dwg) hlas(($('#hlaska').textContent.replace('V souboru zůstanou.', 'Zůstanou v původním DWG.') + ' ' + ztraty.join('') + ' Otevřeno z DWG. Uložení vytvoří nový soubor DXF, původní DWG zůstane.').replace(/ +/g, ' ').trim()); } if (h) { handle = null; pripoj(dok, h); dok.cas = f.lastModified; znacUlozene(dok, V); uschovej(); } /* hned, při čekání na zálohu může uživatel přepnout záložku */ await zaloha(); } catch (e) { hlas(`${f.name}: ${e.message}`); await new Promise(r => setTimeout(r, fs.length > 1 ? 2500 : 0)); } } };
const nasSoubor = n => /\((AutoEd|OpenStavby)\)/.test(n); // jen do vlastních souborů se ukládá rovnou, originál se nepřepíše
// Spojí záložku se souborem na disku. Do souboru, který program sám uložil, se pak ukládá rovnou.
const pripoj = (d, h, vlastni = nasSoubor(h.name) && /\.dxf$/i.test(h.name)) => { d.zdroj = h; if (!vlastni) return; d.handle = h; if (d === dok) handle = h; };
const otevrenyDok = async h => { for (const d of doky) if (d.zdroj && !d.cviceni) try { if (await d.zdroj.isSameEntry(h)) return d; } catch { /* cizí druh souboru */ } return null; };
let otevira = Promise.resolve(); const otevriHandle = h => { const p = otevira.then(() => otevriSoubor(h)); otevira = p.catch(() => {}); return p; }; // po jednom, jinak by dvě rychlá otevření založila dvě kopie
const otevriSoubor = async h => { const f = await h.getFile(), uz = await otevrenyDok(h);
  if (uz) { // stejný soubor podruhé: ukáže se jeho záložka, druhá kopie by se nedala uložit
    prepniDok(uz); if (bezi) zrus(); const novejsi = f.lastModified > (uz.cas || 0); if (novejsi && !uz.neulozeno) { const b = await f.arrayBuffer(); vymenDok(uz, OS.cti(textVykresu(b))); uz.cas = f.lastModified; }
    if (!uz.handle && (!novejsi || !uz.neulozeno)) pripoj(uz, h); uschovej(); await zaloha(); hlas(novejsi && uz.neulozeno ? `Výkres ${uz.jmeno} už máš otevřený s neuloženými změnami a soubor na disku je novější. Svoji verzi ulož přes Uložit jako.` : novejsi ? `Výkres ${uz.jmeno} se načetl znovu ze souboru.` : `Výkres ${uz.jmeno} už máš otevřený, tady je.`); return; }
  await precti([f], h); };
const otevri = async () => { if (window.showOpenFilePicker) { let h; try { h = await showOpenFilePicker({ multiple: true, types: [{ description: 'Výkres DXF nebo DWG', accept: { 'application/dxf': ['.dxf'], 'application/acad': ['.dwg'] } }, { description: 'Typy čar a šrafy', accept: { 'text/plain': ['.lin', '.pat'] } }] }); } catch (e) { if (e.name === 'AbortError') return; } if (h) { for (const q of h) await otevriHandle(q); return; } } $('#soubor').value = ''; $('#soubor').click(); };
$('#soubor').onchange = e => precti([...e.target.files]);
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', async e => { e.preventDefault(); const s = [...e.dataTransfer.files], i = [...e.dataTransfer.items].filter(q => q.kind === 'file'); if (i.length && i[0].getAsFileSystemHandle) { const h = await Promise.all(i.map(q => q.getAsFileSystemHandle())); for (const q of h) if (q && q.kind === 'file') await otevriHandle(q); } else precti(s); });
const vyberKam = o => showSaveFilePicker(o).catch(e => { if (e.name === 'AbortError') throw e; return { name: o.suggestedName, stazeny: true, getFile: async () => ({ lastModified: 0 }), createWritable: async () => { let t = ''; return { write: async q => { t = q; }, close: async () => el('a', { href: URL.createObjectURL(new Blob([t])), download: o.suggestedName }).click() }; } }; }); // když dialog nejde otevřít, soubor skončí ve Stažených
const KOMU = 'Kdo má CAD, tomu pošli DXF. Kdo ho nemá, tomu pošli PDF.';
const uloz = async jinam => { // poprvé vždy nový soubor, ať se nepřepíše originál
  if (edB) konecBloku(true); if (bezi) zrus(); obnovTabulku(); const d = dok; let v, t, otisk;
  // Výběr souboru i zápis chvíli trvají a výkres se mezitím může změnit (agent, jiná záložka). Na disk jde stav po výběru a uložené je jen to, co v souboru opravdu je.
  const stav = () => { if (d === dok) uschovej(); return `${d.V.verze}/${d.zmen || 0}`; }, stejny = () => stav() === otisk && d.V === v, prepis = () => { if (stejny()) return; otisk = stav(); v = d.V; t = OS.overZapis(v, OS.zapis(v)); };
  try { prepis(); // vadný výkres se pozná dřív, než na disku vznikne prázdný soubor
    if (window.showSaveFilePicker) {
      let h = handle; if (!h || jinam) h = await vyberKam({ suggestedName: jmeno.replace(/ \((AutoEd|OpenStavby)\)$/, '') + ' (AutoEd).dxf', types: [{ description: 'DXF výkres', accept: { 'application/dxf': ['.dxf'] } }] });
      if (d.cas && !jinam && d.handle === h && (await h.getFile()).lastModified > d.cas) { hlida = false; await hlidej(); return false; }
      hlida = true; const { naDisku, znacka } = d; try { prepis(); znacUlozene(d, v); const w = await h.createWritable(); await w.write(t); await w.close(); d.cas = (await h.getFile()).lastModified; d.handle = d.zdroj = h; d.jmeno = h.name.replace(/\.dxf$/i, ''); if (d === dok) { handle = h; jmeno = d.jmeno; } } catch (e) { Object.assign(d, { naDisku, znacka }); throw e; } finally { hlida = false; }
    } else { const a = el('a', { href: URL.createObjectURL(new Blob([t])), download: jmeno + '.dxf' }); a.click(); }
    const cele = stejny(); if (cele) { d.neulozeno = false; if (d === dok) neulozeno = false; } uschovej(); panely(); const n = d.jmeno; await zaloha(); /* záloha drží čas souboru, bez něj by se po restartu ztratilo spojení */ hlas('Uloženo: ' + n + '.dxf' + (cele ? jinam || !d.poradil ? '. ' + KOMU : '' : '. Výkres se během ukládání změnil, ulož ho ještě jednou.')); d.poradil = true; return true; } catch (e) { if (e.name !== 'AbortError') hlas('Uložení se nepovedlo: ' + e.message); }
};
// Kopie v DWG, zkušební a zatím skrytá. Výkres se dál ukládá jako DXF, proto se nepočítá jako uložený. Když DWG něco neumí, soubor nevznikne a program nabídne DXF.
const ulozDwg = async () => {
  if (edB) konecBloku(true); if (bezi) zrus(); obnovTabulku(); let r; try { r = OS.dwgSKontrolou(V); } catch (e) { const f = formular('DWG se neuložilo', [], 'Uložit jako DXF'); $('#okno h2').after(el('p', { textContent: `${e.message} Soubor nevznikl a výkres se nezměnil. Do DXF se uloží celý.` })); return await f ? uloz(true) : false; }
  try { const n = jmeno.replace(/ \((AutoEd|OpenStavby)\)$/, '') + ' (AutoEd).dwg'; let kam = n; if (window.showSaveFilePicker) { const h = await vyberKam({ suggestedName: n, types: [{ description: 'DWG 2000', accept: { 'application/acad': ['.dwg'] } }] }), w = await h.createWritable(); await w.write(r.data); await w.close(); kam = h.name; } else el('a', { href: URL.createObjectURL(new Blob([r.data])), download: n }).click();
    hlas(`Zkušební kopie: ${kam}.${r.ztraty.length ? ` Nejde do ní uložit: ${r.ztraty.map(([co, k]) => `${k}× ${co}`).join(', ')}.` : ''} Výkres dál ukládej jako DXF.`); return true; } catch (e) { if (e.name !== 'AbortError') hlas('Uložení DWG se nepovedlo: ' + e.message); return false; } };
$('[data-akce="ulozitDwg"]').hidden = !(OS.DWG_ULOZENI || /[?&]dwg=1(&|$)/.test(location.search));
addEventListener('beforeunload', () => { dozalohuj(); });

const db = f => new Promise((ok, ne) => { const r = indexedDB.open('openstavby-vykres', 1); r.onupgradeneeded = () => r.result.createObjectStore('z'); r.onerror = () => ne(r.error); r.onsuccess = () => { const t = r.result.transaction('z', 'readwrite'), q = f(t.objectStore('z')); t.oncomplete = () => { ok(q && q.result); r.result.close(); }; }; });
let zalT = null, zalMs = 0; const zalohuj = () => { clearTimeout(zalT); zalT = setTimeout(() => { if (ceka || bezi) zalohuj(); else zaloha(); }, max(3000, zalMs * 20)); }, dozalohuj = () => { if (zalT) { clearTimeout(zalT); zaloha(); } };
const zaloha = () => { clearTimeout(zalT); zalT = null; if (!dok || dok.prazdny && !V.verze) return Promise.resolve(); uschovej(); const t0 = performance.now(), z = { id: dok.id, t: OS.zapis(V), jmeno, neulozeno, cviceni:dok.cviceni, cas: dok.cas, vlastni: !!handle, zdroj: typeof FileSystemHandle === 'function' && dok.zdroj instanceof FileSystemHandle ? dok.zdroj : undefined }; zalMs = performance.now() - t0; return db(s => s.put(z, 'dok' + String(z.id).padStart(16, '0'))).catch(e => console.warn('záloha', e)); }, smazZalohu = id => db(s => s.delete('dok' + String(id).padStart(16, '0'))).catch(() => {});
addEventListener('visibilitychange', () => { if (document.hidden) dozalohuj(); });

// ── schránka: kopie prvků i mezi výkresy ──
let schranka = null;
const kopiruj = () => { if (!vyber.size) return false; const p = [...vyber].filter(e => e.t !== 'vyrez'), o = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; if (!p.length) return false; for (const e of p) { const r = V.rozloz(e).o; ram([[r[0], r[1]], [r[2], r[3]]], o); } schranka = { V, p: p.map(kopie), o }; hlas(`Zkopírováno: ${p.length}. Vlož přes Cmd+V, i do jiného výkresu.`); };
const ted = () => V, prevezmi = (z, p, V = ted()) => { // doplní hladiny, písma, typy čar, bloky a kótovací styly, které tu chybí
  const jiny = z !== V, car = jiny ? OS.pomerCar(z, V, z.naMm() / V.naMm(), MER / V.naMm()) : 1, vezmi = (kde, n, f) => { if (n && !V[kde].has(n) && z[kde].has(n)) V[kde].set(n, f(z[kde].get(n))); }, hl = n => { vezmi('hladiny', n, h => ({ ...h, z: undefined, zm: true, vid: true, zamek: false })); const h = V.hladiny.get(n); if (h) vezmi('typy', h.typ, t => t); };
  const jdi = e => { const n = e; if (jiny) { delete n.z; delete n.zr; delete n.hnd; } hl(n.hl); if (abs(car - 1) > 1e-6 && n.t !== 'text') n.mt = (n.mt || 1) * car; vezmi('typy', n.typ, t => t); vezmi('styly', n.styl, s => ({ ...s, h: undefined })); if (n.ks) vezmi('kotStyly', n.ks, s => ({ ...s, hStyl: undefined })); if (n.g && jiny) delete n.g; (n.at || []).forEach(jdi); if (n.t === 'blok' && jiny) vezmi('bloky', n.nazev, b => { const c = { ...b, puv: undefined, zm: undefined, prvky: b.prvky.map(kopie) }; c.prvky.forEach(jdi); return c; }); return n; };
  return p.map(e => jdi(kopie(e)));
};

// ── PDF ──
const tiskni = async () => {
  if (edB) konecBloku(true); if (bezi) zrus(); obnovTabulku(); const listy = () => V.listy.filter(q => !q.model && q.prvky.length); if (!listy().length) { if (!V.model.prvky.length) { hlas('Výkres je zatím prázdný. Nejdřív něco nakresli.'); return; } if (!await novyList(true)) return; } const l = listy();
  const kv = OS.vsechnaVarovani(V).length, kp = OS.vsechnaVarovaniMistnosti(V).length, h = await formular('Vytisknout PDF' + (kv || kp ? ' – pozor, ' + [kv ? `nesedící kóty: ${kv}` : '', kp ? `nejisté plochy: ${kp}` : ''].filter(Boolean).join(', ') : ''), [{ id: 'co', n: 'Listy', v: [...(L.model ? [] : ['jen tenhle']), `všechny (${l.length})`], h: L.model ? undefined : 'jen tenhle' }, { id: 'b', n: 'Barvy', v: ['černobíle', 'barevně'], h: localStorage.os_barvy || 'černobíle' }], 'Pokračovat'); if (!h) return; if (!dok.cviceni) localStorage.os_barvy = h.b;
  pripravTisk(h.co === 'jen tenhle' ? [L] : l, h.b === 'černobíle'); await new Promise(r => setTimeout(r, 60)); const t = document.title; document.title = h.co === 'jen tenhle' ? `${jmeno} – ${L.nazev}` : jmeno; print(); document.title = t; zaznamLekce('tisk');
};
const pripravTisk = (l, cb) => { $('#stranky').textContent = l.map((q, i) => `@page s${i}{size:${q.w}mm ${q.h}mm;margin:0}`).join('') + `@media print{html,body{display:block;height:auto;overflow:visible;background:#fff}body>*{display:none!important}body>#tisk{display:block!important}#tisk div{overflow:hidden;break-after:page}#tisk div:last-child{break-after:auto}#tisk svg{display:block}${l.map((q, i) => `#tisk .s${i}{page:s${i};width:${q.w}mm;height:${q.h - .2}mm}`).join('')}}`; $('#tisk').innerHTML = l.map((q, i) => `<div class="s${i}">${OS.listSvg(V, q, cb)}</div>`).join(''); };

$('#hledejBlok').oninput = () => { kresliKnihovnu(); $('#obsahKnihovny').scrollTop = 0; };
$('#novyBlok').onclick = () => { zobrazKnihovnu(false); spust('novyBlok'); };
$('#zavriKnihovnu').onclick = () => zobrazKnihovnu(false);
$('#hledejHladinu').oninput = () => { seznamHladin(); $('#hladiny').scrollTop = 0; };

// ── spuštění ──
const IKONY = { hlasit: 'M5 21V4M5 4h11l-2 4 2 4H5', osa: 'M4 12h2M8 12h3M13 12h1M16 12h1M17 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0', oblast: 'M4 5h16v14H4zM8 15l2-6M13 15h3M13 12h3', hydro: 'M3 8h18M3 16h18M3 12h4M10 12h4M17 12h4', terenJak: 'M9.5 9a2.6 2.6 0 1 1 3.8 2.3c-.9.5-1.3 1-1.3 2M12 17v.6M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0', p_chyt: 'M4 4h7v7H4zM11 11l8 8M19 13v6h-6', p_orto: 'M5 4v15h15M5 14h5v5', p_polar: 'M4 20h16M4 20L18 6M13 20a9 9 0 0 0-2.6-6.4', p_tloustky: 'M4 6h16M4 11h16v2H4zM4 17h16v3H4z', p_tma: 'M20 14a8 8 0 1 1-10-10 6.5 6.5 0 0 0 10 10z', p_trackpad: 'M4 5h16v14H4zM4 14h16M12 14v5', merPopisu: 'M3 18h18M3 15v6M21 15v6M8 12l4-9 4 9M9.5 9h5', xref: 'M3 14l9-5 9 5-9 5zM12 3v5M9.5 5.5h5', rovina: 'M2 18L8 10h8l6 8M8 10v4h8v-4', prepocet: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5', vyskaT: 'M2 18c5-6 9-1 20-8M12 3v8M9 8l3 4 3-4', rezT: 'M2 17c4-7 7 1 11-5s6-3 9-4M2 21h20', vrstevnice: 'M2 8c5-5 9 4 20-2M2 13c5-5 9 4 20-2M2 18c5-5 9 4 20-2', pripominka: 'M4 4h16v12h-9l-5 4v-4H4zM8 8.5h8M8 12h5', novyBlok: 'M4 4h10v10H4zM18 14v7M14.5 17.5h7', zmenBlok: 'M4 4h10v6M4 4v10h5M11 20l1-4 7-7 3 3-7 7z', podklad: 'M3 14l9-5 9 5-9 5zM5 9.5l7-4 7 4', spline: 'M3 18C7 4 10 22 14 12S19 5 21 8', zlom: 'M2 12h6l2-5 4 10 2-5h6', pole: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z', kotaSikma: 'M4 16 14 4M8 20 18 8M6 18 16 6M5 19l2-2M15 7l2-2', kotaUhel: 'M4 20h16M4 20 15 6M12 20a8 8 0 0 0-2.5-6', kotaDal: 'M3 8v10M11 8v10M19 8v10M3 13h18M18 10l3 3-3 3', autokoty: 'M3 5v5M9 5v5M14 5v5M21 5v5M3 7.5h18M12 13l1.5 3.5 3.5 1.5-3.5 1.5L12 23l-1.5-3.5L7 18l3.5-1.5z', mistnost: 'M3 4h18v16H3zM8 12h8M12 9v6', schody: 'M3 20h4v-4h4v-4h4V8h4V4h2', knihovna: 'M4 4h5v16H4zM10 4h5v16h-5zM16.5 5l4-1 1 15-4 1z', rozpiskaB: 'M3 5h18v14H3zM3 14h18M14 14v5M3 9h18', steny: 'M3 4h18v16H3zM6 7h5v10H6zM13 7h5v10h-5z', tabMist: 'M3 5h18v14H3zM3 10h18M3 14.5h18M9 5v14', legenda: 'M3 5h6v5H3zM12 7.5h9M3 14h6v5H3zM12 16.5h9M3 8l3-3M4 19l5-5', prerus1: 'M3 17 21 7M9.5 10l5 4', prerus2: 'M3 17l6-3.3M15 10.3 21 7M9 10.5v6M15 7.5v6', dvere: 'M3 21h4M17 21h4M7 21V7M7 7c8 0 10 7 10 14', okno: 'M3 9h3v6H3zM18 9h3v6h-3zM6 11h12M6 13h12', spoj: 'M3 17l7-6M14 11l7-6M10 11h4M12 8v6', zaobli: 'M4 20V12a8 8 0 0 1 8-8h8M4 8V4h4', protahni: 'M3 7h8v10H3zM11 7h6M11 17h6M17 12h5M19 9l3 3-3 3', cara: 'M4 20 20 4M2.5 20a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M18.5 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0', krivka: 'M3 19V9h8c8 0 8 10 1 10', obdelnik: 'M3 6h18v12H3z', kruh: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 12l6-6', oblouk: 'M3 19C3 9 11 4 21 4', srafa: 'M4 4h16v16H4zM4 12l8-8M4 20 20 4M12 20l8-8', text: 'M5 6V4h14v2M12 4v16M9 20h6', kota: 'M4 8v12M20 8v12M4 13h16M2.5 14.5l3-3M18.5 14.5l3-3M10 8h4', vyska: 'M7 10l4 7 4-7zM7 10h14', odkaz: 'M4 20 12 8h9M4 20l1-5M4 20l4-3', blok: 'M4 4h7v7H4zM13 13h7v7h-7zM11 7.5h6V13', presun: 'M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3', kopie: 'M4 4h11v11H4zM9 18v2h11V9h-2', otoc: 'M19 12a7 7 0 1 1-2-5M17 2v5h-5', zrcadli: 'M12 3v18M9 6 3 18h6zM15 6l6 12h-6z', meritko: 'M4 20h7v-7H4zM4 10V4h16v16h-6M13 11l5-5M14 6h4v4', odsad: 'M4 20V9a5 5 0 0 1 5-5h11M10 20v-8a2 2 0 0 1 2-2h8', orizni: 'M6 3l9 14M18 3 9 17M9 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M20 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0', prodluz: 'M20 4v16M3 12h7M12 12h6M15 9l3 3-3 3', rozbij: 'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6', smaz: 'M8 20 3 15 14 4l7 7-9 9zM8 9l8 8M8 20h13', vzor: 'M14 4l6 6-7 4-3-3zM10 11l-7 9 10-6', zmer: 'M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2', plocha: 'M4 7l9-3 7 6-3 10H6zM9 13h6' };
const ikona = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', IKONY[k] || ''); s.append(p); return s; };
Object.assign(IKONY, {
  novy:'M14 3H5v18h14V8zM14 3v5h5M9 14h6m-3-3v6',
  otevrit:'M3 19V5h7l2 3h8v3M3 19l3-8h16l-3 8z',
  ulozit:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8',
  ulozitJako:'M12 21H4V3h13l4 4v4M8 3v6h8V3M8 21v-8h4M18 14v7M14.5 17.5h7',
  zpet:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  vpred:'M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2',
  pdf:'M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 11h1',
  napoveda:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.1',
  navod:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  oko:'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  skryte:'M3 3l18 18M6 6l-4 6q6 9 14 6M10 5q7-1 12 7l-3 4',
  zamceno:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  volne:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0',
  predat:'M3 11 21 3l-7 18-3-8zM11 13l5-5',
  'kruh:d':'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M3 10.5v3M21 10.5v3',
  'kruh:t':'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 1.5v3M3 15.5l2.8-1.1M21 15.5l-2.8-1.1',
  'oblouk:b':'M3 19C3 9 11 4 21 4M1.5 19h3M6.5 7l2 2.5M21 2.5v3',
  'oblouk:s':'M4 18A14 14 0 0 1 18 4M4 18h14V4M16.5 16.5l3 3M19.5 16.5l-3 3',
  'oblouk:c':'M4 18A14 14 0 0 1 18 4M18 18 8 8M16.5 16.5l3 3M19.5 16.5l-3 3',
  'oblouk:r':'M4 18A14 14 0 0 1 18 4M4 18 18 4M2.5 18h3M18 2.5v3',
  'srafa:b':'M4 7l9-4 8 7-4 10H6zM5 13l8-10M6 20 18 7M12 20l8-8',
  'schody:i':'M2 7h20v10H2zM6 7v10M10 7v10M14 7v10M18 7v10',
  'schody:l':'M3 21v-7h11V3h7v18zM14 14v7M14 14h7M7 14v7M10.5 14v7M14 6.5h7M14 10h7',
  'schody:u':'M3 3h18v18H3zM3 12h13M16 3v18M6.5 3v18M10 3v18M13 3v18',
  'schody:s':'M3 21v-7h11V3h7v18zM14 14l7 7M14 14l2.5 7M14 14l7 2.5M7 14v7M10.5 14v7M14 6.5h7M14 10h7',
  'schody:v':'M3 3h18v18H3zM3 12h10M13 12l8-9M13 12h8M13 12l8 9M13 3v18M6.5 3v18M10 3v18',
  'schody:j':'M3 20h4v-4h4v-4h4V8h4V4h2M4 5h6M7 2v6',
  'pole:k':'M10 2h4v4h-4zM10 18h4v4h-4zM2 10h4v4H2zM18 10h4v4h-4zM12 12h.01'
});
for (const b of $$('#horni button')) b.prepend(ikona(b.dataset.akce || b.id));
const kompaktni = $('#kompakt');
const nastavPanel = maly => {
  document.body.classList.toggle('kompakt', maly);
  kompaktni.setAttribute('aria-pressed',String(maly));
  kompaktni.title = maly ? 'Zobrazit názvy nástrojů' : 'Zobrazit jen ikony nástrojů';
};
try { nastavPanel(localStorage.os_kompakt === '1'); } catch { nastavPanel(false); }
kompaktni.onclick = () => {
  const maly = !document.body.classList.contains('kompakt');
  nastavPanel(maly);
  try { localStorage.os_kompakt = maly ? '1' : '0'; } catch { /* soukromé okno */ }
  prikaz.focus();
};
$('#katalog').prepend(ikona('knihovna'));
$('#katalog').onclick = () => spust('knihovna');
const kratce = {
  hydro:'Izolace', spline:'Spline', zlom:'Zlom', novyBlok:'Nový blok', zmenBlok:'Upravit blok', osa:'Osa', podklad:'Podklad',
  pripominka:'Poznámka', steny:'Stěny', tabMist:'Tabulka', legenda:'Legenda', oblast:'Oblast', merPopisu:'Popisy',
  kotaDal:'Řetězec', autokoty:'Autokóty', vyska:'Výška', meritko:'Měřítko', prerus1:'V bodě', prodluz:'Prodloužit',
  vzor:'Vzhled', zmer:'Délka', terenJak:'Návod', xref:'Reference', rovina:'Rovina', prepocet:'Přepočet',
  vyskaT:'Výška', rezT:'Řez', vrstevnice:'Vrstevnice', protahni:'Protáhnout', zrcadli:'Zrcadlit', zaobli:'Zaoblit'
};
let sbalene = {};
try { sbalene = JSON.parse(localStorage.os_sbal || '{}') || {}; } catch { /* soukromé okno */ }
const varianty = new Map(); // příkaz → tlačítko se šipkou, pod kterým je
let nabidkaV = null;
let posledniVarianty = {};
try { posledniVarianty = JSON.parse(localStorage.os_varianty || '{}') || {}; } catch { /* soukromé okno */ }
const menuV = el('div', { id:'varianty', hidden:true, role:'menu' });
document.body.append(menuV);
const ikonaV = m => ikona(IKONY[m.id] ? m.id : m.n);
const zavriVarianty = zpet => {
  if (!nabidkaV) return;
  const { sipka } = nabidkaV;
  nabidkaV = null;
  menuV.hidden = true;
  sipka.setAttribute('aria-expanded', 'false');
  (zpet || prikaz).focus({ preventScroll:true });
};
const otevriVarianty = (t, klavesou) => {
  zavriVarianty();
  nabidkaV = { ...t, klavesou, y:t.sipka.getBoundingClientRect().top };
  menuV.setAttribute('aria-label', t.nazev);
  menuV.replaceChildren(...t.moznosti.map(m => el('button', {
    type:'button', role:'menuitemradio', tabIndex:-1, 'aria-checked':String(m === t.ted()), 'data-n':m.n, 'data-v':m.v ?? '',
    onmousedown:e => e.preventDefault(), onclick:() => { zavriVarianty(); pamatujVariantu(m.n, m.v); spust(m.n, m.v); }
  }, ikonaV(m), el('span', { textContent:m.nazev }), el('kbd', { textContent:m.zkratka }))));
  menuV.hidden = false;
  t.sipka.setAttribute('aria-expanded', 'true');
  const r = t.obal.getBoundingClientRect(), h = menuV.offsetHeight, dole = r.bottom + 3;
  menuV.style.left = max(8, min(r.left, innerWidth - menuV.offsetWidth - 8)) + 'px';
  menuV.style.top = max(8, dole + h <= innerHeight - 8 ? dole : r.top - h - 3 >= 8 ? r.top - h - 3 : innerHeight - h - 8) + 'px';
  menuV.children[t.moznosti.indexOf(t.ted())].focus({ preventScroll:true });
  nabidkaV.i = t.moznosti.indexOf(t.ted());
};
// Klávesy chytá okno dřív než příkazový řádek: pohyb myši nad výkresem může kurzor z nabídky vzít.
addEventListener('keydown', e => {
  if (!nabidkaV) return;
  const b = [...menuV.children], posun = { ArrowDown:nabidkaV.i + 1, ArrowUp:nabidkaV.i - 1, Home:0, End:b.length - 1 }[e.key];
  if (posun !== undefined) b[nabidkaV.i = (posun + b.length) % b.length].focus();
  else if (e.key === 'Enter' || e.key === ' ') b[nabidkaV.i].click();
  else if (e.key === 'Escape') zavriVarianty(nabidkaV.klavesou);
  else { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) zavriVarianty(e.key === 'Tab' && nabidkaV.klavesou); return; }
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
addEventListener('mousedown', e => { if (!e.target.closest('#varianty,.vice')) zavriVarianty(); }, true);
addEventListener('resize', () => zavriVarianty());
$('#nastroje').addEventListener('scroll', () => { if (nabidkaV && Math.abs(nabidkaV.sipka.getBoundingClientRect().top - nabidkaV.y) > 1) zavriVarianty(); }); // prohlížeč hlásí rolování se zpožděním, i když skončilo před otevřením nabídky
function pamatujVariantu(n, v) {
  const t = varianty.get(n), m = t && t.moznosti.find(q => q.n === n && q.v === v);
  if (!m || m === t.ted()) return;
  posledniVarianty[t.klic] = m.id;
  t.obnov();
  try { localStorage.os_varianty = JSON.stringify(posledniVarianty); } catch { /* bez úložiště */ }
}
const tlacitkoNastroje = prikazy => {
  const moznosti = prikazy.flatMap(n => {
    const p = PRIKAZY[n];
    return VARIANTY[n] ? VARIANTY[n].map(([v, nazev]) => ({ n, v, nazev, popis:p.n + ': ' + nazev, zkratka:(p.k + ' ' + v.toUpperCase()).trim(), k:p.k, id:n + ':' + v }))
      : [{ n, nazev:p.n, popis:p.n, zkratka:p.k, k:p.k, id:n }];
  });
  const klic = prikazy[0], ted = () => moznosti.find(m => m.id === posledniVarianty[klic]) || moznosti[0];
  const hlavni = el('button', { type:'button', onmousedown:e => e.preventDefault(), onclick:() => { const m = ted(); spust(m.n, m.v); prikaz.focus(); } });
  const obnov = () => {
    const m = ted();
    Object.assign(hlavni.dataset, { n:m.n, popis:m.popis + '  ·  ' + m.k });
    hlavni.setAttribute('aria-label', m.popis + ', zkratka ' + m.k);
    hlavni.replaceChildren(ikonaV(m), el('span', { textContent:kratce[m.n] || PRIKAZY[m.n].n }));
  };
  obnov();
  if (moznosti.length === 1) return hlavni;
  const nazev = prikazy.length > 1 ? prikazy.map(n => PRIKAZY[n].n).join(', ') : PRIKAZY[klic].n;
  const sipka = el('button', {
    type:'button', className:'vice', 'data-dalsi':prikazy.join(' '), 'data-popis':'Další možnosti: ' + nazev, 'aria-label':'Další možnosti: ' + nazev,
    'aria-haspopup':'menu', 'aria-expanded':'false', 'aria-controls':'varianty', onmousedown:e => e.preventDefault()
  });
  const obal = el('span', { className:'deleny' }, hlavni, sipka), t = { klic, nazev, moznosti, ted, obnov, obal, sipka };
  sipka.onclick = e => nabidkaV?.sipka === sipka ? zavriVarianty() : otevriVarianty(t, e.detail ? null : sipka);
  obal.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); otevriVarianty(t, e.target); } };
  obal.oncontextmenu = e => { e.preventDefault(); otevriVarianty(t); };
  prikazy.forEach(n => varianty.set(n, t));
  return obal;
};
for (const [s, obsah] of PANEL) {
  const hlavicka = el('h2', { textContent:s, tabIndex:0, role:'button', 'data-s':s });
  const sbal = z => { hlavicka.classList.toggle('sbal', z); hlavicka.setAttribute('aria-expanded', String(!z)); };
  sbal(sbalene[s] ?? s === 'Terén');
  hlavicka.onclick = () => {
    sbalene[s] = !hlavicka.classList.contains('sbal');
    sbal(sbalene[s]);
    try { localStorage.os_sbal = JSON.stringify(sbalene); } catch { /* bez úložiště */ }
  };
  hlavicka.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); hlavicka.click(); }
  };
  $('#nastroje').append(hlavicka, el('div', {}, ...obsah.filter(x => x !== 'knihovna').map(x => tlacitkoNastroje([x].flat())))); // knihovna má vlastní tlačítko nahoře
}
{
  const N = $('#nastroje'), tip = el('div', { id:'popisN', hidden:true });
  document.body.append(tip);
  const ukaz = e => {
    const b = e.target.closest('button[data-popis]');
    if (!b) { tip.hidden = true; return; }
    const r = b.getBoundingClientRect();
    tip.textContent = b.dataset.popis;
    tip.hidden = false;
    tip.style.left = N.clientWidth + 10 + 'px';
    tip.style.top = round(r.top + 8) + 'px';
  };
  for (const ev of ['mouseover','focusin']) N.addEventListener(ev,ukaz);
  for (const ev of ['mouseleave','focusout','mousedown','scroll']) N.addEventListener(ev,() => { tip.hidden = true; });
}
const akce = { podkladT: () => spust('podklad'), refOdpoj: () => { if (!refVyb) { hlas('Nejdřív klikni na referenci v seznamu.'); return; } const k = refVyb, e = V.model.prvky.filter(q => q.t === 'blok' && q.nazev === k), pred = V.bloky; V.zmen(V.model, e, []); V.zapis({ d: () => { V.bloky = new Map(pred); V.bloky.delete(k); V.zahod(); }, u: () => { V.bloky = pred; V.zahod(); } }); refVyb = null; zmena(); hlas('Reference je odpojená. Cmd+Z ji vrátí.'); }, spravce: () => otevriSpravce(), xref: () => { if (OS.xrefy(V).length) spust('xref'); else hlas('Tenhle výkres se na žádné soubory neodkazuje. Cizí výkres pod kresbu vloží „Podklad“.'); }, list: () => novyList(), otevrit: otevri, ulozit: () => uloz(), ulozitJako: () => uloz(true), ulozitDwg: () => ulozDwg(), zpet, vpred, napoveda: () => napoveda(), hlasit: () => OS.hlaseni && OS.hlaseni.otevri(), pdf: tiskni, novy: async () => { const h = await formular('Nový výkres', [{ id: 'j', n: 'Jednotky', v: ['milimetry (stavba)', 'metry (situace)'], h: 'milimetry (stavba)' }], 'Založit'); if (h) nacti(novyVykres(h.j.startsWith('metry') ? 'm' : 'mm'), 'Nový výkres', { prazdny: true }); }, hladina: async () => { const h = await formular('Nová hladina', [{ id: 'n', n: 'Název', h: '' }, { id: 'ty', n: 'Typ čáry', v: typyCar(), h: 'Continuous' }, { id: 'tl', n: 'Tloušťka (mm)', v: TL.map(x => cislo(x, 2)), h: '0,25' }], 'Přidat'); const n = h && cistyNazev(h.n); if (n && !V.hladiny.has(n)) { V.zmenHladinu(n, { nazev: n, barva: 7, tl: parseFloat(h.tl.replace(',', '.')), typ: h.ty, vid: true, zamek: false, tisk: true }); hladina = n; zmena(); } } };
$$('[data-zal]').forEach(b => { b.onclick = () => { $$('[data-zal]').forEach(q => { q.setAttribute('aria-selected', String(q === b)); q.classList.toggle('ted', q === b); $('#' + q.dataset.zal).hidden = q !== b; }); prikaz.focus(); }; }); $$('[data-akce]').forEach(b => { b.onclick = () => akce[b.dataset.akce](); }); $$('[data-prep]').forEach(b => b.prepend(ikona('p_' + b.dataset.prep))); $$('[data-prep]').forEach(b => { b.onclick = () => { prepni(b.dataset.prep); prikaz.focus(); }; }); stavPrep(); stred.classList.toggle('svetly', !prep.tma);
$('#uchopyMenu').append(...Object.entries(NAZVY).map(([k, n]) => { const i = el('input', { type: 'checkbox', checked: prep.body[k], onchange: () => { prep.body[k] = i.checked; prep.chyt = true; localStorage.os_prep = JSON.stringify(prep); stavPrep(); } }); return el('label', {}, i, n); }));
$('#uchopyVice').onclick = e => { e.stopPropagation(); $('#uchopyMenu').hidden = !$('#uchopyMenu').hidden; }; addEventListener('mousedown', e => { if (!e.target.closest('#uchopyMenu,#uchopyVice')) $('#uchopyMenu').hidden = true; });
const velikost = () => { W = stred.clientWidth; H = stred.clientHeight; D = devicePixelRatio || 1; for (const c of [platno, vrch]) { c.width = W * D; c.height = H * D; } kresli(); }; new ResizeObserver(velikost).observe(stred); velikost(); nastavMer(+localStorage.os_mer || 50);
// Jediný aktivní průvodce, samostatná záložka pro každou kapitolu.
// V localStorage je jen postup. Výkres ukládá běžná lokální záloha editoru.
const uvod = $('#uvod'), prehravac = Pruvodce.prehravac($('#duch'));
let cvicny = null, lekce = null, dalsiKrok, odpovedAgenta;
const klicKurzu = 'autoed.kurz.2'; // postup je číslo kroku: když v kapitole přibude nebo ubude krok, zvyš číslo, jinak by rozdělaná kapitola pokračovala jinde
let postup = {};
try { postup = JSON.parse(localStorage.getItem(klicKurzu)) || {}; } catch { /* soukromé okno */ }
function pamatuj(i = lekce.i) {
  const {kap,splneno} = lekce;
  postup[kap.id] = { i, dok:dok.id, splneno:[...splneno], list:V.listy.indexOf(L), mer:MER, hladina };
  try { localStorage.setItem(klicKurzu,JSON.stringify(postup)); } catch { /* bez úložiště */ }
}
function ukonciLekci() {
  clearTimeout(dalsiKrok);
  prehravac.stop();
  cvicny = lekce = null;
  $('#lekce').hidden = true;
}
function uklidKrok() {
  clearTimeout(dalsiKrok);
  prehravac.stop();
  if (bezi || ceka) zrus();
  if (!$('#knihovna').hidden) zobrazKnihovnu(false);
  vyber.clear();
  ramecek = null;
  klid();
  prikaz.focus();
}
function nastavKrok(i) {
  const {kap,splneno} = lekce;
  const krok = kap.kroky[i];
  lekce = { kap, i, krok, splneno, pred:new Set(V.model.prvky), zmeny:new Set() };
  pamatuj();
  $('#kapitoly').textContent = kap.nazev;
  $('#postup').textContent = krok ? (i+1) + ' / ' + kap.kroky.length : 'Konec';
  $('#postupBar').max = kap.kroky.length;
  $('#postupBar').value = i;
  $('#lekceNazev').textContent = krok?.nadpis || 'Konec kapitoly';
  $('#pokynInfo').textContent = '';
  $('#dilci').hidden = true;
  $('#pokyn').textContent = krok ? '' : 'Splněno ' + splneno.size + ' z ' + kap.kroky.length + ' kroků. Vyber si další kapitolu nebo pokračuj v kreslení.';
  $('#preskocKrok').hidden = !krok;
  $('#zpetLekce').disabled = i === 0;
  $('#dalsi').disabled = false;
  $('#dalsi').textContent = krok ? 'Ukaž mi' : 'Další kapitoly';
  prikaz.focus();
  obnovPokyn();
  if (krok?.odpoved) simulujOdpoved();
  else if (krok) ukazSam();
}
function zaznamLekce(udalost) {
  if (!lekce || cvicny !== V) return;
  lekce[udalost] = true;
  obnovLekci();
}
// Stav programu, podle kterého průvodce pozná, který dílčí pokyn je na řadě.
const stavLekce = () => ({ ...lekce, v:V, l:L, hladina, mer:MER, vyrez:uvnitrVyrezu,
  vkladany:bezi?.b, rez:bezi?.par?.rez, nove:V.model.prvky.filter(e => !lekce.pred.has(e)),
  pripominky:lekce.kap.id === 'agent' ? OS.vsechnyPripominky(V) : [],
  bezi:bezi?.n, ptam:ceka?.text || '', od:ceka?.od, bodu:ceka?.dalsi?.length || 0, psano:prikaz.value.trim(),
  pole:dyn.pole, kurzor:cil, vyber:[...vyber], nahled:() => ceka?.nahled?.(cil || [0,0]),
  vidim:q => !!$(q)?.getClientRects().length, aktivni:q => !!$(q) && document.activeElement === $(q),
  hodnota:q => $(q)?.value ?? '', zmeneno:q => { const e = $(q); return e && e.value !== e._v ? e.value.trim() : ''; } });
let pozorT = 0;
function obnovPokyn(s = stavLekce()) {
  if (!lekce?.krok || lekce.hotovo) return;
  const { krok } = lekce, { pokyn, i, odbocka } = Pruvodce.aktualni(krok,s), pred = lekce.pokyn;
  lekce.pokyn = pokyn;
  // Upozornění až po chvíli klidu: rozepsané číslo ještě není chyba.
  const pozor = pokyn.pozor?.(s) || krok.pozor?.(s) || '';
  if (pozor !== lekce.pozor) { lekce.pozor = pozor; pozorT = performance.now(); }
  const varuj = pozor && performance.now()-pozorT > 600, info = varuj ? pozor : pokyn.info || '';
  if ($('#pokynInfo').textContent !== info) $('#pokynInfo').textContent = info;
  $('#pokynInfo').classList.toggle('pozor',!!varuj);
  // Cíl v panelu zůstává zvýrazněný, i když ukázka zrovna nehraje. Funguje i v otevřeném okně.
  if ($('#duch').hidden) {
    const c = pokyn.ukazka[0]?.na && $(pokyn.ukazka[0].na);
    $$('.cilLekce').forEach(e => { if (e !== c) e.classList.remove('cilLekce'); });
    if (c && c.getClientRects().length) c.classList.add('cilLekce');
  }
  // Okno příkazu může panel zakrýt, proto se pokyn ukáže i v něm.
  if ($('#okno').open && i > 0) {
    let o = $('#okno .pokynOkna');
    if (!o) $('#okno').prepend(o = el('p',{ className:'pokynOkna', role:'status' }));
    if (o.textContent !== pokyn.text) o.textContent = pokyn.text;
  }
  if (pred && pred.text === pokyn.text) return;
  const n = krok.dilci.length, dal = pred && !odbocka && i > (lekce.dilci ?? 0);
  lekce.dilci = i;
  $('#pokyn').textContent = pokyn.text;
  $('#dilci').hidden = n < 2;
  $('#dilci').setAttribute('aria-label','Pokyn ' + (i+1) + ' z ' + n);
  $('#dilci').replaceChildren(...krok.dilci.map((_,j) => el('i',{ className:j < i ? 'ok' : j === i ? 'ted' : '', textContent:j < i ? '✓' : '' })));
  const panel = $('#lekce'); // krátká odezva na splněný pokyn
  panel.classList.remove('dal');
  if (dal) { void panel.offsetWidth; panel.classList.add('dal'); }
  if (!pred) return;
  prehravac.stop();
  $('#dalsi').textContent = 'Ukaž mi';
  ukazSam();
}
setInterval(() => { if (lekce) obnovLekci(); },100); // psaní, pohyb myši a pole ve Vlastnostech nemají společnou událost
function obnovLekci() {
  if (!lekce) return;
  if (V !== cvicny || edB) { ukonciLekci(); return; }
  const s = lekce;
  if (!s.krok || s.hotovo || uvod.open) return;
  const stav = stavLekce();
  if (!s.krok.hotovo(stav)) { obnovPokyn(stav); return; }
  s.hotovo = true;
  $$('#dilci i').forEach(e => { e.className = 'ok'; e.textContent = '✓'; });
  $('#pokynInfo').textContent = '';
  s.splneno.add(s.i);
  pamatuj(s.i+1);
  prehravac.stop();
  $('#dalsi').textContent = '✓ Hotovo';
  $('#dalsi').disabled = true;
  $('#postupBar').value = s.i+1;
  // Výběr vybavení a jeho umístění jsou dvě části jednoho příkazu.
  if (s.krok.vyberBloku) {
    nastavKrok(s.i+1);
    const dalsi = lekce, cislo = $('#postup').textContent;
    $('#postup').textContent = cislo + ' · ✓ Hotovo';
    dalsiKrok = setTimeout(() => { if (lekce === dalsi) $('#postup').textContent = cislo; },850);
    return;
  }
  queueMicrotask(() => {
    if (lekce !== s || V !== cvicny) return;
    if (bezi && s.zmeny.has(bezi.n)) zrus();
    vyber.clear();
    kresli();
    panely();
    zaloha();
  });
  dalsiKrok = setTimeout(() => {
    if (s !== lekce || V !== cvicny) return;
    if (s.krok.vycentruj && L.model) pohledKurzu(s.kap);
    nastavKrok(s.i+1);
    obnovLekci();
  },850);
}
function simulujOdpoved() {
  clearTimeout(odpovedAgenta);
  const v = V;
  odpovedAgenta = setTimeout(() => {
    if (v !== V || !dok?.cviceni) return;
    const zadani = OS.vsechnyPripominky(v).filter(p => p.stav === 'predano');
    if (!zadani.length) return;
    hotoveVidet = true;
    hlas('Cvičná odpověď je v přehledu připomínek.');
    for (const p of zadani) zmenPripominku(p,{stav:'hotovo',odpoved:'Ukázková odpověď: Zkontroloval jsem rozměry místnosti. Plocha je 12 m².'});
    obnovLekci();
  },3200);
}
function pohledKurzu(kap) {
  const auto = kap.id === 'automatizace' || kap.id === 'pudorys'; // vpravo od místnosti je místo na kóty a schody
  Object.assign(P(),{x:auto ? 1300 : 0,y:0,k:min(stred.clientWidth/(auto ? 13000 : 10500),stred.clientHeight/8500)});
  kresli();
}
// Pokud uživatel cvičný výkres zahodil, další lekci by chyběly předchozí úpravy.
function rozpracovany(kap) {
  const p = postup[kap.id];
  if (!p || p.i >= kap.kroky.length) return;
  return doky.find(d => d.id === p.dok && d.cviceni === kap.id);
}
function spustKapitolu(kap) {
  uvod.close();
  ukonciLekci();
  uklidKrok();
  const ulozeno = postup[kap.id];
  const stary = rozpracovany(kap);
  if (stary) {
    prepniDok(stary);
    if (V.listy[ulozeno.list] && V.listy[ulozeno.list] !== L) prejdi(V.listy[ulozeno.list]);
    if (V.hladiny.has(ulozeno.hladina)) hladina = ulozeno.hladina;
    if (MERITKA.includes(ulozeno.mer)) nastavMer(ulozeno.mer);
  } else {
    const v = OS.prazdny('mm');
    Pruvodce.priprav(v,kap.id);
    nacti(v,'Cvičení · ' + kap.nazev,{cviceni:kap.id});
    nastavMer(50);
  }
  cvicny = V;
  $('#hledejHladinu').value = '';
  $('[data-zal="zHl"]').click();
  $('#lekce').hidden = false;
  lekce = { kap, splneno:new Set(stary ? ulozeno.splneno : []) };
  nastavKrok(stary ? ulozeno.i : 0);
  requestAnimationFrame(() => {
    if (!lekce || V !== cvicny || lekce.kap !== kap) return;
    if (L.model) pohledKurzu(kap);
    else ukazVse();
    zaloha();
    obnovLekci();
  });
}
function nabidkaKurzu() {
  if (edB) { hlas('Nejdřív dokonči úpravu bloku.'); return; }
  prehravac.stop();
  $('#volbaKapitol').replaceChildren(...Pruvodce.kapitoly.map((k,i) => {
    const p = postup[k.id], n = k.kroky.length;
    const info = !p ? (i ? '' : 'Začni tady · ')+n+' kroků' : rozpracovany(k) ? 'Pokračovat · '+(p.i+1)+'/'+n :
      p.splneno.length === n ? '✓ Znovu' : p.splneno.length+'/'+n+' · Znovu';
    return el('button',{onclick:() => spustKapitolu(k)},el('b',{textContent:'0'+(i+1)}),k.nazev,el('small',{textContent:info}));
  }));
  uvod.showModal();
  $('#volbaKapitol button').focus();
}
$('#navod').onclick = $('#kapitoly').onclick = nabidkaKurzu;
$('#preskoc').onclick = $('#sam').onclick = () => uvod.close();
uvod.onclose = () => {
  try { localStorage.os_uvod = '1'; } catch { /* soukromé okno */ }
  prikaz.focus();
  obnovLekci();
  if (lekce?.krok && !lekce.hotovo) ukazSam();
};
$('#ukoncit').onclick = () => { ukonciLekci(); uklidKrok(); };
function ukazKrok() {
  const s = lekce;
  if (!s?.krok) return;
  clearTimeout(samaUkazka);
  $('#dalsi').textContent = 'Ukaž znovu';
  prehravac.ukaz(s.pokyn.ukazka,mysOkna) // jen pokyn, který je právě na řadě
    .then(cela => { if (cela && lekce === s) ukazSam(NECINNOST); });
}
// Ukázka se spustí sama chvíli po zobrazení kroku. Činnost ji zastaví, po dvou sekundách klidu začne znovu.
// Kurzor nechává, kde je: člověk může mít rozepsané pole nebo příkaz.
const NECINNOST = 2000;
let samaUkazka = 0, drziMys = false, mysOkna = null;
function ukazSam(za = 900) {
  clearTimeout(samaUkazka);
  const s = lekce;
  if (!s?.krok || s.hotovo || s.krok.odpoved) return;
  samaUkazka = setTimeout(() => {
    if (lekce !== s || s.hotovo || V !== cvicny) return;
    if (drziMys || document.hidden || document.querySelector('dialog[open]')) ukazSam(NECINNOST);
    else ukazKrok();
  },za);
}
$('#dalsi').onclick = () => {
  if (!lekce.krok) return nabidkaKurzu();
  prikaz.focus();
  ukazKrok();
};
for (const [id,d] of [['#zpetLekce',-1],['#preskocKrok',1]]) $(id).onclick = () => {
  const i = lekce.i+d;
  uklidKrok();
  nastavKrok(i);
  zaloha();
};
for (const udalost of ['pointerdown','pointerup','pointercancel','pointermove','keydown','resize','wheel']) addEventListener(udalost,e => {
  if (udalost.startsWith('pointer')) { drziMys = e.buttons > 0; mysOkna = [e.clientX,e.clientY]; }
  if (!lekce) return;
  const hraje = !$('#duch').hidden;
  if (hraje && /^pointer(move|up|cancel)$/.test(udalost)) return; // pohyb myši běžící ukázku neruší
  if (hraje) prehravac.stop();
  ukazSam(NECINNOST);
},true);
// Ukázka používá stejné křivky jako knihovna.
for (const [jmenoBloku,x,y,velikost,uhel] of [
  ['Gauč',106,102,98,0], ['Konferenční stolek',106,144,61,0],
  ['Křeslo',169,144,42,-90], ['Stůl kulatý',107,229,88,0],
  ['Pokojová rostlina',240,104,46,0], ['Komoda',251,178,68,-90]
]) {
  const b = OS.KNIHOVNA.find(q => q.n === jmenoBloku);
  if (!b) continue;
  const tvar = document.createElementNS('http://www.w3.org/2000/svg','path');
  tvar.setAttribute('d',obrysBloku(OS.prvkyBloku(null,b)));
  tvar.setAttribute('transform',`translate(${x} ${y}) rotate(${uhel}) scale(${velikost/46}) translate(-27 -27)`);
  tvar.setAttribute('vector-effect','non-scaling-stroke');
  $('#ukazkaPudorysu').append(tvar);
}
nacti(novyVykres('mm'), 'Nový výkres', { prazdny: true }); snimek(); prikaz.focus();
(async () => { const z = await db(s => s.getAll()); await db(s => s.delete('posledni')); for (const d of z) if (d && d.t) try { otevriText(d.t, d.jmeno, { id: d.id || ++dokId, neulozeno: d.neulozeno, cviceni:d.cviceni }); Object.assign(dok, { cas: d.cas, zdroj: d.zdroj, vlastni: d.vlastni }); if (!d.id || d.t.length > 2e7) await zaloha(); } catch (e) { console.warn('záloha', e); } })().catch(() => {});
let poprve = true;
try { poprve = !localStorage.os_uvod; } catch { /* soukromé okno */ }
// Tablet: jednou řekni, že na něj AutoEd není připravený. Telefon se sem nedostane, pošle ho pryč zarizeni.js.
const uvitej = () => { if (poprve) $('#navod').click(); else prikaz.focus(); };
let tabletVi = document.documentElement.dataset.zarizeni !== 'tablet'; try { tabletVi = tabletVi || !!localStorage.os_tablet; } catch { /* soukromé okno */ }
if (tabletVi) { if (poprve) uvitej(); } else { const d = $('#tablet'); d.onclose = () => { if (d.returnValue === 'ok') try { localStorage.os_tablet = '1'; } catch { /* soukromé okno */ } uvitej(); }; d.showModal(); }
nactiMoje(); if (OS.hlaseni && OS.hlaseni.nastav) OS.hlaseni.nastav({ stav: () => ({ prvku: V.model.prvky.length, listu: V.listy ? V.listy.length : 0 }) }); window.OSapp = { get lekce() { return lekce; }, get stopa() { return stopa.slice(); }, doky, predej, naPredani: null, pripoj: (d, h) => pripoj(d, h, d.vlastni), hlidej, otevriHandle, uloz, vlozMuj, upravBlok, konecBloku, get moje() { return mojeB; }, get dyn() { return dyn; }, get sledovane() { return sledovane; }, get horky() { return horky; }, get drzPsani() { return drzPsani; }, get ceka() { return ceka; }, get prehra() { return prehra && { zbyva: prehra.skryte.size, celkem: prehra.n, kurzor: prehra.kurzor }; }, get ramecek() { return ramecek; }, pohled: () => pohledy.get(L), kresli, zmena, prehraj, get cil() { return cil; }, get chyceny() { return chyceny; }, get V() { return V; }, get L() { return L; }, get vyber() { return vyber; }, spust, prejdi, otevriText, pripravTisk, naPx, ukazVse, zapis: () => OS.zapis(V), nastavMer };
})();
