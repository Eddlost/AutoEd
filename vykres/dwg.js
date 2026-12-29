// DWG: čtení binárního výkresu (AC1015 = 2000, AC1018 = 2004, AC1021 = 2007, AC1024 = 2010, AC1027 = 2013, AC1032 = 2018) a převod na text DXF, který přečte OS.cti.
// Logika čtení vychází z knihovny ACadSharp (licence MIT, autor DomCR, github.com/DomCR/ACadSharp, text v LICENCE-PREVZATE.md) a z veřejné specifikace ODA „Open Design Specification for .dwg“.
// Formát 2000 má jednodušší stavbu: tabulka sekcí hned za hlavičkou, nic není stlačené a entity bloku tvoří řetěz (první, poslední, další).
// Stavba souboru od 2004: zašifrovaná hlavička → mapa stránek → mapa sekcí → sekce stlačené LZ77. Objekty jsou proud bitů; od verze 2007 mají texty a odkazy vlastní proudy na konci objektu.
// Formát 2007 má vlastní stavbu: hlavička a stránky jsou proložené kódem Reed-Solomon, jiná varianta LZ77, mapy z 64bitových čísel. Kontrolní bajty se jen přeskočí, poškozená data se z nich neopravují.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS;
const { PI, hypot } = Math, ST = 180 / PI, D32 = 4294967296;
// Handle bývá malé číslo, ale některé programy píšou 64bitová (A008000000000086). Horních 32 bitů se proto nahradí pořadím v tabulce a číslo zůstane přesné.
let horni = [0], horniKde = new Map([[0, 0]]);
const sloz = (hi, lo) => { let i = horniKde.get(hi); if (i === undefined) { i = horni.length; horni.push(hi); horniKde.set(hi, i); } return i * D32 + lo; };
const hx = n => { const i = Math.floor(n / D32); return i ? horni[i].toString(16).toUpperCase() + (n % D32).toString(16).toUpperCase().padStart(8, '0') : n.toString(16).toUpperCase(); };
const VERZE = { AC1006: 'R10', AC1009: 'R11/R12', AC1012: 'R13', AC1014: 'R14', AC1015: '2000', AC1018: '2004', AC1021: '2007', AC1024: '2010', AC1027: '2013', AC1032: '2018' };
const TL = [0, 5, 9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 53, 60, 70, 80, 90, 100, 106, 120, 140, 158, 200, 211]; TL[29] = -1; TL[30] = -2; TL[31] = -3; // tloušťky čar podle indexu
const STRANKY = { 28: 1250, 29: 1251, 30: 1252, 32: 1253, 33: 1254, 34: 1255, 35: 1256, 36: 1257 };
const JMENA = { 1: 'TEXT', 2: 'ATTRIB', 3: 'ATTDEF', 4: 'BLOCK', 5: 'ENDBLK', 6: 'SEQEND', 7: 'INSERT', 8: 'MINSERT', 10: 'VERTEX', 11: 'VERTEX', 12: 'VERTEX', 13: 'VERTEX', 14: 'VERTEX', 15: 'POLYLINE', 16: 'POLYLINE', 17: 'ARC', 18: 'CIRCLE', 19: 'LINE', 20: 'DIMENSION', 21: 'DIMENSION', 22: 'DIMENSION', 23: 'DIMENSION', 24: 'DIMENSION', 25: 'DIMENSION', 26: 'DIMENSION', 27: 'POINT', 28: '3DFACE', 29: 'POLYLINE', 30: 'POLYLINE', 31: 'SOLID', 32: 'TRACE', 33: 'SHAPE', 34: 'VIEWPORT', 35: 'ELLIPSE', 36: 'SPLINE', 37: 'REGION', 38: '3DSOLID', 39: 'BODY', 40: 'RAY', 41: 'XLINE', 42: 'DICTIONARY', 43: 'OLEFRAME', 44: 'MTEXT', 45: 'LEADER', 46: 'TOLERANCE', 47: 'MLINE', 48: 'BLOCK_CONTROL', 49: 'BLOCK_RECORD', 50: 'LAYER_CONTROL', 51: 'LAYER', 52: 'STYLE_CONTROL', 53: 'STYLE', 56: 'LTYPE_CONTROL', 57: 'LTYPE', 60: 'VIEW_CONTROL', 61: 'VIEW', 62: 'UCS_CONTROL', 63: 'UCS', 64: 'VPORT_CONTROL', 65: 'VPORT', 66: 'APPID_CONTROL', 67: 'APPID', 68: 'DIMSTYLE_CONTROL', 69: 'DIMSTYLE', 70: 'VP_ENT_HDR_CONTROL', 71: 'VP_ENT_HDR', 72: 'GROUP', 73: 'MLINESTYLE', 74: 'OLE2FRAME', 76: 'LONG_TRANSACTION', 77: 'LWPOLYLINE', 78: 'HATCH', 79: 'XRECORD', 80: 'ACDBPLACEHOLDER', 81: 'VBA_PROJECT', 82: 'LAYOUT', 498: 'ACAD_PROXY_ENTITY', 499: 'ACAD_PROXY_OBJECT' };
const ENTITA = new Set([1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 43, 44, 45, 46, 47, 74, 77, 78, 498]);
const le32 = (b, i) => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0, le64 = (b, i) => le32(b, i) + le32(b, i + 4) * 4294967296;

// ── LZ77 (varianta AC1018) ──
const lz = (s, i, d, o, ko) => {
  const ks = s.length, lit = n => { if (i + n > ks || o + n > ko) throw new Error('LZ77: data přetékají'); while (n-- > 0) d[o++] = s[i++]; return s[i++]; };
  const delka = c => { let n = c & 15; if (!n) { let b; while (!(b = s[i++])) { n += 255; if (i > ks) throw new Error('LZ77: konec dat'); } n += 15 + b; } return n; };
  const kolik = (c, m) => { let n = c & m; if (!n) { let b; while (!(b = s[i++])) { n += 255; if (i > ks) throw new Error('LZ77: konec dat'); } n += b + m; } return n + 2; };
  let op = s[i++];
  if (op > 0x11) op = lit(op - 17);
  if ((op & 0xF0) === 0) op = lit(delka(op) + 3);
  while (op !== 0x11) {
    if (i > ks || op === undefined) throw new Error('LZ77: konec dat');
    let zpet = 0, n = 0;
    if (op < 0x10 || op >= 0x40) { n = (op >> 4) - 1; zpet = ((op >> 2 & 3) | (s[i++] << 2)) + 1; }
    else if (op < 0x20) { n = kolik(op, 7); zpet = (op & 8) << 11; const p = s[i++]; zpet |= p >> 2; zpet |= s[i++] << 6; zpet += 0x4000; op = p; }
    else { n = kolik(op, 31); const p = s[i++]; zpet |= p >> 2; zpet |= s[i++] << 6; zpet += 1; op = p; }
    if (zpet > o || o + n > ko) throw new Error('LZ77: odkaz mimo data');
    for (let z = o - zpet; n > 0; n--) d[o++] = d[z++];
    let l = op & 3; if (!l) { op = s[i++]; if ((op & 0xF0) === 0) l = delka(op) + 3; }
    if (l) op = lit(l);
  }
  return o;
};

// ── LZ77 (varianta AC1021) ── doslovné bajty jsou přeházené po blocích; [odkud, kolik] pro zbytek 1 až 31 bajtů, délka 2 a 3 je pozpátku
const BLOK = [[], [0, 1], [0, 2], [0, 3], [0, 4], [4, 1, 0, 4], [5, 1, 1, 4, 0, 1], [5, 2, 1, 4, 0, 1], [0, 8], [8, 1, 0, 8], [9, 1, 1, 8, 0, 1], [9, 2, 1, 8, 0, 1], [8, 4, 0, 8], [12, 1, 8, 4, 0, 8], [13, 1, 9, 4, 1, 8, 0, 1], [13, 2, 9, 4, 1, 8, 0, 1],
  [8, 8, 0, 8], [9, 8, 8, 1, 0, 8], [17, 1, 9, 8, 1, 8, 0, 1], [16, 3, 8, 8, 0, 8], [16, 4, 8, 8, 0, 8], [20, 1, 16, 4, 8, 8, 0, 8], [20, 2, 16, 4, 8, 8, 0, 8], [20, 3, 16, 4, 8, 8, 0, 8], [16, 8, 8, 8, 0, 8], [17, 8, 16, 1, 8, 8, 0, 8], [25, 1, 17, 8, 16, 1, 8, 8, 0, 8], [25, 2, 17, 8, 16, 1, 8, 8, 0, 8],
  [24, 4, 16, 8, 8, 8, 0, 8], [28, 1, 24, 4, 16, 8, 8, 8, 0, 8], [28, 2, 24, 4, 16, 8, 8, 8, 0, 8], [30, 1, 26, 4, 18, 8, 10, 8, 2, 8, 0, 2]];
const lz21 = (s, i, delka, n) => {
  const d = new Uint8Array(n), kon = i + delka; if (kon > s.length) throw new Error('LZ77: konec dat'); let o = 0, l = 0, zpet = 0, op = s[i++];
  const usek = (z, k) => { if (k === 2 || k === 3) for (let q = k - 1; q >= 0; q--) d[o++] = s[z + q]; else for (let q = 0; q < k; q++) d[o++] = s[z + q]; };
  const pokyn = () => { const t = op >> 4;
    if (t === 0) { l = (op & 15) + 0x13; zpet = s[i++]; op = s[i++]; l += op >> 3 & 16; zpet += ((op & 0x78) << 5) + 1; }
    else if (t === 1) { l = (op & 15) + 3; zpet = s[i++]; op = s[i++]; zpet += ((op & 0xF8) << 5) + 1; }
    else if (t === 2) { zpet = s[i] | s[i + 1] << 8; i += 2; l = op & 7; if (op & 8) { zpet++; l += s[i++] << 3; op = s[i++]; l += ((op & 0xF8) << 8) + 0x100; } else { op = s[i++]; l += op & 0xF8; } }
    else { l = t; zpet = op & 15; op = s[i++]; zpet += ((op & 0xF8) << 1) + 1; } };
  if (i < kon && (op & 0xF0) === 0x20) { i += 3; l = s[i - 1] & 7; }
  while (i < kon) {
    if (!l) { l = op + 8; if (l === 0x17) { let k = s[i++]; l += k; if (k === 255) do { k = s[i] | s[i + 1] << 8; i += 2; l += k; } while (k === 0xFFFF && i < kon); } }
    if (i + l > kon || o + l > n) throw new Error('LZ77: data přetékají');
    for (; l >= 32; l -= 32, i += 32) { usek(i + 24, 8); usek(i + 16, 8); usek(i + 8, 8); usek(i, 8); }
    for (let q = 0, B1 = BLOK[l]; q < B1.length; q += 2) usek(i + B1[q], B1[q + 1]); i += l; l = 0; if (i >= kon) break;
    op = s[i++]; pokyn();
    for (;;) { if (zpet > o || o + l > n) throw new Error('LZ77: odkaz mimo data'); for (let z = o - zpet; l > 0; l--) d[o++] = d[z++];
      l = op & 7; if (l || i >= kon) break; op = s[i++]; if (op >> 4 === 0) break; if (op >> 4 === 15) op &= 15; pokyn(); }
  }
  return d;
};

// ── kontejner: hlavička, mapa stránek, mapa sekcí ──
const kontejner = b => {
  const h = new Uint8Array(0x6C); let seme = 1; for (let i = 0; i < 0x6C; i++) { seme = (Math.imul(seme, 0x343FD) + 0x269EC3) | 0; h[i] = b[0x80 + i] ^ (seme >>> 16 & 255); }
  if (String.fromCharCode(...h.subarray(0, 11)) !== 'AcFssFcAJMB') throw new Error('hlavička souboru nesedí');
  const sys = (adr, typ) => { if (!(adr > 0) || adr + 20 > b.length || le32(b, adr) !== typ) throw new Error('systémová stránka nesedí'); const n = le32(b, adr + 4); if (n > b.length * 300 + 1e6) throw new Error('systémová stránka je moc velká'); const d = new Uint8Array(n); if (le32(b, adr + 12) === 2) lz(b, adr + 20, d, 0, n); else d.set(b.subarray(adr + 20, adr + 20 + n)); return d; };
  const pm = sys(le64(h, 0x54) + 0x100, 0x41630E3B), stranky = new Map(); let adr = 0x100;
  for (let i = 0; i + 8 <= pm.length;) { const c = le32(pm, i) | 0, n = le32(pm, i + 4); i += 8; if (c >= 0) stranky.set(c, adr); else i += 16; adr += n; }
  const sm = sys(stranky.get(le32(h, 0x5C)), 0x4163003B), pocet = le32(sm, 0), sekce = {}; let i = 20;
  for (let k = 0; k < pocet && i + 96 <= sm.length; k++) {
    const vel = le64(sm, i), ps = le32(sm, i + 8), max = le32(sm, i + 12), komp = le32(sm, i + 20); let jm = ''; for (let q = 0; q < 64 && sm[i + 32 + q]; q++) jm += String.fromCharCode(sm[i + 32 + q]); i += 96;
    const str = []; for (let q = 0; q < ps && i + 16 <= sm.length; q++) { str.push([le32(sm, i), le32(sm, i + 4), le64(sm, i + 8)]); i += 16; } sekce[jm] = { vel, max, komp, str };
  }
  return jm => { // rozbalená data sekce
    const s = sekce[jm]; if (!s) return null; let konec = s.vel; for (const q of s.str) konec = Math.max(konec, q[2] + s.max); if (!(konec < 1e9 && konec <= b.length * 300 + 1e6)) throw new Error('sekce je moc velká');
    const d = new Uint8Array(konec);
    for (const [cislo, , od] of s.str) { const a = stranky.get(cislo); if (a === undefined || a + 32 > b.length) throw new Error('chybí stránka sekce'); const m = (0x4164536B ^ a) >>> 0; if (((le32(b, a) ^ m) >>> 0) !== 0x4163043B) throw new Error('stránka sekce nesedí'); const kn = (le32(b, a + 8) ^ m) >>> 0;
      if (s.komp === 2) lz(b, a + 32, d, od, Math.min(konec, od + s.max)); else d.set(b.subarray(a + 32, a + 32 + Math.min(kn, s.max)), od); }
    return d;
  };
};

// Formát 2007: hlavička na 0x80, data od 0x480. Bajty jsou proložené po blocích Reed-Solomon (255, k): blok j má svoje bajty na místech j, j + počet, j + 2 × počet…
const kontejner2007 = b => {
  const MEZ = b.length * 300 + 1e6, proloz = (od, pocet, k) => { if (!(od >= 0 && pocet > 0 && od + pocet * k <= b.length)) throw new Error('stránka leží mimo soubor'); const d = new Uint8Array(pocet * k); for (let j = 0, o = 0; j < pocet; j++) for (let q = 0, z = od + j; q < k; q++, z += pocet) d[o++] = b[z]; return d; };
  const h0 = proloz(0x80, 3, 239), dh = le32(h0, 24) | 0; if (Math.abs(dh) > h0.length - 32) throw new Error('hlavička souboru nesedí'); const h = dh < 0 ? h0.slice(32, 32 + 0x110) : lz21(h0, 32, dh, 0x110), H = i => le64(h, i);
  if (H(0) < 0x70 || H(0) > 0x110) throw new Error('hlavička souboru nesedí');
  const mapa = (od, komp, vel, opak) => { if (!(komp > 0 && vel > 0 && vel < MEZ && opak > 0 && od >= 0)) throw new Error('mapa souboru nesedí'); const d = proloz(0x480 + od, Math.ceil(Math.ceil(komp / 8) * 8 * opak / 239), 239); return komp < vel ? lz21(d, 0, komp, vel) : d.subarray(0, vel); };
  const pm = mapa(H(0x38), H(0x50), H(0x58), H(0x18)), stranky = new Map(); let adr = 0;
  for (let i = 0; i + 16 <= pm.length; i += 16) { const vel = le64(pm, i); if (!(le32(pm, i + 12) & 0x80000000)) stranky.set(le64(pm, i + 8), [adr, vel]); adr += vel; } // záporné číslo = volné místo
  const s0 = stranky.get(H(0xC0)); if (!s0) throw new Error('chybí mapa sekcí'); const sm = mapa(s0[0], H(0xB0), H(0xC8), H(0xD8)), sekce = {};
  for (let i = 0; i + 64 <= sm.length;) {
    const vel = le64(sm, i), dj = le64(sm, i + 32), kod = le64(sm, i + 48), n = le64(sm, i + 56); i += 64; if (i + dj + n * 56 > sm.length) throw new Error('mapa sekcí nesedí');
    let jm = ''; for (let q = 0; q + 1 < dj; q += 2) { const c = sm[i + q] | sm[i + q + 1] << 8; if (c) jm += String.fromCharCode(c); } i += dj; const str = [];
    for (let k = 0; k < n; k++, i += 56) str.push({ od: le64(sm, i), cislo: le64(sm, i + 16), vel: le64(sm, i + 24), komp: le64(sm, i + 32) }); if (jm) sekce[jm] = { vel, kod, str };
  }
  return jm => {
    const s = sekce[jm]; if (!s) return null; let konec = s.vel; for (const q of s.str) konec = Math.max(konec, q.od + q.vel); if (!(konec < 1e9 && konec <= MEZ)) throw new Error('sekce je moc velká'); const d = new Uint8Array(konec);
    for (const q of s.str) { const a = stranky.get(q.cislo); if (!a) throw new Error('chybí stránka sekce'); const z = 0x480 + a[0], k = Math.ceil(q.komp / 8) * 8; if (z + q.komp > b.length) throw new Error('stránka leží mimo soubor');
      const p = s.kod === 4 ? proloz(z, Math.ceil(k / 251), 251) : b.subarray(z, z + a[1]); d.set(q.komp === q.vel ? p.subarray(0, q.vel) : lz21(p, 0, q.komp, q.vel), q.od); }
    return d;
  };
};

// Formát 2000: počet sekcí na 0x15, pak záznamy po 9 bajtech (číslo, začátek, délka). Objekty mají adresy v celém souboru.
const kontejner2000 = b => {
  const n = le32(b, 0x15), JM = ['AcDb:Header', 'AcDb:Classes', 'AcDb:Handles'], sekce = {}; if (!(n >= 3 && n <= 16) || 0x19 + n * 9 > b.length) throw new Error('tabulka sekcí nesedí');
  for (let k = 0; k < n; k++) { const i = 0x19 + k * 9, od = le32(b, i + 1), vel = le32(b, i + 5); if (!JM[b[i]]) continue; if (!(od > 0) || od + vel > b.length) throw new Error('sekce leží mimo soubor'); sekce[JM[b[i]]] = b.subarray(od, od + vel); }
  return jm => jm === 'AcDb:AcDbObjects' ? b : sekce[jm] || null;
};

// ── čtení bitů: B = data, P = místo v proudu objektu, T = místo v proudu textů, HP = místo v proudu odkazů (vše v bitech) ──
let B, P, T, HP, KON, P0, V, r2004, r2007, r2010, r2013, r2018, dek, out;
const f64 = new Float64Array(1), u8 = new Uint8Array(f64.buffer);
const bit = () => { const v = (B[P >> 3] >> (7 - (P & 7))) & 1; P++; return v; };
const bb = () => { const i = P >> 3, s = P & 7; P += 2; return (((B[i] << 8) | B[i + 1]) >> (14 - s)) & 3; };
const rc = () => { const i = P >> 3, s = P & 7; P += 8; return s ? ((B[i] << s) | (B[i + 1] >> (8 - s))) & 255 : B[i]; };
const rs = () => rc() | (rc() << 8), rl = () => rc() | (rc() << 8) | (rc() << 16) | (rc() << 24);
const rd = () => { const s = P & 7; let i = P >> 3; P += 64; if (s) { const t = 8 - s; for (let k = 0; k < 8; k++, i++) u8[k] = (B[i] << s) | (B[i + 1] >> t); } else for (let k = 0; k < 8; k++) u8[k] = B[i + k]; return f64[0]; };
const bs = () => { switch (bb()) { case 0: return (rs() << 16) >> 16; case 1: return rc(); case 2: return 0; default: return 256; } };
const bl = () => { switch (bb()) { case 0: return rl(); case 1: return rc(); default: return 0; } };
const bd = () => { switch (bb()) { case 0: return rd(); case 1: return 1; default: return 0; } };
const bll = () => { const n = (bit() << 2) | (bit() << 1) | bit(); let v = 0, m = 1; for (let k = 0; k < n; k++) { v += rc() * m; m *= 256; } return v; };
const dd = d => { switch (bb()) { case 0: return d; case 1: f64[0] = d; u8[0] = rc(); u8[1] = rc(); u8[2] = rc(); u8[3] = rc(); return f64[0]; case 2: f64[0] = d; u8[4] = rc(); u8[5] = rc(); u8[0] = rc(); u8[1] = rc(); u8[2] = rc(); u8[3] = rc(); return f64[0]; default: return rd(); } };
let X, Y, Z; const b3 = () => { X = bd(); Y = bd(); Z = bd(); }, be = () => { if (bit()) { X = 0; Y = 0; Z = 1; } else b3(); }, bt = () => bit() ? 0 : bd();
const kolik = n => { if (!(n >= 0 && n <= KON - P)) throw new Error('nesmyslný počet'); return n; };
const odkaz = (zaklad, zP) => { // odkaz (handle): 4 bity kód, 4 bity počet bajtů, pak číslo
  let p = zP ? P : HP; const bajt = () => { const i = p >> 3, s = p & 7; p += 8; return s ? ((B[i] << s) | (B[i + 1] >> (8 - s))) & 255 : B[i]; };
  const f = bajt(), kod = f >> 4, n = f & 15; let v = 0, hi = 0; if (n > 8) throw new Error('odkaz je moc dlouhý'); for (let k = 0; k < n; k++) { if (k === n - 4) { hi = v; v = 0; } v = v * 256 + bajt(); } if (zP) P = p; else HP = p;
  return kod <= 5 ? (hi ? sloz(hi, v) : v) : kod === 6 ? zaklad + 1 : kod === 8 ? zaklad - 1 : kod === 10 ? zaklad + v : kod === 12 ? zaklad - v : 0;
};
const hr = z => odkaz(z || 0, false), oh = () => odkaz(0, true);
const cisty = s => s.indexOf('\n') < 0 && s.indexOf('\r') < 0 ? s : s.replace(/\r/g, '^M').replace(/\n/g, '^J'); // DXF je řádkový
const tv = () => { // text: od 2007 z vlastního proudu v UTF-16, dřív přímo v objektu v kódové stránce
  if (!r2007) { const n = bs(); if (n <= 0) return ''; kolik(n * 8); const a = new Uint8Array(n); for (let k = 0; k < n; k++) a[k] = rc(); let k = n; while (k && !a[k - 1]) k--; const s = dek.decode(a.subarray(0, k)); return cisty(s.indexOf('\\U+') < 0 ? s : s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))); } // znaky mimo kódovou stránku jsou zapsané jako \U+XXXX
  if (T < 0) return ''; const p = P; P = T; const n = bs(); let s = '';
  if (n > 0) { if (n * 16 > KON - P) { P = p; throw new Error('text přetéká'); } const sh = P & 7, t = 8 - sh; let i = P >> 3; P += n * 16; for (let k = 0; k < n; k++, i += 2) { const c = sh ? (((B[i] << sh) | (B[i + 1] >> t)) & 255) | ((((B[i + 1] << sh) | (B[i + 2] >> t)) & 255) << 8) : B[i] | (B[i + 1] << 8); if (c) s += String.fromCharCode(c); } }
  T = P; P = p; return cisty(s);
};
const proudTextu = konec => { // poslední bit před odkazy říká, jestli objekt má texty; délka proudu je 16 bitů před ním
  T = -1; const p = P; P = konec; if (bit()) { let l = konec - 16; P = l; let n = rs(); if (n & 0x8000) { l -= 16; P = l; n = (n & 0x7FFF) | (rs() << 15); } T = l - n; } P = p; return T;
};
let cBarva, cRgb; const cmc = () => { const i = bs(); if (V < 1018) { cBarva = i; cRgb = -1; return; } const rgb = bl() >>> 0, f = rc(), m = rgb >>> 24; cRgb = -1; cBarva = m === 0xC3 ? rgb & 255 : m === 0xC2 ? (cRgb = rgb & 0xFFFFFF, 7) : m === 0xC1 ? 0 : m === 0xC0 ? 256 : i; if (f & 1) tv(); if (f & 2) tv(); };

// ── společná data objektu ──
let cH, cVl, cXd, cHl, cLtF, cLt, cLts, cInv, cLw, cEed, cRezim, cDalsi;
const otevri = off => { // → číslo typu; nastaví proudy
  let i = off, vel = 0, sh = 0; for (;;) { const a = B[i], b = B[i + 1]; i += 2; vel |= (a | (b & 0x7F) << 8) << sh; sh += 15; if (!(b & 0x80)) break; }
  if (!(vel > 0) || i + vel > B.length) throw new Error('objekt přetéká');
  if (r2010) { let hb = 0; sh = 0; for (;;) { const a = B[i++]; hb += (a & 0x7F) * 2 ** sh; sh += 7; if (!(a & 0x80)) break; } P = P0 = i * 8; KON = P + vel * 8; HP = KON - hb; if (HP < P) throw new Error('proud odkazů nesedí'); proudTextu(HP - 1); const q = bb(); return q === 0 ? rc() : q === 1 ? rc() + 0x1F0 : rs(); }
  P = P0 = i * 8; KON = P + vel * 8; HP = KON; T = -1; return bs();
};
const eed = () => { cEed = null; let n = bs(); while (n) { const a = oh(); if (n < 0 || n * 8 > KON - P) throw new Error('rozšířená data přetékají'); (cEed || (cEed = [])).push(a, P, P + n * 8); P += n * 8; n = bs(); } };
const zaklad = () => { if (!r2010) { HP = P0 + (rl() >>> 0); if (r2007) { if (HP > KON) throw new Error('proud odkazů nesedí'); proudTextu(HP - 1); } } cH = oh(); eed(); };
const reaktory = () => { let n = kolik(bl()); while (n-- > 0) hr(); cXd = r2004 && bit() ? 0 : hr(); if (r2013) bit(); };
const rezim = () => { // část společných dat entity od režimu dál (vícenásobný atribut ji má dvakrát)
  cRezim = bb(); cVl = cRezim === 0 ? hr(cH) : 0; reaktory();
  cDalsi = 0; if (!r2004) { if (bit()) cDalsi = cH + 1; else { hr(cH); cDalsi = hr(cH); } } // formát 2000: další entita v řetězu bloku
  const c = bs(); cRgb = -1; cBarva = c & 0xFFF; if (c & 0x4000) { cBarva = 0; hr(); } else if (c & 0x8000) { const rgb = bl() >>> 0; if (rgb >>> 24 === 0xC3) cBarva = rgb & 255; else cRgb = rgb & 0xFFFFFF; } if (c & 0x2000) bl();
  cLts = bd(); cHl = hr(); cLtF = bb(); cLt = cLtF === 3 ? hr() : 0;
  if (r2007) { if (bb() === 3) hr(); rc(); } if (bb() === 3) hr(); if (r2010) { if (bit()) hr(); if (bit()) hr(); if (bit()) hr(); }
  cInv = bs(); cLw = rc();
};
const entita = () => { zaklad(); if (bit()) { const n = r2010 ? bll() : rl() >>> 0; if (n * 8 > KON - P) throw new Error('náhled přetéká'); P += n * 8; } rezim(); };
const objekt = () => { zaklad(); cVl = hr(cH); reaktory(); };
const zavisly = () => { if (r2007) return bs() & 0x100 ? 16 : 0; bit(); bs(); return bit() ? 16 : 0; }; // položka tabulky převzatá z reference

// ── převod ──
const preved = (buf, volby) => {
  const b = buf, jm = String.fromCharCode(...b.subarray(0, 6));
  V = +jm.slice(2); r2004 = V >= 1018; r2007 = V >= 1021; r2010 = V >= 1024; r2013 = V >= 1027; r2018 = V >= 1032;
  const cp = STRANKY[b[0x13] | b[0x14] << 8] || 1252; dek = null; if (!r2007) { try { dek = new TextDecoder('windows-' + cp); } catch (e) { dek = new TextDecoder('latin1'); } }
  const sekce = V === 1021 ? kontejner2007(b) : r2004 ? kontejner(b) : kontejner2000(b), dHlav = sekce('AcDb:Header'), dTridy = sekce('AcDb:Classes'), dMapa = sekce('AcDb:Handles'), dObj = sekce('AcDb:AcDbObjects');
  if (!dMapa || !dObj) throw new Error('chybí sekce s objekty');
  const preskoceno = {}, objekty = {}; let chyby = 0;

  // třídy: čísla typů od 500 výš
  const tridy = new Map();
  if (dTridy) try {
    B = dTridy; P = 128; KON = B.length * 8; const vel = rl(); let konec = (20 + vel) * 8; if (V >= 1032 || (r2010 && b[0x0B] > 3)) rl();
    if (r2007) { const p0 = P, bity = rl(); konec = proudTextu(p0 + bity - 1); if (konec < 0) konec = p0 + bity - 1; bl(); bit(); } else if (r2004) { bs(); rc(); rc(); bit(); }
    while (P < konec - 8) { const c = bs(), pr = bs(), app = tv(), cpp = tv(), dxf = tv(), zom = bit(), id = bs(), n = r2004 ? bl() : 0; if (r2004) { bl(); bl(); bl(); bl(); } if (c < 500 || !dxf) break; tridy.set(c, { c, pr, app, cpp, dxf, zom, ent: id === 0x1F2, n }); }
  } catch (e) { /* bez tříd se obejdeme, neznámé typy se přeskočí */ }

  // mapa objektů: handle → místo v sekci objektů
  const mapa = new Map(); let nejHi = 0, nejLo = 0; horni = [0]; horniKde = new Map([[0, 0]]);
  for (let i = 0; i + 2 <= dMapa.length;) {
    const vel = (dMapa[i] << 8) | dMapa[i + 1]; if (vel <= 2) break; const konec = i + vel; i += 2; let hi = 0, lo = 0, kde = 0;
    while (i < konec) { let v = 0, sh = 0, a, vhi = 0; do { a = dMapa[i++]; if (sh < 49) v += (a & 0x7F) * 2 ** sh; else vhi += (a & 0x7F) * 2 ** (sh - 32); sh += 7; } while (a & 0x80 && i < konec);
      const posun = v > 0 || vhi > 0; lo += v % D32; hi += Math.floor(v / D32) + vhi; if (lo >= D32) { lo -= D32; hi++; } hi %= D32; const h = sloz(hi, lo);
      v = 0; sh = 0; for (;;) { a = dMapa[i++]; if (a & 0x80) { v += (a & 0x7F) * 2 ** sh; sh += 7; } else { v += (a & 0x3F) * 2 ** sh; if (a & 0x40) v = -v; break; } if (i > konec) break; } kde += v; if (posun) { mapa.set(h, kde); if (hi > nejHi || (hi === nejHi && lo > nejLo)) { nejHi = hi; nejLo = lo; } } }
    i = konec + 2;
  }
  if (!mapa.size) throw new Error('mapa objektů je prázdná');

  // proměnné hlavičky; když čtení selže, zůstanou výchozí hodnoty
  const dalsi = sloz(nejHi, nejLo) + 1, mensi = s => { const i = Math.floor(s / D32), a = horni[i], l = s % D32; return !(a > nejHi || (a === nejHi && l > nejLo)); };
  const hl = { ltscale: 1, psltscale: 1, insunits: 4, seed: dalsi };
  if (dHlav) try {
    B = dHlav; P = 128; KON = B.length * 8; rl(); if (V >= 1032 || (r2010 && b[0x0B] > 3)) rl(); T = -1; if (r2007) { const p0 = P, bity = rl(); proudTextu(p0 + bity - 1); HP = p0 + bity; }
    const jdi = s => { for (const q of s.split(' ')) { if (!q) continue; const [a, kam] = q.split(':'), [typ, n] = a.split('*'); for (let k = 0; k < (+n || 1); k++) { let x;
      switch (typ) { case 'B': x = bit(); break; case 'BS': x = bs(); break; case 'BL': x = bl(); break; case 'BLL': x = bll(); break; case 'BD': x = bd(); break; case 'TV': x = tv(); break; case '3BD': b3(); break; case '2RD': rd(); rd(); break; case 'CMC': cmc(); break; case 'MH': x = oh(); break; case 'H': x = r2007 ? hr() : oh(); break; }
      if (kam) hl[kam] = x; } } };
    jdi((r2013 ? 'BLL ' : '') + 'BD*4 TV*4 BL*2 ' + (r2004 ? '' : 'MH ') + 'B*7 B:psltscale ' + (r2004 ? 'B*13 BS*8 BL*3' : 'B*12 BS*8') + ' BS*19 BD:ltscale BD*20 TV ' + (r2004 ? 'BL*11' : 'BL*8') + ' CMC MH:seed H*3 ' + (r2007 ? 'H ' : '') + 'H*2 BD 3BD*3 2RD*2 BD 3BD*3 H H BS H 3BD*6 3BD*3 2RD*2 BD 3BD*3 H H BS H 3BD*6 TV*2 BD:dimscale BD*8 ' + (r2007 ? 'BD*2 BS CMC ' : '') + 'B*6 BS*3 ' + (r2007 ? 'BS ' : '') + 'BD*9 B BS B*4 CMC*3 BS*11 B*2 BS*4 B BS ' + (r2007 ? 'B ' : '') + (r2010 ? 'B BD TV BD TV ' : '') + 'H*5 ' + (r2007 ? 'H*3 ' : '') + 'BS*2 H*9 H*2 H:koren BS*2 TV*2 H*3 ' + (r2004 ? 'H*2 ' : '') + (r2007 ? 'H ' : '') + (r2013 ? 'H ' : '') + 'BL BS:insunits');
    if (!(hl.ltscale > 0 && hl.ltscale < 1e9)) hl.ltscale = 1; if (!(hl.insunits >= 0 && hl.insunits <= 24)) hl.insunits = 4; if (!(hl.seed > 0) || mensi(hl.seed)) hl.seed = dalsi;
  } catch (e) { hl.ltscale = hl.ltscale > 0 ? hl.ltscale : 1; hl.insunits = 4; hl.seed = dalsi; hl.dimscale = 0; }

  // ── 1. průchod: tabulky, bloky, slovníky, listy ──
  B = dObj;
  const ridici = {}, hladiny = new Map(), typy = new Map(), styly = new Map(), kotStyly = new Map(), odkazStyly = new Map(), aplikace = new Map(), zaznamy = new Map(), slovniky = new Map(), listy = [], poradi = [], drzaky = new Map(), cisloVyrezu = new Map();
  const tabulka = () => { objekt(); const n = kolik(bl()), p = []; for (let k = 0; k < n; k++) p.push(hr()); return { h: cH, p }; };
  const slovnik = () => { objekt(); const n = kolik(bl()), kl = bs(), tvrdy = rc(), p = []; for (let k = 0; k < n; k++) { const j = tv(), h = hr(); if (h && j) p.push([j, h]); } return { h: cH, vl: cVl, kl, tvrdy, p }; };
  const A = {
    48: () => { const t = tabulka(); t.p.push(hr(), hr()); ridici.blok = t; },
    50: () => { ridici.hladina = tabulka(); }, 52: () => { ridici.styl = tabulka(); }, 56: () => { const t = tabulka(); t.p.unshift(hr(), hr()); ridici.typ = t; },
    60: () => { ridici.pohled = tabulka(); }, 62: () => { ridici.ucs = tabulka(); }, 64: () => { ridici.vport = tabulka(); }, 66: () => { ridici.app = tabulka(); }, 68: () => { ridici.kota = tabulka(); },
    49: () => { // záznam bloku
      objekt(); const z = { h: cH, xd: cXd, eed: cEed, nazev: tv(), f: zavisly() }; if (bit()) z.f |= 1; if (bit()) z.f |= 2; if (bit()) z.f |= 4; if (bit()) z.f |= 8; bit();
      const n = z.f & 12 || !r2004 ? 0 : kolik(bl()); b3(); z.baze = [X, Y, Z]; z.cesta = tv(); let vlozeni = 0; while (rc()) { vlozeni++; if (P > KON) throw new Error('záznam bloku přetéká'); } tv(); const nahled = kolik(bl() * 8); P += nahled;
      if (r2007) { z.jed = bs(); z.rozl = bit(); z.mer = rc(); } hr(); z.zac = hr(); z.prvky = []; if (!r2004 && !(z.f & 12)) { z.prvni = hr(); z.posl = hr(); } for (let k = 0; k < n; k++) z.prvky.push(hr()); z.kon = hr(); for (let k = 0; k < vlozeni; k++) hr(); z.list = hr(); zaznamy.set(cH, z);
    },
    51: () => { // hladina
      objekt(); const l = { h: cH, eed: cEed, nazev: tv(), f: zavisly() }, v = bs(); if (v & 1) l.f |= 1; l.vyp = !!(v & 2); if (v & 4) l.f |= 2; if (v & 8) l.f |= 4; l.tisk = v & 16 ? 1 : 0; l.tl = TL[(v & 0x3E0) >> 5]; if (l.tl === undefined) l.tl = -3;
      cmc(); l.barva = cBarva > 0 && cBarva < 256 ? cBarva : 7; l.rgb = cRgb; hr(); l.styl = hr(); if (r2007) hr(); l.typ = hr(); hladiny.set(cH, l);
    },
    53: () => { objekt(); const s = { h: cH, eed: cEed, nazev: tv(), f: zavisly() }; if (bit()) s.f |= 1; if (bit()) s.f |= 4; s.v = bd(); s.sirka = bd(); s.sklon = bd(); s.zrc = rc(); s.posl = bd(); s.font = tv(); s.velky = tv(); styly.set(cH, s); },
    57: () => { // typ čáry
      objekt(); const t = { h: cH, nazev: tv(), f: zavisly(), popis: tv(), delka: bd(), zar: rc(), vzor: [] }, n = rc(); let text = false;
      for (let k = 0; k < n; k++) { const q = { d: bd(), tvar: bs(), x: rd(), y: rd(), s: bd(), r: bd(), f: bs() }; if (q.f & 2) text = true; t.vzor.push(q); }
      if (!r2007 || text) { const nb = r2007 ? 512 : 256, a = new Uint8Array(nb); for (let k = 0; k < nb; k++) a[k] = rc();
        for (const q of t.vzor) if (q.f & 2) { let s = ''; const o = q.tvar & 0xFFFF; if (r2007) { for (let k = o; k + 1 < nb && (a[k] || a[k + 1]); k += 2) s += String.fromCharCode(a[k] | a[k + 1] << 8); } else { let k = o; while (k < nb && a[k]) k++; s = dek.decode(a.subarray(o, k)); } q.text = cisty(s); q.tvar = 0; } }
      hr(); for (const q of t.vzor) q.styl = hr(); typy.set(cH, t);
    },
    67: () => { objekt(); aplikace.set(cH, { h: cH, nazev: tv(), f: zavisly() }); },
    69: () => { // kótovací styl
      objekt(); const s = { h: cH, eed: cEed, nazev: tv(), f: zavisly() }, c = () => { cmc(); return cBarva; };
      s[3] = tv(); s[4] = tv(); for (const k of [40, 41, 42, 43, 44, 45, 46, 47, 48]) s[k] = bd(); if (r2007) { s[49] = bd(); s[50] = bd(); s[69] = bs(); cmc(); s[70] = cBarva; }
      for (const k of [71, 72, 73, 74, 75, 76]) s[k] = bit(); s[77] = bs(); s[78] = bs(); s[79] = bs(); if (r2007) s[90] = bs();
      for (const k of [140, 141, 142, 143, 144, 145, 146, 147, 148]) s[k] = bd(); s[170] = bit(); s[171] = bs(); for (const k of [172, 173, 174, 175]) s[k] = bit(); s[176] = c(); s[177] = c(); s[178] = c();
      for (const k of [179, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280]) s[k] = bs(); s[281] = bit(); s[282] = bit(); for (const k of [283, 284, 285, 286]) s[k] = bs(); s[288] = bit(); s[289] = bs(); if (r2007) s[290] = bit();
      if (r2010) { s[294] = bit(); s[297] = bd(); s[298] = tv(); s[296] = bd(); s[299] = tv(); } s[371] = bs(); s[372] = bs(); bit();
      hr(); s[340] = hr(); s[341] = hr(); s[342] = hr(); s[343] = hr(); s[344] = hr(); kotStyly.set(cH, s);
    },
    42: () => { const s = slovnik(); slovniky.set(s.h, s); },
    80: () => { objekt(); drzaky.set(cH, cVl); },
    82: () => { // list (rozvržení) včetně nastavení tisku
      objekt(); const l = { h: cH, vl: cVl, t: [tv(), tv()], f: bs(), okr: [bd(), bd(), bd(), bd()], w: bd(), hh: bd() }; l.t.push(tv()); l.poc = [bd(), bd()]; l.jed = bs(); l.rot = bs(); l.druh = bs(); l.okno = [bd(), bd(), bd(), bd()]; if (V < 1018) l.t.push(tv()); l.mer = [bd(), bd()]; l.tabulka = tv(); l.fit = bs(); l.std = bd(); l.obr = [bd(), bd()];
      l.stin = r2004 ? [bs(), bs(), bs()] : [0, 0, 0]; if (r2004) hr(); if (r2007) hr();
      l.nazev = tv(); l.poradi = bl(); l.lf = bs(); b3(); l.ucs = [X, Y, Z]; l.lim = [rd(), rd(), rd(), rd()]; b3(); l.ins = [X, Y, Z]; b3(); l.osaX = [X, Y, Z]; b3(); l.osaY = [X, Y, Z]; l.el = bd(); l.orto = bs(); b3(); l.min = [X, Y, Z]; b3(); l.max = [X, Y, Z]; const n = r2004 ? kolik(bl()) : 0;
      l.blok = hr(); l.vyrez = hr(); hr(); hr(); l.vyrezy = []; for (let k = 0; k < n; k++) l.vyrezy.push(hr()); listy.push(l);
    },
  };
  const T2 = { // třídy podle jména
    ACDBDICTIONARYWDFLT: () => { const s = slovnik(); s.vychozi = hr(); slovniky.set(s.h, s); },
    MLEADERSTYLE: () => { // styl odkazu s popisem; bere se z něj jen velikost, kterou odkaz sám nemá
      objekt(); if (r2010) bs(); bs(); bs(); bs(); bl(); bd(); bd(); bs(); cmc(); hr(); bl(); bit(); bd(); bit(); bd(); tv(); hr(); const s = { sipka: bd() }; tv(); hr(); bs(); bs(); bs(); bs(); cmc(); s.v = bd(); bit(); bit(); bd(); hr(); cmc(); b3(); bit(); bd(); bit(); bs(); s.mer = bd() || 1; odkazStyly.set(cH, s);
    },
    SORTENTSTABLE: () => { objekt(); const s = { h: cH, vl: cVl, blok: hr(), p: [] }, n = kolik(bl()); for (let k = 0; k < n; k++) { const a = oh(); s.p.push(hr(), a); } poradi.push(s); },
  };
  // formát 2000: entity bloku nejsou vyjmenované, jdou za sebou od první k poslední
  const retez = (prvni, posl) => { const p = [], byl = new Set(); let h = prvni; while (h && !byl.has(h) && mapa.has(h)) { byl.add(h); try { otevri(mapa.get(h)); entita(); } catch (e) { break; } p.push(h); if (h === posl) break; h = cDalsi; } return p; };
  for (const [h, off] of mapa) {
    let typ; try { typ = otevri(off); } catch (e) { chyby++; continue; }
    const f = A[typ] || (typ >= 500 && tridy.has(typ) && (T2[tridy.get(typ).dxf] || (!r2004 && tridy.get(typ).dxf === 'LAYOUT' && A[82]))); // ve formátu 2000 je list třída, ne pevné číslo typu
    if (f) { try { f(); } catch (e) { chyby++; } continue; }
    if (ENTITA.has(typ) || (typ >= 500 && tridy.has(typ) && tridy.get(typ).ent)) continue; // entity až ve 2. průchodu
    const n = JMENA[typ] || (tridy.has(typ) ? tridy.get(typ).dxf : 'TYP_' + typ); objekty[n] = (objekty[n] || 0) + 1;
  }
  if (!r2004) for (const z of zaznamy.values()) if (z.prvni) z.prvky = retez(z.prvni, z.posl);
  if (!zaznamy.size) throw new Error('ve výkresu nejsou žádné bloky');
  // Bezejmenné bloky (*D, *U, *T…) a listy mají v souboru jméno bez čísla. Číslo je pořadí v tabulce bloků, stejně je číslují CAD programy.
  if (ridici.blok) { const r = ridici.blok.p, n = r.length - 2, aktivni = r[n + 1]; for (let k = 0; k < n; k++) { const z = zaznamy.get(r[k]); if (!z) continue; if (/^\*paper_space$/i.test(z.nazev) ? z.h !== aktivni : /^\*[^\d]*$/.test(z.nazev) && !/^\*model_space$/i.test(z.nazev)) z.nazev += k; } }
  // Číslo výřezu = pořadí v seznamu listu, první je celý papír. Čísla dostane jen aktivní list (*Paper_Space), ostatní mají 0; stejně to dělají jiné převodníky a OS.cti s tím počítá.
  for (const l of listy) { const z = zaznamy.get(l.blok); if (z && /^\*paper_space$/i.test(z.nazev)) l.vyrezy.forEach((h, k) => cisloVyrezu.set(h, k + 1)); }
  const jmHl = new Map(), jmLt = new Map(), jmSt = new Map(), jmBl = new Map(), jmKs = new Map(), jmApp = new Map();
  for (const l of hladiny.values()) jmHl.set(l.h, l.nazev); for (const t of typy.values()) jmLt.set(t.h, t.nazev); for (const s of styly.values()) jmSt.set(s.h, s.nazev); for (const z of zaznamy.values()) jmBl.set(z.h, z.nazev); for (const s of kotStyly.values()) jmKs.set(s.h, s.nazev); for (const a of aplikace.values()) jmApp.set(a.h, a.nazev);

  // ── zápis DXF ──
  let volny = hl.seed; // první volné číslo pro části, které v původním souboru nejsou
  out = []; const o = out, strop = dObj.length * 2 + 1e6; // poškozený soubor nesmí nafouknout výstup
  const xdata = seznam => { // rozšířená data (XDATA): 1001 jméno aplikace a pak položky
    if (!seznam) return; const p = P; if (seznam.length > 3) for (let q = 3; q < seznam.length; q += 3) if (jmApp.get(seznam[q]) === 'ACAD') { const x = seznam.splice(q, 3); seznam.unshift(...x); break; } // aplikace ACAD první, podle ní se čte písmo stylu a nastavení kóty
    for (let q = 0; q < seznam.length; q += 3) { const app = jmApp.get(seznam[q]); if (!app) continue; P = seznam[q + 1]; const konec = seznam[q + 2]; o.push('1001', app);
      cyk: while (P < konec) { const k = rc(); switch (k) {
        case 0: { let s = ''; if (r2007) { const n = rs(); if (n * 16 > konec - P) break cyk; for (let i = 0; i < n; i++) { const c = rs(); if (c) s += String.fromCharCode(c); } } else { const n = rc(); rs(); if (n * 8 > konec - P) break cyk; const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = rc(); s = dek.decode(a); } o.push('1000', cisty(s)); break; }
        case 2: o.push('1002', rc() ? '}' : '{'); break;
        case 3: case 5: { let hi = 0, v = 0; for (let i = 0; i < 4; i++) hi = hi * 256 + rc(); for (let i = 0; i < 4; i++) v = v * 256 + rc(); v = sloz(hi, v); o.push(k === 3 ? '1003' : '1005', k === 3 ? jmHl.get(v) || '0' : hx(v)); break; }
        case 4: { const n = rc(); let s = ''; for (let i = 0; i < n; i++) s += (rc() + 256).toString(16).slice(1).toUpperCase(); o.push('1004', s); break; }
        case 10: case 11: case 12: case 13: o.push(1000 + k, rd(), 1010 + k, rd(), 1020 + k, rd()); break;
        case 40: case 41: case 42: o.push(1000 + k, rd()); break;
        case 70: o.push('1070', (rs() << 16) >> 16); break;
        case 71: o.push('1071', rl()); break;
        default: break cyk;
      } }
    }
    P = p;
  };
  const ex = () => { if (X !== 0 || Y !== 0 || Z !== 1) o.push('210', X, '220', Y, '230', Z); };
  const hlava = (typ, vl, pap) => { // začátek entity: společná data
    entita(); o.push('0', typ, '5', hx(cH), '330', vl, '100', 'AcDbEntity'); if (pap) o.push('67', 1); o.push('8', jmHl.get(cHl) || '0');
    if (cLtF === 1) o.push('6', 'ByBlock'); else if (cLtF === 2) o.push('6', 'Continuous'); else if (cLtF === 3 && jmLt.has(cLt)) o.push('6', jmLt.get(cLt));
    if (cRgb >= 0) o.push('420', cRgb); else if (cBarva !== 256) o.push('62', cBarva);
    if (cLts !== 1) o.push('48', cLts); if (cInv & 1) o.push('60', 1); if (cLw !== 29 && TL[cLw] !== undefined) o.push('370', TL[cLw]);
  };
  let hloubka = 0; const kresli = (h, vl, pap) => { // jedna entita podle handle; chybu nebo neznámý typ přeskočí
    const off = mapa.get(h); if (off === undefined || hloubka > 3) return; if (o.length > strop) throw new Error('výstup je nesmyslně velký'); let typ; try { typ = otevri(off); } catch (e) { chyby++; return; }
    const tr = typ >= 500 ? tridy.get(typ) : null, f = E[typ] || (tr && E[tr.dxf]);
    const n = JMENA[typ] || (tr ? tr.dxf : 'TYP_' + typ); if (!f) { preskoceno[n] = (preskoceno[n] || 0) + 1; return; }
    const zn = o.length; try { f(vl, pap); } catch (e) { o.length = zn; chyby++; preskoceno[n] = (preskoceno[n] || 0) + 1; }
  };
  const deti = (seznam, vl, pap) => { hloubka++; for (const h of seznam) if (h) kresli(h, vl, pap); hloubka--; };
  const text = (typ, vl, pap) => { // TEXT, ATTRIB, ATTDEF
    hlava(typ, vl, pap); const df = rc(), el = df & 1 ? 0 : rd(), x = rd(), y = rd(); let ax = 0, ay = 0, zar = false; if (!(df & 2)) { ax = dd(x); ay = dd(y); zar = true; } be(); const ex0 = X, ey0 = Y, ez0 = Z, th = bt(), skl = df & 4 ? 0 : rd(), rot = df & 8 ? 0 : rd(), v = rd(), sir = df & 16 ? 1 : rd(), s = tv(), gen = df & 32 ? 0 : bs(), hz = df & 64 ? 0 : bs(), vz = df & 128 ? 0 : bs(), st = hr();
    o.push('100', 'AcDbText', '10', x, '20', y, '30', el, '40', v, '1', s); if (th) o.push('39', th); if (rot) o.push('50', rot * ST); if (sir !== 1) o.push('41', sir); if (skl) o.push('51', skl * ST); o.push('7', jmSt.get(st) || 'Standard'); if (gen) o.push('71', gen); if (hz) o.push('72', hz);
    if (zar && (hz || vz)) o.push('11', ax, '21', ay, '31', el); X = ex0; Y = ey0; Z = ez0; ex();
    if (typ === 'TEXT') { o.push('100', 'AcDbText'); if (vz) o.push('73', vz); return; }
    if (r2010) rc(); let druh = 1; if (r2018) druh = rc();
    if (druh === 2 || druh === 4) { rezim(); mtext(null); const n = bs(); if (n > 0) { kolik(n * 8); P += n * 8; hr(); bs(); } } // víceřádkový atribut: vložený MTEXT se přeskočí
    const tag = tv(); bs(); const f = rc(), zam = r2007 ? bit() : 0;
    if (typ === 'ATTRIB') o.push('100', 'AcDbAttribute', '280', 0, '2', tag, '70', f); else { if (r2010) rc(); o.push('100', 'AcDbAttributeDefinition', '280', 0, '3', tv(), '2', tag, '70', f); }
    if (vz) o.push('74', vz); o.push('280', zam);
  };
  const mtext = (pis) => {
    b3(); const x = X, y = Y, z = Z; b3(); const nx = X, ny = Y, nz = Z; b3(); const dx = X, dy = Y, dz = Z, sir = bd(); if (r2007) bd(); const v = bd(), zar = bs(), smer = bs(); bd(); bd(); let s = tv(); const st = hr(), rs1 = bs(), rf = bd(); bit();
    if (!pis) { // vložený text víceřádkového atributu: dočíst až do konce, za ním pokračuje atribut
      if (V >= 1018) { const f = bl(); if (f & 1 || (V > 1027 && f & 16)) { bd(); cmc(); bl(); } }
      if (r2018 && bit()) { bs(); bit(); hr(); bl(); b3(); b3(); bd(); bd(); bd(); bd(); const sl = bs(); if (sl) { const n = kolik(bl()); bd(); bd(); const auto = bit(); bit(); if (!auto && sl === 2) for (let k = 0; k < n; k++) bd(); } }
      return; } o.push('100', 'AcDbMText', '10', x, '20', y, '30', z, '40', v, '41', sir, '71', zar, '72', smer); while (s.length > 250) { o.push('3', s.slice(0, 250)); s = s.slice(250); } o.push('1', s, '7', jmSt.get(st) || 'Standard'); X = nx; Y = ny; Z = nz; ex(); o.push('11', dx, '21', dy, '31', dz, '73', rs1, '44', rf);
  };
  const vlozeni = (vl, pap, pole) => {
    hlava('INSERT', vl, pap); const h = cH, x = cEed; b3(); const px = X, py = Y, pz = Z; let sx = 1, sy = 1, sz = 1; switch (bb()) { case 0: sx = rd(); sy = dd(sx); sz = dd(sx); break; case 1: sy = dd(1); sz = dd(1); break; case 2: sx = sy = sz = rd(); break; }
    const rot = bd(); b3(); const nx = X, ny = Y, nz = Z, at = bit(), n = at && r2004 ? kolik(bl()) : 0; let m = null; if (pole) m = [bs(), bs(), bd(), bd()];
    const bl0 = hr(), d = []; let a0 = 0, a1 = 0; if (at) { if (!r2004) { a0 = hr(); a1 = hr(); } for (let k = 0; k < n; k++) d.push(hr()); d.push(hr()); }
    o.push('100', 'AcDbBlockReference'); if (at) o.push('66', 1); o.push('2', jmBl.get(bl0) || '', '10', px, '20', py, '30', pz); if (sx !== 1) o.push('41', sx); if (sy !== 1) o.push('42', sy); if (sz !== 1) o.push('43', sz); if (rot) o.push('50', rot * ST);
    if (m) o.push('70', m[0], '71', m[1], '44', m[2], '45', m[3]); X = nx; Y = ny; Z = nz; ex(); xdata(x); if (a0) d.unshift(...retez(a0, a1)); deti(d, hx(h), pap);
  };
  const krivka = (vl, pap, druh) => { // POLYLINE a její vrcholy
    hlava('POLYLINE', vl, pap); const h = cH, x = cEed, d = [];
    if (druh === 2) { const f = bs(), kr = bs(), w0 = bd(), w1 = bd(), th = bt(), el = bd(); be(); o.push('100', 'AcDb2dPolyline', '66', 1, '10', 0, '20', 0, '30', el, '70', f); if (w0) o.push('40', w0); if (w1) o.push('41', w1); if (th) o.push('39', th); if (kr) o.push('75', kr); ex(); }
    else if (druh === 3) { const a = rc(), u = rc() & 1; o.push('100', 'AcDb3dPolyline', '66', 1, '10', 0, '20', 0, '30', 0, '70', 8 | u | (a & 3 ? 4 : 0)); if (a & 3) o.push('75', a & 1 ? 5 : 6); }
    else if (druh === 4) { const f = bs(), kr = bs(), m = bs(), n = bs(), md = bs(), nd = bs(); o.push('100', 'AcDbPolygonMesh', '66', 1, '10', 0, '20', 0, '30', 0, '70', f | 16, '71', m, '72', n, '73', md, '74', nd); if (kr) o.push('75', kr); }
    else { const nv = bs(), nf = bs(); o.push('100', 'AcDbPolyFaceMesh', '66', 1, '10', 0, '20', 0, '30', 0, '70', 64, '71', nv, '72', nf); }
    const n = r2004 ? kolik(bl()) : 0; let v0 = 0, v1 = 0; if (!r2004) { v0 = hr(); v1 = hr(); } for (let k = 0; k < n; k++) d.push(hr()); d.push(hr()); xdata(x); if (v0) d.unshift(...retez(v0, v1)); deti(d, hx(h), pap);
  };
  const kota = (vl, pap, druh) => {
    hlava('DIMENSION', vl, pap); if (r2010) rc(); b3(); const nx = X, ny = Y, nz = Z, tx = rd(), ty = rd(), el = bd(), f = rc(), s = tv(), trot = bd(), hdir = bd(); b3(); bd(); const pr = bs(), rs1 = bs(), rf = bd(), mira = bd(); if (r2007) { bit(); bit(); bit(); } rd(); rd();
    const q = [], def = []; let typ = 0, rot = 0, sik = 0, podtr = null;
    const bod = k => { b3(); (k === 10 ? def : q).push(k, X, k + 10, Y, k + 20, Z); }; // bod 10 patří do společné části kóty
    switch (druh) {
      case 20: typ = 6; bod(10); bod(13); bod(14); if (rc() & 1) typ |= 64; podtr = 'AcDbOrdinateDimension'; break;
      case 21: case 22: bod(13); bod(14); bod(10); sik = bd(); if (druh === 21) rot = bd(); else typ = 1; podtr = 'AcDbAlignedDimension'; break;
      case 23: typ = 5; bod(10); bod(13); bod(14); bod(15); podtr = 'AcDb3PointAngularDimension'; break;
      case 24: typ = 2; q.push(16, rd(), 26, rd(), 36, 0); bod(13); bod(14); bod(15); bod(10); podtr = 'AcDb2LineAngularDimension'; break;
      case 25: typ = 4; bod(10); bod(15); q.push(40, bd()); podtr = 'AcDbRadialDimension'; break;
      case 26: typ = 3; bod(15); bod(10); q.push(40, bd()); podtr = 'AcDbDiametricDimension'; break;
    }
    const ks = hr(), blok = hr();
    o.push('100', 'AcDbDimension', '2', jmBl.get(blok) || '', def[0], def[1], def[2], def[3], def[4], def[5], '11', tx, '21', ty, '31', el, '70', typ | 32 | (f & 1 ? 0 : 128), '71', pr, '72', rs1, '41', rf, '42', mira); if (s) o.push('1', s); if (trot) o.push('53', trot * ST); if (hdir) o.push('51', hdir * ST); o.push('3', jmKs.get(ks) || 'Standard'); X = nx; Y = ny; Z = nz; ex();
    o.push('100', podtr); for (let k = 0; k < q.length; k += 2) o.push(q[k], q[k + 1]); if (druh === 21) o.push('50', rot * ST); if (sik) o.push('52', sik * ST); if (druh === 21) o.push('100', 'AcDbRotatedDimension');
  };
  const obraz = (typ, vl, pap) => { // WIPEOUT a IMAGE mají stejnou stavbu
    hlava(typ, vl, pap); const ver = bl(); b3(); const p = [X, Y, Z]; b3(); const u = [X, Y, Z]; b3(); const w = [X, Y, Z], sx = rd(), sy = rd(), f = bs(), orez = bit(), jas = rc(), kon = rc(), sla = rc(), rez = r2010 ? bit() : 0, druh = bs(), q = [];
    if (druh === 1) q.push(rd(), rd(), rd(), rd()); else if (druh === 2) { const n = kolik(bl()); for (let k = 0; k < n; k++) q.push(rd(), rd()); }
    const def = hr(), reak = hr();
    o.push('100', typ === 'IMAGE' ? 'AcDbRasterImage' : 'AcDbWipeout', '90', ver, '10', p[0], '20', p[1], '30', p[2], '11', u[0], '21', u[1], '31', u[2], '12', w[0], '22', w[1], '32', w[2], '13', sx, '23', sy, '340', hx(def), '70', f, '280', orez, '281', jas, '282', kon, '283', sla, '360', hx(reak), '71', druh, '91', q.length / 2); for (let k = 0; k < q.length; k += 2) o.push('14', q[k], '24', q[k + 1]); if (r2010) o.push('290', rez);
  };
  // Odkaz s popisem (MULTILEADER) se rozloží na lomenou čáru, plnou šipku a text, stejně jako příkaz LE. Blok místo textu (číslo v kroužku) se vloží jako blok s atributy.
  const odkazSPopisem = (vl, pap) => {
    const z0 = o.length; hlava('MULTILEADER', vl, pap); const H = o.splice(z0), xd = cEed; let prvni = cH; if (r2010) bs();
    const b2 = () => { b3(); return [X, Y]; }, barva = () => { cmc(); return cRgb >= 0 ? ['420', cRgb] : cBarva === 256 ? [] : cBarva > 0 ? ['62', cBarva] : null; }; // null = podle prvku
    const koreny = []; for (let n = kolik(bl()); n > 0; n--) {
      const k = { platny: bit(), zlom: bit(), bod: b2(), smer: b2(), cary: [] }; for (let i = kolik(bl()); i > 0; i--) { b3(); b3(); } bl(); k.d = bd();
      for (let i = kolik(bl()); i > 0; i--) { const c = { b: [], druh: -1 }; for (let q = kolik(bl()); q > 0; q--) c.b.push(b2()); for (let q = kolik(bl()); q > 0; q--) { bl(); for (let w = kolik(bl()); w > 0; w--) { b3(); b3(); } } c.i = bl(); if (r2010) { c.druh = bs(); c.barva = barva(); c.typ = hr(); c.tl = bl(); c.sipka = bd(); c.blok = hr(); c.f = bl(); } k.cary.push(c); }
      if (r2010) k.svisle = bs() === 1; koreny.push(k); }
    const mer = bd(); b3(); let v = bd(), sip = bd(); const mezera = bd(); bs(); bs(); bs(); bs(); let tx = null, bk = null;
    if (bit()) { tx = { s: tv() }; b3(); tx.styl = hr(); tx.p = b2(); tx.smer = b2(); tx.u = bd(); tx.w = bd(); bd(); tx.rad = bd(); bs(); tx.barva = barva(); tx.zar = bs(); bs(); cmc(); bd(); bl(); bit(); bit(); bs(); bit(); bd(); bd(); bit(); for (let i = kolik(bl()); i > 0; i--) bd(); bit(); bit(); }
    else if (bit()) { bk = { h: hr() }; b3(); bk.p = b2(); bk.sx = (b3(), X); bk.sy = Y; bk.sz = Z; bk.u = bd(); bk.barva = barva(); for (let i = 0; i < 16; i++) bd(); }
    b3(); b3(); b3(); bit(); if (r2010) { bs(); bs(); }
    const styl = odkazStyly.get(hr()) || {}; bl(); const druh = bs(), bar = barva(), typ = hr(), tl = bl(); bit(); const lom = bit(); bd(); const hrot = hr(), vlSip = bd(); bs(); hr(); const vlevo = bs(), vpravo = bs(); bs(); bs(); cmc(); bit(); hr(); cmc(); b3(); bd(); bs(); bit();
    const hroty = []; if (!r2010) for (let i = kolik(bl()); i > 0; i--) { bit(); hroty.push(hr()); } const atr = []; for (let i = kolik(bl()); i > 0; i--) { const h = hr(), t = tv(); bs(); bd(); atr.push([h, t]); }
    if (!sip) sip = (vlSip || styl.sipka || 0) * (mer || styl.mer || 1); if (!v) v = (styl.v || 0) * (mer || styl.mer || 1);
    // společná data nové části: číslo má první část původní, ostatní nové
    const cast = (jm, bv, lt, tlc) => { const c = prvni ? hx(prvni) : hx(volny++); prvni = 0; for (let i = 0; i < H.length; i += 2) { const k = H[i]; if (k === '0') o.push('0', jm); else if (k === '5') o.push('5', c); else if (bv && (k === '62' || k === '420') || lt && k === '6' || tlc !== undefined && k === '370') continue; else o.push(k, H[i + 1]); if (k === '8') { if (lt) o.push('6', lt); if (bv) o.push(...bv); if (tlc !== undefined) o.push('370', tlc); } } return c; };
    const cara = (b, bv, lt, tlc) => { cast('LWPOLYLINE', bv, lt, tlc); o.push('100', 'AcDbPolyline', '90', b.length, '70', 0, '43', 0); for (const q of b) o.push('10', q[0], '20', q[1]); };
    const vlozka = (h, p, sx, sy, sz, u, at) => { o.push('100', 'AcDbBlockReference'); if (at) o.push('66', 1); o.push('2', jmBl.get(h), '10', p[0], '20', p[1], '30', 0, '41', sx, '42', sy, '43', sz, '50', u * ST); };
    if (mer !== 0 && druh !== 0) for (const k of koreny) for (const c of k.cary) {
      const F = c.f || 0, d = F & 1 ? c.druh : druh, b = c.b.slice(), bv = c.barva || bar, lt = jmLt.get(F & 4 ? c.typ : typ), tlc = F & 8 ? c.tl : tl, L = hypot(k.smer[0], k.smer[1]); if (d === 0) continue; const vod = !k.svisle && k.zlom && L > 1e-9 && k.d;
      if (k.platny) b.push(k.bod); if (vod && (lom || !k.platny)) b.push([k.bod[0] + k.smer[0] / L * k.d, k.bod[1] + k.smer[1] / L * k.d]); for (let i = b.length - 1; i > 0; i--) if (hypot(b[i][0] - b[i - 1][0], b[i][1] - b[i - 1][1]) < 1e-9) b.splice(i, 1); if (b.length < 2) continue;
      const A = b[0].slice(), l = hypot(b[1][0] - A[0], b[1][1] - A[1]), e = [(b[1][0] - A[0]) / l, (b[1][1] - A[1]) / l], S = F & 16 && c.sipka > 0 ? c.sipka * (mer || 1) : sip, hB = (F & 32 ? c.blok : 0) || hroty[c.i] || hrot, jmB = hB && jmBl.get(hB) || '', ltc = lt && !/^by(block|layer)$/i.test(lt) ? lt : null, tw = tlc >= 0 ? tlc : undefined, sipka = S > 0 && l > 2 * S && !/^_none$/i.test(jmB);
      if (sipka && /^_(dotblank|origin|origin2|boxblank)$/i.test(jmB)) { b[0] = [A[0] + e[0] * S / 2, A[1] + e[1] * S / 2]; } else if (sipka && /^_closed(blank)?$/i.test(jmB)) b[0] = [A[0] + e[0] * S, A[1] + e[1] * S]; // prázdná značka: čára začíná až za ní
      if (d === 2 && b.length > 2) { const c3 = OS.bezier(b, false), n = (c3.length - 1) / 3; cast('SPLINE', bv, ltc, tw); o.push('100', 'AcDbSpline', '210', 0, '220', 0, '230', 1, '70', 8, '71', 3, '72', c3.length + 4, '73', c3.length, '74', b.length, '42', 1e-7, '43', 1e-7, '44', 1e-10, '40', 0); for (let i = 0; i <= n; i++) o.push('40', i, '40', i, '40', i); o.push('40', n); for (const q of c3) o.push('10', q[0], '20', q[1], '30', 0); for (const q of b) o.push('11', q[0], '21', q[1], '31', 0); }
      else cara(b, bv, ltc, tw);
      if (sipka && jmB) { cast('INSERT', bv); vlozka(hB, A, S, S, S, Math.atan2(-e[1], -e[0])); }
      else if (sipka) { const x = A[0] + e[0] * S, y = A[1] + e[1] * S, nx = -e[1] * S / 6, ny = e[0] * S / 6; cast('HATCH', bv, 'Continuous'); o.push('100', 'AcDbHatch', '10', 0, '20', 0, '30', 0, '210', 0, '220', 0, '230', 1, '2', 'SOLID', '70', 1, '71', 0, '91', 1, '92', 3, '72', 0, '73', 1, '93', 4, '10', A[0], '20', A[1], '10', x + nx, '20', y + ny, '10', x - nx, '20', y - ny, '10', A[0], '20', A[1], '97', 0, '75', 0, '76', 1, '98', 0); }
      if (tx && vod && v > 0) { const cist = tx.s.replace(/\\P/g, '\n').replace(/\\[ACcFfHTQWpN][^;\\{}]*;|\\[LlOoKk]|[{}]/g, ''), kon = b[b.length - 1], zleva = k.smer[0] * (tx.smer[0] || 1) + k.smer[1] * tx.smer[1] > 0; // podtržení popisu
        if ([5, 6, 8].includes(zleva ? vlevo : vpravo)) { const w = Math.max(...cist.split('\n').map(q => OS.Vykres.sirka(q, v, null))) + mezera * 2; if (w > 0) cara([kon, [kon[0] + k.smer[0] / L * w, kon[1] + k.smer[1] / L * w]], bv, ltc, tw); } } }
    if (tx && tx.s.trim() && v > 0) { let s = tx.s; const u = hypot(tx.smer[0], tx.smer[1]) > 1e-9 ? tx.smer : [Math.cos(tx.u), Math.sin(tx.u)]; cast('MTEXT', tx.barva); o.push('100', 'AcDbMText', '10', tx.p[0], '20', tx.p[1], '30', 0, '40', v, '41', tx.w * (mer || 1), '71', tx.zar >= 1 && tx.zar <= 3 ? tx.zar : 1, '72', 1); while (s.length > 250) { o.push('3', s.slice(0, 250)); s = s.slice(250); } o.push('1', s, '7', jmSt.get(tx.styl) || 'Standard', '11', u[0], '21', u[1], '31', 0, '73', 1, '44', tx.rad > 0 ? tx.rad : 1); }
    if (bk && jmBl.has(bk.h)) { const base = (zaznamy.get(bk.h) || {}).baze || [0, 0], cs = Math.cos(bk.u), sn = Math.sin(bk.u), na = (x, y) => { x = (x - base[0]) * bk.sx; y = (y - base[1]) * bk.sy; return [bk.p[0] + cs * x - sn * y, bk.p[1] + sn * x + cs * y]; }, polozky = [];
      for (const [h, t] of atr) { const od = o.length; hloubka++; kresli(h, vl, pap); hloubka--; const q = o.splice(od); if (q[1] !== 'ATTDEF') continue; const g = k => { const i = q.findIndex((x, j) => !(j & 1) && x === k); return i < 0 ? undefined : q[i + 1]; }; polozky.push({ t, g }); }
      const jmH = cast('INSERT', bk.barva); vlozka(bk.h, bk.p, bk.sx, bk.sy, bk.sz, bk.u, polozky.length);
      for (const { t, g } of polozky) { const p = na(g('10'), g('20')), w = g('11') !== undefined ? na(g('11'), g('21')) : null; o.push('0', 'ATTRIB', '5', hx(volny++), '330', jmH, '100', 'AcDbEntity'); if (pap) o.push('67', 1); o.push('8', g('8') || '0'); for (const k of ['420', '62', '370']) if (g(k) !== undefined) o.push(k, g(k)); o.push('100', 'AcDbText', '10', p[0], '20', p[1], '30', 0, '40', g('40') * Math.abs(bk.sy), '1', t, '50', (g('50') || 0) + bk.u * ST); if (g('41') !== undefined) o.push('41', g('41')); o.push('7', g('7') || 'Standard', '72', g('72') || 0); if (w) o.push('11', w[0], '21', w[1], '31', 0); o.push('100', 'AcDbAttribute', '280', 0, '2', g('2') || '', '70', g('70') || 0); if (g('74')) o.push('74', g('74')); o.push('280', 0); }
      if (polozky.length) { o.push('0', 'SEQEND', '5', hx(volny++), '330', jmH, '100', 'AcDbEntity'); if (pap) o.push('67', 1); o.push('8', '0'); } }
  };
  const E = {
    1: (vl, pap) => { text('TEXT', vl, pap); xdata(cEed); }, 2: (vl, pap) => { text('ATTRIB', vl, pap); xdata(cEed); }, 3: (vl, pap) => { text('ATTDEF', vl, pap); xdata(cEed); },
    6: (vl, pap) => { hlava('SEQEND', vl, pap); },
    7: (vl, pap) => vlozeni(vl, pap, false), 8: (vl, pap) => vlozeni(vl, pap, true),
    10: (vl, pap) => { hlava('VERTEX', vl, pap); const f = rc(); b3(); let w0 = bd(), w1; if (w0 < 0) w0 = w1 = -w0; else w1 = bd(); const vyd = bd(); if (r2010) bl(); const tec = bd(); o.push('100', 'AcDbVertex', '100', 'AcDb2dVertex', '10', X, '20', Y, '30', Z); if (w0) o.push('40', w0); if (w1) o.push('41', w1); if (vyd) o.push('42', vyd); o.push('70', f); if (tec) o.push('50', tec * ST); },
    11: (vl, pap) => { hlava('VERTEX', vl, pap); const f = rc(); b3(); o.push('100', 'AcDbVertex', '100', 'AcDb3dPolylineVertex', '10', X, '20', Y, '30', Z, '70', f | 32); },
    12: (vl, pap) => { hlava('VERTEX', vl, pap); const f = rc(); b3(); o.push('100', 'AcDbVertex', '100', 'AcDbPolygonMeshVertex', '10', X, '20', Y, '30', Z, '70', f | 64); },
    13: (vl, pap) => { hlava('VERTEX', vl, pap); const f = rc(); b3(); o.push('100', 'AcDbVertex', '100', 'AcDbPolyFaceMeshVertex', '10', X, '20', Y, '30', Z, '70', f | 192); },
    14: (vl, pap) => { hlava('VERTEX', vl, pap); o.push('100', 'AcDbFaceRecord', '10', 0, '20', 0, '30', 0, '70', 128, '71', bs(), '72', bs(), '73', bs(), '74', bs()); },
    15: (vl, pap) => krivka(vl, pap, 2), 16: (vl, pap) => krivka(vl, pap, 3), 30: (vl, pap) => krivka(vl, pap, 4), 29: (vl, pap) => krivka(vl, pap, 5),
    17: (vl, pap) => { hlava('ARC', vl, pap); b3(); const x = X, y = Y, z = Z, r = bd(), th = bt(); be(); const a = bd(), b1 = bd(); o.push('100', 'AcDbCircle'); if (th) o.push('39', th); o.push('10', x, '20', y, '30', z, '40', r); ex(); o.push('100', 'AcDbArc', '50', a * ST, '51', b1 * ST); xdata(cEed); },
    18: (vl, pap) => { hlava('CIRCLE', vl, pap); b3(); const x = X, y = Y, z = Z, r = bd(), th = bt(); be(); o.push('100', 'AcDbCircle'); if (th) o.push('39', th); o.push('10', x, '20', y, '30', z, '40', r); ex(); xdata(cEed); },
    19: (vl, pap) => { hlava('LINE', vl, pap); const bezZ = bit(), x1 = rd(), x2 = dd(x1), y1 = rd(), y2 = dd(y1); let z1 = 0, z2 = 0; if (!bezZ) { z1 = rd(); z2 = dd(z1); } const th = bt(); be(); o.push('100', 'AcDbLine'); if (th) o.push('39', th); o.push('10', x1, '20', y1, '30', z1, '11', x2, '21', y2, '31', z2); ex(); xdata(cEed); },
    20: (vl, pap) => { kota(vl, pap, 20); xdata(cEed); }, 21: (vl, pap) => { kota(vl, pap, 21); xdata(cEed); }, 22: (vl, pap) => { kota(vl, pap, 22); xdata(cEed); }, 23: (vl, pap) => { kota(vl, pap, 23); xdata(cEed); }, 24: (vl, pap) => { kota(vl, pap, 24); xdata(cEed); }, 25: (vl, pap) => { kota(vl, pap, 25); xdata(cEed); }, 26: (vl, pap) => { kota(vl, pap, 26); xdata(cEed); },
    27: (vl, pap) => { hlava('POINT', vl, pap); b3(); const x = X, y = Y, z = Z, th = bt(); be(); const u = bd(); o.push('100', 'AcDbPoint', '10', x, '20', y, '30', z); if (th) o.push('39', th); ex(); if (u) o.push('50', u * ST); xdata(cEed); },
    28: (vl, pap) => { hlava('3DFACE', vl, pap); const bezF = bit(), bezZ = bit(), x = rd(), y = rd(), z = bezZ ? 0 : rd(); o.push('100', 'AcDbFace', '10', x, '20', y, '30', z); let a = x, b1 = y, c = z; for (let k = 1; k < 4; k++) { a = dd(a); b1 = dd(b1); c = dd(c); o.push(10 + k, a, 20 + k, b1, 30 + k, c); } if (!bezF) { const f = bs(); if (f) o.push('70', f); } xdata(cEed); },
    31: (vl, pap) => teleso('SOLID', vl, pap), 32: (vl, pap) => teleso('TRACE', vl, pap),
    34: (vl, pap) => { // výřez
      hlava('VIEWPORT', vl, pap); b3(); const s = [X, Y, Z], w = bd(), h = bd(); b3(); const cil = [X, Y, Z]; b3(); const smer = [X, Y, Z], zkrut = bd(), vm = bd(), cocka = bd(), pred = bd(), zad = bd(), su = bd(), stred = [rd(), rd()], sb = [rd(), rd()], sr = [rd(), rd()], mr = [rd(), rd()], kruh = bs(); if (r2007) bs();
      const nz = kolik(bl()), stav = bl(), tab = tv(), rend = rc(), ikona = bit(), ucsV = bit(); b3(); const uo = [X, Y, Z]; b3(); const ux = [X, Y, Z]; b3(); const uy = [X, Y, Z], uel = bd(), orto = bs(); if (r2004) bs(); const zm = []; for (let k = 0; k < nz; k++) zm.push(hr());
      o.push('100', 'AcDbViewport', '10', s[0], '20', s[1], '30', s[2], '40', w, '41', h, '68', cisloVyrezu.get(cH) || 0, '69', cisloVyrezu.get(cH) || 0, '12', stred[0], '22', stred[1], '13', sb[0], '23', sb[1], '14', sr[0], '24', sr[1], '15', mr[0], '25', mr[1], '16', smer[0], '26', smer[1], '36', smer[2], '17', cil[0], '27', cil[1], '37', cil[2], '42', cocka, '43', pred, '44', zad, '45', vm, '50', su * ST, '51', zkrut * ST, '72', kruh);
      for (const z of zm) if (z) o.push('331', hx(z)); o.push('90', stav, '1', tab, '281', rend, '71', ucsV, '74', ikona, '110', uo[0], '120', uo[1], '130', uo[2], '111', ux[0], '121', ux[1], '131', ux[2], '112', uy[0], '122', uy[1], '132', uy[2], '79', orto, '146', uel); xdata(cEed);
    },
    35: (vl, pap) => { hlava('ELLIPSE', vl, pap); b3(); const s = [X, Y, Z]; b3(); const a = [X, Y, Z]; b3(); const n = [X, Y, Z]; let k = bd(); const p0 = bd(), p1 = bd(); o.push('100', 'AcDbEllipse', '10', s[0], '20', s[1], '30', s[2], '11', a[0], '21', a[1], '31', a[2]); X = n[0]; Y = n[1]; Z = n[2]; ex(); o.push('40', k, '41', p0, '42', p1); xdata(cEed); },
    36: (vl, pap) => { // spline: buď řídicí body a uzly, nebo jen body, kterými prochází
      hlava('SPLINE', vl, pap); let sc = bl(), f1 = 0, kp = 0; if (r2013) { f1 = bl(); kp = bl(); sc = kp === 15 || !(f1 & 8) ? 1 : 2; } const st = bl(); let f = 8, nu = 0, nc = 0, nf = 0, vahy = 0, tu = 1e-7, tc = 1e-7, tf = 1e-10, tec = null;
      if (sc === 1) { if (bit()) f |= 4; if (bit()) f |= 1; if (bit()) f |= 2; tu = bd(); tc = bd(); nu = kolik(bl()); nc = kolik(bl()); vahy = bit(); } else if (sc === 2) { tf = bd(); b3(); tec = [X, Y, Z]; b3(); tec.push(X, Y, Z); nf = kolik(bl()); if (f1 & 4) f |= 1; } else throw new Error('neznámý druh spline');
      o.push('100', 'AcDbSpline', '210', 0, '220', 0, '230', 1, '70', f, '71', st, '72', nu, '73', nc, '74', nf, '42', tu, '43', tc, '44', tf); if (tec && (tec[0] || tec[1] || tec[2])) o.push('12', tec[0], '22', tec[1], '32', tec[2]); if (tec && (tec[3] || tec[4] || tec[5])) o.push('13', tec[3], '23', tec[4], '33', tec[5]);
      for (let k = 0; k < nu; k++) o.push('40', bd()); const w = []; for (let k = 0; k < nc; k++) { b3(); o.push('10', X, '20', Y, '30', Z); if (vahy) w.push(bd()); } for (const q of w) o.push('41', q); for (let k = 0; k < nf; k++) { b3(); o.push('11', X, '21', Y, '31', Z); } xdata(cEed);
    },
    44: (vl, pap) => { hlava('MTEXT', vl, pap); mtext(true); xdata(cEed); },
    45: (vl, pap) => { // odkazová čára
      hlava('LEADER', vl, pap); bit(); const anot = bs(), cesta = bs(), n = kolik(bl()), q = []; for (let k = 0; k < n; k++) { b3(); q.push(X, Y, Z); } b3(); b3(); const nn = [X, Y, Z]; b3(); const hd = [X, Y, Z]; b3(); const bo = [X, Y, Z]; b3(); const ao = [X, Y, Z]; let tvv = 0, tw = 0; if (V <= 1021) { tvv = bd(); tw = bd(); } const hak = bit(), sipka = bit(); bs(); bit(); bit();
      const ann = hr(), ks = hr(); o.push('100', 'AcDbLeader', '3', jmKs.get(ks) || 'Standard', '71', sipka, '72', cesta, '73', anot, '74', hak, '75', 0, '40', tvv, '41', tw, '76', n); for (let k = 0; k < q.length; k += 3) o.push('10', q[k], '20', q[k + 1], '30', q[k + 2]); if (ann) o.push('340', hx(ann)); X = nn[0]; Y = nn[1]; Z = nn[2]; ex(); o.push('211', hd[0], '221', hd[1], '231', hd[2], '212', bo[0], '222', bo[1], '232', bo[2], '213', ao[0], '223', ao[1], '233', ao[2]); xdata(cEed);
    },
    77: (vl, pap) => { // LWPOLYLINE
      hlava('LWPOLYLINE', vl, pap); const f = bs(), w = f & 4 ? bd() : 0, el = f & 8 ? bd() : 0, th = f & 2 ? bd() : 0; if (f & 1) b3(); else { X = 0; Y = 0; Z = 1; } const n = kolik(bl()), nb = f & 16 ? kolik(bl()) : 0, ni = f & 1024 ? kolik(bl()) : 0, nw = f & 32 ? kolik(bl()) : 0;
      o.push('100', 'AcDbPolyline', '90', n, '70', (f & 512 ? 1 : 0) | (f & 256 ? 128 : 0)); if (w || !nw) o.push('43', w); if (el) o.push('38', el); if (th) o.push('39', th);
      if (!nb && !nw) { if (n > 0) { let x = rd(), y = rd(); o.push('10', x, '20', y); for (let k = 1; k < n; k++) { x = dd(x); y = dd(y); o.push('10', x, '20', y); } } }
      else { const q = new Float64Array(n * 2), vy = new Float64Array(n), sw = nw ? new Float64Array(n * 2) : null; if (n > 0) { let x = q[0] = rd(), y = q[1] = rd(); for (let k = 1; k < n; k++) { x = q[2 * k] = dd(x); y = q[2 * k + 1] = dd(y); } } for (let k = 0; k < nb; k++) { const v = bd(); if (k < n) vy[k] = v; } for (let k = 0; k < ni; k++) bl(); for (let k = 0; k < nw; k++) { const a = bd(), c = bd(); if (k < n) { sw[2 * k] = a; sw[2 * k + 1] = c; } }
        for (let k = 0; k < n; k++) { o.push('10', q[2 * k], '20', q[2 * k + 1]); if (sw && (sw[2 * k] || sw[2 * k + 1])) o.push('40', sw[2 * k], '41', sw[2 * k + 1]); if (vy[k]) o.push('42', vy[k]); } }
      ex(); xdata(cEed);
    },
    78: (vl, pap) => { // šrafa: hranice a vzor
      hlava('HATCH', vl, pap); if (V >= 1018) { bl(); bl(); bd(); bd(); bl(); bd(); const nc = kolik(bl()); for (let k = 0; k < nc; k++) { bd(); cmc(); } tv(); }
      const el = bd(); b3(); const vzor = tv(), plna = bit(), asoc = bit(), n = kolik(bl()); let odv = false;
      o.push('100', 'AcDbHatch', '10', 0, '20', 0, '30', el, '210', X, '220', Y, '230', Z, '2', vzor, '70', plna, '71', asoc, '91', n);
      for (let i = 0; i < n; i++) {
        const f = bl(); o.push('92', f); if (f & 4) odv = true;
        if (f & 2) { const vyd = bit(), uz = bit(), np = kolik(bl()); o.push('72', vyd, '73', uz, '93', np); for (let k = 0; k < np; k++) { o.push('10', rd(), '20', rd()); if (vyd) o.push('42', bd()); } }
        else { const ns = kolik(bl()); o.push('93', ns); for (let k = 0; k < ns; k++) { const t = rc(); o.push('72', t); switch (t) {
          case 1: o.push('10', rd(), '20', rd(), '11', rd(), '21', rd()); break;
          case 2: o.push('10', rd(), '20', rd(), '40', bd(), '50', bd() * ST, '51', bd() * ST, '73', bit()); break;
          case 3: o.push('10', rd(), '20', rd(), '11', rd(), '21', rd(), '40', bd(), '50', bd() * ST, '51', bd() * ST, '73', bit()); break;
          case 4: { const st = bl(), rac = bit(), per = bit(), nu = kolik(bl()), nc = kolik(bl()); o.push('94', st, '73', rac, '74', per, '95', nu, '96', nc); for (let q = 0; q < nu; q++) o.push('40', bd()); for (let q = 0; q < nc; q++) { o.push('10', rd(), '20', rd()); if (rac) o.push('42', bd()); }
            if (r2010) { const nf = kolik(bl()); o.push('97', nf); for (let q = 0; q < nf; q++) o.push('11', rd(), '21', rd()); if (nf > 0) o.push('12', rd(), '22', rd(), '13', rd(), '23', rd()); } break; }
          default: throw new Error('neznámá hrana šrafy');
        } } }
        const nh = kolik(bl()); o.push('97', nh); for (let k = 0; k < nh; k++) o.push('330', hx(hr()));
      }
      o.push('75', bs(), '76', bs());
      if (!plna) { o.push('52', bd() * ST, '41', bd(), '77', bit()); const nl = kolik(bs()); o.push('78', nl); for (let k = 0; k < nl; k++) { o.push('53', bd() * ST, '43', bd(), '44', bd(), '45', bd(), '46', bd()); const nd = kolik(bs()); o.push('79', nd); for (let q = 0; q < nd; q++) o.push('49', bd()); } }
      if (odv) o.push('47', bd()); const ns = kolik(bl()); o.push('98', ns); for (let k = 0; k < ns; k++) o.push('10', rd(), '20', rd()); xdata(cEed);
    },
    MULTILEADER: odkazSPopisem,
    WIPEOUT: (vl, pap) => { obraz('WIPEOUT', vl, pap); xdata(cEed); }, IMAGE: (vl, pap) => { obraz('IMAGE', vl, pap); xdata(cEed); },
  };
  const teleso = (typ, vl, pap) => { hlava(typ, vl, pap); const th = bt(), el = bd(); o.push('100', 'AcDbTrace'); for (let k = 0; k < 4; k++) o.push(10 + k, rd(), 20 + k, rd(), 30 + k, el); if (th) o.push('39', th); be(); ex(); xdata(cEed); };

  // hlavička
  const d = (...q) => { for (const x of q) o.push(x); };
  d('0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', jm, '9', '$DWGCODEPAGE', '3', 'ANSI_' + cp, '9', '$INSUNITS', '70', hl.insunits, '9', '$MEASUREMENT', '70', hl.insunits === 1 || hl.insunits === 2 ? 0 : 1, '9', '$LTSCALE', '40', hl.ltscale, ...(hl.dimscale > 0 && hl.dimscale < 1e9 ? ['9', '$DIMSCALE', '40', hl.dimscale] : []), '9', '$PSLTSCALE', '70', hl.psltscale ? 1 : 0, '9', '$HANDSEED', '5', hx(hl.seed), '0', 'ENDSEC');
  d('0', 'SECTION', '2', 'CLASSES'); for (const t of tridy.values()) d('0', 'CLASS', '1', t.dxf, '2', t.cpp, '3', t.app, '90', t.pr, '91', t.n, '280', t.zom, '281', t.ent ? 1 : 0); d('0', 'ENDSEC');

  // tabulky
  const SR = 'AcDbSymbolTableRecord', serad = (r, m) => { const v = [], je = new Set(); if (r) for (const h of r.p) if (m.has(h) && !je.has(h)) { je.add(h); v.push(m.get(h)); } for (const [h, q] of m) if (!je.has(h)) v.push(q); return v; };
  const novy = () => hx(volny++), hTab = r => r ? hx(r.h) : novy();
  const tab = (nazev, r, pocet) => { const h = hTab(r); d('0', 'TABLE', '2', nazev, '5', h, '330', '0', '100', 'AcDbSymbolTable', '70', pocet); return h; };
  d('0', 'SECTION', '2', 'TABLES');
  { const h = tab('VPORT', ridici.vport, 1); d('0', 'VPORT', '5', novy(), '330', h, '100', SR, '100', 'AcDbViewportTableRecord', '2', '*Active', '70', 0, '10', 0, '20', 0, '11', 1, '21', 1, '12', 0, '22', 0, '13', 0, '23', 0, '14', 10, '24', 10, '15', 10, '25', 10, '16', 0, '26', 0, '36', 1, '17', 0, '27', 0, '37', 0, '40', 1000, '41', 1.8, '42', 50, '43', 0, '44', 0, '50', 0, '51', 0, '71', 0, '72', 1000, '73', 1, '74', 3, '75', 0, '76', 0, '77', 0, '78', 0, '0', 'ENDTAB'); }
  { const p = serad(ridici.typ, typy), h = tab('LTYPE', ridici.typ, p.length);
    for (const t of p) { d('0', 'LTYPE', '5', hx(t.h), '330', h, '100', SR, '100', 'AcDbLinetypeTableRecord', '2', t.nazev, '70', t.f, '3', t.popis, '72', 65, '73', t.vzor.length, '40', t.delka);
      for (const q of t.vzor) { d('49', q.d, '74', q.f); if (q.f & 6) { d('75', q.tvar); if (q.styl) d('340', hx(q.styl)); d('46', q.s, '50', q.r * ST, '44', q.x, '45', q.y); if (q.f & 2) d('9', q.text || ''); } } } d('0', 'ENDTAB'); }
  { const p = serad(ridici.hladina, hladiny), h = tab('LAYER', ridici.hladina, p.length);
    for (const l of p) { d('0', 'LAYER', '5', hx(l.h), '330', h, '100', SR, '100', 'AcDbLayerTableRecord', '2', l.nazev, '70', l.f, '62', l.vyp ? -l.barva : l.barva); if (l.rgb >= 0) d('420', l.rgb); d('6', jmLt.get(l.typ) || 'Continuous', '290', l.tisk, '370', l.tl); if (l.styl && drzaky.has(l.styl)) d('390', hx(l.styl)); xdata(l.eed); } d('0', 'ENDTAB'); }
  { const p = serad(ridici.styl, styly), h = tab('STYLE', ridici.styl, p.length);
    for (const s of p) { d('0', 'STYLE', '5', hx(s.h), '330', h, '100', SR, '100', 'AcDbTextStyleTableRecord', '2', s.nazev, '70', s.f, '40', s.v, '41', s.sirka, '50', s.sklon * ST, '71', s.zrc, '42', s.posl, '3', s.font, '4', s.velky); xdata(s.eed); } d('0', 'ENDTAB'); }
  tab('VIEW', ridici.pohled, 0); d('0', 'ENDTAB'); tab('UCS', ridici.ucs, 0); d('0', 'ENDTAB');
  { const p = serad(ridici.app, aplikace), h = tab('APPID', ridici.app, p.length); for (const a of p) d('0', 'APPID', '5', hx(a.h), '330', h, '100', SR, '100', 'AcDbRegAppTableRecord', '2', a.nazev, '70', a.f); d('0', 'ENDTAB'); }
  { const p = serad(ridici.kota, kotStyly), h = tab('DIMSTYLE', ridici.kota, p.length); d('100', 'AcDbDimStyleTable', '71', 0);
    for (const s of p) { d('0', 'DIMSTYLE', '105', hx(s.h), '330', h, '100', SR, '100', 'AcDbDimStyleTableRecord', '2', s.nazev, '70', s.f); if (s[3]) d('3', s[3]); if (s[4]) d('4', s[4]);
      for (const k of [40, 41, 42, 43, 44, 45, 46, 47, 48, 140, 141, 142, 143, 144, 145, 146, 147, 148, 71, 72, 73, 74, 75, 76, 77, 78, 79, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 288, 289]) d(k, s[k]);
      for (const k of [340, 341, 342, 343, 344]) if (s[k] && mapa.has(s[k])) d(k, hx(s[k])); d('371', s[371], '372', s[372]); xdata(s.eed); } d('0', 'ENDTAB'); }

  // slovníky a objekty, které se zapíšou: listy, pořadí kreslení, styl tisku
  const koren = slovniky.get(hl.koren) || [...slovniky.values()].find(s => !s.vl) || null, ven = new Set(), slVen = new Map();
  for (const l of listy) ven.add(l.h); for (const h of drzaky.keys()) ven.add(h);
  const pridejSl = (s, filtr) => { if (!s || slVen.has(s.h)) return; slVen.set(s.h, filtr || null); ven.add(s.h); };
  const xdSort = new Map(); for (const s of poradi) { const sl = slovniky.get(s.vl); if (sl && zaznamy.has(s.blok)) { ven.add(s.h); xdSort.set(sl.h, s); pridejSl(sl, [s.h]); } }
  if (koren) { for (const [n, h] of koren.p) { const s = slovniky.get(h); if (!s) continue; if (n === 'ACAD_LAYOUT' || n === 'ACAD_PLOTSTYLENAME') pridejSl(s); else if (n === 'ACAD_GROUP') pridejSl(s, []); } pridejSl(koren); }
  const maXd = new Set(slVen.keys());
  { const p = serad(ridici.blok, zaznamy), h = tab('BLOCK_RECORD', ridici.blok, p.length);
    for (const z of p) { d('0', 'BLOCK_RECORD', '5', hx(z.h)); if (z.xd && maXd.has(z.xd)) d('102', '{ACAD_XDICTIONARY', '360', hx(z.xd), '102', '}'); d('330', h, '100', SR, '100', 'AcDbBlockTableRecord', '2', z.nazev, '340', z.list && ven.has(z.list) ? hx(z.list) : '0', '70', z.jed || 0, '280', z.rozl === undefined ? 1 : z.rozl, '281', z.mer || 0); xdata(z.eed); } d('0', 'ENDTAB'); }
  d('0', 'ENDSEC');

  // bloky
  const blokove = serad(ridici.blok, zaznamy), jeModel = z => /^\*model_space$/i.test(z.nazev), jePapir = z => /^\*paper_space/i.test(z.nazev), jeAktivni = z => /^\*paper_space$/i.test(z.nazev);
  const kraj = (h, z, typ, pap, f) => { // BLOCK nebo ENDBLK; hladinu si vezme z entity v souboru
    let hlad = '0', hh = h; const off = mapa.get(h); if (off !== undefined) try { otevri(off); entita(); hlad = jmHl.get(cHl) || '0'; } catch (e) { } if (!hh) hh = volny++;
    d('0', typ, '5', hx(hh), '330', hx(z.h), '100', 'AcDbEntity'); if (pap) d('67', 1); d('8', hlad); f();
  };
  d('0', 'SECTION', '2', 'BLOCKS');
  for (const z of blokove) {
    const pap = jePapir(z), vl = hx(z.h);
    kraj(z.zac, z, 'BLOCK', pap, () => d('100', 'AcDbBlockBegin', '2', z.nazev, '70', (z.f & 1) | (z.f & 2) | (z.f & 4) | (z.f & 8) | (z.f & 16), '10', z.baze[0], '20', z.baze[1], '30', z.baze[2], '3', z.nazev, '1', z.cesta || ''));
    if (!jeModel(z) && !jeAktivni(z)) deti(z.prvky, vl, pap);
    kraj(z.kon, z, 'ENDBLK', pap, () => d('100', 'AcDbBlockEnd'));
  }
  d('0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  for (const z of blokove) if (jeModel(z)) deti(z.prvky, hx(z.h), false);
  for (const z of blokove) if (jeAktivni(z)) deti(z.prvky, hx(z.h), true);
  d('0', 'ENDSEC', '0', 'SECTION', '2', 'OBJECTS');

  // objekty: kořenový slovník první
  const pisSlovnik = s => { const filtr = slVen.get(s.h); d('0', s.vychozi !== undefined ? 'ACDBDICTIONARYWDFLT' : 'DICTIONARY', '5', hx(s.h), '330', s.vl && (slVen.has(s.vl) || zaznamy.has(s.vl)) ? hx(s.vl) : '0', '100', 'AcDbDictionary', '281', s.kl || 1);
    for (const [n, h] of s.p) if (ven.has(h) && (!filtr || filtr.includes(h))) d('3', n, s.tvrdy ? '360' : '350', hx(h)); if (s.vychozi !== undefined) d('100', 'AcDbDictionaryWithDefault', '340', ven.has(s.vychozi) ? hx(s.vychozi) : '0'); };
  if (koren) pisSlovnik(koren); for (const h of slVen.keys()) if (!koren || h !== koren.h) pisSlovnik(slovniky.get(h));
  for (const [h, vl] of drzaky) d('0', 'ACDBPLACEHOLDER', '5', hx(h), '330', ven.has(vl) ? hx(vl) : '0');
  for (const l of listy.sort((a, b) => a.poradi - b.poradi)) {
    d('0', 'LAYOUT', '5', hx(l.h), '330', ven.has(l.vl) ? hx(l.vl) : '0', '100', 'AcDbPlotSettings', '1', l.t[0], '2', l.t[1], '4', l.t[2], '6', l.t[3] || '', '40', l.okr[0], '41', l.okr[1], '42', l.okr[2], '43', l.okr[3], '44', l.w, '45', l.hh, '46', l.poc[0], '47', l.poc[1], '48', l.okno[0], '49', l.okno[1], '140', l.okno[2], '141', l.okno[3], '142', l.mer[0], '143', l.mer[1], '70', l.f, '72', l.jed, '73', l.rot, '74', l.druh, '7', l.tabulka, '75', l.fit, '76', l.stin[0], '77', l.stin[1], '78', l.stin[2], '147', l.std, '148', l.obr[0], '149', l.obr[1]);
    d('100', 'AcDbLayout', '1', l.nazev, '70', l.lf, '71', l.poradi, '10', l.lim[0], '20', l.lim[1], '11', l.lim[2], '21', l.lim[3], '12', l.ins[0], '22', l.ins[1], '32', l.ins[2], '14', l.min[0], '24', l.min[1], '34', l.min[2], '15', l.max[0], '25', l.max[1], '35', l.max[2], '146', l.el, '13', l.ucs[0], '23', l.ucs[1], '33', l.ucs[2], '16', l.osaX[0], '26', l.osaX[1], '36', l.osaX[2], '17', l.osaY[0], '27', l.osaY[1], '37', l.osaY[2], '76', l.orto, '330', zaznamy.has(l.blok) ? hx(l.blok) : '0'); if (l.vyrez && mapa.has(l.vyrez)) d('331', hx(l.vyrez));
  }
  for (const s of poradi) if (ven.has(s.h)) { d('0', 'SORTENTSTABLE', '5', hx(s.h), '330', hx(s.vl), '100', 'AcDbSortentsTable', '330', hx(s.blok)); for (let k = 0; k < s.p.length; k += 2) if (s.p[k]) d('331', hx(s.p[k]), '5', hx(s.p[k + 1])); }
  d('0', 'ENDSEC', '0', 'EOF');
  const kde = o.indexOf('$HANDSEED'); if (volny > hl.seed) o[kde + 2] = hx(volny);
  const dxf = o.join('\n') + '\n'; out = null; B = null;
  return volby && volby.info ? { dxf, verze: jm, preskoceno, objekty, chyby } : dxf;
};

// Hláška pro formát, který neumím: řekne rok formátu a přesný postup, jak soubor uložit jinak.
const jakUlozit = jm => { const rok = VERZE[jm];
  return 'Tenhle výkres je ve formátu DWG ' + (rok ? rok + ' (' + jm + ')' : jm + ' (neznámá verze)') + '. Ten AutoEd neumí otevřít. Otevři ho ve svém CADu, zvol Uložit jako, vyber formát „DWG 2018“ a ten soubor otevři tady. Jde i DXF. AutoEd čte DWG 2000 až 2018.'; };

// Vstup: ArrayBuffer nebo Uint8Array s celým souborem DWG. Výstup: text DXF; s volbou { info: true } objekt { dxf, verze, preskoceno, objekty, chyby }.
const dwgNaDxf = (buf, volby) => {
  if (!buf || (buf.byteLength === undefined && buf.length === undefined)) throw new Error('Soubor DWG se nepodařilo načíst.');
  const b = buf instanceof Uint8Array ? buf : ArrayBuffer.isView(buf) ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) : new Uint8Array(buf), jm = String.fromCharCode(...b.subarray(0, 6));
  if (!/^(AC\d[\d.]{3}|MC0\.0)/.test(jm)) throw new Error('Tohle není soubor DWG.');
  const v = +jm.slice(2);
  if (!(v === 1015 || v === 1018 || v === 1021 || v === 1024 || v === 1027 || v === 1032)) throw new Error(jakUlozit(jm));
  if (b.length < 0x100) throw new Error('Soubor DWG je poškozený: je moc krátký.');
  try { return preved(b, volby); } catch (e) { out = null; B = null; throw new Error('Soubor DWG je poškozený nebo má stavbu, kterou neumím přečíst (' + (e && e.message || e) + ').'); }
};

Object.assign(OS, { dwgNaDxf });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
