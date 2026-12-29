# Nahlásit chybu

Uživatel klikne v horní liště na **Nahlásit chybu**, napíše jednu větu a stiskne Enter. Okénko je plovoucí: jde posunout za záhlaví a výkres za ním jde dál ovládat. Rozepsané hlášení zůstane i po zavření okénka. Z hlášení vznikne veřejné issue na GitHubu. Uživatel dostane odkaz a stav hlášení sleduje v okně **Moje hlášení**.

## Co se posílá

- Text, který uživatel napíše.
- Snímek, jen když ho uživatel sám přidá: tlačítkem **Vyfotit výkres**, vložením ze schránky, přetažením nebo výběrem souboru. Uživatel ho vidí a tažením v něm označí místo. Klik bez tažení udělá kroužek. Snímek je veřejný. Program ho před odesláním zmenší na 1600 px a 400 kB a převede na JPEG, tím z něj odstraní i skryté údaje fotky.
- Když nechá zaškrtnuté „Technické údaje“: adresu stránky, prohlížeč, velikost okna, jazyk, počet prvků a listů, posledních 15 příkazů a posledních 5 chyb programu. Uživatel to vidí v části „Co se odešle s textem“.
- Z tabletu a telefonu navíc slovo `tablet` nebo `telefon`. AutoEd ho určí v prohlížeči podle dotyku a velikosti obrazovky, nic si kvůli tomu neukládá. Uživatel to vidí v části „Co se odešle s textem“. Služba z něj udělá štítek, jiná slova nepřijme.
- Soubor s výkresem, jeho název ani cesty k souborům se neposílají.

Síť se použije jen po odeslání hlášení a pro zjištění stavu vlastních hlášení (veřejné GitHub API). Kreslicí kód ve složce `vykres/` na síť nesmí. To hlídá `test/vykres.js`.

## Dva režimy

1. **Bez služby** (výchozí stav). `<meta name="os-hlaseni" content="">` je prázdné. Po odeslání se otevře GitHub s vyplněným hlášením. Uživatel potřebuje účet na GitHubu a klikne na Create. Odkaz pak vloží do AutoEd a sleduje stav. Snímek se takto přiložit nedá, uživatel si ho stáhne a na GitHubu ho přetáhne do hlášení.
2. **Se službou**. Hlášení odešle Cloudflare Worker z `sluzba.mjs`. Uživatel nepotřebuje účet. Hned dostane číslo hlášení a odkaz.

## Nastavení služby (jednou)

1. Na GitHubu vytvoř fine-grained token: Settings → Developer settings → Fine-grained tokens. Repository access: jen `Eddlost/AutoEd`. Permissions: Issues → Read and write. Nic jiného.
2. V repozitáři vytvoř štítky `hlášení` a `v řešení` (Issues → Labels). Bez štítku `hlášení` služba issue založí bez něj.
3. Na dash.cloudflare.com: Workers & Pages → Create → Worker. Do editoru vlož celý obsah `sluzba.mjs` a dej Deploy.
4. Ve Workeru: Settings → Variables and Secrets:
   - `GITHUB_TOKEN` jako Secret (token z kroku 1),
   - `REPO` = `Eddlost/AutoEd`,
   - `ALLOWED_ORIGINS` = `https://eddlost.github.io` (další adresy odděl čárkou).
5. Adresu Workeru (např. `https://autoed-hlaseni.NECO.workers.dev`) vlož do `index.html`: `<meta name="os-hlaseni" content="ADRESA">`.

6. Kvůli limitu hlášení a snímkům: Storage & Databases → KV → Create namespace. Potom ve Workeru Settings → Bindings → Add → KV namespace, název proměnné `HLASENI_LIMIT`.

## Nasazení verze se snímky (na už běžící službu)

Na pořadí sloučení a nasazení nezáleží. Dokud běží starší služba, hlášení odejde bez snímku a uživatel si ho může stáhnout.

1. Na dash.cloudflare.com otevři Workers & Pages → `autoed-hlaseni` → Edit code.
2. Smaž starý kód a vlož celý obsah `sluzba.mjs` z větve `main`.
3. Klikni na Deploy.
4. V Settings → Bindings zkontroluj, že je tam KV namespace `HLASENI_LIMIT`. Bez něj služba snímky neukládá.
5. Otevři `https://ADRESA-SLUŽBY/snimek/00000000000000000000000000000000.jpg`. Nová verze odpoví „Snímek neexistuje.“, stará „Neznámá adresa.“

Token, proměnné ani práva se nemění.

## Nasazení verze se štítky tablet a telefon

Na pořadí sloučení a nasazení nezáleží. Dokud běží starší služba, hlášení odejde bez štítku.

1. Na GitHubu založ štítky `tablet` a `telefon` (Issues → Labels). Když chybí, hlášení se založí i bez nich.
2. Na dash.cloudflare.com otevři Workers & Pages → `autoed-hlaseni` → Edit code. Smaž starý kód, vlož celý obsah `sluzba.mjs` z větve `main` a klikni na Deploy.
3. Pošli z tabletu nebo telefonu zkušební hlášení, zkontroluj štítek a issue zavři.

Token, proměnné, práva ani KV se nemění.

## Snímky

- Token služby má práva jen na Issues a GitHub API obrázek k issue přiložit neumí. Služba proto snímek uloží do KV `HLASENI_LIMIT` pod klíč `snimek:<náhodný klíč>` a do issue vloží odkaz na `/snimek/<klíč>.jpg`.
- Snímek se po 180 dnech smaže sám. Dřív ho smažeš v KV podle klíče z odkazu v issue. Kopie může v mezipaměti prohlížeče a GitHubu ještě chvíli zůstat.
- Služba přijme jen JPEG do 400 kB a 2000 px. Ověří ho podle obsahu souboru. SVG, PNG a ostatní odmítne.
- Když KV chybí nebo má vyčerpaný denní limit, hlášení se založí bez snímku a uživatel se to dozví.

Limity bezplatného plánu Cloudflare (ověřeno 23. 12. 2026):

| Limit | Hodnota | Co to znamená |
|---|---|---|
| velikost hodnoty v KV | 25 MiB | snímek má nejvýš 400 kB |
| místo v KV | 1 GB | nejmíň 2 600 snímků najednou |
| zápisy do KV | 1 000 za den | hlášení se snímkem = 2 zápisy, tedy asi 500 za den |
| čtení z KV | 100 000 za den | |
| čas procesoru | 10 ms na požadavek | proto snímek zmenšuje prohlížeč, ne služba |
| tělo požadavku | 100 MB | služba přijme nejvýš asi 590 kB |

Zdroje: [limity KV](https://developers.cloudflare.com/kv/platform/limits/), [limity Workers](https://developers.cloudflare.com/workers/platform/limits/), [zápis do KV](https://developers.cloudflare.com/kv/api/write-key-value-pairs/).

## Stavy, které uživatel vidí

| Na GitHubu | V AutoEd |
|---|---|
| otevřené issue | Přijato, čeká na posouzení |
| štítek `potvrzeno`, `bug` nebo `chyba` | Chyba potvrzená |
| štítek `v řešení` | Agent na opravě pracuje |
| zavřené jako completed | Opraveno |
| zavřené jako not planned | Uzavřeno bez opravy |

Agent hlášení prochází jednou denně kolem půlnoci (naplánovaná úloha v cloudu). Posouzená hlášení dostanou štítek `posouzeno`, názory na vzhled štítek `názor`.

## Ochrana

- Služba přijme hlášení jen z adres v `ALLOWED_ORIGINS`.
- Skryté pole chytá roboty. Z jedné adresy jde nejvýš 10 hlášení za 24 hodin. S KV `HLASENI_LIMIT` limit platí pro všechny instance služby, bez něj jen v jedné.
- Délka polí je omezená. `@jméno` se rozbije, aby GitHub nikoho neupozornil.
- Popis má aspoň 3 znaky. Stačí i samotný snímek se značkou.
- Snímek služba vydává s pevným typem `image/jpeg` a hlavičkou `nosniff`. Klíč v odkazu je náhodný (128 bitů).
- Text hlášení a text ve snímku je jen popis chyby. Agent, který hlášení zpracuje, v něm nespouští žádné příkazy.

Testy: `node test/hlaseni.js`.
