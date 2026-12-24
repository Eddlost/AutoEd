// Pro agenta: obrázek kusu výkresu, aby viděl, co upravuje. Kreslí stejným kódem jako tisk v programu, PNG dělá Chrome bez okna.
//   node nastroje/nahled.js VYKRES.dxf VEN.png x0 y0 x1 y1 [šířka px]    výřez modelu v jednotkách výkresu
//   node nastroje/nahled.js VYKRES.dxf VEN.png --list "04 Rez B-B"       celý list
//   node nastroje/nahled.js VYKRES.dxf VEN.png --pripominka 44 [okolí]   okolí připomínky (výchozí 3 m)
// Připomínky jsou v obrázku vidět. Výkres se jen čte.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), { OS, otevri } = require('./agent.js');
const sirka = (t, v) => { let w = 0; for (const c of t) w += /[ilI1.,;:'|!j ]/.test(c) ? .28 : /[mwMW]/.test(c) ? .85 : /[A-ZÁ-Ž]/.test(c) ? .69 : .55; return w * v; }; // přibližné šířky písma, v Node není plátno
globalThis.document = { createElement: () => ({ getContext: () => ({ font: '', measureText(t) { return { width: sirka(t, parseFloat((this.font.match(/([\d.]+)px/) || [0, 100])[1])) }; } }) }) }; globalThis.window = globalThis; require('../vykres/kresba.js');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
const [f, ven, ...a] = process.argv.slice(2); if (!f || !ven) { console.log('Použití: node nastroje/nahled.js VYKRES.dxf VEN.png x0 y0 x1 y1 [px] | --list NÁZEV | --pripominka ČÍSLO [okolí]'); process.exit(1); } if (!CHROME) { console.error('Nenašel jsem Chrome. Cestu dej do proměnné CHROME.'); process.exit(1); }
const v = otevri(f), hp = v.hladiny.get('Připomínky'); if (hp) hp.tisk = true; let l, px = 1600;
if (a[0] === '--list') { l = v.listy.find(q => !q.model && q.nazev === a[1]) || v.listy.find(q => !q.model && q.nazev.startsWith(a[1])); if (!l) { console.error('Listy: ' + v.listy.filter(q => !q.model).map(q => q.nazev).join(', ')); process.exit(1); } }
else { let o; if (a[0] === '--pripominka') { const q = OS.vsechnyPripominky(v).find(p => p.cislo === +a[1]); if (!q) { console.error('Připomínka ' + a[1] + ' není.'); process.exit(1); } const r = (+a[2] || 3000) / v.naMm(); o = q.oblast ? [q.oblast[0] - r / 3, q.oblast[1] - r / 3, q.oblast[2] + r / 3, q.oblast[3] + r / 3] : [q.e.p[0] - r, q.e.p[1] - r, q.e.p[0] + r, q.e.p[1] + r]; } else { o = a.slice(0, 4).map(Number); if (a[4]) px = +a[4]; } if (o.length !== 4 || o.some(isNaN) || o[2] <= o[0] || o[3] <= o[1]) { console.error('Výřez: x0 y0 x1 y1, levý dolní a pravý horní roh.'); process.exit(1); }
  const w = 400, h = w * (o[3] - o[1]) / (o[2] - o[0]); l = { nazev: 'náhled', w, h, x: 0, y: 0, prvky: [{ t: 'vyrez', hl: '0', s: [w / 2, h / 2], w, h, stred: [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2], vm: o[3] - o[1], uhel: 0 }] }; console.log(`výřez ${o.map(Math.round).join(' ')}, 1 px = ${((o[2] - o[0]) / px).toFixed(2)} ${v.jednotka}`); }
v.zahod(); const H = Math.round(px * l.h / l.w), cil = path.resolve(ven), html = cil + '.html', prof = fs.mkdtempSync(path.join(require('os').tmpdir(), 'os-nahled-'));
fs.writeFileSync(html, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><style>svg{width:${px}px;height:${H}px;display:block}</style>${OS.listSvg(v, l, false)}`);
try { cp.execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--user-data-dir=' + prof, '--hide-scrollbars', `--window-size=${px},${H}`, '--screenshot=' + cil, 'file://' + html], { stdio: 'ignore', timeout: 90000 }); } finally { fs.rmSync(html, { force: true }); fs.rmSync(prof, { recursive: true, force: true }); }
console.log(`${cil} (${px} × ${H} px)`);
