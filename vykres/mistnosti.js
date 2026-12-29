// Plochy navázané na stěny. Místnost je blok, který o stěnách neví, a plocha může být i obyčejný text. Proto se při každé změně výkresu
// podíváme, jestli se hnula stěna u strany místnosti. Když je vazba jistá, místnost se přepočítá, jinak dostane varování a nic se nepřepíše.
// Tabulka místností se obnoví ve stejném kroku. Volá se z Vykres.zmen před kótami, pouhé otevření výkresu nic nezmění.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./koty.js') : root.OS, { vzd } = OS, { abs, max, min, cos, sin } = Math;
const { bokem, hrany, dvojice, jeZnacka, zalozZnacky, znacka, konce, textZnacky } = OS.kontrola;
const DUVODY = {
  rucne: 'Plocha v popisu je napsaná ručně a stěna u místnosti se změnila.', text: 'Plocha je obyčejný text a stěna kolem ní se změnila.', smazano: 'Stěna u místnosti je smazaná.', tvar: 'Stěna u místnosti má jiný tvar, novou plochu nejde určit.',
  nejasne: 'U strany místnosti je víc čar a změnily se jen některé.', volna: 'Strana místnosti neleží přesně na stěně, která se změnila.', prohozeni: 'Stěna se posunula až za protější stranu místnosti.', uvnitr: 'Místností teď prochází stěna.', zamek: 'Hladina místnosti je zamčená.'
};
const T = 1, PLOCHA = /\d\s*m\s?[²2](?![\w²])/, NESTENA = /vybav|nábyt|zařiz|zaříz|zti|sanit|kót|text|popis|rozpis|legend|tabulk|^os[ay]?$/i; // T = tolerance v mm
const plochaS = o => OS.cislo(o.w * o.h / 1e6, 2) + ' m²', atr = (e, tag) => (e.at || []).find(a => a.tag === tag);
const useky = (v, e) => bokem(e) || e.t === 'blok' ? [] : hrany(v.rozloz(e)).flatMap((g, i) => g.b.slice(0, g.uz ? undefined : -1).map((a, j) => ({ i, j, a, b: g.b[(j + 1) % g.b.length], n: g.b.length }))).filter(u => u.a !== u.b);
const stejnyTvar = (A, B) => A.length === B.length && A.every((u, k) => u.n === B[k].n && u.i === B[k].i);
// ── délky na straně místnosti: seznam úseků [od, do] ──
const spoj = s => s.filter(q => q[1] - q[0] > T).sort((a, b) => a[0] - b[0]).reduce((r, q) => { const p = r[r.length - 1]; if (p && q[0] <= p[1] + T) p[1] = max(p[1], q[1]); else r.push([...q]); return r; }, []), delka = s => spoj(s).reduce((n, q) => n + q[1] - q[0], 0);
const bez = (A, B) => { let r = spoj(A); for (const [x, y] of spoj(B)) r = r.flatMap(([p, q]) => [[p, min(q, x)], [max(p, y), q]].filter(w => w[1] - w[0] > T)); return r; };
// Strany v souřadnicích místnosti (mm): osa, poloha, délka
const strany = ([x0, y0, x1, y1]) => [[0, x0, y0, y1], [0, x1, y0, y1], [1, y0, x0, x1], [1, y1, x0, x1]];
const naStrane = (u, [os, kde, od, po], vule = T) => abs(u.a[os] - kde) <= vule && abs(u.b[os] - kde) <= vule && abs(u.a[os] - u.b[os]) <= T ? [max(od, min(u.a[1 - os], u.b[1 - os])), min(po, max(u.a[1 - os], u.b[1 - os]))] : [0, 0];
const mistni = (v, e) => { const k = v.naMm(), c = cos(e.uhel), s = sin(e.uhel); return u => ({ ...u, a: [((u.a[0] - e.p[0]) * c + (u.a[1] - e.p[1]) * s) * k, (-(u.a[0] - e.p[0]) * s + (u.a[1] - e.p[1]) * c) * k], b: [((u.b[0] - e.p[0]) * c + (u.b[1] - e.p[1]) * s) * k, (-(u.b[0] - e.p[0]) * s + (u.b[1] - e.p[1]) * c) * k] }); };
const uvnitr = (u, r) => { let t0 = 0, t1 = 1; for (const i of [0, 1]) { const d = u.b[i] - u.a[i], lo = r[i] + 2 * T, hi = r[i + 2] - 2 * T; if (abs(d) < 1e-9) { if (u.a[i] <= lo || u.a[i] >= hi) return false; } else { const p = (lo - u.a[i]) / d, q = (hi - u.a[i]) / d; t0 = max(t0, min(p, q)); t1 = min(t1, max(p, q)); } } return (t1 - t0) * vzd(u.a, u.b) > T; }; // prochází úsek vnitřkem místnosti?
const u4 = (v, e) => { const r = OS.ramMistnosti(v, e); return [[r[0], r[1]], [r[2], r[3]]]; };
const blizko = (v, r, m) => e => { const o = v.rozloz(e).o; return o[0] <= r[2] + m && o[2] >= r[0] - m && o[1] <= r[3] + m && o[3] >= r[1] - m; };
const opora = (v, e, prvky) => { const o = OS.mistnost(e), f = mistni(v, e), S = strany([0, 0, o.w, o.h]), u = prvky.filter(blizko(v, OS.ramMistnosti(v, e), 2 / v.naMm())).flatMap(x => useky(v, x)).map(f); return S.map(s => delka(u.map(q => naStrane(q, s))) / (s[3] - s[2])); }; // jaká část každé strany leží na stěně

// Co se stalo s místností: { r: nový obdélník } | { duvod } | null = beze změny
const zmenaMistnosti = (v, e, { zmen, pryc, nove, stoji }) => {
  const o = OS.mistnost(e), r0 = [0, 0, o.w, o.h], f = mistni(v, e), ram = OS.ramMistnosti(v, e), bl = blizko(v, ram, 202 / v.naMm()), zm = zmen.filter(([a, b]) => bl(a) || bl(b)), py = pryc.filter(bl), nv = nove.filter(bl); if (!zm.length && !py.length && !nv.length) return null;
  const st = stoji.filter(bl).map(x => ({ x, u: useky(v, x).map(f) })), pary = zm.map(([x, n]) => { const A = useky(v, x).map(f), B = useky(v, n).map(f); return { x, n, A, B, tvar: !stejnyTvar(A, B) }; }), smaz = py.map(x => ({ x, A: useky(v, x).map(f), B: [], tvar: true })), nova = nv.map(x => ({ x, u: useky(v, x).map(f) }));
  const r = [...r0], kam = [0, 2, 1, 3], hladiny = new Set(); let zmeneno = false;
  for (const [k, s] of strany(r0).entries()) {
    const [os, kde, od, po] = s, L = po - od, M = [], S = [...st, ...nova, ...pary.filter(p => p.tvar).map(p => ({ x: p.n, u: p.B }))].flatMap(q => q.u.map(u => naStrane(u, s))).filter(q => q[1] - q[0] > T); let vedle = false;
    for (const q of [...st, ...pary.map(p => ({ x: p.x, u: p.A })), ...smaz.map(p => ({ x: p.x, u: p.A }))]) if (q.u.some(u => delka([naStrane(u, s)]) > T)) hladiny.add(q.x.hl);
    for (const p of [...pary, ...smaz]) p.A.forEach((u, i) => {
      const w = naStrane(u, s), n = !p.tvar && p.B[i], posun = n ? n.a[os] - u.a[os] : 0, sikmo = n && abs(n.a[os] - u.a[os] - n.b[os] + u.b[os]) > .01;
      if (w[1] - w[0] <= T) { if (n && (abs(posun) > .01 || sikmo) && delka([naStrane(u, s, 200)]) > L / 2) vedle = true; return; }
      if (n && !sikmo && abs(posun) <= .01) S.push(naStrane(n, s)); else M.push({ w, posun, neni: !n || sikmo, smazano: !p.B.length }); });
    if (!M.length) { if (vedle && delka(S) < L / 2) return { duvod: 'volna' }; continue; }
    const m = M.map(q => q.w), pryde = bez(m, S), jisty = M.filter(q => !q.neni);
    if (jisty.length) {
      if (!pryde.length && delka(m) < L / 2) continue; // hnula se jen skříň nebo konec příčky, stěna za ní stojí
      if (delka(S) > T || delka(m) < L / 2 || jisty.length < M.length || jisty.some(q => abs(q.posun - jisty[0].posun) > .01)) return { duvod: jisty.length < M.length && delka(S) <= T ? 'tvar' : 'nejasne' };
      r[kam[k]] += jisty[0].posun; zmeneno = true; continue; }
    if (!pryde.length) continue; if (delka(S) <= T) return { duvod: M.every(q => q.smazano) ? 'smazano' : 'tvar' };
    // ve stěně je mezera: otvor nevadí, výklenek nebo pilíř ano. Pozná se podle nové čáry rovnoběžné s mezerou.
    const stare = [...pary, ...smaz].flatMap(p => p.A), jina = [...nova.flatMap(q => q.u), ...pary.flatMap(p => p.B)].filter(u => abs(u.a[os] - u.b[os]) <= T && abs(u.a[os] - kde) > T && abs(u.a[os] - kde) < 1500 && !stare.some(q => abs(q.a[os] - u.a[os]) <= T && abs(q.b[os] - u.a[os]) <= T));
    if (jina.some(u => pryde.some(q => min(q[1], max(u.a[1 - os], u.b[1 - os])) - max(q[0], min(u.a[1 - os], u.b[1 - os])) > T))) return { duvod: 'tvar' };
  }
  if (r[2] - r[0] < 100 || r[3] - r[1] < 100) return { duvod: 'prohozeni' };
  // nesmí místností procházet stěna, která jí dřív neprocházela. Stěna = čára na stejné hladině jako stěny kolem místnosti.
  const vRoste = zmeneno && (r[0] < 0 || r[1] < 0 || r[2] > o.w || r[3] > o.h), okraj = vRoste ? stoji.filter(blizko(v, OS.ram([[ram[0], ram[1]], [ram[2], ram[3]], ...[[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]].map(q => naVykres(v, e, q))]), 0)).map(x => ({ x, u: useky(v, x).map(f) })) : [];
  if (pary.some(p => hladiny.has(p.n.hl) && !p.A.some(u => uvnitr(u, r0)) && p.B.some(u => uvnitr(u, r))) || okraj.some(q => hladiny.has(q.x.hl) && !q.u.some(u => uvnitr(u, r0)) && q.u.some(u => uvnitr(u, r)))) return { duvod: 'uvnitr' };
  return zmeneno ? { r } : null;
};
const naVykres = (v, e, [x, y]) => { const k = v.naMm(), c = cos(e.uhel), s = sin(e.uhel); return [e.p[0] + (c * x - s * y) / k, e.p[1] + (s * x + c * y) / k]; };

// ── plocha napsaná jako text (z jiného programu nebo ručně) ──
const popisekPlochy = e => e.t === 'text' ? !e.sablona && !e.skryty && PLOCHA.test(e.s) : e.t === 'blok' && !bokem(e) && !/^OS[-_]/.test(e.nazev) && (e.at || []).some(a => !a.skryty && PLOCHA.test(a.s));
const stredPopisku = (v, e) => { if (e.t === 'blok') return e.at.find(a => PLOCHA.test(a.s)).p; const o = v.rozloz(e).o; return o[0] <= o[2] ? [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2] : e.p; };
const znakyPopisku = e => e.t === 'blok' ? (e.at || []).map(a => a.s).join('\n') : e.s;
const odCary = (q, u) => { const l = vzd(u.a, u.b); return l ? abs((u.b[0] - u.a[0]) * (q[1] - u.a[1]) - (u.b[1] - u.a[1]) * (q[0] - u.a[0])) / l : vzd(q, u.a); };
const kriz = (p, q, u) => { const s = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return s(p, q, u.a) * s(p, q, u.b) < 0 && s(u.a, u.b, p) * s(u.a, u.b, q) < 0; };
const stenove = (v, e, m) => NESTENA.test(e.hl) ? [] : useky(v, e).filter(u => vzd(u.a, u.b) > m / v.naMm());
// Hnula se čára, na kterou je z popisku vidět, a popisek je uvnitř obrysu?
const zmenaPopisku = (v, e, novy, { zmen, pryc, nove }, pred) => {
  const k = v.naMm(), q = stredPopisku(v, e), q0 = e.p, n = novy.p, D = 15000 / k, bl = blizko(v, [q[0], q[1], q[0], q[1]], D), hnute = [], po = [...nove, ...zmen.map(z => z[1])];
  for (const [x, y] of [...zmen, ...pryc.map(x => [x, null])]) { if (!bl(x)) continue; const A = stenove(v, x, 800); if (!A.length) continue; const V = useky(v, x), B = y ? useky(v, y) : [], tvar = stejnyTvar(V, B);
    for (const u of A) { const w = tvar && B.find(b => b.i === u.i && b.j === u.j); if (w ? abs(odCary(q0, u) - odCary(n, w)) * k > T : !po.some(z => useky(v, z).some(b => odCary(u.a, b) * k <= T && odCary(u.b, b) * k <= T && abs(odCary(q0, u) - odCary(n, b)) * k <= T))) hnute.push(u); } }
  if (!hnute.length) return false; const zdi = pred.filter(bl).flatMap(x => stenove(v, x, 1000));
  if (![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, y]) => { const d = [q[0] + x * D + D * 1.3e-5, q[1] + y * D + D * 1.7e-5]; return zdi.some(u => kriz(q, d, u)); })) return false; // popisek mimo půdorys, třeba v tabulce
  return hnute.some(u => [.1, .3, .5, .7, .9].some(t => { const c = [u.a[0] + (u.b[0] - u.a[0]) * t, u.a[1] + (u.b[1] - u.a[1]) * t], z = [q[0] + (c[0] - q[0]) * .9999, q[1] + (c[1] - q[1]) * .9999]; return !zdi.some(w => !(w.a === u.a && w.b === u.b) && kriz(q, z, w)); }));
};

// ── varování ──
const konceP = (v, e) => OS.mistnost(e) ? u4(v, e) : popisekPlochy(e) ? [e.p, e.p] : null;
const patri = (v, z, e) => { const k = konce(z), q = k && konceP(v, e), t = 1 / v.naMm(); return !!q && vzd(k[0], q[0]) < t && vzd(k[1], q[1]) < t; };
const plosna = z => jeZnacka(z) && Object.values(DUVODY).includes(textZnacky(z));
const vytvorZnacku = (v, e, duvod) => { const o = OS.mistnost(e), a = o ? atr(e, 'PLOCHA') || { p: e.p, v: 2 * o.m / v.naMm(), s: '' } : e.t === 'blok' ? e.at.find(q => PLOCHA.test(q.s)) : e, k = o ? o.m / v.naMm() : a.v / 2.5, r = v.rozloz({ ...a, _: undefined, hl: '0' }).o, x = r[0] <= r[2] ? r[2] : a.p[0], y = r[0] <= r[2] ? (r[1] + r[3]) / 2 : a.p[1], [A, B] = konceP(v, e); return znacka([x + 4.5 * k, y - 2.6 * k], k, duvod, A, B, a.styl); };
const varovaniMistnosti = (v, prvky, e) => { if (!konceP(v, e)) return null; const z = prvky.find(q => plosna(q) && patri(v, q, e)); return z ? { znacka: z, duvod: textZnacky(z) } : null; };
const vsechnaVarovaniMistnosti = v => v.listy.flatMap(l => { const z = l.prvky.filter(plosna); return z.map(q => ({ l, znacka: q, duvod: textZnacky(q), prvek: l.prvky.find(e => patri(v, q, e)) })); }).filter(q => q.prvek);

// ── přepočet ── Vrátí { po, navic: stará → nová místnost, zaklad } nebo null. Co se stalo, připíše do v.mistnosti = { zmenene: [[stará, nová]], pozor: [{ prvek, duvod, list }], tabulky: [[stará, nová]] }.
const navazMistnosti = (v, list, pred, smaz, pridej, po) => {
  const znacky = pred.filter(plosna); if (!smaz.length || !znacky.length && !po.some(e => OS.mistnost(e) || popisekPlochy(e))) return null;
  const dv = dvojice(smaz, pridej), zpet = new Map([...dv].map(([a, b]) => [b, a])), noveS = new Set(pridej), stena = e => e.t !== 'blok' && !bokem(e), z = { zmen: [...dv].filter(([e]) => stena(e)), pryc: smaz.filter(e => !dv.has(e) && stena(e)), nove: pridej.filter(e => !zpet.has(e) && stena(e)), stoji: po.filter(e => !noveS.has(e) && stena(e)) };
  const info = v.mistnosti || (v.mistnosti = { zmenene: [], pozor: [], tabulky: [] }), nahrad = new Map(), pozor = new Map(), navic = new Map(), hlidane = znacky.map(q => [q, pred.find(e => patri(v, q, e))]).filter(q => q[1]), stojici = new Set(hlidane.map(q => q[1]));
  if (z.zmen.length || z.pryc.length || z.nove.length) for (const e of po) {
    const m = OS.mistnost(e), stara = zpet.get(e); if (!m && !popisekPlochy(e) || !stara && noveS.has(e)) continue; const p = stara || e; if (stojici.has(p)) continue;
    if (!m) { if (popisekPlochy(p) && znakyPopisku(p) === znakyPopisku(e) && zmenaPopisku(v, p, e, z, pred)) pozor.set(e, 'text'); continue; }
    const s = OS.mistnost(p), hnuta = p !== e && (p.nazev !== e.nazev || vzd(p.p, e.p) > 1e-6 || abs(p.uhel - e.uhel) > 1e-9);
    if (hnuta) { if (!s || s.w !== m.w || s.h !== m.h || abs(p.uhel - e.uhel) > 1e-9) continue; // rozměr nebo natočení změnil ten, kdo mění výkres
      const A = opora(v, p, pred), B = opora(v, e, po); if (B.reduce((x, y) => x + y, 0) >= A.reduce((x, y) => x + y, 0) - .01) continue; } // místnost jela se stěnami
    if (abs(p.sx - 1) > 1e-9 || abs(p.sy - 1) > 1e-9) { const A = opora(v, { ...p, sy: 1 }, pred), B = opora(v, { ...p, sy: 1 }, po); if (A.some((x, i) => abs(x - B[i]) > .01)) pozor.set(e, 'tvar'); continue; }
    const q = zmenaMistnosti(v, p, z); if (!q) continue; const a = atr(p, 'PLOCHA'), rucne = a && a.s.trim() && !(abs(parseFloat(a.s.replace(/\s(?=\d)/g, '').replace(',', '.')) - s.w * s.h / 1e6) <= .0051); // „cca 12 m²“ nebo „?“ číslem nezačíná, je tedy ruční
    const duvod = q.duvod || (rucne ? 'rucne' : v.hladina(e.hl).zamek ? 'zamek' : null); if (duvod) { pozor.set(e, duvod); continue; }
    const r = q.r, n = OS.upravMistnost(v, p, { w: r[2] - r[0], h: r[3] - r[1], p: naVykres(v, p, [r[0], r[1]]) }); if (a && !a.s.trim()) atr(n, 'PLOCHA').s = a.s; if (n.nazev === e.nazev && vzd(n.p, e.p) < 1e-6) continue;
    n.hl = e.hl; if (e.puvodni) n.puvodni = e.puvodni; nahrad.set(e, n); navic.set(p, n); const i = pridej.indexOf(e); if (i >= 0) pridej[i] = n; info.zmenene.push([p, n]);
  }
  const pryc = new Set(), noveZ = [], poS = hlidane.length ? new Set(po) : null;
  for (const [q, p] of hlidane) { // varování jede s místností, zmizí s ní, nebo když ji uživatel opraví a sedí
    const ted = dv.get(q) || q, n = dv.get(p) || p; if (!poS.has(ted)) continue; if (!poS.has(n) || !konceP(v, n)) { pryc.add(ted); continue; }
    const m = OS.mistnost(n), opravil = m ? n !== p && (p.nazev !== n.nazev || vzd(p.p, n.p) > 1e-6) && opora(v, n, po).every(x => x > .5) : znakyPopisku(p) !== znakyPopisku(n);
    if (opravil) pryc.add(ted); else if (!patri(v, ted, n)) { pryc.add(ted); noveZ.push(vytvorZnacku(v, n, textZnacky(q))); } }
  for (const [e, d] of pozor) { noveZ.push(vytvorZnacku(v, e, DUVODY[d])); info.pozor.push({ prvek: e, duvod: DUVODY[d], list }); }
  if (!nahrad.size && !pryc.size && !noveZ.length) return null;
  return { zaklad: noveZ.length ? zalozZnacky(v) : null, navic, po: [...po.filter(e => !pryc.has(e)).map(e => nahrad.get(e) || e), ...noveZ] };
};

// ── tabulka místností ── Velikost a písmo zůstanou, změní se jen obsah. Vrátí nový blok, nebo null, když je tabulka v pořádku.
const JE_TAB = /^OS-TABMIST-/, otisk = p => p.filter(e => e.t === 'text').map(e => e.s).join('|');
const novaTabulka = (v, e, mistnosti) => {
  const b = v.bloky.get(e.nazev), n0 = b && b.prvky.find(q => q.t === 'text' && q.s === 'TABULKA MÍSTNOSTÍ'); if (!n0) return null; const prvky = OS.tabulkaMistnosti(v, mistnosti, n0.v / 3.5, n0.styl); if (otisk(prvky) === otisk(b.prvky)) return null;
  let i = Date.now(), n; do n = 'OS-TABMIST-' + (i++).toString(36).toUpperCase(); while (v.bloky.has(n)); v.bloky.set(n, { nazev: n, baze: [...b.baze], prvky }); const q = { ...e, nazev: n }; for (const k of ['_', 'hnd', 'z', '_uch', 'puvodni']) delete q[k]; return q;
};
const obnovTabulky = (v, prvky, mistnosti) => { if (!prvky.some(e => e.t === 'blok' && JE_TAB.test(e.nazev))) return null; const m = new Map(); for (const e of prvky) if (e.t === 'blok' && JE_TAB.test(e.nazev)) { const n = novaTabulka(v, e, mistnosti); if (n) m.set(e, n); } return m.size ? m : null; };
// Po změně místností srovná tabulky ve všech listech. seznam = [[list, prvky]], vrací [[list, prvky]] jen tam, kde se něco změnilo.
const navazTabulky = (v, list, zmenene, po, dalsi) => { if (!list.model || !zmenene.some(OS.mistnost)) return []; const mi = po.filter(OS.mistnost), r = [];
  for (const l of v.listy) { const p = l === list ? po : (dalsi.find(q => q[0] === l) || [])[2] || l.prvky, m = obnovTabulky(v, p, mi); if (!m) continue; const info = v.mistnosti || (v.mistnosti = { zmenene: [], pozor: [], tabulky: [] }); info.tabulky.push(...m); r.push([l, p.map(e => m.get(e) || e)]); } return r; };
Object.assign(OS, { navazMistnosti, navazTabulky, obnovTabulky, varovaniMistnosti, vsechnaVarovaniMistnosti, DUVODY_MISTNOSTI: DUVODY });
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
