// Spuštění: node test/test.js (bez balíčků)
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
require('../src/jadro.js');
const { Model } = globalThis.OpenStavby;
const blizko = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const test = (n, f) => { f(); console.log('OK  ' + n); };
const novy = () => { const m = new Model(); m.typy.set('stena', { barva: [1, 1, 1, 255] }); return m; };
const dum = (m, z = 0, t = 300, zn = 1) => {
  const R = zn > 0 ? [[0, 0], [8000, 0], [8000, 6000], [0, 6000]] : [[0, 0], [0, 6000], [8000, 6000], [8000, 0]];
  return R.map((a, i) => m.stena('stena', a, R[(i + 1) % 4], z, t, 2750, zn));
};

test('čtyři stěny: objem bez dvojitých rohů', () => { for (const s of [1, -1]) { const m = novy(); dum(m, 0, 300, s); blizko(m.soucty.get('stena').objem, (8 * 6 - 7.4 * 5.4) * 2.75); } });
test('stěny vně čáry: rohy doplněné', () => { const m = novy(); const R = [[0, 0], [8000, 0], [8000, 6000], [0, 6000]]; R.forEach((a, i) => m.stena('stena', a, R[(i + 1) % 4], 0, 300, 2750, -1)); blizko(m.soucty.get('stena').objem, (8.6 * 6.6 - 48) * 2.75); });
test('izolant dokola a okno skrz obě vrstvy', () => {
  const m = novy(), S = dum(m); for (const s of S) assert.ok(m.plast('izolant', s, true, 160));
  blizko(m.soucty.get('izolant').objem, (8.32 * 6.32 - 48) * 2.75);
  assert.ok(m.otvor(S[0], { typ: 'okno', od: 2000, sirka: 1500, parapet: 900, vyska: 1500, sklo: true, barva: [0, 0, 0, 255] }));
  blizko(m.soucty.get('izolant').objem, (8.32 * 6.32 - 48) * 2.75 - 1.5 * 1.5 * .16);
  blizko(m.soucty.get('stena').objem, (48 - 7.4 * 5.4) * 2.75 - 1.5 * 1.5 * .3);
});
test('izolant zevnitř', () => { const m = novy(), S = dum(m); for (const s of S) assert.ok(m.plast('izolant', s, false, 100)); assert.ok(!m.plast('izolant', S[0], false, 100)); });
test('otvor mimo stěnu a přes jiný otvor se odmítne', () => {
  const m = novy(), [s] = dum(m), o = od => ({ typ: 'okno', od, sirka: 1500, parapet: 900, vyska: 1500, sklo: true, barva: [0, 0, 0, 255] });
  assert.ok(!m.otvor(s, o(0))); assert.ok(m.otvor(s, o(1000))); assert.ok(!m.otvor(s, o(2000))); assert.ok(!m.otvor(s, o(7000)));
});
test('výkop: objem a zpět/vpřed', () => {
  const m = novy(); assert.ok(m.vykop({ x: 0, y: 0, l: 8000, w: 6000, u: 0 }, -3000)); const v = m.teren.vykop;
  let cekam = 0; for (let k = 0; k < 240 * 240; k++) if (m.teren.dno[k] === -3000) cekam += (m.teren.puvodni(k) + 3000) * 62500;
  blizko(v, cekam, 1e4); assert.strictEqual(m.teren.dno.filter(x => x === -3000).length, 32 * 24);
  m.krokZpet(); blizko(m.teren.vykop, 0, 1); m.krokVpred(); blizko(m.teren.vykop, v, 1);
});
test('zásyp: vrátí původní terén a vynechá místo pod deskou', () => {
  const m = novy(), r = { x: 0, y: 0, l: 8000, w: 8000, u: 0 }; m.vykop(r, -2000); assert.ok(m.zasyp(r, 1e6)); blizko(m.teren.vykop, 0, 1); assert.ok(m.teren.dno.every(Number.isNaN));
  m.krokZpet(); m.kvadr('deska', { x: 0, y: 0, z: -2000, l: 4000, w: 4000, h: 250, u: 0 }); m.zasyp(r, 1e6); assert.strictEqual(m.teren.dno.filter(x => x === -2000).length, 16 * 16);
});
test('pasy pod deskou: objem bez překryvu, rýhy a jedno zpět', () => {
  const m = novy(), d = m.kvadr('deska', { x: 0, y: 0, z: -1000, l: 10000, w: 8000, h: 250, u: 0 }), { pasy } = m.navrhPasu(d, 500, 800); assert.ok(m.pasy('pas', pasy));
  blizko(m.soucty.get('pas').objem, (80 - 9 * 7) * .8); assert.strictEqual(m.teren.vyska(-4800, 0), -1800); assert.ok(m.navrhPasu(d, 500, 800).chyba);
  const v = m.navrhPasu1('pas', d, [0, -4000], [0, 4000], 500, 800).pasy; blizko(v[0].l, 7000); m.pasy('pas', v); blizko(m.soucty.get('pas').objem, (17 + 3.5) * .8);
  m.krokZpet(); m.krokZpet(); assert.strictEqual(m.prvky.size, 1); blizko(m.teren.vykop, 0, 1);
});
test('příčka do T se zkrátí k líci a po zbourání stěny se vrátí', () => {
  const m = novy(), S = dum(m), p = m.stena('stena', [4000, 0], [4000, 6000], 0, 115, 2750, 1); assert.deepStrictEqual(m.prvky.get(p).zkrat, [300, 300]);
  m.smaz(S[0]); assert.deepStrictEqual(m.prvky.get(p).zkrat, [0, 300]); m.krokZpet(); assert.deepStrictEqual(m.prvky.get(p).zkrat, [300, 300]);
});
test('smazání stěny: soused převezme roh, zpět vrátí přesný stav', () => {
  const m = novy(), S = dum(m); m.plast('izolant', S[0], true, 160); const pred = JSON.stringify(m.uloz().prvky.sort((a, b) => a.id - b.id));
  m.smaz(S[0]); assert.strictEqual(m.prvky.size, 3); assert.deepStrictEqual(m.prvky.get(S[1]).zkrat, [0, 0]);
  m.krokZpet(); assert.strictEqual(JSON.stringify(m.uloz().prvky.sort((a, b) => a.id - b.id)), pred);
});
test('vše zpět = prázdný model i index', () => {
  const m = novy(), S = dum(m); m.plast('izolant', S[1], true, 160); m.smaz(S[1]); while (m.krokZpet());
  assert.strictEqual(m.prvky.size, 0); assert.strictEqual(m.bunky.size, 0); for (const s of m.soucty.values()) blizko(s.objem, 0);
});
test('paprsek trefí stěnu i terén', () => {
  const m = novy(), S = dum(m, 1000), h = m.paprsek([4000, -5000, 2000], [0, 1, 0], 50000);
  assert.strictEqual(h.teleso.id, S[0]); blizko(h.t, 5000); assert.strictEqual(h.osa, 1);
  const t = m.teren.paprsek([-9000, -9000, 20000], [0, 0, -1], 50000); blizko(t.z, m.teren.vyska(-9000, -9000), 2);
});
test('uložení a načtení je beze ztrát', () => {
  const m = novy(), S = dum(m); m.vykop({ x: 0, y: 0, l: 4000, w: 4000, u: .3 }, -2000); m.plast('izolant', S[0], true, 160); m.cara([0, 0], [1, 1], null);
  const a = JSON.stringify(m.uloz()), k = novy(); k.nacti(JSON.parse(a)); assert.strictEqual(JSON.stringify(k.uloz()), a); blizko(k.teren.vykop, m.teren.vykop, 10);
});
test('projekt nemá žádné balíčky ani odkazy na cizí servery', () => {
  const R = path.join(__dirname, '..'); assert.ok(!fs.existsSync(R + '/node_modules') && !fs.existsSync(R + '/package.json'));
  for (const f of ['index.html', ...['src', 'mody'].flatMap(d => fs.readdirSync(R + '/' + d).map(x => d + '/' + x))]) assert.ok(!/https?:\/\/|\bimport\b|\brequire\(/.test(fs.readFileSync(R + '/' + f, 'utf8')), f);
});
