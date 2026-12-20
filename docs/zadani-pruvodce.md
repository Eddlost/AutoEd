# Zadání: interaktivní průvodce AutoEd

Pro Codex. Zadal Eda, sepsala Leah (Claude Code). Tento soubor je jen zadání, kód zatím nemění.

## Co je teď

- Průvodce „Poprvé v AutoEd?“ má 4 kroky: místnost (MS), stěny se šrafou (SM), výběr vybavení (KN), umístění vybavení.
- Kód: `vykres/app.js`, funkce `obnovLekci()` a tlačítka `#zacit`, `#dalsi`, `#ukoncit`. Panel `#lekce` je v `index.html`.
- Průvodce jen píše text. Uživatel nevidí, kam kliknout a co napsat.

## Cíl

Začátečník se naučí AutoEd postupně, od čáry až po práci s agentem. Každý krok mu nejdřív **ukáže** animovaná myš a pak ho uživatel udělá sám.

## Jak má krok fungovat

1. Panel ukáže nadpis a krátký pokyn (1–2 věty, zjednodušená technická čeština).
2. Tlačítko **Ukaž mi** spustí ukázku: kurzor-duch se přesune k tlačítku nebo do výkresu, ukáže klik (kroužek) a nad kurzorem ukáže psané klávesy, třeba `4000` `Tab` `3000` `Enter`.
3. Ukázka **nic nekreslí**. Kreslí jen uživatel.
4. Program sleduje stav výkresu. Když je krok splněný, ukáže „Hotovo“ a přejde dál.
5. Tlačítka: **Ukaž znovu**, **Přeskočit krok**, **Zpět o krok**, **Ukončit**.

## Kapitoly

Každá kapitola je samostatná. Uživatel ji spustí z nabídky Průvodce. Postup se ukládá do `localStorage`.

### 1. Základy kreslení
- Pohyb pohledu: kolečko přiblíží, stisknuté kolečko posune.
- Čára `L`: délka napsaná u kurzoru, `Tab` přepne na úhel.
- Obdélník `REC`: šířka, `Tab`, výška.
- Kružnice `C`: střed a poloměr.
- Odsazení `O`, oříznutí `TR`, zaoblení `F`.
- Posun `M`, kopie `CO`, výběr a úchopy.
- `Esc` zruší příkaz, `Cmd`/`Ctrl` + `Z` vrátí krok.

### 2. Půdorys a bloky
- Místnosti `MS` (rozměry přes `Tab`), stěny `SM` se šrafou.
- Dveře `DV` a okno `OK` do stěny.
- Knihovna `KN`: zařizovací předměty, otočení mezerníkem, přepnutí Půdorys / Řez ve Vlastnostech.
- Vlastní blok z výběru `B`.

### 3. Nastavení výkresu
- Hladiny: aktuální hladina, skrýt, zamknout.
- Měřítko výkresu dole.
- `+ List`: papír, výřez v měřítku, rozpiska.
- Oblast měřítka `MO` pro detail 1:5.
- Tisk do PDF.

### 4. Automatizace
- Autokóty `AK`, pokračování řetězce `DCO`, šikmá kóta `DAL`, úhlová kóta `DAN`.
- Tabulka místností `TM`, legenda šraf `LG`.

### 5. Kreslení s agentem
- Připomínka `KM` do místa ve výkresu.
- „Předat agentovi“ uloží DXF.
- Co udělá agent: `node nastroje/agent.js CESTA.dxf`, úprava, `vyrid`, `uloz` (podle `AGENTS.md`).
- Program si opravený výkres načte sám.
- V průvodci jen **simulace**: připomínka se po chvíli uzavře s ukázkovou odpovědí. Žádné volání sítě.

## Technické požadavky

- **Žádné balíčky**, jen čitelný JavaScript (pravidlo z `AGENTS.md`).
- Lekce jako data, ne jako větvení v kódu. Návrh: nový soubor `vykres/pruvodce.js`:
  ```js
  { kapitola: 'zaklady', nadpis: 'Nakresli čáru', pokyn: '…',
    ukazka: [{ na: '#nastroje [data-n=cara]' }, { klik: true }, { model: [0, 0] }, { klik: true }, { pis: '3500' }, { klavesa: 'Enter' }],
    hotovo: V => V.model.prvky.some(e => e.t === 'cara') }
  ```
- Kurzor-duch: vrstva nad aplikací (`position: fixed`, `pointer-events: none`). Pozice se počítá z opravdových prvků: `getBoundingClientRect()` pro tlačítka, `OSapp.naPx()` pro body výkresu. Žádné pevné pixely, musí to fungovat při jiné velikosti okna i ve sbaleném panelu nástrojů.
- `prefers-reduced-motion`: místo pohybu jen zvýraznit cíl.
- Každá kapitola běží na **cvičném výkresu** v nové záložce. Výkres uživatele se nemění.
- Klávesnice: panel průvodce jde ovládat `Tab`/`Enter`, focus se po kliknutí vrátí do příkazového řádku (jinak nejde psát rozměry).
- Texty česky, krátké věty, jeden termín = jeden význam.

## Známé chyby, na které průvodce narazí

Před kapitolou 3 je dobré je opravit (nebo je průvodce obejde):
- Dvojklik do výřezu nefunguje, vejde se až trojklikem (`vykres/app.js`, obsluha `mousedown`: `if (ramecek) { zavriRam(e); return; }` je před větví `e.detail === 2`).
- Rozpiska na novém listu z `+ List` zakrývá kóty (`novyList`).
- `Esc` nezavře knihovnu bloků; správce hladin potřebuje 2× `Esc`.
- `SM` dělá dva kroky zpět (stěny a šrafa zvlášť).

## Hotovo, když

- [ ] Kapitoly 1–5 jdou spustit z nabídky Průvodce, každá zvlášť.
- [ ] Každý krok má ukázku kurzorem, podmínku splnění a jde přeskočit.
- [ ] Ukázka nic nemění ve výkresu.
- [ ] Postup se pamatuje po obnovení stránky.
- [ ] Funguje při šířce okna 1280 i 1920 px a se sbaleným panelem nástrojů.
- [ ] `node test/vykres.js` a `node test/dwg.js` projdou. Nový test v `test/vykres.js` ověří data lekcí: každý krok má `nadpis`, `pokyn` a `hotovo`.
- [ ] Popis PR uvádí, co bylo ověřeno v Chromu ručně.
