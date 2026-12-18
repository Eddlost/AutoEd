// Připomínky pro agenta: blok s číslem ve výkresu. Text, stav a odpověď nese v atributech, takže je přečte program i jiný CAD.
// Hladina Připomínky se netiskne.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./jadro.js') : root.OS, N = 'OS-PRIPOMINKA', HL = 'Připomínky', Z0 = { hl: '0', barva: 0 };
const DRUHY = { vykres: 'K výkresu', aplikace: 'K aplikaci' }, STAVY = { nova: 'rozepsaná', predano: 'předaná', hotovo: 'hotová', dotaz: 'agent se ptá' }, BARVY = { nova: 30, predano: 4, hotovo: 3, dotaz: 6 };
const pripominka = e => { if (!e || e.t !== 'blok' || e.nazev !== N) return null; const h = Object.fromEntries((e.at || []).map(a => [a.tag, a.s])), o = (h.OBLAST || '').split(';').map(Number); return { cislo: +h.CISLO, text: h.TEXT || '', stav: h.STAV || 'nova', odpoved: h.ODPOVED || '', stopa: h.STOPA || '', druh: h.DRUH === 'aplikace' ? 'aplikace' : 'vykres', oblast: o.length === 4 && o.every(isFinite) ? o : null }; };
const vytvorPripominku = (v, o, p, k, styl) => { // k = jednotek výkresu na 1 mm papíru
  if (!v.hladiny.has(HL)) v.hladiny.set(HL, { nazev: HL, barva: 30, tl: .35, typ: 'Continuous', vid: true, zamek: false, tisk: false, zm: true });
  const pole = [['CISLO', String(o.cislo), 'Číslo'], ['TEXT', o.text, 'Připomínka'], ['STAV', o.stav || 'nova', 'Stav'], ['ODPOVED', o.odpoved || '', 'Odpověď agenta'], ['OBLAST', o.oblast ? o.oblast.map(q => +q.toFixed(3)).join(';') : '', 'Oblast'], ['DRUH', o.druh || 'vykres', 'K čemu patří'], ...(o.stopa ? [['STOPA', o.stopa, 'Poslední klávesy']] : [])], t = (tag, s, i) => ({ t: 'text', tag, s: String(s).replace(/\s*\n\s*/g, ' / '), v: 3, uhel: 0, zar: 1, svis: 2, styl, ...Z0, tl: -2, p: [0, 7], ...(i ? { skryty: true } : {}) });
  if (!v.bloky.has(N)) v.bloky.set(N, { nazev: N, baze: [0, 0], prvky: [{ t: 'kruh', s: [0, 7], r: 4, ...Z0, tl: .35 }, { t: 'cara', b: [[0, 3], [0, 0]], uz: false, ...Z0, tl: .35 }, ...pole.map(([tag, , vyzva], i) => ({ ...t(tag, '', i), sablona: true, vyzva }))] });
  return { t: 'blok', nazev: N, ...(o.stav === 'hotovo' ? { skryty: true } : {}), hl: HL, barva: BARVY[o.stav || 'nova'], p: [p[0], p[1]], sx: k, sy: k, uhel: 0, at: pole.map(([tag, s], i) => ({ ...t(tag, s, i), p: [p[0], p[1] + 7 * k], v: 3 * k })) };
};
const upravPripominku = (v, e, zm) => vytvorPripominku(v, { ...pripominka(e), ...zm }, e.p, e.sx, (e.at[0] || {}).styl);
const vsechnyPripominky = v => v.listy.flatMap(l => l.prvky.filter(pripominka).map(e => ({ l, e, ...pripominka(e) }))).sort((a, b) => a.cislo - b.cislo);
const cti = OS.cti; OS.cti = t => { const v = cti(t); for (const q of vsechnyPripominky(v)) if (q.stav === 'hotovo') q.e.skryty = true; return v; }; // zapracované připomínky se ve výkresu nekreslí, zůstanou jen v seznamu
Object.assign(OS, { DRUHY_PRIPOMINEK: DRUHY, STAVY_PRIPOMINEK: STAVY, pripominka, vytvorPripominku, upravPripominku, vsechnyPripominky });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
