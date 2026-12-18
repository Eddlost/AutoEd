# Support files

Vlastní sada projektu AutoEd, licence MIT. Není převzatá z jiného programu.

| Soubor | Obsah |
|---|---|
| `autoed.pat` | 25 šraf materiálů. Rozměry v milimetrech na papíře. |
| `autoed.lin` | 55 typů čar: konstrukce, pásma, oplocení a inženýrské sítě. Sítě mají značku písmeny v čáře. |

## Jak je program používá

Program je má zabalené v `vykres/podpora.js`, takže fungují i bez serveru. Šrafy jsou v příkazu Šrafa (`H`), typy čar ve výběru typu čáry.

Po každé změně souboru spusť:

```bash
node nastroje/podpora.js
```

Test `node test/vykres.js` hlídá, že `support/` a `vykres/podpora.js` jsou stejné.

## Pravidla pro nové vzory

1. Název jen velká písmena bez diakritiky, číslice a podtržítko. Popis česky za čárkou.
2. Typ čáry nesmí potřebovat cizí soubor tvarů. Značku piš textem: `["KS",STANDARD,S=2,R=0.0,X=0,Y=-1]`.
3. Definici napiš sám. Nekopíruj ji ze souborů placených programů.
4. Vzhled drží zvyklosti českých výkresů. Shodu s ČSN 01 3420 a ČSN 01 3411 jsme neověřovali, před odevzdáním ji zkontroluj.

## Použití v jiném CADu

Soubory jsou v běžném formátu `.pat` a `.lin`, kódování UTF-8. Starší programy na Windows čekají kódování Windows-1250, popisy s diakritikou se v nich můžou zobrazit špatně. Názvy vzorů jsou bez diakritiky a fungují všude.
