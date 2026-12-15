// Ovládání jako v Minecraftu: let, lišta 1–9, levé tlačítko bourá, pravé staví.
(function (G) {
  'use strict';
  const O = G.OpenStavby, { Zobrazeni, mat, osy } = O, $ = id => document.getElementById(id);
  const model = new O.Model(), bloky = [], ukaz = [], DOSAH = 120000;
  const cz = (v, d = 0) => v.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
  const nul = { ks: 0, objem: 0, plocha: 0 };

  // ---------- Rozhraní pro módy ----------
  const api = {
    typ: t => model.typy.set(t.id, t),
    blok(b) { b.hodn = {}; for (const r of [b.q, b.h, b.p]) if (r) b.hodn[r.klic] = r.vychozi; model.typy.set(b.id, b); bloky.push(b); },
    ukazatel: (nazev, f, jed) => ukaz.push({ nazev, f, jed }),
    soucet: id => model.soucty.get(id) || nul
  };
  for (const m of O.mody) m.registruj(api);

  // ---------- Stav ----------
  const kam = { x: -9000, y: -21000, z: 7500, yaw: 0.42, pit: -0.3 }, plan = { zap: false, x: 0, y: 0, pul: 14000 };
  const kl = new Set(), mys = { x: 0, y: 0 }, KROKY = [250, 500, 1000, 50];
  let blok = 0, modul = 0, uhel = 0, strana = 1, rez = Infinity, psani = '', roz = null, cil = null, hlaskaDo = 0, bezi = false, mereni = null, otocKus = 0, otocStenu = 1, zasypat = false, jedenPas = false, pruhledny = false, zadani = false;
  let zob; try { zob = new Zobrazeni($('platno')); } catch (e) { $('chyba').textContent = 'Nejde spustit: ' + e.message; throw e; }

  function hlaska(t) { $('hlaska').textContent = t; $('hlaska').classList.add('je'); hlaskaDo = performance.now() + 2600; }

  // ---------- Model → obrazovka ----------
  function prekresliCary() {
    const T = [];
    for (const c of model.cary.values()) T.push(...telesoCary(c, [255, 130, 20, 255]));
    zob.vymen(zob.kupy.cary, T);
  }
  // Plochy řezu: každé těleso, které rovina řezu protíná, dostane tmavé víčko
  function prekresliRez() {
    const D = [], V = [];
    if (rez < Infinity) for (const T of model.telesa.values()) for (const t of T) if (Math.abs(t.z - rez) < t.h / 2)
      (t.valec === 2 ? V : D).push({ ...t, z: rez - 1, h: 2, vzor: 0, barva: [...t.barva.slice(0, 3).map(c => Math.round(c * .42)), 255] });
    zob.vymen(zob.kupy.rez, D); zob.vymen(zob.kupy.rezV, V);
  }
  function telesoCary(c, barva) {
    const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], L = Math.hypot(dx, dy), u = Math.atan2(dy, dx), n = c.z === null ? Math.max(1, Math.ceil(L / 250)) : 1, T = [];
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n, x = c.a[0] + dx * s, y = c.a[1] + dy * s, h = c.z === null ? model.teren.vyska(x, y) : c.z;
      if (h === h) T.push({ x, y, z: h + 25, l: L / n + 10, w: 45, h: 30, u, barva });
    }
    return T;
  }
  let ulozit = 0;
  model.naZmenu = z => {
    if (z.vse) { for (const id of [...zob.misto.keys()]) zob.smazPrvek(id); for (const [id, T] of model.telesa) zob.pridejPrvek(id, T); zob.teren(model.teren); prekresliCary(); }
    else {
      for (const id of z.smazane) zob.smazPrvek(id);
      for (const id of new Set(z.pridane)) if (model.telesa.has(id)) { zob.smazPrvek(id); zob.pridejPrvek(id, model.telesa.get(id)); }
      if (z.bunky.length) zob.teren(model.teren, z.bunky);
      if (z.cary) prekresliCary();
    }
    if (rez < Infinity || zob.kupy.rez.n) prekresliRez();
    vykaz(); clearTimeout(ulozit);
    if (model.prvky.size < 5000) ulozit = setTimeout(() => { try { localStorage.setItem('openstavby', JSON.stringify(model.uloz())); } catch { } }, 600);
  };

  function vykaz() {
    $('vykaz').innerHTML = ukaz.map(u => { const v = u.f(model); return Math.abs(v) < 0.005 ? '' : `<div><span>${u.nazev}</span><b>${cz(v, 2)} ${u.jed}</b></div>`; }).join('');
  }
  function lista() {
    $('lista').innerHTML = bloky.map((b, i) => `<div class="${i === blok ? 'ted' : ''}"><i style="background:rgb(${b.barva.slice(0, 3)})"></i><kbd>${(i + 1) % 10}</kbd><span>${b.nazev}</span></div>`).join('');
    const b = bloky[blok];
    const par = [[b.q, 'Q/E'], [b.h, 'H'], [b.p, 'Tab']].filter(([r]) => r).map(([r, k]) => `${r.nazev} <b>${cz(b.hodn[r.klic])}</b> <kbd>${k}</kbd>`);
    if (b.druh === 'stena') par.push('přehodit na druhou stranu čáry <kbd>X</kbd>');
    if (b.druh === 'vykop') par.push(`<b>${zasypat ? 'zasypat' : 'kopat'}</b> <kbd>X</kbd>`);
    if (b.druh === 'pas') par.push(`<b>${jedenPas ? 'jeden pas' : 'po obvodu desky'}</b> <kbd>X</kbd>`);
    if (b.druh === 'kus') par.push('otočit <kbd>X</kbd>');
    $('parametry').innerHTML = par.join(' · ');
    $('stav').innerHTML = `krok mřížky <b>${cz(KROKY[modul])} mm</b> <kbd>G</kbd> · osy <b>${Math.round(uhel * 180 / Math.PI)}°</b> <kbd>R</kbd> · řez <b>${rez < Infinity ? 'zap.' : 'vyp.'}</b> <kbd>C</kbd> · terén <b>${pruhledny ? 'průhledný' : 'plný'}</b> <kbd>T</kbd> · <b>${plan.zap ? 'půdorys' : '3D'}</b> <kbd>V</kbd>`;
  }

  // ---------- Paprsek a přichycení ----------
  const smer = () => [Math.sin(kam.yaw) * Math.cos(kam.pit), Math.cos(kam.yaw) * Math.cos(kam.pit), Math.sin(kam.pit)];
  function paprsek() {
    const W = innerWidth, H = innerHeight;
    if (plan.zap) { const m = plan.pul * 2 / H; return { o: [plan.x + (mys.x - W / 2) * m, plan.y - (mys.y - H / 2) * m, Math.min(rez, model.maxZ + 4000)], d: [0, 0, -1] }; }
    const o = [kam.x, kam.y, kam.z], d = smer();
    if (o[2] > rez && d[2] < 0) { const t = (rez - o[2]) / d[2]; for (let i = 0; i < 3; i++) o[i] += d[i] * t; }
    return { o, d };
  }
  function zamer() {
    const { o, d } = paprsek(), max = plan.zap ? 1e6 : DOSAH, p = model.paprsek(o, d, max);
    let t0 = 0; const strop = 4000;
    if (o[2] > strop && d[2] < 0) t0 = (strop - o[2]) / d[2];
    const t = model.teren.paprsek([o[0] + d[0] * t0, o[1] + d[1] * t0, o[2] + d[2] * t0], d, Math.min(max, p ? p.t - t0 + 50 : 60000)); if (t) t.t += t0;
    const z = p && (!t || pruhledny || p.t <= t.t + 1) ? p : t;
    cil = z && { ...z, o, d, prvek: z.teleso ? model.prvky.get(z.teleso.id) : null, svisla: z.teleso && z.osa !== 2 };
    if (cil) cil.dal = plan.zap ? plan.pul : Math.hypot(kam.x - cil.x, kam.y - cil.y, kam.z - cil.z);
  }
  const doOs = (x, y) => [x * Math.cos(uhel) + y * Math.sin(uhel), -x * Math.sin(uhel) + y * Math.cos(uhel)];
  const zOs = (x, y) => [x * Math.cos(uhel) - y * Math.sin(uhel), x * Math.sin(uhel) + y * Math.cos(uhel)];
  // Terén se kope po 250 mm, jemnější krok by u výkopu ukazoval něco, co nevznikne
  const krok = () => bloky[blok].druh === 'vykop' ? Math.max(250, KROKY[modul]) : KROKY[modul];
  // Když pod stěnou leží deska jen na jedné straně čáry, stěna se postaví na desku
  function stranaSteny(a, b, z, t) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    const podpora = s => [.25, .5, .75].filter(q => model.obsazeno(a[0] + (b[0] - a[0]) * q + n[0] * s * t / 2, a[1] + (b[1] - a[1]) * q + n[1] * s * t / 2, z - 20, z)).length;
    const l = podpora(1), p = podpora(-1); return l === p ? strana : (l > p ? 1 : -1) * otocStenu;
  }
  function prichyt(x, y, z, dal) {
    const r = Math.min(700, Math.max(160, dal * .022)); let nej = null, co = '', m = r;
    const zkus = (P, c) => { const v = Math.hypot(P[0] - x, P[1] - y); if (v < m) { m = v; nej = [P[0], P[1]]; co = c; } };
    for (const c of model.cary.values()) { zkus(c.a, 'konec čáry'); zkus(c.b, 'konec čáry'); }
    for (const id of model.vOkoli(x, y, z, 900)) {
      const p = model.prvky.get(id); if (p.rodic || model.typ(p.typ).druh === 'pas') continue;
      if (p.druh === 'linie') { zkus(p.a, 'roh stěny'); zkus(p.b, 'roh stěny'); }
      else if (p.druh === 'kvadr') { const c = Math.cos(p.u), s = Math.sin(p.u); for (const a of [-1, 1]) for (const b of [-1, 1]) zkus([p.x + (a * p.l * c - b * p.w * s) / 2, p.y + (a * p.l * s + b * p.w * c) / 2], 'roh desky'); }
    }
    if (nej) return { p: nej, bod: true, co };
    const k = krok(), q = doOs(x, y); return { p: zOs(Math.round(q[0] / k) * k, Math.round(q[1] / k) * k), bod: false };
  }
  // Druhý bod leží v rovině prvního; jde i napsat rozměr na klávesnici
  function druhyBod() {
    const { o, d } = paprsek(); let t = (roz.z - o[2]) / d[2], x, y;
    if (!(t > 0) || t > 200000) { if (!roz.b) return null; return roz.b; }
    x = o[0] + d[0] * t; y = o[1] + d[1] * t;
    const obd = ['deska', 'vykop'].includes(bloky[blok].druh), cis = psani.split('x').map(Number);
    let s = prichyt(x, y, roz.z, plan.zap ? plan.pul : t), v = doOs(s.p[0] - roz.a[0], s.p[1] - roz.a[1]);
    if (obd) { if (psani) { const m = doOs(x - roz.a[0], y - roz.a[1]); for (const i of [0, 1]) v[i] = (m[i] < 0 ? -1 : 1) * (cis[i] || Math.abs(v[i])); } }
    else {
      if (!s.bod || psani) { const m = psani ? doOs(x - roz.a[0], y - roz.a[1]) : v; for (const i of [0, 1]) if (Math.abs(m[i]) < Math.abs(m[1 - i]) * .08) m[i] = 0; v = m; }
      if (cis[0]) { const L = Math.hypot(v[0], v[1]) || 1; v = [v[0] / L * cis[0], v[1] / L * cis[0]]; }
    }
    const b = zOs(v[0], v[1]); return roz.b = [roz.a[0] + b[0], roz.a[1] + b[1]].map(q => Math.round(q * 1000) / 1000);
  }
  function obdelnik(a, b) { const v = doOs(b[0] - a[0], b[1] - a[1]); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, l: Math.abs(v[0]), w: Math.abs(v[1]), u: uhel }; }

  // ---------- Náhled a stavění ----------
  // Vrátí { telesa, popis, chyba, postav } pro aktuální blok a zaměření
  function navrh() {
    const b = bloky[blok], h = b.hodn, pr = cil && cil.prvek, B = [...b.barva.slice(0, 3), 110];
    const tel = p => model.spocitej(p).map(t => ({ ...t, barva: B }));
    if (b.druh === 'plast') {
      const s = pr && (pr.rodic ? model.prvky.get(pr.rodic) : pr);
      if (!s || s.druh !== 'linie') return { chyba: 'Miř na stěnu' };
      const o = osy(s), venku = pr.rodic ? pr.venku : (cil.x - s.a[0]) * o.n[0] + (cil.y - s.a[1]) * o.n[1] < s.t / 2, p = model.novyPlast(b.id, s.id, venku, h.t);
      return p ? { telesa: tel(p), popis: `${b.nazev} ${h.t} mm`, postav: () => model.plast(b.id, s.id, venku, h.t) } : { chyba: 'Na téhle straně už izolant je' };
    }
    if (b.druh === 'otvor') {
      const s = pr && (pr.rodic ? model.prvky.get(pr.rodic) : pr);
      if (!s || s.druh !== 'linie') return { chyba: 'Miř na stěnu' };
      const o = osy(s), v = (cil.x - s.a[0]) * o.d[0] + (cil.y - s.a[1]) * o.d[1], k = Math.min(KROKY[modul], 250);
      const ot = { typ: b.id, od: Math.round((v - h.sirka / 2) / k) * k, sirka: h.sirka, vyska: h.vyska, parapet: h.parapet, sklo: b.sklo, barva: b.barva }, e = model.chybaOtvoru(s.id, ot), m = ot.od + ot.sirka / 2;
      return { telesa: [{ x: s.a[0] + o.d[0] * m + o.n[0] * s.t / 2, y: s.a[1] + o.d[1] * m + o.n[1] * s.t / 2, z: s.z + ot.parapet + ot.vyska / 2, l: ot.sirka, w: s.t + 400, h: ot.vyska, u: o.u, barva: e ? [220, 60, 50, 110] : [120, 190, 230, 110] }],
        popis: `${b.nazev} ${cz(ot.sirka)} × ${cz(ot.vyska)} · ${cz(ot.od)} od rohu`, chyba: e, postav: () => model.otvor(s.id, ot) };
    }
    if (b.druh === 'kus') {
      if (!cil || cil.svisla) return { chyba: 'Miř na vodorovnou plochu' };
      const s = prichyt(cil.x, cil.y, -1e7, 0).p, [l, w, v] = b.rozmer, r = { x: s[0], y: s[1], z: cil.z, l, w, h: v, u: uhel + otocKus };
      return { telesa: [{ ...r, z: r.z + v / 2, barva: B }], popis: `${b.nazev} ${cz(l)} × ${cz(w)}`, postav: () => model.kvadr(b.id, r) };
    }
    if (b.druh === 'zemina') {
      if (!cil || cil.teleso) return { chyba: 'Miř na terén' };
      const r = lopata(), z = Math.round((cil.z + h.vrstva) / 250) * 250, jde = model.teren.navrhZasypu(r.x, r.y, r.l, r.w, r.u, z).length;
      return { telesa: [{ ...r, z: cil.z + h.vrstva / 2, h: h.vrstva, barva: jde ? B : [200, 90, 60, 60] }], popis: jde ? 'vrátit zeminu' : '', rada: jde ? 'pravé: nasypat · levé: vykopat' : 'levé: vykopat', chyba: jde ? null : 'Tady není co zasypat, terén je původní', postav: () => model.zasyp(r, z) };
    }
    if (b.druh === 'pas') {
      const d = roz ? model.prvky.get(roz.deska) : pr && model.typ(pr.typ).druh === 'deska' ? pr : null; if (!d) return { chyba: 'Miř na základovou desku' };
      let n; if (!jedenPas) n = model.navrhPasu(d.id, h.s, h.v);
      else if (roz) { const k = druhyBod(); n = k ? model.navrhPasu1(b.id, d.id, roz.a, k, h.s, h.v) : { pasy: [] }; }
      if (n) return { telesa: (n.pasy || []).map(q => ({ ...q, z: q.z + q.h / 2, barva: [255, 170, 60, 120] })), chyba: n.chyba, popis: n.pasy && n.pasy.length ? `${jedenPas ? cz(n.pasy[0].l) + ' mm · ' : ''}pas ${cz(h.s)} × ${cz(h.v)}` : '', rada: jedenPas ? 'pravé: konec pasu · levé: zrušit' : 'pravé: pasy po obvodu, rýhy se vykopou samy', postav: () => { const o = n.pasy.length && model.pasy(b.id, n.pasy); if (o) roz = null; return o; } };
    }
    if (!roz) {
      if (!cil) return { chyba: 'Moc daleko' };
      let z = cil.teleso ? cil.z : Math.round(cil.z / 50) * 50;
      if (b.druh === 'stena' && pr && pr.druh === 'linie') z = pr.z; // příčka od stěny stojí na podlaze, ne na koruně
      else if (cil.svisla && pr) z = b.druh === 'deska' && pr.druh === 'linie' ? pr.z + pr.v : pr.z;
      const s = prichyt(cil.x, cil.y, z, cil.dal), naTerenu = !cil.teleso;
      const v = Math.max(180, Math.min(900, cil.dal * .03)), c = s.bod ? [255, 210, 40, 255] : [255, 255, 255, 230], q = { x: s.p[0], y: s.p[1], z: z + 20, h: 20, barva: c }; // kříž v místě, kde prvek opravdu začne
      return { telesa: [{ ...q, l: v, w: v * .12, u: uhel }, { ...q, l: v * .12, w: v, u: uhel }], popis: s.bod ? s.co : '', rada: `pravé: ${{ cara: 'začátek čáry', stena: 'začátek stěny', deska: 'první roh desky', vykop: zasypat ? 'první roh zásypu' : 'první roh výkopu', pas: 'začátek pasu' }[b.druh]}`,
        zacni: () => { roz = { a: s.p, z, naTerenu, start: s.p, deska: pr && pr.id }; psani = ''; otocStenu = 1; } };
    }
    const k = druhyBod(), rada = ['deska', 'vykop'].includes(b.druh) ? 'pravé: druhý roh · levé: zrušit · Tab: zadat čísla' : 'pravé: konec · levé: ukončit · Tab: zadat čísla'; if (!k) return { rada };
    const L = Math.hypot(k[0] - roz.a[0], k[1] - roz.a[1]);
    const dal = () => { if (Math.hypot(k[0] - roz.start[0], k[1] - roz.start[1]) < 2) roz = null; else roz = { ...roz, a: k, b: null }; };
    if (b.druh === 'cara') { const c = { a: roz.a, b: k, z: roz.naTerenu ? null : roz.z }; return { telesa: telesoCary(c, [255, 170, 60, 230]), rada, popis: `${cz(L)} mm`, postav: () => L > 1 && model.cara(c.a, c.b, c.z) && (dal(), true) }; }
    if (b.druh === 'stena') {
      if (L < 100) return { rada };
      const st = stranaSteny(roz.a, k, roz.z, h.t), p = model.novaStena(b.id, roz.a, k, roz.z, h.t, h.v, st);
      return { telesa: tel(p), rada, popis: `${cz(L)} mm`, postav: () => model.stena(b.id, roz.a, k, roz.z, h.t, h.v, st) && (dal(), true) };
    }
    const r = obdelnik(roz.a, k); if (r.l < 100 || r.w < 100) return { rada };
    if (b.druh === 'vykop' && zasypat) return { telesa: [{ ...r, z: roz.z + 60, h: 120, barva: [110, 170, 70, 120] }], rada, popis: `zásyp ${cz(r.l)} × ${cz(r.w)}`, postav: () => { const o = model.zasyp(r, 1e6); roz = null; return o; } };
    if (b.druh === 'vykop') { const z = roz.z - h.hloubka; return { telesa: [{ ...r, z: z + h.hloubka / 2 + 20, h: h.hloubka + 40, barva: [235, 120, 40, 90] }], rada, popis: `${cz(r.l)} × ${cz(r.w)} · dno ${cz(z / 1000, 2)} m`, postav: () => { const o = model.vykop(r, z); roz = null; return o; } }; }
    return { telesa: [{ ...r, z: roz.z + h.t / 2, h: h.t, barva: B }], rada, popis: `${cz(r.l)} × ${cz(r.w)} mm`, postav: () => { const o = model.kvadr(b.id, { ...r, z: roz.z, h: h.t }); roz = null; return o; } };
  }
  function postav() {
    zamer(); const n = navrh();
    if (n.chyba) return hlaska(n.chyba);
    if (n.zacni) return n.zacni();
    if (n.postav) { const v = n.postav(); psani = ''; if (!v) hlaska(bloky[blok].druh === 'vykop' ? (zasypat ? 'Tady není co zasypat' : 'Tady už je vykopáno') : 'Tohle nejde postavit'); }
  }
  function bourej() {
    if (roz) { roz = null; psani = ''; return; }
    zamer(); if (!cil) return;
    let nej = 350, id = 0; // čára má přednost, když na ni míříš
    for (const c of model.cary.values()) { const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], s = Math.max(0, Math.min(1, ((cil.x - c.a[0]) * dx + (cil.y - c.a[1]) * dy) / (dx * dx + dy * dy || 1))), v = Math.hypot(c.a[0] + dx * s - cil.x, c.a[1] + dy * s - cil.y); if (v < nej && Math.abs((c.z === null ? cil.z : c.z) - cil.z) < 100) { nej = v; id = c.id; } }
    if (id && nej < (cil.teleso ? 60 : 200)) return model.smazCaru(id);
    if (cil.teleso) return model.smaz(cil.prvek.id, cil.teleso.otvor);
    model.vykop(lopata(), Math.round((cil.z - model.typ('zemina').hodn.vrstva) / 250) * 250);
  }
  // Čtverec terénu pod zaměřovačem; velikost se nastavuje u bloku Zemina
  function lopata() {
    const k = model.typ('zemina').hodn.strana, q = doOs(cil.x, cil.y), p = zOs((Math.floor(q[0] / k) + .5) * k, (Math.floor(q[1] / k) + .5) * k);
    return { x: p[0], y: p[1], l: k, w: k, u: uhel };
  }

  // ---------- Tabulátor: stavba stojí a píšou se čísla ----------
  function otevriZadani() {
    const b = bloky[blok], P = [b.q, b.h, b.p].filter(Boolean), D = !roz ? [] : ['deska', 'vykop'].includes(b.druh) ? ['délka', 'šířka'] : ['délka'];
    if (!P.length && !D.length) return hlaska('Nejdřív umísti začátek, pak jde zadat délku');
    zadani = true; kl.clear(); const roz0 = psani.split('x');
    $('pole').innerHTML = D.map((n, i) => `<label>${n}<input data-d="${i}" inputmode="numeric" value="${roz0[i] || ''}" placeholder="podle myši"><i>mm</i></label>`).join('') + P.map(r => `<label>${r.nazev}<input data-p="${r.klic}" inputmode="numeric" value="${b.hodn[r.klic]}"><i>mm</i></label>`).join('');
    $('zadaniNazev').textContent = b.nazev; $('potvrd').textContent = D.length ? 'Postavit' : 'Použít'; $('zadani').hidden = false;
    if (document.pointerLockElement) document.exitPointerLock(); const i = $('pole').querySelector('input'); i.focus(); i.select();
  }
  function ctiZadani() {
    const b = bloky[blok]; let ok = true; const d = [];
    for (const i of $('pole').querySelectorAll('input')) {
      const t = i.value.replace(/\s/g, '').replace(',', '.'), v = Number(t), r = [b.q, b.h, b.p].find(q => q && q.klic === i.dataset.p), prazdne = i.dataset.d && !t;
      const dobre = prazdne || (t && v >= (r && r.min !== undefined ? r.min : 10) && v <= 60000); i.setAttribute('aria-invalid', !dobre);
      if (!dobre) ok = false; else if (r) b.hodn[r.klic] = v; else d[+i.dataset.d] = t;
    }
    if (roz) psani = d.some(Boolean) ? d.map(x => x || '').join('x') : ''; lista(); return ok;
  }
  function zavriZadani(potvrdit) {
    if (potvrdit && !ctiZadani()) return hlaska('Zadej číslo od 10 do 60 000 mm');
    zadani = false; $('zadani').hidden = true; document.activeElement.blur();
    if (potvrdit && roz && psani) postav();
    if (!plan.zap) zamkni();
  }

  // ---------- Vstupy ----------
  function menu(zap) { $('menu').hidden = !zap; bezi = !zap; kl.clear(); if (zap) { $('menu').scrollTop = 0; if (document.pointerLockElement) document.exitPointerLock(); } }
  function zamkni() { const p = $('platno').requestPointerLock(); if (p && p.catch) p.catch(() => hlaska('Klikni do scény')); }
  function stavet() { menu(false); if (!plan.zap) zamkni(); }
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !plan.zap && !mereni && !zadani && bezi) menu(true); });
  document.addEventListener('mousemove', e => {
    if (zadani) return;
    mys.x = e.clientX; mys.y = e.clientY;
    // Prohlížeč občas pošle nesmyslný skok myši, ten zahodíme
    if (document.pointerLockElement && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) { kam.yaw += e.movementX * .0022; kam.pit = Math.max(-1.55, Math.min(1.55, kam.pit - e.movementY * .0022)); }
  });
  $('platno').addEventListener('mousedown', e => {
    if (!bezi || mereni) return;
    if (zadani) { e.preventDefault(); return zavriZadani(false); }
    if (!plan.zap && !document.pointerLockElement) return zamkni();
    if (e.button === 0) bourej(); else if (e.button === 2) postav();
  });
  addEventListener('contextmenu', e => e.preventDefault());
  let kolo = 0;
  addEventListener('wheel', e => {
    if (!bezi || zadani) return; e.preventDefault();
    if (plan.zap) { plan.pul = Math.max(2000, Math.min(45000, plan.pul * Math.exp(e.deltaY * .0015))); return; }
    kolo += e.deltaY; if (Math.abs(kolo) > 40) { vyber((blok + Math.sign(kolo) + bloky.length) % bloky.length); kolo = 0; }
  }, { passive: false });
  function vyber(i) { if (i < bloky.length && i !== blok) { blok = i; roz = null; psani = ''; lista(); } }
  function posun(r, o, kolem) { if (!r) return; const H = r.hodnoty, b = bloky[blok].hodn, ted = b[r.klic]; let i = H.indexOf(ted); // ručně zadaná hodnota skočí na nejbližší v nabídce
    if (i < 0) { i = H.findIndex(v => v > ted); if (i < 0) i = H.length; if (o < 0 || i === H.length) i += o < 0 ? -1 : 0; } else i += o; i = kolem ? (i + H.length) % H.length : Math.max(0, Math.min(H.length - 1, i)); b[r.klic] = H[i]; lista(); }
  addEventListener('keydown', e => {
    if (!bezi || mereni) return;
    if (zadani) { if (e.key === 'Enter') { e.preventDefault(); zavriZadani(true); } else if (e.key === 'Escape') { e.preventDefault(); zavriZadani(false); } return; }
    const z = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (z === 'z') { e.preventDefault(); roz = null; if (!(e.shiftKey ? model.krokVpred() : model.krokZpet())) hlaska('Není co vracet'); }
      return;
    }
    if (e.code !== 'Escape') e.preventDefault();
    const c = /^(Digit|Numpad)(\d)$/.exec(e.code);
    if (c) { if (roz) psani += c[2]; else vyber((+c[2] + 9) % 10); return; }
    if (e.code === 'KeyX' && roz && /\d$/.test(psani) && !psani.includes('x')) { psani += 'x'; return; }
    kl.add(e.code); if (e.repeat) return;
    const b = bloky[blok];
    switch (e.code) {
      case 'Tab': otevriZadani(); break;
      case 'KeyT': pruhledny = !pruhledny; lista(); break;
      case 'Enter': case 'NumpadEnter': postav(); break;
      case 'Backspace': if (psani) psani = psani.slice(0, -1); else roz = null; break;
      case 'KeyQ': posun(b.q, -1); break; case 'KeyE': posun(b.q, 1); break; case 'KeyH': posun(b.h, 1, true); break;
      case 'KeyX': if (b.druh === 'kus') otocKus = otocKus ? 0 : Math.PI / 2; else if (b.druh === 'vykop') zasypat = !zasypat; else if (b.druh === 'pas') { jedenPas = !jedenPas; roz = null; } else { strana = -strana; otocStenu = -otocStenu; } lista(); break;
      case 'KeyG': modul = (modul + 1) % KROKY.length; lista(); break;
      case 'KeyR': if (!roz) { uhel = (uhel + Math.PI / 36) % (Math.PI / 2 - 1e-6); lista(); } break;
      case 'KeyC': if (rez < Infinity) rez = Infinity; else { zamer(); rez = (cil ? (cil.svisla ? cil.prvek.z : cil.z) : 0) + 1200; } prekresliRez(); lista(); break;
      case 'KeyV': prepniPlan(); break;
      case 'Escape': if (plan.zap) menu(true); break;
    }
  });
  function prepniPlan() {
    plan.zap = !plan.zap; document.body.classList.toggle('plan', plan.zap);
    if (plan.zap) { const d = smer(), t = d[2] < -.05 ? Math.min(40000, -kam.z / d[2]) : 12000; plan.x = kam.x + d[0] * t; plan.y = kam.y + d[1] * t; if (document.exitPointerLock) document.exitPointerLock(); mys.x = innerWidth / 2; mys.y = innerHeight / 2; }
    else zamkni();
    lista();
  }
  addEventListener('keyup', e => kl.delete(e.code)); addEventListener('blur', () => kl.clear());

  // ---------- Smyčka ----------
  let pred = performance.now(), fps = 60, pocet = 0, odkdy = pred;
  function pohyb(dt) {
    const j = (a, b) => (kl.has(a) ? 1 : 0) - (kl.has(b) ? 1 : 0), dop = j('KeyW', 'KeyS'), pra = j('KeyD', 'KeyA'), nah = (kl.has('Space') ? 1 : 0) - (kl.has('ShiftLeft') || kl.has('ShiftRight') ? 1 : 0);
    if (plan.zap) { const v = plan.pul * 1.3 * dt; plan.x += pra * v; plan.y += dop * v; return; }
    const tz = model.teren.vyska(kam.x, kam.y), v = (5000 + Math.max(0, kam.z - (tz || 0)) * .55) * dt, s = Math.sin(kam.yaw), c = Math.cos(kam.yaw);
    kam.x += (s * dop + c * pra) * v; kam.y += (c * dop - s * pra) * v; kam.z += nah * v * .8;
    const t = model.teren.vyska(kam.x, kam.y); if (!pruhledny && t === t && kam.z < t + 300) kam.z = t + 300;
  }
  function pohled() {
    const as = innerWidth / innerHeight, m = 1e-3;
    if (plan.zap) { const o = [plan.x * m, plan.y * m, 900]; return { vp: mat.nasob(mat.orto(plan.pul * m * as, plan.pul * m, 1, 1000), mat.pohled(o, [1, 0, 0], [0, 1, 0], [0, 0, -1])), oko: o, sklon: 0, plan: true }; }
    const o = [kam.x * m, kam.y * m, kam.z * m], d = smer(), p = [Math.cos(kam.yaw), -Math.sin(kam.yaw), 0], n = [p[1] * d[2], -p[0] * d[2], p[0] * d[1] - p[1] * d[0]];
    return { vp: mat.nasob(mat.persp(1.2, as, .08, 900), mat.pohled(o, p, n, d)), oko: o, sklon: kam.pit / 1.2 };
  }
  function snimek(ted) {
    requestAnimationFrame(snimek);
    const dt = Math.min(.1, (ted - pred) / 1000), zac = performance.now(), delka = ted - pred; pred = ted;
    if (mereni) mereni.krok(ted, delka); else if (bezi) {
      if (!zadani) pohyb(dt); zamer(); const n = navrh(), T = n.telesa ? [...n.telesa] : [];
      if (!roz && cil && cil.teleso && !n.telesa) T.push({ ...cil.teleso, l: cil.teleso.l + 20, w: cil.teleso.w + 20, h: cil.teleso.h + 20, barva: [255, 255, 255, 30] });
      zob.vymen(zob.kupy.duch, T);
      const pop = zadani ? '' : psani ? `${psani.replace('x', ' × ')}▏ mm  Enter` : n.popis || '';
      $('popis').firstChild.textContent = pop; $('rada').textContent = zadani ? '' : n.rada || n.chyba || ''; $('popis').style.transform = plan.zap ? `translate(${mys.x - innerWidth / 2}px,${mys.y - innerHeight / 2}px)` : '';
    } else zob.vymen(zob.kupy.duch, []);
    zob.kresli({ ...pohled(), rez, osy: uhel, skrz: ['vykop', 'pas'].includes(bloky[blok].druh), krok: krok(), pruhledny });
    if (mereni) mereni.cpu.push(performance.now() - zac);
    pocet++; if (ted - odkdy > 500) { fps = pocet * 1000 / (ted - odkdy); pocet = 0; odkdy = ted; $('fps').textContent = `${Math.round(fps)} sn./s · prvků ${cz(model.prvky.size)}`; }
    if (hlaskaDo && ted > hlaskaDo) { hlaskaDo = 0; $('hlaska').classList.remove('je'); }
  }

  // ---------- Vzorový dům a test výkonu ----------
  function vzorovyDum() {
    vymaz(); const H = -250, R = [[-5000, -4000], [5000, -4000], [5000, 4000], [-5000, 4000]];
    model.vykop({ x: 0, y: 0, l: 13000, w: 11000, u: 0 }, H - 250); model.kvadr('deska', { x: 0, y: 0, z: H - 250, l: 10500, w: 8500, h: 250, u: 0 });
    R.forEach((a, i) => model.cara(a, R[(i + 1) % 4], H));
    const S = R.map((a, i) => model.stena('stena', a, R[(i + 1) % 4], H, 300, 2750, 1)); for (const s of S) model.plast('izolant', s, true, 160);
    const ot = (s, id, od, l, v) => { const b = model.typ(id); model.otvor(s, { typ: id, od, sirka: l, vyska: v, parapet: b.p.vychozi, sklo: b.sklo, barva: b.barva }); };
    ot(S[0], 'okno', 1000, 2500, 1500); ot(S[0], 'dvere', 4500, 1000, 2100); ot(S[0], 'okno', 6500, 2000, 1500); ot(S[1], 'okno', 2500, 2500, 1500); ot(S[2], 'okno', 3000, 3000, 1500); ot(S[3], 'okno', 2500, 2000, 1500);
    model.kvadr('deska', { x: 0, y: 0, z: H + 2750, l: 10320, w: 8320, h: 200, u: 0 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) model.kvadr('panel', { x: -3000 + i * 2000, y: -2000 + j * 1750, z: H + 2950, l: 1722, w: 1134, h: 35, u: 0 });
    Object.assign(kam, { x: -10500, y: -14500, z: 5800, yaw: .62, pit: -.24 }); plan.zap = false; document.body.classList.remove('plan'); rez = Infinity; lista();
  }
  function vymaz() { roz = null; rez = Infinity; model.vycisti(); model.naZmenu({ vse: true }); lista(); }
  const budova = n => { vymaz(); const t = performance.now(); model.davka(api.velkaBudova(n, n <= 10000 ? 8 : n <= 50000 ? 25 : 40)); return performance.now() - t; };
  function zmer(sady = [10000, 50000, 100000], sek = 4) {
    menu(false); document.body.classList.add('meri'); document.body.classList.remove('plan'); plan.zap = false;
    return new Promise(hotovo => {
      const V = []; let i = -1, zac = 0, D, gpu, vystav;
      const dalsi = () => {
        i++; if (i >= sady.length) { mereni = null; document.body.classList.remove('meri'); menu(true); ukazVysledky(V); return hotovo(V); }
        vystav = budova(sady[i]); zac = 0; D = []; gpu = []; mereni.cpu = [];
      };
      mereni = { cpu: [], krok(ted, delka) {
        if (!zac) { zac = ted + 600; return; }
        const t = (ted - zac) / 1000, top = model.maxZ, a = Math.max(0, t) / sek * 5.5; // oblet a průlet
        const uvnitr = t > sek * .6, r = uvnitr ? 15000 : 70000 + top * .5; kam.x = Math.sin(a) * r; kam.y = -Math.cos(a) * r; kam.z = uvnitr ? 1500 + 3500 * 3 + 1700 : top * .6; kam.yaw = -a + (uvnitr ? .6 : 0); kam.pit = uvnitr ? -.05 : -.15;
        if (t > 0) { D.push(delka); if (zob.gpu) gpu.push(zob.gpu); }
        if (t < sek) return;
        const prum = p => p.reduce((s, x) => s + x, 0) / (p.length || 1), q = [...D].sort((x, y) => y - x), e0 = performance.now();
        const id = model.kvadr('zsloup', { x: 0, y: 0, z: 2000, l: 400, w: 400, h: 3000, u: 0 }); const e1 = performance.now(); model.smaz(id); const p0 = performance.now(); for (let k = 0; k < 200; k++) model.paprsek([-40000, -40000 + k * 300, 9000], [.8, .6, .001], DOSAH);
        V.push({ prvku: sady[i], telesVScene: zob.kupy.pevne.n + zob.kupy.valce.n, snimkuZaS: 1000 / prum(D), nejhorsi1: q[Math.floor(q.length * .01)], gpuMs: gpu.length ? prum(gpu) : null, cpuMs: prum(mereni.cpu), pridaniMs: e1 - e0, zamereniMs: (performance.now() - p0) / 200, sestaveniMs: vystav });
        dalsi();
      } };
      dalsi();
    });
  }
  function ukazVysledky(V) {
    $('vysledky').innerHTML = '<table><tr><th>Prvků</th><th>Snímků/s</th><th>Grafika</th><th>Nejhorší 1 %</th><th>Přidání prvku</th></tr>' + V.map(v => `<tr><td>${cz(v.prvku)}</td><td><b>${cz(v.snimkuZaS)}</b></td><td>${v.gpuMs === null ? '–' : cz(v.gpuMs, 1) + ' ms'}</td><td>${cz(v.nejhorsi1, 1)} ms</td><td>${cz(v.pridaniMs, 2)} ms</td></tr>`).join('') + '</table>';
  }

  // ---------- Nabídka ----------
  const klik = (id, f) => $(id).addEventListener('click', f);
  klik('stavet', stavet); $('pole').addEventListener('input', ctiZadani); $('zadani').addEventListener('submit', e => e.preventDefault()); klik('potvrd', () => zavriZadani(true));
  klik('dum', () => { vzorovyDum(); stavet(); });
  klik('novy', () => { if (!model.prvky.size && !model.teren.vykop && !model.cary.size || confirm('Smazat celý model a začít znovu?')) { vymaz(); stavet(); } });
  klik('zmerit', () => { if (!model.prvky.size || confirm('Test nahradí aktuální model. Pokračovat?')) zmer(); });
  klik('ulozit', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(model.uloz())], { type: 'application/json' })); a.download = 'stavba.json'; a.click(); URL.revokeObjectURL(a.href); });
  klik('nacist', () => $('soubor').click());
  $('soubor').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { model.nacti(JSON.parse(await f.text())); stavet(); } catch (x) { $('vysledky').textContent = 'Soubor nejde načíst: ' + x.message; } e.target.value = ''; });
  $('mody').textContent = 'Módy: ' + O.mody.map(m => m.nazev).join(', ');

  try { const s = localStorage.getItem('openstavby'); if (s) model.nacti(JSON.parse(s)); else model.naZmenu({ vse: true }); } catch { model.vycisti(); model.naZmenu({ vse: true }); }
  lista(); requestAnimationFrame(snimek);
  Object.assign(O, { model, kam, plan, zob, zmer, budova, vzorovyDum, api, bloky, stav: () => ({ blok, uhel, strana, rez, psani, roz, cil, fps, bezi }) });
})(globalThis);
