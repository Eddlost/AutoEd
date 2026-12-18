// Zabalí support/autoed.lin, autoed.pat a autoed.shp do vykres/podpora.js, aby je program měl i bez serveru.
//   node nastroje/podpora.js
// Spusť po každé změně souborů ve složce support/. Test hlídá, že jsou obě místa stejná.
'use strict';
const fs = require('fs'), path = require('path'), K = path.join(__dirname, '..'), cti = f => fs.readFileSync(path.join(K, 'support', f), 'utf8'), lin = cti('autoed.lin'), pat = cti('autoed.pat'), shp = cti('autoed.shp');
const zabal = t => '`' + t.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';
fs.writeFileSync(path.join(K, 'vykres', 'podpora.js'), `// Výchozí knihovna typů čar a šraf. Soubor vyrábí nastroje/podpora.js ze složky support/, ručně ho neupravuj.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./dxf.js') : root.OS;
const LIN = ${zabal(lin)};
const PAT = ${zabal(pat)};
const SHP = ${zabal(shp)};
const popisy = {}; for (const r of PAT.split(/\\r?\\n/)) { const m = /^\\*([^,]+),\\s*(.*)$/.exec(r.trim()); if (m) popisy[m[1].trim()] = m[2].trim(); }
for (const [n, r] of OS.ctiPat(PAT)) if (!OS.VZORY[n]) OS.VZORY[n] = r; // šrafy jsou hned k použití
Object.assign(OS, { PODPORA: { lin: LIN, pat: PAT, shp: SHP }, TYPY_PODPORY: OS.ctiLin(LIN), TVARY: OS.ctiShp(SHP), POPISY_VZORU: popisy }); // typy čar se do výkresu přidají, až když je někdo vybere
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
`);
console.log(`vykres/podpora.js: ${(lin.match(/^\*/gm) || []).length} typů čar, ${(pat.match(/^\*/gm) || []).length} šraf, ${(shp.match(/^\*/gm) || []).length} značek`);
