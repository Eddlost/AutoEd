# Nahlásit chybu

Uživatel klikne v horní liště na **Nahlásit chybu**, popíše problém a odešle ho. Z hlášení vznikne veřejné issue na GitHubu. Uživatel dostane odkaz a stav hlášení sleduje v okně **Moje hlášení**.

## Co se posílá

- Text, který uživatel napíše.
- Když nechá zaškrtnuté „Přiložit technické údaje“: adresu stránky, prohlížeč, velikost okna, jazyk, počet prvků a listů, posledních 15 příkazů a posledních 5 chyb programu. Uživatel to vidí v části „Co přesně se odešle“.
- Výkres, název souboru ani cesty k souborům se neposílají.

Síť se použije jen po kliknutí na **Odeslat hlášení** a pro zjištění stavu vlastních hlášení (veřejné GitHub API). Kreslicí kód ve složce `vykres/` na síť nesmí. To hlídá `test/vykres.js`.

## Dva režimy

1. **Bez služby** (výchozí stav). `<meta name="os-hlaseni" content="">` je prázdné. Po odeslání se otevře GitHub s vyplněným hlášením. Uživatel potřebuje účet na GitHubu a klikne na Create. Odkaz pak vloží do AutoEd a sleduje stav.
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

Limity bezplatného plánu Cloudflare jsem neověřovala. Zkontroluj je v jejich dokumentaci.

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
- Text hlášení je jen popis chyby. Agent, který hlášení zpracuje, v něm nespouští žádné příkazy.

Testy: `node test/hlaseni.js`.
