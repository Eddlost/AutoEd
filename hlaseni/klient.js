// Nahlášení chyby. Uživatel popíše problém, z hlášení vznikne veřejné issue na GitHubu a uživatel dostane odkaz, kde sleduje stav.
// Síť se použije jen po odeslání (a pro stav vlastních hlášení). Soubor s výkresem se nikdy neposílá.
// Snímek přidá vždy uživatel sám, vidí ho a ví, že bude veřejný. Služba, která snímky neumí, dostane hlášení bez něj.
// Nastavení v index.html: <meta name="os-hlaseni" content="adresa služby"> (Cloudflare Worker z hlaseni/sluzba.mjs)
// a <meta name="os-repo" content="Eddlost/AutoEd">. Bez adresy služby se otevře předvyplněné issue na GitHubu.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? {} : (root.OS = root.OS || {});
const MAX_POPIS = 5000, MAX_TECH = 20000, MIN_POPIS = 3; // stejné meze má hlaseni/sluzba.mjs
const SNIMEK = { strana: 1600, bajtu: 400 * 1024 }, ZARIZENI = ['tablet', 'telefon']; // stejný seznam má hlaseni/sluzba.mjs

// ── čisté funkce (testuje je test/hlaseni.js) ──
const bezZminek = s => String(s || '').replace(/@(?=[\w-])/g, '@\u200b').replace(/\r\n?/g, '\n'); // @jméno by na GitHubu někoho upozornilo
const citace = s => bezZminek(s).trim().split('\n').map(r => '> ' + r).join('\n');
const nadpisHlaseni = popis => { const r = bezZminek(popis).trim().split('\n')[0].replace(/\s+/g, ' '); return 'Hlášení: ' + (r.length > 80 ? r.slice(0, 79) + '…' : r || 'bez popisu'); };
// Tělo issue. Text uživatele je v citaci, technické údaje ve sbaleném bloku.
const teloHlaseni = d => {
  const o = ['**Co se stalo**', citace(d.popis)];
  if ((d.ocekavani || '').trim()) o.push('', '**Co uživatel čekal**', citace(d.ocekavani));
  if ((d.kroky || '').trim()) o.push('', '**Jak to zopakovat**', citace(d.kroky));
  if (d.technicke) o.push('', '<details><summary>Technické údaje</summary>', '', '```json', bezZminek(JSON.stringify(d.technicke, null, 1)).replace(/```/g, "'''").slice(0, MAX_TECH), '```', '</details>');
  o.push('', '---', '_Odesláno z AutoEd tlačítkem Nahlásit chybu._'); return o.join('\n');
};
// Předvyplněné issue na GitHubu (když služba není nastavená). Adresa nesmí být moc dlouhá, technické údaje se zkrátí.
const odkazNaGitHub = (repo, d) => { const u = t => `https://github.com/${repo}/issues/new?title=${encodeURIComponent(nadpisHlaseni(d.popis))}&labels=${encodeURIComponent(['hlášení', ...(ZARIZENI.includes(d.zarizeni) ? [d.zarizeni] : [])].join(','))}&body=${encodeURIComponent(t)}`; let x = u(teloHlaseni(d)); if (x.length > 7500 && d.technicke) x = u(teloHlaseni({ ...d, technicke: { zkraceno: true, prohlizec: d.technicke.prohlizec, chyby: (d.technicke.chyby || []).slice(-2) } })); return x.length > 7500 ? u(teloHlaseni({ ...d, technicke: null })) : x; };
// Stav issue z GitHub API pro uživatele
const stavIssue = i => { if (!i || !i.state) return { text: 'Neznámý', druh: 'neznamy' }; const l = (i.labels || []).map(q => (q.name || q).toLowerCase());
  if (i.state === 'closed') return i.state_reason === 'not_planned' ? { text: 'Uzavřeno bez opravy', druh: 'zamitnuto' } : { text: 'Opraveno', druh: 'hotovo' };
  if (l.some(q => /v řešení|in progress/.test(q)) || i.pull_request) return { text: 'Agent na opravě pracuje', druh: 'resi' };
  if (l.some(q => /potvrzeno|bug|chyba/.test(q))) return { text: 'Chyba potvrzená', druh: 'potvrzeno' };
  return { text: 'Přijato, čeká na posouzení', druh: 'prijato' }; };
const cisloZOdkazu = s => { const m = /github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)/.exec(s || ''); return m ? { repo: m[1], cislo: +m[2] } : null; };

// Rozměr snímku po zmenšení: delší strana nejvýš `max`, menší obrázek zůstane, jak je.
const zmensi = (w, h, max = SNIMEK.strana) => { const k = Math.min(1, max / Math.max(w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };
// Okénko musí zůstat celé na obrazovce. Když se nevejde, drží se levého horního rohu, kde je záhlaví.
const naObrazovku = (x, y, w, h, W, H) => [Math.max(0, Math.min(x, W - w)), Math.max(0, Math.min(y, H - h))];
// Odešle hlášení. Starší služba neumí snímky (413) a chce popis aspoň 10 znaků: v obou případech se pošle znovu, jak to umí.
// `poslat` je funkce (tělo) → { status, j }. Vrátí { cislo, url, snimek: true / false / null (žádný nebyl) }.
const odesliHlaseni = async ({ jenSnimek, ...d }, poslat) => {
  let telo = d, o;
  for (let i = 0; i < 3; i++) {
    o = await poslat(telo);
    if (telo.snimek && (o.status === 413 || o.status === 415)) { if (jenSnimek) throw new Error('služba snímek nepřijala, napiš prosím jednou větou, co se stalo'); telo = { ...telo, snimek: undefined }; }
    else if (o.status === 400 && telo.popis.length < 10 && /krátký/.test(o.j.chyba || '')) telo = { ...telo, popis: 'Krátký popis: ' + telo.popis };
    else break;
  }
  if (o.status !== 200 || !o.j.url) throw new Error(o.j.chyba || `služba odpověděla ${o.status}`);
  return { cislo: o.j.cislo, url: o.j.url, snimek: d.snimek ? !!(telo.snimek && o.j.snimek) : null };
};

const API = { bezZminek, nadpisHlaseni, teloHlaseni, odkazNaGitHub, stavIssue, cisloZOdkazu, zmensi, naObrazovku, odesliHlaseni, MAX_POPIS, MIN_POPIS, SNIMEK };
OS.hlaseni = API;
if (typeof document === 'undefined') { if (typeof module !== 'undefined') module.exports = OS; return; }

// ── v prohlížeči ──
const meta = n => (document.querySelector(`meta[name="${n}"]`) || {}).content || '', REPO = meta('os-repo') || 'Eddlost/AutoEd', SLUZBA = meta('os-hlaseni');
const API_GH = 'https://api.github.com', prikazy = [], chyby = []; let stavFn = () => ({}), nabidnuto = false;
API.prikaz = n => { prikazy.push(n); if (prikazy.length > 15) prikazy.shift(); };
API.nastav = o => { if (o.stav) stavFn = o.stav; };
const cesta = s => String(s || '').replace(/\(?(?:https?|file):\/\/[^\s)]*\/([^/\s)]+)\)?/g, '($1)'); // bez celé adresy a cesty k souborům
const zapisChybu = (zprava, zasobnik) => { chyby.push({ zprava: cesta(zprava).slice(0, 300), kde: cesta(zasobnik).split('\n').slice(0, 4).join('\n').slice(0, 600), cas: new Date().toISOString().slice(11, 19) }); if (chyby.length > 5) chyby.shift(); if (!nabidnuto) { nabidnuto = true; setTimeout(nabidni, 300); } };
addEventListener('error', e => zapisChybu(e.message, e.error && e.error.stack));
addEventListener('unhandledrejection', e => zapisChybu('Nezachycená chyba: ' + (e.reason && e.reason.message || e.reason), e.reason && e.reason.stack));
const ZPET = document.querySelector('#platno') ? 'Zpět ke kreslení' : 'Zavřít';
const zarizeni = () => ZARIZENI.find(q => q === document.documentElement.dataset.zarizeni); // určí vykres/zarizeni.js podle dotyku a velikosti obrazovky, počítač nic neposílá
const technicke = () => { let s = {}; try { s = stavFn() || {}; } catch { /* stav není důležitý */ } return { adresa: location.origin + location.pathname, prohlizec: navigator.userAgent, okno: `${innerWidth} × ${innerHeight}`, jazyk: navigator.language, ...s, prikazy: [...prikazy], chyby: chyby.map(q => ({ ...q })) }; };

const el = (t, a = {}, ...d) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (k in e && !/^aria-|^data-/.test(k)) e[k] = v; else e.setAttribute(k, v); e.append(...d); return e; };
const ulozena = () => { try { return JSON.parse(localStorage.os_hlaseni || '[]'); } catch { return []; } };
const uloz = q => { const s = ulozena().filter(x => x.url !== q.url); s.unshift(q); try { localStorage.os_hlaseni = JSON.stringify(s.slice(0, 30)); } catch { /* soukromé okno */ } };
// ── plovoucí okénko ──
// Není to dialog přes celou stránku: výkres za ním je vidět a jde v něm dál kreslit.
const okno = el('section', { id: 'hlaseni', role: 'dialog', 'aria-labelledby': 'hlaseniNadpis', hidden: true }); document.body.append(okno);
let misto = null, pracovni = null; // poloha okénka; rozepsané hlášení přežije zavření
const srovnej = () => { if (okno.hidden) return; const r = okno.getBoundingClientRect(), w = Math.ceil(r.width), h = Math.ceil(r.height), [x, y] = naObrazovku(...(misto || [innerWidth - w - 306, 76]), w, h, innerWidth, innerHeight); okno.style.left = x + 'px'; okno.style.top = y + 'px'; };
addEventListener('resize', srovnej); new ResizeObserver(srovnej).observe(okno);
const zavri = () => { okno.hidden = true; const p = document.querySelector('#prikaz'); if (p) p.focus(); };
okno.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); zavri(); } }); // psaní v okénku nesmí spouštět příkazy výkresu
for (const u of ['change', 'contextmenu']) okno.addEventListener(u, e => e.stopPropagation());
okno.addEventListener('mousedown', e => { if (e.target.closest('button,a,input,textarea,summary,pre,label')) return; e.preventDefault(); const p = okno.querySelector('textarea'); if (p && !okno.contains(document.activeElement)) p.focus(); }); // klik vedle pole nevezme klávesnici rozepsané větě
const zahlavi = nadpis => {
  const z = el('header', { title: 'Tažením okénko posuneš' }, el('h2', { id: 'hlaseniNadpis', textContent: nadpis }), el('button', { className: 'zavri', type: 'button', 'aria-label': 'Zavřít', textContent: '×', onclick: zavri })); let od = null;
  z.onpointerdown = e => { if (e.button || e.target.closest('button')) return; od = [e.clientX - okno.offsetLeft, e.clientY - okno.offsetTop]; z.setPointerCapture(e.pointerId); };
  z.onpointermove = e => { if (!od) return; misto = [e.clientX - od[0], e.clientY - od[1]]; srovnej(); misto = [okno.offsetLeft, okno.offsetTop]; };
  z.onpointerup = z.onpointercancel = () => { od = null; }; return z;
};

// ── snímek ──
const plocha = (w, h) => { const c = el('canvas', { width: w, height: h }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
// Značka: světlý okraj pod výraznou čarou, aby byla vidět na tmavém i světlém výkresu. Klik bez tažení udělá kroužek.
const kresliZnacku = (x, body, sirka) => { x.lineCap = x.lineJoin = 'round'; for (const [barva, w] of [['#fff', sirka * 1.8], ['#ff2d55', sirka]]) { x.strokeStyle = barva; x.lineWidth = w; x.beginPath(); if (body.length < 2) x.arc(...body[0], sirka * 6, 0, 7); else body.forEach((b, i) => i ? x.lineTo(...b) : x.moveTo(...b)); x.stroke(); } };
const jeObrazek = f => /^image\//.test(f.type) && !/svg/.test(f.type);
const platnoVykresu = () => { const c = ['#platno', '#vrch'].map(q => document.querySelector(q)), [w, h] = zmensi(c[0].width, c[0].height), [k, x] = plocha(w, h); x.fillStyle = getComputedStyle(document.querySelector('#stred')).backgroundColor; x.fillRect(0, 0, w, h); for (const q of c) x.drawImage(q, 0, 0, w, h); return k; };
const zeSouboru = async f => { const b = await createImageBitmap(f), [w, h] = zmensi(b.width, b.height), [k, x] = plocha(w, h); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(b, 0, 0, w, h); b.close(); return k; };
const naJpeg = (c, q) => new Promise((ok, ne) => c.toBlob(b => b ? ok(b) : ne(new Error('snímek nejde uložit')), 'image/jpeg', q));
// JPEG do velikosti, kterou služba přijme: nejdřív se ubírá kvalita, potom rozměr
const zabal = async c => { for (let i = 0; i < 6; i++) { for (const q of [.88, .75, .6]) { const b = await naJpeg(c, q); if (b.size <= SNIMEK.bajtu) return b; } const [k, x] = plocha(Math.round(c.width * .75), Math.round(c.height * .75)); x.drawImage(c, 0, 0, k.width, k.height); c = k; } throw new Error('snímek je moc velký'); };
const base64 = b => new Promise((ok, ne) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => ne(r.error); r.readAsDataURL(b); });

const noveHlaseni = () => {
  let zaklad = null, znacky = [], tah = null;
  const popis = el('textarea', { id: 'hPopis', maxLength: MAX_POPIS, rows: 1, placeholder: 'Např.: Kóta nejde chytit na roh.' }), chyba = el('p', { className: 'hChyba', role: 'alert', hidden: true });
  const vyska = () => { popis.style.height = 'auto'; popis.style.height = popis.scrollHeight + 2 + 'px'; }, rekni = (t, ...d) => { chyba.replaceChildren(t, ...d); chyba.hidden = !t; };
  popis.oninput = () => { rekni(''); vyska(); }; popis.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat) f.requestSubmit(); } };
  // snímek
  const obraz = el('canvas', { className: 'hPlatno', 'aria-label': 'Snímek, tažením v něm označíš místo' }), zpet = el('button', { type: 'button', textContent: 'Vrátit značku', onclick: () => { znacky.pop(); prekresli(); popis.focus(); } });
  const soubor = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { if (soubor.files[0]) pridej(soubor.files[0]); soubor.value = ''; } });
  const sirka = () => Math.max(3, obraz.width / 260), prekresli = () => { const x = obraz.getContext('2d'); x.drawImage(zaklad, 0, 0); for (const z of znacky) kresliZnacku(x, z, sirka()); zpet.disabled = !znacky.length; };
  const nastavSnimek = c => { zaklad = c; znacky = []; tah = null; snimek.hidden = !c; if (c) { obraz.width = c.width; obraz.height = c.height; prekresli(); } rekni(''); popis.focus(); };
  const pridej = async z => { try { if (z !== 'vykres' && !jeObrazek(z)) throw new Error('Tohle není obrázek. Přidat jde PNG nebo JPEG.'); nastavSnimek(z === 'vykres' ? platnoVykresu() : await zeSouboru(z).catch(() => { throw new Error('Obrázek nejde přečíst. Zkus PNG nebo JPEG.'); })); } catch (e) { rekni(e.message); } };
  const bod = e => { const r = obraz.getBoundingClientRect(); return [(e.clientX - r.left) * obraz.width / r.width, (e.clientY - r.top) * obraz.height / r.height]; };
  obraz.onpointerdown = e => { if (e.button || tah !== null) return; e.preventDefault(); tah = e.pointerId; obraz.setPointerCapture(tah); znacky.push([bod(e)]); prekresli(); };
  obraz.onpointermove = e => { if (e.pointerId !== tah) return; const z = znacky[znacky.length - 1], b = bod(e); if (Math.hypot(b[0] - z[z.length - 1][0], b[1] - z[z.length - 1][1]) < sirka()) return; z.push(b); prekresli(); };
  obraz.onpointerup = obraz.onpointercancel = e => { if (e.pointerId === tah) tah = null; };
  const snimek = el('div', { className: 'hSnimek', hidden: true }, el('p', { className: 'hMale', textContent: 'Tažením označ místo, které zlobí. Snímek bude veřejný, zkontroluj, co na něm je.' }), obraz,
    el('div', { className: 'hRada' }, zpet, el('button', { type: 'button', textContent: 'Odebrat snímek', onclick: () => nastavSnimek(null) })));
  // technické údaje
  const tech = el('input', { type: 'checkbox', id: 'hTech', checked: true }), udaje = el('pre', { className: 'hNahled' }), pasti = el('input', { name: 'web', tabIndex: -1, autocomplete: 'off', className: 'hPast', 'aria-hidden': 'true' });
  const det = el('details', { ontoggle: () => { udaje.textContent = JSON.stringify(technicke(), null, 1); } }, el('summary', { textContent: 'Co se odešle s textem' }), el('label', { className: 'hZaskrt' }, tech, ' Technické údaje: prohlížeč, posledních 15 příkazů a chyby programu'), udaje, ...(zarizeni() ? [el('p', { className: 'hMale', textContent: `Hlášení dostane štítek „${zarizeni()}“, ať víme, kde chyba vznikla.` })] : []));
  const odeslat = el('button', { type: 'submit', className: 'hl', textContent: 'Odeslat', title: 'Enter' });
  const f = el('form', { noValidate: true }, el('label', { htmlFor: 'hPopis', textContent: 'Co se stalo?' }), popis, chyba,
    el('div', { className: 'hRada' }, ...(document.querySelector('#platno') ? [el('button', { type: 'button', textContent: 'Vyfotit výkres', onclick: () => pridej('vykres') })] : []), el('button', { type: 'button', textContent: 'Vybrat obrázek', onclick: () => soubor.click() }), el('span', { className: 'hMale', textContent: 'nebo ho sem vlož či přetáhni' }), soubor),
    snimek, det, pasti, el('p', { className: 'hMale' }, 'Hlášení je veřejné na GitHubu. Nepiš do něj osobní údaje. Soubor s výkresem se neposílá.'),
    el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: 'Moje hlášení', onclick: moje }), odeslat));
  f.onsubmit = async e => {
    e.preventDefault(); if (odeslat.disabled) return; rekni(''); const text = popis.value.trim(), jenSnimek = !text && zaklad && znacky.length > 0;
    if (text.length < MIN_POPIS && !jenSnimek) { rekni(zaklad ? 'Napiš pár slov, co se stalo, nebo označ místo na snímku.' : 'Napiš pár slov, co se stalo.'); popis.focus(); return; }
    if (pasti.value) { zavri(); return; } // vyplnil ho robot
    const d = { popis: text || 'Označené místo na snímku.', technicke: tech.checked ? technicke() : null, zarizeni: zarizeni() }; odeslat.disabled = true; odeslat.textContent = 'Odesílám…'; let foto = null;
    try {
      // bez služby: okno s GitHubem se musí otevřít hned po kliknutí, jinak ho prohlížeč zablokuje
      if (!SLUZBA) { window.open(odkazNaGitHub(REPO, d), '_blank', 'noopener'); if (zaklad) foto = await zabal(obraz); pracovni = null; return ukazGitHub(foto); }
      if (zaklad) foto = await zabal(obraz);
      const v = await odesliHlaseni({ ...d, web: pasti.value, ...(foto ? { snimek: await base64(foto), jenSnimek: jenSnimek || undefined } : {}) }, async telo => { const r = await fetch(SLUZBA.replace(/\/$/, '') + '/hlaseni', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(telo) }); return { status: r.status, j: await r.json().catch(() => ({})) }; });
      const q = { url: v.url, cislo: v.cislo, nadpis: nadpisHlaseni(d.popis), kdy: new Date().toISOString().slice(0, 10) }; uloz(q); pracovni = null; hotovo(q, v.snimek === false ? foto : null);
    } catch (err) { okno.hidden = false; rekni('Odeslání se nepovedlo (' + err.message + '). Zkus to znovu, nebo hlášení založ přímo na GitHubu.', ' ', el('a', { href: odkazNaGitHub(REPO, d), target: '_blank', rel: 'noopener', textContent: 'Otevřít GitHub' })); }
    finally { odeslat.disabled = false; odeslat.textContent = 'Odeslat'; }
  };
  return { f, popis, pridej, vyska };
};
// Obrázek vložený nebo puštěný kamkoli na stránku patří do otevřeného okénka, ne do výkresu.
const zadano = () => !okno.hidden && pracovni && okno.contains(pracovni.f) ? pracovni : null, zPrenosu = d => [...(d && d.files || [])];
// Výsledek a Moje hlášení zavře Esc i tehdy, když si klávesnici mezitím vzal výkres. Rozepsané hlášení ne: tam Esc patří příkazu.
addEventListener('keydown', e => { if (e.key === 'Escape' && !okno.hidden && !okno.contains(e.target) && !zadano()) okno.hidden = true; }, true);
addEventListener('paste', e => { const p = zadano(), o = p && zPrenosu(e.clipboardData).find(jeObrazek); if (!o) return; e.preventDefault(); e.stopPropagation(); p.pridej(o); }, true);
addEventListener('drop', e => { const p = zadano(), s = zPrenosu(e.dataTransfer), uvnitr = okno.contains(e.target); if (!p || !uvnitr && !(s.length && s.every(jeObrazek))) return; if (!s.length && e.target.tagName === 'TEXTAREA') { e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); if (s.length) p.pridej(s[0]); }, true);
const odkazRadek = url => { const kop = el('button', { type: 'button', textContent: 'Kopírovat odkaz', onclick: async () => { try { await navigator.clipboard.writeText(url); kop.textContent = 'Zkopírováno'; } catch { kop.textContent = 'Zkopíruj ho ručně'; } } }); return el('p', { className: 'hOdkaz' }, el('a', { href: url, target: '_blank', rel: 'noopener', textContent: url }), kop); };
// Snímek, který se nepodařilo přiložit: uživatel si ho stáhne a přetáhne do komentáře sám
const bezSnimku = foto => { if (!foto) return []; const u = URL.createObjectURL(foto); return [el('p', { className: 'hPozor' }, 'Snímek se nepodařilo přiložit. Stáhni ho a na GitHubu ho přetáhni do hlášení nebo komentáře (potřebuješ účet). ', el('a', { href: u, download: 'snimek-chyby.jpg', textContent: 'Stáhnout snímek' }))]; };
const hotovo = (q, foto) => obsah(`Díky! Hlášení č. ${q.cislo} je odeslané.`, ...bezSnimku(foto),
  el('p', {}, 'Agent ho projde do druhého dne. Když chybu potvrdí, připraví opravu. Stav hlášení sleduješ na tomto odkazu:'), odkazRadek(q.url),
  el('p', { className: 'hMale' }, 'Odkaz najdeš i později: Nahlásit chybu → Moje hlášení. Na GitHubu můžeš hlášení doplnit komentářem.'),
  el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: 'Moje hlášení', onclick: moje }), el('button', { type: 'button', className: 'hl', textContent: ZPET, onclick: zavri })));
const ukazGitHub = foto => { const vstup = el('input', { placeholder: `https://github.com/${REPO}/issues/…`, 'aria-label': 'Odkaz na hlášení' });
  obsah('Dokonči hlášení na GitHubu', ...bezSnimku(foto), el('p', {}, 'V nové kartě se otevřel GitHub s vyplněným hlášením. Klikni tam na Create (Vytvořit). Potřebuješ účet na GitHubu.'),
    el('p', {}, 'Agent hlášení projde do druhého dne. Když chybu potvrdí, připraví opravu. Odkaz z adresního řádku vlož sem a AutoEd ti bude ukazovat stav:'), vstup,
    el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: ZPET, onclick: zavri }), el('button', { type: 'button', className: 'hl', textContent: 'Uložit odkaz', onclick: () => { const c = cisloZOdkazu(vstup.value); if (!c) { vstup.setCustomValidity('Tohle není odkaz na issue na GitHubu.'); vstup.reportValidity(); return; } uloz({ url: vstup.value.trim().split(/[?#]/)[0], cislo: c.cislo, nadpis: 'Hlášení č. ' + c.cislo, kdy: new Date().toISOString().slice(0, 10) }); moje(); } }))); };
async function moje() {
  const s = ulozena(), seznam = el('ul', { className: 'hSeznam' });
  obsah('Moje hlášení', s.length ? seznam : el('p', {}, 'Zatím jsi z tohoto prohlížeče nic nenahlásil.'), el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: pracovni ? 'Zpět k hlášení' : 'Nové hlášení', onclick: otevri }), el('button', { type: 'button', className: 'hl', textContent: ZPET, onclick: zavri })));
  for (const q of s) { const st = el('span', { className: 'hStav', textContent: 'zjišťuji…' }); seznam.append(el('li', {}, el('a', { href: q.url, target: '_blank', rel: 'noopener', textContent: `č. ${q.cislo}: ${q.nadpis.replace(/^Hlášení: /, '')}` }), st, el('small', { textContent: q.kdy }))); const c = cisloZOdkazu(q.url), adresa = c && API_GH + `/repos/${c.repo}/issues/${c.cislo}`;
    if (c) fetch(adresa, { headers: { accept: 'application/vnd.github+json' } }).then(r => r.ok ? r.json() : null).then(i => { const x = stavIssue(i); st.textContent = i ? x.text : 'stav teď nejde zjistit'; st.dataset.druh = x.druh; }).catch(() => { st.textContent = 'stav teď nejde zjistit'; }); }
}
function obsah(nadpis, ...d) { const mel = okno.contains(document.activeElement); okno.replaceChildren(zahlavi(nadpis), ...d); okno.hidden = false; srovnej(); const b = mel && okno.querySelector('.hl'); if (b) b.focus(); } // když okénko mělo klávesnici, Esc a Enter fungují i dál
function otevri() { pracovni = pracovni || noveHlaseni(); obsah('Nahlásit chybu', pracovni.f); pracovni.vyska(); pracovni.popis.focus(); }
// Po chybě programu se jednou nabídne nahlášení
function nabidni() { if (!okno.hidden) return; const t = el('div', { id: 'hNabidka', role: 'status' }, 'Něco se v programu pokazilo. ', el('button', { type: 'button', textContent: 'Nahlásit chybu', onclick: () => { t.remove(); otevri(); } }), el('button', { type: 'button', 'aria-label': 'Zavřít', textContent: '×', onclick: () => t.remove() })); document.body.append(t); setTimeout(() => t.remove(), 20000); }
Object.assign(API, { otevri, moje, technicke });
})(typeof window !== 'undefined' ? window : globalThis);
