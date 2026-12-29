# AutoEd

**Open-source CAD pro české stavebnictví.** Kreslení stavebních výkresů v prohlížeči, ovládání jako v běžném CADu, soubory jsou rovnou DXF.

**Vyzkoušej hned: https://eddlost.github.io/AutoEd/** (Chrome na počítači, nic se neinstaluje)

Program vznikl z mé frustrace při práci s jiným CAD softwarem. Jméno je vtip: cED není *computer aided design*, ale *computer Eda design*.

- **Připravený na kreslení.** Nový výkres začíná s jednou hladinou „0“ (bílá, 0,15 mm), další si založíš sám nebo je založí příkazy. Typy čar včetně sítí, šrafy stavebních materiálů, knihovna bloků a rozpiska jsou připravené hned. Žádné shánění podpůrných souborů.
- **Kreslí i tvůj AI agent.** Do výkresu napíšeš připomínku („tady chybí zpětný zásyp“), předáš ji a agent (Claude Code, Codex, Cursor…) výkres opraví. Nepotřebuješ klíč ani server. Návod je níže v oddílu [AI agent](#ai-agent) a v [AGENTS.md](AGENTS.md).
- **Bez cizích balíčků.** Žádné `node_modules`, žádné knihovny ze sítě, žádný překlad. Všechno je čitelný JavaScript v tomhle repozitáři, hlídá to test. Výkresy se nikam neposílají, zůstávají ve tvém počítači.
- **Ovládání, které znáš.** Zkratky, výběr, úchopy i psaní rozměrů fungují tak, jak jsi z CADu na Macu zvyklý. Z verzí pro Windows se mi dělá špatně.

**Stav: prototyp.** Před odevzdáním výkres vždy zkontroluj.

## Spuštění

- **Na webu:** https://eddlost.github.io/AutoEd/
- **U sebe:** stáhni repozitář a otevři `index.html` v Chrome.

**DWG otevřeš rovnou** (formáty 2000 až 2018), čtečka je vlastní a je součástí repozitáře. Uložení vytvoří DXF, původní DWG zůstane beze změny. Starší formát program odmítne a poradí uložit výkres jako „DWG 2018“.

**PDF a obrázek dáš pod výkres** příkazem PK. Z vektorového PDF jsou čáry, texty a plochy, takže se na ně dá chytat a jdou rozložit na běžné prvky. Sken a obrázek se uloží přímo do DXF. Měřítko vybereš, nebo ho program spočítá ze dvou bodů a známé délky.

## Poprvé v AutoEd?

V úvodním okně nebo přes **Průvodce** v horní liště si vyber jednu ze sedmi kapitol. Začni **Prvním půdorysem**: v osmi krocích nakreslíš místnost se stěnami, dveřmi, oknem a kótami a dáš ji do PDF. Další kapitoly jsou základy kreslení, půdorys a bloky, nastavení výkresu, automatizace, podklad z PDF a kreslení s agentem. Každá kapitola má vlastní cvičnou záložku. Předání agentovi v ní probíhá jen jako místní simulace.

**Ukaž mi** přehraje pohyb myši, kliknutí i zadání kláves bez kreslení. Když začneš něco dělat, ukázka zmizí. Po dvou sekundách bez činnosti začne znovu. Pak si krok vyzkoušej sám. Například u místnosti klikni na první roh, posuň myš doprava nahoru a zadej `4000` → `Tab` → `3000` → `Enter`. Po splnění se objeví další krok. Můžeš také krok přeskočit, vrátit se nebo průvodce ukončit. K rozpracované kapitole se vrátíš ve stejném prohlížeči přes **Průvodce**.

Tlačítko **Nástroje** přepíná mezi popisky a kompaktními ikonami. Šipka v rohu nástroje otevře další možnosti, například tvary schodiště. Klik na nástroj pak spustí tu, kterou jsi v nabídce vybral naposledy. Napsaný příkaz se panelem neřídí: `C` začne vždy kružnicí ze středu a poloměru, jinou zvolíš písmenem, například `C` → `Enter` → `T` → `Enter` pro tři body. Vpravo můžeš hledat hladiny i bez diakritiky.

### Jak přepnout WC z půdorysu do řezu

1. Otevři **Knihovnu bloků** (`KN`) a vyber **Koupelna**. Nahoře u náhledů můžeš přepnout celou nabídku na **Řez**.
2. Vyber WC, kliknutím ho umísti a stiskni `Esc` pro ukončení vkládání.
3. Klikni na obrys WC. Vpravo ve **Vlastnostech → Zobrazení** vyber **Půdorys** nebo **Řez**. Ostatní kopie ve výkresu zůstanou stejné. Volba se uloží do DXF.

Přepínač funguje pro předměty v kategoriích **Koupelna** a **Kuchyně**. Jde o schematické 2D kresby s typickými výškami. U WC odpovídá bod vložení styku stěny a hotové podlahy. Rozměry pro realizaci ověř podle konkrétního výrobku.

## AI agent

Agent musí být **programovací agent, který umí číst a měnit soubory v počítači** (Claude Code, Codex, Cursor, Antigravity…). Chat v prohlížeči nestačí, k tvým souborům se nedostane.

1. **Stáhni tenhle repozitář** do počítače (zelené tlačítko Code → Download ZIP, nebo `git clone`).
2. **Spusť agenta ve složce toho repozitáře.** Tam najde návod [AGENTS.md](AGENTS.md) i nástroje, kterými výkres čte, prohlíží a ukládá. Jinde je nenajde.
3. V programu otevři výkres a příkazem `KM` napiš připomínky přímo do míst, kterých se týkají.
4. Dej „Předat agentovi“. Program uloží DXF na disk.
5. Agentovi napiš: „Přečti AGENTS.md a zapracuj připomínky ve výkresu CESTA/K/VÝKRESU.dxf.“
6. Agent se na místo podívá (`nastroje/nahled.js` mu ho vykreslí jako obrázek), výkres upraví a ke každé připomínce napíše, co udělal.
7. Otevřený program si opravený výkres načte sám.

Výkres může ležet kdekoli v počítači, do repozitáře ho nedávej.

## Co umí

- **Kreslit:** čára, obdélník, kružnice, oblouk, šrafy stavebních materiálů.
- **Skica místností:** táhneš obdélníky, vidíš m², hrany se přichytí na mezeru pro příčku. Z hotové skici program udělá stěny i tabulku místností; stěny nabídne hned po první místnosti.
- **Automatizace:** autokóty přes stěny, řetězce kót, legenda šraf, tabulka místností (před uložením a tiskem se přepočítá).
- **Knihovna bloků (KN):** nábytek, zařizovací předměty, prostupy, zeleň a doprava; rozměry se mění ve Vlastnostech nebo tažením hrany.
- **Vlastní bloky:** nový z výběru (B), úprava dvojklikem (BE). „Moje bloky“ si prohlížeč pamatuje pro všechny výkresy.
- **Připomínky pro agenta (KM):** klikneš nebo táhneš přes oblast a napíšeš, co opravit. „Předat agentovi“ uloží soubor. Agent připomínky přečte přes `node nastroje/agent.js vykres.dxf`, výkres opraví a program ho sám načte.
- **Podklad (PK):** cizí DXF, například katastr, jako zamčený šedý blok pod výkresem.
- **Připojené výkresy (XR):** vybereš DXF a program je dosadí na místo referencí. Obsah reference se do souboru nezapisuje.
- **Terén:** z vrstevnic s výškou (i z připojeného zaměření) udělá plochu. RV srovná uzavřenou čáru do roviny, vodorovné, se spádem nebo podle výšek v rozích, dopočítá svahy, nové vrstevnice a kubatury a umí vyrovnat výkop s násypem. VT ukáže výšku pod kurzorem, RT udělá řez, VV dá vrstevnice k ruční úpravě, PT přepočítá.
- **Bloky:** dveře (jednokřídlé, dvoukřídlé i asymetrické, posuvné, jen otvor, s pevným dílem a nadsvětlíkem) a okna jako parametrický blok. Najdou si stěnu pod kurzorem i její tloušťku, rozměry jdou měnit kdykoli. Na ose nesou značku s bublinou (druh, číslo, rozměry), stejný výrobek dostane stejné číslo.
- **Popsat:** text, řetězcové kóty, šikmé kóty (DAL), úhlové kóty (DAN), výškové kóty, odkazy, bloky.
- **Upravit:** posun, kopie, otočení, zrcadlení, odsazení, oříznutí, prodloužení, spojení, zaoblení rohu, protažení, přerušení, rozbití, převzetí vzhledu.
- **Hydroizolace (HI):** vedeš jednu křivku, kreslí se jako plné obdélníky mezi dvěma tenkými čarami. Šířka na papíře je stejná v každém měřítku.
- **Oblast měřítka (MO):** detail 1:5 vedle půdorysu 1:50 v jednom modelu. Obtáhneš část výkresu a napíšeš měřítko. Uvnitř se čáry, kóty a texty řídí tímto měřítkem.
- **Typy čar a šrafy:** program má vlastní sadu ve složce [`support/`](support/): 25 šraf materiálů (zdivo podle pevnosti, EPS, XPS, minerální vlna, potěr, omítka…) a 55 typů čar včetně inženýrských sítí s kreslenou značkou v čáře (vodovod, kanalizace, plyn, elektro, sdělovací). Soubory `autoed.pat`, `autoed.lin` a `autoed.shp` jsou v běžném formátu a jdou použít i v jiném CADu. Licence MIT.
- **Další typy čar a šrafy:** vlastní soubor `.lin` nebo `.pat` přetáhneš do okna nebo vybereš přes Otevřít. Program si ho pamatuje v prohlížeči, do výkresu se uloží jen to, co použiješ. Značky v čarách ze souborů `.shx` program nenačítá: po otevření výkresu na ně upozorní a místo nich vybereš přednastavený typ.
- **Šrafy:** samostatný polygon v hladině Šrafy, na okolní čáry se neváže. Náhled pod kurzorem, výběr vzoru obrázkem, měřítko a úhel jdou měnit i potom.
- **Chytat:** konec, střed, osa, kvadrant, průsečík, kolmo, vložení, nejbližší; nastavení je vpravo dole. Na listu se chytá i na výkres ve výřezu.
- **Víc výkresů:** každý ve své záložce, kopírování mezi nimi přes `Cmd` + `C` a `Cmd` + `V`.
- **Kóty z cizích výkresů:** převezme jejich styl. Táhnout jde měřený bod, kótovací čára i text, vybraný řetěz najednou.
- **Hladiny:** barva, tloušťka čáry, zámek, viditelnost.
- **Listy:** A4 až A0, výřezy v měřítku, rozpiska, tisk do vektorového PDF, černobíle i barevně. Když list chybí, tlačítko „Vytisknout PDF“ ho nejdřív nabídne založit.
- **Komu co poslat:** kdo má CAD, tomu pošli DXF. Kdo ho nemá, tomu pošli PDF.

Ovládání je odměřené podle zavedeného CADu na Macu:

- Klikem se do výběru přidává, `Shift` odebírá, klik do prázdna začne okno a výběr nechá. Ruší ho jen `Esc`.
- Úchop se chytí klikem, visí na kurzoru a potvrdí druhým klikem. Mezerník přepíná protažení, posun, otočení, měřítko a zrcadlení.
- Rozměry se píší přímo u kurzoru, `Tab` zamkne délku a přejde na úhel. Trasování vede směry po 45° a od bodů, na kterých se zastavíš.
- Pravé tlačítko otevře nabídku. Zkratky: `L`, `PL`, `REC`, `C`, `H`, `T`, `D`, `M`, `CO`, `RO`, `MI`, `O`, `TR`, `EX`, `J`, `F`, `S`, `BP`, `BR`, `DV`, `OK`… Při psaní se ukáže seznam, hledá i podle českých a anglických názvů.

DWG se při otevření převede na DXF. Soubory uložené odsud jdou otevřít v jiných CAD programech (zkoušeno na novém výkresu i na výkresu s 12 listy).

Otevřený soubor zůstává v paměti celý. Při uložení se přepíše jen to, co se změnilo, takže se neztratí ani věci, které program neumí zobrazit.

| Cesta | Obsah |
|---|---|
| `vykres/jadro.js` | prvky, geometrie, šrafy, kóty, úpravy, zpět/vpřed |
| `vykres/pdf.js` | čtení PDF, podklad z PDF a z obrázku, kalibrace, rozložení na čáry |
| `vykres/dwg.js` | čtení DWG a převod na DXF; logika podle ACadSharp (MIT) |
| `vykres/dwg-zapis.js` | zkušební zápis DWG 2000 s kontrolou po zápisu, tlačítko je zatím skryté (`?dwg=1`); logika podle ACadSharp (MIT) |
| `vykres/dxf.js` | čtení a zápis DXF, prázdný výkres, rozpiska |
| `vykres/otvory.js` | dveře, okna a hledání stěny |
| `vykres/znacky.js` | výšková kóta a osa jako blok s atributem |
| `vykres/skica.js` | místnosti, stěny z místností, tabulky, schody, knihovna |
| `pluginy/architektura.js` | bloky pro architekturu; vzor, jak napsat vlastní plugin |
| `vykres/teren.js` | připojené výkresy, síť z vrstevnic, roviny, kubatury |
| `vykres/kresba.js` | kreslení na obrazovku i do PDF |
| `vykres/app.js` | příkazy, myš, klávesnice, panely a řízení průvodce |
| `vykres/pruvodce.js` | kapitoly, dílčí pokyny, cvičné výkresy a přehrávání ukázek |
| `vykres/zarizeni.js` | pozná telefon a tablet; telefon pošle na `telefon.html`, tablet dostane upozornění |
| `telefon.html`, `telefon/` | uvítání na telefonu s odkazem na počítač a videem, které se stáhne jen na telefonu |
| `vykres/editor.css` | rozvržení editoru, nástroje, knihovna a úvodní okno |
| `hlaseni/` | tlačítko Nahlásit chybu a služba, která z hlášení založí issue ([návod](hlaseni/README.md)) |
| `test/vykres.js` | `node test/vykres.js` |

**Neumí zatím:** zobrazit odkazy MULTILEADER v souboru DXF (z DWG se převedou na čáru, šipku a text), obrázky, upravovat úhlové a poloměrové kóty, kreslit stěnu jako jeden prvek.

## Sourozenec ve 3D

Prohlídka domu ve 3D a studie pozemku s terénem z ČÚZK jsou v repozitáři [Stavby3D](https://github.com/Eddlost/Stavby3D).

## Kontroly

U každého pull requestu běží automaticky:

- `node test/repo.js`: žádné cizí balíčky, nic se nestahuje z cizí adresy, všechny skripty jdou přeložit.
- `node test/vykres.js`, `node test/dwg.js`, `node test/dwg-zapis.js` a `node test/pdf.js`: testy jádra, čtení a zápisu.
- `node test/hlaseni.js`: text hlášení chyby a služba, která z něj založí issue.
- `node test/prohlizec.js chromium` a `webkit`: program se v prohlížeči načte bez chyb a jde v něm kreslit. WebKit je jádro prohlížeče Safari.
- `node test/pruvodce.js chromium` a `webkit`: každý krok průvodce jde splnit po dílčích pokynech podle jejich ukázky a průvodce se vrátí na správný pokyn po Esc, jiném příkazu i jiném pořadí.
- Kompatibilita: změna nerozbije program, který na AutoEd navazuje. U pull requestů z cizích forků se přeskočí.

První tři příkazy pustíš i u sebe, nepotřebují nic kromě Node. Zkouška v prohlížeči potřebuje Playwright, postup je na začátku souboru `test/prohlizec.js`.

## Licence

[MIT](LICENSE). Používej, upravuj a šiř, jen nech uvedeného autora. Čtení a zápis DWG vychází z knihovny ACadSharp, její licence je v [LICENCE-PREVZATE.md](LICENCE-PREVZATE.md).
