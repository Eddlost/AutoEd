// Každý krok průvodce jde splnit po dílčích pokynech přesně podle jejich ukázky: zkouška kliká a píše tam, kam ukazuje kurzor ukázky.
// Po každé akci musí průvodce sám ukázat další pokyn. Na konci souběžně běží zkouška odboček: Esc, jiný příkaz, jiná cesta, jiné číslo.
//   node test/pruvodce.js chromium
//   node test/pruvodce.js webkit
//   node test/pruvodce.js chromium pudorys      jen jedna část: kapitola, odbocky nebo odbocky2
// Potřebuje balíček playwright stejně jako test/prohlizec.js. Kapitoly běží souběžně, každá ve vlastním okně.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), a = require('assert'), K = path.join(__dirname, '..'), jadro = process.argv[2] || 'chromium', jen = process.argv[3];
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((q, r) => {
  const f = path.join(K, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(K) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const KLAVESY = { Esc: 'Escape', Enter: 'Enter', Tab: 'Tab', 'Mezerník': 'Space', 'Ctrl / Cmd + Z': process.platform === 'darwin' ? 'Meta+z' : 'Control+z' };

async function otevri(prohlizec, adresa) {
  const page = await (await prohlizec.newContext({ viewport: { width: 1400, height: 850 } })).newPage(), chyby = [], cekej = ms => page.waitForTimeout(ms);
  page.on('pageerror', e => chyby.push(e.message)); page.on('console', m => { if (m.type() === 'error') chyby.push(m.text()); });
  page.setDefaultTimeout(15000); await page.addInitScript(() => { window.print = () => {}; });
  const start = async () => { await page.goto(adresa); await page.waitForSelector('#prikaz'); await cekej(600); };
  const spust = async id => {
    if (!await page.$eval('#uvod', d => d.open)) await page.click('#navod');
    const kap = await page.evaluate(id => Pruvodce.kapitoly.findIndex(k => k.id === id), id); await page.locator('#volbaKapitol button').nth(kap).click(); await cekej(700); return kap;
  };
  const nadpis = () => page.locator('#lekceNazev').textContent(), pokyn = () => page.locator('#pokyn').textContent();
  const cekejPokyn = async (text, co = '') => { for (let i = 0; i < 50 && await pokyn() !== text; i++) await cekej(100); const je = await pokyn(); a.equal(je, text, `${co} čekal jsem pokyn „${text}“, svítí „${je}“`); };
  // volba v seznamu podle popisku
  const zvol = (kde, h) => page.evaluate(([kde, h]) => { for (const s of document.querySelectorAll(kde)) { const o = [...s.options].find(o => o.textContent.trim() === h); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; } } return false; }, [kde, h]);
  // udělá přesně to, co ukazuje ukázka
  const udelej = async (ukazka, kde) => {
    for (const [n, c] of ukazka.entries()) {
      if (c.klavesy) {
        for (const x of c.klavesy) {
          if (KLAVESY[x]) await page.keyboard.press(KLAVESY[x]);
          else { await page.evaluate(() => { if (document.activeElement.closest('#vlast')) document.activeElement.select(); }); await page.keyboard.type(x); }
          await cekej(110);
        }
        continue;
      }
      const cil = await page.evaluate(n => Pruvodce.prehravac(document.querySelector('#duch')).cil(OSapp.lekce.pokyn.ukazka[n]), n);
      a(cil, `${kde}: cíl č. ${n + 1} není vidět`);
      if (c.na && await page.evaluate(q => document.querySelector(q).tagName === 'SELECT', c.na)) { const h = c.popis.split(': ')[1]; a(await zvol(c.na, h), `${kde}: v seznamu chybí ${h}`); await cekej(150); continue; }
      await page.mouse.move(...cil, { steps: 4 }); await cekej(60);
      if (c.popis === 'Otoč kolečkem') await page.mouse.wheel(0, -200);
      else if (c.popis === 'Drž kolečko a táhni') { await page.mouse.down({ button: 'middle' }); await page.mouse.move(cil[0] + 50, cil[1] + 20, { steps: 3 }); await page.mouse.up({ button: 'middle' }); }
      else if (c.vyrez) await page.mouse.dblclick(...cil); else if (c.klik) await page.mouse.click(...cil);
      await cekej(140); if ((c.na || '').startsWith('#vlast')) await cekej(1000); // pomalejší člověk: ukázka, která se spouští sama, mu nesmí vzít kurzor z pole
    }
  };
  await start();
  return { page, chyby, cekej, start, spust, nadpis, pokyn, cekejPokyn, udelej };
}

async function kapitola(prohlizec, adresa, id) {
  const { page, chyby, cekej, spust, nadpis, pokyn, cekejPokyn, udelej } = await otevri(prohlizec, adresa), kap = await spust(id);
  const kroky = await page.evaluate(i => Pruvodce.kapitoly[i].kroky.map(k => ({ nadpis: k.nadpis, dilci: k.dilci.map(q => ({ text: q.text, ukazka: q.ukazka.map(c => ({ ...c })) })) })), kap); let pokynu = 0;
  for (const k of kroky) {
    a.equal(await nadpis(), k.nadpis, `${id}: průvodce je na jiném kroku`);
    for (const [n, q] of k.dilci.entries()) {
      await cekejPokyn(q.text, `${id}: „${k.nadpis}“ po pokynu č. ${n} neukázal další`); pokynu++;
      if (k.dilci.length > 1) a.deepEqual(await page.$$eval('#dilci i', l => [l.filter(e => e.className === 'ok').length, l.length]), [n, k.dilci.length], `${k.nadpis}: postup nesedí`);
      a.equal(await nadpis(), k.nadpis, `${id}: krok skončil dřív než jeho pokyny`);
      if (await page.$eval('#okno', d => d.open)) a.equal(await page.locator('#okno .pokynOkna').textContent(), q.text, `${k.nadpis}: pokyn chybí v okně příkazu`);
      await udelej(q.ukazka, k.nadpis);
    }
    for (let i = 0; i < 80 && await nadpis() === k.nadpis; i++) await cekej(100);
    if (await nadpis() === k.nadpis) a.fail(`${id}: krok „${k.nadpis}“ se podle ukázky nesplnil. Stav: ` + await page.evaluate(() => JSON.stringify({ pokyn: document.querySelector('#pokyn').textContent, prikaz: document.querySelector('#prikaz').value, kurzor: document.activeElement.outerHTML.slice(0, 90), vlastnosti: document.querySelector('#vlast').innerText.slice(0, 250) })));
  }
  a.deepEqual(chyby, []); console.log(`OK  ${id}: ${kroky.length} kroků, ${pokynu} pokynů jde splnit podle ukázky`); return kroky.length;
}

// Uživatel nejde podle ukázky. Průvodce se vrátí na správný pokyn, nebo uzná výsledek.
async function odbocky(prohlizec, adresa, cast) {
  const { page, chyby, cekej, start, spust, nadpis, pokyn, cekejPokyn, udelej } = await otevri(prohlizec, adresa), pis = t => page.keyboard.type(t, { delay: 30 }), stisk = k => page.keyboard.press(k);
  const klik = async (x, y) => { const b = await page.evaluate(b => { const r = document.querySelector('#vrch').getBoundingClientRect(), p = OSapp.naPx(b); return [r.left + p[0], r.top + p[1]]; }, [x, y]); await page.mouse.move(...b, { steps: 4 }); await cekej(60); await page.mouse.click(...b); await cekej(140); };
  const naKrok = async t => { for (let i = 0; i < 12 && !(await nadpis()).startsWith(t); i++) { await page.click('#preskocKrok'); await cekej(120); } a((await nadpis()).startsWith(t), 'krok ' + t); };
  const dalsi = async t => { for (let i = 0; i < 40 && !(await nadpis()).startsWith(t); i++) await cekej(100); a((await nadpis()).startsWith(t), `krok „${await nadpis()}“ se neuznal, čekal jsem ${t}`); };
  const REC = 'Klikni na „Obdélník“ nebo napiš REC.';
  if (cast === 'odbocky2') {
  // hodnota, na které záleží
  await spust('nastaveni'); await naKrok('Detail'); await pis('MO'); await stisk('Enter'); await klik(-2700, 900); await klik(-1400, 2100); await cekejPokyn('Napiš měřítko 5.'); await pis('20');
  await page.waitForFunction(() => document.querySelector('#pokynInfo.pozor')?.textContent === 'Máš 20. Tady napiš 5.', null, { timeout: 5000 }); await stisk('Enter'); await cekejPokyn('Klikni na „Oblast“ nebo napiš MO.'); await page.waitForFunction(() => /jiné měřítko/.test(document.querySelector('#pokynInfo.pozor')?.textContent), null, { timeout: 5000 });
  // chybí věc z přeskočeného kroku
  await naKrok('Popisy'); await cekejPokyn('Tady chybí list s výřezem. Klikni na „Zpět o krok“.');
  } else {
  await spust('zaklady'); await naKrok('Obdélník'); await cekejPokyn(REC);
  // psaná zkratka, Esc uprostřed, jiný příkaz uprostřed
  await pis('REC'); await cekejPokyn('Potvrď Enter.'); await stisk('Enter'); await cekejPokyn('Klikni na první roh.');
  await klik(-3500, -2500); await cekejPokyn('Posuň myš šikmo doprava nahoru.'); await page.mouse.move(700, 300, { steps: 4 }); await cekejPokyn('Napiš šířku 4000.');
  await pis('40'); await cekej(300); a.equal(await pokyn(), 'Napiš šířku 4000.', 'rozepsané číslo pokyn neposune'); await pis('00'); await cekejPokyn('Stiskni Tab.'); await stisk('Tab'); await cekejPokyn('Napiš výšku 3000.');
  await stisk('Escape'); await cekejPokyn(REC, 'Esc uprostřed kroku'); a.equal(await page.$$eval('#dilci .ok', l => l.length), 0);
  await pis('REC'); await stisk('Enter'); await klik(-3500, -2500); await cekejPokyn('Posuň myš šikmo doprava nahoru.'); await pis('L'); await stisk('Enter'); await cekejPokyn(REC, 'jiný příkaz uprostřed kroku'); await stisk('Escape');
  // ukázka přehrává jen aktuální pokyn, nebere fokus a neruší rozepsané číslo
  await pis('REC'); await stisk('Enter'); await klik(-3500, -2500); await page.mouse.move(700, 300, { steps: 4 }); await cekejPokyn('Napiš šířku 4000.'); await pis('4');
  const hral = await page.evaluate(() => new Promise(ok => { const v = new Set(), t0 = performance.now(), f = () => { for (const k of document.querySelectorAll('#duch:not([hidden]) kbd')) v.add(k.textContent); performance.now() - t0 < 5500 ? setTimeout(f, 40) : ok([...v]); }; f(); }));
  a.deepEqual(hral, ['4000'], 'ukázka má hrát jen „Napiš šířku 4000.“'); a.deepEqual(await page.evaluate(() => [document.activeElement.id, document.querySelector('#prikaz').value, OSapp.ceka.text.slice(0, 13)]), ['prikaz', '4', 'Protější roh,'], 'ukázka narušila rozepsaný příkaz');
  // stejný výsledek jinou cestou: druhý roh kliknutím
  await stisk('Backspace'); await klik(-1000, -500); await dalsi('Kružnice');
  // jiný způsob kružnice z nabídky u tlačítka
  await page.evaluate(() => { OSapp.spust('kruh', 'd'); }); await cekejPokyn('Dole zvol „Střed a poloměr“.'); await udelej(await page.evaluate(() => OSapp.lekce.pokyn.ukazka), 'kružnice'); await cekejPokyn('Klikni na střed.'); await klik(-1800, -1300); await cekejPokyn('Napiš poloměr 600.'); await klik(-1400, -1300); await dalsi('Odsazení');
  // Zpět o krok, Přeskočit a postup po obnovení stránky
  await page.click('#zpetLekce'); a((await nadpis()).startsWith('Kružnice')); await naKrok('Posun');
  // nejdřív příkaz, potom výběr
  await pis('M'); await stisk('Enter'); await cekejPokyn('Klikni na čáru úplně dole.'); await klik(2000, -1900); await cekejPokyn('Potvrď výběr klávesou Enter.'); await stisk('Enter'); await cekejPokyn('Klikni na výchozí bod.'); await klik(1300, -1900); await cekejPokyn('Klikni na cílový bod.'); await klik(1300, -2400); await dalsi('Kopie');
  await cekej(1500); await start(); await spust('zaklady'); a((await nadpis()).startsWith('Kopie'), 'postup se po obnovení stránky ztratil');
  }
  await page.click('#ukoncit'); await cekej(300); a(await page.$eval('#lekce', e => e.hidden)); a.deepEqual(chyby, []); console.log('OK  ' + (cast === 'odbocky2' ? 'odbočky: jiné číslo a přeskočený krok' : 'odbočky: Esc, jiný příkaz a jiná cesta'));
  return 0;
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const prohlizec = await require('playwright')[jadro].launch(), adresa = `http://127.0.0.1:${server.address().port}/`, ids = require('../vykres/pruvodce.js').kapitoly.map(k => k.id);
  const v = await Promise.allSettled([...ids, 'odbocky', 'odbocky2'].filter(id => !jen || id === jen).map(id => (id.startsWith('odbocky') ? odbocky : kapitola)(prohlizec, adresa, id))); await prohlizec.close(); server.close();
  for (const q of v) if (q.status === 'rejected') { console.error('SELHALO: ' + q.reason.message.trim().slice(0, 700)); process.exitCode = 1; }
  if (!process.exitCode) console.log(`\n${v.reduce((s, q) => s + q.value, 0)} kroků průvodce v prohlížeči ${jadro} v pořádku`);
})();
