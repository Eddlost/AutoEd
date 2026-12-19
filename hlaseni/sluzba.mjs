// Služba pro tlačítko „Nahlásit chybu“ (Cloudflare Worker, bez balíčků).
// Přijme hlášení z AutoEd a založí z něj issue na GitHubu. Uživatel nepotřebuje účet na GitHubu.
// Limit drží KV HLASENI_LIMIT (pro všechny instance služby); bez KV jen paměť jedné instance.
// Nastavení (Settings → Variables): tajemství GITHUB_TOKEN (fine-grained token, jen tento repozitář, Issues: Read and write),
// proměnné REPO (např. Eddlost/AutoEd) a ALLOWED_ORIGINS (adresy webu oddělené čárkou). Postup je v hlaseni/README.md.

const MAX = { popis: 5000, ocekavani: 2000, kroky: 2000, technicke: 20000 };
const LIMIT = { okno: 24 * 60 * 60 * 1000, pocet: 10 }; // nejvýš 10 hlášení za 24 hodin z jedné adresy (Eda 19. 12. 2026)
const zasahy = new Map();

const bezZminek = s => String(s || '').replace(/@(?=[\w-])/g, '@\u200b').replace(/\r\n?/g, '\n');
const citace = s => bezZminek(s).trim().split('\n').map(r => '> ' + r).join('\n');
export const nadpis = popis => { const r = bezZminek(popis).trim().split('\n')[0].replace(/\s+/g, ' '); return 'Hlášení: ' + (r.length > 80 ? r.slice(0, 79) + '…' : r || 'bez popisu'); };
export const telo = d => {
  const o = ['**Co se stalo**', citace(d.popis)];
  if ((d.ocekavani || '').trim()) o.push('', '**Co uživatel čekal**', citace(d.ocekavani));
  if ((d.kroky || '').trim()) o.push('', '**Jak to zopakovat**', citace(d.kroky));
  if (d.technicke) o.push('', '<details><summary>Technické údaje</summary>', '', '```json', bezZminek(JSON.stringify(d.technicke, null, 1)).replace(/```/g, "'''").slice(0, MAX.technicke), '```', '</details>');
  o.push('', '---', '_Odesláno z AutoEd tlačítkem Nahlásit chybu._'); return o.join('\n');
};
// Kontrola vstupu. Vrátí text chyby, nebo null.
export { LIMIT };
const zkontroluj = d => {
  if (!d || typeof d !== 'object') return 'Chybí obsah hlášení.';
  if (typeof d.popis !== 'string' || d.popis.trim().length < 10) return 'Popis je moc krátký.';
  for (const k of ['popis', 'ocekavani', 'kroky']) if (d[k] != null && (typeof d[k] !== 'string' || d[k].length > MAX[k])) return `Pole ${k} je moc dlouhé.`;
  if (d.technicke != null && (typeof d.technicke !== 'object' || JSON.stringify(d.technicke).length > MAX.technicke)) return 'Technické údaje jsou moc velké.';
  return null;
};
const povoleno = (ip, ted = Date.now()) => { const z = (zasahy.get(ip) || []).filter(t => ted - t < LIMIT.okno); if (z.length >= LIMIT.pocet) { zasahy.set(ip, z); return false; } z.push(ted); zasahy.set(ip, z); if (zasahy.size > 5000) zasahy.clear(); return true; };

// Limit napříč instancemi: KV klíč ip:<adresa> drží časy hlášení za posledních 24 h. Bez KV zůstává paměť jedné instance.
const povolenoVsude = async (env, ip, ted = Date.now()) => {
  if (!env.HLASENI_LIMIT) return povoleno(ip, ted);
  const k = 'ip:' + ip; let z = []; try { z = JSON.parse(await env.HLASENI_LIMIT.get(k) || '[]'); } catch { z = []; } // starý záznam '1' = jedno hlášení
  if (!Array.isArray(z)) z = [ted]; z = z.filter(t => typeof t === 'number' && ted - t < LIMIT.okno);
  if (z.length >= LIMIT.pocet) return false;
  z.push(ted); await env.HLASENI_LIMIT.put(k, JSON.stringify(z), { expirationTtl: LIMIT.okno / 1000 }); return true;
};

export default {
  async fetch(req, env) {
    const puvody = String(env.ALLOWED_ORIGINS || 'https://eddlost.github.io').split(',').map(s => s.trim()).filter(Boolean), puvod = req.headers.get('origin') || '';
    const cors = { 'access-control-allow-origin': puvody.includes(puvod) ? puvod : puvody[0], 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
    const odpoved = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (url.pathname !== '/hlaseni' || req.method !== 'POST') return odpoved({ chyba: 'Neznámá adresa.' }, 404);
    if (!puvody.includes(puvod)) return odpoved({ chyba: 'Hlášení jde poslat jen z AutoEd.' }, 403);
    if (!env.GITHUB_TOKEN) return odpoved({ chyba: 'Služba nemá nastavený token.' }, 500);
    if (Number(req.headers.get('content-length') || 0) > 40000) return odpoved({ chyba: 'Hlášení je moc velké.' }, 413);
    let d; try { d = JSON.parse(await req.text()); } catch { return odpoved({ chyba: 'Hlášení nejde přečíst.' }, 400); }
    if (d && d.web) return odpoved({ chyba: 'Odmítnuto.' }, 400); // past na roboty
    const chyba = zkontroluj(d); if (chyba) return odpoved({ chyba }, 400);
    if (!(await povolenoVsude(env, req.headers.get('cf-connecting-ip') || 'neznama'))) return odpoved({ chyba: 'Z této adresy přišlo za posledních 24 hodin už 10 hlášení. Další můžeš poslat zítra.' }, 429);
    const repo = env.REPO || 'Eddlost/AutoEd', zalozit = labels => fetch(`https://api.github.com/repos/${repo}/issues`, { method: 'POST', headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'autoed-hlaseni', 'x-github-api-version': '2022-11-28' }, body: JSON.stringify({ title: nadpis(d.popis), body: telo(d), ...(labels ? { labels } : {}) }) });
    let r = await zalozit(['hlášení']); if (r.status === 422 || r.status === 403) r = await zalozit(null); // štítek chybí nebo ho token nesmí přidat
    if (!r.ok) return odpoved({ chyba: 'GitHub hlášení nepřijal.' }, 502);
    const i = await r.json(); return odpoved({ cislo: i.number, url: i.html_url });
  },
};
