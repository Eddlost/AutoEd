// Terén: připojené výkresy (xref), síť z vrstevnic, roviny se svahy, nové vrstevnice, kubatury a řez.
// Rovina = uzavřená čára a v ní značka OS-ROVINA. Výšku, spád a svahy nese značka v atributech, takže je přečte i jiný CAD.
// Uvnitř se počítá v metrech od místního počátku, výšky v m n. m.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS, { M } = OS, { abs, max, min, hypot, floor, ceil, round, sqrt, cos, sin, atan2, tan, PI } = Math, Z0 = { hl: '0', barva: 0 };

// ── připojené výkresy ──
const jmenoSouboru = c => c.replace(/^.*[\\/]/, '').replace(/\.(dwg|dxf)$/i, '').normalize('NFC').toLowerCase().trim();
const xrefy = v => [...v.bloky.values()].filter(b => b.xref).map(b => ({ b, klic: jmenoSouboru(b.xref), chybi: !b.prvky.length }));
// soubory: Map klíč → výkres. Obsah žije jen v paměti, do souboru se nezapisuje. Výkresy se můžou odkazovat navzájem dokola.
const pripojXrefy = (v, soubory, cesta = []) => {
  let n = 0;
  for (const { b, klic } of xrefy(v)) {
    const z = soubory.get(klic); if (!z || z === v || cesta.includes(klic)) continue; pripojXrefy(z, soubory, [...cesta, klic]);
    const pr = b.nazev + '|', hotove = new Set(), hl = h => { const q = pr + h; if (!v.hladiny.has(q)) { const d = { ...z.hladina(h), nazev: q, docasna: true }; delete d.z; v.hladiny.set(q, d); } return q; };
    const jdi = e => { const k = OS.kopie(e); for (const q of ['z', 'hnd', 'spod']) delete k[q]; k.hl = e.hl === '0' && cesta.length ? '0' : hl(e.hl); if (e.typ && !v.typy.has(e.typ) && z.typy.has(e.typ)) v.typy.set(e.typ, { ...z.typy.get(e.typ), docasna: true }); if (e.styl) { const s = pr + e.styl; if (!v.styly.has(s) && z.styly.has(e.styl)) v.styly.set(s, { ...z.styly.get(e.styl), nazev: s, docasna: true }); if (v.styly.has(s)) k.styl = s; }
      if (e.t === 'kota') k.g = (e.g || z.kresbaKoty(e)).flatMap(jdi); if (e.t === 'blok') { const q = z.bloky.get(e.nazev); if (!q) return []; k.nazev = pr + e.nazev; k.at = (e.at || []).flatMap(jdi); if (!hotove.has(e.nazev)) { hotove.add(e.nazev); v.bloky.set(k.nazev, { nazev: k.nazev, baze: q.baze, prvky: q.prvky.flatMap(jdi), docasny: true }); } } return e.t === 'vyrez' ? [] : [k]; };
    b.prvky = z.model.prvky.flatMap(jdi); b.pripojeno = true; n++;
  }
  v.zahod(); return n;
};

// ── body terénu ──
const GEN = 'Terén ', HL = { nove: GEN + 'nové vrstevnice', hrana: GEN + 'hrana úprav', rovina: GEN + 'roviny', puvodni: GEN + 'původní vrstevnice', rez: GEN + 'řez' };
// Všechny čáry a body s výškou, zvlášť podle toho, odkud jsou: 'výkres' nebo jméno reference
const zdroje = v => {
  const N = v.naMm() / 1000, S = new Map();
  const jdi = (prvky, m, kz, dz, zdroj, hl0) => { for (const e of prvky) {
    if (e.t === 'blok') { const b = v.bloky.get(e.nazev); if (!b || hl0 > 8 || !(b.xref || b.docasny || e.nazev.startsWith('Podklad ')) && zdroj === 'výkres') continue; const c = cos(e.uhel), s = sin(e.uhel), w = M.nasob(m, M.nasob([c * e.sx, s * e.sx, -s * e.sy, c * e.sy, e.p[0], e.p[1]], M.posun(-b.baze[0], -b.baze[1]))); jdi(b.prvky, w, kz * (e.sz ?? abs(e.sx)), dz + kz * (e.ev || 0), zdroj === 'výkres' ? e.nazev : zdroj, hl0 + 1); continue; }
    if (e.ev === undefined && !e.vz3 || e.hl.startsWith(GEN) && e.hl !== HL.puvodni) continue; const f = p => { const q = M.bod(m, p); return [q[0], q[1]]; }, zz = z => (dz + kz * z) * N; let b;
    if (e.t === 'bod') b = [[...f(e.p), zz(e.ev)]]; else if (e.t === 'cara') b = e.ev !== undefined ? OS.narovnej(e.b, e.uz).map(p => [...f(p), zz(e.ev)]) : e.b.map((p, i) => [...f(p), zz(OS.vyskaBodu(e, i))]).filter(q => isFinite(q[2])); else continue;
    const k = e.hl === HL.puvodni ? HL.puvodni : zdroj; if (!S.has(k)) S.set(k, []); S.get(k).push({ b, uz: !!e.uz && e.t === 'cara', ev: e.ev !== undefined, hl: e.hl, e });
  } };
  jdi(v.model.prvky, [1, 0, 0, 1, 0, 0], 1, 0, 'výkres', 0);
  for (const [k, L] of S) { // výkres v metrech čtený jako milimetry; ustřelené výšky pryč
    let h = L.map(q => q.b[0][2]).sort((a, b) => a - b), s = h[h.length >> 1]; const t = s > 0 && s < 9 && h[h.length - 1] < 9 ? 1000 : 1; if (t > 1) { for (const q of L) for (const p of q.b) p[2] *= t; s *= t; } S.set(k, L.filter(q => q.b.every(p => abs(p[2] - s) < 300)));
  }
  return S;
};
const vyberZdroj = S => S.has(HL.puvodni) ? HL.puvodni : [...S].filter(q => q[1].length > 2).sort((a, b) => b[1].length - a[1].length).map(q => q[0])[0];

// ── trojúhelníková síť (Delaunay, postupné vkládání) ──
const smer = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const vKruhu = (a, b, c, d) => { const ax = a[0] - d[0], ay = a[1] - d[1], bx = b[0] - d[0], by = b[1] - d[1], cx = c[0] - d[0], cy = c[1] - d[1]; return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay) > 1e-12; };
const sit = (body, maxHrana = 25) => {
  const r = OS.ram(body), W = max(r[2] - r[0], r[3] - r[1], 1), sx = (r[0] + r[2]) / 2, sy = (r[1] + r[3]) / 2, P = [[sx - 40 * W, sy - 30 * W, 0], [sx + 40 * W, sy - 30 * W, 0], [sx, sy + 50 * W, 0]], T = [0, 1, 2], S = [-1, -1, -1]; // S[3t+i] = soused proti vrcholu i
  const g = max(1, ceil(sqrt(body.length / 8))), poradi = body.map((p, i) => { const x = min(g - 1, floor((p[0] - r[0]) / W * g)), y = min(g - 1, floor((p[1] - r[1]) / W * g)); return [y * g + (y % 2 ? g - 1 - x : x), i]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let posl = 0, nah = 1;
  const trese = () => { nah = nah * 16807 % 2147483647; return (nah / 2147483647 - .5) * 2e-4; }, vymen = (t, stary, novy) => { if (t < 0) return; for (let i = 0; i < 3; i++) if (S[3 * t + i] === stary) { S[3 * t + i] = novy; return; } };
  for (const [, i] of poradi) {
    const p = [body[i][0] + trese(), body[i][1] + trese(), body[i][2]]; let t = posl, kroku = 0;
    for (;;) { let dal = -1; for (let k = 0; k < 3; k++) if (smer(P[T[3 * t + (k + 1) % 3]], P[T[3 * t + (k + 2) % 3]], p) < 0 && S[3 * t + k] >= 0) { dal = S[3 * t + k]; break; } if (dal < 0 || ++kroku > T.length) break; t = dal; }
    const [a, b, c] = [T[3 * t], T[3 * t + 1], T[3 * t + 2]]; if ([a, b, c].some(q => hypot(P[q][0] - p[0], P[q][1] - p[1]) < 1e-3)) { posl = t; continue; }
    const n = P.push(p) - 1, [sa, sb, sc] = [S[3 * t], S[3 * t + 1], S[3 * t + 2]], t1 = T.length / 3, t2 = t1 + 1; T[3 * t] = a; T[3 * t + 1] = b; T[3 * t + 2] = n; T.push(b, c, n, c, a, n); S[3 * t] = t1; S[3 * t + 1] = t2; S[3 * t + 2] = sc; S.push(t2, t, sa, t, t1, sb); vymen(sa, t, t1); vymen(sb, t, t2);
    const fronta = [t, t1, t2]; let pojistka = 0; while (fronta.length && pojistka++ < 1e4) { const u = fronta.pop(), o = S[3 * u + 2]; if (o < 0 || T[3 * u + 2] !== n) continue; let k = 0; while (S[3 * o + k] !== u) k++; const d = T[3 * o + k], x = T[3 * u], y = T[3 * u + 1]; if (!vKruhu(P[x], P[y], P[n], P[d])) continue;
      const uA = S[3 * u], uB = S[3 * u + 1], oX = S[3 * o + (k + 1) % 3], oY = S[3 * o + (k + 2) % 3], [vx, vy] = T[3 * o + (k + 1) % 3] === x ? [oX, oY] : [oY, oX]; // vx = soused hrany d–y, vy = d–x
      T[3 * u + 1] = d; S[3 * u] = o; S[3 * u + 1] = uB; S[3 * u + 2] = vy; T[3 * o] = d; T[3 * o + 1] = y; T[3 * o + 2] = n; S[3 * o] = uA; S[3 * o + 1] = u; S[3 * o + 2] = vx; vymen(vy, o, u); vymen(uA, u, o); fronta.push(u, o); }
    posl = t;
  }
  const tr = []; for (let t = 0; t < T.length; t += 3) { const q = [T[t], T[t + 1], T[t + 2]]; if (q.some(i => i < 3)) continue; const [a, b, c] = q.map(i => P[i]); if (max(hypot(a[0] - b[0], a[1] - b[1]), hypot(b[0] - c[0], b[1] - c[1]), hypot(c[0] - a[0], c[1] - a[1])) <= maxHrana) tr.push([a, b, c]); }
  return tr;
};
// Terén z výkresu: { tr, x0, y0, N, zdroj, krok, h(p) } – h bere bod ve výkresu, vrací m n. m. nebo null
const teren = (v, zdroj) => {
  const S = zdroje(v); zdroj = zdroj && S.has(zdroj) ? zdroj : vyberZdroj(S); if (!zdroj) return null; const L = S.get(zdroj), N = v.naMm() / 1000, [x0, y0] = L[0].b[0], body = [];
  for (const q of L) { const b = q.b.map(p => [(p[0] - x0) * N, (p[1] - y0) * N, p[2]]); if (q.uz && b.length > 2) b.push(b[0]); b.forEach((p, i) => { if (i) { const a = b[i - 1], n = min(200, ceil(hypot(p[0] - a[0], p[1] - a[1]) / 1)); for (let k = 1; k < n; k++) body.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n, a[2] + (p[2] - a[2]) * k / n]); } body.push(p); }); }
  if (body.length < 3) return null; const tr = sit(body), vr = [...new Set(L.filter(q => q.ev && q.b.length > 1).map(q => round(q.b[0][2] * 1000) / 1000))].sort((a, b) => a - b), roz = {}; vr.slice(1).forEach((h, i) => { const d = round((h - vr[i]) * 1000) / 1000; roz[d] = (roz[d] || 0) + 1; }); const krok = +((Object.entries(roz).sort((a, b) => b[1] - a[1])[0] || [1])[0]);
  const G = new Map(), B = 4; tr.forEach(t => { const o = OS.ram(t); for (let i = floor(o[0] / B); i <= floor(o[2] / B); i++) for (let j = floor(o[1] / B); j <= floor(o[3] / B); j++) { const k = i + ',' + j; G.has(k) ? G.get(k).push(t) : G.set(k, [t]); } });
  const hm = (x, y) => { for (const t of G.get(floor(x / B) + ',' + floor(y / B)) || []) { const h = vTroj(t, x, y); if (h !== null) return h; } return null; };
  return { tr, x0, y0, N, zdroj, krok: krok > 0 && krok <= 5 ? krok : 1, car: L.length, hm, h: p => hm((p[0] - x0) * N, (p[1] - y0) * N), doM: p => [(p[0] - x0) * N, (p[1] - y0) * N], zM: p => [p[0] / N + x0, p[1] / N + y0], L };
};
const vTroj = ([a, b, c], x, y) => { const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (abs(d) < 1e-12) return null; const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, w = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d; return u >= -1e-9 && w >= -1e-9 && u + w <= 1 + 1e-9 ? a[2] + u * (b[2] - a[2]) + w * (c[2] - a[2]) : null; };

// ── roviny ──
const JMENO = /^OS-ROVINA(-S)?$/, cis = (s, d) => { const h = parseFloat(String(s ?? '').replace(/\s/g, '').replace('−', '-').replace(',', '.')); return isFinite(h) ? h : d; };
const rovina = e => { if (!e || e.t !== 'blok' || !JMENO.test(e.nazev)) return null; const h = OS.hodnotyBloku(e), r = (h.ROHY || '').split(/[;\s]+/).filter(Boolean).map(q => cis(q)); return { vyska: cis(h.VYSKA, 0), spad: max(0, cis(h.SPAD, 0)), smer: e.uhel, vykop: max(0, cis(h.VYKOP, 1)), nasyp: max(0, cis(h.NASYP, 1.5)), rohy: r.length > 2 && r.every(isFinite) ? r : null }; };
const POLE = [['VYSKA', 'Výška (m n. m.)'], ['SPAD', 'Spád (%)'], ['VYKOP', 'Svah výkopu 1 : n'], ['NASYP', 'Svah násypu 1 : n'], ['ROHY', 'Výšky v rozích']];
const vytvorRovinu = (v, o, p, k, styl) => { // k = jednotek výkresu na 1 mm papíru
  if (!v.hladiny.has(HL.rovina)) v.hladiny.set(HL.rovina, { nazev: HL.rovina, barva: 3, tl: .25, typ: 'Continuous', vid: true, zamek: false, tisk: true, zm: true });
  const n = 'OS-ROVINA' + (o.spad && !o.rohy ? '-S' : ''), hod = { VYSKA: OS.cislo(o.vyska, 2), SPAD: OS.cislo(o.spad, 1) + ' %', VYKOP: String(o.vykop).replace('.', ','), NASYP: String(o.nasyp).replace('.', ','), ROHY: (o.rohy || []).map(q => OS.cislo(q, 2)).join(' ') }, t = (tag, i, s) => ({ t: 'text', tag, s, v: i ? 2 : 2.5, uhel: 0, zar: 1, svis: i ? 3 : 1, styl, ...Z0, tl: -2, ...(i > 1 || i === 1 && !(o.spad && !o.rohy) ? { skryty: true } : {}) });
  if (!v.bloky.has(n)) v.bloky.set(n, { nazev: n, baze: [0, 0], prvky: [{ t: 'kruh', s: [0, 0], r: .8, ...Z0, tl: .25 }, ...(n.endsWith('S') ? [{ t: 'cara', b: [[0, 0], [9, 0]], uz: false, ...Z0, tl: .25 }, { t: 'cara', b: [[7, .8], [9, 0], [7, -.8]], uz: false, ...Z0, tl: .25 }] : []), ...POLE.map(([tag, vyzva], i) => ({ ...t(tag, i, ''), p: [0, i ? -1.6 : 1.6], sablona: true, vyzva }))] });
  return { t: 'blok', nazev: n, hl: HL.rovina, p: [p[0], p[1]], sx: k, sy: k, uhel: o.smer || 0, at: POLE.map(([tag], i) => ({ ...t(tag, i, hod[tag]), v: (i ? 2 : 2.5) * k, p: [p[0], p[1] + (i ? -1.6 : 1.6) * k] })) };
};
const obrysRoviny = (v, p) => v.model.prvky.filter(e => e.t === 'cara' && e.uz && !e.hl.startsWith(HL.hrana) && e.hl !== HL.nove).map(e => ({ e, b: OS.narovnej(e.b, true) })).filter(q => OS.uvnitr(p, [q.b])).sort((a, b) => abs(OS.plocha(a.b)) - abs(OS.plocha(b.b)))[0] || null;
const roviny = v => v.model.prvky.filter(rovina).map(e => { const o = obrysRoviny(v, e.p); return { e, ...rovina(e), obrys: o && o.e, b: o && o.b }; });
// Bod uvnitř obrysu pro značku: střed, a když padne ven, střed nejdelší vodorovné příčky
const stredObrysu = b => { const r = OS.ram(b), t = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; if (OS.uvnitr(t, [b])) return t; let nej = null; for (let k = 1; k < 20; k++) { const y = r[1] + (r[3] - r[1]) * k / 20, x = []; b.forEach((a, i) => { const c = b[(i + 1) % b.length]; if ((a[1] > y) !== (c[1] > y)) x.push(a[0] + (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1])); }); x.sort((a, c) => a - c); for (let i = 0; i + 1 < x.length; i += 2) if (!nej || x[i + 1] - x[i] > nej[0]) nej = [x[i + 1] - x[i], [(x[i] + x[i + 1]) / 2, y]]; } return nej ? nej[1] : t; };
// Plocha proložená výškami v rozích (mean value souřadnice): na hranách lineární, rovinu zachová přesně
const prolozena = (b, h) => (x, y) => { let sw = 0, sh = 0; const n = b.length, d = b.map(q => [q[0] - x, q[1] - y]), r = d.map(q => hypot(q[0], q[1])); for (let i = 0; i < n; i++) if (r[i] < 1e-6) return h[i]; const t = d.map((q, i) => { const w = d[(i + 1) % n]; const k = q[0] * w[1] - q[1] * w[0], s = q[0] * w[0] + q[1] * w[1]; return [k, s]; }); for (let i = 0; i < n; i++) if (abs(t[i][0]) < 1e-9 && t[i][1] < 0) { const j = (i + 1) % n; return (h[i] * r[j] + h[j] * r[i]) / (r[i] + r[j]); } const T = t.map(([k, s]) => tan(atan2(k, s) / 2)); for (let i = 0; i < n; i++) { const w = (T[(i + n - 1) % n] + T[i]) / r[i]; sw += w; sh += w * h[i]; } return sh / sw; };
const plochaRoviny = (T, r) => { const b = r.b.map(T.doM), p = T.doM(r.e ? r.e.p : r.p); if (r.rohy) { const o = r.obrys ? r.obrys.b.map(T.doM) : b; if (o.length === r.rohy.length) return { b, h: prolozena(o, r.rohy), ...r }; return { b, chyba: `má ${o.length} rohů, ale ${r.rohy.length} výšek` }; } const c = cos(r.smer || 0) * r.spad / 100, s = sin(r.smer || 0) * r.spad / 100; return { ...r, b, h: (x, y) => r.vyska - c * (x - p[0]) - s * (y - p[1]) }; };
const kHrane = (b, x, y) => { let nej = 1 / 0, qx = 0, qy = 0; for (let i = 0; i < b.length; i++) { const a = b[i], c = b[(i + 1) % b.length], dx = c[0] - a[0], dy = c[1] - a[1], l = dx * dx + dy * dy, t = l ? max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0, ux = a[0] + dx * t, uy = a[1] + dy * t, d = (x - ux) * (x - ux) + (y - uy) * (y - uy); if (d < nej) { nej = d; qx = ux; qy = uy; } } return [sqrt(nej), qx, qy]; };
// Nová výška v bodě: uvnitř plocha roviny; venku původní terén sevřený mezi svah výkopu a svah násypu. Svah 0 = opěrná zeď, okolí se nemění.
const novaVyska = (R, zo, x, y) => { let hor = 1 / 0, dol = -1 / 0; for (const r of R) { if (OS.uvnitr([x, y], [r.b])) return r.h(x, y); const [d, qx, qy] = kHrane(r.b, x, y), h = r.h(qx, qy); if (r.vykop) hor = min(hor, h + d / r.vykop); if (r.nasyp) dol = max(dol, h - d / r.nasyp); } return max(min(zo, hor), min(dol, hor)); };
const PRES = 25e4;
const spocti = (T, seznam, { jemne = true } = {}) => {
  const R = seznam.map(r => plochaRoviny(T, r)), chyby = R.filter(r => r.chyba).map(r => r.chyba); const D = R.filter(r => !r.chyba); if (!D.length) return { chyby, prazdne: true };
  const o = OS.ram(D.flatMap(r => r.b)); let dosah = 1; for (const r of D) for (const [x, y] of [...r.b, ...r.b.map((q, i) => { const c = r.b[(i + 1) % r.b.length]; return [(q[0] + c[0]) / 2, (q[1] + c[1]) / 2]; })]) { const z = T.hm(x, y); if (z !== null) dosah = max(dosah, abs(z - r.h(x, y)) * max(r.vykop, r.nasyp) * 1.8 + 1.5); } dosah = min(40, dosah);
  const X = o[0] - dosah, Y = o[1] - dosah, w = o[2] - o[0] + 2 * dosah, h = o[3] - o[1] + 2 * dosah, k = max(jemne ? .1 : .25, sqrt(w * h / (jemne ? PRES : 2e4))), nx = ceil(w / k) + 1, ny = ceil(h / k) + 1, zo = new Float64Array(nx * ny).fill(NaN), zn = new Float64Array(nx * ny).fill(NaN);
  for (const t of T.tr) { const q = OS.ram(t); if (q[2] < X || q[0] > X + w || q[3] < Y || q[1] > Y + h) continue; for (let j = max(0, ceil((q[1] - Y) / k - 1e-9)); j <= min(ny - 1, floor((q[3] - Y) / k + 1e-9)); j++) for (let i = max(0, ceil((q[0] - X) / k - 1e-9)); i <= min(nx - 1, floor((q[2] - X) / k + 1e-9)); i++) { const z = vTroj(t, X + i * k, Y + j * k); if (z !== null) zo[j * nx + i] = z; } }
  let vykop = 0, nasyp = 0, mimo = 0, zmeneno = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i, x = X + i * k, y = Y + j * k; if (isNaN(zo[c])) { if (D.some(r => OS.uvnitr([x, y], [r.b]))) mimo++; continue; } const z = zn[c] = novaVyska(D, zo[c], x, y), d = z - zo[c]; if (d > 0) nasyp += d; else vykop -= d; if (abs(d) > .005) zmeneno++; }
  return { X, Y, k, nx, ny, zo, zn, R: D, vykop: vykop * k * k, nasyp: nasyp * k * k, plocha: zmeneno * k * k, mimo: mimo * k * k, chyby };
};
// Výška, při které se výkop rovná násypu
const vyrovnej = (T, seznam, i) => { const b = seznam[i].b.map(T.doM), z = b.map(q => T.hm(...q)).filter(q => q !== null); if (!z.length) return null; let a = min(...z) - 2, c = max(...z) + 2; for (let n = 0; n < 22; n++) { const s = (a + c) / 2, q = spocti(T, seznam.map((r, j) => j === i ? { ...r, vyska: s } : r), { jemne: false }); if (q.nasyp > q.vykop) c = s; else a = s; } return round((a + c) / 2 * 100) / 100; };

// ── vrstevnice z mřížky ──
const zjednodus = (b, e) => { if (b.length < 3) return b; const drz = new Uint8Array(b.length), z = [[0, b.length - 1]]; drz[0] = drz[b.length - 1] = 1; while (z.length) { const [i, j] = z.pop(), a = b[i], c = b[j], dx = c[0] - a[0], dy = c[1] - a[1], l = hypot(dx, dy); let nej = e, k = -1; for (let q = i + 1; q < j; q++) { const d = l > 1e-9 ? abs((b[q][0] - a[0]) * dy - (b[q][1] - a[1]) * dx) / l : hypot(b[q][0] - a[0], b[q][1] - a[1]); if (d > nej) { nej = d; k = q; } } if (k > 0) { drz[k] = 1; z.push([i, k], [k, j]); } } return b.filter((_, i) => drz[i]); };
const cary = (g, pole, uroven, smi) => { // marching squares → navázané lomené čáry v metrech
  const { nx, ny, X, Y, k } = g, u = uroven + 1e-6, body = new Map(), sou = new Map(), pridej = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) sou.has(p) ? sou.get(p).push(q) : sou.set(p, [q]); };
  const hr = (a, b) => { const kl = a < b ? a * 2 + (b - a === 1 ? 0 : 1) : b * 2 + (a - b === 1 ? 0 : 1); if (!body.has(kl)) { const t = (u - pole[a]) / (pole[b] - pole[a]), xa = a % nx, ya = floor(a / nx), xb = b % nx, yb = floor(b / nx); body.set(kl, [X + (xa + (xb - xa) * t) * k, Y + (ya + (yb - ya) * t) * k]); } return kl; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx + 1, d = a + nx, A = pole[a], B = pole[b], C = pole[c], D = pole[d]; if (isNaN(A + B + C + D) || smi && !smi(a, b, c, d)) continue; const m = (A > u ? 1 : 0) | (B > u ? 2 : 0) | (C > u ? 4 : 0) | (D > u ? 8 : 0); if (!m || m === 15) continue;
    const e = [[a, b], [b, c], [d, c], [a, d]], s = (p, q) => pridej(hr(...e[p]), hr(...e[q])), st = (A + B + C + D) / 4 > u; switch (m) { case 1: case 14: s(3, 0); break; case 2: case 13: s(0, 1); break; case 3: case 12: s(3, 1); break; case 4: case 11: s(1, 2); break; case 6: case 9: s(0, 2); break; case 7: case 8: s(3, 2); break; case 5: st ? (s(3, 2), s(0, 1)) : (s(3, 0), s(1, 2)); break; case 10: st ? (s(3, 0), s(1, 2)) : (s(3, 2), s(0, 1)); } }
  const v = [], hotovo = new Set(), jdi = z => { const c = [z]; hotovo.add(z); let p = z; for (;;) { const q = (sou.get(p) || []).find(w => !hotovo.has(w)); if (q === undefined) break; hotovo.add(q); c.push(q); p = q; } return [c, c.length > 2 && sou.get(p).includes(z)]; };
  for (const z of [...sou.keys()].filter(q => sou.get(q).length === 1).concat([...sou.keys()])) { if (hotovo.has(z)) continue; const [c, uz] = jdi(z), b = c.map(q => body.get(q)); if (uz) { const n = b.length >> 1, e = min(.03, k / 3); v.push({ b: [...zjednodus(b.slice(0, n + 1), e).slice(0, -1), ...zjednodus([...b.slice(n), b[0]], e).slice(0, -1)], uz: true }); } else v.push({ b: zjednodus(b, min(.03, k / 3)), uz: false }); }
  return v.filter(q => q.b.length > 1);
};
const vrstevnice = (g, krok, jenZmena = true) => { let a = 1 / 0, b = -1 / 0; for (const z of g.zn) if (z === z) { if (z < a) a = z; if (z > b) b = z; } const v = [], smi = jenZmena ? (...q) => q.some(c => abs(g.zn[c] - g.zo[c]) > .01) : null; for (let n = ceil(a / krok); n * krok <= b; n++) { const h = round(n * krok * 1000) / 1000; for (const c of cary(g, g.zn, h, smi)) v.push({ ...c, h }); } return v; };
const hranaUprav = g => { const d = g.zn.map((z, i) => abs(z - g.zo[i])); return cary(g, d, .02).filter(c => c.b.length > 3); };

// ── do výkresu ──
const hladinaT = (v, n, barva, tl, typ = 'Continuous') => { if (!v.hladiny.has(n)) v.hladiny.set(n, { nazev: n, barva, tl, typ, vid: true, zamek: false, tisk: true, zm: true }); return n; };
const prepocti = (v, { krok, k, styl, zdroj } = {}) => { // → { smaz, nove, info }
  const T = teren(v, zdroj); if (!T) throw new Error('Ve výkresu nejsou vrstevnice s výškou. Připoj výkres s vrstevnicemi (XR).'); const R = roviny(v).filter(r => r.b), smaz = v.model.prvky.filter(e => e.hl === HL.nove || e.hl === HL.hrana), bez = roviny(v).length - R.length;
  if (!R.length) return { smaz, nove: [], info: { roviny: 0, bez } }; const g = spocti(T, R); if (g.prazdne) throw new Error('Rovina ' + g.chyby[0] + '.'); krok = krok || T.krok; const nove = [], E = h => h / T.N, hl1 = hladinaT(v, HL.nove, 1, .18), hl2 = hladinaT(v, HL.hrana, 8, .25, 'DASHED');
  for (const c of vrstevnice(g, krok)) { const hlavni = abs(c.h - round(c.h)) < 1e-6, b = c.b.map(T.zM), l = b.reduce((s, p, i) => i ? s + hypot(p[0] - b[i - 1][0], p[1] - b[i - 1][1]) : 0, 0); if (l < 2 * k) continue; nove.push({ t: 'cara', hl: hl1, b, uz: c.uz, ev: E(c.h), ...(hlavni ? { tl: .35 } : {}) });
    if (hlavni && l > 25 * k) { let s = 0, i = 1; while (i < b.length - 1 && (s += hypot(b[i][0] - b[i - 1][0], b[i][1] - b[i - 1][1])) < l / 2) i++; let u = atan2(b[i][1] - b[i - 1][1], b[i][0] - b[i - 1][0]); if (cos(u) < -1e-6) u += PI; nove.push({ t: 'text', hl: hl1, s: OS.cislo(c.h, 0), v: 2 * k, p: [(b[i][0] + b[i - 1][0]) / 2, (b[i][1] + b[i - 1][1]) / 2], uhel: u, zar: 1, svis: 1, styl }); } }
  for (const c of hranaUprav(g)) nove.push({ t: 'cara', hl: hl2, b: c.b.map(T.zM), uz: c.uz });
  const r = OS.ram(R.flatMap(q => q.b)); if (g.vykop + g.nasyp > .05) nove.push({ t: 'text', hl: hl2, s: `výkop ${OS.cislo(g.vykop, 0)} m³, násyp ${OS.cislo(g.nasyp, 0)} m³`, v: 2.5 * k, p: [(r[0] + r[2]) / 2, r[1] + 1.5 * k], uhel: 0, zar: 1, svis: 1, styl });
  return { smaz, nove, info: { roviny: R.length, bez, vykop: g.vykop, nasyp: g.nasyp, plocha: g.plocha, mimo: g.mimo, chyby: g.chyby, krok, zdroj: T.zdroj }, g, T };
};
const doVykresu = (v, zdroj) => { const T = teren(v, zdroj); if (!T || T.zdroj === HL.puvodni) return null; const hl = hladinaT(v, HL.puvodni, 8, .13), o = { t: 'cara', hl }; return T.L.filter(q => q.b.length > 1).map(q => ({ ...o, b: q.b.map(p => [p[0], p[1]]), uz: q.uz, ...(q.ev ? { ev: q.b[0][2] / T.N, ...(abs(q.b[0][2] - round(q.b[0][2])) < 1e-6 ? { tl: .3 } : {}) } : { vz3: q.b.map(p => [p[0], p[1], p[2] / T.N]) }) })).flatMap(e => e.vz3 && e.b.length > 2 ? e.b.slice(1).map((p, i) => ({ ...o, uz: false, b: [e.b[i], p], vz3: [e.vz3[i], e.vz3[i + 1]] })) : [e]); };
const vyskaV = (T, R, p) => { const z = T.h(p); if (z === null) return null; const [x, y] = T.doM(p); return { puvodni: z, nova: R.length ? novaVyska(R, z, x, y) : z }; };
const pripravRoviny = (v, T) => roviny(v).filter(r => r.b).map(r => plochaRoviny(T, r)).filter(r => !r.chyba);
const rezTerenem = (v, T, a, b) => { const R = pripravRoviny(v, T), l = hypot(b[0] - a[0], b[1] - a[1]), n = min(2000, max(2, ceil(l * T.N / .1))), o = []; for (let i = 0; i <= n; i++) { const t = i / n, h = vyskaV(T, R, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); if (h) o.push([l * t, h.puvodni, h.nova]); } return o; };
const kresliRez = (v, T, o, k, styl) => { // počátek vlevo dole, výška i délka ve stejném měřítku
  const hl = hladinaT(v, HL.rez, 7, .18), h0 = floor(min(...o.flatMap(q => [q[1], q[2]])) - .5), y = h => (h - h0) / T.N, L = o[o.length - 1][0], c = (i, vl) => ({ t: 'cara', hl, uz: false, b: zjednodus(o.map(q => [q[0], y(q[i])]), .01 / T.N), ...vl }), t = (s, x, yy, dalsi) => ({ t: 'text', hl, s, v: 2 * k, p: [x, yy], uhel: 0, zar: 0, svis: 2, styl, ...dalsi }), K = o[o.length - 1];
  return [c(1, { typ: 'DASHED', tl: .25, barva: 8 }), c(2, { tl: .5 }), { t: 'cara', hl, uz: false, b: [[0, 0], [L, 0]] }, t(`srovnávací rovina ${OS.cislo(h0, 2)}`, 0, -2.5 * k), t(OS.cislo(o[0][2], 2), -1.5 * k, y(o[0][2]), { zar: 2 }), t(OS.cislo(K[2], 2), L + 1.5 * k, y(K[2])), t('- - původní terén, —— nový terén', L, -2.5 * k, { zar: 2 })];
};
// Výšky z textů u rohů (793,15): ke každému rohu nejbližší číslo do 2 m
const vyskyURohu = (v, e, T) => { const tx = v.model.prvky.filter(q => q.t === 'text' && /^\s*\d{2,4}[.,]\d{2}\s*$/.test(q.s)).map(q => { const r = v.ramTextu(q); return [cis(q.s), [(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2]]; }), o = e.b.map(p => { let n = null, d = 2 / T.N; for (const [h, q] of tx) { const l = hypot(q[0] - p[0], q[1] - p[1]); if (l < d) { d = l; n = h; } } return n; }); return o.length < 13 && o.every(h => h !== null) ? o : null; };

Object.assign(OS, { xrefy, pripojXrefy, jmenoSouboru, HLADINY_TERENU: HL, zdrojeTerenu: zdroje, teren, sit, rovina, vytvorRovinu, obrysRoviny, roviny, stredObrysu, spoctiTeren: spocti, vyrovnejRovinu: vyrovnej, vrstevniceZMrizky: vrstevnice, prepoctiTeren: prepocti, vrstevniceDoVykresu: doVykresu, vyskaV, pripravRoviny, rezTerenem, kresliRez, vyskyURohu, cisloZ: cis });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
