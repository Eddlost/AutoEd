// Pro agenta: přečte připomínky z DXF a uloží opravený výkres. Nic neposílá, pracuje jen se souborem na disku.
//   node nastroje/agent.js vykres.dxf            vypíše předané připomínky i s okolím
//   node nastroje/agent.js vykres.dxf --vse      vypíše všechny
//   node nastroje/agent.js vykres.dxf --cekej    čeká, až v souboru nějaká předaná bude, pak je vypíše
// Úpravy: const { otevri, uloz, vyrid } = require('./nastroje/agent.js')
'use strict';
const fs = require('fs'), path = require('path'), OS = require('../vykres/jadro.js'); for (const m of ['dxf', 'pdf', 'podpora', 'otvory', 'skica', 'znacky', 'pripominky', 'teren', 'koty', 'mistnosti']) require(`../vykres/${m}.js`); globalThis.OS = OS; require('../pluginy/architektura.js');
const otevri = f => { const cas = fs.statSync(f).mtimeMs, b = fs.readFileSync(f), v = OS.cti(OS.dekoduj(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); v.soubor = f; v.cas = cas; return v; };
// Uloží přes dočasný soubor a předchozí stav nechá ve složce „zálohy“. Když soubor mezitím změnil někdo jiný, nepřepíše ho.
const uloz = v => { const f = v.soubor; if (fs.statSync(f).mtimeMs !== v.cas) throw new Error('Soubor se mezitím změnil. Načti ho znovu a úpravy zopakuj.'); const t = OS.overZapis(v, OS.zapis(v)); const d = path.join(path.dirname(f), 'zálohy'); fs.mkdirSync(d, { recursive: true }); const z = `${path.parse(f).name} ${new Date().toISOString().slice(0, 23).replace(/[T:.]/g, '-')}`; for (let k = 1; ; k++) { try { fs.copyFileSync(f, path.join(d, `${z}${k > 1 ? ' ' + k : ''}.dxf`), fs.constants.COPYFILE_EXCL); break; } catch (e) { if (e.code !== 'EEXIST') throw e; } } /* každá verze zvlášť, nic se nepřepíše */ fs.writeFileSync(f + '.tmp', t); fs.renameSync(f + '.tmp', f); v.cas = fs.statSync(f).mtimeMs; return v; };
const vyrid = (v, cislo, odpoved, stav = 'hotovo') => { const q = OS.vsechnyPripominky(v).find(p => p.cislo === cislo); if (!q) throw new Error(`Připomínka ${cislo} není.`); v.zmen(q.l, [q.e], [OS.upravPripominku(v, q.e, { stav, odpoved })]); };
// Prvky v oblasti připomínky; bez oblasti v okruhu 1 m (na listu 20 mm)
const okoli = (v, q, r = q.l.model ? 1000 / v.naMm() : 20) => { const o = q.oblast || [q.e.p[0] - r, q.e.p[1] - r, q.e.p[0] + r, q.e.p[1] + r]; return { o, prvky: q.l.prvky.filter(e => { if (OS.pripominka(e) || e.t === 'vyrez' || !v.hladina(e.hl).vid) return false; const b = v.rozloz(e).o; return b[0] <= o[2] && b[2] >= o[0] && b[1] <= o[3] && b[3] >= o[1]; }) }; };
const c = x => +x.toFixed(1), popis = (v, e) => { const b = v.rozloz(e).o.map(c).join(' '), d = e.t === 'text' ? ` „${e.s}“` : e.t === 'kota' ? ` ${v.textKoty(e).join(' / ')}` : e.t === 'blok' ? ` ${e.nazev} ${(e.at || []).map(a => `${a.tag}=${a.s}`).join(', ')}` : e.t === 'srafa' ? ` ${e.vzor}` : e.t === 'cara' ? ` ${e.b.length} b.${e.uz ? ' uzavř.' : ''}` : ''; return `    ${e.hnd || '-'}  ${e.t}  [${e.hl}]${d}  (${b})`; };
const vypis = (v, vse) => { const p = OS.vsechnyPripominky(v).filter(q => vse || q.stav === 'predano'); console.log(`${path.basename(v.soubor)}: ${p.length} připomínek, jednotky ${v.jednotka}`); for (const q of p) { const { o, prvky } = okoli(v, q); console.log(`\n#${q.cislo} [${q.stav}]${q.druh === 'aplikace' ? ' APLIKACE' : ''} list ${q.l.nazev}, bod ${q.e.p.map(c).join(' ')}${q.oblast ? ', oblast ' + o.map(c).join(' ') : ''}\n  „${q.text}“${q.odpoved ? `\n  odpověď: ${q.odpoved}` : ''}${q.stopa ? `\n  klávesy (čas, klávesa, kde je kurzor, stav): ${q.stopa}` : ''}\n  v okolí ${prvky.length} prvků:`); prvky.slice(0, 40).forEach(e => console.log(popis(v, e))); if (prvky.length > 40) console.log('    …'); } return p.length; };
module.exports = { OS, otevri, uloz, vyrid, okoli, popis, vypis };
if (require.main === module) (async () => {
  const [f, ...p] = process.argv.slice(2); if (!f) { console.log('Použití: node nastroje/agent.js vykres.dxf [--vse | --cekej]'); process.exit(1); }
  if (p.includes('--cekej')) { // f může být i složka: hlídá v ní všechny DXF do 50 MB, které program uložil
    const casy = new Map(), soubory = () => fs.statSync(f).isDirectory() ? fs.readdirSync(f).filter(n => /\.dxf$/i.test(n)).map(n => path.join(f, n)) : [f];
    for (;; await new Promise(r => setTimeout(r, 2000))) { let s = []; try { s = soubory(); } catch { continue; } for (const q of s) { let t; try { t = fs.statSync(q); } catch { continue; } if (t.size > 5e7 || t.mtimeMs === casy.get(q) || Date.now() - t.mtimeMs < 1500) continue; casy.set(q, t.mtimeMs); try { const v = otevri(q); if (OS.vsechnyPripominky(v).some(w => w.stav === 'predano')) { console.log(q); vypis(v); return; } } catch (e) { console.error(q, e.message); } } }
  }
  vypis(otevri(f), p.includes('--vse'));
})();
