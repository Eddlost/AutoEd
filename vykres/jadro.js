// Výkres: data, geometrie, šrafy, kóty. Běží i bez prohlížeče.
// Prvek: {t, hl, barva?, tl?, typ?, mt?, …}. Souřadnice v jednotkách výkresu, úhly v radiánech, proti směru hodin.
//  cara {b:[[x,y,vyduti?]], uz, w?}   kruh {s,r}   oblouk {s,r,a0,a1}   text {p,v,s,uhel,zar,svis,sirka,styl}
//  srafa {hr:[[[x,y]]], vzor, rady:[[uhel,x,y,dx,dy,[carky]]]}   kota {a,b,p,uhel,v,text?,g?}   blok {nazev,p,sx,sy,uhel,at:[text]}
//  vyrez {s:[x,y],w,h,stred:[x,y],vm,uhel} (jen na listu; vm = výška výřezu v modelu)
(function (root) {
'use strict';
const PI = Math.PI, TAU = 2 * PI, EPS = 1e-9;
const { hypot, sin, cos, atan2, abs, min, max, floor, ceil, round, sqrt, tan } = Math;

// ── indexové barvy DXF (ACI) ──
const ACI = (() => {
  const c = ['#000000', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#000000', '#808080', '#c0c0c0'], V = [1, 1, .65, .65, .5, .5, .3, .3, .15, .15];
  const x = n => round(n * 255).toString(16).padStart(2, '0');
  for (let i = 10; i < 250; i++) {
    const h = (floor(i / 10) - 1) / 4, v = V[i % 10], s = i % 2 ? .5 : 1, k = n => { const q = (n + h) % 6; return v - v * s * max(0, min(q, 4 - q, 1)); };
    c[i] = '#' + x(k(5)) + x(k(3)) + x(k(1));
  }
  [51, 91, 132, 173, 214, 255].forEach((g, i) => { c[250 + i] = '#' + x(g / 255).repeat(3); });
  return c;
})();
const nejblizsiACI = x => { const s = q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)), a = s(x); let n = 7, m = 1 / 0; for (let i = 1; i < 256; i++) { const b = s(i === 7 ? '#ffffff' : ACI[i]), d = 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2; if (d < m) { m = d; n = i; } } return a.every(q => q < 24) ? 7 : n; }; // 7 je černá na papíře, bílá na tmavé ploše

// ── geometrie ──
const vzd = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
const oblouk = (s, r, a0, a1, kr) => { // body oblouku a0→a1 proti směru hodin
  let d = a1 - a0; while (d <= EPS) d += TAU; while (d > TAU + EPS) d -= TAU;
  const n = max(2, ceil(d / (kr || PI / 24))), v = [];
  for (let i = 0; i <= n; i++) v.push([s[0] + r * cos(a0 + d * i / n), s[1] + r * sin(a0 + d * i / n)]);
  return v;
};
const zVyduti = (a, b, k) => { // střed a poloměr oblouku z vydutí (bulge)
  const d = vzd(a, b), h = (1 - k * k) / (4 * k), s = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * h, (a[1] + b[1]) / 2 + (b[0] - a[0]) * h];
  return { s, r: d * (1 + k * k) / (4 * abs(k)), a0: atan2(a[1] - s[1], a[0] - s[0]), a1: atan2(b[1] - s[1], b[0] - s[0]) };
};
const narovnej = (b, uz) => {
  const v = [];
  for (let i = 0; i < b.length; i++) {
    v.push([b[i][0], b[i][1]]);
    const k = b[i][2], n = b[(i + 1) % b.length];
    if (k && (uz || i < b.length - 1) && vzd(b[i], n) > EPS) {
      const o = zVyduti(b[i], n, k), body = k > 0 ? oblouk(o.s, o.r, o.a0, o.a1) : oblouk(o.s, o.r, o.a1, o.a0).reverse();
      v.push(...body.slice(1, -1));
    }
  }
  return v;
};
const prusecik = (a, b, c, d, usecky = true) => {
  const x = b[0] - a[0], y = b[1] - a[1], u = d[0] - c[0], w = d[1] - c[1], j = x * w - y * u;
  if (!(abs(j) > EPS * (abs(x) + abs(y)) * (abs(u) + abs(w)))) return null; // rovnoběžné nebo nulová délka
  const t = ((c[0] - a[0]) * w - (c[1] - a[1]) * u) / j, s = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / j, e = 1e-7;
  if (usecky && (t < -e || t > 1 + e || s < -e || s > 1 + e)) return null;
  return Object.assign([a[0] + x * t, a[1] + y * t], { t, s });
};
const kolmice = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], q = x * x + y * y, t = q ? ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / q : 0; return Object.assign([a[0] + x * t, a[1] + y * t], { t }); };
const doUsecky = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], q = x * x + y * y, t = q ? max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / q)) : 0; return hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
const uvnitr = (p, hr) => { let v = false; for (const h of hr) for (let i = 0, j = h.length - 1; i < h.length; j = i++) if ((h[i][1] > p[1]) !== (h[j][1] > p[1]) && p[0] < (h[j][0] - h[i][0]) * (p[1] - h[i][1]) / (h[j][1] - h[i][1]) + h[i][0]) v = !v; return v; };
const plocha = b => { let s = 0; for (let i = 0, j = b.length - 1; i < b.length; j = i++) s += b[j][0] * b[i][1] - b[i][0] * b[j][1]; return s / 2; };
const ram = (b, o = [1 / 0, 1 / 0, -1 / 0, -1 / 0]) => { for (const p of b) { if (p[0] < o[0]) o[0] = p[0]; if (p[1] < o[1]) o[1] = p[1]; if (p[0] > o[2]) o[2] = p[0]; if (p[1] > o[3]) o[3] = p[1]; } return o; };

// ── matice [a,b,c,d,e,f]: x' = a·x + c·y + e, y' = b·x + d·y + f ──
const M = {
  posun: (x, y) => [1, 0, 0, 1, x, y],
  nasob: (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]],
  otoc: (u, s = [0, 0]) => { const c = cos(u), q = sin(u); return [c, q, -q, c, s[0] - c * s[0] + q * s[1], s[1] - q * s[0] - c * s[1]]; },
  meritko: (k, s = [0, 0]) => [k, 0, 0, k, s[0] - k * s[0], s[1] - k * s[1]],
  zrcadli: (a, b) => { const u = 2 * atan2(b[1] - a[1], b[0] - a[0]), c = cos(u), q = sin(u); return [c, q, q, -c, a[0] - c * a[0] - q * a[1], a[1] - q * a[0] + c * a[1]]; },
  bod: (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]],
};

// ── šrafy: řady rovnoběžek [úhel°, x, y, dx, dy, [čárky]] v milimetrech na papíře, dx podél čáry ──
// Oblázky: uzavřené mnohoúhelníky na čtvercové síti N × N polí o straně u (mm na papíře), opakují se po dlaždicích. Každá hrana je jedna řada čárek,
// proto vzor drží tvar v každém měřítku a kameny se nerozpadnou. Vrcholy jsou celá čísla, směr hrany je tedy soudělný s dlaždicí.
const oblazky = (u, N, kameny) => kameny.flatMap(k => k.map((A, i) => { const B = k[(i + 1) % k.length]; let a = B[0] - A[0], b = B[1] - A[1], g = 1; for (let d = max(abs(a), abs(b)); d > 1; d--) if (a % d === 0 && b % d === 0) { g = d; break; } a /= g; b /= g;
  const h = hypot(a, b); let p = 0, q = 0; hledej: for (p = -9; p <= 9; p++) for (q = -9; q <= 9; q++) if (a * q - b * p === 1) break hledej; // sousední řada: nejbližší bod mříže vedle přímky
  return [atan2(b, a) * 180 / PI, A[0] * u, A[1] * u, N * u * (a * p + b * q) / h, N * u / h, [g * h * u, -(N - g) * h * u]]; }));
const K = 45, VZORY = {
  'Plná výplň': null,
  'Železobeton': [[K, 0, 0, 0, 2.5, []], [K, 1, 0, 0, 2.5, []], [K, 2.3, 0, 1.2, 2.5, [1.6, -.9, 0, -.9]]],
  'Beton prostý': [[K, 0, 0, 0, 3, []], [K, 2.1, 0, 1, 3, [2, -1, 0, -1]]],
  'Zdivo': [[K, 0, 0, 0, 2, []], [K, 1, 0, 0, 2, []]],
  'Příčky': [[K, 0, 0, 0, 1.2, []]],
  'Izolace tuhá': [[60, 0, 0, 0, 1.8, []], [120, 0, 0, 0, 1.8, []]],
  'Zemina původní': [[K, 0, 0, 0, 6, []], [K, 1.1, 0, 0, 6, []], [K, 2.2, 0, 0, 6, []]],
  'Násyp': [[K, 0, 0, 3, 3, [3, -3]], [135, 0, 0, 3, 3, [3, -3]]],
  'Štěrk': oblazky(.7, 12, [[[1, 1], [3, 0], [5, 1], [6, 3], [4, 4], [2, 4], [1, 3]], [[7, 1], [9, 0], [11, 2], [10, 4], [8, 4], [7, 3]], [[1, 6], [3, 5], [6, 6], [6, 8], [4, 9], [2, 8]], [[8, 6], [10, 5], [11, 6], [11, 8], [10, 9], [8, 8]], [[5, 10], [7, 10], [7, 11], [6, 12], [5, 11]], [[10, 10], [12, 10], [13, 11], [12, 12], [10, 11]]]),
  'Dřevo': [[0, 0, 0, 0, 1, []], [0, 0, .4, 2, 3, [5, -2]]],
  'Dlažba': [[0, 0, 0, 0, 2.5, []], [90, 0, 0, 0, 2.5, []]],
  'Tráva': [[90, 0, 0, 2.7, 2.1, [.9, -5]], [65, .3, 0, 2.7, 2.6, [.7, -5.4]], [115, -.3, 0, 2.7, 2.6, [.7, -5.4]]],
  'Voda': [[0, 0, 0, 3, 1.5, [6, -2, 2, -2]]],
};
const radyVzoru = (nazev, k, p = [0, 0]) => (VZORY[nazev] || []).map(([u, x, y, dx, dy, c]) => { // k = jednotek výkresu na 1 mm papíru
  const r = u * PI / 180, q = cos(r), s = sin(r);
  return [r, p[0] + x * k, p[1] + y * k, (dx * q - dy * s) * k, (dx * s + dy * q) * k, c.map(d => d * k)];
});
// Úsečky šrafy oříznuté do hranic (sudá-lichá). strop = nejvyšší počet úseček, pak vrátí null.
const srafuj = (hr, rady, strop = 40000) => {
  const v = [], o = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; hr.forEach(h => ram(h, o));
  for (const [u, x0, y0, dx, dy, carky] of rady) {
    const c = cos(u), s = sin(u), kolmo = -s * dx + c * dy, podel = c * dx + s * dy; if (abs(kolmo) < EPS) continue;
    const L = hr.map(h => h.map(p => { const x = p[0] - x0, y = p[1] - y0; return [c * x + s * y, (-s * x + c * y) / kolmo]; }));
    let n0 = 1 / 0, n1 = -1 / 0; for (const h of L) for (const p of h) { n0 = min(n0, p[1]); n1 = max(n1, p[1]); }
    n0 = ceil(n0 - 1e-7); n1 = floor(n1 + 1e-7); if (n1 - n0 > strop) return null;
    const rez = new Map();
    for (const h of L) for (let i = 0, j = h.length - 1; i < h.length; j = i++) {
      const a = h[j], b = h[i], lo = min(a[1], b[1]), hi = max(a[1], b[1]);
      for (let n = ceil(lo); n < hi; n++) { const t = a[0] + (b[0] - a[0]) * (n - a[1]) / (b[1] - a[1]); rez.has(n) ? rez.get(n).push(t) : rez.set(n, [t]); }
    }
    const delka = carky.reduce((q, d) => q + abs(d), 0);
    for (const [n, t] of rez) {
      t.sort((a, b) => a - b); const bx = x0 - s * n * kolmo, by = y0 + c * n * kolmo, usek = (p, q) => v.push([[bx + c * p, by + s * p], [bx + c * q, by + s * q]]);
      for (let i = 0; i + 1 < t.length; i += 2) {
        if (t[i + 1] - t[i] < EPS) continue;
        if (!delka) { usek(t[i], t[i + 1]); continue; }
        let q = n * podel + floor((t[i] - n * podel) / delka) * delka, kolik = 0;
        while (q < t[i + 1] && kolik++ < strop) for (const d of carky) { const e = q + abs(d); if (d >= 0) { const l = max(q, t[i]), r = min(e, t[i + 1]); if (r >= l) usek(l, r); } q = e; }
        if (v.length > strop) return null;
      }
      if (v.length > strop) return null;
    }
  }
  return v;
};
// Pás: čára typu Hydroizolace nebo izolace vlnovkou (tvar 134) se kreslí do šířky. Vrací polovinu šířky, 0 = čára není pás.
// lts = ltscale × měřítko popisů v místě prvku (stejně jako při kreslení), mt = měřítko typu čáry u prvku
const HYDRO = /^hydroizolace$/i;
const pulPasu = (T, lts, mt = 1) => { if (!T) return 0; const q = T.vzor.find(x => x.tvar === 134); if (q) return (q.s || 2.54) * 5 * lts * mt; return HYDRO.test(T.nazev) ? .5 * lts * mt : 0; };
// Rovnoběžná lomená čára ve vzdálenosti d vlevo (d < 0 vpravo), rohy na pokos
const odsad = (b, uz, d) => { const n = b.length, N = []; for (let i = 0; i < n - (uz ? 0 : 1); i++) { const a = b[i], c = b[(i + 1) % n], l = hypot(c[0] - a[0], c[1] - a[1]) || 1; N.push([-(c[1] - a[1]) / l, (c[0] - a[0]) / l]); } if (!N.length) return b;
  return b.map((p, i) => { const u = N[uz ? (i + N.length - 1) % N.length : max(0, i - 1)], w = N[uz ? i % N.length : min(N.length - 1, i)], m = [u[0] + w[0], u[1] + w[1]], q = m[0] * u[0] + m[1] * u[1]; return q < .2 ? [p[0] + w[0] * d, p[1] + w[1] * d] : [p[0] + m[0] * d / q, p[1] + m[1] * d / q]; }); };
// Úsečky v mřížce: blizke(i) vrátí čísla úseček, které mohou úsečku i protnout, vzestupně. Bez ní by se porovnávala každá s každou.
const mrizka = (usecky, R, o, tol) => {
  const n = max(1, min(256, Math.ceil(Math.sqrt(usecky.length)))), dx = (o[2] - o[0]) / n || 1, dy = (o[3] - o[1]) / n || 1, X = x => max(0, min(n - 1, Math.floor((x - o[0]) / dx))), Y = y => max(0, min(n - 1, Math.floor((y - o[1]) / dy)));
  const pole = new Map(), bunky = usecky.map((u, i) => { // šikmá úsečka zabere jen buňky, kterými prochází, ne celý svůj rám
    const [a, b] = u[0][0] <= u[1][0] ? u : [u[1], u[0]], sikmo = b[0] - a[0] > tol, k = sikmo ? (b[1] - a[1]) / (b[0] - a[0]) : 0, B = [], x0 = X(R[i][0] - tol), x1 = X(R[i][2] + tol);
    for (let x = x0; x <= x1; x++) {
      let d = R[i][1], h = R[i][3]; if (sikmo && x1 > x0) { const p = a[1] + k * (max(a[0], o[0] + x * dx - tol) - a[0]), q = a[1] + k * (min(b[0], o[0] + (x + 1) * dx + tol) - a[0]); d = max(d, min(p, q)); h = min(h, max(p, q)); }
      for (let y = Y(d - tol), y1 = Y(h + tol); y <= y1; y++) { const c = x * n + y; B.push(c); const v = pole.get(c); if (v) v.push(i); else pole.set(c, [i]); }
    }
    return B; });
  const videt = new Int32Array(usecky.length).fill(-1);
  return i => { const v = []; for (const c of bunky[i]) for (const j of pole.get(c)) if (videt[j] !== i) { videt[j] = i; v.push(j); } return v.sort((a, b) => a - b); };
};
// Najdi uzavřenou oblast kolem bodu: projde síť úseček po levé ruce. usecky = [[a,b]]
const oblast = (p, usecky) => {
  const body = [], klic = new Map(), o = ram(usecky.flat()), tol = max(o[2] - o[0], o[3] - o[1], 1e-6) * 1e-7, id = q => {
    const g = round((q[0] - o[0]) / tol / 4) * 2 ** 26 + round((q[1] - o[1]) / tol / 4); // klíč je číslo, text by při šrafování brzdil
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const n = klic.get(g + i * 2 ** 26 + j); if (n !== undefined && vzd(body[n], q) < tol * 4) return n; }
    klic.set(g, body.push([q[0], q[1]]) - 1); return body.length - 1;
  };
  const sousedi = [], hrana = (a, b) => { if (a === b) return; (sousedi[a] = sousedi[a] || new Set()).add(b); (sousedi[b] = sousedi[b] || new Set()).add(a); };
  const R = usecky.map(u => ram(u)), blizke = mrizka(usecky, R, o, tol);
  usecky.forEach((u, i) => {
    const rez = [[0, u[0]], [1, u[1]]], d = vzd(u[0], u[1]); if (d < tol) return;
    blizke(i).forEach(j => { const w = usecky[j];
      if (i === j || R[i][0] > R[j][2] + tol || R[j][0] > R[i][2] + tol || R[i][1] > R[j][3] + tol || R[j][1] > R[i][3] + tol) return;
      const q = prusecik(u[0], u[1], w[0], w[1], false), dw = vzd(w[0], w[1]);
      if (q) { if (q.t > -tol / d && q.t < 1 + tol / d && q.s > -tol / dw && q.s < 1 + tol / dw) rez.push([q.t, q]); }
      else for (const k of w) { const z = kolmice(k, u[0], u[1]); if (vzd(z, k) < tol && z.t > 0 && z.t < 1) rez.push([z.t, k]); }
    });
    rez.sort((a, b) => a[0] - b[0]); for (let k = 1; k < rez.length; k++) hrana(id(rez[k - 1][1]), id(rez[k][1]));
  });
  const smycka = (a, b, prosle) => { // projdi stěnu vlevo od hrany a→b
    const v = [a]; let x = a, y = b, n = 0;
    do {
      if (prosle) prosle.add(x * body.length + y); v.push(y); const z = atan2(body[x][1] - body[y][1], body[x][0] - body[y][0]); let nej = -1, uh = 1 / 0;
      for (const s of sousedi[y]) { let d = z - atan2(body[s][1] - body[y][1], body[s][0] - body[y][0]); while (d <= EPS) d += TAU; if (s === x) d = TAU; if (d < uh) { uh = d; nej = s; } }
      x = y; y = nej; if (++n > 20000) return null;
    } while (x !== a || y !== b);
    v.pop(); return v.map(i => body[i]);
  };
  const hrany = []; sousedi.forEach((s, a) => s && s.forEach(b => { if (a < b) hrany.push([a, b]); }));
  const pres = hrany.map(([a, b]) => { const A = body[a], B = body[b]; if ((A[1] > p[1]) === (B[1] > p[1])) return null; const x = A[0] + (B[0] - A[0]) * (p[1] - A[1]) / (B[1] - A[1]); return x > p[0] ? { x, a, b } : null; }).filter(Boolean).sort((a, b) => a.x - b.x);
  const prosle = new Set(); // hrany stěn, které bod neobsahují: další hrana téže stěny se už neprochází
  for (const h of pres) {
    const [a, b] = body[h.a][1] < body[h.b][1] ? [h.a, h.b] : [h.b, h.a]; if (prosle.has(a * body.length + b)) continue; const s = smycka(a, b, prosle);
    if (s && plocha(s) > 0 && uvnitr(p, [s])) { // vnitřní díry: zbylé obrysy uvnitř oblasti
      const diry = [], hotovo = new Set(), vnejsi = new Set(s.map(q => id(q)));
      for (const [c, d] of hrany) for (const [e, f] of [[c, d], [d, c]]) {
        if (hotovo.has(e + '>' + f) || vnejsi.has(e) || !uvnitr(body[e], [s])) continue;
        const z = smycka(e, f); if (!z) continue; z.forEach((q, i) => hotovo.add(id(q) + '>' + id(z[(i + 1) % z.length])));
        if (plocha(z) < -EPS) diry.push(z);
      }
      return [s, ...diry.filter(z => !uvnitr(p, [z]))];
    }
  }
  return null;
};

// Hladká křivka přes zadané body (Catmull-Rom) → řídicí body kubických Bézierů [P0, C, C, P1, C, C, P2…]
const bezier = (b, uz) => { const n = b.length, B = i => uz ? b[(i + n) % n] : b[max(0, min(n - 1, i))], o = [B(0).slice(0, 2)]; for (let i = 0; i < (uz ? n : n - 1); i++) { const [a, p, q, c] = [B(i - 1), B(i), B(i + 1), B(i + 2)], l = vzd(p, q), m = (x, y, z) => { const d1 = vzd(x, y), d2 = vzd(y, z); return d1 < EPS || d2 < EPS ? [(z[0] - x[0]) / 2 * (d1 < EPS || d2 < EPS ? 1 : 1) / max(l, EPS), (z[1] - x[1]) / 2 / max(l, EPS)] : [0, 1].map(k => ((y[k] - x[k]) / d1 * d2 + (z[k] - y[k]) / d2 * d1) / (d1 + d2)); }, t = m(a, p, q), u = m(p, q, c); o.push([p[0] + t[0] * l / 3, p[1] + t[1] * l / 3], [q[0] - u[0] * l / 3, q[1] - u[1] * l / 3], q.slice(0, 2)); } return o; };
const hladka = (b, uz, N = 14) => { if (b.length < 3) return b.map(q => [q[0], q[1]]); const c = bezier(b, uz), o = [c[0]]; for (let i = 0; i + 3 < c.length; i += 3) for (let k = 1; k <= N; k++) { const t = k / N, s = 1 - t; o.push([0, 1].map(j => s * s * s * c[i][j] + 3 * s * s * t * c[i + 1][j] + 3 * s * t * t * c[i + 2][j] + t * t * t * c[i + 3][j])); } if (uz) o.pop(); return o; };

// ── prvky ──
// Výška bodu čáry v jednotkách výkresu. Skloněná čára si pamatuje původní body (vz3), takže po zkrácení i prodloužení se výška dopočítá.
const vyskaBodu = (e, i) => {
  if (e.ev !== undefined) return e.ev; const z = e.vz3; if (!z) return undefined; const p = e.b[i], n = z.find(q => hypot(q[0] - p[0], q[1] - p[1]) < 1e-6); if (n) return n[2];
  if (z.length === 2) { const [a, b] = z, d = [b[0] - a[0], b[1] - a[1]], l = d[0] * d[0] + d[1] * d[1]; if (l && Math.abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) < 1e-6 * l) return a[2] + (b[2] - a[2]) * ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l; }
  return e.b.length === z.length ? z[i][2] : undefined; // posunutá nebo otočená
};
const kopie = e => { const n = { ...e }; delete n._; delete n.z; for (const k of ['b', 's', 'p', 'a', 'hr', 'rady', 'at', 'stred', 'g']) if (Array.isArray(n[k])) n[k] = JSON.parse(JSON.stringify(n[k], (q, w) => q === '_' || q === 'z' ? undefined : w)); if (e.t === 'kota') { n.b = [...e.b]; if (e.tp) n.tp = [...e.tp]; if (e.z) n.zr = e.z; } return n; };
const preved = (e, m) => { // prvek po transformaci, vždy nový
  const n = kopie(e), f = p => M.bod(m, p), k = hypot(m[0], m[1]), det = m[0] * m[3] - m[1] * m[2], zrc = det < 0, u = atan2(m[1], m[0]), uh = a => zrc ? u - a : u + a;
  switch (e.t) {
    case 'krivka': case 'obraz': n.b = e.b.map(f); break;
    case 'cara': n.b = e.b.map(q => q[2] ? [...f(q), zrc ? -q[2] : q[2]] : f(q)); if (e.w) n.w = e.w * k; break;
    case 'kruh': n.s = f(e.s); n.r = e.r * k; break;
    case 'oblouk': n.s = f(e.s); n.r = e.r * k; n.a0 = uh(zrc ? e.a1 : e.a0); n.a1 = uh(zrc ? e.a0 : e.a1); break;
    case 'text': n.p = f(e.p); n.v = e.v * k; if (e.sl) n.sl = e.sl * k; // text se nezrcadlí, zůstává čitelný
      n.uhel = uh(e.uhel || 0); if (zrc) { if (cos(n.uhel) * cos(e.uhel || 0) + sin(n.uhel) * sin(e.uhel || 0) < -.01) n.uhel += PI; const h = [cos(e.uhel || 0), sin(e.uhel || 0)], H = [m[0] * h[0] + m[2] * h[1], m[1] * h[0] + m[3] * h[1]]; if (H[0] * cos(n.uhel) + H[1] * sin(n.uhel) < 0) n.zar = 2 - (e.zar || 0); } break;
    case 'srafa': n.hr = e.hr.map(h => h.map(f)); n.rady = (e.rady || []).map(([a, x, y, dx, dy, c]) => [uh(a), ...f([x, y]), m[0] * dx + m[2] * dy, m[1] * dx + m[3] * dy, c.map(d => d * k)]); break;
    case 'kota': n.a = f(e.a); n.b = f(e.b); n.p = f(e.p); if (e.tp) n.tp = f(e.tp); if (e.uhel != null) n.uhel = uh(e.uhel); if (abs(k - 1) > 1e-9) { n.v = e.v * k; if (e.kp) n.kp = Object.fromEntries(Object.entries(e.kp).map(([q, w]) => [q, q === 'lfac' ? w : w * k])); } if (e.g && !zrc) n.g = e.g.map(q => preved(q, m)); else delete n.g; break;
    case 'blok': n.p = f(e.p); n.sx = e.sx * k; n.sy = (zrc ? -1 : 1) * e.sy * k; n.uhel = uh(e.uhel); n.at = (e.at || []).map(t => preved(t, m)); break;
    case 'vyrez': n.s = f(e.s); break;
    case 'bod': n.p = f(e.p); break;
    case 'sit': n.b = e.b.map(h => h.map(f)); break;
  }
  return n;
};
const cislo = (v, des, carka = ',') => { const s = (round(v * 10 ** des) / 10 ** des).toFixed(des).replace('-0', abs(v) < .5 / 10 ** des ? '0' : '-0'); return s.replace('.', carka).replace('-', '−'); };

const jePodklad = e => e.t === 'blok' && e.nazev.startsWith('Podklad '); // na podklad se jen chytá, stěny a šrafy ho neberou
class Vykres {
  constructor() {
    this.jednotka = 'mm'; this.hladiny = new Map(); this.typy = new Map(); this.styly = new Map(); this.bloky = new Map(); this.kotStyly = new Map();
    this.listy = [{ nazev: 'Model', model: true, prvky: [] }]; this.ltscale = 1; this.psltscale = 1; this.zpetne = []; this.dalsi = []; this.verze = 0;
  }
  get model() { return this.listy[0]; }
  naMm() { return this.jednotka === 'm' ? 1000 : this.jednotka === 'cm' ? 10 : 1; } // kolik mm je 1 jednotka
  hladina(n) { return this.hladiny.get(n) || this.hladiny.get('0') || { nazev: '0', barva: 7, tl: .25, typ: 'Continuous', vid: true, tisk: true }; }
  // Zásah: smaž a přidej prvky na listu; celý jde vzít zpět.
  zmen(list, smaz, pridej, extra) { // prvek se spod: true jde pod ostatní (šrafy)
    const pred = list.prvky, pryc = new Set(smaz), misto = new Map();
    if (smaz.length === pridej.length && pryc.size === smaz.length && (s => smaz.every(e => s.has(e)))(new Set(pred))) smaz.forEach((e, i) => misto.set(e, pridej[i])); // úprava drží pořadí kreslení
    let po = misto.size ? pred.map(e => misto.get(e) || e) : [...pridej.filter(e => e.spod), ...pred.filter(e => !pryc.has(e)), ...pridej.filter(e => !e.spod)];
    const O = root.OS, m = O.navazMistnosti && O.navazMistnosti(this, list, pred, smaz, pridej, po); if (m) po = m.po; // plochy se přepočítají se stěnou, kóty se posunou s prvkem, který měří. Co není jisté, dostane varování.
    const k = O.navazKoty && O.navazKoty(this, list, pred, smaz, pridej, po, m ? m.navic : undefined), dalsi = k ? k.dalsi.map(q => [q.list, q.list.prvky, q.po]) : [], zaklad = [m && m.zaklad, !(m && m.zaklad) && k && k.zaklad].filter(Boolean); if (k) po = k.po;
    if (O.navazTabulky) for (const [l, p] of O.navazTabulky(this, list, [...smaz, ...pridej, ...(m ? m.navic.keys() : [])], po, dalsi)) { const d = dalsi.find(q => q[0] === l); if (l === list) po = p; else if (d) d[2] = p; else dalsi.push([l, l.prvky, p]); }
    this.zapis({ u: () => { list.prvky = pred; for (const [l, a] of dalsi) l.prvky = a; for (const z of zaklad) z.u(); }, d: () => { for (const z of zaklad) z.d(); list.prvky = po; for (const [l, , b] of dalsi) l.prvky = b; }, list }); if (extra) extra(); return pridej;
  }
  zapis(k) { k.d(); this.zpetne.push(k); this.dalsi = []; if (this.zpetne.length > 300) this.zpetne.shift(); this.verze++; }
  zpet() { const k = this.zpetne.pop(); if (!k) return null; k.u(); this.dalsi.push(k); this.verze++; return k; }
  vpred() { const k = this.dalsi.pop(); if (!k) return null; k.d(); this.zpetne.push(k); this.verze++; return k; }
  zmenHladinu(n, zm) {
    const stara = this.hladiny.get(n), nova = { ...stara, ...zm, z: zm.z || stara && stara.z, zm: true };
    this.zapis({ u: () => { stara ? this.hladiny.set(n, stara) : this.hladiny.delete(n); this.zahod(); }, d: () => { this.hladiny.set(n, nova); this.zahod(); } });
  }
  // Přejmenuje hladinu i u všech prvků; v původním souboru se jména přepíšou až při uložení
  prejmenujHladinu(a, b) {
    const jdi = (x, y) => { const h = this.hladiny.get(x), m = new Map(); for (const [k, q] of this.hladiny) m.set(k === x ? y : k, k === x ? { ...h, nazev: y, zm: true } : q); this.hladiny = m; const p = e => { if (e.hl === x) e.hl = y; (e.at || []).forEach(p); }; this.listy.forEach(l => l.prvky.forEach(p)); this.bloky.forEach(q => q.prvky.forEach(p)); this.jmenaH = new Map(this.jmenaH || []); const puv = [...this.jmenaH].find(q => q[1] === x); this.jmenaH.set(puv ? puv[0] : x, y); this.zahod(); };
    this.zapis({ u: () => jdi(b, a), d: () => jdi(a, b) });
  }
  zahod() { for (const l of this.listy) for (const e of l.prvky) delete e._; for (const b of this.bloky.values()) for (const e of b.prvky) delete e._; }

  // Použité typy čar se značkou z cizího souboru .shx. Program ho nečte, místo značky zůstane mezera. Vlnovku izolace (134) kreslí sám.
  typyBezZnacky() {
    const chybi = new Map(); for (const t of this.typy.values()) { const q = t.vzor.find(x => x.tvar && x.tvar !== 134 && !(x.f & 2) && !x.znak); if (q) chybi.set(t.nazev, (this.ktiTvar && q.styl && this.ktiTvar(q.styl) || {}).font || ''); }
    const typy = new Set(); if (chybi.size) { const jdi = e => { const t = !e.typ || /^by(layer|block)$/i.test(e.typ) ? this.hladina(e.hl).typ : e.typ; if (chybi.has(t)) typy.add(t); }; for (const l of this.listy) l.prvky.forEach(jdi); for (const b of this.bloky.values()) b.prvky.forEach(jdi); }
    return { typy: [...typy], soubory: [...new Set([...typy].map(t => chybi.get(t)).filter(Boolean))] };
  }

  // ── vzhled ──
  pasIzolace(e, k = 1) { // obrys pásu, který kreslí čára tepelné izolace (vlnovka): z něj jde udělat šrafa. Jinak null. k = měřítko popisů u prvku
    const T = this.typy.get(this.vzhled(e).typ), q = T && T.vzor.find(x => x.tvar === 134); if (!q || e.t !== 'cara' || e.uz || e.b.length < 2) return null;
    const d = pulPasu(T, this.ltscale * k, e.mt || 1), [A, B] = e.b, l = vzd(A, B); if (!(l > EPS) || !(d > EPS)) return null;
    const n = [-(B[1] - A[1]) / l * d, (B[0] - A[0]) / l * d], L = rovnobezka(e, d, [A[0] + n[0], A[1] + n[1]]), P = rovnobezka(e, d, [A[0] - n[0], A[1] - n[1]]); return L && P ? [...L.b, ...P.b.reverse()] : null; }
  vzhled(e, rodic) { // → {barva, aci, tl, typ}
    const h0 = e.hl === '0' && rodic ? rodic.h : this.hladina(e.hl), h = rodic && e.hl === '0' ? rodic.h : h0;
    let b = e.barva, tl = e.tl, typ = e.typ;
    if (b === undefined || b === 256) b = h.barva; else if (b === 0) b = rodic ? rodic.barva : 7;
    if (tl === undefined || tl === -1) tl = h.tl; else if (tl === -2) tl = rodic ? rodic.tl : .25; if (tl === -3) tl = .25;
    if (!typ || /^bylayer$/i.test(typ)) typ = h.typ; else if (/^byblock$/i.test(typ)) typ = rodic ? rodic.typ : 'Continuous';
    return { h, barva: b, tl, typ };
  }
  // Rozklad na kresby: {k:'cara'|'plocha'|'text'|'maska', …, vz}. Ukládá se k prvku.
  rozloz(e, rodic, hl) {
    if (!rodic && e._ && e._.g) return e._;
    const v = [], chyt = [], vz = this.vzhled(e, rodic), cara = (b, uz, o) => v.push({ k: 'cara', b, uz: !!uz, vz, mt: e.mt || 1, ...o }), vidi = !rodic || (e.hl === '0' ? true : vz.h.vid);
    if (vidi) switch (e.t) {
      case 'cara': {
        const b = narovnej(e.b, e.uz); cara(b, e.uz, { w: e.w, rovna: !e.b.some(q => q[2]) });
        e.b.forEach((q, i) => { chyt.push([q[0], q[1], 'konec']); const n = e.b[i + 1] || (e.uz && e.b[0]); if (n) chyt.push(q[2] ? [...(() => { const o = zVyduti(q, n, q[2]), B = q[2] > 0 ? oblouk(o.s, o.r, o.a0, o.a1) : oblouk(o.s, o.r, o.a1, o.a0); return B[B.length >> 1]; })(), 'střed'] : [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2, 'střed']); });
        break;
      }
      case 'krivka': cara(hladka(e.b, e.uz), e.uz); e.b.forEach(q => chyt.push([q[0], q[1], 'konec'])); break;
      case 'kruh': cara(oblouk(e.s, e.r, 0, TAU, PI / 36).slice(0, -1), true); chyt.push([...e.s, 'osa']); for (let i = 0; i < 4; i++) chyt.push([e.s[0] + e.r * cos(i * PI / 2), e.s[1] + e.r * sin(i * PI / 2), 'kvadrant']); break;
      case 'oblouk': { const b = oblouk(e.s, e.r, e.a0, e.a1); cara(b, false); chyt.push([...e.s, 'osa'], [...b[0], 'konec'], [...b[b.length - 1], 'konec'], [...b[b.length >> 1], 'střed']); break; }
      case 'obraz': { const [a, b, c] = e.b, r = [a, b, [b[0] + c[0] - a[0], b[1] + c[1] - a[1]], c]; v.push({ k: 'obraz', hr: [r], b: e.b, data: e.data, vz }); for (const q of r) chyt.push([...q, 'konec']); break; } // rastr v podkladu: levý dolní, pravý dolní a levý horní roh
      case 'sit': e.b.forEach(h => cara(h, true)); break;
      case 'bod': cara([e.p, e.p]); chyt.push([...e.p, 'bod']); break;
      case 'text': if (!e.skryty) { v.push({ k: 'text', e: e.sablona && !e.s ? { ...e, s: e.tag } : e, vz }); chyt.push([...e.p, 'vložení']); } break;
      case 'srafa':
        if (e.maska) v.push({ k: 'maska', hr: e.hr, vz });
        else if (!e.rady || !e.rady.length) v.push({ k: 'plocha', hr: e.hr, vz, pruh: e.pruh });
        else v.push({ k: 'srafa', hr: e.hr, rady: e.rady, vz, zdroj: e });
        break;
      case 'kota': for (const g of e.g || this.kresbaKoty(e)) v.push(...this.rozloz(g, { ...vz }).g); chyt.push([...e.a, 'konec'], [...e.b, 'konec']); break;
      case 'blok': {
        const b = this.bloky.get(e.nazev); if (!b || (hl || 0) > 8) break;
        const c = cos(e.uhel), s = sin(e.uhel), m = M.nasob([c * e.sx, s * e.sx, -s * e.sy, c * e.sy, e.p[0], e.p[1]], M.posun(-b.baze[0], -b.baze[1]));
        for (const q of b.prvky) { if (q.t === 'text' && q.sablona) continue; const r = this.rozloz(this.prevedVBloku(q, m), vz, (hl || 0) + 1); for (const g of r.g) v.push(g); if (b.prvky.length < 400 || jePodklad(e)) for (const g of r.chyt) chyt.push(g); }
        for (const t of e.at || []) v.push(...this.rozloz(t, vz).g);
        chyt.push([...e.p, 'vložení']); break;
      }
      case 'vyrez': cara([[e.s[0] - e.w / 2, e.s[1] - e.h / 2], [e.s[0] + e.w / 2, e.s[1] - e.h / 2], [e.s[0] + e.w / 2, e.s[1] + e.h / 2], [e.s[0] - e.w / 2, e.s[1] + e.h / 2]], true); break;
    }
    const o = [1 / 0, 1 / 0, -1 / 0, -1 / 0];
    for (const g of v) {
      if (g.k === 'cara') ram(g.b, o); else if (g.hr) g.hr.forEach(h => ram(h, o));
      else if (g.k === 'text') ram(this.ramTextu(g.e), o);
    }
    const r = { g: v, chyt, o }; if (!rodic) Object.defineProperty(e, '_', { value: r, configurable: true, writable: true, enumerable: false }); return r;
  }
  prevedVBloku(q, m) { // nestejné měřítko bloku: oblouky na lomenou čáru, aby tvar seděl
    const kx = hypot(m[0], m[1]), ky = hypot(m[2], m[3]);
    if (abs(kx - ky) > 1e-6 * kx && /kruh|oblouk/.test(q.t)) { const b = q.t === 'kruh' ? oblouk(q.s, q.r, 0, TAU).slice(0, -1) : oblouk(q.s, q.r, q.a0, q.a1); return preved({ ...q, t: 'cara', b, uz: q.t === 'kruh' }, m); }
    const n = preved(q, m);
    if (q.t === 'text' && m[0] * m[3] - m[1] * m[2] < 0) n.p = M.bod(m, q.p);
    if (q.t === 'kota' && q.g) n.g = q.g.map(x => this.prevedVBloku(x, m));
    return n;
  }
  radky(e) { return String(e.s).split('\n'); }
  ramTextu(e) { // čtyři rohy textu, šířka odhadem nebo z měřidla prohlížeče
    const r = this.radky(e), w = max(...r.map(t => Vykres.sirka(t, e.v, this.styly.get(e.styl)))) * (e.sirka || 1), h = e.v * (1 + (r.length - 1) * 1.6667 * (e.rad || 1)), z = e.zar || 0, sv = e.svis || 0;
    const x = -w * z / 2, y = sv === 3 ? e.v - h - e.v : sv === 2 ? -h / 2 : sv === 1 ? 0 : e.v - h, c = cos(e.uhel || 0), s = sin(e.uhel || 0);
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(p => [e.p[0] + c * p[0] - s * p[1], e.p[1] + s * p[0] + c * p[1]]);
  }
  // Kótovací styl v jednotkách výkresu. Bez stylu platí výchozí vzhled podle výšky písma.
  stylKoty(e) { const k = e.ks && this.kotStyly.get(e.ks); if (e.kp) { const z = k || this.stylKoty({ v: e.v }); return { ...z, ...e.kp }; } return k || { txt: e.v, asz: e.v, exo: e.v * .6, exe: e.v * .6, dle: e.v * .6, gap: e.v * .4, lfac: 1, dec: this.jednotka === 'm' ? 2 : this.jednotka === 'cm' ? 1 : 0, nuly: this.jednotka === 'm', vychozi: true }; }
  osaKoty(e) { const u = e.uhel == null ? atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]) : e.uhel, d = [cos(u), sin(u)], na = q => { const t = (q[0] - e.p[0]) * d[0] + (q[1] - e.p[1]) * d[1]; return [e.p[0] + d[0] * t, e.p[1] + d[1] * t]; }; return { u, d, A: na(e.a), B: na(e.b) }; }
  textKoty(e) { const { A, B } = this.osaKoty(e), m = this.hodnotaKoty(vzd(A, B), e), t = e.text ? e.text.replace(/<>/g, m) : m; return t.split('\\X'); } // [nad čarou, pod čarou]
  // a, b = měřené body, p = bod na kótovací čáře, uhel = směr (null = rovnoběžně s body), tp = ručně umístěný střed textu
  stredTextu(e) { const { u, d, A, B } = this.osaKoty(e), S = this.stylKoty(e), L = vzd(A, B); if (e.tp) return e.tp; let tu = u; while (tu > PI / 2 + 1e-6) tu -= PI; while (tu <= -PI / 2 + 1e-6) tu += PI;
    const r = this.textKoty(e), st = this.styly.get(e.styl), w = max(...r.map(t => Vykres.sirka(t, S.txt, st))), k = [-sin(tu), cos(tu)], sm = L > EPS ? [(B[0] - A[0]) / L, (B[1] - A[1]) / L] : d, o = r.length > 1 ? 0 : S.gap + S.txt / 2, s = w + S.gap * 2 > L ? [B[0] + sm[0] * (w / 2 + S.asz), B[1] + sm[1] * (w / 2 + S.asz)] : [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; return [s[0] + k[0] * o, s[1] + k[1] * o]; }
  kresbaKoty(e) {
    const { u, d, A, B } = this.osaKoty(e), S = this.stylKoty(e), L = vzd(A, B), z = { hl: '0', barva: 0, tl: S.lwd > 0 ? S.lwd / 100 : -2 }, g = [], cara = (a, b, o) => g.push({ t: 'cara', b: [a, b], ...z, typ: 'Continuous', ...o }), sm = L > EPS ? [(B[0] - A[0]) / L, (B[1] - A[1]) / L] : d;
    cara([A[0] - sm[0] * S.dle, A[1] - sm[1] * S.dle], [B[0] + sm[0] * S.dle, B[1] + sm[1] * S.dle]);
    for (const [q, Q] of [[e.a, A], [e.b, B]]) {
      const l = vzd(q, Q); if (l > S.exo) { const k = [(Q[0] - q[0]) / l, (Q[1] - q[1]) / l]; cara([q[0] + k[0] * S.exo, q[1] + k[1] * S.exo], [Q[0] + k[0] * S.exe, Q[1] + k[1] * S.exe], S.lwe > 0 ? { tl: S.lwe / 100 } : {}); }
      const t = [cos(u + PI / 4) * S.asz * Math.SQRT1_2, sin(u + PI / 4) * S.asz * Math.SQRT1_2]; cara([Q[0] - t[0], Q[1] - t[1]], [Q[0] + t[0], Q[1] + t[1]], S.vychozi ? { tl: .35 } : {});
    }
    let tu = u; while (tu > PI / 2 + 1e-6) tu -= PI; while (tu <= -PI / 2 + 1e-6) tu += PI;
    const r = this.textKoty(e), T = this.stredTextu(e), k = [-sin(tu), cos(tu)]; r.forEach((t, i) => { const o = r.length > 1 ? (i ? -1 : 1) * (S.gap + S.txt / 2) : 0; if (t.trim()) g.push({ t: 'text', p: [T[0] + k[0] * o, T[1] + k[1] * o], v: S.txt, s: t, uhel: tu, zar: 1, svis: 2, styl: e.styl, ...z }); });
    if (e.tp && e.odk) { const w = max(...r.map(t => Vykres.sirka(t, S.txt, this.styly.get(e.styl)))) / 2 + S.gap * .5, dolu = (r.length > 1 ? S.txt + S.gap : S.txt / 2) + S.gap * .6, c = [cos(tu), sin(tu)], S0 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], zn = (S0[0] - T[0]) * k[0] + (S0[1] - T[1]) * k[1] > 0 ? 1 : -1, K = [-1, 1].map(i => [T[0] + c[0] * w * i + k[0] * dolu * zn, T[1] + c[1] * w * i + k[1] * dolu * zn]), bl = vzd(K[0], S0) < vzd(K[1], S0) ? 0 : 1; cara(K[0], K[1]); cara(S0, K[bl]); } // odkaz od kótovací čáry k odsunutému textu
    return g;
  }
  hodnotaKoty(L, e) { if (!e) e = {}; const S = this.stylKoty(e), D = e.dec !== undefined ? e.dec : S.dec, t = cislo(L * S.lfac, D); return S.nuly || !D ? t : t.replace(/,?0+$/, q => q[0] === ',' ? '' : t.includes(',') ? '' : q); }
// Rozsah bez ustřelených prvků: geodet nechává ve výkresu čáru až k nule S-JTSK, dům by pak byl neviditelná tečka
  rozsahPohledu(list) {
    const cely = this.rozsah(list); if (!cely) return null; const B = [], P = { g: g => { let h = g.hr ? g.hr.flat() : g.b || (g.p && [g.p]) || (g.s && [g.s]); if (!h || !h.length) return; const r = ram(h); if (isFinite(r[0] + r[1] + r[2] + r[3])) B.push(r); } };
    for (const e of list.prvky) if (this.hladina(e.hl).vid) for (const g of this.rozloz(e).g) if (!g.hl || this.hladina(g.hl).vid) P.g(g);
    if (B.length < 20) return cely; const q = (k, a) => { const s = B.map(r => (r[k] + r[k + 2]) / 2).sort((x, y) => x - y); return s[floor((s.length - 1) * a)]; }, j = [q(0, .05), q(1, .05), q(0, .95), q(1, .95)], m = max(j[2] - j[0], j[3] - j[1]); if (!(m > 0) || max(cely[2] - cely[0], cely[3] - cely[1]) < 40 * m) return cely;
    const o = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; for (const r of B) if (r[0] > j[0] - 3 * m && r[2] < j[2] + 3 * m && r[1] > j[1] - 3 * m && r[3] < j[3] + 3 * m) ram([[r[0], r[1]], [r[2], r[3]]], o); return o[0] < o[2] ? o : cely;
  }
    rozsah(list, jenVidet = true) { const o = [1 / 0, 1 / 0, -1 / 0, -1 / 0]; for (const e of list.prvky) { if (jenVidet && !this.hladina(e.hl).vid) continue; const r = this.rozloz(e).o; if (r[0] <= r[2]) ram([[r[0], r[1]], [r[2], r[3]]], o); } return o[0] <= o[2] ? o : null; }
  rovne(list, o, pasK) { // rovné i obloukové úseky v okně, pro průsečíky, ořez a hledání oblasti. pasK(e) = měřítko popisů u prvku: pás pak dá místo osy své okraje
    const v = []; for (const e of list.prvky) { const h = this.hladina(e.hl); if (!h.vid || /srafa|kota|text|vyrez/.test(e.t) || jePodklad(e)) continue; const r = this.rozloz(e), P = pasK ? this.okrajePasu(e, pasK(e)) : null, R = P ? P.o : r.o; if (o && (R[2] < o[0] || R[0] > o[2] || R[3] < o[1] || R[1] > o[3])) continue;
      const usek = (g, uz) => { for (let i = 0; i < g.length - (uz ? 0 : 1); i++) { const a = g[i], b = g[(i + 1) % g.length]; if (!o || !(max(a[0], b[0]) < o[0] || min(a[0], b[0]) > o[2] || max(a[1], b[1]) < o[1] || min(a[1], b[1]) > o[3])) v.push([a, b, e]); } };
      for (const g of r.g) if (g.k === 'cara' && !(P && P.osy.has(g))) usek(g.b, g.uz); if (P) for (const [b, uz] of P.cary) usek(b, uz); }
    return v;
  }
  // Okraje pásu (hydroizolace, vlnovka izolace): dvě rovnoběžky ±d od osy, u otevřené čáry i příčky na koncích. Jen se počítají, prvek dál ukládá osu.
  // k = měřítko popisů u prvku (1, když se čáry neřídí měřítkem popisů). → { cary: [[b, uz]], osy: Set kreseb, o: rámeček } nebo null
  okrajePasu(e, k = 1) {
    if (e.t !== 'cara' && e.t !== 'blok') return null; const r = this.rozloz(e); if (r.pas && r.pas.k === k && r.pas.lts === this.ltscale) return r.pas.v;
    const cary = [], osy = new Set(), o = [1 / 0, 1 / 0, -1 / 0, -1 / 0];
    for (const g of r.g) { if (g.k !== 'cara' || g.b.length < 2) continue; const d = pulPasu(this.typy.get(g.vz.typ), this.ltscale * k, g.mt); if (!(d > EPS)) continue;
      const L = odsad(g.b, g.uz, d), P = odsad(g.b, g.uz, -d); osy.add(g); cary.push([L, g.uz], [P, g.uz]); if (!g.uz) cary.push([[L[0], P[0]], false], [[L[L.length - 1], P[P.length - 1]], false]); ram(L, o); ram(P, o); }
    const v = cary.length ? { cary, osy, o: [min(o[0], r.o[0]), min(o[1], r.o[1]), max(o[2], r.o[2]), max(o[3], r.o[3])] } : null;
    Object.defineProperty(r, 'pas', { value: { k, lts: this.ltscale, v }, configurable: true, writable: true, enumerable: false }); return v;
  }
}
Vykres.sirka = (t, v) => t.length * v * .78; // prohlížeč nahradí skutečným měřením

// ── úpravy ──
const rovnobezka = (e, d, strana) => { // odsazení čáry, kruhu a oblouku o d na stranu bodu
  if (e.t === 'kruh' || e.t === 'oblouk') { const r = e.r + (vzd(strana, e.s) > e.r ? d : -d); return r > EPS ? { ...kopie(e), r } : null; }
  if (e.t !== 'cara' || e.b.some(q => q[2])) return null;
  const b = e.b.filter((q, i) => !i || vzd(q, e.b[i - 1]) > EPS); if (e.uz && b.length > 1 && vzd(b[b.length - 1], b[0]) <= EPS) b.pop(); if (b.length < 2) return null; // uzavřená s opakovaným prvním bodem
  const n = b.length, pocet = e.uz ? n : n - 1, us = []; let nej = 1 / 0, zn = 1;
  for (let i = 0; i < pocet; i++) { const p = b[i], q = b[(i + 1) % n], l = doUsecky(strana, p, q); if (l < nej - EPS) { nej = l; zn = ((q[0] - p[0]) * (strana[1] - p[1]) - (q[1] - p[1]) * (strana[0] - p[0])) > 0 ? 1 : -1; } }
  if (e.uz && n > 2) zn = uvnitr(strana, [b]) === plocha(b) > 0 ? 1 : -1;
  for (let i = 0; i < pocet; i++) { const p = b[i], q = b[(i + 1) % n], l = vzd(p, q), x = -(q[1] - p[1]) / l * d * zn, y = (q[0] - p[0]) / l * d * zn; us.push([[p[0] + x, p[1] + y], [q[0] + x, q[1] + y]]); }
  const v = [];
  for (let i = 0; i < n; i++) { const P = us[(i - 1 + pocet) % pocet], N = us[i % pocet]; if (!e.uz && !i) v.push(N[0]); else if (!e.uz && i === n - 1) v.push(P[1]); else v.push((r => r ? [r[0], r[1]] : N[0])(prusecik(P[0], P[1], N[0], N[1], false))); }
  return { ...kopie(e), b: v };
};
const naUseky = e => { const n = []; for (let i = 0; i < e.b.length - (e.uz ? 0 : 1); i++) n.push({ ...kopie(e), uz: false, b: [e.b[i].slice(0, 3), e.b[(i + 1) % e.b.length].slice(0, 2)] }); return n; };
// Ořízne kliknutý kus mezi nejbližšími průsečíky. Vrací nové prvky místo původního, nebo null.
const orizni = (e, p, hrany) => {
  const cizi = hrany.filter(h => h[2] !== e);
  if (e.t === 'cara') {
    const b = e.b, n = b.length, poc = e.uz ? n : n - 1; let kde = -1, nej = 1 / 0;
    for (let i = 0; i < poc; i++) { const l = doUsecky(p, b[i], b[(i + 1) % n]); if (l < nej) { nej = l; kde = i; } } if (kde < 0 || b.some(q => q[2])) return null;
    const rez = []; // průsečíky po délce čáry, v jednotkách úseků
    for (let i = 0; i < poc; i++) for (const h of cizi) { let q = prusecik(b[i], b[(i + 1) % n], h[0], h[1]); if (q) q = zpresni(b[i], b[(i + 1) % n], q, h[2]); if (q) rez.push([i + max(0, min(1, q.t)), [q[0], q[1]]]); }
    const t = kde + max(0, min(1, kolmice(p, b[kde], b[(kde + 1) % n]).t)), pred = rez.filter(q => q[0] < t - 1e-7).sort((x, y) => y[0] - x[0])[0], po = rez.filter(q => q[0] > t + 1e-7).sort((x, y) => x[0] - y[0])[0];
    const kus = (od, doo) => { const v = [od[1]]; for (let i = floor(od[0]) + 1; i < doo[0] - 1e-7; i++) v.push([b[i % n][0], b[i % n][1]]); v.push(doo[1]); return v.filter((q, i) => !i || vzd(q, v[i - 1]) > 1e-7); };
    if (e.uz) { if (rez.length < 2) return null; const P = pred || (q => [q[0] - n, q[1]])(rez.sort((x, y) => y[0] - x[0])[0]), N = po || (q => [q[0] + n, q[1]])(rez.sort((x, y) => x[0] - y[0])[0]), v = kus(N, [P[0] + n, P[1]]); return v.length > 1 ? [{ ...kopie(e), uz: false, b: v }] : []; }
    if (!pred && !po) return null;
    return [pred && kus([0, b[0].slice(0, 2)], pred), po && kus(po, [n - 1, b[n - 1].slice(0, 2)])].filter(v => v && v.length > 1).map(v => ({ ...kopie(e), b: v }));
  }
  if (e.t === 'kruh' || e.t === 'oblouk') {
    const uh = [], norm = a => ((a % TAU) + TAU) % TAU, z = e.t === 'kruh' ? 0 : e.a0;
    for (const [a, b] of cizi) { const dx = b[0] - a[0], dy = b[1] - a[1], fx = a[0] - e.s[0], fy = a[1] - e.s[1], A = dx * dx + dy * dy, B = fx * dx + fy * dy, C = fx * fx + fy * fy - e.r * e.r, D = B * B - A * C; if (D < 0 || !A) continue; for (const s of [-1, 1]) { const t = (-B + s * sqrt(D)) / A; if (t >= -1e-9 && t <= 1 + 1e-9) uh.push(norm(atan2(fy + dy * t, fx + dx * t) - z)); } }
    const t = norm(atan2(p[1] - e.s[1], p[0] - e.s[0]) - z), konec = e.t === 'kruh' ? TAU : norm(e.a1 - e.a0) || TAU; let u = uh.filter(a => a > 1e-7 && a < konec - 1e-7).sort((a, b) => a - b); if (!u.length) return null;
    const pr = u.filter(a => a < t).pop(), po = u.find(a => a > t), ob = (x, y) => ({ ...kopie(e), t: 'oblouk', a0: z + x, a1: z + y });
    if (e.t === 'kruh') { if (u.length < 2) return null; return [ob(po === undefined ? u[0] : po, (pr === undefined ? u[u.length - 1] - TAU : pr) + (po === undefined ? 0 : TAU))]; }
    return [pr !== undefined && ob(0, pr), po !== undefined && ob(po, konec)].filter(Boolean);
  }
  return null;
};
// Ořezávací čára A–B: u každého prvku, který kříží, udělá totéž co klik v místě křížení. uprav(e, bod, původní) vrací nové prvky, nebo null.
const podelCary = (v, seznam, A, B, uprav) => {
  const st = [], no = [], o = ram([A, B]);
  for (const e of seznam) {
    if (!/^(cara|kruh|oblouk)$/.test(e.t) || e.skryty) continue; const h = v.hladina(e.hl); if (!h.vid || h.zamek) continue; const r = v.rozloz(e); if (r.o[2] < o[0] || r.o[0] > o[2] || r.o[3] < o[1] || r.o[1] > o[3]) continue;
    const b = []; for (const g of r.g) if (g.k === 'cara') for (let i = 0; i < g.b.length - (g.uz ? 0 : 1); i++) { const q = prusecik(g.b[i], g.b[(i + 1) % g.b.length], A, B); if (q && !b.some(w => vzd(w, q) < 1e-6)) b.push([q[0], q[1]]); }
    let kusy = [e], zm = false; for (const p of b) { let k = -1, nej = 1 / 0; kusy.forEach((w, i) => { const l = min(...v.rozloz(w).g.filter(g => g.k === 'cara').flatMap(g => g.b.slice(g.uz ? 0 : 1).map((q, i) => doUsecky(p, g.uz ? g.b[(i + g.b.length - 1) % g.b.length] : g.b[i], q)))); if (l < nej) { nej = l; k = i; } }); if (k < 0 || nej > vzd(A, B) * .01) continue; const n = uprav(kusy[k], p, e); if (n) { kusy.splice(k, 1, ...n); zm = true; } }
    if (zm) { st.push(e); no.push(...kusy); }
  }
  return { st, no };
};
// Přesný průsečík přímky s kružnicí nebo obloukem místo s jejich lomenou náhradou
const zpresni = (a, b, q, e) => {
  if (!e || e.t !== 'kruh' && e.t !== 'oblouk') return q; const l = vzd(a, b); if (!l) return q; const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = (e.s[0] - a[0]) * d[0] + (e.s[1] - a[1]) * d[1], k = [a[0] + d[0] * t, a[1] + d[1] * t], h = e.r * e.r - (k[0] - e.s[0]) ** 2 - (k[1] - e.s[1]) ** 2; if (h < 0) return q;
  const [x, y] = [-1, 1].map(z => t + z * sqrt(h)), T = (q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1], v = abs(x - T) < abs(y - T) ? x : y; return Object.assign([a[0] + d[0] * v, a[1] + d[1] * v], { t: v / l, s: q.s });
};
// Prodlouží bližší konec čáry nebo oblouku k nejbližší hraně. Když v cestě žádná není, stačí i hrana, která by cestu protla po svém prodloužení.
const prodluz = (e, p, hrany) => {
  const cizi = hrany.filter(h => h[2] !== e);
  if (e.t === 'oblouk') {
    const kon = [0, 1].map(i => [e.s[0] + e.r * cos(i ? e.a1 : e.a0), e.s[1] + e.r * sin(i ? e.a1 : e.a0)]), zac = vzd(p, kon[0]) < vzd(p, kon[1]), norm = a => ((a % TAU) + TAU) % TAU, rozsah = norm(e.a1 - e.a0); let nej = TAU - rozsah - 1e-7;
    for (const [a, b] of cizi) { const dx = b[0] - a[0], dy = b[1] - a[1], fx = a[0] - e.s[0], fy = a[1] - e.s[1], A = dx * dx + dy * dy, B = fx * dx + fy * dy, D = B * B - A * (fx * fx + fy * fy - e.r * e.r); if (D < 0 || !A) continue; for (const z of [-1, 1]) { const t = (-B + z * sqrt(D)) / A; if (t < -1e-9 || t > 1 + 1e-9) continue; const u = atan2(fy + dy * t, fx + dx * t), o = zac ? norm(e.a0 - u) : norm(u - e.a1); if (o > 1e-7 && o < nej) nej = o; } }
    if (nej >= TAU - rozsah - 1e-7) return null; return { ...kopie(e), ...(zac ? { a0: e.a0 - nej } : { a1: e.a1 + nej }) };
  }
  if (e.t !== 'cara' || e.uz || e.b.length < 2) return null;
  const n = e.b.length, zac = vzd(p, e.b[0]) < vzd(p, e.b[n - 1]), K = zac ? e.b[0] : e.b[n - 1], P = zac ? e.b[1] : e.b[n - 2], l = vzd(K, P); if (!l || (zac ? e.b[0][2] : e.b[n - 2][2])) return null;
  const hledej = pomyslne => { let nej = null; for (const h of cizi) { if (pomyslne && h[2].t !== 'cara') continue; let q = prusecik(P, K, h[0], h[1], false); if (!q || !pomyslne && (q.s < -1e-7 || q.s > 1 + 1e-7)) continue; q = zpresni(P, K, q, h[2]); if (q.t > 1 + 1e-7 / l && (q.t - 1) * l > 1e-6 && (!nej || q.t < nej.t)) nej = q; } return nej; };
  const nej = hledej(false) || hledej(true); if (!nej) return null; const v = kopie(e); v.b[zac ? 0 : n - 1] = [nej[0], nej[1]]; return v;
};
// Spojí čáry a oblouky, které na sebe navazují konci. Úsečky na jedné přímce spojí i přes mezeru. Vrací { nove, pouzite }.
const spoj = (prvky, tol = 1e-3) => {
  const ks = prvky.filter(e => e.t === 'cara' && !e.uz && e.b.length > 1 || e.t === 'oblouk').map(e => ({ z: [e], b: e.t === 'cara' ? e.b.map(q => [...q]) : (() => { let d = e.a1 - e.a0; while (d <= 0) d += TAU; return [[e.s[0] + e.r * cos(e.a0), e.s[1] + e.r * sin(e.a0), tan(d / 4)], [e.s[0] + e.r * cos(e.a1), e.s[1] + e.r * sin(e.a1)]]; })() }));
  const otoc = b => { const n = b.length; return b.map((q, i) => { const r = b[n - 1 - i], k = i < n - 1 ? b[n - 2 - i][2] : 0; return k ? [r[0], r[1], -k] : [r[0], r[1]]; }); }, kon = b => b[b.length - 1], rovny = k => k.b.length === 2 && !k.b[0][2];
  for (let zm = true; zm;) { zm = false; hl: for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    let a = ks[i].b, b = ks[j].b; if (rovny(ks[i]) && rovny(ks[j])) { // jedna přímka
      const l = vzd(a[0], a[1]), m = vzd(b[0], b[1]); if (l && m && b.every(q => abs((q[0] - a[0][0]) * (a[1][1] - a[0][1]) - (q[1] - a[0][1]) * (a[1][0] - a[0][0])) / l < max(tol, l * 1e-7))) { const d = [(a[1][0] - a[0][0]) / l, (a[1][1] - a[0][1]) / l], v = [...a, ...b].map(q => [q, (q[0] - a[0][0]) * d[0] + (q[1] - a[0][1]) * d[1]]).sort((x, y) => x[1] - y[1]); ks[i] = { z: [...ks[i].z, ...ks[j].z], b: [v[0][0], v[3][0]] }; ks.splice(j, 1); zm = true; break hl; } }
    if (vzd(kon(a), b[0]) < tol); else if (vzd(kon(a), kon(b)) < tol) b = otoc(b); else if (vzd(a[0], kon(b)) < tol) [a, b] = [b, a]; else if (vzd(a[0], b[0]) < tol) a = otoc(a); else continue;
    ks[i] = { z: [...ks[i].z, ...ks[j].z], b: [...a.slice(0, -1), ...b] }; ks.splice(j, 1); zm = true; break hl;
  } }
  const hot = ks.filter(k => k.z.length > 1 || k.b.length > 3 && vzd(k.b[0], kon(k.b)) < tol); return { pouzite: hot.flatMap(k => k.z), nove: hot.map(k => { const uz = k.b.length > 2 && vzd(k.b[0], kon(k.b)) < tol, n = kopie(k.z[0]); for (const q of ['s', 'r', 'a0', 'a1', 'hladka']) delete n[q]; return { ...n, t: 'cara', b: uz ? k.b.slice(0, -1) : k.b, uz }; }) };
};
// Zaoblí roh dvou úseček; poloměr 0 = ostrý roh. p1, p2 = kde uživatel klikl (ta část zůstane).
const zaobli = (e1, p1, e2, p2, r) => {
  if ([e1, e2].some(e => e.t !== 'cara')) return null; const usek = (e, p) => { let nej = 1 / 0, i = 0; for (let k = 0; k < e.b.length - (e.uz ? 0 : 1); k++) { const l = doUsecky(p, e.b[k], e.b[(k + 1) % e.b.length]); if (l < nej) { nej = l; i = k; } } return i; }, i = usek(e1, p1), j = usek(e2, p2), B = (e, k) => e.b[(k + e.b.length) % e.b.length];
  const roh = (A, pa, C, pc) => { const I = prusecik(A[0], A[1], C[0], C[1], false); if (!I) return null; const sm = (Q, p) => { const l = vzd(Q[0], Q[1]), d = [(Q[1][0] - Q[0][0]) / l, (Q[1][1] - Q[0][1]) / l], z = (p[0] - I[0]) * d[0] + (p[1] - I[1]) * d[1] >= 0 ? 1 : -1; return [d[0] * z, d[1] * z]; }, u = sm(A, pa), w = sm(C, pc), uh = Math.acos(max(-1, min(1, u[0] * w[0] + u[1] * w[1]))), t = r ? r / tan(uh / 2) : 0, far = (Q, d) => (Q[0][0] - I[0]) * d[0] + (Q[0][1] - I[1]) * d[1] > (Q[1][0] - I[0]) * d[0] + (Q[1][1] - I[1]) * d[1] ? 0 : 1, fa = far(A, u), fc = far(C, w); if (t > vzd(A[fa], I) + 1e-9 || t > vzd(C[fc], I) + 1e-9) return null;
    return { I, fa, fc, T1: [I[0] + u[0] * t, I[1] + u[1] * t], T2: [I[0] + w[0] * t, I[1] + w[1] * t], k: r ? tan((PI - uh) / 4) * ((u[0] * w[1] - u[1] * w[0]) < 0 ? 1 : -1) : 0, u, w, uh }; };
  if (e1 === e2) { // roh jedné křivky
    const n = e1.b.length, [a, b] = (i + 1) % n === j ? [i, j] : (j + 1) % n === i ? [j, i] : [-1, -1]; if (a < 0 || B(e1, a)[2] || B(e1, b)[2]) return null; const q = roh([B(e1, a), B(e1, a + 1)], B(e1, a), [B(e1, b), B(e1, b + 1)], B(e1, b + 1), r); if (!q) return null; const v = kopie(e1); v.b.splice((a + 1) % n, 1, ...(r ? [[...q.T1, q.k], q.T2] : [q.T1])); return [v];
  }
  if (e1.b.length !== 2 || e2.b.length !== 2) return null; const q = roh(e1.b, p1, e2.b, p2); if (!q) return null; const x = kopie(e1), y = kopie(e2); x.b[1 - q.fa] = q.T1; y.b[1 - q.fc] = q.T2; if (!r) return [x, y];
  const m = [q.u[0] + q.w[0], q.u[1] + q.w[1]], l = hypot(...m), S = [q.I[0] + m[0] / l * r / sin(q.uh / 2), q.I[1] + m[1] / l * r / sin(q.uh / 2)], a = atan2(q.T1[1] - S[1], q.T1[0] - S[0]), b = atan2(q.T2[1] - S[1], q.T2[0] - S[0]), kl = q.k > 0 ? [a, b] : [b, a], ob = { ...kopie(e1), t: 'oblouk', s: S, r, a0: kl[0], a1: kl[1] }; delete ob.b; delete ob.uz; return [x, y, ob];
};
// Přerušení: v jednom bodě rozdělí, mezi dvěma body vyjme kus. Vrací nové prvky nebo null.
const naKrivce = (e, p) => { // nejbližší místo na lomené čáře: [úsek, podíl, bod]
  let nej = null, d = 1 / 0; const n = e.b.length; for (let i = 0; i < n - (e.uz ? 0 : 1); i++) { const a = e.b[i], b = e.b[(i + 1) % n]; let t, q; if (a[2]) { const o = zVyduti(a, b, a[2]), uh = 4 * Math.atan(a[2]); let x = atan2(p[1] - o.s[1], p[0] - o.s[0]) - o.a0; if (uh > 0) while (x < -1e-9) x += TAU; else while (x > 1e-9) x -= TAU; t = x / uh; if (t > 1) t = vzd(p, a) < vzd(p, b) ? 0 : 1; q = [o.s[0] + o.r * cos(o.a0 + uh * t), o.s[1] + o.r * sin(o.a0 + uh * t)]; } else { t = max(0, min(1, kolmice(p, a, b).t)); q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } const l = vzd(p, q); if (l < d - 1e-12) { d = l; nej = [i, t, q]; } } return nej;
};
const vyrez = (e, A, B) => { // kus lomené čáry od místa A do místa B ve směru kreslení
  const n = e.b.length, o = [], vyd = (i, x, y) => { const k = e.b[i % n][2]; return k ? tan(Math.atan(k) * (y - x)) : 0; }, dej = (q, k) => o.push(k ? [q[0], q[1], k] : [q[0], q[1]]); let i = A[0], t = A[1], konec = B[0] + (e.uz && (B[0] < A[0] || B[0] === A[0] && B[1] <= A[1] + 1e-12) ? n : 0);
  for (let z = A[2]; i < konec; i++) { dej(z, vyd(i, t, 1)); z = e.b[(i + 1) % n]; t = 0; if (i + 1 === konec) { dej(z, vyd(i + 1, 0, B[1])); o.push([B[2][0], B[2][1]]); return cisti(o); } } dej(A[2], vyd(i, A[1], B[1])); o.push([B[2][0], B[2][1]]); return cisti(o);
}, cisti = b => { const o = b.filter((q, i) => i === b.length - 1 || vzd(q, b[i + 1]) > 1e-7); return o.length > 1 ? o : null; };
const prerus = (e, p, q) => {
  if (e.t === 'cara') { let A = naKrivce(e, p), B = q ? naKrivce(e, q) : A; const n = e.b.length, zac = [0, 0, e.b[0]], kon = [n - 2, 1, e.b[n - 1]]; if (e.uz) { const v = vyrez(e, B, A); return v && [{ ...kopie(e), uz: false, b: v }]; } if (A[0] + A[1] > B[0] + B[1]) [A, B] = [B, A]; const v = [A[0] + A[1] > 1e-9 && vyrez(e, zac, A), B[0] + B[1] < n - 1 - 1e-9 && vyrez(e, B, kon)].filter(Boolean); return q || v.length === 2 ? v.map(b => ({ ...kopie(e), b })) : null; }
  if (e.t === 'kruh' || e.t === 'oblouk') { const u = z => atan2(z[1] - e.s[1], z[0] - e.s[0]), ob = (a, b) => { const n = { ...kopie(e), t: 'oblouk', a0: a, a1: b }; return n; }, norm = a => ((a % TAU) + TAU) % TAU; if (e.t === 'kruh') return q && vzd(p, q) > 1e-9 ? [ob(u(q), u(p))] : null; const R = norm(e.a1 - e.a0) || TAU; let a = norm(u(p) - e.a0), b = q ? norm(u(q) - e.a0) : a; if (a > R) a = a - R < TAU - a ? R : 0; if (b > R) b = b - R < TAU - b ? R : 0; if (a > b) [a, b] = [b, a]; const v = [a > 1e-9 && ob(e.a0, e.a0 + a), b < R - 1e-9 && ob(e.a0 + b, e.a1)].filter(Boolean); return q || v.length === 2 ? v : null; }
  return null;
};
// Řady šrafy v jiném měřítku a natočení
const upravRady = (rady, k, u = 0) => { const c = cos(u) * k, s = sin(u) * k; return rady.map(([a, x, y, dx, dy, d]) => [a + u, x * c - y * s, x * s + y * c, dx * c - dy * s, dx * s + dy * c, d.map(q => q * k)]); };
// Protažení: posune jen body uvnitř okna
const protahni = (e, o, d) => {
  const v = q => q[0] >= o[0] && q[0] <= o[2] && q[1] >= o[1] && q[1] <= o[3], f = q => v(q) ? [q[0] + d[0], q[1] + d[1], ...q.slice(2)] : q, n = kopie(e);
  if (e.t === 'cara') n.b = e.b.map(f); else if (e.t === 'srafa') n.hr = e.hr.map(h => h.map(f)); else if (e.t === 'kota') { const a = v(e.a), b = v(e.b); n.a = f(e.a); n.b = f(e.b); if (v(e.p) || a && b) n.p = [e.p[0] + d[0], e.p[1] + d[1]]; if (e.tp) { const k = a && b ? 1 : a || b ? .5 : 0; n.tp = [e.tp[0] + d[0] * k, e.tp[1] + d[1] * k]; } delete n.g; }
  else if (v(e.s || e.p || [1 / 0, 0])) return preved(e, M.posun(d[0], d[1])); else return e; return n;
};
const uchopy = e => kotvy(e, uchopy0(e));
// Kotva úchopu: bod, od kterého dynamické zadání měří délku (druhý konec čáry, předchozí vrchol, protější hrana). smer = směr, ve kterém napsaná délka platí.
const kotvy = (e, u) => { if (e.t !== 'cara') return u; const b = e.b, n = b.length, J = v => [v[0] / (hypot(v[0], v[1]) || 1), v[1] / (hypot(v[0], v[1]) || 1)];
  for (const q of u) { if (!q[2]) { const i = b.findIndex(w => w[0] === q[0][0] && w[1] === q[0][1]); const k = i > 0 ? b[i - 1] : e.uz ? b[n - 1] : b[1]; if (i >= 0 && k && (k[0] !== q[0][0] || k[1] !== q[0][1])) q.kotva = [k[0], k[1]]; }
    else if (q[2] === 'strana' && n > 2) { const i = q.i, j = (i + 1) % n, pr = i > 0 ? b[i - 1] : e.uz ? b[n - 1] : null, d = pr ? [pr[0] - b[i][0], pr[1] - b[i][1]] : b[j + 1] ? [b[j + 1][0] - b[j][0], b[j + 1][1] - b[j][1]] : null; if (d && hypot(d[0], d[1]) > EPS) { q.kotva = [q[0][0] + d[0], q[0][1] + d[1]]; q.smer = J([-d[0], -d[1]]); } } }
  return u; };
const uchopy0 = e => {
  const zm = f => p => { const n = kopie(e); f(n, p); return n; };
  switch (e.t) {
    case 'cara': if (e.b.length === 2 && !e.uz) { const s = [(e.b[0][0] + e.b[1][0]) / 2, (e.b[0][1] + e.b[1][1]) / 2]; return [...e.b.map((q, i) => [q.slice(0, 2), zm((n, p) => { n.b[i] = [p[0], p[1], ...q.slice(2)]; })]), [s, p => preved(e, M.posun(p[0] - s[0], p[1] - s[1])), 'posun']]; }
      return e.b.length > 400 ? [] : [...e.b.map((q, i) => [q.slice(0, 2), zm((n, p) => { n.b[i] = [p[0], p[1], ...q.slice(2)]; })]), ...(e.b.length > 2 || e.uz ? e.b.flatMap((q, i) => { const j = (i + 1) % e.b.length; if (!e.uz && i === e.b.length - 1 || q[2]) return []; const s = [(q[0] + e.b[j][0]) / 2, (q[1] + e.b[j][1]) / 2]; return [[s, zm((n, p) => { const x = p[0] - s[0], y = p[1] - s[1]; n.b[i] = [q[0] + x, q[1] + y]; n.b[j] = [e.b[j][0] + x, e.b[j][1] + y, ...e.b[j].slice(2)]; }), 'strana', abs(q[0] - e.b[j][0]) < abs(q[1] - e.b[j][1])]].map(w => Object.assign(w, { i })); }) : [])];
    case 'krivka': return e.b.map((q, i) => [[q[0], q[1]], zm((n, p) => { n.b[i] = [p[0], p[1]]; })]);
    case 'kruh': return [[e.s, zm((n, p) => { n.s = p; })], ...[[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => [[e.s[0] + x * e.r, e.s[1] + y * e.r], zm((n, p) => { n.r = max(EPS, vzd(p, e.s)); })])];
    case 'oblouk': return [[e.s, zm((n, p) => { n.s = p; })], ...['a0', 'a1'].map(k => [[e.s[0] + e.r * cos(e[k]), e.s[1] + e.r * sin(e[k])], zm((n, p) => { n[k] = atan2(p[1] - e.s[1], p[0] - e.s[0]); })])];
    case 'srafa': return e.maska || e.hr.reduce((n, h) => n + h.length, 0) > 80 ? [] : e.hr.flatMap((h, i) => h.filter((q, j) => j < h.length - 1 || vzd(q, h[0]) > 1e-9).map((q, j) => [[q[0], q[1]], zm((n, p) => { n.hr[i][j] = [p[0], p[1]]; if (j === 0 && vzd(h[h.length - 1], h[0]) < 1e-9) n.hr[i][h.length - 1] = [p[0], p[1]]; }), 'šrafa']));
    case 'text': case 'blok': return [[e.p, p => preved(e, M.posun(p[0] - e.p[0], p[1] - e.p[1]))]];
    case 'kota': { const { d, A, B } = Vykres.prototype.osaKoty(e), N = [-d[1], d[0]], du = (n, x, y) => { if (n.tp) n.tp = [n.tp[0] + x, n.tp[1] + y]; }; // měřené body, konce kótovací čáry, text
      return [...['a', 'b'].map(k => [e[k], zm((n, p) => { const t = ((p[0] - e[k][0]) * d[0] + (p[1] - e[k][1]) * d[1]) / 2; n[k] = [p[0], p[1]]; if (e.uhel != null) du(n, d[0] * t, d[1] * t); delete n.g; }), 'bod']), ...[A, B].map(q => [q, zm((n, p) => { const t = (p[0] - q[0]) * N[0] + (p[1] - q[1]) * N[1]; n.p = [e.p[0] + N[0] * t, e.p[1] + N[1] * t]; du(n, N[0] * t, N[1] * t); delete n.g; }), 'čára'])]; }
    case 'vyrez': return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [[e.s[0] + i * e.w / 2, e.s[1] + j * e.h / 2], zm((n, p) => { const x = e.s[0] - i * e.w / 2, y = e.s[1] - j * e.h / 2, m = e.vm / e.h; n.w = max(5, abs(p[0] - x)); n.h = max(5, abs(p[1] - y)); n.s = [(p[0] + x) / 2, (p[1] + y) / 2]; n.vm = n.h * m; n.stred = [e.stred[0] + (n.s[0] - e.s[0]) * m, e.stred[1] + (n.s[1] - e.s[1]) * m]; })]);
  }
  return [];
};

// Kóty na stejné kótovací čáře, které mají s bodem k ('a' nebo 'b') kóty e společný konec: [[kóta, p => nová kóta]]. Měřený bod souseda se posune
// stejně podél čáry; když leží na stejném místě, posune se celý. Celková kóta na jiné čáře do řetězce nepatří.
const sousedniKoty = (prvky, e, k, tol = 1e-6) => { // soused = stejná hladina, stejná kótovací čára, společný konec a pokračování na druhou stranu. Když jich je víc, není jasné, který do řetězce patří, a nevrátí se žádný.
  const osa = q => Vykres.prototype.osaKoty(q), O = osa(e), d = O.d, K = k === 'a' ? O.A : O.B, Z = k === 'a' ? O.B : O.A, smer = q => (q[0] - K[0]) * d[0] + (q[1] - K[1]) * d[1], o = [];
  for (const q of prvky) { if (q === e || q.t !== 'kota' || q.hl !== e.hl) continue; const R = osa(q); if (abs(d[0] * R.d[1] - d[1] * R.d[0]) > 1e-6) continue;
    const j = vzd(R.A, K) <= tol ? 'a' : vzd(R.B, K) <= tol ? 'b' : null; if (!j || smer(j === 'a' ? R.B : R.A) * smer(Z) >= 0) continue; const f = uchopy0(q).find(u => u[2] === 'bod' && u[0] === q[j])[1], w = q[j];
    o.push([q, vzd(w, e[k]) <= tol ? f : p => { const t = (p[0] - w[0]) * d[0] + (p[1] - w[1]) * d[1]; return f([w[0] + d[0] * t, w[1] + d[1] * t]); }]); }
  return o.length === 1 ? o : [];
};

// Úhlová kóta mezi dvěma úsečkami: oblouk v té výseči, kde leží bod q, vynášecí čáry, čárky na koncích a úhel ve stupních
const uhlovaKota = (a1, b1, a2, b2, q, o) => {
  const I = prusecik(a1, b1, a2, b2, false), r = I && vzd(q, I); if (!I || !(r > EPS)) return null; const nor = u => ((u % TAU) + TAU) % TAU;
  const P = [[a1, b1], [a2, b2]].flatMap(([a, b], i) => { const u = atan2(b[1] - a[1], b[0] - a[0]); return [[nor(u), i], [nor(u + PI), i]]; }).sort((x, y) => x[0] - y[0]), aq = nor(atan2(q[1] - I[1], q[0] - I[0]));
  let k = 0; for (let j = 0; j < 4; j++) { const d = nor(P[(j + 1) % 4][0] - P[j][0]); if (nor(aq - P[j][0]) <= d) { k = j; break; } }
  const z = P[k][0], roz = nor(P[(k + 1) % 4][0] - z), st = roz * 180 / PI, g = [], hl = o.hl, cara = (a, b) => g.push({ t: 'cara', hl, b: [a, b], uz: false }), na = (u, d) => [I[0] + cos(u) * d, I[1] + sin(u) * d];
  g.push({ t: 'oblouk', hl, s: I, r, a0: z, a1: z + roz });
  for (const [u, i] of [P[k], P[(k + 1) % 4]]) {
    const usek = i ? [a2, b2] : [a1, b1], dal = max(0, ...usek.map(p => (p[0] - I[0]) * cos(u) + (p[1] - I[1]) * sin(u))); if (r > dal + o.exo) cara(na(u, dal + o.exo), na(u, r + o.exe));
    const c = na(u, r), t = [cos(u + PI / 4) * o.asz * Math.SQRT1_2, sin(u + PI / 4) * o.asz * Math.SQRT1_2]; cara([c[0] - t[0], c[1] - t[1]], [c[0] + t[0], c[1] + t[1]]);
  }
  const m = z + roz / 2; let tu = m - PI / 2; while (tu > PI / 2 + 1e-6) tu -= PI; while (tu <= -PI / 2 + 1e-6) tu += PI;
  g.push({ t: 'text', hl, p: na(m, r + o.gap + o.v / 2), v: o.v, s: cislo(st, abs(st - round(st)) < .05 ? 0 : 1) + '°', uhel: tu, zar: 1, svis: 2, styl: o.styl || 'Standard' });
  return g;
};
const prevezmiVzhled = (z, c) => { // MA: vzhled prvku z dá prvku c; kóta dostane i velikost popisu (měřítko)
  const n = kopie(c), hodnota = w => w && typeof w === 'object' ? JSON.parse(JSON.stringify(w)) : w, ber = k => { if (z[k] === undefined) delete n[k]; else n[k] = hodnota(z[k]); }; n.hl = z.hl; ['barva', 'tl', 'typ', 'mt'].forEach(ber);
  if (z.t === c.t && z.t === 'srafa') { n.vzor = z.vzor; n.rady = hodnota(z.rady); } if (z.t === c.t && z.t === 'text') { n.v = z.v; n.styl = z.styl; }
  if (z.t === c.t && z.t === 'kota') { ['v', 'ks', 'kp', 'styl'].forEach(ber); delete n.g; } return n;
};
root.OS = { HYDRO, pulPasu, odsad, prevezmiVzhled, uhlovaKota, Vykres, TAU, M, ACI, nejblizsiACI, VZORY, radyVzoru, srafuj, oblast, preved, kopie, vyskaBodu, rovnobezka, orizni, podelCary, prodluz, zpresni, spoj, zaobli, protahni, prerus, upravRady, bezier, hladka, naUseky, uchopy, sousedniKoty, narovnej, oblouk, zVyduti, prusecik, kolmice, doUsecky, uvnitr, plocha, ram, vzd, cislo };
if (typeof module !== 'undefined') module.exports = root.OS;
})(typeof window !== 'undefined' ? window : globalThis);
