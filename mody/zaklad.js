// Základní bloky. Používají stejné rozhraní jako každý cizí mód.
OpenStavby.mod('zaklad', 'Základní stavba', api => {
  api.blok({ id: 'cara', nazev: 'Čára', druh: 'cara', barva: [255, 140, 30, 255] });
  api.blok({ id: 'vykop', nazev: 'Výkop', druh: 'vykop', barva: [128, 92, 60, 255],
    q: { klic: 'hloubka', nazev: 'hloubka', hodnoty: [250, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000, 3500, 4000], vychozi: 1000 } });
  api.blok({ id: 'deska', nazev: 'ŽB deska', druh: 'deska', barva: [176, 178, 180, 255], vzor: 2,
    q: { klic: 't', nazev: 'tloušťka', hodnoty: [150, 200, 250, 300, 400], vychozi: 250 } });
  api.blok({ id: 'stena', nazev: 'Zdivo', druh: 'stena', barva: [196, 112, 78, 255], vzor: 1,
    q: { klic: 't', nazev: 'tloušťka', hodnoty: [100, 150, 200, 250, 300, 380, 440], vychozi: 300 },
    h: { klic: 'v', nazev: 'výška', hodnoty: [1000, 2500, 2750, 3000, 3500], vychozi: 2750 } });
  api.blok({ id: 'izolant', nazev: 'Izolant', druh: 'plast', barva: [240, 236, 214, 255], vzor: 3,
    q: { klic: 't', nazev: 'tloušťka', hodnoty: [50, 100, 120, 160, 200, 240], vychozi: 160 } });
  api.blok({ id: 'okno', nazev: 'Okno', druh: 'otvor', barva: [70, 78, 86, 255], sklo: true, parapet: 900,
    q: { klic: 'sirka', nazev: 'šířka', hodnoty: [750, 1000, 1250, 1500, 2000, 2500, 3000], vychozi: 1500 },
    h: { klic: 'vyska', nazev: 'výška', hodnoty: [500, 750, 1000, 1250, 1500], vychozi: 1500 } });
  api.blok({ id: 'dvere', nazev: 'Dveře', druh: 'otvor', barva: [120, 82, 52, 255], sklo: false, parapet: 0,
    q: { klic: 'sirka', nazev: 'šířka', hodnoty: [700, 800, 900, 1000, 1250, 1500], vychozi: 1000 },
    h: { klic: 'vyska', nazev: 'výška', hodnoty: [2000, 2100, 2250], vychozi: 2100 } });

  api.ukazatel('Výkop', m => m.teren.vykop / 1e9, 'm³');
  api.ukazatel('Beton', m => api.soucet('deska').objem, 'm³');
  api.ukazatel('Zdivo', m => api.soucet('stena').objem, 'm³');
  api.ukazatel('Izolant', m => api.soucet('izolant').plocha, 'm²');
});
