// Zkouška v opravdovém prohlížeči: program se načte bez chyb a jde v něm kreslit myší a klávesnicí.
//   node test/prohlizec.js chromium
//   node test/prohlizec.js webkit      (jádro prohlížeče Safari)
// Potřebuje balíček playwright. Do repozitáře nepatří, CI si ho instaluje jen pro tento běh:
//   npm install --no-save --prefix "$RUNNER_TEMP/pw" playwright && NODE_PATH="$RUNNER_TEMP/pw/node_modules" node test/prohlizec.js webkit
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), a = require('assert'), K = path.join(__dirname, '..'), jadro = process.argv[2] || 'chromium';
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((q, r) => { const f = path.join(K, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(K) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

(async () => {
  const pw = require('playwright'); a(pw[jadro], 'neznámé jádro prohlížeče: ' + jadro);
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const adresa = `http://127.0.0.1:${server.address().port}/`;
  const prohlizec = await pw[jadro].launch(), page = await prohlizec.newPage({ viewport: { width: 1400, height: 850 } }), chyby = [];
  page.on('pageerror', e => chyby.push('chyba stránky: ' + e.message)); page.on('console', m => { if (m.type() === 'error') chyby.push('konzole: ' + m.text()); });
  let n = 0; const t = async (jm, f) => { await f(); n++; console.log('OK  ' + jm); }, T = 150;
  const pis = async s => { await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(T); }, esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(T); };
  try {
    await t(`${jadro}: stránka se načte bez chyb`, async () => { await page.goto(adresa); await page.waitForSelector('#prikaz'); await page.waitForTimeout(600); a.deepEqual(chyby, []); a(/AutoEd/.test(await page.title())); });
    await t('úvodní okno jde zavřít a nový výkres má jen hladinu 0', async () => { if (await page.$eval('#uvod', d => d.open)) await esc(); a(!(await page.$eval('#uvod', d => d.open))); a.deepEqual(await page.$$eval('#aktualni option', o => o.map(x => x.value)), ['0']); });
    const c = await page.locator('#vrch').boundingBox(), klik = async (x, y) => { await page.mouse.move(c.x + x, c.y + y, { steps: 3 }); await page.mouse.click(c.x + x, c.y + y); await page.waitForTimeout(T); };
    await t('psaní jde do příkazového řádku a Esc ho vyčistí', async () => { await page.locator('#prikaz').click(); await page.keyboard.type('L'); a.equal(await page.locator('#prikaz').inputValue(), 'L'); await esc(); a.equal(await page.locator('#prikaz').inputValue(), ''); });
    await t('obdélník 4000 × 3000 má obvod 14 m', async () => { await pis('REC'); a(/roh/i.test(await page.locator('#vyzva').textContent())); await klik(300, 500); await pis('4000,3000'); await esc(); await klik(300, 470); const v = (await page.locator('#vlast').innerText()).replace(/\s/g, ''); a(/14000mm/.test(v), 've Vlastnostech čekám obvod 14000 mm, je tam: ' + v.slice(0, 160)); await esc(); });
    await t('šrafa založí hladinu Šrafy a seznam vzorů má i sadu ze support', async () => { await pis('H'); a(await page.locator('#vlast .vzory button[data-vzor="EPS"]').count(), 'chybí vzor EPS'); await klik(340, 460); await esc(); await esc(); a((await page.$$eval('#aktualni option', o => o.map(x => x.value))).includes('Šrafy')); });
    await t('kóta, zpět a vpřed', async () => { await pis('D'); await klik(300, 500); const p = await page.locator('#vyzva').textContent(); await esc(); await esc(); a(p && p !== 'Příkaz', 'kóta se nezeptala na další bod'); await page.getByRole('button', { name: 'Zpět', exact: true }).first().click(); await page.waitForTimeout(T); await page.getByRole('button', { name: 'Vpřed', exact: true }).first().click(); await page.waitForTimeout(T); });
    await t('psaní textu do výkresu, které ztratilo klávesnici, ukončí klik i Esc', async () => { const videt = () => page.$eval('#psani', x => !x.hidden), otevri = async () => { await pis('T'); await klik(520, 300); await page.waitForTimeout(200); a(await videt(), 'pole pro text se neotevřelo'); };
      // pole přijde o klávesnici bez události blur a hned ve stejném kroku přijde klik nebo Esc, ať do toho nevstoupí hlídač
      const ztratA = co => page.$eval('#psani', (x, co) => { const b = x.onblur; x.onblur = null; x.blur(); x.onblur = b; if (co === 'klik') document.querySelector('#vrch').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 700, clientY: 400 })); if (co === 'esc') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); return x.hidden; }, co);
      await otevri(); a(await ztratA('klik'), 'klik do výkresu pole nezavřel'); await esc(); await esc();
      await otevri(); a(await ztratA('esc'), 'Esc pole nezavřel'); await esc(); await esc();
      await otevri(); a(!(await ztratA('nic'))); await page.waitForTimeout(1300); a(!(await videt()), 'hlídač opuštěné pole nezavřel'); await esc(); await esc();
      await pis('L'); a(/bod/i.test(await page.locator('#vyzva').textContent()), 'po psaní textu nejde spustit příkaz'); await esc(); await esc(); a.equal(await page.locator('#vyzva').textContent(), 'Příkaz'); });
    await t('dveře: ostění se zubem má pole pro vlastní šířku zubu', async () => { await pis('DV'); const o = page.locator('#vlast select[aria-label="Ostění"]'), z = page.locator('#vlast input[aria-label="Šířka zubu (mm)"]'); a.equal(await z.count(), 0); await o.selectOption('z'); await page.waitForTimeout(T); a.equal(await z.inputValue(), '50'); await z.fill('80'); await z.press('Enter'); await page.waitForTimeout(T); a.equal(await page.locator('#vlast input[aria-label="Šířka zubu (mm)"]').inputValue(), '80'); a.equal(await page.locator('#vlast select[aria-label="Ostění"]').inputValue(), 'z'); await page.locator('#vlast select[aria-label="Ostění"]').selectOption('0'); await page.waitForTimeout(T); a.equal(await page.locator('#vlast input[aria-label="Šířka zubu (mm)"]').count(), 0); await page.locator('#prikaz').focus(); await esc(); await esc(); });
    await t('průvodce se otevře, spustí kapitolu a ukázka se nezasekne', async () => { await page.locator('#navod').click(); await page.waitForTimeout(300); a(await page.$eval('#uvod', d => d.open)); await page.locator('#volbaKapitol button').first().click(); await page.waitForTimeout(1500); a(!(await page.$eval('#lekce', d => d.hidden))); await page.keyboard.type('L'); a.equal(await page.locator('#prikaz').inputValue(), 'L', 'při průvodci nejde psát'); await esc(); await page.locator('#ukoncit').click(); await page.waitForTimeout(T); });
    await t('plátno něco nakreslilo a za celou dobu nebyla žádná chyba', async () => { const tmave = await page.$eval('#platno', k => { const x = k.getContext('2d'), d = x.getImageData(0, 0, k.width, k.height).data, b = new Set(); for (let i = 0; i < d.length; i += 4 * 97) b.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return b.size; }); a(tmave >= 2, 'plátno je jednobarevné'); a.deepEqual(chyby, []); });
    console.log(`\n${n} zkoušek v prohlížeči ${jadro} v pořádku`);
  } catch (e) { console.error(`\nSELHALO v prohlížeči ${jadro}: ${e.message}`); if (chyby.length) console.error(chyby.join('\n')); process.exitCode = 1; }
  finally { await prohlizec.close(); server.close(); }
})();
