# OpenStavby

Kreslení stavebních výkresů v prohlížeči. Ovládání jako v AutoCADu, soubory jsou rovnou DXF.

**Stav: prototyp.** Před odevzdáním výkres vždy zkontroluj.

## Spuštění

Na webu: https://eddlost.github.io/OpenStavby/ (Chrome na počítači).

U sebe: otevři `index.html` v Chrome. Nic se neinstaluje, nepřekládá a výkresy se nikam neposílají.

Vlastní AI agent (Claude Code, Codex, Cursor…): postup je v [AGENTS.md](AGENTS.md).

## Co umí

- **Kreslit:** čára, obdélník, kružnice, oblouk, šrafy stavebních materiálů.
- **Skica místností:** táhneš obdélníky, vidíš m², hrany se přichytí na mezeru pro příčku. Z hotové skici program udělá stěny i tabulku místností.
- **Automatizace:** autokóty přes stěny, řetězce kót, legenda šraf, tabulka místností (před uložením a tiskem se přepočítá).
- **Knihovna bloků (KN):** nábytek, zařizovací předměty, prostupy, zeleň a doprava; rozměry se mění ve Vlastnostech nebo tažením hrany.
- **Vlastní bloky:** nový z výběru (B), úprava dvojklikem (BE). „Moje bloky“ si prohlížeč pamatuje pro všechny výkresy.
- **Připomínky pro agenta (KM):** klikneš nebo táhneš přes oblast a napíšeš, co opravit. „Předat agentovi“ uloží soubor. Agent připomínky přečte přes `node nastroje/agent.js vykres.dxf`, výkres opraví a program ho sám načte.
- **Podklad (PK):** cizí DXF, například katastr, jako zamčený šedý blok pod výkresem.
- **Připojené výkresy (XR):** vybereš DXF a program je dosadí na místo referencí. Obsah reference se do souboru nezapisuje.
- **Terén:** z vrstevnic s výškou (i z připojeného zaměření) udělá plochu. RV srovná uzavřenou čáru do roviny, vodorovné, se spádem nebo podle výšek v rozích, dopočítá svahy, nové vrstevnice a kubatury a umí vyrovnat výkop s násypem. VT ukáže výšku pod kurzorem, RT udělá řez, VV dá vrstevnice k ruční úpravě, PT přepočítá.
- **Bloky:** dveře (jednokřídlé, dvoukřídlé, posuvné, jen otvor) a okna jako parametrický blok. Najdou si stěnu pod kurzorem i její tloušťku, rozměry jdou měnit kdykoli. Na ose nesou značku s bublinou (druh, číslo, rozměry), stejný výrobek dostane stejné číslo.
- **Popsat:** text, řetězcové kóty, výškové kóty, odkazy, bloky.
- **Upravit:** posun, kopie, otočení, zrcadlení, odsazení, oříznutí, prodloužení, spojení, zaoblení rohu, protažení, přerušení, rozbití, převzetí vzhledu.
- **Šrafy:** samostatný polygon v hladině Šrafy, na okolní čáry se neváže. Náhled pod kurzorem, výběr vzoru obrázkem, měřítko a úhel jdou měnit i potom.
- **Chytat:** konec, střed, osa, kvadrant, průsečík, kolmo, vložení, nejbližší; nastavení je vpravo dole. Na listu se chytá i na výkres ve výřezu.
- **Víc výkresů:** každý ve své záložce, kopírování mezi nimi přes `Cmd` + `C` a `Cmd` + `V`.
- **Kóty z AutoCADu:** převezme jejich styl. Táhnout jde měřený bod, kótovací čára i text, vybraný řetěz najednou.
- **Hladiny:** barva, tloušťka čáry, zámek, viditelnost.
- **Listy:** A4 až A0, výřezy v měřítku, rozpiska, tisk do vektorového PDF, černobíle i barevně.

Ovládání je odměřené podle AutoCADu 2027 na Macu:

- Klikem se do výběru přidává, `Shift` odebírá, klik do prázdna začne okno a výběr nechá. Ruší ho jen `Esc`.
- Úchop se chytí klikem, visí na kurzoru a potvrdí druhým klikem. Mezerník přepíná protažení, posun, otočení, měřítko a zrcadlení.
- Rozměry se píší přímo u kurzoru, `Tab` zamkne délku a přejde na úhel. Trasování vede směry po 45° a od bodů, na kterých se zastavíš.
- Pravé tlačítko otevře nabídku. Zkratky: `L`, `PL`, `REC`, `C`, `H`, `T`, `D`, `M`, `CO`, `RO`, `MI`, `O`, `TR`, `EX`, `J`, `F`, `S`, `BP`, `BR`, `DV`, `OK`… Při psaní se ukáže seznam, hledá i podle českých a anglických názvů.

DWG je potřeba nejdřív uložit v AutoCADu jako DXF. Soubory uložené odsud AutoCAD 2027 otevře (zkoušeno na novém výkresu i na výkresu s 12 listy).

Otevřený soubor zůstává v paměti celý. Při uložení se přepíše jen to, co se změnilo, takže se neztratí ani věci, které program neumí zobrazit.

| Cesta | Obsah |
|---|---|
| `vykres/jadro.js` | prvky, geometrie, šrafy, kóty, úpravy, zpět/vpřed |
| `vykres/dxf.js` | čtení a zápis DXF, prázdný výkres, rozpiska |
| `vykres/otvory.js` | dveře, okna a hledání stěny |
| `vykres/skica.js` | místnosti, stěny z místností, tabulky, schody, knihovna |
| `pluginy/architektura.js` | bloky pro architekturu; vzor, jak napsat vlastní plugin |
| `vykres/teren.js` | připojené výkresy, síť z vrstevnic, roviny, kubatury |
| `vykres/kresba.js` | kreslení na obrazovku i do PDF |
| `vykres/app.js` | příkazy, myš, klávesnice, panely |
| `test/vykres.js` | `node test/vykres.js` |

**Neumí zatím:** zobrazit odkazy MULTILEADER, obrázky, upravovat úhlové a poloměrové kóty, kreslit stěnu jako jeden prvek.

# 3D studie

Samostatná stránka `3d.html`: pozemek z ČÚZK a hmoty domu, ovládání jako v Minecraftu. Teď stranou, výkresy mají přednost.

## Fáze návrhu

Ve 3D se pohybuješ jako ve hře, ve 2D jako v AutoCADu (výběr, okno, úchopy, kolečko).

1. **Pozemek:** parcela, terén, katastr a okolní domy z ČÚZK. Jen prohlížení, bez nástrojů.
2. **Situace:** 2D papír s vrstevnicemi. Dům, garáž, stání, příjezd, opěrné zdi, sítě a kóty. Hlídá plochy a odstupy.
3. **Objem:** hmoty vytažené z půdorysu v situaci, podlaží i posun o půl patra, limity územního plánu, odstupy, bilance.
4. **Konstrukce:** výkopy, stěny, desky, základy, otvory; objem je vidět průhledně.

## Zásady

- **Žádné balíčky.** Žádné `node_modules`, žádné knihovny ze sítě. Hlídá to test.
- **Jediné spojení ven je ČÚZK** (`mody/cuzk.js`), a jen když načítáš pozemek nebo jeho letecký snímek.
- **Rozměry jsou skutečné,** v milimetrech. Blok je stavební prvek, ne krychle.
- **I základní bloky jsou mód.** Používají stejné rozhraní jako cizí rozšíření.

## Složky

| Cesta | Obsah |
|---|---|
| `src/jadro.js` | model, geometrie, výkopy, výměry, zpět/vpřed; běží i bez prohlížeče |
| `src/hmoty.js` | objem stavby, podlaží, bilance, odstupy |
| `src/situace.js` | náčrt situace: plochy, trasy, bilance, kreslení papíru |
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

## Data pozemku

Parcely a domy jsou z RÚIAN, terén z DMR 5G, výšky domů z digitálního modelu povrchu, snímek z Ortofota ČR. Zdroj: © ČÚZK.
Souřadnice jsou S-JTSK (EPSG:5514), výšky Bpv. Osa y míří na sever mapy, ne na zeměpisný sever.
Data stačí na studii. Na projekt je potřeba geodetické zaměření.

## Jak se počítá objem

- **Výška nad terénem:** koruna atiky minus nejnižší původní terén po obvodu hmoty.
- **Objem nad podlahou:** od podlahy po horní líc střešní desky, bez atiky a základů. Není to normový obestavěný prostor.
- **Zastavěná plocha a podlaží:** překryv hmot se počítá jednou.
- **Limity** zadává uživatel. Program je nezná a neověřuje, co územní plán měří jinak.

## Volný tvar

Soubor projektu může nést `vize`: trojúhelníkovou síť odjinud (třeba z Blenderu). Program ji zobrazí na pozemku, ale neumí ji upravit ani změřit.

## Známá omezení

- Pozemek má nejvýš 300 × 300 m. Okolní domy mají plochou střechu ve střední výšce.

- Rohy stěn se napojují jen v pravém úhlu.
- Výkop má krok 250 mm, stěny jámy jsou svislé. Zásyp vrací terén nejvýš po původní úroveň.
- Hmoty jsou obdélníky s plochou střechou. Šikmé střechy zatím nejsou.
- Trasy sítí kreslí uživatel, program neví, kudy skutečně vedou.
- Chybí IFC a export výkresů.
