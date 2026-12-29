// node test/repo.js
// Kontroly celého repozitáře: nic cizího se nestahuje, všechno jde přeložit, pravidla z AGENTS.md platí.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), K = path.join(__dirname, '..'), a = require('assert');
let n = 0; const t = (jm, f) => { f(); n++; console.log('OK  ' + jm); };
const VYNECH = new Set(['.git', '.claude', 'node_modules', '.playwright-mcp']), soubory = [];
(function jdi(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (VYNECH.has(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) jdi(p); else soubory.push(path.relative(K, p)); } })(K);
const cti = f => fs.readFileSync(path.join(K, f), 'utf8'), js = soubory.filter(f => f.endsWith('.js')), text = soubory.filter(f => /\.(js|html|css|md|lin|pat|shp|yml|json|txt)$/.test(f));

t('žádné cizí balíčky: bez package.json, zámků a složky node_modules', () => {
  for (const f of ['package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb']) a(!soubory.some(q => path.basename(q) === f), 'v repozitáři je ' + f);
  a(!fs.existsSync(path.join(K, 'node_modules')) || !fs.readdirSync(path.join(K, 'node_modules')).length, 'v repozitáři je node_modules');
});

t('žádné cizí balíčky: program načítá jen své soubory a moduly Node', () => {
  const vestavene = new Set(require('module').builtinModules), smi = { 'test/prohlizec.js': new Set(['playwright']), 'test/pruvodce.js': new Set(['playwright']) }; // zkouška v prohlížeči běží jen v CI, balíček se do repozitáře neukládá
  for (const f of js) for (const m of cti(f).matchAll(/\brequire\(\s*(['"`])([^'"`]+)\1\s*\)/g)) { const q = m[2].replace(/^node:/, ''); if (q.startsWith('.') || q.startsWith('/') || q.includes('${')) continue; a(vestavene.has(q) || (smi[f] || new Set()).has(q), `${f} načítá cizí balíček „${q}“`); }
  for (const f of js.filter(q => /^(vykres|pluginy)\//.test(q))) { const s = cti(f); a(!/\bimport\s*\(|^\s*import\s.+from\s/m.test(s), f + ' používá import'); a(!/\bfetch\s*\(\s*['"`]https?:/.test(s) && !/importScripts\s*\(/.test(s), f + ' stahuje z internetu'); }
});

t('stránka nestahuje nic z cizí adresy', () => {
  for (const f of soubory.filter(q => q.endsWith('.html'))) { const s = cti(f); for (const m of s.matchAll(/<(?:script|link|img|iframe|source|audio|video)\b[^>]*?\b(?:src|href)\s*=\s*(['"])([^'"]+)\1/gi)) a(!/^(https?:)?\/\//i.test(m[2]), `${f} odkazuje na ${m[2]}`); a(/Content-Security-Policy/.test(s), f + ' nemá zásady obsahu (CSP)'); }
  for (const f of soubory.filter(q => q.endsWith('.css'))) a(!/@import|url\(\s*['"]?(https?:)?\/\//i.test(cti(f)), f + ' stahuje z cizí adresy');
});

t('všechny skripty jdou přeložit', () => {
  for (const f of js) { try { new vm.Script(cti(f), { filename: f }); } catch (e) { a.fail(`${f}: ${e.message}`); } }
  a(js.length >= 15, 'čekala jsem aspoň 15 skriptů, je jich ' + js.length);
});

t('stránka načítá jen skripty, které existují, a každý skript programu je načtený', () => {
  const s = cti('index.html'), src = [...s.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]); a(src.length >= 8);
  for (const f of src) a(soubory.includes(f), 'index.html načítá ' + f + ', ale soubor není');
  for (const f of soubory.filter(q => /^vykres\/.+\.js$/.test(q))) a(src.includes(f), f + ' není načtený v index.html');
  for (const m of cti('telefon.html').matchAll(/<(?:script|img|video|link)\b[^>]*\b(?:src|href|poster)="([^"]+)"/g)) a(soubory.includes(m[1]), 'telefon.html načítá ' + m[1] + ', ale soubor není');
  a(soubory.includes('telefon/ukazka.mp4'), 'chybí video pro telefon'); a(!/ukazka\.mp4/.test(s + cti('telefon.html')), 'video smí vložit jen telefon.js, jinak ho stáhne i počítač');
  for (const m of s.matchAll(/<link\b[^>]*\bhref="([^"]+\.css)"/g)) a(soubory.includes(m[1]), 'index.html načítá ' + m[1] + ', ale soubor není');
});

t('v repozitáři není zakázané slovo ani cizí support soubory', () => {
  const slovo = new RegExp(['auto', 'cad'].join(''), 'i'), cizi = new RegExp(['cad', 'kon'].join('') + '|' + ['acad', 'iso'].join(''), 'i');
  for (const f of text) { const s = cti(f); a(!slovo.test(s) && !slovo.test(f), f + ' obsahuje zakázané slovo'); a(!cizi.test(s), f + ' odkazuje na soubor cizího programu'); }
});

t('žádné výkresy ani velké soubory', () => {
  for (const f of soubory) { a(!/\.(dwg|dxf|bak|pdf|zip)$/i.test(f), f + ': výkresy a exporty do repozitáře nepatří'); const kB = f === path.join('telefon', 'ukazka.mp4') ? 5500 : 600; a(fs.statSync(path.join(K, f)).size < kB * 1024, `${f} je větší než ${kB} kB`); }
});

console.log(`\n${n} kontrol repozitáře v pořádku`);
