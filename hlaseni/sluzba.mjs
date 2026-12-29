// Služba pro tlačítko „Nahlásit chybu“ (Cloudflare Worker, bez balíčků).
// Přijme hlášení z AutoEd a založí z něj issue na GitHubu. Uživatel nepotřebuje účet na GitHubu.
// Limit drží KV HLASENI_LIMIT (pro všechny instance služby); bez KV jen paměť jedné instance.
// Do stejného KV se ukládá snímek (klíč snimek:<náhodný klíč>). Issue na něj odkazuje, služba ho vydá na GET /snimek/<klíč>.jpg.
// Bez KV nebo když uložení selže, založí se hlášení bez snímku a odpověď má snimek: false.
// Nastavení (Settings → Variables): tajemství GITHUB_TOKEN (fine-grained token, jen tento repozitář, Issues: Read and write),
// proměnné REPO (např. Eddlost/AutoEd) a ALLOWED_ORIGINS (adresy webu oddělené čárkou). Postup je v hlaseni/README.md.

const MAX = { popis: 5000, ocekavani: 2000, kroky: 2000, technicke: 20000, telo: 40000 }, MIN_POPIS = 3;
// 400 kB na snímek: v bezplatném 1 GB místa v KV je to nejmíň 2 600 snímků. Po 180 dnech se snímek smaže sám.
const SNIMEK = { bajtu: 400 * 1024, strana: 2000, dnu: 180 }, MAX_BASE64 = Math.ceil(SNIMEK.bajtu / 3) * 4;
const LIMIT = { okno: 24 * 60 * 60 * 1000, pocet: 10 }; // nejvýš 10 hlášení za 24 hodin z jedné adresy (Eda 19. 12. 2026)
const ZARIZENI = ['tablet', 'telefon']; // jediné štítky, které si klient smí vybrat; cokoli jiného služba mlčky vynechá
const zasahy = new Map();

const bezZminek = s => String(s || '').replace(/@(?=[\w-])/g, '@\u200b').replace(/\r\n?/g, '\n');
const citace = s => bezZminek(s).trim().split('\n').map(r => '> ' + r).join('\n');
export const nadpis = popis => { const r = bezZminek(popis).trim().split('\n')[0].replace(/\s+/g, ' '); return 'Hlášení: ' + (r.length > 80 ? r.slice(0, 79) + '…' : r || 'bez popisu'); };
export const telo = d => {
  const o = ['**Co se stalo**', citace(d.popis)];
  if ((d.ocekavani || '').trim()) o.push('', '**Co uživatel čekal**', citace(d.ocekavani));
  if ((d.kroky || '').trim()) o.push('', '**Jak to zopakovat**', citace(d.kroky));
  if (d.technicke) o.push('', '<details><summary>Technické údaje</summary>', '', '```json', bezZminek(JSON.stringify(d.technicke, null, 1)).replace(/```/g, "'''").slice(0, MAX.technicke), '```', '</details>');
  if (d.snimekUrl) o.push('', '**Snímek**', '', `![snímek](${d.snimekUrl})`);
  o.push('', '---', '_Odesláno z AutoEd tlačítkem Nahlásit chybu._'); return o.join('\n');
};
// Kontrola vstupu. Vrátí text chyby, nebo null.
export { LIMIT, SNIMEK };
// Snímek z textu base64. Přijme jen celý JPEG podle obsahu souboru, do dané velikosti a rozměru. Jinak vrátí null.
export const prectiSnimek = s => {
  if (typeof s !== 'string' || !s || s.length > MAX_BASE64) return null;
  let b; try { const t = atob(s); b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); } catch { return null; }
  const n = b.length; if (n < 20 || n > SNIMEK.bajtu || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff || b[n - 2] !== 0xff || b[n - 1] !== 0xd9) return null;
  for (let i = 2; i + 9 < n && b[i] === 0xff;) { // úseky JPEG až po SOF, kde je rozměr
    const z = b[i + 1], delka = b[i + 2] << 8 | b[i + 3]; if (z === 0xda || delka < 2) return null;
    if (z >= 0xc0 && z <= 0xcf && z !== 0xc4 && z !== 0xc8 && z !== 0xcc) { const v = b[i + 5] << 8 | b[i + 6], w = b[i + 7] << 8 | b[i + 8]; return v && w && v <= SNIMEK.strana && w <= SNIMEK.strana ? b : null; }
    i += 2 + delka;
  }
  return null;
};
// Uloží snímek a vrátí jeho klíč. Když KV chybí nebo má vyčerpaný denní limit, vrátí null a hlášení odejde bez snímku.
const ulozSnimek = async (env, b) => { if (!env.HLASENI_LIMIT) return null; const k = [...crypto.getRandomValues(new Uint8Array(16))].map(q => q.toString(16).padStart(2, '0')).join(''); try { await env.HLASENI_LIMIT.put('snimek:' + k, b.buffer, { expirationTtl: SNIMEK.dnu * 86400 }); return k; } catch { return null; } };
const zkontroluj = d => {
  if (!d || typeof d !== 'object') return 'Chybí obsah hlášení.';
  if (typeof d.popis !== 'string' || d.popis.trim().length < MIN_POPIS) return 'Popis je moc krátký.';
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
  z.push(ted); try { await env.HLASENI_LIMIT.put(k, JSON.stringify(z), { expirationTtl: LIMIT.okno / 1000 }); } catch { return povoleno(ip, ted); } return true; // KV má denní limit zápisů, hlášení kvůli němu nesmí spadnout
};

export default {
  async fetch(req, env) {
    const puvody = String(env.ALLOWED_ORIGINS || 'https://eddlost.github.io').split(',').map(s => s.trim()).filter(Boolean), puvod = req.headers.get('origin') || '';
    const cors = { 'access-control-allow-origin': puvody.includes(puvod) ? puvod : puvody[0], 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
    const odpoved = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const klic = req.method === 'GET' && /^\/snimek\/([0-9a-f]{32})\.jpg$/.exec(url.pathname);
    if (klic) { // obrázek čte GitHub i každý, kdo otevře issue, proto bez kontroly původu
      const b = env.HLASENI_LIMIT && await env.HLASENI_LIMIT.get('snimek:' + klic[1], 'arrayBuffer'); if (!b) return odpoved({ chyba: 'Snímek neexistuje.' }, 404);
      return new Response(b, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'public, max-age=86400' } });
    }
    if (url.pathname !== '/hlaseni' || req.method !== 'POST') return odpoved({ chyba: 'Neznámá adresa.' }, 404);
    if (!puvody.includes(puvod)) return odpoved({ chyba: 'Hlášení jde poslat jen z AutoEd.' }, 403);
    if (!env.GITHUB_TOKEN) return odpoved({ chyba: 'Služba nemá nastavený token.' }, 500);
    if (Number(req.headers.get('content-length') || 0) > MAX.telo + MAX_BASE64) return odpoved({ chyba: 'Hlášení je moc velké.' }, 413);
    let d; try { const t = await req.text(); if (t.length > MAX.telo + MAX_BASE64) return odpoved({ chyba: 'Hlášení je moc velké.' }, 413); d = JSON.parse(t); } catch { return odpoved({ chyba: 'Hlášení nejde přečíst.' }, 400); }
    if (d && d.web) return odpoved({ chyba: 'Odmítnuto.' }, 400); // past na roboty
    const chyba = zkontroluj(d); if (chyba) return odpoved({ chyba }, 400);
    const foto = d.snimek == null ? null : prectiSnimek(d.snimek); if (d.snimek != null && !foto) return odpoved({ chyba: 'Snímek není platný obrázek JPEG do 400 kB.' }, 415); // klient pošle hlášení znovu bez něj
    if (!(await povolenoVsude(env, req.headers.get('cf-connecting-ip') || 'neznama'))) return odpoved({ chyba: 'Z této adresy přišlo za posledních 24 hodin už 10 hlášení. Další můžeš poslat zítra.' }, 429);
    const ulozeny = foto && await ulozSnimek(env, foto), text = telo({ ...d, snimekUrl: ulozeny ? `${url.origin}/snimek/${ulozeny}.jpg` : null });
    const repo = env.REPO || 'Eddlost/AutoEd', zalozit = labels => fetch(`https://api.github.com/repos/${repo}/issues`, { method: 'POST', headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'autoed-hlaseni', 'x-github-api-version': '2022-11-28' }, body: JSON.stringify({ title: nadpis(d.popis), body: text, ...(labels ? { labels } : {}) }) });
    const odmitl = () => r.status === 422 || r.status === 403, zarizeni = ZARIZENI.find(q => q === d.zarizeni); let r = await zalozit(['hlášení', ...(zarizeni ? [zarizeni] : [])]);
    if (odmitl() && zarizeni) r = await zalozit(['hlášení']); if (odmitl()) r = await zalozit(null); // štítek chybí nebo ho token nesmí přidat
    if (!r.ok && ulozeny) await env.HLASENI_LIMIT.delete('snimek:' + ulozeny).catch(() => {}); // bez issue nemá snímek zůstat veřejný
    if (!r.ok) return odpoved({ chyba: 'GitHub hlášení nepřijal.' }, 502);
    const i = await r.json(); return odpoved({ cislo: i.number, url: i.html_url, ...(foto ? { snimek: !!ulozeny } : {}) });
  },
};
