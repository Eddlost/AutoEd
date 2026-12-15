# OpenStavby

Projektování staveb s ovládáním jako v Minecraftu. Malé jádro, všechno ostatní jsou módy.

**Stav: prototyp.** Ověřuje ovládání a výkon. Pozemek je ukázkový.

## Spuštění

Otevři `index.html` v Chrome. Nic se neinstaluje a nepřekládá.

## Zásady

- **Žádné balíčky.** Žádné `node_modules`, žádné knihovny ze sítě. Hlídá to test.
- **Rozměry jsou skutečné,** v milimetrech. Blok je stavební prvek, ne krychle.
- **I základní bloky jsou mód.** Používají stejné rozhraní jako cizí rozšíření.

## Složky

| Cesta | Obsah |
|---|---|
| `src/jadro.js` | model, geometrie, výkopy, výměry, zpět/vpřed; běží i bez prohlížeče |
| `src/zobrazeni.js` | kreslení přes WebGL2 |
| `src/app.js` | ovládání a obrazovka |
| `mody/` | bloky; nejkratší ukázka je `fotovoltaika.js` |
| `test/test.js` | `node test/test.js` |

## Výkon

MacBook s M1 Pro, Chromium, plocha 3024 × 1890 bodů, oblet a průlet budovou (konstrukce, TZB, panely):

| Prvků | Snímků za sekundu | Čas grafiky na snímek |
|---|---|---|
| 10 000 | 120 (strop displeje) | 3,7 ms |
| 50 000 | 120 (strop displeje) | 5,0 ms |
| 100 000 | 120 (strop displeje) | 7,5 ms |

Prvky jsou kvádry a válce. Složitější tvary (tvarovky, profily oken) budou náročnější.

## Známá omezení

- Rohy stěn se napojují jen v pravém úhlu.
- Výkop má krok 250 mm, stěny jámy jsou svislé. Zásyp vrací terén nejvýš po původní úroveň.
- Chybí skutečný terén z ČÚZK, sítě, IFC a export výkresů.
