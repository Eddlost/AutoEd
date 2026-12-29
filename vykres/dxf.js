// DXF: čtení a zápis. Otevřený soubor zůstává v paměti celý; při uložení se přepíše jen to, co se změnilo.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS, { Vykres, M, narovnej, preved } = OS;
const PI = Math.PI, st = PI / 180, { cos, sin, atan2, hypot, abs, max, min } = Math, hex = n => n.toString(16).toUpperCase();
const FORMATY = { A4: [210, 297], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841] };

const dekoduj = buf => {
  const b = new Uint8Array(buf), zac = new TextDecoder('latin1').decode(b.subarray(0, 4000));
  if (/^AC10\d\d/.test(zac)) throw new Error('Tohle je DWG. Ulož ho ve svém CADu jako DXF a otevři ten.');
  if (/^\w+ Binary DXF/.test(zac)) throw new Error('Binární DXF neumím. Ulož ho jako textové DXF.');
  if (!/^\s*(0|999)\r?\n/.test(zac.replace(/^ï»¿/, ''))) throw new Error('Tohle není DXF.');
  const ver = +(zac.match(/\$ACADVER\s+1\s+AC(\d+)/) || [, 1032])[1], kod = (zac.match(/\$DWGCODEPAGE\s+3\s+ANSI_(\d+)/) || [, 1250])[1];
  if (ver < 1021) try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { } // starší verze uložená tady (nebo jinde) v UTF-8
  return new TextDecoder(ver >= 1021 ? 'utf-8' : 'windows-' + kod).decode(b);
};
const znaky = s => s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoOkK]/g, '').replace(/%%%/g, '%').replace(/\^I/g, '  ');
const ciste = s => { // text bez formátovacích značek MTEXT
  const tucne = /\\f[^;]*\|b1/i.test(s), t = s.replace(/\\\\/g, '\u0001').replace(/\\\{/g, '\u0002').replace(/\\\}/g, '\u0003').replace(/\\P/g, '\n').replace(/\\~/g, ' ')
    .replace(/\\S([^;]*);/g, (_, x) => x.replace(/\^\s*$/, '').replace(/^\s*\^/, '').replace(/[\^#]/, '/')).replace(/\\U\+/g, '\u0004').replace(/\\[ACcFfHTQWpN][^;\\{}]*;/g, '').replace(/\\[LlOoKkNX]/g, '').replace(/[{}]/g, '').replace(/\u0004/g, '\\U+');
  return [znaky(t).replace(/\u0001/g, '\\').replace(/\u0002/g, '{').replace(/\u0003/g, '}'), tucne];
};
const krivka = (p, ctrl, w, uzly, n) => { // B-spline: de Boor
  const a = uzly[p], b = uzly[uzly.length - 1 - p], v = [];
  for (let i = 0; i <= n; i++) {
    const u = min(b - (b - a) * 1e-9, a + (b - a) * i / n); let k = p; while (k < ctrl.length - 1 && uzly[k + 1] <= u) k++;
    const d = []; for (let j = 0; j <= p; j++) { const c = ctrl[k - p + j], q = w[k - p + j] || 1; d.push([c[0] * q, c[1] * q, q]); }
    for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) { const i0 = k - p + j, den = uzly[i0 + p - r + 1] - uzly[i0], t = den ? (u - uzly[i0]) / den : 0; for (let q = 0; q < 3; q++) d[j][q] = d[j - 1][q] * (1 - t) + d[j][q] * t; }
    v.push([d[p][0] / d[p][2], d[p][1] / d[p][2]]);
  }
  return v;
};
const elipsa = (s, o, k, a, b) => { let d = b - a; while (d <= 1e-9) d += 2 * PI; const n = max(8, Math.ceil(d / (PI / 36))), v = []; for (let i = 0; i <= n; i++) { const t = a + d * i / n; v.push([s[0] + cos(t) * o[0] - sin(t) * k * o[1], s[1] + cos(t) * o[1] + sin(t) * k * o[0]]); } return v; };

// ── čtení ──
// CAD programy k blokům přibalují náhledové obrázky, klidně stovky MB. K ničemu nejsou, výkres by jen zahltily.
const bezNahledu = t => {
  if (t.length < 5e6) return t; const z = t.search(/\r?\n\s*2\r?\nBLOCK_RECORD\r?\n/); if (z < 0) return t; const k = t.indexOf('ENDTAB', z); if (k < 0) return t; const v = []; let i = z, pryc = 0;
  while (i < k) { const j = t.indexOf('\n310', i); if (j < 0 || j > k) { v.push(t.slice(i, k)); break; } const a = t.indexOf('\n', j + 1), b = a < 0 ? -1 : t.indexOf('\n', a + 1); if (b < 0 || !/^310\s*$/.test(t.slice(j + 1, a))) { v.push(t.slice(i, j + 4)); i = j + 4; continue; } v.push(t.slice(i, j)); pryc += b - j; i = b; }
  return pryc < 1e6 ? t : new TextDecoder().decode(new TextEncoder().encode(t.slice(0, z) + v.join('') + t.slice(k))); // nový řetězec, starý se z paměti uvolní
};
// Poškozený soubor: místo anglické chyby nebo zamrznutí srozumitelná hláška
const cti = text => { try { return cti0(text); } catch (e) { if (e instanceof TypeError || e instanceof RangeError || e.neuplny) throw new Error('Soubor DXF je neúplný nebo poškozený. Ulož ho v původním programu znovu.'); throw e; } };
const cti0 = text => {
  text = bezNahledu(text);
  const R = text.replace(/^﻿/, '').split(/\r\n|\n|\r/); while (R.length && !R[R.length - 1].trim()) R.pop();
  const N = R.length, v = new Vykres(), kod = i => +R[i], hod = i => R[i + 1] ?? '', cis = i => +R[i + 1];
  const Z = { R, sekce: {}, tab: {}, zaznamy: {}, bloky: {}, objekty: {}, obrazy: [], seed: 0, seedR: -1, hlav: {} }; v.zaklad = Z; v.preskoceno = {};
  const dal = i => { if (i >= N) throw Object.assign(new Error('neúplný'), { neuplny: true }); return true; }; // sekce bez konce
  const konec = i => { let j = i + 2; while (j < N && kod(j) !== 0) j += 2; return j; }; // začátek dalšího záznamu
  const tagy = (i, j) => { const t = []; for (let k = i + 2; k < j; k += 2) t.push([kod(k), hod(k)]); return t; };
  const prvni = (t, k, d) => { for (const q of t) if (q[0] === k) return q[1]; return d; }, num = (t, k, d) => { const q = prvni(t, k); return q === undefined ? d : +q; };
  let i = 0; const vlastnik = new Map(), jmenoZaznamu = {}, poradi = new Map(), hladinaPodle = {}; let aktivni = null;

  const spolecne = (t, e, z) => {
    e.hl = znaky(prvni(t, 8, '0')); e.z = z; const c = num(t, 62), rgb = prvni(t, 420), l = num(t, 370), lt = prvni(t, 6), m = num(t, 48);
    if (rgb !== undefined) e.barva = '#' + (+rgb & 0xffffff).toString(16).padStart(6, '0'); else if (c !== undefined && c !== 256) e.barva = c;
    if (l !== undefined && l !== -1) e.tl = l >= 0 ? l / 100 : l; if (lt && !/^bylayer$/i.test(lt)) e.typ = lt; if (m && m !== 1) e.mt = m; return e;
  };
  const textovy = (t, typ) => {
    const b = typ === 'MTEXT', e = { t: 'text', v: num(t, 40, 2.5), styl: prvni(t, 7, 'Standard') };
    if (b) {
      const s = t.filter(q => q[0] === 3 || q[0] === 1).map(q => q[1]).join(''), [cs, tuc] = ciste(s), a = num(t, 71, 1), dx = num(t, 11), dy = num(t, 21);
      e.p = [num(t, 10, 0), num(t, 20, 0)]; e.s = cs.replace(/\n+$/, ''); e.zar = (a - 1) % 3; e.svis = 3 - Math.floor((a - 1) / 3); e.uhel = dx !== undefined ? atan2(dy || 0, dx) : num(t, 50, 0) * (prvni(t, 50) ? st : 0); e.sl = num(t, 41, 0); e.mtext = true; e.rad = num(t, 44, 1); if (tuc) e.tucne = true;
      const h = s.match(/^\{?(?:\\[^H;]*;)*\\H([\d.]+)(x?);/); if (h) e.v = h[2] ? e.v * h[1] : +h[1];
    } else {
      const h = num(t, 72, 0), w = t.filter(q => q[0] === 73 || q[0] === 74), sv = typ === 'TEXT' ? num(t, 73, 0) : num(t, 74, 0); e.s = znaky(prvni(t, 1, '')); e.uhel = num(t, 50, 0) * st; const sir = num(t, 41, 1); if (sir !== 1) e.sirka = sir;
      e.zar = h === 4 || h === 1 ? 1 : h === 2 ? 2 : 0; e.svis = h === 4 ? 2 : sv; const druhy = h || sv; e.p = druhy && prvni(t, 11) !== undefined && h !== 3 && h !== 5 ? [num(t, 11), num(t, 21)] : [num(t, 10, 0), num(t, 20, 0)]; if (h === 3 || h === 5) { e.zar = 0; e.svis = 0; }
      if (typ === 'ATTRIB' || typ === 'ATTDEF') { e.tag = prvni(t, 2, ''); if (num(t, 70, 0) & 1) e.skryty = true; if (typ === 'ATTDEF') { e.sablona = true; e.vyzva = prvni(t, 3, e.tag); } }
    }
    return e;
  };
  // Výška prvku: ev = celý prvek v jedné výšce, vz3 = [[x, y, z]…] v každém bodě jiná
  const vyska = (e, v3) => { if (!v3.some(q => abs(q[2]) > 1e-6)) return; if (v3.every(q => abs(q[2] - v3[0][2]) < 1e-9)) e.ev = v3[0][2]; else e.vz3 = v3; };
  const prvek = (i0) => { // → [prvky, další index]
    let typ = hod(i0).trim(), j = konec(i0), t = tagy(i0, j), e = null; const H = prvni(t, 5), z = [i0, j];
    if (typ === 'POLYLINE') {
      const b = [], v3 = []; let k = j; while (k < N && hod(k).trim() === 'VERTEX') { const q = konec(k), w = tagy(k, q); if (!(num(w, 70, 0) & 16)) v3.push([num(w, 10, 0), num(w, 20, 0), num(w, 30, 0)]), b.push([num(w, 10, 0), num(w, 20, 0), num(w, 42, 0)].slice(0, num(w, 42, 0) ? 3 : 2)); k = q; } if (hod(k).trim() === 'SEQEND') k = konec(k); z[1] = j = k;
      const f = num(t, 70, 0); if (b.length && !(f & 80)) { e = { t: 'cara', b, uz: !!(f & 1) }; vyska(e, f & 8 ? v3 : v3.map(q => [q[0], q[1], num(t, 30, 0)])); }
    } else if (typ === 'INSERT') {
      const at = []; if (num(t, 66, 0)) { let k = j; while (k < N && hod(k).trim() === 'ATTRIB') { const q = konec(k), w = tagy(k, q); at.push(spolecne(w, textovy(w, 'ATTRIB'))); k = q; } if (hod(k).trim() === 'SEQEND') k = konec(k); z[1] = j = k; }
      const zr = num(t, 230, 1) < 0; e = { t: 'blok', nazev: prvni(t, 2, ''), p: [num(t, 10, 0) * (zr ? -1 : 1), num(t, 20, 0)], sx: num(t, 41, 1) * (zr ? -1 : 1), sy: num(t, 42, 1), uhel: num(t, 50, 0) * st * (zr ? -1 : 1), at }; if (num(t, 43, 1) !== 1) e.sz = num(t, 43, 1); if (abs(num(t, 30, 0)) > 1e-6) e.ev = num(t, 30, 0);
      const sl = num(t, 70, 1), ra = num(t, 71, 1); if (sl > 1 || ra > 1) { const es = [], c = cos(e.uhel), s = sin(e.uhel); for (let a = 0; a < min(sl, 200); a++) for (let b = 0; b < min(ra, 200); b++) { const x = a * num(t, 44, 0), y = b * num(t, 45, 0); es.push(spolecne(t, { ...e, p: [e.p[0] + c * x - s * y, e.p[1] + s * x + c * y] }, z)); } return [es, j, H, t]; }
    } else switch (typ) {
      case 'LINE': e = { t: 'cara', b: [[num(t, 10, 0), num(t, 20, 0)], [num(t, 11, 0), num(t, 21, 0)]], uz: false }; vyska(e, [[num(t, 10, 0), num(t, 20, 0), num(t, 30, 0)], [num(t, 11, 0), num(t, 21, 0), num(t, 31, 0)]]); break;
      case 'LWPOLYLINE': { const b = []; let w0 = num(t, 43, 0); for (const [k, h] of t) { if (k === 10) b.push([+h, 0]); else if (k === 20 && b.length) b[b.length - 1][1] = +h; else if (k === 42 && b.length && +h) b[b.length - 1][2] = +h; else if (k === 40 && b.length && +h) w0 = max(w0, +h); } if (b.length) { e = { t: 'cara', b, uz: !!(num(t, 70, 0) & 1) }; if (w0) e.w = w0; if (abs(num(t, 38, 0)) > 1e-6) e.ev = num(t, 38, 0); } break; }
      case 'CIRCLE': e = { t: 'kruh', s: [num(t, 10, 0), num(t, 20, 0)], r: num(t, 40, 1) }; break;
      case 'ARC': e = { t: 'oblouk', s: [num(t, 10, 0), num(t, 20, 0)], r: num(t, 40, 1), a0: num(t, 50, 0) * st, a1: num(t, 51, 0) * st }; break;
      case 'ELLIPSE': { const a = num(t, 41, 0), b = num(t, 42, 2 * PI), cela = abs(b - a - 2 * PI) < 1e-6, q = elipsa([num(t, 10, 0), num(t, 20, 0)], [num(t, 11, 1), num(t, 21, 0)], num(t, 40, 1) * (num(t, 230, 1) < 0 ? -1 : 1), a, b); e = { t: 'cara', b: cela ? q.slice(0, -1) : q, uz: cela, hladka: true }; break; }
      case 'SPLINE': { const c = [], f = [], u = [], w = []; for (const [k, h] of t) { if (k === 10) c.push([+h, 0]); else if (k === 20) c[c.length - 1][1] = +h; else if (k === 11) f.push([+h, 0]); else if (k === 21) f[f.length - 1][1] = +h; else if (k === 40) u.push(+h); else if (k === 41) w.push(+h); } const p = num(t, 71, 3); if (!f.length && !w.length && p === 3 && c.length > 6 && c.length % 3 === 1 && u.length === c.length + 4 && u[0] === u[1] && u.slice(1, -1).every((x, i) => x === u[1 + i - i % 3])) { const g = c.filter((q, i) => i % 3 === 0), uz = OS.vzd(g[0], g[g.length - 1]) < 1e-6, z = OS.bezier(uz ? g.slice(0, -1) : g, uz), xs = c.map(q => q[0]), ys = c.map(q => q[1]), m = 1e-6 * max(max(...xs) - min(...xs), max(...ys) - min(...ys)) + 1e-14 * max(...xs.map(abs), ...ys.map(abs)); if (z.length === c.length && z.every((q, i) => OS.vzd(q, c[i]) < m)) f.push(...g); } /* DWG 2000 drží jen řídicí body, křivka z AutoEdu se z nich pozná: trojné uzly a stejné řídicí body. Tolerance je podle velikosti křivky, ne podle souřadnic, jinak by se daleko od počátku změnil tvar cizí křivky */ const n3 = f.length - 1; if (p === 3 && n3 > 1 && c.length === 3 * n3 + 1 && u.length === c.length + 4 && f.every((q, i) => OS.vzd(q, c[3 * i]) < 1e-6)) { const uz = OS.vzd(f[0], f[n3]) < 1e-6; e = { t: 'krivka', b: uz ? f.slice(0, -1) : f, uz }; break; } const b = c.length > p && u.length === c.length + p + 1 ? krivka(p, c, w, u, min(400, c.length * 8)) : f.length > 1 ? f : c; if (b.length > 1) e = { t: 'cara', b, uz: false, hladka: true }; break; }
      case 'TEXT': case 'MTEXT': case 'ATTDEF': e = textovy(t, typ); break;
      case 'POINT': e = { t: 'bod', p: [num(t, 10, 0), num(t, 20, 0)], skryty: true }; if (abs(num(t, 30, 0)) > 1e-6) e.ev = num(t, 30, 0); break;
      case 'SOLID': case 'TRACE': { const q = [0, 1, 3, 2].map(k => [num(t, 10 + k, num(t, 12, 0)), num(t, 20 + k, num(t, 22, 0))]); e = { t: 'srafa', hr: [q], vzor: 'SOLID', rady: [] }; break; }
      case '3DFACE': e = { t: 'sit', b: [[0, 1, 2, 3].map(k => [num(t, 10 + k, 0), num(t, 20 + k, 0)])] }; break;
      case 'LEADER': { const b = []; for (const [k, h] of t) { if (k === 10) b.push([+h, 0]); else if (k === 20 && b.length) b[b.length - 1][1] = +h; } if (b.length > 1) e = { t: 'cara', b, uz: false }; break; }
      case 'WIPEOUT': case 'IMAGE': { if (typ === 'IMAGE') break; const p = [num(t, 10, 0), num(t, 20, 0)], U = [num(t, 11, 1), num(t, 21, 0)], W = [num(t, 12, 0), num(t, 22, 1)], q = []; for (const [k, h] of t) { if (k === 14) q.push([+h, 0]); else if (k === 24 && q.length) q[q.length - 1][1] = +h; } if (q.length === 2) q.splice(1, 1, [q[1][0], q[0][1]], q[1], [q[0][0], q[1][1]]); e = { t: 'srafa', maska: true, vzor: 'MASKA', rady: [], hr: [q.map(([x, y]) => [p[0] + U[0] * (x + .5) + W[0] * (.5 - y), p[1] + U[1] * (x + .5) + W[1] * (.5 - y)])] }; break; }
      case 'DIMENSION': {
        const b = prvni(t, 2), d = num(t, 70, 0) & 7, A = { a: [num(t, 13, 0), num(t, 23, 0)], b: [num(t, 14, 0), num(t, 24, 0)], p: [num(t, 10, 0), num(t, 20, 0)] };
        if (d < 2) { e = { t: 'kota', ...A, uhel: d ? null : num(t, 50, 0) * st, v: 0, text: znaky(prvni(t, 1, '')), blokKoty: b, ks: znaky(prvni(t, 3, 'Standard')) }; if (num(t, 70, 0) & 128) { e.tp = [num(t, 11, 0), num(t, 21, 0)]; const i = t.findIndex((q, i) => q[0] === 1070 && +q[1] === 279 && t[i + 1] && t[i + 1][0] === 1070); if (i >= 0 && +t[i + 1][1] === 1) e.odk = true; } if (e.text === '<>' || !e.text) delete e.text; } else e = { t: 'blok', nazev: b, p: [0, 0], sx: 1, sy: 1, uhel: 0, at: [], dim: true }; break;
      }
      case 'VIEWPORT': if (num(t, 69, 2) !== 1) { const dv = [num(t, 12, 0) + num(t, 17, 0), num(t, 22, 0) + num(t, 27, 0)], tw = -num(t, 51, 0) * st; e = { t: 'vyrez', s: [num(t, 10, 0), num(t, 20, 0)], w: num(t, 40, 1), h: num(t, 41, 1), vm: num(t, 45, 1), uhel: tw, stred: tw ? [num(t, 17, 0) + cos(tw) * num(t, 12, 0) - sin(tw) * num(t, 22, 0), num(t, 27, 0) + sin(tw) * num(t, 12, 0) + cos(tw) * num(t, 22, 0)] : dv, zmraz: t.filter(q => q[0] === 331 || q[0] === 341).map(q => q[1]) }; } break;
      case 'HATCH': e = srafa(t); break;
    }
    if (!e) { if (!/^(VIEWPORT|SEQEND|POINT|ACAD_PROXY_ENTITY)$/.test(typ)) v.preskoceno[typ] = (v.preskoceno[typ] || 0) + 1; return [[], j, H, t]; }
    if (e.t !== 'blok' && e.t !== 'vyrez' && num(t, 230, 1) < 0 && /LINE|CIRCLE|ARC|TEXT|SOLID|HATCH/.test(typ) && typ !== 'LINE') { e = preved(e, [-1, 0, 0, 1, 0, 0]); }
    spolecne(t, e, z); if (num(t, 60, 0) === 1) e.skryty = true; e.hnd = H; return [[e], j, H, t];
  };
  const srafa = t => {
    let i = 0; const n = t.length, dalsi = k => { while (i < n && t[i][0] !== k) i++; return i < n ? +t[i++][1] : 0; }, hned = k => i < n && t[i][0] === k ? +t[i++][1] : undefined;
    const e = { t: 'srafa', vzor: prvni(t, 2, 'SOLID'), rady: [], hr: [] }, plna = num(t, 70, 0); let cest = dalsi(91);
    while (cest-- > 0) {
      const f = dalsi(92), h = [];
      if (f & 2) { const vyd = dalsi(72); dalsi(73); let k = dalsi(93); while (k-- > 0) { const x = dalsi(10), y = dalsi(20), b = vyd ? hned(42) : 0; h.push(b ? [x, y, b] : [x, y]); } e.hr.push(narovnej(h, true)); }
      else {
        let k = dalsi(93); const kusy = []; while (k-- > 0) { const h = []; switch (dalsi(72)) {
          case 1: h.push([dalsi(10), dalsi(20)], [dalsi(11), dalsi(21)]); break;
          case 2: { const s = [dalsi(10), dalsi(20)], r = dalsi(40), a = dalsi(50) * st, b = dalsi(51) * st, ccw = dalsi(73); h.push(...(ccw ? OS.oblouk(s, r, a, b) : OS.oblouk(s, r, -b, -a).reverse())); break; }
          case 3: { const s = [dalsi(10), dalsi(20)], o = [dalsi(11), dalsi(21)], q = dalsi(40), a = dalsi(50) * st, b = dalsi(51) * st, ccw = dalsi(73); h.push(...(ccw ? elipsa(s, o, q, a, b) : elipsa(s, o, q, -b, -a).reverse())); break; }
          case 4: { const p = dalsi(94), rac = dalsi(73); dalsi(74); const nu = dalsi(95), nc = dalsi(96), u = [], c = [], w = []; for (let q = 0; q < nu; q++) u.push(dalsi(40)); for (let q = 0; q < nc; q++) { c.push([dalsi(10), dalsi(20)]); if (rac) w.push(hned(42) || 1); } h.push(...krivka(p, c, w, u, min(300, nc * 6))); break; }
        }
        kusy.push(h); }
        // hrany bývají přeházené nebo obrácené: navaž je koncem na začátek
        if (kusy.length) h.push(...kusy.shift()); while (kusy.length) { const K = h[h.length - 1]; let nej = 1 / 0, kt = 0, ob = false; kusy.forEach((q, x) => { const a = OS.vzd(K, q[0]), b = OS.vzd(K, q[q.length - 1]); if (a < nej) { nej = a; kt = x; ob = false; } if (b < nej) { nej = b; kt = x; ob = true; } }); const q = kusy.splice(kt, 1)[0]; if (h.length === 2 && nej > 1e-6 && Math.min(OS.vzd(h[0], q[0]), OS.vzd(h[0], q[q.length - 1])) < 1e-6) { h.reverse(); kusy.push(q); continue; } h.push(...(ob ? q.reverse() : q)); }
        if (h.length) e.hr.push(h.filter((q, j) => !j || OS.vzd(q, h[j - 1]) > 1e-9));
      }
      const z = dalsi(97); for (let q = 0; q < z; q++) hned(330);
    }
    const m = num(t, 47); if (!plna) { while (i < n && t[i][0] !== 78) i++; let k = dalsi(78); while (k-- > 0) { const u = dalsi(53) * st, r = [u, dalsi(43), dalsi(44), dalsi(45), dalsi(46), []]; let q = dalsi(79); while (q-- > 0) r[5].push(dalsi(49)); e.rady.push(r); } }
    e.mer = num(t, 41, 1); e.natoceni = num(t, 52, 0); return e.hr.length ? e : null;
  };

  const cekaKoty = [];
  const vloz = (cil, i0, blok) => { const [es, j, H, t] = prvek(i0); for (const e of es) { if (e.t === 'kota') cekaKoty.push(e); cil.push(e); } return [j, t]; };
  const skryte = new Map(), papirove = new Map(), vEntitach = { model: [], papir: [] };
  while (i < N) {
    if (kod(i) !== 0) { i += 2; continue; } const co = hod(i).trim(); if (co === 'EOF') break; if (co !== 'SECTION') { i += 2; continue; }
    const s = hod(i + 2).trim(), od = i; i += 4; Z.sekce[s] = [od, 0];
    if (s === 'HEADER') { while (dal(i) && kod(i) !== 0) { if (kod(i) === 9) Z.hlav[hod(i).trim()] = i + 2; i += 2; } }
    else if (s === 'TABLES') while (dal(i) && hod(i).trim() !== 'ENDSEC') {
      if (hod(i).trim() !== 'TABLE') { i += 2; continue; } const nazev = hod(i + 2).trim(), T = Z.tab[nazev] = { od: i, h: null, jmena: {} }; let j = konec(i); T.h = prvni(tagy(i, j), 5); i = j;
      while (dal(i) && hod(i).trim() !== 'ENDTAB') {
        j = konec(i); const t = tagy(i, j), n = znaky(prvni(t, 2, '')), H = prvni(t, nazev === 'DIMSTYLE' ? 105 : 5);
        if (nazev === 'LAYER') { const c = num(t, 62, 7), rgb = prvni(t, 420), f = num(t, 70, 0), l = num(t, 370, -3); v.hladiny.set(n, { nazev: n, barva: rgb !== undefined ? '#' + (+rgb & 0xffffff).toString(16).padStart(6, '0') : abs(c), tl: l >= 0 ? l / 100 : .25, typ: prvni(t, 6, 'Continuous'), vid: c >= 0 && !(f & 1), zmraz: !!(f & 1), zamek: !!(f & 4), tisk: num(t, 290, 1) !== 0 && n !== 'Defpoints', z: [i, j] }); hladinaPodle[H] = n; }
        else if (nazev === 'LTYPE') { const vz = []; for (const [k, h] of t) { if (k === 49) vz.push({ d: +h }); else if (vz.length) { const q = vz[vz.length - 1]; if (k === 74) q.f = +h; else if (k === 75) q.tvar = +h; else if (k === 46) q.s = +h; else if (k === 50) q.r = +h; else if (k === 44) q.x = +h; else if (k === 45) q.y = +h; else if (k === 9) q.text = h; else if (k === 340) q.styl = h; } } const kn = (OS.TYPY_PODPORY || []).find(q => q.nazev === n); if (kn && kn.vzor.length === vz.length) vz.forEach((q, i) => { const w = kn.vzor[i]; if (w.znak && !q.tvar && !q.text) Object.assign(q, { znak: w.znak, s: w.s, r: w.r, x: w.x, y: w.y }); }); v.typy.set(n, { nazev: n, popis: prvni(t, 3, ''), vzor: vz }); }
        else if (nazev === 'STYLE') { const fam = prvni(t, 1000), pr = num(t, 1071, 0); v.styly.set(n || 'tvary ' + H, { nazev: n, font: prvni(t, 3, ''), sirka: num(t, 41, 1), rodina: fam, tucne: !!(pr & 0x2000000) || /bd|bold/i.test(prvni(t, 3, '')), kurziva: !!(pr & 0x1000000), h: H }); }
        else if (nazev === 'BLOCK_RECORD') jmenoZaznamu[H] = n;
        else if (nazev === 'DIMSTYLE') { const k = num(t, 40, 1) || 1, q = (c, d) => num(t, c, d) * k, tsz = num(t, 142, 0); v.kotStyly.set(n, { txt: q(140, 2.5), asz: tsz ? tsz * k * 2 : q(41, 2.5), exo: q(42, .625), exe: q(44, 1.25), dle: q(46, 0), gap: Math.abs(q(147, .625)), lfac: num(t, 144, 1) || 1, dec: num(t, 271, 2), nuly: !(num(t, 78, 8) & 8), lwd: num(t, 371, -2), lwe: num(t, 372, -2), tmove: num(t, 279, 0), hStyl: prvni(t, 340) }); }
        (T.jmena = T.jmena || {})[n] = { z: [i, j], h: H }; i = j;
      }
      T.konec = i; i += 2;
    } else if (s === 'BLOCKS') while (dal(i) && hod(i).trim() !== 'ENDSEC') {
      if (hod(i).trim() !== 'BLOCK') { i = konec(i); continue; } const o = i; let j = konec(i), t = tagy(i, j); const n = znaky(prvni(t, 2, '')), b = { nazev: n, baze: [num(t, 10, 0), num(t, 20, 0)], prvky: [], xref: num(t, 70, 0) & 4 ? prvni(t, 1, n) : null }; i = j;
      while (dal(i) && hod(i).trim() !== 'ENDBLK') [i] = vloz(b.prvky, i, n); Z.bloky[n] = { konec: i, od: o, do: konec(i) }; i = konec(i); v.bloky.set(n, b);
    } else if (s === 'ENTITIES') while (dal(i) && hod(i).trim() !== 'ENDSEC') { const c = [], [j, t] = vloz(c, i); (num(t, 67, 0) === 1 ? vEntitach.papir : vEntitach.model).push(...c); if (num(t, 67, 0) === 1 && !aktivni) aktivni = jmenoZaznamu[prvni(t, 330)]; i = j; }
    else if (s === 'OBJECTS') while (dal(i) && hod(i).trim() !== 'ENDSEC') {
      const j = konec(i), typ = hod(i).trim();
      if (typ === 'LAYOUT') { const t = tagy(i, j), k = t.findIndex(q => q[0] === 100 && q[1].trim() === 'AcDbLayout'), a = t.slice(k), p = t.slice(0, k), H = prvni(t, 5), jed = num(p, 72, 1) === 0 ? 25.4 : 1, ot = num(p, 73, 0), w = num(p, 44, 0), h = num(p, 45, 0), l = num(p, 40, 0), d = num(p, 41, 0), r = num(p, 42, 0), u = num(p, 43, 0); papirove.set(jmenoZaznamu[prvni(a.slice().reverse(), 330)], { nazev: znaky(prvni(a, 1, '')), poradi: num(a, 71, 0), w: ot & 1 ? h : w, h: ot & 1 ? w : h, x: -(ot & 1 ? d : l), y: -(ot & 1 ? r : d), z: [i, j], hLayout: H, jed }); }
      else if (typ === 'DICTIONARY') { const t = tagy(i, j); Z.objekty[prvni(t, 5)] = { z: [i, j], t }; if (!Z.koren) Z.koren = prvni(t, 5); }
      else if (typ === 'XRECORD' && (() => { for (let k = i + 2; k < j; k += 2) if (kod(k) === 1) return hod(k).trim() === 'AUTOED_OBRAZ'; })()) { // rastr z podkladu
        const t = tagy(i, j), c = k => num(t, k, 0), h = t.filter(q => q[0] === 310).map(q => q[1].trim()), d = new Uint8Array(h.reduce((a, q) => a + (q.length >> 1), 0)); let n = 0; for (const s of h) for (let q = 0; q + 1 < s.length; q += 2) d[n++] = parseInt(s.substr(q, 2), 16); Z.obrazy.push({ z: [i, j], blok: znaky(prvni(t, 2, '')), e: { t: 'obraz', hl: '0', b: [[c(10), c(20)], [c(11), c(21)], [c(12), c(22)]], data: { typ: /^image\/(png|jpeg|webp|gif)$/.test(prvni(t, 3, '')) ? prvni(t, 3) : 'image/png', data: d } } }); }
      else if (typ === 'SORTENTSTABLE') { let a = null; for (let k = i + 2; k < j; k += 2) { if (kod(k) === 331) a = hod(k).trim(); else if (kod(k) === 5 && a) { poradi.set(a, parseInt(hod(k), 16)); a = null; } } }
      i = j;
    } else while (i < N && !(kod(i) === 0 && hod(i).trim() === 'ENDSEC')) i += 2;
    Z.sekce[s][1] = i; i += 2;
  }
  v.ktiTvar = h => [...v.styly.values()].find(s => s.h === h);
  // kóty: vzhled z původního bloku
  for (const e of cekaKoty) { const b = v.bloky.get(e.blokKoty), tx = b && b.prvky.find(q => q.t === 'text'); if (b && b.prvky.length) e.g = b.prvky; const S = v.kotStyly.get(e.ks); e.v = tx ? tx.v : S ? S.txt : 0; e.styl = tx ? tx.styl : (v.ktiTvar(S && S.hStyl) || {}).nazev; delete e.blokKoty;
    if (!e.g || !tx) continue; // text nech tam a tak, jak ho nakreslil původní program
    const tt = e.g.filter(q => q.t === 'text'), stred = q => { const r = v.ramTextu(q); return [(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2]; }, c = tt.map(stred).reduce((a, q) => [a[0] + q[0] / tt.length, a[1] + q[1] / tt.length], [0, 0]), tam = e.tp; delete e.tp; if (tam || OS.vzd(c, v.stredTextu(e)) > e.v * .5) e.tp = c;
    { // Velikosti si kóta bere ze své původní kresby. Styl v souboru po převodu z DWG často nesedí (jiné měřítko, vlastní nastavení kóty) a po prvním tažení by se kóta překreslila jinak.
      const O = v.osaKoty(e), n = [-O.d[1], O.d[0]], odOsy = q => (q[0] - e.p[0]) * n[0] + (q[1] - e.p[1]) * n[1], S0 = S || v.stylKoty(e), kp = {}, bl = e.g.find(q => q.t === 'blok' && abs(q.sx) > 0), sr = e.g.find(q => q.t === 'srafa' && q.hr && q.hr[0]);
      if (abs(tx.v - S0.txt) > S0.txt * .02) kp.txt = tx.v; if (bl) kp.asz = abs(bl.sx); else if (sr) kp.asz = max(...sr.hr[0].map(q => abs((q[0] - sr.hr[0][0][0]) * O.d[0] + (q[1] - sr.hr[0][0][1]) * O.d[1])));
      for (const q of e.g) if (q.t === 'cara' && q.b.length === 2) { const [c, d] = q.b, sm = [d[0] - c[0], d[1] - c[1]], l = hypot(...sm); if (l < 1e-9 || abs(sm[0] * O.d[0] + sm[1] * O.d[1]) > l * .02) continue; // jen vynášecí čáry
        for (const m of [e.a, e.b]) { if (abs((c[0] - m[0]) * O.d[0] + (c[1] - m[1]) * O.d[1]) > l * .02) continue; const zm = odOsy(m), z1 = odOsy(c), z2 = odOsy(d), bl2 = abs(z1 - zm) < abs(z2 - zm) ? z1 : z2, dal = bl2 === z1 ? z2 : z1; if (abs(zm) > 1e-6) { kp.exo = abs(bl2 - zm); kp.exe = abs(dal) * (dal * zm < 0 ? 1 : -1); if (kp.exe < 0) delete kp.exe; } } }
      if (!e.tp && tt.length === 1) { const g = abs(odOsy(c)) - tx.v / 2; if (g > 0 && g < tx.v * 3) kp.gap = g; }
      const cis = parseFloat(tt[0].s.replace(/\s/g, '').replace(',', '.')), L0 = OS.vzd(O.A, O.B); if (cis > 0 && L0 > 1e-9 && /^[\d\s.,]+$/.test(tt[0].s)) { const r = cis / L0, f = [1e-3, 1e-2, .1, 1, 10, 100, 1e3].find(x => abs(r / x - 1) < .01); if (f && abs(f - S0.lfac) > 1e-9) kp.lfac = f; }
      for (const k of Object.keys(kp)) if (S && abs(kp[k] - S[k]) <= abs(S[k]) * .02 + 1e-9) delete kp[k]; if (Object.keys(kp).length) { e.kp = kp; if (kp.txt) e.v = kp.txt; }
    }
    const L = OS.vzd(v.osaKoty(e).A, v.osaKoty(e).B); if (S && tt[0].s !== v.textKoty(e)[0]) for (let k = 0; k <= 4; k++) { e.dec = k; if (tt[0].s === v.textKoty(e)[0]) break; if (k === 4) delete e.dec; } }
  const un = Z.hlav.$INSUNITS ? cis(Z.hlav.$INSUNITS) : 4; v.jednotka = un === 6 ? 'm' : un === 5 ? 'cm' : 'mm';
  if (Z.hlav.$DIMSCALE) { const m = cis(Z.hlav.$DIMSCALE); if (m > 0 && m !== 1) v.meritko = m * v.naMm(); } if (Z.hlav.$LTSCALE) v.ltscale = cis(Z.hlav.$LTSCALE) || 1; if (Z.hlav.$PSLTSCALE) v.psltscale = cis(Z.hlav.$PSLTSCALE); // měřítko výkresu: $DIMSCALE = jednotek výkresu na 1 mm papíru; výchozí 1 nic neříká
  Z.seed = Z.hlav.$HANDSEED ? parseInt(hod(Z.hlav.$HANDSEED), 16) : 0x10000; { let m = 0; for (let k = 0; k < N - 1; k += 2) { const c = kod(k); if (c === 5 || c === 105) { const x = parseInt(hod(k), 16); if (x > m) m = x; } } if (!(Z.seed > m)) Z.seed = m + 1; } // starý $HANDSEED by dal duplicitní handly
  if (!(Z.seed < 2 ** 50)) Z.seed = 2 ** 50; // 64bitové handly: nad 2^53 by se číslo nezvýšilo a nové prvky by dostaly stejný handle
  
  const serad = p => poradi.size ? p.map((e, k) => [poradi.get(e.hnd) ?? parseInt(e.hnd || '0', 16), k, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[2]) : p;
  v.model.prvky = serad(vEntitach.model); v.model.blok = '*Model_Space';
  if (!aktivni) aktivni = [...papirove.keys()].find(k => /^\*paper_space$/i.test(k || '')) || null; Z.aktivni = aktivni;
  for (const [b, l] of [...papirove].sort((a, b) => a[1].poradi - b[1].poradi)) {
    if (!b || /^\*model_space$/i.test(b)) continue; const p = serad(b === aktivni ? vEntitach.papir : (v.bloky.get(b) || { prvky: [] }).prvky); const sam = p.findIndex(e => e.t === 'vyrez' && abs(e.vm - e.h) < e.h * 1e-3 && e.h > 1); if (sam >= 0 && p.filter(e => e.t === 'vyrez').length > 1 && p.findIndex(e => e.t === 'vyrez') === sam) { const [q] = p.splice(sam, 1); skryte.set(b, q.z); }
    for (const e of p) if (e.t === 'vyrez') e.zmraz = new Set((e.zmraz || []).map(h => hladinaPodle[h]).filter(Boolean));
    v.listy.push({ nazev: l.nazev, blok: b, vlastni: skryte.get(b), w: l.w || 420, h: l.h || 297, x: l.x, y: l.y, prvky: p, z: l.z, jmPuv: l.nazev, hLayout: l.hLayout, poradi: l.poradi });
  }
  for (const o of [...Z.obrazy].reverse()) { const b = v.bloky.get(o.blok); if (b) b.prvky.unshift(o.e); }
  Z.puvodni = new Map(v.listy.map(l => [l.blok, l.prvky.map(e => e.z).filter(Boolean)]));
  if (!v.hladiny.has('0')) v.hladiny.set('0', { nazev: '0', barva: 7, tl: .25, typ: 'Continuous', vid: true, tisk: true });
  const ver = +((Z.hlav.$ACADVER !== undefined ? hod(Z.hlav.$ACADVER) : '').match(/AC(\d+)/) || [, 0])[1];
  if (!(ver >= 1015 && Z.sekce.BLOCKS && Z.sekce.ENTITIES && Z.sekce.OBJECTS && Z.koren && ['BLOCK_RECORD', 'LAYER', 'LTYPE', 'STYLE', 'DIMSTYLE'].every(n => Z.tab[n]))) novyZaklad(v);
  return v;
};
// Starý formát (R12) nebo soubor bez tabulek: do něj nejde nic dopsat. Obsah se přenese do prázdného výkresu a uloží se celý znovu.
const novyZaklad = v => {
  const n = prazdny(v.jednotka === 'm' ? 'm' : 'mm'), ven = e => { delete e.z; delete e.zr; if (e.at) e.at.forEach(ven); return e; };
  v.zaklad = n.zaklad; v.prevedeno = true;
  for (const h of v.hladiny.values()) { const q = n.hladiny.get(h.nazev); if (q) { h.z = q.z; h.zm = true; } else delete h.z; }
  for (const b of v.bloky.values()) { delete b.zm; delete b.puv; b.prvky.forEach(ven); }
  for (const l of v.listy) { l.prvky.forEach(ven); if (!l.model) { delete l.z; delete l.vlastni; delete l.hLayout; } }
};

// ── zápis ──
const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).toUpperCase().padStart(2, '0'));
const f = n => { const s = (Math.abs(n) < 1e-12 ? 0 : n).toFixed(10).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
// DXF zná jen pevnou řadu tlouštěk, kvůli jiné odmítne celý soubor
const RADA_TL = [0, 5, 9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 53, 60, 70, 80, 90, 100, 106, 120, 140, 158, 200, 211], tlDxf = t => RADA_TL.reduce((a, b) => Math.abs(b - t * 100) < Math.abs(a - t * 100) ? b : a);
const escDxf = s => s.replace(/Ø/g, '%%c').replace(/±/g, '%%p').replace(/°/g, '%%d');
const zapis = (v) => {
  const Z = v.zaklad, R = Z.R, upr = []; let seed = Z.seed; const H = () => hex(seed++), pridej = (kde, radky) => upr.push([kde, kde, radky]);
  const T = n => Z.tab[n], zaznamBloku = n => (T('BLOCK_RECORD').jmena[n] || {}).h || noveZaznamy[n], noveZaznamy = {};
  const tab = (n, radky) => pridej(T(n).konec, radky), barva = (b, o) => { if (typeof b === 'string') o.push(62, 7, 420, parseInt(b.slice(1), 16)); else if (b !== undefined && b !== 256) o.push(62, b); };
  const ven = q => { const o = []; for (let i = 0; i < q.length; i += 2) o.push(String(q[i]).padStart(3), typeof q[i + 1] === 'number' ? (q[i] >= 10 && q[i] < 60 || q[i] >= 140 && q[i] < 148 || q[i] >= 210 && q[i] < 240 ? f(q[i + 1]) : String(q[i + 1])) : q[i + 1]); return o; };
  // typy čar, písma a hladiny, které v původním souboru nejsou
  for (const h of v.hladiny.values()) if (!h.docasna && !v.typy.has(h.typ)) { const q = TYPY.find(w => w[0] === h.typ); if (q) v.typy.set(q[0], { nazev: q[0], popis: q[1], vzor: q[2].map(d => ({ d })) }); }
  const hPisma = () => (([...v.styly.values()].find(q => q.nazev === 'Standard' && q.h) || [...v.styly.values()].find(q => q.nazev && q.h) || {}).h); // text v typu čáry potřebuje písmo, které v souboru už je
  let hTvary = null; const tvary = () => { if (hTvary) return hTvary; const je = [...v.styly.values()].find(q => !q.nazev && /ltypeshp/i.test(q.font) && q.h); if (je) return hTvary = je.h; hTvary = H(); tab('STYLE', ven([0, 'STYLE', 5, hTvary, 330, T('STYLE').h, 100, 'AcDbSymbolTableRecord', 100, 'AcDbTextStyleTableRecord', 2, '', 70, 1, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, 'ltypeshp.shx', 4, ''])); return hTvary; }; // tvary v typech čar (vlnovka izolace) se berou z ltypeshp.shx
  // Ani jména typů čar se v DXF neliší velikostí písmen. Stejný vzor se uloží jednou, jiný vzor dostane číslo („ČÁRKOVANÁ 2“).
  const jmenoTypu = new Map(), typDxf = n => jmenoTypu.get(n) ?? n; {
    const nizko = n => String(n).toLowerCase(), vzorT = t => JSON.stringify(t.vzor.map(q => [q.d, q.tvar || 0, q.text || '', q.znak || '', q.s || 0, q.r || 0, q.x || 0, q.y || 0])), je = new Map(Object.keys(T('LTYPE').jmena).map(n => [nizko(n), [n, v.typy.has(n) ? vzorT(v.typy.get(n)) : /^(bylayer|byblock|continuous)$/i.test(n) ? '[]' : null]])), vse = new Set([...je.keys(), ...[...v.typy.values()].map(t => nizko(t.nazev))]);
    for (const t of v.typy.values()) { if (t.docasna || T('LTYPE').jmena[t.nazev]) continue; const m = nizko(t.nazev), q = je.get(m), w = vzorT(t); if (!q) { je.set(m, [t.nazev, w]); continue; } if (q[1] === w) { jmenoTypu.set(t.nazev, q[0]); continue; } let k = 2, n; while (vse.has(nizko(n = `${t.nazev} ${k}`))) k++; vse.add(nizko(n)); je.set(nizko(n), [n, w]); jmenoTypu.set(t.nazev, n); } }
  const typuJe = new Set(Object.keys(T('LTYPE').jmena));
  for (const t of v.typy.values()) if (!t.docasna && !typuJe.has(typDxf(t.nazev)) && typuJe.add(typDxf(t.nazev))) tab('LTYPE', ven([0, 'LTYPE', 5, H(), 330, T('LTYPE').h, 100, 'AcDbSymbolTableRecord', 100, 'AcDbLinetypeTableRecord', 2, typDxf(t.nazev), 70, 0, 3, t.popis, 72, 65, 73, t.vzor.length, 40, t.vzor.reduce((s, q) => s + abs(q.d), 0), ...t.vzor.flatMap(q => q.tvar ? [49, q.d, 74, q.f || 4, 75, q.tvar, 340, tvary(), 46, q.s || 1, 50, q.r || 0, 44, q.x || 0, 45, q.y || 0] : q.text && hPisma() ? [49, q.d, 74, 2, 75, 0, 340, hPisma(), 46, q.s || 1, 50, q.r || 0, 44, q.x || 0, 45, q.y || 0, 9, q.text] : [49, q.d, 74, 0])]));
  const styl = {}; for (const s of v.styly.values()) if (s.nazev && !s.docasna && !T('STYLE').jmena[s.nazev]) { const h = H(); styl[s.nazev] = h; tab('STYLE', ven([0, 'STYLE', 5, h, 330, T('STYLE').h, 100, 'AcDbSymbolTableRecord', 100, 'AcDbTextStyleTableRecord', 2, s.nazev, 70, 0, 40, 0, 41, s.sirka || 1, 50, 0, 71, 0, 42, 2.5, 3, s.font, 4, ''])); }
  // Jména hladin se v DXF neliší velikostí písmen: „texty“ vedle „Texty“ by cizí CAD odmítl. Nová hladina přepíše volný záznam téhož jména; když je jméno obsazené, dostane číslo („texty 2“) a nic neztratí. Dvojice, která už v souboru byla, zůstane.
  const male = n => String(n).toLowerCase(), jmenoHl = new Map(), hlDxf = n => jmenoHl.get(n) ?? n, zaznamyH = Object.entries(T('LAYER').jmena), stareZ = new Map(); {
    const vl = [...v.hladiny.values()].filter(h => !h.docasna), sva = new Set(vl.filter(h => h.z).map(h => h.z[0])), volne = zaznamyH.filter(q => !sva.has(q[1].z[0])), puvodni = new Map(zaznamyH.map(([n, q]) => [q.z[0], n])), nove = vl.filter(h => !h.z || puvodni.get(h.z[0]) !== h.nazev), jm = new Set(vl.filter(h => !nove.includes(h)).map(h => male(h.nazev)));
    for (const h of nove) { const m = male(h.nazev), q = volne.find(w => w[0] === h.nazev) || volne.find(w => male(w[0]) === m); if (!h.z && q && !jm.has(m)) { stareZ.set(h, q[1].z); jm.add(m); continue; }
      let n = h.nazev; if (jm.has(m) || q) { let k = 2; const vse = new Set([...vl.map(w => male(w.nazev)), ...zaznamyH.map(w => male(w[0])), ...jm]); while (vse.has(male(n = `${h.nazev} ${k}`))) k++; jmenoHl.set(h.nazev, n); } jm.add(male(n)); } }
  for (let h of v.hladiny.values()) {
    if (h.docasna) continue; const b = typeof h.barva === 'string' ? 7 : h.barva;
    const stary = stareZ.get(h), jine = jmenoHl.get(h.nazev); if (jine) h = { ...h, nazev: jine, zm: true }; if (stary) h = { ...h, z: stary, zm: true }; // smazaná a znovu založená hladina: přepíše se její záznam, dvě stejná jména cizí CAD odmítne
    if (!h.z) tab('LAYER', ven([0, 'LAYER', 5, H(), 330, T('LAYER').h, 100, 'AcDbSymbolTableRecord', 100, 'AcDbLayerTableRecord', 2, h.nazev, 70, h.zamek ? 4 : 0, 62, h.vid ? b : -b, ...(typeof h.barva === 'string' ? [420, parseInt(h.barva.slice(1), 16)] : []), 6, typDxf(h.typ), 290, h.tisk ? 1 : 0, 370, tlDxf(h.tl), 390, Z.placeholder || '0']));
    else if (h.zm) { const o = []; let r = 0, l = 0; for (let i = h.z[0]; i < h.z[1]; i += 2) { const k = +R[i]; if (k === 420 || k === 290) continue; if (k === 2) { o.push(R[i], h.nazev); continue; } if (k === 62) { o.push(R[i], String(h.vid ? b : -b)); if (typeof h.barva === 'string') o.push('420', String(parseInt(h.barva.slice(1), 16))); r = 1; } else if (k === 6) o.push(R[i], typDxf(h.typ), '290', h.tisk ? '1' : '0'); else if (k === 370) { o.push(R[i], String(tlDxf(h.tl))); l = 1; } else if (k === 70) o.push(R[i], String((+R[i + 1] & ~5) | (h.zamek ? 4 : 0) | (h.zmraz && !h.vid ? 1 : 0))); else o.push(R[i], R[i + 1]); } upr.push([h.z[0], h.z[1], o]); }
  }
  const kotStyl = {}, stylKoty = e => { // kótovací styl: buď ze souboru, nebo se založí
    const S = v.stylKoty(e), n = e.ks && v.kotStyly.has(e.ks) ? e.ks : 'OS_' + f(e.v).replace('.', '_'); if (T('DIMSTYLE').jmena[n] || kotStyl[n]) return n; kotStyl[n] = 1; const ts = (T('STYLE').jmena[e.styl] || {}).h || styl[e.styl];
    tab('DIMSTYLE', ven([0, 'DIMSTYLE', 105, H(), 330, T('DIMSTYLE').h, 100, 'AcDbSymbolTableRecord', 100, 'AcDbDimStyleTableRecord', 2, n, 70, 0, 40, 1, 41, S.asz, 42, S.exo, 43, S.txt * 3, 44, S.exe, 46, S.dle, 140, S.txt, 141, 0, 142, S.asz / 2, 144, S.lfac, 147, S.gap, 73, 0, 74, 0, 77, 1, 78, S.nuly ? 0 : 8, 271, S.dec, 277, 2, 278, 44, 279, 2, ...(ts ? [340, ts] : [])])); return n;
  };
  const noveBloky = [], blok = (n, prvky, baze, pap, layout) => {
    const r = H(), b = H(), e = H(); noveZaznamy[n] = r; tab('BLOCK_RECORD', ven([0, 'BLOCK_RECORD', 5, r, 330, T('BLOCK_RECORD').h, 100, 'AcDbSymbolTableRecord', 100, 'AcDbBlockTableRecord', 2, n, 340, layout || '0', 70, 0, 280, 1, 281, 0]));
    for (const x of [ven([0, 'BLOCK', 5, b, 330, r, 100, 'AcDbEntity', ...(pap ? [67, 1] : []), 8, '0', 100, 'AcDbBlockBegin', 2, n, 70, prvky.some(q => q.sablona) ? 2 : n[0] === '*' && !pap ? 1 : 0, 10, baze[0], 20, baze[1], 30, 0, 3, n, 1, '']), prvky.flatMap(q => prvek(q, r, pap)), ven([0, 'ENDBLK', 5, e, 330, r, 100, 'AcDbEntity', ...(pap ? [67, 1] : []), 8, '0', 100, 'AcDbBlockEnd'])]) for (const q of x) noveBloky.push(q); return r;
  };
  let pozde = null, masek = 0, cisloD = 1; const jmenoD = () => { while (T('BLOCK_RECORD').jmena['*D' + cisloD] || noveZaznamy['*D' + cisloD]) cisloD++; return '*D' + cisloD; };
  const prvek = (e, vl, pap) => {
    const h = H(), hl = (typ, podtridy) => { const o = [0, typ, 5, h, 330, vl, 100, 'AcDbEntity', ...(pap ? [67, 1] : []), 8, hlDxf(e.hl), ...(e.typ ? [6, typDxf(e.typ)] : [])]; barva(e.barva, o); if (e.mt) o.push(48, e.mt); if (e.tl !== undefined) o.push(370, e.tl >= 0 ? tlDxf(e.tl) : e.tl); if (e.skryty) o.push(60, 1); return o.concat(podtridy); }, u = a => ((a / st) % 360 + 360) % 360;
    const text = (t, typ, hh, hlava) => { const z = t.zar || 0, s = t.svis || 0, d = z || s, w = OS.Vykres.sirka(t.s, t.v, v.styly.get(t.styl)) * (t.sirka || 1), p = d ? [t.p[0] - cos(t.uhel || 0) * w * z / 2, t.p[1] - sin(t.uhel || 0) * w * z / 2] : t.p; return [...hlava, 100, 'AcDbText', 10, p[0], 20, p[1], 30, 0, 40, t.v, 1, escDxf(t.s.replace(/\n/g, ' ')), 50, u(t.uhel || 0), ...(t.sirka ? [41, t.sirka] : []), 7, t.styl || 'Standard', 72, z, ...(d ? [11, t.p[0], 21, t.p[1], 31, 0] : []), ...(typ === 'TEXT' ? [100, 'AcDbText', ...(s ? [73, s] : [])] : [])]; };
    switch (e.t) {
      case 'cara':
        if (e.b.length === 2 && !e.uz && !e.w && !e.b[0][2]) return ven(hl('LINE', [100, 'AcDbLine', 10, e.b[0][0], 20, e.b[0][1], 30, OS.vyskaBodu(e, 0) || 0, 11, e.b[1][0], 21, e.b[1][1], 31, OS.vyskaBodu(e, 1) || 0]));
        return ven(hl('LWPOLYLINE', [100, 'AcDbPolyline', 90, e.b.length, 70, (e.uz ? 1 : 0) + 128, 43, e.w || 0, ...(e.ev ? [38, e.ev] : []), ...e.b.flatMap(q => [10, q[0], 20, q[1], ...(q[2] ? [42, q[2]] : [])])]));
      case 'krivka': { const c = OS.bezier(e.b, e.uz), n = (c.length - 1) / 3, u = [0, ...Array.from({ length: n + 1 }, (_, i) => [i, i, i]).flat(), n], f = e.uz ? [...e.b, e.b[0]] : e.b; return ven(hl('SPLINE', [100, 'AcDbSpline', 210, 0, 220, 0, 230, 1, 70, 8, 71, 3, 72, u.length, 73, c.length, 74, f.length, 42, 1e-7, 43, 1e-7, 44, 1e-10, ...u.flatMap(q => [40, q]), ...c.flatMap(q => [10, q[0], 20, q[1], 30, 0]), ...f.flatMap(q => [11, q[0], 21, q[1], 31, 0])])); }
      case 'kruh': return ven(hl('CIRCLE', [100, 'AcDbCircle', 10, e.s[0], 20, e.s[1], 30, 0, 40, e.r]));
      case 'oblouk': return ven(hl('ARC', [100, 'AcDbCircle', 10, e.s[0], 20, e.s[1], 30, 0, 40, e.r, 100, 'AcDbArc', 50, u(e.a0), 51, u(e.a1)]));
      case 'bod': return ven(hl('POINT', [100, 'AcDbPoint', 10, e.p[0], 20, e.p[1], 30, 0]));
      case 'sit': return ven(hl('3DFACE', [100, 'AcDbFace', ...e.b[0].flatMap((q, i) => [10 + i, q[0], 20 + i, q[1], 30 + i, 0])]));
      case 'text':
        if (e.sablona) return ven([...text(e, 'ATTDEF', h, hl('ATTDEF', [])), 100, 'AcDbAttributeDefinition', 280, 0, 3, e.vyzva || e.tag, 2, e.tag, 70, 0, ...(e.svis ? [74, e.svis] : []), 280, 0]);
        if (e.s.includes('\n') || e.mtext) return ven(hl('MTEXT', [100, 'AcDbMText', 10, e.p[0], 20, e.p[1], 30, 0, 40, e.v, 41, e.sl || 0, 71, (3 - (e.svis || 1)) * 3 + (e.zar || 0) + 1, 72, 1, ...(q => { const o = []; while (q.length > 250) { o.push(3, q.slice(0, 250)); q = q.slice(250); } return [...o, 1, q]; })((e.tucne ? '{\\fArial|b1|i0;' : '') + e.s.replace(/\\/g, '\\\\').replace(/([{}])/g, '\\$1').replace(/\n/g, '\\P') + (e.tucne ? '}' : '')), 7, e.styl || 'Standard', 11, cos(e.uhel || 0), 21, sin(e.uhel || 0), 31, 0, 73, 1, 44, e.rad || 1]));
        return ven(text(e, 'TEXT', h, hl('TEXT', [])));
      case 'srafa': {
        if (e.maska) { const [x0, y0, x1, y1] = OS.ram(e.hr[0]), w = x1 - x0, hh = y1 - y0, q = [...e.hr[0], e.hr[0][0]]; masek++; return ven(hl('WIPEOUT', [100, 'AcDbWipeout', 90, 0, 10, x0, 20, y0, 30, 0, 11, w, 21, 0, 31, 0, 12, 0, 22, hh, 32, 0, 13, 1, 23, 1, 340, '0', 70, 7, 280, 1, 281, 50, 282, 50, 283, 0, 290, 0, 360, '0', 71, 2, 91, q.length, ...q.flatMap(z => [14, (z[0] - x0) / w - .5, 24, .5 - (z[1] - y0) / hh])])); }
        return ven(hl('HATCH', hatch(e)));
      }
      case 'kota': {
        const n = jmenoD(); noveZaznamy[n] = '0'; blok(n, e.g || v.kresbaKoty(e), [0, 0]); const tx = v.stredTextu(e), ks = stylKoty(e), mira = OS.vzd(v.osaKoty(e).A, v.osaKoty(e).B), vlastni = [...(e.tp && v.stylKoty(e).tmove !== (e.odk ? 1 : 2) ? [1070, 279, 1070, e.odk ? 1 : 2] : []), ...(e.dec !== undefined ? [1070, 271, 1070, e.dec] : [])], dst = vlastni.length ? [1001, 'ACAD', 1000, 'DSTYLE', 1002, '{', ...vlastni, 1002, '}'] : [];
        if (e.zr && !e.cizi) { // upravená kóta ze souboru: zbytek nastavení se zachová
          const o = [], zm = { 2: n, 3: ks, 8: hlDxf(e.hl), 5: h, 10: f(e.p[0]), 20: f(e.p[1]), 11: f(tx[0]), 21: f(tx[1]), 13: f(e.a[0]), 23: f(e.a[1]), 14: f(e.b[0]), 24: f(e.b[1]), 42: f(mira), 1: e.text || '' }, ma = new Set(); let sk = false, xd = false, vlO = false;
          for (let i = e.zr[0]; i < e.zr[1]; i += 2) { const k = +R[i]; if (k === 102) { sk = R[i + 1].trim()[0] === '{'; continue; } if (sk) continue; if (k >= 1000) { if (k === 1001) xd = R[i + 1].trim() === 'ACAD' && dst.length > 0; if (xd) continue; o.push(R[i], R[i + 1]); continue; }
            if (k === 330 && !vlO) { vlO = true; o.push(R[i], vl); } else if (k === 70 && !ma.has(70)) { ma.add(70); o.push(R[i], String((+R[i + 1] & ~128) | (e.tp ? 128 : 0))); } else if (k === 50 && e.uhel != null) o.push(R[i], f(u(e.uhel))); else if (k === 62 || k === 420 || k === 370 || k === 6) continue; else if (k in zm && !ma.has(k)) { ma.add(k); o.push(R[i], String(zm[k])); if (k === 8) { const w = []; barva(e.barva, w); if (e.tl !== undefined) w.push(370, e.tl >= 0 ? tlDxf(e.tl) : e.tl); if (e.typ) w.push(6, typDxf(e.typ)); o.push(...ven(w)); } if (k === 2 && !ma.has(1)) { let je = false; for (let m = e.zr[0]; m < e.zr[1]; m += 2) if (+R[m] === 1) je = true; if (!je && e.text) { ma.add(1); pozde = ['  1', e.text]; } } } else o.push(R[i], R[i + 1]);
            if (pozde && k === 70) { o.push(...pozde); pozde = null; } }
          return o.concat(ven(dst));
        }
        return ven(hl('DIMENSION', [100, 'AcDbDimension', 2, n, 10, e.p[0], 20, e.p[1], 30, 0, 11, tx[0], 21, tx[1], 31, 0, 70, (e.uhel == null ? 1 : 0) + 32 + (e.tp ? 128 : 0), 71, 5, ...(e.text ? [1, e.text] : []), 42, mira, 3, ks, 100, 'AcDbAlignedDimension', 13, e.a[0], 23, e.a[1], 33, 0, 14, e.b[0], 24, e.b[1], 34, 0, ...(e.uhel == null ? [] : [50, u(e.uhel), 100, 'AcDbRotatedDimension']), ...dst]));
      }
      case 'blok': { const at = e.at || [], o = hl('INSERT', [100, 'AcDbBlockReference', ...(at.length ? [66, 1] : []), 2, e.nazev, 10, e.p[0], 20, e.p[1], 30, 0, 41, e.sx, 42, e.sy, 43, abs(e.sx), 50, u(e.uhel)]); for (const t of at) o.push(...text(t, 'ATTRIB', 0, [0, 'ATTRIB', 5, H(), 330, h, 100, 'AcDbEntity', ...(pap ? [67, 1] : []), 8, hlDxf(t.hl || e.hl)]), 100, 'AcDbAttribute', 280, 0, 2, t.tag, 70, t.skryty ? 1 : 0, ...(t.svis ? [74, t.svis] : []), 280, 0); if (at.length) o.push(0, 'SEQEND', 5, H(), 330, h, 100, 'AcDbEntity', ...(pap ? [67, 1] : []), 8, hlDxf(e.hl)); return ven(o); }
      case 'vyrez': return ven(hl('VIEWPORT', [100, 'AcDbViewport', 10, e.s[0], 20, e.s[1], 30, 0, 40, e.w, 41, e.h, 68, 2, 69, e.id || (e.id = 2 + Math.floor(Math.random() * 9000)), 12, e.stred[0], 22, e.stred[1], 13, 0, 23, 0, 14, 10, 24, 10, 15, 10, 25, 10, 16, 0, 26, 0, 36, 1, 17, 0, 27, 0, 37, 0, 42, 50, 43, 0, 44, 0, 45, e.vm, 50, 0, 51, 0, 72, 1000, 90, 32864 + (e.zamek ? 16384 : 0), 281, 0, 71, 1, 74, 0, 110, 0, 120, 0, 130, 0, 111, 1, 121, 0, 131, 0, 112, 0, 122, 1, 132, 0, 79, 0, 146, 0]));
    }
    return [];
  };
  const hatch = e => { const pl = !e.rady.length; return [100, 'AcDbHatch', 10, 0, 20, 0, 30, 0, 210, 0, 220, 0, 230, 1, 2, pl ? 'SOLID' : (e.vzor || 'OS').normalize('NFD').replace(/[^\w -]/g, '').toUpperCase().slice(0, 31), 70, pl ? 1 : 0, 71, 0, 91, e.hr.length, ...e.hr.flatMap((q, i) => [92, i ? 16 + 2 : 3, 72, 0, 73, 1, 93, q.length, ...q.flatMap(p => [10, p[0], 20, p[1]]), 97, 0]), 75, 0, 76, pl ? 1 : 2, ...(pl ? [] : [52, e.natoceni || 0, 41, e.mer || 1, 77, 0, 78, e.rady.length, ...e.rady.flatMap(r => [53, r[0] / st, 43, r[1], 44, r[2], 45, r[3], 46, r[4], 79, r[5].length, ...r[5].flatMap(d => [49, d])])]), 98, 0]; };

  // nové bloky (razítko…)
  const uzite = new Set(), projdi = p => { for (const e of p) if (e.t === 'blok' && !uzite.has(e.nazev)) { uzite.add(e.nazev); const b = v.bloky.get(e.nazev); if (b && !b.xref) projdi(b.prvky); } }; v.listy.forEach(l => projdi(l.prvky)); for (const b of v.bloky.values()) if (b.zm || b.vlastni) { uzite.add(b.nazev); projdi(b.prvky); }
  for (const b of v.bloky.values()) if (!Z.bloky[b.nazev] && uzite.has(b.nazev)) blok(b.nazev, b.xref ? [] : b.prvky, b.baze);
  // prvky: původní zůstanou, smazané pryč, nové na konec své části
  const puvodni = Z.puvodni, seznamListu = () => Z.objekty[(Z.objekty[Z.koren].t.reduce((a, q) => a.hit ? { v: q[1].trim() } : a.v ? a : { hit: q[0] === 3 && q[1].trim() === 'ACAD_LAYOUT' }, {})).v];
  for (const l of v.listy) {
    if (!l.z && !l.model) { // nový list
      const hL = H(), n = (() => { let k = 0; while (T('BLOCK_RECORD').jmena['*Paper_Space' + k] || noveZaznamy['*Paper_Space' + k]) k++; return '*Paper_Space' + k; })(), vp = { t: 'vyrez', hl: '0', s: [l.w / 2, l.h / 2], w: l.w * 1.1, h: l.h * 1.1, stred: [l.w / 2, l.h / 2], vm: l.h * 1.1, id: 1 };
      const r = blok(n, [vp, ...l.prvky.map(e => e)], [0, 0], true, hL), D = seznamListu();
      pridej(D.z[1], ven([3, l.nazev, 350, hL])); pridej(Z.sekce.OBJECTS[1], ven(layout(hL, D.t.find(q => q[0] === 5)[1].trim(), l, r, v.listy.indexOf(l)))); continue;
    }
    if (l.z && l.nazev !== l.jmPuv) { // přejmenovaný list ze souboru: jméno je v něm samém a v seznamu listů
      let L = false; if (!l.zmFormat) for (let k = l.z[0] + 2; k < l.z[1]; k += 2) { if (+R[k] === 100 && R[k + 1].trim() === 'AcDbLayout') L = true; else if (L && +R[k] === 1) { upr.push([k, k + 2, ven([1, l.nazev])]); break; } }
      const D = seznamListu(); if (D) for (let k = D.z[0] + 2; k < D.z[1] - 2; k += 2) if (+R[k] === 3 && /^3[56]0$/.test(R[k + 2].trim()) && R[k + 3].trim() === l.hLayout) { upr.push([k, k + 2, ven([3, l.nazev])]); break; }
    }
    if (l.zmFormat) { let L = false; for (let k = l.z[0] + 2; k < l.z[1]; k += 2) { const c = +R[k]; if (c === 100 && R[k + 1].trim() === 'AcDbLayout') L = true; const n = L ? { 1: l.nazev, 10: 0, 20: 0, 11: l.w, 21: l.h, 15: l.w, 25: l.h }[c] : { 2: 'none_device', 4: '', 40: 0, 41: 0, 42: 0, 43: 0, 44: l.w, 45: l.h, 73: 0 }[c]; if (n !== undefined) upr.push([k, k + 2, [R[k], String(n)]]); } } // jiný formát papíru u listu ze souboru
    const zbylo = new Set(), nove = [], spodni = []; for (const e of l.prvky) if (e.z) zbylo.add(e.z[0]); else (e.spod ? spodni : nove).push(e);
    for (const z of puvodni.get(l.blok) || []) if (!zbylo.has(z[0])) { zbylo.add(z[0]); upr.push([z[0], z[1], []]); }
    if (spodni.length) { const prvni = (puvodni.get(l.blok) || []).reduce((m, z) => Math.min(m, z[0]), 1 / 0), kde = prvni < 1 / 0 ? prvni : l.model || l.blok === Z.aktivni ? Z.sekce.ENTITIES[1] : Z.bloky[l.blok].konec; pridej(kde, spodni.flatMap(e => prvek(e, zaznamBloku(l.blok), !l.model))); }
    if (nove.length) { const vl = zaznamBloku(l.blok), pap = !l.model, kde = l.model || l.blok === Z.aktivni ? Z.sekce.ENTITIES[1] : Z.bloky[l.blok].konec; pridej(kde, nove.flatMap(e => prvek(e, vl, pap))); }
  }
  const listy = new Set(v.listy.map(l => l.blok)); for (const b of v.bloky.values()) if (b.zm && Z.bloky[b.nazev] && !listy.has(b.nazev)) { // blok ze souboru, upravený tady; prvky listů jsou zapsané výš, podruhé by v souboru byly dvakrát
    const zbylo = new Set(), nove = [], spodni = [], kde = Z.bloky[b.nazev].konec, vl = zaznamBloku(b.nazev); for (const e of b.prvky) if (e.z) zbylo.add(e.z[0]); else (e.spod ? spodni : nove).push(e);
    for (const z of b.puv) if (!zbylo.has(z[0])) { zbylo.add(z[0]); upr.push([z[0], z[1], []]); }
    if (spodni.length) pridej(b.puv.reduce((m, z) => Math.min(m, z[0]), kde), spodni.flatMap(e => prvek(e, vl))); if (nove.length) pridej(kde, nove.flatMap(e => prvek(e, vl)));
  }
  if (noveBloky.length) pridej(Z.sekce.BLOCKS[1], noveBloky);
  if (masek && Z.sekce.CLASSES) { // Jiné CADy potřebují znát třídu WIPEOUT a vědět, že se její rámeček nekreslí
    const C = []; for (let i = Z.sekce.CLASSES[0]; i < Z.sekce.CLASSES[1]; i += 2) if (+R[i] === 1) C.push(R[i + 1].trim());
    if (!C.includes('WIPEOUT')) pridej(Z.sekce.CLASSES[1], ven([0, 'CLASS', 1, 'WIPEOUT', 2, 'AcDbWipeout', 3, 'WipeOut', 90, 2175, 91, masek, 280, 0, 281, 1])); if (!C.includes('WIPEOUTVARIABLES')) pridej(Z.sekce.CLASSES[1], ven([0, 'CLASS', 1, 'WIPEOUTVARIABLES', 2, 'AcDbWipeoutVariables', 3, 'WipeOut', 90, 0, 91, 1, 280, 0, 281, 0]));
    const K = Z.objekty[Z.koren], klic = (D, n) => { for (let i = 0; i < D.t.length - 1; i++) if (D.t[i][0] === 3 && D.t[i][1].trim() === n) return D.t[i + 1][1].trim(); return null; }, obj = r => pridej(Z.sekce.OBJECTS[1], ven(r));
    if (K && !klic(K, 'ACAD_WIPEOUT_VARS')) { const h = H(); pridej(K.z[1], ven([3, 'ACAD_WIPEOUT_VARS', 350, h])); obj([0, 'WIPEOUTVARIABLES', 5, h, 330, Z.koren, 100, 'AcDbWipeoutVariables', 70, 0]); }
    if (K) { const g = klic(K, 'AcDbVariableDictionary'), S = g && Z.objekty[g], d = S ? g : H(); if (!g || S && !klic(S, 'WIPEOUTFRAME')) { const h = H(); if (S) pridej(S.z[1], ven([3, 'WIPEOUTFRAME', 350, h])); else { pridej(K.z[1], ven([3, 'AcDbVariableDictionary', 350, d])); obj([0, 'DICTIONARY', 5, d, 330, Z.koren, 100, 'AcDbDictionary', 281, 1, 3, 'WIPEOUTFRAME', 350, h]); } obj([0, 'DICTIONARYVAR', 5, h, 330, d, 100, 'DictionaryVariables', 280, 0, 1, '0']); } }
  }
  { // rastry z podkladů: slovník AUTOED_OBRAZKY, v něm XRECORD s daty obrázku. Jiný CAD ukáže jen rámeček podkladu
    const O = [...v.bloky.values()].filter(b => uzite.has(b.nazev)).flatMap(b => b.prvky.filter(e => e.t === 'obraz').map(e => [b.nazev, e])), K = Z.objekty[Z.koren]; for (const o of Z.obrazy || []) upr.push([o.z[0], o.z[1], []]);
    if (K && (O.length || (Z.obrazy || []).length)) { const k = K.t.findIndex(q => q[0] === 3 && q[1].trim() === 'AUTOED_OBRAZKY'), stary = k >= 0 && K.t[k + 1][1].trim(), S = stary && Z.objekty[stary], d = S ? stary : H(), hs = O.map(() => H()), kam = Z.sekce.OBJECTS[1]; if (S) upr.push([S.z[0], S.z[1], []]); else pridej(K.z[1], ven([3, 'AUTOED_OBRAZKY', 350, d]));
      pridej(kam, ven([0, 'DICTIONARY', 5, d, 330, Z.koren, 100, 'AcDbDictionary', 280, 1, 281, 1, ...hs.flatMap((h, i) => [3, 'OBR' + (i + 1), 360, h])]));
      O.forEach(([n, e], i) => { const D = e.data.data, r = ven([0, 'XRECORD', 5, hs[i], 330, d, 100, 'AcDbXrecord', 280, 1, 1, 'AUTOED_OBRAZ', 2, n, 3, e.data.typ, ...e.b.flatMap((q, k) => [10 + k, q[0], 20 + k, q[1]])]); for (let q = 0; q < D.length; q += 127) { let s = ''; for (let w = q; w < min(D.length, q + 127); w++) s += HEX2[D[w]]; r.push('310', s); } pridej(kam, r); }); }
  }
  // WIPEOUT z cizích převodníků nemá odkazy 340 a 360 ani uzavřený obrys; jiný CAD by kvůli tomu odmítl celý soubor
  for (let i = Z.sekce.BLOCKS[0]; i < Z.sekce.ENTITIES[1]; i += 2) if (+R[i] === 0 && R[i + 1].trim() === 'WIPEOUT') { const m = {}; let k = i + 2; for (; k < R.length && +R[k] !== 0; k += 2) m[+R[k]] = k; if (!m[340] && m[23]) upr.push([m[23] + 2, m[23] + 2, ['340', '0']]); if (!m[360] && m[71]) upr.push([m[71], m[71], ['360', '0']]);
    const x = []; for (let q = i + 2; q < k; q += 2) if (+R[q] === 14) x.push(q); const z = x[0], l = x[x.length - 1]; if (x.length > 2 && m[91] && (+R[z + 1] !== +R[l + 1] || +R[z + 3] !== +R[l + 3])) upr.push([m[91], m[91] + 2, [' 91', String(x.length + 1)]], [l + 4, l + 4, [' 14', R[z + 1], ' 24', R[z + 3]]]); i = k - 2; } // obrys musí být uzavřený
  // výřezy s číslem 0 (vznikají převodem z DWG) by jiný CAD nechal prázdné
  const cislaVyrezu = v.listy.flatMap(l => l.z ? [l.vlastni, ...l.prvky.filter(e => e.t === 'vyrez').map(e => e.z)] : []).filter(Boolean).map(q => { for (let k = q[0]; k < q[1]; k += 2) if (+R[k] === 69) return +R[k + 1]; }), prevod = cislaVyrezu.includes(0);
  if (prevod) for (const l of v.listy) if (l.z) { let id = 2; const z = [l.vlastni, ...l.prvky.filter(e => e.t === 'vyrez').map(e => e.z)]; z.forEach((q, i) => { if (!q) return; for (let k = q[0]; k < q[1]; k += 2) if (+R[k] === 69) { const n = i ? id++ : 1; upr.push([k, k + 2, [' 69', String(n)]]); for (let m = q[0]; m < q[1]; m += 2) if (+R[m] === 68 && +R[m + 1] === 0) upr.push([m, m + 2, [' 68', String(n)]]); } }); }
  if (Z.hlav.$ACADVER !== undefined && +(String(R[Z.hlav.$ACADVER + 1]).match(/AC(\d+)/) || [, 9999])[1] < 1021) upr.push([Z.hlav.$ACADVER, Z.hlav.$ACADVER + 2, ['  1', 'AC1021']]); // soubor se píše v UTF-8, a to je DXF až od verze 2007
  if (v.meritko > 0) { const d = v.meritko / v.naMm(), i = Z.hlav.$DIMSCALE; if (i === undefined) pridej(Z.sekce.HEADER[1], ['  9', '$DIMSCALE', ' 40', f(d)]); else if (abs(+R[i + 1] - d) > 1e-9 * d) upr.push([i, i + 2, [' 40', f(d)]]); }
  if (v.ltZmena && Z.hlav.$LTSCALE) upr.push([Z.hlav.$LTSCALE, Z.hlav.$LTSCALE + 2, [' 40', f(v.ltscale)]]);
  if (Z.hlav.$HANDSEED !== undefined) upr.push([Z.hlav.$HANDSEED, Z.hlav.$HANDSEED + 2, ['  5', hex(seed + 16)]]); else pridej(Z.sekce.HEADER[1], ['  9', '$HANDSEED', '  5', hex(seed + 16)]);
  upr.forEach((u, i) => u.push(i)); upr.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[3] - b[3]);
  const o = []; let k = 0; const jm = v.jmenaH && [...v.jmenaH].some(q => q[0] !== q[1]) ? v.jmenaH : null, dej = (a, b) => { if (!jm) { for (let i = a; i < b; i++) o.push(R[i]); return; } for (let i = a; i < b; i += 2) { o.push(R[i]); if (i + 1 < b) o.push(+R[i] === 8 && jm.has(R[i + 1]) ? hlDxf(jm.get(R[i + 1])) : R[i + 1]); } };
  for (const [od, doo, radky] of upr) { if (od < k) continue; dej(k, od); for (const r of radky) o.push(r); k = doo; } dej(k, R.length);
  return o.join('\r\n') + '\r\n';
};
const layout = (h, vl, l, r, por) => [0, 'LAYOUT', 5, h, 330, vl, 100, 'AcDbPlotSettings', 1, '', 2, 'none_device', 4, '', 6, '', 40, 0, 41, 0, 42, 0, 43, 0, 44, l.w || 0, 45, l.h || 0, 46, 0, 47, 0, 48, 0, 49, 0, 140, 0, 141, 0, 142, 1, 143, 1, 70, l.model ? 1712 : 688, 72, 1, 73, 0, 74, 5, 7, '', 75, 16, 76, 0, 77, 2, 78, 300, 147, 1, 148, 0, 149, 0, 100, 'AcDbLayout', 1, l.nazev, 70, 1, 71, por, 10, 0, 20, 0, 11, l.w || 420, 21, l.h || 297, 12, 0, 22, 0, 32, 0, 14, 0, 24, 0, 34, 0, 15, l.w || 420, 25, l.h || 297, 35, 0, 146, 0, 13, 0, 23, 0, 33, 0, 16, 1, 26, 0, 36, 0, 17, 0, 27, 1, 37, 0, 76, 0, 330, r];

// ── prázdný výkres ──
const TYPY = [['Čárkovaná hustá', 'skryté hrany, detail', [1.5, -1]], ['Čárkovaná dlouhá', '', [8, -2]], ['Hranice', 'hranice pozemku', [12, -1.5, 1, -1.5, 1, -1.5]], ['Čárkovaná', 'skryté hrany', [3, -1.5]], ['Čerchovaná', 'osy', [8, -1.5, .5, -1.5]], ['Čerchovaná 2T', 'nad rovinou řezu', [8, -1.5, .5, -1.5, .5, -1.5]], ['Tečkovaná', '', [.3, -1.2]], ['Hydroizolace', 'plné obdélníky mezi dvěma tenkými čarami', [5, -5]]];
const HLADINY = [['Konstrukce v řezu', 7, .6], ['Konstrukce v pohledu', 7, .3], ['Rozhraní materiálů', 7, .15], ['Nad řezem', 7, .3, 'Čárkovaná'], ['Příčky', 7, .6], ['Okna a dveře', 7, .3], ['Vybavení', 8, .15], ['Osy', 7, .15, 'Čerchovaná'], ['Šrafy', 7, .15], ['Kóty', 7, .15], ['Texty', 7, .15], ['Terén', 34, .3], ['Rozpiska', 7, .15], ['Výřezy', 8, .15, , false]];
const prazdny = (jednotka = 'mm') => {
  let n = 0x10; const H = () => hex(n++), o = [], d = (...q) => { for (let i = 0; i < q.length; i += 2) o.push(String(q[i]), String(q[i + 1])); }, SR = 'AcDbSymbolTableRecord';
  d(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1032', 9, '$DWGCODEPAGE', 3, 'ANSI_1250', 9, '$INSUNITS', 70, jednotka === 'm' ? 6 : 4, 9, '$MEASUREMENT', 70, 1, 9, '$LTSCALE', 40, 1, 9, '$PSLTSCALE', 70, 1, 9, '$LWDISPLAY', 290, 0, 9, '$HANDSEED', 5, 'FFFF', 0, 'ENDSEC', 0, 'SECTION', 2, 'CLASSES', 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES');
  const tab = (nazev, rad) => { const h = H(); d(0, 'TABLE', 2, nazev, 5, h, 330, '0', 100, 'AcDbSymbolTable', 70, rad.length); if (nazev === 'DIMSTYLE') d(100, 'AcDbDimStyleTable', 71, 0); for (const r of rad) d(0, nazev, nazev === 'DIMSTYLE' ? 105 : 5, r.h || H(), 330, h, 100, SR, 100, r.c, 2, r.n, 70, 0, ...(r.x || [])); d(0, 'ENDTAB'); };
  const hm = H(), hp = H(), lm = H(), lp = H(), dk = H(), dl = H(), dps = H(), pl = H(), ds = H();
  tab('VPORT', [{ c: 'AcDbViewportTableRecord', n: '*Active', x: [10, 0, 20, 0, 11, 1, 21, 1, 12, 5000, 22, 5000, 13, 0, 23, 0, 14, 10, 24, 10, 15, 10, 25, 10, 16, 0, 26, 0, 36, 1, 17, 0, 27, 0, 37, 0, 40, 15000, 41, 1.8, 42, 50, 43, 0, 44, 0, 50, 0, 51, 0, 71, 0, 72, 1000, 73, 1, 74, 3, 75, 0, 76, 0, 77, 0, 78, 0] }]);
  const lt = (n, p, v) => ({ c: 'AcDbLinetypeTableRecord', n, x: [3, p, 72, 65, 73, v.length, 40, v.reduce((s, q) => s + abs(q), 0), ...v.flatMap(q => [49, q, 74, 0])] });
  tab('LTYPE', [lt('ByBlock', '', []), lt('ByLayer', '', []), lt('Continuous', 'plná', []), ...TYPY.map(t => lt(...t))]);
  tab('LAYER', [['0', 7, .25], ...HLADINY].map(([m, b, tl, typ, tisk]) => ({ c: 'AcDbLayerTableRecord', n: m, x: [62, b, 6, typ || 'Continuous', 290, tisk === false ? 0 : 1, 370, Math.round(tl * 100), 390, pl] })));
  tab('STYLE', [['Standard', 'arial.ttf'], ['Arial tučný', 'Arial Bold.ttf']].map(([m, p]) => ({ c: 'AcDbTextStyleTableRecord', n: m, x: [40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, p, 4, '', 1001, 'ACAD', 1000, 'Arial', 1071, /bold/i.test(p) ? 0x2000022 : 34] })));
  tab('VIEW', []); tab('UCS', []); tab('APPID', [{ c: 'AcDbRegAppTableRecord', n: 'ACAD' }]); tab('DIMSTYLE', [{ h: ds, c: 'AcDbDimStyleTableRecord', n: 'Standard' }]);
  tab('BLOCK_RECORD', [[hm, '*Model_Space', lm], [hp, '*Paper_Space', lp]].map(([h, m, l]) => ({ h, c: 'AcDbBlockTableRecord', n: m, x: [340, l] })).map(r => ({ ...r, x: r.x })));
  d(0, 'ENDSEC', 0, 'SECTION', 2, 'BLOCKS'); for (const [h, m] of [[hm, '*Model_Space'], [hp, '*Paper_Space']]) { const p = m[1] === 'P' ? [67, 1] : []; d(0, 'BLOCK', 5, H(), 330, h, 100, 'AcDbEntity', ...p, 8, '0', 100, 'AcDbBlockBegin', 2, m, 70, 0, 10, 0, 20, 0, 30, 0, 3, m, 1, '', 0, 'ENDBLK', 5, H(), 330, h, 100, 'AcDbEntity', ...p, 8, '0', 100, 'AcDbBlockEnd'); }
  d(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES', 0, 'ENDSEC', 0, 'SECTION', 2, 'OBJECTS');
  d(0, 'DICTIONARY', 5, dk, 330, '0', 100, 'AcDbDictionary', 281, 1, 3, 'ACAD_LAYOUT', 350, dl, 3, 'ACAD_PLOTSTYLENAME', 350, dps);
  d(0, 'DICTIONARY', 5, dl, 330, dk, 100, 'AcDbDictionary', 281, 1, 3, 'Model', 350, lm, 3, 'List 1', 350, lp); d(0, 'ACDBDICTIONARYWDFLT', 5, dps, 330, dk, 100, 'AcDbDictionary', 281, 1, 3, 'Normal', 350, pl, 100, 'AcDbDictionaryWithDefault', 340, pl); d(0, 'ACDBPLACEHOLDER', 5, pl, 330, dps);
  d(...layout(lm, dl, { nazev: 'Model', model: true }, hm, 0), ...layout(lp, dl, { nazev: 'List 1', w: 420, h: 297 }, hp, 1), 0, 'ENDSEC', 0, 'EOF');
  const v = cti(o.join('\n').replace(/\$HANDSEED\n5\nFFFF/, '$HANDSEED\n5\n' + hex(n + 16))); v.zaklad.placeholder = pl; return v;
};

// ── rozpiska: blok s vyplnitelnými poli, 180 × 50 mm, vložení v pravém dolním rohu ──
const POLE = [['STAVBA', 'Stavba', '', -178, 37.5, 4.5], ['MISTO', 'Místo', '', -178, 25.6, 2.5], ['INVESTOR', 'Investor', '', -178, 14.6, 2.5], ['VYPRACOVAL', 'Vypracoval', '', -118, 14.6, 2.5], ['OBSAH', 'Výkres', '', -178, 2.4, 4.5], ['STUPEN', 'Stupeň', '', -58, 38, 2.5], ['FORMAT', 'Formát', '', -58, 25.6, 2.5], ['DATUM', 'Datum', '', -28, 25.6, 2.5], ['MERITKO', 'Měřítko', '', -58, 14.6, 2.5], ['REVIZE', 'Revize', '', -28, 14.6, 2.5], ['CISLO', 'Číslo výkresu', '', -58, 2.4, 4.5]];
const rozpiska = (v, p, udaje) => {
  if (!v.styly.has('Arial tučný')) v.styly.set('Arial tučný', { nazev: 'Arial tučný', font: 'arialbd.ttf', sirka: 1, tucne: true });
  const st0 = [...v.styly.values()].find(s => s.nazev && /arial\.ttf/i.test(s.font)) || [...v.styly.values()][0], N = 'OS_ROZPISKA', z = { hl: '0', barva: 0, tl: -2 };
  const b0 = v.bloky.get(N); // chybí, nebo v ní nic není vidět (obsah smazaný přes Upravit blok): definice se postaví znovu
  if (!b0 || !b0.prvky.some(q => !q.sablona)) { const c = (a, b, tl) => ({ t: 'cara', b: [a, b], uz: false, ...z, tl }); v.bloky.set(N, { nazev: N, baze: [0, 0], prvky: [
    { t: 'cara', b: [[-180, 0], [0, 0], [0, 50], [-180, 50]], uz: true, ...z, tl: .5 }, c([-180, 12], [0, 12], .3), ...[23, 34].map(y => c([-180, y], [0, y], .15)), c([-60, 0], [-60, 50], .3), c([-30, 12], [-30, 34], .15), c([-120, 12], [-120, 23], .15),
    ...POLE.map(([, n, , x, y, h]) => ({ t: 'text', p: [x, y > 35 ? 46 : y > 24 ? 31.2 : y > 12 ? 20.2 : 9.4], v: 1.5, s: n, uhel: 0, zar: 0, svis: 0, styl: st0.nazev, hl: '0', barva: 8 })),
    ...POLE.map(([t, n, , x, y, h]) => ({ t: 'text', sablona: true, tag: t, vyzva: n, s: '', p: [x, y], v: h, uhel: 0, zar: 0, svis: 0, styl: h > 4 ? 'Arial tučný' : st0.nazev, ...z }))], ...(b0 ? { zm: true, puv: b0.puv || b0.prvky.map(e => e.z).filter(Boolean) } : {}) }); }
  return { t: 'blok', nazev: N, hl: v.hladiny.has('Rozpiska') ? 'Rozpiska' : '0', p, sx: 1, sy: 1, uhel: 0, at: POLE.map(([t, , , x, y, h]) => ({ t: 'text', tag: t, s: udaje[t] || '', p: [p[0] + x, p[1] + y], v: h, uhel: 0, zar: 0, svis: 0, styl: h > 4 ? 'Arial tučný' : st0.nazev, hl: '0', barva: 0, tl: -2 })) };
};
// Zapsaný text se zkusí načíst zpět. Když v něm chybí prvky, soubor se neuloží.
const overZapis = (v, t) => { const w = cti(t); for (const l of v.listy) { const q = w.listy.find(x => x.nazev === l.nazev); if (!q || q.prvky.length !== l.prvky.length) throw new Error(`Kontrola po zápisu nesedí: ${l.nazev}`); } return t; };
// Soubor typů čar (.lin): řádek „*NÁZEV,popis“ a pod ním „A,délky…“. V hranatých závorkách je text nebo tvar; patří k prvku před sebou.
const ctiLin = t => { const m = new Map(); let h = null; for (const r0 of String(t).split(/\r?\n/)) { const r = r0.trim(); if (!r || r[0] === ';') continue;
  if (r[0] === '*') { const i = r.indexOf(','); h = { nazev: (i < 0 ? r.slice(1) : r.slice(1, i)).trim(), popis: i < 0 ? '' : r.slice(i + 1).trim(), vzor: [] }; continue; } if (!h || !/^A\s*,/i.test(r)) continue;
  const casti = []; let z = 0, c = ''; for (const q of r.replace(/^A\s*,/i, '')) { if (q === '[') z++; else if (q === ']') z--; if (q === ',' && !z) { casti.push(c); c = ''; } else c += q; } casti.push(c);
  for (const q0 of casti) { const q = q0.trim(); if (q[0] !== '[') { const d = parseFloat(q); if (!isNaN(d)) h.vzor.push({ d }); continue; } const w = h.vzor[h.vzor.length - 1]; if (!w) continue; const v = q.replace(/^\[|\]$/g, '').split(','), tx = /^"(.*)"$/.exec(v[0].trim());
    if (tx) w.text = tx[1]; else if (/^bat$/i.test(v[0].trim()) && /ltypeshp/i.test(v[1] || '')) w.tvar = 134; else if (/^autoed\.sh[xp]$/i.test((v[1] || '').trim())) w.znak = v[0].trim(); else w.cizi = v[0].trim(); // tvar z cizího souboru .shx nakreslit neumíme, zůstane mezera
    for (const a of v.slice(2)) { const [k, x] = a.split('=').map(y => y.trim().toLowerCase()), n = parseFloat(x); if (isNaN(n)) continue; if (k === 's') w.s = n; else if (k === 'r' || k === 'u' || k === 'a') w.r = n * Math.PI / 180; else if (k === 'x') w.x = n; else if (k === 'y') w.y = n; } }
  if (h.nazev && h.vzor.length) m.set(h.nazev, h); h = null; } return [...m.values()]; };
// Zdrojový soubor tvarů (.shp): „*číslo,počet,NÁZEV“ a kódy. Umí pero dolů a nahoru (1, 2), posun (8, 9), oblouk s vyboulením (00C) a měřítko (3, 4). Vrací Map název → lomené čáry.
const ctiShp = t => { const m = new Map(), radky = String(t).split(/\r?\n/).map(q => q.replace(/;.*$/, '').trim()).filter(Boolean); let i = 0;
  while (i < radky.length) { if (radky[i][0] !== '*') { i++; continue; } const n = radky[i].split(',').pop().trim(); i++; const c = []; while (i < radky.length && radky[i][0] !== '*') { for (const q of radky[i].replace(/[()]/g, '').split(',')) { const x = q.trim(); if (x) c.push(/^-?0[0-9a-f]+$/i.test(x) ? parseInt(x, 16) : parseInt(x, 10)); } i++; }
    const cary = []; let kde = [0, 0], dole = true, cara = null, k = 1, j = 0; const jdi = q => { if (dole) { if (!cara) cary.push(cara = [kde]); cara.push(q); } else cara = null; kde = q; };
    while (j < c.length) { const z = c[j++]; if (z === 0) break; if (z === 1) dole = true; else if (z === 2) { dole = false; cara = null; } else if (z === 3) k /= c[j++]; else if (z === 4) k *= c[j++]; else if (z === 8) { jdi([kde[0] + c[j] * k, kde[1] + c[j + 1] * k]); j += 2; } else if (z === 9) { while (j + 1 < c.length && (c[j] || c[j + 1])) { jdi([kde[0] + c[j] * k, kde[1] + c[j + 1] * k]); j += 2; } j += 2; }
      else if (z === 12) { const a = kde, b = [kde[0] + c[j] * k, kde[1] + c[j + 1] * k], bu = c[j + 2] / 127; j += 3; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!dole || !d || !bu) { jdi(b); continue; } // vyboulení: + proti směru hodin
        const u = 4 * Math.atan(bu), rr = d / 2 / Math.sin(u / 2), sx = (a[0] + b[0]) / 2 - (b[1] - a[1]) / d * rr * Math.cos(u / 2), sy = (a[1] + b[1]) / 2 + (b[0] - a[0]) / d * rr * Math.cos(u / 2), a0 = Math.atan2(a[1] - sy, a[0] - sx), N = Math.max(4, Math.ceil(Math.abs(u) / .3)); for (let q = 1; q < N; q++) jdi([sx + Math.abs(rr) * Math.cos(a0 + u * q / N), sy + Math.abs(rr) * Math.sin(a0 + u * q / N)]); jdi(b); } }
    if (n && cary.length) m.set(n, cary); } return m; };
// Soubor šraf (.pat): „*NÁZEV, popis“ a řádky „úhel, x, y, posun, rozteč, čárky…“. Vrací Map název → řady ve tvaru jako OS.VZORY (mm na papíře).
const ctiPat = t => { const m = new Map(); let n = null; for (const r0 of String(t).split(/\r?\n/)) { const r = r0.trim(); if (!r || r[0] === ';') continue; if (r[0] === '*') { const i = r.indexOf(','); n = (i < 0 ? r.slice(1) : r.slice(1, i)).trim(); m.set(n, []); continue; } if (!n) continue; const c = r.split(',').map(x => parseFloat(x)); if (c.length < 5 || c.some(isNaN)) continue; m.get(n).push([c[0], c[1], c[2], c[3], c[4], c.slice(5)]); }
  for (const [k, v] of m) if (!v.length || /^solid$/i.test(k)) m.delete(k); return m; };
Object.assign(OS, { ctiLin, ctiPat, ctiShp, bezNahledu, TYPY_CAR: TYPY, dekoduj, cti, zapis, overZapis, prazdny, rozpiska, FORMATY, POLE });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
