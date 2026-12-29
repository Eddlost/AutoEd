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
  await t('okénko zůstane na obrazovce a snímek se zmenší se stejným poměrem stran', () => {
    a.deepEqual(H.naObrazovku(-50, -20, 400, 200, 1000, 700), [0, 0]); a.deepEqual(H.naObrazovku(900, 650, 400, 200, 1000, 700), [600, 500]); a.deepEqual(H.naObrazovku(100, 100, 400, 200, 300, 150), [0, 0]); a.deepEqual(H.naObrazovku(100, 90, 400, 200, 1000, 700), [100, 90]);
    a.deepEqual(H.zmensi(3200, 1000), [1600, 500]); a.deepEqual(H.zmensi(800, 600), [800, 600]); a.deepEqual(H.zmensi(100000, 3), [1600, 1]);
  });
  await t('odeslání se starší službou: bez snímku, s krátkým popisem a s pravdivou zprávou o snímku', async () => {
    const ok = { status: 200, j: { cislo: 7, url: 'u' } }, moc = { status: 413, j: { chyba: 'Hlášení je moc velké.' } }, kratky = { status: 400, j: { chyba: 'Popis je moc krátký.' } };
    const hraj = async (d, ...odpovedi) => { const tela = [], v = await H.odesliHlaseni(d, async x => { tela.push(x); return odpovedi.shift(); }); return [v, tela]; };
    let [v, x] = await hraj({ popis: 'nejde', snimek: 'abc' }, moc, kratky, ok); a.deepEqual(v, { cislo: 7, url: 'u', snimek: false }); a.equal(x.length, 3); a.equal(x[2].snimek, undefined); a.equal(x[2].popis, 'Krátký popis: nejde');
    [v, x] = await hraj({ popis: 'nejde kóta', snimek: 'abc' }, ok); a.equal(v.snimek, false, 'stará služba snímek mlčky zahodí'); a.equal(x.length, 1);
    [v] = await hraj({ popis: 'nejde kóta', snimek: 'abc' }, { status: 200, j: { ...ok.j, snimek: true } }); a.equal(v.snimek, true); [v] = await hraj({ popis: 'nejde kóta' }, ok); a.equal(v.snimek, null);
    await a.rejects(hraj({ popis: 'nejde kóta' }, { status: 429, j: { chyba: 'Moc hlášení.' } }), /Moc hlášení/); await a.rejects(hraj({ popis: 'nejde kóta', snimek: 'abc' }, { status: 502, j: {} }), /502/);
    x = []; await a.rejects(H.odesliHlaseni({ popis: 'Označené místo na snímku.', snimek: 'abc', jenSnimek: true }, async q => { x.push(q); return moc; }), /napiš/); a.equal(x.length, 1, 'hlášení jen se snímkem bez snímku nedává smysl'); a(!('jenSnimek' in x[0]));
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
    await t('štítek tablet nebo telefon přidá služba jen z povoleného seznamu, ne z textu klienta', async () => {
      const stitky = async (zarizeni, ip) => { volani = []; a.equal((await posli({ ...d, zarizeni }, { ip })).status, 200); return volani.map(q => q.o.labels); };
      a.deepEqual(await stitky('tablet', '2.2.2.3'), [['hlášení', 'tablet']]); a.deepEqual(await stitky('telefon', '2.2.2.3'), [['hlášení', 'telefon']]);
      for (const q of ['pocitac', 'bug', 'Tablet', 'tablet,bug', ['tablet'], { a: 1 }, '__proto__', null, 7]) a.deepEqual(await stitky(q, '2.2.2.' + (q === null || typeof q === 'object' ? 4 : 5)), [['hlášení']], JSON.stringify(q)); a(!/tablet|telefon/.test(volani[0].o.body));
      global.bezStitku = true; try { a.deepEqual(await stitky('tablet', '2.2.2.6'), [['hlášení', 'tablet'], ['hlášení']], 'bez štítku tablet se hlášení nesmí ztratit'); } finally { global.bezStitku = false; }
      const odkaz = q => new URL(H.odkazNaGitHub('Eddlost/AutoEd', { ...d, zarizeni: q })).searchParams.get('labels'); a.equal(odkaz('telefon'), 'hlášení,telefon'); a.equal(odkaz('bug'), 'hlášení');
    });
    // jen hlavička JPEG s rozměrem; na obsah obrazu se služba nedívá
    const jpeg = (w = 800, h = 600, navic = 0) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0, 0xff, 0xda, ...Array(navic).fill(0), 0xff, 0xd9]), b64 = b => Buffer.from(b).toString('base64');
    const falesneKV = () => { const m = new Map(); return { m, get: async k => m.get(k) ?? null, put: async (k, v, o) => { m.set(k, v); m.ttl = o.expirationTtl; }, delete: async k => { m.delete(k); } }; };
    const sluzba = (e, telo, ip) => W.default.fetch(new Request('https://h.workers.dev/hlaseni', { method: 'POST', headers: { origin: 'https://eddlost.github.io', 'cf-connecting-ip': ip }, body: JSON.stringify(telo) }), e), klice = kv => [...kv.m.keys()].filter(k => k.startsWith('snimek:'));
    await t('služba uloží snímek, odkáže na něj v issue a vydá ho jen jako obrázek', async () => {
      volani = []; const kv = falesneKV(), e = { ...env, HLASENI_LIMIT: kv }, foto = jpeg(), r = await sluzba(e, { popis: 'nejde kóta', snimek: b64(foto), snimekUrl: 'https://zly.example/x.png' }, '9.0.0.1'), j = await r.json(); a.equal(r.status, 200); a.equal(j.snimek, true); a.equal(klice(kv).length, 1);
      const m = /!\[snímek\]\((https:\/\/h\.workers\.dev\/snimek\/[0-9a-f]{32}\.jpg)\)/.exec(volani[0].o.body); a(m, volani[0].o.body); a(!/zly\.example/.test(volani[0].o.body)); a(!volani[0].o.body.includes(b64(foto)));
      const o = await W.default.fetch(new Request(m[1]), e); a.equal(o.status, 200); a.equal(o.headers.get('content-type'), 'image/jpeg'); a.equal(o.headers.get('x-content-type-options'), 'nosniff'); a(foto.equals(Buffer.from(await o.arrayBuffer())));
      a.equal((await W.default.fetch(new Request('https://h.workers.dev/snimek/' + '0'.repeat(32) + '.jpg'), e)).status, 404); a.equal((await W.default.fetch(new Request('https://h.workers.dev/snimek/ip:9.0.0.1.jpg'), e)).status, 404);
    });
    await t('služba odmítne soubor, který není malý JPEG, a limit hlášení tím neubude', async () => {
      volani = []; const kv = falesneKV(), e = { ...env, HLASENI_LIMIT: kv }, png = [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, ...Array(40).fill(0)], bezKonce = jpeg().subarray(0, -2);
      for (const [jm, s] of [['SVG', b64('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>')], ['PNG', b64(png)], ['HTML s hlavičkou JPEG', b64([0xff, 0xd8, 0xff, ...Buffer.from('<html><script>alert(1)</script></html>')])], ['useknutý', b64(bezKonce)], ['moc široký', b64(jpeg(2001, 10))], ['nulový rozměr', b64(jpeg(0, 10))], ['moc bajtů', b64(jpeg(800, 600, W.SNIMEK.bajtu))], ['ne base64', '%%%'], ['objekt', { a: 1 }], ['prázdný', '']])
        a.equal((await sluzba(e, { popis: 'nejde kóta', snimek: s }, '9.0.0.2')).status, 415, jm);
      a.equal((await sluzba(e, { popis: 'nejde kóta', snimek: 'A'.repeat(700000) }, '9.0.0.2')).status, 413); a.equal(volani.length, 0); a.equal(kv.m.size, 0); a(W.prectiSnimek(b64(jpeg(1600, 900, 300 * 1024))), 'běžný snímek musí projít');
    });
    await t('bez KV, s vyčerpaným KV i při chybě GitHubu: hlášení nezmizí a snímek nezůstane bez issue', async () => {
      const d2 = { popis: 'nejde kóta', snimek: b64(jpeg()) }; volani = []; let j = await (await sluzba(env, d2, '9.0.0.3')).json(); a.equal(j.cislo, 7); a.equal(j.snimek, false); a(!/!\[/.test(volani[0].o.body));
      j = await (await sluzba({ ...env, HLASENI_LIMIT: { get: async () => null, put: async () => { throw new Error('denní limit'); } } }, d2, '9.0.0.4')).json(); a.equal(j.cislo, 7); a.equal(j.snimek, false);
      const kv = falesneKV(), nahrada = global.fetch; global.fetch = async () => new Response('{}', { status: 500 }); try { a.equal((await sluzba({ ...env, HLASENI_LIMIT: kv }, d2, '9.0.0.5')).status, 502); } finally { global.fetch = nahrada; } a.equal(klice(kv).length, 0);
    });
    await t('služba odmítne cizí web, krátký popis, robota a moc hlášení', async () => {
      volani = []; a.equal((await posli(d, { origin: 'https://zly.example' })).status, 403); a.equal((await posli({ popis: ' x ' }, { ip: '3.3.3.3' })).status, 400);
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
