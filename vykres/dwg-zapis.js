// DWG: zápis výkresu ve formátu 2000 (AC1015). Zkouška, tlačítko je v aplikaci zatím skryté (OS.DWG_ULOZENI).
// Vstup je text DXF z OS.zapis, takže zápis DWG nemusí znát model výkresu. Opačný směr (DWG → DXF) dělá dwg.js.
// Stavba souboru vychází z veřejné specifikace ODA „Open Design Specification for .dwg“ a z knihovny ACadSharp (licence MIT, autor DomCR, github.com/DomCR/ACadSharp, text v LICENCE-PREVZATE.md).
// Co zápis neumí, na tom skončí chybou a soubor nevznikne. Nic nevynechá potichu. Hotový soubor hned přečte dwg.js a porovná se s výkresem (dwgSKontrolou).
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS;
const RAD = Math.PI / 180, TL = [0, 5, 9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 53, 60, 70, 80, 90, 100, 106, 120, 140, 158, 200, 211];
const tloustka = t => t === -1 ? 29 : t === -2 ? 30 : t === -3 ? 31 : TL.reduce((a, x, i) => Math.abs(x - t) < Math.abs(TL[a] - t) ? i : a, 0);

// ── kontrolní součet a text ──
const CRC = Array.from({ length: 256 }, (_, c) => { for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xA001 : c >>> 1; return c; });
const crc = (b, s = 0xC0C1) => { for (const x of b) s = s >>> 8 ^ CRC[(s ^ x) & 255]; return s; };
const CP1250 = new Map([...new TextDecoder('windows-1250').decode(Uint8Array.from({ length: 128 }, (_, i) => i + 128))].map((z, i) => [z, i + 128]));
const bajty = s => { const o = []; for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i), z = CP1250.get(s[i]); if (k < 128) o.push(k); else if (z) o.push(z); else for (const q of '\\U+' + k.toString(16).toUpperCase().padStart(4, '0')) o.push(q.charCodeAt(0)); } return o; }; // znak mimo kódovou stránku se píše \U+XXXX

// ── zápis bitů ──
class Proud {
  constructor() { this.b = []; this.n = 0; }
  B(v) { if (!(this.n & 7)) this.b.push(0); if (v) this.b[this.n >> 3] |= 128 >> (this.n & 7); this.n++; }
  BB(v) { this.B(v & 2); this.B(v & 1); }
  RC(v) { v &= 255; const s = this.n & 7; if (!s) this.b.push(v); else { this.b[this.b.length - 1] |= v >> s; this.b.push(v << 8 - s & 255); } this.n += 8; }
  RS(v) { this.RC(v); this.RC(v >> 8); }
  RL(v) { this.RS(v); this.RS(v >> 16); }
  RD(v) { if (!Number.isFinite(v)) throw new Error('DWG: číslo není platné'); for (const x of new Uint8Array(new Float64Array([v]).buffer)) this.RC(x); }
  BS(v) { if (v === 0) this.BB(2); else if (v === 256) this.BB(3); else if (v > 0 && v < 256) { this.BB(1); this.RC(v); } else { this.BB(0); this.RS(v); } }
  BL(v) { if (v === 0) this.BB(2); else if (v > 0 && v < 256) { this.BB(1); this.RC(v); } else { this.BB(0); this.RL(v); } }
  BD(v) { if (v === 0) this.BB(2); else if (v === 1) this.BB(1); else { this.BB(0); this.RD(v); } }
  DD(v, z) { if (v === z) this.BB(0); else { this.BB(3); this.RD(v); } }
  BT(v) { this.B(!v); if (v) this.BD(v); }
  BE(n = [0, 0, 1]) { const k = !n[0] && !n[1] && n[2] === 1; this.B(k); if (!k) n.forEach(x => this.BD(x)); } // kolmo k papíru, nebo vlastní směr
  TV(s) { if (!s) { this.BS(0); return; } const b = bajty(s); this.BS(b.length + 1); for (const x of b) this.RC(x); this.RC(0); }
  H(kod, h) { const b = []; for (; h; h = Math.floor(h / 256)) b.unshift(h % 256); this.RC(kod << 4 | b.length); for (const x of b) this.RC(x); }
  // zápis po předpisu: 'BD BS TV', hodnoty; 3BD a 2RD berou tři a dvě hodnoty
  po(predpis, ...h) { let i = 0; for (const q of predpis.split(' ')) { const [t, n] = q.split('*'), k = (+t[0] || 1) * (+n || 1), f = t.replace(/^\d/, ''); for (let j = 0; j < k; j++) this[f](h[i++]); } if (i !== h.length) throw new Error('DWG: předpis nesedí s hodnotami: ' + predpis); }
  pripoj(p) { for (let i = 0; i < p.n; i++) this.B(p.b[i >> 3] >> 7 - (i & 7) & 1); }
}

// ── čtení DXF ──
const rozeber = text => {
  const r = text.split(/\r?\n/), zaz = []; let z = null;
  for (let i = 0; i + 1 < r.length; i += 2) { const k = +r[i], h = r[i + 1]; if (k === 0) zaz.push(z = { typ: h, t: [] }); else if (z) z.t.push([k, h]); else if (k !== 999) throw new Error('DWG: vstup není DXF'); }
  const T = { hlav: {}, tab: {}, bloky: [], entity: [], objekty: [] }; let sekce = '', blok = null, tab = null;
  const pridej = (p, q) => { if (/^(ATTRIB|VERTEX|SEQEND)$/.test(q.typ) && p.length) { const m = p[p.length - 1]; (m.deti = m.deti || []).push(q); } else p.push(q); }; // vyplněné údaje bloku patří k bloku před sebou
  for (const q of zaz) {
    if (q.typ === 'SECTION') { sekce = q.t[0][1]; if (sekce === 'HEADER') { let j = null; for (const [k, h] of q.t.slice(1)) if (k === 9) T.hlav[j = h] = []; else T.hlav[j].push(h); } continue; }
    if (q.typ === 'ENDSEC' || q.typ === 'EOF') { sekce = ''; continue; }
    if (sekce === 'TABLES') { if (q.typ === 'TABLE') T.tab[q.t[0][1]] = { h: hx(q, 5), p: [] }, tab = T.tab[q.t[0][1]]; else if (q.typ !== 'ENDTAB') tab.p.push(q); }
    else if (sekce === 'BLOCKS') { if (q.typ === 'BLOCK') T.bloky.push(blok = { q, p: [] }); else if (q.typ === 'ENDBLK') blok.kon = q; else pridej(blok.p, q); }
    else if (sekce === 'ENTITIES') pridej(T.entity, q); else if (sekce === 'OBJECTS') T.objekty.push(q);
  }
  return T;
};
const s = (q, k, v = '') => { const n = q.t.find(x => x[0] === k); return n ? n[1] : v; }, c = (q, k, v = 0) => { const n = q.t.find(x => x[0] === k); return n && n[1].trim() !== '' ? +n[1] : v; }, hx = (q, k) => parseInt(s(q, k, '0'), 16) || 0;
const vse = (q, k) => q.t.filter(x => x[0] === k).map(x => +x[1]), cast = (q, jm) => { const o = []; let je = false; for (const x of q.t) { if (x[0] === 100) je = x[1] === jm; else if (je) o.push(x); } return { typ: q.typ, t: o }; };
const xdata = q => { const o = []; let a = null; for (const x of q.t) { if (x[0] === 1001) o.push(a = { app: x[1], p: [] }); else if (a) a.p.push(x); } return o; };

// ── převod ──
const MIMO = /^(DICTIONARY|ACDBDICTIONARYWDFLT|ACDBPLACEHOLDER|LAYOUT|DICTIONARYVAR|WIPEOUTVARIABLES|SORTENTSTABLE|MLINESTYLE|MATERIAL|VISUALSTYLE|TABLESTYLE|MLEADERSTYLE|SCALE|CELLSTYLEMAP|SUN|PLOTSETTINGS|RASTERVARIABLES|ACDBDETAILVIEWSTYLE|ACDBSECTIONVIEWSTYLE|DBCOLOR)$/; // nastavení bez vlivu na kresbu, ostatní objekty program ohlásí
const dxfNaDwg = (text, volby) => {
  const D = rozeber(text), mapa = [], neumi = new Set(), ztraty = new Map(), zkus = f => { try { f(); } catch (e) { if (!/^DWG: /.test(e.message)) throw e; neumi.add(e.message.slice(5)); } }, ztrata = (co, n = 1) => ztraty.set(co, (ztraty.get(co) || 0) + n); let volny = 0;
  // formát 2000 zná jen 255 indexových barev, přesná barva dostane nejbližší
  const pamB = new Map(), index = x => { if (!pamB.has(x)) pamB.set(x, OS.nejblizsiACI('#' + (x & 0xffffff).toString(16).padStart(6, '0'))); return pamB.get(x); }, barva = (q, v) => { const x = q.t.find(y => y[0] === 420); if (!x) return c(q, 62, v); ztrata('přesná barva (dostane nejbližší z 255)'); return index(+x[1]) * (c(q, 62, 1) < 0 ? -1 : 1); }, smer = q => [c(q, 210), c(q, 220), c(q, 230, 1)];
  const videt = q => { for (const [k, h] of q.t) if (k === 5 || k === 105) volny = Math.max(volny, parseInt(h, 16) || 0); (q.deti || []).forEach(videt); };
  for (const t of Object.values(D.tab)) { volny = Math.max(volny, t.h); t.p.forEach(videt); } for (const b of D.bloky) { videt(b.q); videt(b.kon); b.p.forEach(videt); } D.entity.forEach(videt); D.objekty.forEach(videt);
  const H = () => ++volny, tab = n => D.tab[n] || (D.tab[n] = { h: H(), p: [] });
  // stejné jméno dvakrát: platí poslední záznam, stejně jako při čtení DXF. Jméno lišící se jen velikostí písmen dostane číslo.
  const jineJm = { LAYER: new Map(), LTYPE: new Map() }; for (const n of ['LAYER', 'LTYPE', 'STYLE', 'DIMSTYLE', 'APPID', 'BLOCK_RECORD']) { const T = tab(n), m = new Map(); T.p.forEach((q, i) => m.set(n === 'STYLE' && !s(q, 2) ? '\0' + i : s(q, 2), q)); T.p = [...m.values()]; const je = new Set(), vse = new Set(T.p.map(q => s(q, 2).toLowerCase()));
    for (const q of T.p) { const j = s(q, 2), z = q.t.find(x => x[0] === 2); if (!j || !je.has(j.toLowerCase())) { je.add(j.toLowerCase()); continue; } if (!jineJm[n]) { neumi.add(`dvě jména lišící se jen velikostí písmen (${j})`); continue; } let k = 2; while (vse.has(`${j} ${k}`.toLowerCase())) k++; z[1] = `${j} ${k}`; vse.add(z[1].toLowerCase()); jineJm[n].set(j, z[1]); } }
  const podle = n => new Map(tab(n).p.map(q => [s(q, 2).toLowerCase(), hx(q, n === 'DIMSTYLE' ? 105 : 5)])), jm = { LAYER: podle('LAYER'), LTYPE: podle('LTYPE'), STYLE: podle('STYLE'), DIMSTYLE: podle('DIMSTYLE'), APPID: podle('APPID'), BLOCK_RECORD: podle('BLOCK_RECORD') };
  const najdi = (n, j) => { const h = jm[n].get((jineJm[n] && jineJm[n].get(j) || j).toLowerCase()); if (!h) throw new Error(`DWG: ${n} „${j}“ ve výkresu chybí`); return h; };

  // objekt: data a za nimi odkazy; délka dat v bitech je hned za typem
  const objekt = (typ, h, f, ed) => {
    const d = new Proud(), o = new Proud(), z = new Proud(); d.H(0, h);
    for (const { app, p } of ed || []) { const e = new Proud(); for (const [k, x] of p) { if (k >= 1020 && k <= 1033) { e.RD(+x); continue; } e.RC(k - 1000); if (k === 1002) e.RC(x.trim() === '}' ? 1 : 0); else if (k === 1010 || k === 1011 || k === 1012 || k === 1013) e.RD(+x); else if (k === 1003 || k === 1005) { const w = k === 1003 ? najdi('LAYER', x) : parseInt(x, 16) || 0; for (let i = 7; i >= 0; i--) e.RC(Math.floor(w / 256 ** i) % 256); } else if (k === 1004) { const b = x.trim().match(/../g) || []; e.RC(b.length); b.forEach(y => e.RC(parseInt(y, 16))); } else if (k === 1000) { const b = bajty(x); e.RC(b.length); e.RS(28 << 8); b.forEach(v => e.RC(v)); } else if (k === 1071) e.RL(+x); else if (k === 1070) e.RS(+x); else if (k === 1040 || k === 1041 || k === 1042) e.RD(+x); else throw new Error('DWG: rozšířená data ' + k + ' zápis neumí'); } d.BS(e.b.length); d.H(5, najdi('APPID', app)); e.b.forEach(v => d.RC(v)); }
    d.BS(0); f(d, o); z.BS(typ); const bity = z.n + 32 + d.n; z.RL(bity); z.pripoj(d); z.pripoj(o); mapa.push({ h, b: z.b });
  };
  const obecny = (typ, h, vl, f, reak = [], ed) => objekt(typ, h, (d, o) => { d.BL(reak.length); o.H(4, vl); reak.forEach(r => o.H(4, r)); o.H(3, 0); f(d, o); }, ed);
  const polozka = (typ, q, n, f, klic = 5) => obecny(typ, hx(q, klic), tab(n).h, (d, o) => { d.TV(s(q, 2)); d.B(1); d.BS(0); d.B(0); f(d, o); }, [], xdata(q));
  const tabulka = (typ, n, kon = []) => { const t = tab(n), p = t.p.map(q => hx(q, n === 'DIMSTYLE' ? 105 : 5)).filter(h => !kon.includes(h)); obecny(typ, t.h, 0, (d, o) => { d.BL(p.length); if (n === 'DIMSTYLE') d.RC(0); p.forEach(h => o.H(2, h)); kon.forEach(h => o.H(3, h)); }); };

  // hlavní části
  const ms = najdi('BLOCK_RECORD', '*Model_Space'), ps = najdi('BLOCK_RECORD', '*Paper_Space'), byl = najdi('LTYPE', 'ByLayer'), byb = najdi('LTYPE', 'ByBlock'), cont = najdi('LTYPE', 'Continuous'), nula = najdi('LAYER', '0'), pismo = jm.STYLE.get('standard') || hx(tab('STYLE').p[0], 5), kotSt = jm.DIMSTYLE.get('standard') || hx(tab('DIMSTYLE').p[0], 105);
  for (const [n, co] of [['VIEW', 'uložený pohled'], ['UCS', 'uložený souřadný systém']]) if (tab(n).p.length) { ztrata(co, tab(n).p.length); D.tab[n].p = []; }
  tabulka(48, 'BLOCK_RECORD', [ms, ps]); tabulka(50, 'LAYER'); tabulka(52, 'STYLE'); tabulka(56, 'LTYPE', [byb, byl]); tabulka(60, 'VIEW'); tabulka(62, 'UCS'); tabulka(64, 'VPORT'); tabulka(66, 'APPID'); tabulka(68, 'DIMSTYLE'); tabulka(70, 'VX');
  const placeholder = D.objekty.find(q => q.typ === 'ACDBPLACEHOLDER') || { typ: 'ACDBPLACEHOLDER', t: [[5, H().toString(16)]] };

  for (const q of tab('LAYER').p) { const f = c(q, 70), b = barva(q, 7); zkus(() => polozka(51, q, 'LAYER', (d, o) => { d.BS(tloustka(c(q, 370, -3)) << 5 | (c(q, 290, 1) ? 16 : 0) | (f & 4 ? 8 : 0) | (f & 2 ? 4 : 0) | (b < 0 ? 2 : 0) | (f & 1 ? 1 : 0)); d.BS(Math.abs(b)); o.H(5, 0); o.H(5, hx(placeholder, 5)); o.H(5, najdi('LTYPE', s(q, 6, 'Continuous'))); })); }
  for (const q of tab('STYLE').p) polozka(53, q, 'STYLE', (d, o) => { const f = c(q, 70); d.B(f & 1); d.B(f & 4); d.po('BD*3 RC BD TV TV', c(q, 40), c(q, 41, 1), c(q, 50) * RAD, c(q, 71), c(q, 42, 2.5), s(q, 3), s(q, 4)); o.H(5, 0); });
  for (const q of tab('LTYPE').p) zkus(() => polozka(57, q, 'LTYPE', (d, o) => { // značka (tvar z písma) nebo text patří k čárce před sebou; texty jsou v poli 256 bajtů za čárkami
    const u = []; for (const [k, x] of q.t) if (k === 49) u.push({ 49: +x }); else if (u.length && k !== 1001) u[u.length - 1][k] = k === 9 || k === 340 ? x : +x; const pole = new Uint8Array(256); let kde = 0;
    d.po('TV BD RC RC', s(q, 3), c(q, 40), 65, u.length); for (const x of u) { const zn = x[74] & 6 ? x : {}; let tvar = zn[75] || 0; if (zn[74] & 2) { const b = bajty(x[9] || ''); if (kde + b.length >= 256) throw new Error('DWG: typ čáry s dlouhým textem'); tvar = kde; pole.set(b, kde); kde += b.length + 1; } d.po('BD BS RD RD BD BD BS', x[49], tvar, zn[44] || 0, zn[45] || 0, zn[46] || 1, (zn[50] || 0) * RAD, zn[74] || 0); }
    pole.forEach(x => d.RC(x)); o.H(5, 0); u.forEach(x => o.H(5, x[74] & 6 ? parseInt(x[340], 16) || 0 : 0)); }));
  for (const q of tab('APPID').p) polozka(67, q, 'APPID', (d, o) => { d.RC(0); o.H(5, 0); });
  for (const q of tab('VPORT').p) polozka(65, q, 'VPORT', (d, o) => { const v = c(q, 40, 1000); d.po('BD BD 2RD 3BD 3BD BD*4 B*4 RC 2RD 2RD B BS B*4 2RD B B BS BD 2RD 2RD B B 3BD 3BD 3BD BD BS', v, c(q, 41, 1.5) * v, c(q, 12), c(q, 22), c(q, 17), c(q, 27), c(q, 37), 0, 0, 1, c(q, 51), c(q, 42, 50), c(q, 43), c(q, 44), 0, 0, 0, 0, 0, c(q, 10), c(q, 20), c(q, 11, 1), c(q, 21, 1), 0, c(q, 72, 1000), 1, 1, 1, c(q, 76), c(q, 15, 10), c(q, 25, 10), c(q, 75), c(q, 77), c(q, 78), 0, c(q, 13), c(q, 23), c(q, 14, 10), c(q, 24, 10), 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0); o.H(5, 0); o.H(5, 0); o.H(5, 0); });
  // kótovací styl: hodnoty, které DXF vynechal, jsou výchozí metrické
  const KOTA0 = { 40: 1, 41: 2.5, 42: .625, 43: 3.75, 44: 1.25, 77: 1, 78: 8, 140: 2.5, 141: 2.5, 143: .03937007874, 144: 1, 146: 1, 147: .625, 171: 3, 172: 1, 271: 2, 272: 2, 273: 2, 274: 3, 277: 2, 278: 44, 284: 8, 288: 0, 289: 3, 371: -2, 372: -2 }, K = (q, k) => c(q, k, KOTA0[k] || 0);
  const jeZaznam = new Set(tab('BLOCK_RECORD').p.map(q => hx(q, 5)));
  for (const q of tab('DIMSTYLE').p) { if ([5, 6, 7].some(k => s(q, k))) neumi.add('kóta se starým zápisem značky konce'); polozka(69, q, 'DIMSTYLE', (d, o) => { const h = (...a) => a.map(k => K(q, k));
    d.po('TV TV BD*9 B*6 BS*3 BD*9 B BS B*4 BS*3 BS*11 B B BS*4 B BS BS BS B', s(q, 3), s(q, 4), ...h(40, 41, 42, 43, 44, 45, 46, 47, 48, 71, 72, 73, 74, 75, 76, 77, 78, 79, 140, 141, 142, 143, 144, 145, 146, 147, 148, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 288, 289, 371, 372), 0); o.H(5, 0); o.H(5, hx(q, 340) || pismo); for (const k of [341, 342, 343, 344]) o.H(5, jeZaznam.has(hx(q, k)) ? hx(q, k) : 0); }, 105); }

  // bloky a entity
  const listy = D.objekty.filter(q => q.typ === 'LAYOUT').map(q => ({ q, h: hx(q, 5), l: cast(q, 'AcDbLayout'), n: cast(q, 'AcDbPlotSettings') })), prvky = D.bloky.map(b => ({ ...b, jmeno: s(b.q, 2) }));
  for (const e of D.entity) { const pap = c(e, 67), b = prvky.find(q => q.jmeno.toLowerCase() === (pap ? '*paper_space' : '*model_space')); if (!b) throw new Error('DWG: chybí blok modelu'); b.p.push(e); }
  const vlozeni = new Map(); for (const b of prvky) for (const e of b.p) if (e.typ === 'INSERT') zkus(() => { const h = najdi('BLOCK_RECORD', s(e, 2)); vlozeni.set(h, [...vlozeni.get(h) || [], hx(e, 5)]); });
  const entita = (typ, q, vl, sou, f, rodic) => objekt(typ, hx(q, 5), (d, o) => {
    const rez = rodic ? 0 : vl === ps ? 1 : vl === ms ? 2 : 0, lt = s(q, 6, 'ByLayer').toLowerCase(), F = { bylayer: 0, byblock: 1, continuous: 2 }[lt] ?? 3;
    d.B(0); d.BB(rez); if (!rez) o.H(4, rodic || vl); d.BL(0); o.H(3, 0); d.B(0); o.H(4, sou[0]); o.H(4, sou[1]); d.BS(barva(q, 256)); d.BD(c(q, 48, 1)); o.H(5, najdi('LAYER', s(q, 8, '0'))); d.BB(F); if (F === 3) o.H(5, najdi('LTYPE', s(q, 6))); d.BB(0); d.BS(c(q, 60)); d.RC(tloustka(c(q, 370, -1))); f(d, o);
  }, xdata(q));
  const zarovnani = q => { if (q.typ !== 'TEXT') return c(q, 74); const p = q.t.filter(x => x[0] === 73); return p.length ? +p[p.length - 1][1] : 0; }, bod = (q, k) => [c(q, k), c(q, k + 10), c(q, k + 20)];
  const udaj = (q, d, o) => { E.TEXT[1](q, d, o); d.po('TV BS RC', s(q, 2), 0, c(cast(q, q.typ === 'ATTRIB' ? 'AcDbAttribute' : 'AcDbAttributeDefinition'), 70)); if (q.typ === 'ATTDEF') d.TV(s(q, 3)); };
  const hatchH = q => { const p = q.t.filter(x => x[0] < 1000); let i = p.findIndex(x => x[0] === 2) + 1; return (k, v) => { if (i < p.length && p[i][0] === k) return +p[i++][1]; if (v !== undefined) return v; throw new Error('DWG: šrafu s neobvyklou stavbou'); }; };
  const E = {
    LINE: [19, (q, d) => { const z = c(q, 30), zz = c(q, 31), rovne = !z && !zz; d.B(rovne); d.RD(c(q, 10)); d.DD(c(q, 11), c(q, 10)); d.RD(c(q, 20)); d.DD(c(q, 21), c(q, 20)); if (!rovne) { d.RD(z); d.DD(zz, z); } d.BT(c(q, 39)); d.BE(smer(q)); }],
    CIRCLE: [18, (q, d) => { d.po('3BD BD', c(q, 10), c(q, 20), c(q, 30), c(q, 40)); d.BT(c(q, 39)); d.BE(smer(q)); }],
    ARC: [17, (q, d) => { d.po('3BD BD', c(q, 10), c(q, 20), c(q, 30), c(q, 40)); d.BT(c(q, 39)); d.BE(smer(q)); d.BD(c(q, 50) * RAD); d.BD(c(q, 51) * RAD); }],
    LWPOLYLINE: [77, (q, d) => { // vyboulení (42) patří k bodu před sebou
      const v = []; for (const [k, h] of q.t) if (k === 10) v.push([+h, 0, 0, 0, 0]); else if (k === 20) v[v.length - 1][1] = +h; else if (k === 42) v[v.length - 1][2] = +h; else if ((k === 40 || k === 41) && v.length) v[v.length - 1][k - 37] = +h;
      const f = c(q, 70), w = c(q, 43), el = c(q, 38), th = c(q, 39), vyb = v.some(x => x[2]), sir = v.some(x => x[3] || x[4]), n = smer(q), sik = n[0] || n[1] || n[2] !== 1; d.BS((sik ? 1 : 0) | (f & 1 ? 512 : 0) | (f & 128 ? 256 : 0) | (w ? 4 : 0) | (el ? 8 : 0) | (th ? 2 : 0) | (vyb ? 16 : 0) | (sir ? 32 : 0)); if (w) d.BD(w); if (el) d.BD(el); if (th) d.BD(th); if (sik) d.po('3BD', ...n); d.BL(v.length); if (vyb) d.BL(v.length); if (sir) d.BL(v.length); v.forEach((x, i) => { if (!i) d.po('2RD', x[0], x[1]); else { d.DD(x[0], v[i - 1][0]); d.DD(x[1], v[i - 1][1]); } }); if (vyb) v.forEach(x => d.BD(x[2])); if (sir) v.forEach(x => { d.BD(x[3]); d.BD(x[4]); }); }],
    TEXT: [1, (q, d, o) => { const z = c(q, 30), hz = c(q, 72), vz = zarovnani(q), ma = hz || vz, sk = c(q, 51) * RAD, ot = c(q, 50) * RAD, si = c(q, 41, 1), ge = c(q, 71); d.RC((z ? 0 : 1) | (ma ? 0 : 2) | (sk ? 0 : 4) | (ot ? 0 : 8) | (si !== 1 ? 0 : 16) | (ge ? 0 : 32) | (hz ? 0 : 64) | (vz ? 0 : 128));
      if (z) d.RD(z); d.RD(c(q, 10)); d.RD(c(q, 20)); if (ma) { d.DD(c(q, 11), c(q, 10)); d.DD(c(q, 21), c(q, 20)); } d.BE(smer(q)); d.BT(c(q, 39)); if (sk) d.RD(sk); if (ot) d.RD(ot); d.RD(c(q, 40)); if (si !== 1) d.RD(si); d.TV(s(q, 1)); if (ge) d.BS(ge); if (hz) d.BS(hz); if (vz) d.BS(vz); o.H(5, najdi('STYLE', s(q, 7, 'Standard'))); }],
    INSERT: [7, (q, d, o) => { const x = c(q, 41, 1), y = c(q, 42, 1), z = c(q, 43, 1), at = (q.deti || []).filter(e => e.typ === 'ATTRIB'), se = (q.deti || []).find(e => e.typ === 'SEQEND'); d.po('3BD', ...bod(q, 10)); if (x === 1 && y === 1 && z === 1) d.BB(3); else { d.BB(0); d.RD(x); d.DD(y, x); d.DD(z, x); } d.po('BD 3BD B', c(q, 50) * RAD, ...smer(q), at.length); if (c(q, 70, 1) > 1 || c(q, 71, 1) > 1) d.po('BS BS BD BD', c(q, 70, 1), c(q, 71, 1), c(q, 44), c(q, 45)); o.H(5, najdi('BLOCK_RECORD', s(q, 2)));
      if (at.length) { if (!se) throw new Error('DWG: neukončené údaje bloku'); o.H(4, hx(at[0], 5)); o.H(4, hx(at[at.length - 1], 5)); o.H(3, hx(se, 5)); } }],
    ATTDEF: [3, udaj], ATTRIB: [2, udaj], SEQEND: [6, () => {}],
    POLYLINE: [15, (q, d, o) => { const f = c(q, 70), p = (q.deti || []).filter(e => e.typ === 'VERTEX'), se = (q.deti || []).find(e => e.typ === 'SEQEND'); if (f & 80 || !p.length || !se) throw new Error('DWG: síť z ploch'); if (f & 8) d.po('RC RC', f & 4 ? 1 : 0, f & 1); else { d.po('BS BS BD BD', f, c(q, 75), c(q, 40), c(q, 41)); d.BT(c(q, 39)); d.BD(c(q, 30)); d.BE(smer(q)); } o.H(4, hx(p[0], 5)); o.H(4, hx(p[p.length - 1], 5)); o.H(3, hx(se, 5)); }],
    VERTEX: [10, (q, d) => { const f = c(q, 70); d.RC(f); d.po('3BD', ...bod(q, 10)); if (!(f & 32)) d.po('BD BD BD BD', c(q, 40), c(q, 41), c(q, 42), c(q, 50) * RAD); }],
    POINT: [27, (q, d) => { d.po('3BD', ...bod(q, 10)); d.BT(c(q, 39)); d.BE(smer(q)); d.BD(c(q, 50) * RAD); }],
    ELLIPSE: [35, (q, d) => d.po('3BD 3BD 3BD BD BD BD', ...bod(q, 10), ...bod(q, 11), ...smer(q), c(q, 40, 1), c(q, 41), c(q, 42, 2 * Math.PI))],
    SOLID: [31, (q, d) => { d.BT(c(q, 39)); d.BD(c(q, 30)); for (const k of [10, 11, 12, 13]) d.po('2RD', c(q, k, c(q, 12)), c(q, k + 10, c(q, 22))); d.BE(smer(q)); }],
    '3DFACE': [28, (q, d) => { const f = c(q, 70), z = c(q, 30); d.B(!f); d.B(!z); d.po('2RD', c(q, 10), c(q, 20)); if (z) d.RD(z); for (const k of [11, 12, 13]) [0, 10, 20].forEach(p => d.DD(c(q, k + p), c(q, k - 1 + p))); if (f) d.BS(f); }],
    MTEXT: [44, (q, d, o) => { const dal = q.t.some(x => x[0] === 11), u = c(q, 50) * RAD; if (q.t.some(x => x[0] === 90 && +x[1])) throw new Error('DWG: text s podbarvením'); d.po('3BD 3BD 3BD BD BD BS BS BD BD TV', ...bod(q, 10), ...smer(q), ...(dal ? bod(q, 11) : [Math.cos(u), Math.sin(u), 0]), c(q, 41), c(q, 40, 2.5), c(q, 71, 1), c(q, 72, 1), c(q, 43), c(q, 42), q.t.filter(x => x[0] === 3 || x[0] === 1).map(x => x[1]).join('')); o.H(5, najdi('STYLE', s(q, 7, 'Standard'))); d.po('BS BD B', c(q, 73, 1), c(q, 44, 1), 0); }],
    SPLINE: [36, (q, d) => { // řídicí body a uzly; jen když chybí, body, kterými křivka prochází
      const xyz = k => { const o = []; for (const [i, h] of q.t) if (i === k) o.push([+h, 0, 0]); else if (o.length && (i === k + 10 || i === k + 20)) o[o.length - 1][(i - k) / 10] = +h; return o; }, r = xyz(10), p = xyz(11), u = vse(q, 40), w = vse(q, 41), f = c(q, 70); if (r.length) { d.po('BL BL B B B BD BD BL BL B', 1, c(q, 71, 3), f & 4, f & 1, f & 2, c(q, 42, 1e-7), c(q, 43, 1e-7), u.length, r.length, w.length); u.forEach(x => d.BD(x)); r.forEach((x, i) => { d.po('3BD', ...x); if (w.length) d.BD(w[i]); }); }
      else { d.po('BL BL BD 3BD 3BD BL', 2, c(q, 71, 3), c(q, 44, 1e-10), ...bod(q, 12), ...bod(q, 13), p.length); p.forEach(x => d.po('3BD', ...x)); } }],
    HATCH: [78, (q, d, o) => { // hranice a vzor; hodnoty jdou v DXF i v DWG ve stejném pořadí
      const n = hatchH(q), pl = n(70); if (q.t.some(x => x[0] === 450 && +x[1])) throw new Error('DWG: šrafa s barevným přechodem'); d.BD(c(q, 30)); d.po('3BD', ...smer(q)); d.TV(s(q, 2)); d.B(pl); n(71); d.B(0); const cest = n(91); d.BL(cest); let odv = false;
      for (let i = 0; i < cest; i++) { const f = n(92); d.BL(f); if (f & 4) odv = true;
        if (f & 2) { const vy = n(72, 0), uz = n(73, 1), k = n(93); d.po('B B BL', vy, uz, k); for (let j = 0; j < k; j++) { d.po('2RD', n(10), n(20)); if (vy) d.BD(n(42, 0)); } }
        else { const k = n(93); d.BL(k); for (let j = 0; j < k; j++) { const h = n(72); d.RC(h); if (h === 1) d.po('2RD 2RD', n(10), n(20), n(11), n(21)); else if (h === 2) d.po('2RD BD BD BD B', n(10), n(20), n(40), n(50) * RAD, n(51) * RAD, n(73)); else if (h === 3) d.po('2RD 2RD BD BD BD B', n(10), n(20), n(11), n(21), n(40), n(50) * RAD, n(51) * RAD, n(73)); else throw new Error('DWG: šrafa s hranicí z křivky'); } }
        d.BL(0); for (let j = n(97, 0); j > 0; j--) n(330); } // šrafa se v AutoEdu na čáry neváže
      d.po('BS BS', n(75, 0), n(76, 1)); if (!pl) { d.po('BD BD B', n(52, 0) * RAD, n(41, 1), n(77, 0)); const r = n(78); d.BS(r); for (let i = 0; i < r; i++) { d.po('BD*5', n(53) * RAD, n(43), n(44), n(45), n(46)); const k = n(79); d.BS(k); for (let j = 0; j < k; j++) d.BD(n(49)); } } if (odv) d.BD(n(47, 0)); d.BL(0); }],
    WIPEOUT: [503, (q, d, o) => { const x = vse(q, 14), y = vse(q, 24); d.po('BL 3BD 3BD 3BD 2RD BS B RC RC RC BS', c(q, 90), ...bod(q, 10), ...bod(q, 11), ...bod(q, 12), c(q, 13, 1), c(q, 23, 1), c(q, 70, 7), c(q, 280, 1), c(q, 281, 50), c(q, 282, 50), c(q, 283), c(q, 71, 2)); if (c(q, 71, 2) === 2) d.BL(x.length); x.forEach((z, i) => d.po('2RD', z, y[i])); o.H(5, 0); o.H(3, 0); }],
    VIEWPORT: [34, (q, d, o) => { const zm = q.t.filter(x => x[0] === 331 || x[0] === 341).map(x => parseInt(x[1], 16)).filter(h => tab('LAYER').p.some(l => hx(l, 5) === h)); if (c(q, 90) & 0x10000) throw new Error('DWG: výřez s vlastním tvarem');
      d.po('3BD BD BD 3BD 3BD BD BD BD BD BD BD 2RD 2RD 2RD 2RD BS', ...bod(q, 10), c(q, 40), c(q, 41), ...bod(q, 17), c(q, 16), c(q, 26), c(q, 36, 1), c(q, 51) * RAD, c(q, 45), c(q, 42, 50), c(q, 43), c(q, 44), c(q, 50) * RAD, ...[12, 13, 14, 15].flatMap(k => [c(q, k), c(q, k + 10)]), c(q, 72, 1000)); d.po('BL BL TV RC B B 3BD 3BD 3BD BD BS', zm.length, c(q, 90), '', c(q, 281), c(q, 74), c(q, 71), ...bod(q, 110), c(q, 111, 1), c(q, 121), c(q, 131), c(q, 112), c(q, 122, 1), c(q, 132), c(q, 146), c(q, 79)); zm.forEach(h => o.H(5, h)); for (let i = 0; i < 4; i++) o.H(5, 0); }],
    DIMENSION: [0, (q, d, o) => { const t = c(q, 70), n = t & 7, b = (...k) => k.forEach(x => d.po('3BD', ...bod(q, x))); d.po('3BD 2RD BD RC TV BD BD 3BD BD BS BS BD BD 2RD', ...smer(q), c(q, 11), c(q, 21), c(q, 31), t & 128 ? 0 : 1, s(q, 1), c(q, 53) * RAD, c(q, 51) * RAD, 1, 1, 1, 0, c(q, 71, 5), c(q, 72, 1), c(q, 41, 1), c(q, 42), 0, 0);
      if (n < 2) { b(13, 14, 10); d.BD(c(q, 52) * RAD); if (!n) d.BD(c(q, 50) * RAD); } else if (n === 2) { d.po('2RD', c(q, 16), c(q, 26)); b(13, 14, 15, 10); } else if (n === 3) { b(15, 10); d.BD(c(q, 40)); } else if (n === 4) { b(10, 15); d.BD(c(q, 40)); } else if (n === 5) b(10, 13, 14, 15); else { b(10, 13, 14); d.RC(t & 64 ? 1 : 0); } o.H(5, najdi('DIMSTYLE', s(q, 3, 'Standard'))); o.H(5, najdi('BLOCK_RECORD', s(q, 2))); }]
  };
  for (const q of D.objekty) if (q.typ === 'SORTENTSTABLE') { const m = new Map(), b = prvky.find(x => jm.BLOCK_RECORD.get(x.jmeno.toLowerCase()) === hx(cast(q, 'AcDbSortentsTable'), 330)); let a = 0; for (const [k, h] of cast(q, 'AcDbSortentsTable').t) if (k === 331) a = parseInt(h, 16); else if (k === 5 && a) { m.set(a, parseInt(h, 16)); a = 0; } if (b && m.size) b.p = b.p.map((e, i) => [m.get(hx(e, 5)) ?? hx(e, 5), i, e]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]); } // pořadí kreslení rovnou v pořadí prvků
  const poradiB = tab('BLOCK_RECORD').p.filter(q => ![ms, ps].includes(hx(q, 5))), jmenoB = j => /^\*[^\d]*\d+$/.test(j) ? j.replace(/\d+$/, '') : j, prejmenovane = new Map(poradiB.map((q, i) => [s(q, 2), /^\*/.test(s(q, 2)) ? jmenoB(s(q, 2)) + i : s(q, 2)])); // bezejmenné bloky mají v DWG jméno bez čísla, číslo je pořadí v tabulce
  for (const r of tab('BLOCK_RECORD').p) {
    const h = hx(r, 5), b = prvky.find(q => q.jmeno.toLowerCase() === s(r, 2).toLowerCase()); if (!b) throw new Error('DWG: blok „' + s(r, 2) + '“ nemá obsah'); const an = /^\*[^mp]/i.test(b.jmeno), v = vlozeni.get(h) || [], hp = b.p.map(e => hx(e, 5)), l = listy.find(x => hx(x.l, 330) === h);
    const jmB = an ? b.jmeno.slice(0, 2) : /^\*paper_space/i.test(b.jmeno) ? '*Paper_Space' : b.jmeno; if (c(b.q, 70) & 12) neumi.add('připojený výkres (reference)');
    obecny(49, h, tab('BLOCK_RECORD').h, (d, o) => { d.TV(jmB); d.po('B BS B B B B B B 3BD TV', 1, 0, 0, an, b.p.some(e => e.typ === 'ATTDEF'), 0, 0, 0, c(b.q, 10), c(b.q, 20), c(b.q, 30), ''); v.forEach(() => d.RC(1)); d.RC(0); d.TV(''); d.BL(0); o.H(5, 0); o.H(3, hx(b.q, 5)); o.H(4, hp[0] || 0); o.H(4, hp[hp.length - 1] || 0); o.H(3, hx(b.kon, 5)); v.forEach(x => o.H(4, x)); o.H(5, l ? l.h : 0); });
    entita(4, b.q, h, [0, 0], d => d.TV(prejmenovane.get(s(r, 2)) ?? jmB)); entita(5, b.kon, h, [0, 0], () => {});
    const JM = { IMAGE: 'obrázek', LEADER: 'odkazová čára', MULTILEADER: 'odkaz s popisem' }, pis = (e, sou, rodic) => zkus(() => { const k = E[e.typ]; if (!k) throw new Error('DWG: ' + (JM[e.typ] || 'prvek ' + e.typ)); let typ = k[0]; if (e.typ === 'DIMENSION') { typ = [21, 22, 24, 26, 25, 23, 20][c(e, 70) & 7]; if (!typ) throw new Error('DWG: neznámý druh kóty'); } if (e.typ === 'POLYLINE' && c(e, 70) & 8) typ = 16; if (e.typ === 'VERTEX' && c(e, 70) & 32) typ = 11; if (e.typ === 'INSERT' && (c(e, 70, 1) > 1 || c(e, 71, 1) > 1)) typ = 8; entita(typ, e, h, sou, (d, o) => k[1](e, d, o), rodic); });
    b.p.forEach((e, i) => { pis(e, [hp[i - 1] || 0, hp[i + 1] || 0]); if (E[e.typ]) { const at = (e.deti || []).filter(q => q.typ !== 'SEQEND'), ha = at.map(q => hx(q, 5)); (e.deti || []).forEach(q => { const n = at.indexOf(q); if (at.length) pis(q, n < 0 ? [0, 0] : [ha[n - 1] || 0, ha[n + 1] || 0], hx(e, 5)); }); } });
  }

  // slovníky, listy, styl tisku. Třídy 500 až 502 popisuje sekce tříd.
  const kor = D.objekty.find(q => q.typ === 'DICTIONARY') || { typ: 'DICTIONARY', t: [[5, H().toString(16)]] }, podSl = (q, j) => { let n = 0, jmeno = ''; for (const [k, h] of q.t) { if (k === 3) jmeno = h; else if ((k === 350 || k === 360) && jmeno === j) n = parseInt(h, 16); } return n; };
  const slovnik = (typ, h, vl, p, dal) => obecny(typ, h, vl, (d, o) => { d.po('BL BS RC', p.length, 1, 0); for (const [j, x] of p) { d.TV(j); o.H(2, x); } if (dal) o.H(5, dal); }, vl ? [vl] : []);
  const hKor = hx(kor, 5), hList = podSl(kor, 'ACAD_LAYOUT') || H(), hTisk = podSl(kor, 'ACAD_PLOTSTYLENAME') || H(), hSk = H(), hMl = H(), hMs = H(), hNast = H(), hPl = hx(placeholder, 5), masky = prvky.some(b => b.p.some(e => e.typ === 'WIPEOUT')), hMv = masky ? H() : 0, hPr = masky ? H() : 0, hRam = masky ? H() : 0;
  { const ob = podSl(kor, 'AUTOED_OBRAZKY'), O = ob && D.objekty.find(q => hx(q, 5) === ob); if (O && O.t.some(x => x[0] === 360 || x[0] === 350)) neumi.add('vložený obrázek'); for (const q of D.objekty) if (!MIMO.test(q.typ) && !(q.typ === 'XRECORD' && ob && hx(q, 330) === ob)) ztrata('objekt ' + q.typ); }
  slovnik(42, hKor, 0, [['ACAD_GROUP', hSk], ['ACAD_LAYOUT', hList], ['ACAD_MLINESTYLE', hMl], ['ACAD_PLOTSETTINGS', hNast], ['ACAD_PLOTSTYLENAME', hTisk], ...(masky ? [['ACAD_WIPEOUT_VARS', hMv], ['AcDbVariableDictionary', hPr]] : [])]);
  if (masky) { obecny(504, hMv, hKor, d => d.BS(0), [hKor]); slovnik(42, hPr, hKor, [['WIPEOUTFRAME', hRam]]); obecny(505, hRam, hPr, d => d.po('RC TV', 0, '0'), [hPr]); } // rámeček zakrytí se nekreslí
  slovnik(42, hSk, hKor, []); slovnik(42, hNast, hKor, []); slovnik(42, hMl, hKor, [['Standard', hMs]]); slovnik(500, hTisk, hKor, [['Normal', hPl]], hPl); obecny(501, hPl, hTisk, () => {}, [hTisk]);
  slovnik(42, hList, hKor, listy.map(x => [s(x.l, 1), x.h]));
  obecny(73, hMs, hMl, d => d.po('TV TV BS BS BD BD RC BD BS BS BD BS BS', 'Standard', '', 0, 256, Math.PI / 2, Math.PI / 2, 2, .5, 256, 32767, -.5, 256, 32767), [hMl]);
  const vport = tab('VPORT').p.find(q => /^\*active$/i.test(s(q, 2)));
  for (const { h, l, n } of listy) obecny(502, h, hList, (d, o) => {
    d.po('TV TV BS BD*4 BD BD TV BD BD BS BS BS BD*4 TV BD BD TV BS BD BD BD', s(n, 1), s(n, 2), c(n, 70), ...[40, 41, 42, 43, 44, 45].map(k => c(n, k)), s(n, 4), c(n, 46), c(n, 47), c(n, 72), c(n, 73), c(n, 74), c(n, 48), c(n, 49), c(n, 140), c(n, 141), s(n, 6), c(n, 142, 1), c(n, 143, 1), s(n, 7), c(n, 75), c(n, 147, 1), c(n, 148), c(n, 149));
    d.po('TV BL BS 3BD 2RD 2RD 3BD 3BD 3BD BD BS 3BD 3BD', s(l, 1), c(l, 71), c(l, 70), ...[13, 23, 33, 10, 20, 11, 21, 12, 22, 32, 16, 26, 36, 17, 27, 37, 146, 76, 14, 24, 34, 15, 25, 35].map(k => c(l, k)));
    const b = hx(l, 330); o.H(4, b); const vy = b !== ms && prvky.find(x => jm.BLOCK_RECORD.get(x.jmeno.toLowerCase()) === b), v1 = vy && vy.p.find(e => e.typ === 'VIEWPORT'); o.H(4, b === ms && vport ? hx(vport, 5) : v1 ? hx(v1, 5) : 0); o.H(5, 0); o.H(5, 0);
  }, [hList]);

  if (neumi.size) throw Object.assign(new Error('DWG zatím neumí uložit: ' + [...neumi].join(', ') + '.'), { neumi: [...neumi] });

  // ── sekce ──
  const hlav = (j, v) => D.hlav[j] ? +D.hlav[j][0] : v, sekce = (zac, kon, p) => { const b = new Proud(); b.RL(p.b.length); p.b.forEach(x => b.RC(x)); b.RS(crc(b.b)); return [...zac, ...b.b, ...kon]; }, sest = t => t.match(/../g).map(x => parseInt(x, 16));
  const den = Date.now() / 864e5 + 2440587.5, dny = Math.floor(den), ms1 = Math.floor((den - dny) * 864e5), jednotky = hlav('$INSUNITS', 4), u0 = () => Array(18).fill(0), prostor = [0, 0, 0, 1e20, 1e20, 1e20, -1e20, -1e20, -1e20, 0, 0, 420, 297];
  const h = new Proud(), od = (...x) => x.forEach(([k, y]) => h.H(k, y));
  h.po('BD*4 TV*4 BL*2', 412148564080, 1, 1, 1, 'm', '', '', '', 24, 0); h.H(5, 0);
  h.po('B*20 BS*8', 1, 1, 0, 0, 1, 1, 0, hlav('$PSLTSCALE', 1), 0, 1, 0, 0, 0, 0, 1, hlav('$TILEMODE', 1), 0, 1, 0, 0, 1, 3020, 2, 4, 0, 0, 1, 0);
  h.po('BS*19', 0, 0, 0, 0, 0, 8, 6, 6, 6, 6, 6, 6, 3, 70, 0, 64, 4, 0, 50); h.po('BD*21 TV BL*8', hlav('$LTSCALE', 1), 2.5, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .5, 1, 1, '.', dny, ms1, dny, ms1, 0, 0, 0, 0);
  h.BS(256); h.H(0, volny + 1); od([5, nula], [5, pismo], [5, byl], [5, kotSt], [5, hMs]); h.BD(0);
  for (const x of [prostor, prostor]) { h.po('3BD 3BD 3BD 2RD 2RD BD 3BD 3BD 3BD', ...x, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0); od([5, 0], [5, 0]); h.BS(0); h.H(5, 0); h.po('3BD*6', ...u0()); }
  const kq = tab('DIMSTYLE').p.find(q => hx(q, 105) === kotSt), kh = (...a) => a.map(k => K(kq, k));
  h.po('TV TV BD*9 B*6 BS*3 BD*9 B BS B*4 BS*3 BS*11 B B BS*4 B BS', '', '', hlav('$DIMSCALE', K(kq, 40)), ...kh(41, 42, 43, 44, 45, 46, 47, 48, 71, 72, 73, 74, 75, 76, 77, 78, 79, 140, 141, 142, 143, 144, 145, 146, 147, 148, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 288, 289)); od([5, hx(kq, 340) || pismo], [5, 0], [5, 0], [5, 0], [5, 0]); h.BS(-2); h.BS(-2);
  for (const n of ['BLOCK_RECORD', 'LAYER', 'STYLE', 'LTYPE', 'VIEW', 'UCS', 'VPORT', 'APPID', 'DIMSTYLE', 'VX']) h.H(3, tab(n).h); od([5, hSk], [5, hMl], [3, hKor]); h.po('BS BS TV TV', 1, 70, '', ''); od([5, hList], [5, hNast], [5, hTisk]);
  h.BL(29 | (hlav('$LWDISPLAY', 0) ? 0 : 0x200) | 0x800 | 0x2000); h.po('BS BS TV TV', jednotky, 0, '', ''); od([5, ps], [5, ms], [5, byl], [5, byb], [5, cont]); h.po('BS*4', 0, 0, 0, 0);
  const tr = new Proud(); [['AcDbDictionaryWithDefault', 'ACDBDICTIONARYWDFLT'], ['AcDbPlaceHolder', 'ACDBPLACEHOLDER'], ['AcDbLayout', 'LAYOUT'], ...(masky ? [['AcDbWipeout', 'WIPEOUT'], ['AcDbWipeoutVariables', 'WIPEOUTVARIABLES'], ['AcDbDictionaryVar', 'DICTIONARYVAR']] : [])].forEach(([a, b], i) => tr.po('BS BS TV TV TV B BS', 500 + i, /^WIPE/.test(b) ? 127 : 0, /^WIPE/.test(b) ? 'WipeOut' : 'ObjectDBX Classes', a, b, 0, b === 'WIPEOUT' ? 498 : 499));

  const soubor = [], misto = {}, dej = (j, b) => { misto[j] = [soubor.length, b.length]; for (const x of b) soubor.push(x); }, volne = new Proud(), sablona = new Proud(), pomoc = new Proud();
  pomoc.po('RC*3 RS RS RL RL RS RS RL RS*12 RL*5 RL*4 RL RL RS RS RL*8', 0xFF, 0x77, 1, 23, 0, 1, -1, 1, 0, 0, 23, 0, 23, 0, 5, 0x893, 5, 0x893, 0, 1, 0, 0, 0, 0, 0, 0, 0, dny, ms1, dny, ms1, volny + 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0);
  for (let i = 0; i < 0x19 + 6 * 9 + 2 + 16; i++) soubor.push(0);
  dej(5, pomoc.b); dej('nahled', [...sest('1F256D07D43628289D57CA3F9D44102B'), 1, 0, 0, 0, 0, ...sest('E0DA92F82BC9D7D762A835C062BBEFD4')]);
  dej(0, sekce(sest('CF7B1F23FDDE38A95F7C68B84E6D335F'), sest('3084E0DC0221C756A0839747B192CCA0'), h)); dej(1, sekce(sest('8DA1C4B8C4A9F8C5C0DCF45FE7CFB68A'), sest('725E3B473B56073A3F230BA018304975'), tr));
  const zacO = soubor.length, kde = []; for (const x of mapa) { const b = [], n = x.b.length; if (n < 0x8000) b.push(n & 255, n >> 8); else b.push(n & 255, n >> 8 & 127 | 128, n >> 15 & 255, n >> 23 & 255); for (const y of x.b) b.push(y); const k = crc(b); kde.push([x.h, soubor.length]); for (const y of b) soubor.push(y); soubor.push(k & 255, k >> 8); }
  kde.sort((a, b) => a[0] - b[0]); kde.forEach((q, i) => { if (!q[0] || i && kde[i - 1][0] === q[0]) throw new Error('DWG: dva objekty mají stejné číslo ' + q[0].toString(16)); });
  const M = []; { let u = null, ph = 0, pk = 0; const zavri = () => { const n = u.length + 2, b = [n >> 8, n & 255, ...u], k = crc(b); M.push(...b, k >> 8, k & 255); }; const mc = (v, zn) => { const o = [], z = v < 0; v = Math.abs(v); while (v >= (zn ? 64 : 128)) { o.push(v & 127 | 128); v = Math.floor(v / 128); } o.push(v | (z ? 64 : 0)); return o; };
    for (const [a, k] of kde) { let b = u && [...mc(a - ph), ...mc(k - pk, true)]; if (!u || u.length + 2 + b.length > 2032) { if (u) zavri(); u = []; b = [...mc(a), ...mc(k, true)]; } u.push(...b); ph = a; pk = k; } if (u) zavri(); u = []; zavri(); }
  dej(2, M); volne.po('RL*5 RC RL*8', 0, kde.length, dny, ms1, zacO, 4, 50, 0, 100, 0, 512, 0, -1, 0); dej(3, volne.b); sablona.po('RS RS', 0, hlav('$MEASUREMENT', 1)); dej(4, sablona.b);
  const z = new Proud(); for (const x of 'AC1015') z.RC(x.charCodeAt(0)); z.po('RC*7 RL RC RC RS RL', 0, 0, 0, 0, 0, 15, 1, misto.nahled[0], 0x1B, 0x19, 28, 6); for (let i = 0; i < 6; i++) z.po('RC RL RL', i, ...misto[i]); z.RS(crc(z.b)); sest('95A04E2899821AE55E41E05F9D3A4D00').forEach(x => z.RC(x)); z.b.forEach((x, i) => { soubor[i] = x; });
  const data = Uint8Array.from(soubor); return volby && volby.info ? { data, jmena: { BLOCK_RECORD: prejmenovane, ...jineJm }, ztraty: [...ztraty] } : data;
};
// ── kontrola po zápisu ── Hotový DWG se přečte a porovná s výkresem: prvky, kóty, hladiny, bloky, písma, typy čar i listy. Při rozdílu soubor nevznikne.
const JINAK = new Set(['z', 'zr', 'hnd', 'zm', 'h', 'puv', 'hStyl', 'id', 'blok', 'blokKoty', 'jmPuv', 'hLayout', 'vlastni', 'poradi', '_']); // čísla a místa v souboru, ne obsah
const rozdil = (x, y, kde, jm) => { // první rozdíl jako text, nebo null
  if (x instanceof Set) x = [...x].sort(); if (y instanceof Set) y = [...y].sort(); if (x === y || x === undefined && y === undefined) return null;
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) <= Math.max(1e-6, 1e-12 * Math.abs(x)) ? null : `${kde}: ${x} × ${y}`;
  if (x && y && typeof x === 'object' && typeof y === 'object') { if (Array.isArray(x) && x.length !== y.length) return `${kde}: ${x.length} × ${y.length}`; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { if (JINAK.has(k) && !(k === 'h' && x.t === 'vyrez')) continue; const q = k === 'barva' && typeof x[k] === 'string' ? OS.nejblizsiACI(x[k]) : k === 'nazev' && x.t === 'blok' ? jm.BLOCK_RECORD.get(x[k]) ?? x[k] : k === 'hl' ? jm.LAYER.get(x[k]) ?? x[k] : k === 'typ' ? jm.LTYPE.get(x[k]) ?? x[k] : k === 'zmraz' && x[k] instanceof Set ? [...x[k]].map(h => jm.LAYER.get(h) ?? h).sort() : x[k], r = rozdil(q, y[k], kde + ' ' + k, jm); if (r) return r; } return null; }
  return `${kde}: ${x} × ${y}`; };
const porovnejDwg = (p, w, jm) => {
  if (p.jednotka !== w.jednotka) return 'jednotka výkresu'; if (Math.abs(p.ltscale - w.ltscale) > 1e-9 || !p.psltscale !== !w.psltscale) return 'měřítko typů čar'; if (Math.abs((p.meritko || 0) - (w.meritko || 0)) > 1e-9 * (p.meritko || 1)) return `měřítko výkresu ${p.meritko} × ${w.meritko}`; if (p.listy.length !== w.listy.length) return `počet listů ${p.listy.length} × ${w.listy.length}`;
  for (const l of p.listy) { const q = w.listy.find(x => x.nazev === l.nazev && !x.model === !l.model); if (!q) return 'list ' + l.nazev; if (!l.model && (Math.abs(l.w - q.w) > 1e-6 || Math.abs(l.h - q.h) > 1e-6)) return 'rozměr listu ' + l.nazev; if (l.prvky.length !== q.prvky.length) return `počet prvků v listu ${l.nazev}: ${l.prvky.length} × ${q.prvky.length}`; for (let i = 0; i < l.prvky.length; i++) { const r = rozdil(l.prvky[i], q.prvky[i], `${l.nazev}, prvek ${i + 1} (${l.prvky[i].t})`, jm); if (r) return r; } }
  for (const [n, j] of [['hladiny', 'hladina'], ['typy', 'typ čáry'], ['styly', 'písmo'], ['kotStyly', 'kótovací styl'], ['bloky', 'blok']]) { if (p[n].size !== w[n].size) return `${j}: počet ${p[n].size} × ${w[n].size}`; for (const [k, x] of p[n]) { const mn = { bloky: 'BLOCK_RECORD', hladiny: 'LAYER', typy: 'LTYPE' }[n], k2 = mn ? jm[mn].get(k) ?? k : n === 'styly' && !x.nazev ? [...w.styly.keys()].find(q => !w.styly.get(q).nazev) : k; if (!w[n].has(k2)) return `${j} „${k}“ chybí`; const r = rozdil(mn || !x.nazev ? { ...x, nazev: '' } : x, mn || !x.nazev ? { ...w[n].get(k2), nazev: '' } : w[n].get(k2), `${j} ${k}`, jm); if (r) return r; } }
  return null; };
// Výkres → { data, ztraty: [[co, kolikrát]] }. Když něco nejde uložit nebo kontrola nesedí, vyhodí chybu.
const dwgSKontrolou = v => {
  const text = OS.zapis(v), { data, jmena, ztraty } = dxfNaDwg(text, { info: true }), z = OS.dwgNaDxf(data, { info: true }), p = OS.cti(text), pr = Object.keys(z.preskoceno);
  if (z.chyby || pr.length) throw new Error('Kontrola DWG po zápisu nesedí: ' + (pr.join(', ') || 'chyba čtení') + '.');
  const r = porovnejDwg(p, OS.cti(z.dxf), jmena); if (r) throw new Error('Kontrola DWG po zápisu nesedí: ' + r + '.');
  const cizi = Object.entries(p.preskoceno); if (cizi.length) throw new Error('DWG zatím neumí uložit: ' + cizi.map(q => q[0]).join(', ') + '.'); return { data, ztraty };
};
Object.assign(OS, { dxfNaDwg, dwgSKontrolou, porovnejDwg, DWG_ULOZENI: false }); // DWG_ULOZENI: tlačítko se zapne, až soubor ověří dva cizí CADy
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
