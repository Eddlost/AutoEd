# Support files

Vlastní sada projektu AutoEd, licence MIT. Není převzatá z jiného programu.

| Soubor | Obsah |
|---|---|
| `autoed.pat` | 25 šraf materiálů. Rozměry v milimetrech na papíře. |
| `autoed.lin` | 55 typů čar: konstrukce, pásma, oplocení a inženýrské sítě. Sítě mají značku v čáře, kreslenou nebo písmeny. |
| `autoed.shp` | 16 kreslených značek sítí (vodovod, kanalizace, plyn, elektro, sdělovací, teplovod, plot). Zdrojový soubor tvarů. |

## Jak je program používá

Program je má zabalené v `vykres/podpora.js`, takže fungují i bez serveru. Šrafy jsou v příkazu Šrafa (`H`), typy čar ve výběru typu čáry.

Po každé změně souboru spusť:

```bash
node nastroje/podpora.js
```

Test `node test/vykres.js` hlídá, že `support/` a `vykres/podpora.js` jsou stejné.

## Pravidla pro nové vzory

1. Název jen velká písmena bez diakritiky, číslice a podtržítko. Popis česky za čárkou.
2. Typ čáry nesmí potřebovat cizí soubor tvarů. Značku nakresli do `autoed.shp` a odkaž ji jako `[NÁZEV,autoed.shx,s=.1]`, nebo ji napiš textem: `["KS",STANDARD,S=2,R=0.0,X=0,Y=-1]`.
3. Značka v `autoed.shp`: jednotka je 0,1 mm, osa x jde ve směru čáry, délka do 9 mm. Používej jen kódy 001, 002, 008 a 00C.
4. Definici napiš sám. Nekopíruj ji ze souborů placených programů.
5. Vzhled drží zvyklosti českých výkresů. Shodu s ČSN 01 3420 a ČSN 01 3411 jsme neověřovali, před odevzdáním ji zkontroluj.

## Použití v jiném CADu

Soubory jsou v běžném formátu `.pat`, `.lin` a `.shp`, kódování UTF-8. Soubor `autoed.shp` si jiný CAD musí nejdřív přeložit na `autoed.shx`. Do DXF program odkaz na soubor tvarů nepíše: jiný CAD ukáže čáru bez značky, AutoEd si značku po otevření doplní z knihovny. Starší programy na Windows čekají kódování Windows-1250, popisy s diakritikou se v nich můžou zobrazit špatně. Názvy vzorů jsou bez diakritiky a fungují všude.
