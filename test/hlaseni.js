// node test/hlaseni.js — hlášení chyb: text issue a služba (hlaseni/sluzba.mjs) s náhradním GitHubem
const a = require('assert'), path = require('path'), { pathToFileURL } = require('url');
const OS = require('../hlaseni/klient.js'), H = OS.hlaseni;
let n = 0; const t = async (jm, f) => { await f(); n++; console.log('OK  ' + jm); };
(async () => {
  const d = { popis: 'Tab nefunguje @eddlost\nřádek 2', ocekavani: 'druhý rozměr', kroky: '', technicke: { prikazy: ['mistnost'], chyby: [{ zprava: 'x ```y' }] } };
  await t('text hlášení: citace, bez upozornění na lidi, bez ukončení bloku kódu', () => {
    const s = H.teloHlaseni(d); a(s.includes('> Tab nefunguje @\u200beddlost\n> řádek 2')); a(!/@eddlost/.test(s)); a(!s.includes('**Jak to zopakovat**')); a.equal(s.split('```').length, 3);
    a.equal(H.nadpisHlaseni(d.popis), 'Hlášení: Tab nefunguje @\u200beddlost'); a(H.nadpisHlaseni('x'.repeat(200)).length < 95);
  });
  await t('odkaz na GitHub je předvyplněný a není moc dlouhý', () => {
    const u = H.odkazNaGitHub('Eddlost/AutoEd', d); a(u.startsWith('https://github.com/Eddlost/AutoEd/issues/new?title=')); a(decodeURIComponent(u).includes('druhý rozměr'));
    const velke = H.odkazNaGitHub('Eddlost/AutoEd', { ...d, technicke: { prohlizec: 'x', chyby: [], dlouhe: 'a'.repeat(20000) } }); a(velke.length <= 7500);
  });
  await t('stav issue pro uživatele', () => {
    a.equal(H.stavIssue({ state: 'open', labels: [] }).druh, 'prijato'); a.equal(H.stavIssue({ state: 'open', labels: [{ name: 'v řešení' }] }).druh, 'resi');
    a.equal(H.stavIssue({ state: 'closed', state_reason: 'completed', labels: [] }).druh, 'hotovo'); a.equal(H.stavIssue({ state: 'closed', state_reason: 'not_planned' }).druh, 'zamitnuto');
    a.deepEqual(H.cisloZOdkazu('https://github.com/Eddlost/AutoEd/issues/12#x'), { repo: 'Eddlost/AutoEd', cislo: 12 }); a.equal(H.cisloZOdkazu('https://example.com/issues/3'), null);
  });
  const W = await import(pathToFileURL(path.join(__dirname, '../hlaseni/sluzba.mjs')).href), env = { GITHUB_TOKEN: 'x', REPO: 'Eddlost/AutoEd', ALLOWED_ORIGINS: 'https://eddlost.github.io' };
  const posli = (telo, o = {}) => W.default.fetch(new Request('https://h.workers.dev/hlaseni', { method: 'POST', headers: { origin: o.origin || 'https://eddlost.github.io', 'content-type': 'application/json', 'cf-connecting-ip': o.ip || '1.1.1.1' }, body: JSON.stringify(telo) }), env);
  const puvodni = global.fetch; let volani = [];
  global.fetch = async (u, o) => { volani.push({ u, o: JSON.parse(o.body) }); return volani.length === 1 && global.bezStitku ? new Response('{}', { status: 422 }) : new Response(JSON.stringify({ number: 7, html_url: 'https://github.com/Eddlost/AutoEd/issues/7' }), { status: 201 }); };
  try {
    await t('služba založí issue a vrátí odkaz', async () => {
      const r = await posli(d), j = await r.json(); a.equal(r.status, 200); a.deepEqual(j, { cislo: 7, url: 'https://github.com/Eddlost/AutoEd/issues/7' });
      a.equal(volani[0].u, 'https://api.github.com/repos/Eddlost/AutoEd/issues'); a.deepEqual(volani[0].o.labels, ['hlášení']); a.equal(volani[0].o.body, H.teloHlaseni(d)); a.equal(r.headers.get('access-control-allow-origin'), 'https://eddlost.github.io');
    });
    await t('služba bez štítku zkusí znovu', async () => { volani = []; global.bezStitku = true; const r = await posli(d, { ip: '2.2.2.2' }); global.bezStitku = false; a.equal(r.status, 200); a.equal(volani.length, 2); a.equal(volani[1].o.labels, undefined); });
    await t('služba odmítne cizí web, krátký popis, robota a moc hlášení', async () => {
      volani = []; a.equal((await posli(d, { origin: 'https://zly.example' })).status, 403); a.equal((await posli({ popis: 'krátce' }, { ip: '3.3.3.3' })).status, 400);
      a.equal((await posli({ ...d, web: 'x' }, { ip: '3.3.3.3' })).status, 400); a.equal((await posli({ popis: 'x'.repeat(6000) }, { ip: '3.3.3.3' })).status, 400); a.equal(volani.length, 0);
      const N = W.LIMIT.pocet, ok = Array(N).fill(200); a.equal(N, 10); const s = []; for (let i = 0; i <= N; i++) s.push((await posli(d, { ip: '4.4.4.4' })).status); a.deepEqual(s, [...ok, 429]);
      const kv = new Map(), envKV = { ...env, HLASENI_LIMIT: { get: async k => kv.get(k) ?? null, put: async (k, v, o) => { a.equal(o.expirationTtl, 86400); kv.set(k, v); } } };
      const poslatKV = ip => W.default.fetch(new Request('https://h.workers.dev/hlaseni', { method: 'POST', headers: { origin: 'https://eddlost.github.io', 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(d) }), envKV);
      const s5 = []; for (let i = 0; i <= N; i++) s5.push((await poslatKV('5.5.5.5')).status); a.deepEqual([...s5, (await poslatKV('6.6.6.6')).status], [...ok, 429, 200]); a.equal(JSON.parse(kv.get('ip:5.5.5.5')).length, N);
      kv.set('ip:7.7.7.7', '1'); a.equal((await poslatKV('7.7.7.7')).status, 200); kv.set('ip:8.8.8.8', JSON.stringify([0, 1, 2, 3, 4])); a.equal((await poslatKV('8.8.8.8')).status, 200); // starý záznam a staré časy limit nezablokují
      a.equal((await W.default.fetch(new Request('https://h.workers.dev/hlaseni', { method: 'OPTIONS', headers: { origin: 'https://eddlost.github.io' } }), env)).status, 204);
    });
  } finally { global.fetch = puvodni; }
  console.log(`\n${n} testů hlášení prošlo`);
})().catch(e => { console.error(e); process.exit(1); });
