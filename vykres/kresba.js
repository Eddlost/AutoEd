// Kreslení výkresu: jedna cesta pro obrazovku (canvas) i pro tisk (SVG).
(function () {
'use strict';
const { M, ACI, srafuj, ram, odsad, pulPasu, HYDRO } = OS, { abs, max, min, cos, sin, hypot, atan2 } = Math;

// ── písmo ──
const pismo = s => {
  const f = (s && (s.rodina || s.font) || 'arial').toLowerCase(), t = s && s.tucne ? '700 ' : '', k = s && s.kurziva || /ariali|italic/.test(f) ? 'italic ' : '';
  const r = /arialn|narrow/.test(f) ? '"Arial Narrow",Arial' : /isocp/.test(f) ? 'ISOCPEUR,"Arial Narrow",Arial' : /opensans|open sans/.test(f) ? '"Open Sans",Arial' : /calibri/.test(f) ? 'Calibri,Arial' : /times/.test(f) ? '"Times New Roman",serif' : 'Arial,Helvetica'; return [k + t, r + ',sans-serif'];
};
const mer = document.createElement('canvas').getContext('2d'), sirky = new Map(), VERZALKA = .716;
OS.Vykres.sirka = (t, v, s) => { const [a, r] = pismo(s), k = a + r + '|' + t; let w = sirky.get(k); if (w === undefined) { mer.font = `${a}100px ${r}`; w = mer.measureText(t).width / 100 / VERZALKA; if (sirky.size > 50000) sirky.clear(); sirky.set(k, w); } return w * v * (s && s.sirka || 1); };
const zalom = (v, e) => { // řádky odstavce v šířce sl
  const r = String(e.s).split('\n'); if (!e.sl) return r; const st = v.styly.get(e.styl), o = [];
  for (const l of r) { let z = ''; for (const w of l.split(' ')) { const q = z ? z + ' ' + w : w; if (z && OS.Vykres.sirka(q, e.v, st) > e.sl * 1.001) { o.push(z); z = w; } else z = q; } o.push(z); } return o;
};
OS.Vykres.prototype.radky = function (e) { return zalom(this, e); };

// ── barvy ──
const CITELNE = { 2: '#b39500', 3: '#0b9a2d', 4: '#008fa3', 9: '#9aa0a6' }, jas = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; }, NA_TMAVEM = { 0: '#f2f4f5', 7: '#f2f4f5', 5: '#5c7cff', 8: '#8d959c' }, cerno = h => { const n = parseInt(h.slice(1), 16), r = [n >> 16, n >> 8 & 255, n & 255]; if (Math.max(...r) - Math.min(...r) < 9) return h; const j = jas(h); return j < .44 ? '#000000' : '#' + Math.round(j * 255).toString(16).padStart(2, '0').repeat(3); }, barvaCss = (b, cb, tma) => tma ? typeof b === 'string' ? (b.length === 7 && jas(b) < .22 ? '#dfe4e8' : b) : NA_TMAVEM[b] || (jas(ACI[b] || '#ffffff') < .12 ? '#8d959c' : ACI[b] || '#f2f4f5') : typeof b === 'string' ? cb ? cerno(b) : b : cb ? { 8: '#808080', 9: '#a0a0a0' }[b] || '#000' : CITELNE[b] || ACI[b] || '#000';

// Rastr v podkladu: adresa s daty se složí jednou, po načtení si obrazovka řekne o nové kreslení (OS.poObrazku)
const adresa = d => { if (!d.url) { let s = ''; for (let i = 0; i < d.data.length; i += 32768) s += String.fromCharCode(...d.data.subarray(i, i + 32768)); Object.defineProperty(d, 'url', { value: `data:${d.typ};base64,${btoa(s)}`, enumerable: false }); } return d.url; };
const obrazek = d => { if (!d.img) { const i = new Image(); Object.defineProperty(d, 'img', { value: i, enumerable: false }); i.onload = () => OS.poObrazku && OS.poObrazku(); i.src = adresa(d); } return d.img; };
// Na tmavé ploše se sken obrátí: bílý papír zmizí a kresba je světlá, jinak by na něm nebyly vidět bílé čáry výkresu. Tisk a světlá plocha ukazují originál
const negativ = (d, i) => { if (!d.neg) { const c = document.createElement('canvas'), k = min(1, 6000 / max(i.naturalWidth, i.naturalHeight)), x = c.getContext('2d'); c.width = max(1, i.naturalWidth * k); c.height = max(1, i.naturalHeight * k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); x.globalCompositeOperation = 'difference'; x.fillRect(0, 0, c.width, c.height); Object.defineProperty(d, 'neg', { value: c, enumerable: false }); } return d.neg; };

// ── pera ──
class Platno { // canvas
  constructor(x) { this.x = x; this.d = new Map(); }
  cara(k, b, uz) { let p = this.d.get(k); if (!p) this.d.set(k, p = new Path2D()); p.moveTo(b[0][0], b[0][1]); for (let i = 1; i < b.length; i++) p.lineTo(b[i][0], b[i][1]); if (uz) p.closePath(); }
  ven() { const x = this.x; for (const [k, p] of this.d) { const [b, w, c] = k.split('|'); x.strokeStyle = b; x.lineWidth = +w; x.setLineDash(c ? c.split(' ').map(Number) : []); x.stroke(p); } this.d.clear(); x.setLineDash([]); }
  plocha(hr, b, a) { this.ven(); const x = this.x; x.beginPath(); for (const h of hr) { h.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); } x.globalAlpha = a || 1; x.fillStyle = b; x.fill('evenodd'); x.globalAlpha = 1; }
  text(t, p, v, u, sx, b, st) { const x = this.x, [a, r] = pismo(st); x.save(); x.translate(p[0], p[1]); x.rotate(-u); if (sx !== 1) x.scale(sx, 1); x.font = `${a}${v / VERZALKA}px ${r}`; x.fillStyle = b; x.fillText(t, 0, 0); x.restore(); }
  obraz(d, [a, b, c], tma) { const i = obrazek(d), x = this.x; this.ven(); if (!i.complete || !i.naturalWidth) return; x.save(); if (tma) { x.globalAlpha = .75; x.globalCompositeOperation = 'screen'; } x.transform(b[0] - a[0], b[1] - a[1], a[0] - c[0], a[1] - c[1], c[0], c[1]); x.drawImage(tma ? negativ(d, i) : i, 0, 0, 1, 1); x.restore(); }
  orez(b) { this.ven(); const x = this.x; x.save(); x.beginPath(); b.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.clip(); } zrus() { this.ven(); this.x.restore(); }
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), c3 = n => +n.toFixed(3);
class Svg { // tisk, jednotka = mm na papíře
  constructor() { this.o = []; this.d = new Map(); this.n = 0; }
  bod(b, uz) { return 'M' + b.map(p => c3(p[0]) + ' ' + c3(p[1])).join('L') + (uz ? 'Z' : ''); }
  cara(k, b, uz) { const q = this.bod(b, uz); this.d.has(k) ? this.d.get(k).push(q) : this.d.set(k, [q]); }
  ven() { for (const [k, p] of this.d) { const [b, w, c] = k.split('|'); this.o.push(`<path d="${p.join('')}" fill="none" stroke="${b}" stroke-width="${w}"${c ? ` stroke-dasharray="${c}"` : ''}/>`); } this.d.clear(); }
  plocha(hr, b, a) { this.ven(); this.o.push(`<path d="${hr.map(h => this.bod(h, true)).join('')}" fill="${b}" fill-rule="evenodd"${a && a < 1 ? ` fill-opacity="${a}"` : ''}/>`); }
  text(t, p, v, u, sx, b, st) { const [a, r] = pismo(st); this.o.push(`<text transform="translate(${c3(p[0])} ${c3(p[1])}) rotate(${c3(-u * 180 / Math.PI)})${sx !== 1 ? ` scale(${c3(sx)} 1)` : ''}" font-size="${c3(v / VERZALKA)}" font-family='${r}'${/700/.test(a) ? ' font-weight="700"' : ''}${/italic/.test(a) ? ' font-style="italic"' : ''} fill="${b}" xml:space="preserve">${esc(t)}</text>`); }
  obraz(d, [a, b, c]) { this.ven(); this.o.push(`<image width="1" height="1" preserveAspectRatio="none" transform="matrix(${[b[0] - a[0], b[1] - a[1], a[0] - c[0], a[1] - c[1], c[0], c[1]].map(n => +n.toFixed(5)).join(' ')})" href="${adresa(d)}"/>`); }
  orez(b) { this.ven(); const id = 'o' + Svg.id++; this.o.push(`<clipPath id="${id}"><path d="${this.bod(b, true)}"/></clipPath><g clip-path="url(#${id})">`); } zrus() { this.ven(); this.o.push('</g>'); }
}
Svg.id = 1;

// Text vložený v typu čáry (PLYN, HV…): po každé periodě vzoru se napíše podél čáry. Na čáře vedené zprava doleva se otočí, ať není vzhůru nohama. S = jednotek výkresu na jednotku vzoru
const textyCary = (b, uz, T, S) => { const o = [], per = T.vzor.reduce((a, q) => a + Math.abs(q.d), 0) * S, P = uz ? [...b, b[0]] : b; if (!(per > 0)) return o; let pred = 0; const kde = []; for (const q of T.vzor) { pred += Math.abs(q.d) * S; if (q.text || q.znak && (OS.TVARY || new Map()).has(q.znak)) kde.push([pred, q]); } let zac = 0;
  for (let i = 0; i < P.length - 1 && o.length < 4000; i++) { const a = P[i], c = P[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 1e-9) continue; const u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
    for (const [od, q] of kde) for (let n = Math.ceil((zac - od) / per); od + n * per < zac + l && o.length < 4000; n++) { const x = od + n * per - zac + (q.x || 0) * S, y = (q.y || 0) * S; if (q.znak) { const m = (q.s || 1) * S, co = Math.cos(q.r || 0), si = Math.sin(q.r || 0), P0 = [a[0] + u[0] * x - u[1] * y, a[1] + u[1] * x + u[0] * y]; o.push({ znak: OS.TVARY.get(q.znak).map(c => c.map(([X, Y]) => { const X1 = (X * co - Y * si) * m, Y1 = (X * si + Y * co) * m; return [P0[0] + u[0] * X1 - u[1] * Y1, P0[1] + u[1] * X1 + u[0] * Y1]; })), v: 90 * m }); continue; } const v = (q.s || 1) * S, p = [a[0] + u[0] * x - u[1] * y, a[1] + u[1] * x + u[0] * y], obr = u[0] < -1e-9 || Math.abs(u[0]) <= 1e-9 && u[1] < 0, w = obr ? OS.Vykres.sirka(q.text, v) : 0; o.push(obr ? { t: q.text, p: [p[0] + u[0] * w - u[1] * v, p[1] + u[1] * w + u[0] * v], u: [-u[0], -u[1]], v } : { t: q.text, p, u, v }); } zac += l; } return o; };
// Vlnovka izolace: celá tloušťka T, rozteč .4 T
const vlna = (b, uz, T) => {
  const v = [], P = T * .4, r = P * .48;
  const bod = (x, y, a, q) => [a[0] + q[0] * x - q[1] * y, a[1] + q[1] * x + q[0] * y];
  for (let i = 0; i < b.length - (uz ? 0 : 1); i++) {
    const a = b[i], c = b[(i + 1) % b.length], L = hypot(c[0] - a[0], c[1] - a[1]); if (!L) continue; const q = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], o = [], n = max(1, Math.round(L / P)), p = L / n; if (n > 4000) return [b];
    for (let k = 0; k < n; k++) for (const [x0, s] of [[p * (k + .25), 1], [p * (k + .75), -1]]) for (let j = 0; j <= 12; j++) { const t = Math.PI * (1.15 - 1.3 * j / 12); o.push(bod(min(L, max(0, x0 + r * cos(t))), s * (T / 2 - r + r * sin(t)), a, q)); }
    v.push(o);
  }
  return v;
};

// Vzor čáry se přizpůsobí délce, aby čára začínala i končila celou čárkou a rohy byly plné. d = [čárka, mezera, čárka, mezera…] v cíli, tecka = délka tečky, ta se nemění.
// Vrátí kusy [body, vzor]: lomená čára se dělí v ostrých rozích, oblouk rozložený na úsečky zůstane celý. null = nejde (hladká uzavřená čára).
const srovnejVzor = (b, uz, d, tecka) => {
  const P = uz ? [...b, b[0]] : b, per = d.reduce((a, x) => a + x, 0), D = d[0], teckou = d.reduce((a, x, i) => a + (!(i & 1) && x === tecka ? x : 0), 0), delka = q => { let l = 0; for (let i = 1; i < q.length; i++) l += hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return l; };
  const roh = (a, p, c) => { const x = p[0] - a[0], y = p[1] - a[1], u = c[0] - p[0], w = c[1] - p[1]; return x * u + y * w < .94 * hypot(x, y) * hypot(u, w); }; // zlom o víc než 20°
  let kusy = [[P[0]]]; for (let i = 1; i < P.length; i++) { kusy[kusy.length - 1].push(P[i]); if (i < P.length - 1 && roh(P[i - 1], P[i], P[i + 1])) kusy.push([P[i]]); }
  if (kusy.length > 1 && kusy.some(q => delka(q) < D + per / 2)) { if (uz) return null; kusy = [P]; } // drobně lomená čára (vrstevnice): vzor jde přes rohy, jinak by byla skoro plná
  if (uz && kusy.length === 1) return null;
  return kusy.map(q => { const l = delka(q), n = Math.round((l - D) / per); if (n < 1) return [q, null]; const s = (l - n * teckou) / (n * (per - teckou) + D); return [q, d.map((x, i) => !(i & 1) && x === tecka ? x : x * s)]; }); // kratší než čárka a půl vzoru = plná
};

// Nakresli prvky. m = matice do cíle (px nebo mm), tlk = kolik cílových jednotek je 1 mm čáry, okno = [x0,y0,x1,y1] v cíli
const kresli = (v, prvky, pero, m, o) => {
  const k = hypot(m[0], m[1]), tisk = !!o.tisk, f = p => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]], nejt = tisk ? .05 : .7, W = o.okno, lts0 = v.ltscale * (o.lts || 1);
  const det = m[0] * m[3] - m[1] * m[2], zp = (x, y) => [(m[3] * (x - m[4]) - m[2] * (y - m[5])) / det, (-m[1] * (x - m[4]) + m[0] * (y - m[5])) / det], V = ram([zp(W[0], W[1]), zp(W[2], W[1]), zp(W[2], W[3]), zp(W[0], W[3])]), rez = max(V[2] - V[0], V[3] - V[1]) * 6;
  let tf = 1; const tl = t => { const w = o.tloustky === false ? nejt : max(nejt, (t || .13) * o.tlk * tf); return tisk ? +w.toFixed(3) : Math.round((w + (o.pridej || 0)) * 4) / 4; };
  for (const e of prvky) {
    const h = v.hladina(e.hl); if (e.skryty || h.zmraz && !h.vid || !h.vid && e.t !== 'blok' || tisk && !h.tisk && e.t !== 'blok' || o.zmraz && o.zmraz.has(e.hl)) continue;
    if (o.vynech && o.vynech.has(e)) continue;
    const r = v.rozloz(e), q = r.o, lts = o.ltsE ? v.ltscale * o.ltsE(q, e) : lts0; tf = o.ltsE && lts0 ? lts / lts0 : 1; if (q[2] < V[0] || q[0] > V[2] || q[3] < V[1] || q[1] > V[3]) continue;
    if (!tisk && max(q[2] - q[0], q[3] - q[1]) * k < .6) continue;
    for (const g of r.g) {
      if (tisk && !g.vz.h.tisk || o.zmraz && o.zmraz.has(g.vz.h.nazev)) continue; const b = o.barva || barvaCss(g.vz.barva, o.cb, o.tma);
      if (g.k === 'cara') {
        if (e.t === 'vyrez' && tisk) continue;
        const w = g.w ? max(nejt, g.w * k) : tl(g.vz.tl), T = v.typy.get(g.vz.typ); let c = '';
        if (T && T.vzor.length) {
          const s = lts * g.mt * k, tecka = max(w * .6, .01), z = T.vzor.reduce((a, q) => a + abs(q.d), 0) * s;
          if (T.vzor.some(q => q.tvar === 134)) { const t = 2 * pulPasu(T, lts, g.mt); if (t * k > (tisk ? .8 : 3)) { for (const l of vlna(g.b, g.uz, t)) pero.cara(`${b}|${w}|`, l.map(f)); continue; } }
          else if (z > (tisk ? .3 : 3)) { const d = []; for (const q of T.vzor) { const l = abs(q.d) * s; (q.d >= 0) === !(d.length & 1) ? d.push(q.d === 0 ? tecka : l) : d.length ? d[d.length - 1] += l : d.push(.001, l); } if (d.length & 1) d.push(.001); c = d.map(x => x.toFixed(2)).join(' ');
            if (T.vzor[0].d > 0 && d.length > 1 && !T.vzor.some(q => q.text || q.znak || q.tvar) && !HYDRO.test(T.nazev) && !(!tisk && max(q[2] - q[0], q[3] - q[1]) > rez)) { const S = srovnejVzor(g.b.map(f), g.uz, d, tecka); if (S) { for (const [b1, d1] of S) pero.cara(`${b}|${w}|${d1 ? d1.map(x => x.toFixed(3)).join(' ') : ''}`, b1); continue; } } }
        }
        if (T && HYDRO.test(T.nazev)) { const d = pulPasu(T, lts, g.mt), D = abs((T.vzor[0] || { d: 5 }).d) * lts * g.mt, G = abs((T.vzor[1] || { d: -5 }).d) * lts * g.mt; // šířka 1 mm papíru, obdélník a mezera podle vzoru typu čáry
          if (d * k > (tisk ? .15 : 1.2) && D > 0) { const t = tl(Math.min(.13, g.vz.tl)), P = g.uz ? [...g.b, g.b[0]] : g.b, hr = [], per = D + G, E = per * 1e-6; for (const z of [d, -d]) pero.cara(`${b}|${t}|`, odsad(g.b, g.uz, z).map(f), g.uz);
            let poz = 0, kus = null; const konec = () => { if (kus && kus.length > 1) hr.push([...odsad(kus, false, d), ...odsad(kus, false, -d).reverse()].map(f)); kus = null; }; // jeden obdélník = jedna plocha, i když jde přes roh nebo po oblouku
            for (let i = 0; i < P.length - 1 && hr.length < 20000; i++) { const a = P[i], c = P[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 1e-9) continue; const u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; let x = 0; while (x < l - 1e-9 && hr.length < 20000) { let m = poz % per; if (per - m < E) m = 0; const plny = m < D - E, krok = Math.min(l - x, (plny ? D : per) - m); /* zbytek po zaokrouhlení by dal krok, který x už nezvětší */ if (plny) { if (!kus) kus = [[a[0] + u[0] * x, a[1] + u[1] * x]]; kus.push([a[0] + u[0] * (x + krok), a[1] + u[1] * (x + krok)]); if (m + krok >= D - E) konec(); } else konec(); x += krok; poz += krok; } } konec();
            for (const h of hr) pero.plocha([h], b); continue; } }
        let B = g.b; if (!tisk && (q[2] - q[0] > rez || q[3] - q[1] > rez) && B.length === 2) B = orezUsecku(B[0], B[1], V) || B; // obří čáry: ořez, ať se nekreslí mimo
        pero.cara(`${b}|${w}|${c}`, B.map(f), g.uz);
        if (T && c && T.vzor.some(q => q.text || q.znak)) for (const x of textyCary(g.b, g.uz, T, lts * g.mt)) { if (x.v * k < (tisk ? .3 : 4)) break; if (x.znak) { for (const q of x.znak) pero.cara(`${b}|${w}|`, q.map(f)); continue; } const A = f(x.p), C = f([x.p[0] + x.u[0], x.p[1] + x.u[1]]); pero.text(x.t, A, x.v * k, atan2(-(C[1] - A[1]), C[0] - A[0]), 1, b); }
      } else if (o.pridej && (g.k === 'srafa' || g.k === 'plocha' || g.k === 'maska')) { for (const h of g.hr) pero.cara(`${b}|${o.pridej}|`, h.map(f), true);
      } else if (g.k === 'srafa') {
        const R = g.rady.map(r => abs(-sin(r[0]) * r[3] + cos(r[0]) * r[4]) * k), hust = min(...R); if (!tisk && hust < 1.1) { pero.plocha(g.hr.map(h => h.map(f)), b, .3); continue; } const pruh = !tisk && hust < 4 && b.length === 7 ? Math.round(255 * (.35 + .65 * (hust - 1.1) / 2.9)).toString(16).padStart(2, '0') : '';
        if (g.zdroj._u === undefined || g.zdroj._ur !== g.rady) { Object.defineProperty(g.zdroj, '_u', { value: srafuj(g.hr, g.rady), writable: true, configurable: true, enumerable: false }); Object.defineProperty(g.zdroj, '_ur', { value: g.rady, writable: true, configurable: true, enumerable: false }); }
        if (!g.zdroj._u) { pero.plocha(g.hr.map(h => h.map(f)), b, .18); continue; } const w = tl(g.vz.tl), K = `${b}${pruh}|${w}|`;
        for (const l of g.zdroj._u) { const a = f(l[0]), c = f(l[1]); if (max(a[0], c[0]) < W[0] || min(a[0], c[0]) > W[2] || max(a[1], c[1]) < W[1] || min(a[1], c[1]) > W[3]) continue; if (abs(a[0] - c[0]) + abs(a[1] - c[1]) < w * .6) c[0] += w * .6; pero.cara(K, [a, c]); }
      } else if (g.k === 'obraz') { if (!o.pridej) pero.obraz(g.data, g.b.map(f), o.tma); }
      else if (g.k === 'plocha') pero.plocha(g.hr.map(h => h.map(f)), b);
      else if (g.k === 'maska') { if (!o.pridej) pero.plocha(g.hr.map(h => h.map(f)), o.podklad || '#fff'); }
      else if (g.k === 'text') {
        const t = g.e, px = t.v * k; if (!tisk && px < 1.6) { if (px > .7) { const a = v.ramTextu(t).map(f); pero.cara(`${b}55|${max(.7, px * .5)}|`, [[(a[0][0] + a[3][0]) / 2, (a[0][1] + a[3][1]) / 2], [(a[1][0] + a[2][0]) / 2, (a[1][1] + a[2][1]) / 2]]); } continue; }
        const st0 = v.styly.get(t.styl), st = t.tucne ? { ...st0, tucne: true } : st0, sx = (t.sirka || 1) * (st && st.sirka || 1) * (st0 && t.sirka && st0.sirka !== 1 ? 1 / st0.sirka : 1), rad = v.radky(t), z = t.zar || 0, sv = t.svis || 0, n = rad.length, roz = t.v * 1.6667 * (t.rad || 1), vys = t.v + (n - 1) * roz, c = cos(t.uhel || 0), s = sin(t.uhel || 0);
        rad.forEach((l, i) => { if (!l) return; const w = OS.Vykres.sirka(l, t.v, st0) / (st0 && st0.sirka || 1) * sx, x = -w * z / 2, y = (sv === 3 ? -t.v : sv === 2 ? vys / 2 - t.v : sv === 1 ? vys - t.v : 0) - i * roz; pero.text(l, f([t.p[0] + c * x - s * y, t.p[1] + s * x + c * y]), px, atan2(-(m[1] * c + m[3] * s), m[0] * c + m[2] * s), sx, b, st); });
      }
    }
  }
};
const orezUsecku = (a, b, V) => { let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]], o = (V[2] - V[0]) * .5; for (const [p, q] of [[-d[0], a[0] - V[0] + o], [d[0], V[2] + o - a[0]], [-d[1], a[1] - V[1] + o], [d[1], V[3] + o - a[1]]]) { if (!p) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) t0 = max(t0, r); else t1 = min(t1, r); } return t0 < t1 ? [[a[0] + d[0] * t0, a[1] + d[1] * t0], [a[0] + d[0] * t1, a[1] + d[1] * t1]] : null; };
const maticeVyrezu = e => { const k = e.h / e.vm; return M.nasob(M.nasob(M.posun(e.s[0], e.s[1]), M.nasob(M.otoc(-(e.uhel || 0)), M.meritko(k))), M.posun(-e.stred[0], -e.stred[1])); }; // model → papír
const rohy = e => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [e.s[0] + i * e.w / 2, e.s[1] + j * e.h / 2]);
const kresliList = (v, l, pero, m, o) => {
  for (const e of l.prvky) if (e.t === 'vyrez') {
    const b = rohy(e).map(p => M.bod(m, p)), r = ram(b), W = [max(r[0], o.okno[0]), max(r[1], o.okno[1]), min(r[2], o.okno[2]), min(r[3], o.okno[3])]; if (W[0] >= W[2] || W[1] >= W[3]) continue;
    pero.orez(b); kresli(v, v.model.prvky, pero, M.nasob(m, maticeVyrezu(e)), { ...o, okno: W, zmraz: e.zmraz, lts: v.psltscale ? e.vm / e.h : 1, barva: o.barva && o.pridej ? o.barva : undefined }); pero.zrus();
  }
  kresli(v, l.prvky, pero, m, o); pero.ven();
};
const listSvg = (v, l, cb) => { const p = new Svg(), w = l.w, h = l.h; kresliList(v, l, p, [1, 0, 0, -1, -l.x, h + l.y], { tisk: true, tlk: 1, okno: [0, 0, w, h], cb }); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" stroke-linecap="round" stroke-linejoin="round">${p.o.join('')}</svg>`; };
Object.assign(OS, { Platno, kresli, kresliList, listSvg, maticeVyrezu, rohy, barvaCss, VERZALKA });
})();
