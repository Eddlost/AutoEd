// Nahlášení chyby. Uživatel popíše problém, z hlášení vznikne veřejné issue na GitHubu a uživatel dostane odkaz, kde sleduje stav.
// Síť se použije jen po kliknutí na Odeslat (a pro stav vlastních hlášení). Výkres se nikdy neposílá.
// Nastavení v index.html: <meta name="os-hlaseni" content="adresa služby"> (Cloudflare Worker z hlaseni/sluzba.mjs)
// a <meta name="os-repo" content="Eddlost/AutoEd">. Bez adresy služby se otevře předvyplněné issue na GitHubu.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? {} : (root.OS = root.OS || {});
const MAX_POPIS = 5000, MAX_TECH = 20000;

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
const odkazNaGitHub = (repo, d) => { const u = t => `https://github.com/${repo}/issues/new?title=${encodeURIComponent(nadpisHlaseni(d.popis))}&labels=${encodeURIComponent('hlášení')}&body=${encodeURIComponent(t)}`; let x = u(teloHlaseni(d)); if (x.length > 7500 && d.technicke) x = u(teloHlaseni({ ...d, technicke: { zkraceno: true, prohlizec: d.technicke.prohlizec, chyby: (d.technicke.chyby || []).slice(-2) } })); return x.length > 7500 ? u(teloHlaseni({ ...d, technicke: null })) : x; };
// Stav issue z GitHub API pro uživatele
const stavIssue = i => { if (!i || !i.state) return { text: 'Neznámý', druh: 'neznamy' }; const l = (i.labels || []).map(q => (q.name || q).toLowerCase());
  if (i.state === 'closed') return i.state_reason === 'not_planned' ? { text: 'Uzavřeno bez opravy', druh: 'zamitnuto' } : { text: 'Opraveno', druh: 'hotovo' };
  if (l.some(q => /v řešení|in progress/.test(q)) || i.pull_request) return { text: 'Agent na opravě pracuje', druh: 'resi' };
  if (l.some(q => /potvrzeno|bug|chyba/.test(q))) return { text: 'Chyba potvrzená', druh: 'potvrzeno' };
  return { text: 'Přijato, čeká na posouzení', druh: 'prijato' }; };
const cisloZOdkazu = s => { const m = /github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)/.exec(s || ''); return m ? { repo: m[1], cislo: +m[2] } : null; };

const API = { bezZminek, nadpisHlaseni, teloHlaseni, odkazNaGitHub, stavIssue, cisloZOdkazu, MAX_POPIS };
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
const technicke = () => { let s = {}; try { s = stavFn() || {}; } catch { /* stav není důležitý */ } return { adresa: location.origin + location.pathname, prohlizec: navigator.userAgent, okno: `${innerWidth} × ${innerHeight}`, jazyk: navigator.language, ...s, prikazy: [...prikazy], chyby: chyby.map(q => ({ ...q })) }; };

const el = (t, a = {}, ...d) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (k in e && !/^aria-|^data-/.test(k)) e[k] = v; else e.setAttribute(k, v); e.append(...d); return e; };
const ulozena = () => { try { return JSON.parse(localStorage.os_hlaseni || '[]'); } catch { return []; } };
const uloz = q => { const s = ulozena().filter(x => x.url !== q.url); s.unshift(q); try { localStorage.os_hlaseni = JSON.stringify(s.slice(0, 30)); } catch { /* soukromé okno */ } };
const okno = el('dialog', { id: 'hlaseni', 'aria-labelledby': 'hlaseniNadpis' }); document.body.append(okno);
okno.addEventListener('keydown', e => e.stopPropagation()); // psaní do formuláře nesmí spouštět příkazy výkresu
okno.addEventListener('close', () => { const p = document.querySelector('#prikaz'); if (p) p.focus(); });
const zavri = el('button', { className: 'zavri', type: 'button', 'aria-label': 'Zavřít', textContent: '×', onclick: () => okno.close() });

const formular = () => {
  const popis = el('textarea', { id: 'hPopis', required: true, oninput: () => { chyba.hidden = true; }, maxLength: MAX_POPIS, rows: 4, placeholder: 'Např.: Po stisku Tab nešlo zadat druhý rozměr místnosti.' }), ocek = el('textarea', { id: 'hOcek', maxLength: 2000, rows: 2, placeholder: 'Např.: Místnost 4000 × 3000 mm.' }), kroky = el('textarea', { id: 'hKroky', maxLength: 2000, rows: 2, placeholder: 'Např.: MS, klik do plochy, 4000, Tab, 3000, Enter.' });
  const tech = el('input', { type: 'checkbox', id: 'hTech', checked: true }), nahled = el('pre', { className: 'hNahled' }), pasti = el('input', { name: 'web', tabIndex: -1, autocomplete: 'off', className: 'hPast', 'aria-hidden': 'true' });
  const chyba = el('p', { className: 'hChyba', role: 'alert', hidden: true }), odeslat = el('button', { type: 'submit', className: 'hl', textContent: 'Odeslat hlášení' });
  const det = el('details', {}, el('summary', { textContent: 'Co přesně se odešle' }), nahled); const obnov = () => { nahled.textContent = JSON.stringify(technicke(), null, 1); }; obnov(); det.ontoggle = obnov;
  const f = el('form', { method: 'dialog', noValidate: true },
    el('p', { className: 'hSlib' }, 'Hlášení přečte AI agent. Když chybu potvrdí, hned začne pracovat na opravě. Opravu před vydáním zkontroluje autor programu. Stav hlášení uvidíš na odkazu, který dostaneš po odeslání.'),
    el('label', { htmlFor: 'hPopis', textContent: 'Co se stalo? *' }), popis, el('label', { htmlFor: 'hOcek', textContent: 'Co jsi čekal?' }), ocek, el('label', { htmlFor: 'hKroky', textContent: 'Jak to zopakovat?' }), kroky,
    el('label', { className: 'hZaskrt' }, tech, ' Přiložit technické údaje: prohlížeč, posledních 15 příkazů a chyby programu'), det, pasti,
    el('p', { className: 'hVerejne' }, 'Hlášení je veřejné na GitHubu. Nepiš do něj jména, adresy ani jiné osobní údaje. Výkres se neposílá.'), chyba,
    el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: 'Moje hlášení', onclick: moje }), odeslat));
  f.onsubmit = async e => {
    e.preventDefault(); chyba.hidden = true; const d = { popis: popis.value.trim(), ocekavani: ocek.value.trim(), kroky: kroky.value.trim(), technicke: tech.checked ? technicke() : null };
    if (d.popis.length < 10) { chyba.textContent = 'Popiš problém aspoň jednou větou.'; chyba.hidden = false; popis.focus(); return; }
    if (pasti.value) { okno.close(); return; } // vyplnil ho robot
    if (!SLUZBA) { window.open(odkazNaGitHub(REPO, d), '_blank', 'noopener'); return ukazGitHub(); }
    odeslat.disabled = true; odeslat.textContent = 'Odesílám…';
    try {
      const r = await fetch(SLUZBA.replace(/\/$/, '') + '/hlaseni', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...d, web: pasti.value }) }), j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.chyba || `služba odpověděla ${r.status}`);
      const q = { url: j.url, cislo: j.cislo, nadpis: nadpisHlaseni(d.popis), kdy: new Date().toISOString().slice(0, 10) }; uloz(q); hotovo(q);
    } catch (err) { chyba.textContent = 'Odeslání se nepovedlo (' + err.message + '). Zkus to znovu, nebo hlášení založ přímo na GitHubu.'; chyba.append(' ', el('a', { href: odkazNaGitHub(REPO, d), target: '_blank', rel: 'noopener', textContent: 'Otevřít GitHub' })); chyba.hidden = false; }
    finally { odeslat.disabled = false; odeslat.textContent = 'Odeslat hlášení'; }
  };
  return [f, popis];
};
const odkazRadek = url => { const kop = el('button', { type: 'button', textContent: 'Kopírovat odkaz', onclick: async () => { try { await navigator.clipboard.writeText(url); kop.textContent = 'Zkopírováno'; } catch { kop.textContent = 'Zkopíruj ho ručně'; } } }); return el('p', { className: 'hOdkaz' }, el('a', { href: url, target: '_blank', rel: 'noopener', textContent: url }), kop); };
const hotovo = q => obsah(el('h2', { id: 'hlaseniNadpis', textContent: `Díky! Hlášení č. ${q.cislo} je odeslané.` }),
  el('p', {}, 'Agent ho posoudí. Když je chyba relevantní, začne na opravě pracovat hned. Stav hlášení sleduješ na tomto odkazu:'), odkazRadek(q.url),
  el('p', { className: 'hMale' }, 'Odkaz najdeš i později: Nahlásit chybu → Moje hlášení. Na GitHubu můžeš hlášení doplnit komentářem.'),
  el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: 'Moje hlášení', onclick: moje }), el('button', { type: 'button', className: 'hl', textContent: 'Zpět ke kreslení', onclick: () => okno.close() })));
const ukazGitHub = () => { const vstup = el('input', { placeholder: `https://github.com/${REPO}/issues/…`, 'aria-label': 'Odkaz na hlášení' });
  obsah(el('h2', { id: 'hlaseniNadpis', textContent: 'Dokonči hlášení na GitHubu' }), el('p', {}, 'V nové kartě se otevřel GitHub s vyplněným hlášením. Klikni tam na Create (Vytvořit). Potřebuješ účet na GitHubu.'),
    el('p', {}, 'Agent hlášení posoudí. Když je chyba relevantní, začne na opravě pracovat hned. Odkaz z adresního řádku vlož sem a AutoEd ti bude ukazovat stav:'), vstup,
    el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: 'Zpět ke kreslení', onclick: () => okno.close() }), el('button', { type: 'button', className: 'hl', textContent: 'Uložit odkaz', onclick: () => { const c = cisloZOdkazu(vstup.value); if (!c) { vstup.setCustomValidity('Tohle není odkaz na issue na GitHubu.'); vstup.reportValidity(); return; } uloz({ url: vstup.value.trim().split(/[?#]/)[0], cislo: c.cislo, nadpis: 'Hlášení č. ' + c.cislo, kdy: new Date().toISOString().slice(0, 10) }); moje(); } }))); };
async function moje() {
  const s = ulozena(), seznam = el('ul', { className: 'hSeznam' });
  obsah(el('h2', { id: 'hlaseniNadpis', textContent: 'Moje hlášení' }), s.length ? seznam : el('p', {}, 'Zatím jsi z tohoto prohlížeče nic nenahlásil.'), el('div', { className: 'hTlacitka' }, el('button', { type: 'button', textContent: 'Nové hlášení', onclick: otevri }), el('button', { type: 'button', className: 'hl', textContent: 'Zpět ke kreslení', onclick: () => okno.close() })));
  for (const q of s) { const st = el('span', { className: 'hStav', textContent: 'zjišťuji…' }); seznam.append(el('li', {}, el('a', { href: q.url, target: '_blank', rel: 'noopener', textContent: `č. ${q.cislo}: ${q.nadpis.replace(/^Hlášení: /, '')}` }), st, el('small', { textContent: q.kdy }))); const c = cisloZOdkazu(q.url), adresa = c && API_GH + `/repos/${c.repo}/issues/${c.cislo}`;
    if (c) fetch(adresa, { headers: { accept: 'application/vnd.github+json' } }).then(r => r.ok ? r.json() : null).then(i => { const x = stavIssue(i); st.textContent = i ? x.text : 'stav teď nejde zjistit'; st.dataset.druh = x.druh; }).catch(() => { st.textContent = 'stav teď nejde zjistit'; }); }
}
function obsah(...d) { okno.replaceChildren(zavri, ...d); if (!okno.open) okno.showModal(); }
function otevri() { const [f, popis] = formular(); obsah(el('h2', { id: 'hlaseniNadpis', textContent: 'Nahlásit chybu' }), f); popis.focus(); }
// Po chybě programu se jednou nabídne nahlášení
function nabidni() { if (okno.open) return; const t = el('div', { id: 'hNabidka', role: 'status' }, 'Něco se v programu pokazilo. ', el('button', { type: 'button', textContent: 'Nahlásit chybu', onclick: () => { t.remove(); otevri(); } }), el('button', { type: 'button', 'aria-label': 'Zavřít', textContent: '×', onclick: () => t.remove() })); document.body.append(t); setTimeout(() => t.remove(), 20000); }
Object.assign(API, { otevri, moje, technicke });
})(typeof window !== 'undefined' ? window : globalThis);
