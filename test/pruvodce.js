// Každý krok průvodce jde splnit přesně podle své ukázky: zkouška kliká a píše tam, kam ukazuje kurzor ukázky.
//   node test/pruvodce.js chromium
//   node test/pruvodce.js webkit
// Potřebuje balíček playwright stejně jako test/prohlizec.js. Kapitoly běží souběžně, každá ve vlastním okně.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), a = require('assert'), K = path.join(__dirname, '..'), jadro = process.argv[2] || 'chromium';
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((q, r) => {
  const f = path.join(K, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(K) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const KLAVESY = { Esc: 'Escape', Enter: 'Enter', Tab: 'Tab', 'Mezerník': 'Space', 'Ctrl / Cmd + Z': process.platform === 'darwin' ? 'Meta+z' : 'Control+z' }, TLACITKA = ['Vytvořit', 'Uložit', 'Pokračovat'];

async function kapitola(prohlizec, adresa, id) {
  const page = await (await prohlizec.newContext({ viewport: { width: 1400, height: 850 } })).newPage(), chyby = [], cekej = ms => page.waitForTimeout(ms);
  page.on('pageerror', e => chyby.push(e.message)); page.on('console', m => { if (m.type() === 'error') chyby.push(m.text()); });
  await page.addInitScript(() => { window.print = () => {}; }); await page.goto(adresa); await page.waitForSelector('#prikaz'); await cekej(600);
  if (!await page.$eval('#uvod', d => d.open)) await page.click('#navod');
  const kap = await page.evaluate(id => Pruvodce.kapitoly.findIndex(k => k.id === id), id); await page.locator('#volbaKapitol button').nth(kap).click(); await cekej(700);
  const nadpis = () => page.locator('#lekceNazev').textContent();
  // volba v seznamu podle popisku; kde = selektor, jinak otevřené okno
  const zvol = (kde, h) => page.evaluate(([kde, h]) => { for (const s of document.querySelectorAll(kde)) { const o = [...s.options].find(o => o.textContent.trim() === h); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; } } return false; }, [kde, h]);
  const kroky = await page.evaluate(i => Pruvodce.kapitoly[i].kroky.map(k => ({ nadpis: k.nadpis, ukazka: k.ukazka.map(c => ({ ...c })) })), kap);
  for (const [j, k] of kroky.entries()) {
    a.equal(await nadpis(), k.nadpis, `${id}: průvodce je na jiném kroku`); let seznam = null;
    for (const [n, c] of k.ukazka.entries()) {
      if (await nadpis() !== k.nadpis) break; // krok je splněný dřív, než ukázka skončí
      if (c.klavesy) {
        for (const x of c.klavesy) {
          if (seznam) { if (x !== 'Enter') a(await zvol(seznam, x), `${k.nadpis}: v seznamu chybí ${x}`); }
          else if (KLAVESY[x]) await page.keyboard.press(KLAVESY[x]);
          else if (TLACITKA.includes(x)) { const t = page.locator('dialog[open] button', { hasText: x }); if (await t.count()) await t.first().click(); else await page.keyboard.press('Enter'); }
          else if (!await zvol('dialog[open] select', x)) {
            const pole = page.locator('dialog[open] input'); if (x === '300' && await pole.count()) await pole.first().fill(x);
            else { await page.evaluate(() => { if (document.activeElement.closest('#vlast')) document.activeElement.select(); }); await page.keyboard.type(x); }
          }
          await cekej(110);
        }
        continue;
      }
      const cil = await page.evaluate(([i, j, n]) => Pruvodce.prehravac(document.querySelector('#duch')).cil(Pruvodce.kapitoly[i].kroky[j].ukazka[n]), [kap, j, n]);
      a(cil, `${k.nadpis}: cíl č. ${n + 1} není vidět`);
      if (c.na && await page.evaluate(q => document.querySelector(q).tagName === 'SELECT', c.na)) { const h = (c.popis || '').split(': ')[1]; if (h) { a(await zvol(c.na, h), `${k.nadpis}: v seznamu chybí ${h}`); await cekej(150); } else seznam = c.na; continue; }
      await page.mouse.move(...cil, { steps: 4 }); await cekej(60);
      if (c.popis === 'Otoč kolečkem') await page.mouse.wheel(0, -200);
      else if (c.popis === 'Drž kolečko a táhni') { await page.mouse.down({ button: 'middle' }); await page.mouse.move(cil[0] + 50, cil[1] + 20, { steps: 3 }); await page.mouse.up({ button: 'middle' }); }
      else if (c.vyrez) await page.mouse.dblclick(...cil); else if (c.klik) await page.mouse.click(...cil);
      await cekej(140); if ((c.na || '').startsWith('#vlast')) await cekej(1000); // pomalejší člověk: ukázka, která se spouští sama, mu nesmí vzít kurzor z pole
    }
    for (let i = 0; i < 80 && await nadpis() === k.nadpis; i++) await cekej(100);
    if (await nadpis() === k.nadpis) a.fail(`${id}: krok „${k.nadpis}“ se podle ukázky nesplnil. Stav: ` + await page.evaluate(() => JSON.stringify({ prikaz: document.querySelector('#prikaz').value, kurzor: document.activeElement.outerHTML.slice(0, 90), vlastnosti: document.querySelector('#vlast').innerText.slice(0, 250) })));
  }
  a.deepEqual(chyby, []); console.log(`OK  ${id}: ${kroky.length} kroků jde splnit podle ukázky`); return kroky.length;
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const prohlizec = await require('playwright')[jadro].launch(), adresa = `http://127.0.0.1:${server.address().port}/`, ids = require('../vykres/pruvodce.js').kapitoly.map(k => k.id);
  const v = await Promise.allSettled(ids.map(id => kapitola(prohlizec, adresa, id))); await prohlizec.close(); server.close();
  for (const q of v) if (q.status === 'rejected') { console.error('SELHALO: ' + q.reason.message.split('\n')[0]); process.exitCode = 1; }
  if (!process.exitCode) console.log(`\n${v.reduce((s, q) => s + q.value, 0)} kroků průvodce v prohlížeči ${jadro} v pořádku`);
})();
