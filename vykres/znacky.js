// Výšková kóta (VK) a osa se značkou (OS) jako jeden prvek: blok s atributem. Druh a rozměry nese název bloku, takže přežijí uložení do DXF.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? (require('./otvory.js'), require('./jadro.js')) : root.OS, { abs, atan2, cos, hypot, sin, PI } = Math, { preved } = OS;
const Z = { hl: '0', barva: 0, tl: -2, typ: 'Continuous' }, SPOLECNE = ['barva', 'tl', 'typ', 'mt'], vzhled = (e, n) => { for (const k of SPOLECNE) if (e[k] !== undefined) n[k] = e[k]; return n; };

// ── výšková kóta: definice je v milimetrech papíru, velikost ve výkresu dává měřítko bloku k ──
const DRUHY = { rez: 'řez', pudorys: 'půdorys' }, NAZEV = { rez: 'OS-VYSKA-REZ', pudorys: 'OS-VYSKA-PUDORYS' }, TEXT = { rez: [2.2, 3.2], pudorys: [2.2, .8] }; // TEXT = levý dolní roh výšky od bodu kóty
const vyrez = a0 => [[0, 0], ...Array.from({ length: 9 }, (_, i) => [1.5 * cos(a0 + i * PI / 16), 1.5 * sin(a0 + i * PI / 16)]), [0, 0]];
const kresbaVysky = druh => druh === 'pudorys'
  ? [{ t: 'kruh', s: [0, 0], r: 1.5, ...Z }, ...[0, PI].map(a => ({ t: 'srafa', hr: [vyrez(a)], vzor: 'SOLID', rady: [], ...Z })), { t: 'cara', b: [[-2.2, 0], [14, 0]], uz: false, ...Z }, { t: 'cara', b: [[0, -2.2], [0, 2.2]], uz: false, ...Z }] // terčík se dvěma plnými čtvrtinami, střed je v bodě
  : [{ t: 'cara', b: [[-1.8, 2.4], [0, 0], [1.8, 2.4]], uz: true, ...Z }, { t: 'cara', b: [[-1.8, 2.4], [14, 2.4]], uz: false, ...Z }]; // trojúhelník špičkou na úrovni
const nahledVysky = (druh, p, k) => kresbaVysky(druh).map(q => { const n = preved(q, [k, 0, 0, k, p[0], p[1]]); delete n.barva; delete n.tl; return n; }); // volné prvky, výkres se při pohybu myši nemění
const mistoVysky = (druh, p, k) => [p[0] + TEXT[druh][0] * k, p[1] + TEXT[druh][1] * k];
const vytvorVysku = (v, druh, p, k, s, hl, styl, u = 0, zrc = false) => {
  const n = NAZEV[druh], at = { t: 'text', tag: 'VYSKA', p: TEXT[druh], v: 2.5, s: String(s), uhel: 0, zar: 0, svis: 0, styl, hl: '0', barva: 0, tl: -2 };
  if (!v.bloky.has(n)) v.bloky.set(n, { nazev: n, baze: [0, 0], prvky: [...kresbaVysky(druh), { ...at, p: [...at.p], s: '', styl: 'Standard', sablona: true, vyzva: 'Výška' }] });
  const c = cos(u) * k, q = sin(u) * k, z = zrc ? -1 : 1; return preved({ t: 'blok', nazev: n, hl, p: [0, 0], sx: 1, sy: 1, uhel: 0, at: [at] }, [c, q, -q * z, c * z, p[0], p[1]]);
};
const vyska = e => { const druh = e && e.t === 'blok' && Object.keys(NAZEV).find(d => NAZEV[d] === e.nazev), a = druh && (e.at || []).find(t => t.tag === 'VYSKA'); return druh ? { druh, k: abs(e.sx), s: a ? a.s : '' } : null; }; // k = jednotek výkresu na 1 mm papíru
const upravVysku = (v, e, zm) => { const o = { ...vyska(e), ...zm }; return vzhled(e, vytvorVysku(v, o.druh, e.p, o.k, o.s, e.hl, ((e.at || [])[0] || {}).styl || 'Standard', e.uhel, e.sy < 0)); };

// ── osa: délka a měřítko jsou v názvu bloku, čára je ve skutečné délce, aby čerchování drželo krok s ostatními čarami. Počátek je v prvním bodě osy ──
const cis = x => String(+x.toFixed(4)), nazevOsy = (l, m) => `OS-OSA-${cis(l)}-M${cis(m)}`; // obojí v mm
const vytvorOsu = (v, a, b, ozn, k, hl, styl) => {
  const N = v.naMm(), l = hypot(b[0] - a[0], b[1] - a[1]), u = atan2(b[1] - a[1], b[0] - a[0]), n = nazevOsy(l * N, k * N), [c, r, t] = OS.osa(v, [0, 0], [l, 0], ozn, k, '0', styl), at = { ...t, tag: 'OZN', barva: 0, tl: -2 };
  if (!v.bloky.has(n)) v.bloky.set(n, { nazev: n, baze: [0, 0], prvky: [{ ...c, barva: 0, tl: -2 }, { ...r, barva: 0, tl: -2 }, { ...at, p: [...at.p], s: '', styl: 'Standard', sablona: true, vyzva: 'Označení osy' }] });
  return { t: 'blok', nazev: n, hl, p: [a[0], a[1]], sx: 1, sy: 1, uhel: u, at: [{ ...at, p: [a[0] - cos(u) * 12 * k, a[1] - sin(u) * 12 * k] }] }; // označení se čte vždy vodorovně
};
const osaBlok = (v, e) => { const m = e && e.t === 'blok' && /^OS-OSA-([\d.]+)-M([\d.]+)$/.exec(e.nazev); if (!m) return null; const l = +m[1] * abs(e.sx) / v.naMm(), a = (e.at || []).find(t => t.tag === 'OZN'); return { a: [e.p[0], e.p[1]], b: [e.p[0] + cos(e.uhel) * l, e.p[1] + sin(e.uhel) * l], k: +m[2] / v.naMm(), s: a ? a.s : '' }; };
const upravOsu = (v, e, zm) => { const o = { ...osaBlok(v, e), ...zm }; return hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) * v.naMm() < .01 ? e : vzhled(e, vytvorOsu(v, o.a, o.b, o.s, o.k, e.hl, ((e.at || [])[0] || {}).styl || 'Standard')); };
const uchopyOsy = (v, e) => { const o = osaBlok(v, e), s = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2], u = ['a', 'b'].map(k => Object.assign([o[k], p => upravOsu(v, e, { [k]: [p[0], p[1]] }), 'značka'], { kotva: o[k === 'a' ? 'b' : 'a'] })); return [...u, [s, p => preved(e, [1, 0, 0, 1, p[0] - s[0], p[1] - s[1]]), 'posun']]; };

const jeZnacka = e => !!(e && e.t === 'blok' && /^OS-(VYSKA|OSA)-/.test(e.nazev));
const srovnejZnacku = (v, e) => osaBlok(v, e) ? upravOsu(v, e, {}) : e; // po otočení, zrcadlení a změně velikosti: značka osy drží velikost na papíře a čte se vodorovně
const znackaNaMeritko = (v, e, k, f) => { const o = vyska(e) || osaBlok(v, e); return !o || abs(Math.log(o.k / k)) > .05 ? null : vyska(e) ? upravVysku(v, e, { k: o.k * f }) : upravOsu(v, e, { k: o.k * f }); }; // k = jednotek na 1 mm papíru ve starém měřítku, f = poměr nového a starého
const oznaceniOs = prvky => prvky.flatMap(e => e.hl !== 'Osy' && !(e.t === 'blok' && /^OS-OSA-/.test(e.nazev)) ? [] : e.t === 'text' ? [e.s] : e.t === 'blok' ? (e.at || []).map(t => t.s) : []).map(s => String(s).trim()); // volné texty ze starých výkresů i atributy bloků
Object.assign(OS, { DRUHY_VYSKY: DRUHY, nahledVysky, mistoVysky, vytvorVysku, vyska, upravVysku, vytvorOsu, osaBlok, upravOsu, uchopyOsy, jeZnacka, srovnejZnacku, znackaNaMeritko, oznaceniOs });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
