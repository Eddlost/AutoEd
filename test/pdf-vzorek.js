// Zkušební PDF složené v kódu, aby v repozitáři nebyly soubory PDF. Používá ho test/pdf.js a test/prohlizec.js.
'use strict';
const zlib = require('zlib');
// objekty: { číslo: 'text' nebo [slovník, data, stlačit] }
const slozPdf = (objekty, konec = '/Root 1 0 R', tabulka = true) => {
  const C = [Buffer.from('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n', 'latin1')], kde = {}; let i = C[0].length; const dej = b => { b = Buffer.isBuffer(b) ? b : Buffer.from(b, 'latin1'); C.push(b); i += b.length; };
  for (const [c, o] of Object.entries(objekty)) { kde[c] = i; if (typeof o === 'string') dej(`${c} 0 obj\n${o}\nendobj\n`); else { let [s, d, st] = o; d = Buffer.isBuffer(d) ? d : Buffer.from(d, 'latin1'); if (st) d = zlib.deflateSync(d); dej(`${c} 0 obj\n<< ${s} ${st ? '/Filter /FlateDecode ' : ''}/Length ${d.length} >>\nstream\n`); dej(d); dej('\nendstream\nendobj\n'); } }
  if (tabulka) dej(`trailer\n<< ${konec} >>\nstartxref\n0\n%%EOF\n`); return new Uint8Array(Buffer.concat(C));
};
const MM = 72 / 25.4, mm = x => (x * MM).toFixed(4), k = 20 * .5522847; // kružnice o poloměru 20 mm ze čtyř křivek
const kruznice = (x, y) => [[x + 20, y, 'm'], [x + 20, y + k, x + k, y + 20, x, y + 20, 'c'], [x - k, y + 20, x - 20, y + k, x - 20, y, 'c'], [x - 20, y - k, x - k, y - 20, x, y - 20, 'c'], [x + k, y - 20, x + 20, y - k, x + 20, y, 'c']].map(r => r.map(q => typeof q === 'number' ? mm(q) : q).join(' ')).join('\n') + '\nh S';
const srafy = Array.from({ length: 12 }, (_, i) => `${mm(150 + i * 1.5)} ${mm(20)} m ${mm(160 + i * 1.5)} ${mm(30)} l S`).join('\n'), stupne = Array.from({ length: 12 }, (_, i) => `${mm(20 + i * 5.4)} ${mm(150)} m ${mm(20 + i * 5.4)} ${mm(170)} l S`).join('\n');
const CMAP = `/CIDInit /ProcSet findresource begin 1 begincodespacerange <00> <FF> endcodespacerange 2 beginbfchar <01> <0050> <02> <016F> endbfchar 1 beginbfrange <03> <05> <0061> endbfrange endcmap`;
// Vektorový list A3: obdélník 100 × 60 mm, kružnice, čárkovaná čára, plocha, ořez, vložený formulář, skrytá hladina, texty
const obsah = `1 0 0 1 0 0 cm ${mm(.5)} w 0 0 0 RG
${mm(20)} ${mm(20)} m ${mm(120)} ${mm(20)} l S ${mm(120)} ${mm(20)} m ${mm(120)} ${mm(80)} l S ${mm(120)} ${mm(80)} m ${mm(20)} ${mm(80)} l S ${mm(20)} ${mm(80)} m ${mm(20)} ${mm(20)} l S
q 1 0 0 RG ${mm(.25)} w ${kruznice(200, 100)} Q
q [${mm(6)} ${mm(3)}] 0 d ${mm(20)} ${mm(120)} m ${mm(220)} ${mm(120)} l S Q
q .5 g ${mm(250)} ${mm(50)} ${mm(40)} ${mm(20)} re f Q
q 1 1 1 rg 0 0 ${mm(420)} ${mm(297)} re f Q
q ${mm(300)} ${mm(200)} ${mm(50)} ${mm(50)} re W n ${mm(280)} ${mm(225)} m ${mm(400)} ${mm(225)} l S Q
q 1 0 0 1 ${mm(300)} ${mm(20)} cm /Fm Do Q
/OC /Skryta BDC ${mm(10)} ${mm(10)} m ${mm(400)} ${mm(280)} l S EMC
q ${mm(.13)} w ${srafy} Q
q ${mm(.13)} w ${stupne} Q
BT /F1 ${mm(5)} Tf ${mm(30)} ${mm(60)} Td (Pudorys) Tj ( 1.NP) Tj ET
BT /F1 ${mm(7)} Tf ${mm(300)} ${mm(10)} Td [(M\\354\\370) -20 (\\355tko 1:50)] TJ ET
BT /F2 10 Tf 0 1 -1 0 ${mm(350)} ${mm(100)} Tm <0102030405> Tj ET
BT /F1 5 Tf 3 Tr ${mm(50)} ${mm(50)} Td (neviditelny) Tj ET`;
const vektor = o => slozPdf({ 1: '<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [9 0 R] /D << /OFF [9 0 R] >> >> >>', 2: '<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /Fm 7 0 R >> /Properties << /Skryta 9 0 R >> >> >>',
  3: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${mm(420)} ${mm(297)}] /Contents 4 0 R ${o || ''} >>`, 4: ['', obsah, true], 5: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /BaseEncoding /WinAnsiEncoding /Differences [236 /ecaron 248 /rcaron] >> >>',
  6: '<< /Type /Font /Subtype /TrueType /BaseFont /AAAAAA+Pismo /FirstChar 1 /LastChar 5 /Widths [600 600 600 600 600] /ToUnicode 8 0 R >>', 7: ['/Type /XObject /Subtype /Form /BBox [0 0 1000 1000] /Matrix [2 0 0 2 0 0]', `0 0 m ${mm(10)} 0 l S`, true], 8: ['', CMAP, true], 9: '<< /Type /OCG /Name (Skryta) >>' });
// Sken A4 naležato otočený o 90°: jeden obrázek přes celou stránku
const sken = (() => { const w = 40, h = 30, d = Buffer.alloc(w * h * 3, 255); for (let y = 5; y < 15; y++) for (let x = 5; x < 20; x++) { d[(y * w + x) * 3 + 1] = 0; d[(y * w + x) * 3 + 2] = 0; } return () => slozPdf({ 1: '<< /Type /Catalog /Pages 2 0 R >>', 2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', 3: `<< /Type /Page /Parent 2 0 R /Rotate 90 /MediaBox [0 0 ${mm(210)} ${mm(297)}] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> >> >>`, 4: ['', `q ${mm(210)} 0 0 ${mm(297)} 0 0 cm /Im Do Q`], 5: [`/Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8`, d, true] }); })();
module.exports = { slozPdf, vektor, sken, mm };
