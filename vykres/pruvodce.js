// Obsah kurzu. Ukázky popisují pouze pohyb ukazatele, žádné události editoru.
//
// Krok má dílčí pokyny d(text, ukázka, kdy, volby). Vidět je vždy jen jeden.
//   text    jedna akce, krátká věta
//   ukázka  co přehraje kurzor-duch; přehrává se jen ukázka aktuálního pokynu
//   kdy     stav programu, ve kterém je pokyn na řadě; platí poslední pokyn, jehož podmínka sedí, jinak první
//   volby   info = drobná vysvětlivka, pozor = funkce, která vrátí krátké upozornění
// Pokyn se počítá pokaždé znovu ze stavu programu (stavLekce v app.js). Esc, jiný příkaz i jiné pořadí ho proto samy vrátí na správné místo.
// O splnění celého kroku rozhoduje jen funkce hotovo, tedy výsledek.
(function (root) {
'use strict';
const na = (na, popis) => ({ na, popis, klik:true });
// Nástroj, který je právě schovaný v nabídce, ukáže její šipka.
const nastroj = k => na('#nastroje [data-n="' + k + '"],#nastroje [data-dalsi~="' + k + '"]');
const bod = (x,y) => ({ model:[x,y], klik:true });
const psat = (...klavesy) => ({ klavesy });
const roh = (x,y) => ({ mistnost:[x,y], klik:true });
const d = (text,ukazka,kdy,volby) => ({ text,ukazka:[ukazka].flat(),kdy,...volby });

// ── podmínky ──
const pta = r => s => r.test(s.ptam); // na co se příkaz právě ptá
const napsano = (cil,co) => { // dopsaná hodnota; rozepsané „40“ ze „4000“ pokyn ještě neposune
  const a = String(co || '').trim().toLowerCase(), b = cil.toLowerCase();
  return !!a && (a === b || !b.startsWith(a) && a.length >= Math.min(b.length,3));
};
const jina = (cil,co) => { // upozornění jen tam, kde na hodnotě pro krok záleží
  const a = String(co || '').trim();
  return a && !cil.toLowerCase().startsWith(a.toLowerCase()) ? 'Máš ' + a + '. Tady napiš ' + cil + '.' : '';
};
const vybrano = f => s => s.vyber.some(f);
const dvere = e => root.OS.otvor(e)?.druh === 'DVERE';
const schody = e => !!root.OS.schody(e);
const model = s => s.v.model.prvky;

// ── opakované části kroků ──
const krok = (nadpis,dilci,hotovo,volby) => ({ nadpis,dilci,hotovo,pokyn:dilci.map(q => q.text).join(' '),ukazka:dilci.flatMap(q => q.ukazka),...volby });
// Krok s jedním příkazem: první pokyn příkaz spustí, další platí, jen když tenhle příkaz běží.
const sPrikazem = (nadpis,n,nazev,zk,dilci,hotovo,volby) => krok(nadpis,
  [d('Klikni na „' + nazev + '“ nebo napiš ' + zk + '.',nastroj(n)),...behem(n,dilci)],hotovo,{ prikaz:{n,nazev,zk},...volby });
const behem = (n,dilci) => dilci.map(q => ({ ...q,kdy:s => s.bezi === n && q.kdy(s) }));
// Dvě hodnoty u kurzoru: směr, první číslo, Tab, druhé číslo, Enter.
const dveHodnoty = (kam,smer,co1,h1,co2,h2,ptam) => [
  d(smer,{model:kam},ptam),
  d('Napiš ' + co1 + ' ' + h1 + '.',psat(h1),s => ptam(s) && (!!s.psano || ukazujeK(s,kam))),
  d('Stiskni Tab.',psat('Tab'),s => ptam(s) && s.pole === 'd' && napsano(h1,s.psano)),
  d('Napiš ' + co2 + ' ' + h2 + '.',psat(h2),s => ptam(s) && s.pole === 'u'),
  d('Potvrď Enter.',psat('Enter'),s => ptam(s) && (s.pole === 'u' && napsano(h2,s.psano) || /\d[,;]\d/.test(s.psano)))
];
const ukazujeK = (s,kam) => { // myš je od posledního bodu ve stejném směru jako cíl ukázky
  if (!s.od || !s.kurzor) return false;
  const x = s.kurzor[0]-s.od[0], y = s.kurzor[1]-s.od[1];
  return Math.hypot(x,y) > 300 && x*(kam[0]-s.od[0]) > 0 && y*(kam[1]-s.od[1]) > 0;
};
// Hodnota psaná k běžícímu dotazu a potvrzená Enterem. presne = krok uzná jen tuhle hodnotu.
const hodnota = (co,h,ptam,presne,info) => [
  d('Napiš ' + co + ' ' + h + '.',psat(h),ptam,{ info,pozor:presne && (s => jina(h,s.psano)) }),
  d('Potvrď Enter.',psat('Enter'),s => ptam(s) && (presne ? s.psano.trim() === h : napsano(h,s.psano)))
];
// Pole ve Vlastnostech vybraného prvku.
const pole = (nazev,h,kdy,presne) => {
  const q = '#vlast input[aria-label="' + nazev + '"]';
  return [
    d('Vpravo klikni do pole ' + nazev + '.',na(q,nazev),kdy),
    d('Přepiš hodnotu na ' + h + '.',psat(h),s => kdy(s) && s.aktivni(q),{ info:'Dvojklik označí celou hodnotu.',pozor:presne && (s => jina(h,s.zmeneno(q))) }),
    d('Potvrď Enter.',psat('Enter'),s => kdy(s) && s.aktivni(q) && (presne ? s.zmeneno(q) === h : napsano(h,s.zmeneno(q))))
  ];
};
// Kóty jsou v jedné nabídce: nejdřív šipka, pak položka.
const kotaZNabidky = (nadpis,n,nazev,zk,dilci,hotovo,volby) => krok(nadpis,[
  d('Klikni na šipku u Kóty nebo napiš ' + zk + '.',na('#nastroje [data-dalsi~="' + n + '"]','Šipka: druhy kót')),
  d('Vyber „' + nazev + '“.',na('#varianty [data-n="' + n + '"]',nazev),s => s.vidim('#varianty [data-n="' + n + '"]')),
  ...behem(n,dilci)
],hotovo,{ prikaz:{n,nazev,zk},...volby });
// Výběr před příkazem. Kdo začne příkazem, vybere prvek dodatečně a výběr potvrdí.
const sVyberem = (nadpis,n,nazev,zk,co,cil,dilci,hotovo,volby) => krok(nadpis,[
  d(co,cil),
  d('Klikni na „' + nazev + '“ nebo napiš ' + zk + '.',nastroj(n),s => !s.bezi && s.vyber.length > 0),
  ...behem(n,dilci)
],hotovo,{ prikaz:{n,nazev,zk},...volby,odbocky:[
  d(co,cil,s => s.bezi === n && /^(Co|Z čeho) /.test(s.ptam) && !s.vyber.length),
  d('Potvrď výběr klávesou Enter.',psat('Enter'),s => s.bezi === n && /^(Co|Z čeho) /.test(s.ptam)),
  ...(volby?.odbocky || [])
] });

// ── odbočky: platí před pokyny kroku, do postupu se nepočítají ──
const chybi = (co,je) => d('Tady chybí ' + co + '. Klikni na „Zpět o krok“.',na('#zpetLekce'),s => !s.bezi && !je(s)); // uživatel předchozí krok přeskočil
const vModelu = d('Dole klikni na Model.',na('#listy button:first-child','Model'),s => !s.l.model);
const naListu = d('Dole klikni na svůj list.',na('#listy button:last-child','List'),s => s.l.model && s.v.listy.some(l => !l.model && l.prvky.length));
const maMistnost = chybi('místnost',s => model(s).some(e => root.OS.mistnost(e)));
const maSchody = chybi('schodiště',s => model(s).some(schody));
const maPodklad = chybi('podklad',s => model(s).some(e => e.nazev?.startsWith('Podklad ')));
const maList = chybi('list s výřezem',s => s.v.listy.some(l => !l.model && l.prvky.some(e => e.t === 'vyrez')));
const zalozkaHladin = d('Vpravo klikni na záložku Hladiny.',na('[data-zal="zHl"]','Hladiny'),s => !s.vidim('#zHl'));

// Aktuální pokyn. Vrací { pokyn, i }: i = pořadí v kroku, u odbočky pořadí pokynu, ke kterému se člověk vrátí.
function aktualni(k,s) {
  if (k.nejdriv?.kdy(s)) return { pokyn:aktualni(k.nejdriv.krok,s).pokyn, i:0, odbocka:true };
  let i = k.dilci.length-1;
  while (i > 0 && !k.dilci[i].kdy(s)) i--;
  const p = k.prikaz, odbocka = (k.odbocky || []).find(q => q.kdy(s)) || p && (
    !s.bezi && s.psano && s.psano.toUpperCase() === p.zk ? d('Potvrď Enter.',psat('Enter')) :
    !s.bezi && !k.dilci[i].kdy?.(s) && s.vidim('#varianty [data-n="' + p.n + '"]') ? d('Vyber „' + p.nazev + '“.',na('#varianty [data-n="' + p.n + '"]')) :
    // příkaz běží, ale ptá se na něco, co krok nezná (jiný způsob, další kus): do klidu a znovu
    s.bezi === p.n && s.ptam && !k.dilci.some(q => q.kdy?.(s)) ? d('Stiskni Esc.',psat('Esc'),null,{ info:'Příkaz se zruší a krok začne znovu.' }) : null);
  return odbocka ? { pokyn:odbocka, i, odbocka:true } : { pokyn:k.dilci[i], i };
}

const prikaz = (n,zkouska) => s => s.zmeny.has(n) && (!zkouska || s.nove.some(zkouska));
const vyberWC = krok('Knihovna bloků · KN',[
  d('Klikni na „Knihovna bloků“ nebo napiš KN.',na('#katalog')),
  d('Napiš WC.',psat('WC'),s => s.vidim('#knihovna')),
  d('Potvrď Enter.',psat('Enter'),s => s.vidim('#knihovna') && napsano('WC',s.hodnota('#hledejBlok')),{ info:'Enter vybere první výsledek.' })
],s => !!s.vkladany?.rez,{ vyberBloku:true, prikaz:{n:'knihovna',nazev:'Knihovna bloků',zk:'KN'}, odbocky:[
  d('Stiskni Esc.',psat('Esc'),s => s.vkladany && !s.vkladany.rez,{ info:'Tenhle blok nemá řez. Vyber WC.' }),
  d('Klikni do pole „Hledat blok“.',na('#hledejBlok','Hledat blok'),s => s.vidim('#knihovna') && !s.aktivni('#hledejBlok') && !s.hodnota('#hledejBlok'))
] });
const jeSirka = e => dvere(e) && root.OS.pruchodOtvoru(root.OS.otvor(e)) === 1250;
const delkaKoty = e => Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]);
// Kroky, které jsou ve dvou kapitolách
const pohyb = krok('Přibliž a posuň výkres',[
  d('Otoč kolečkem myši.',{ model:[2500,1000], popis:'Otoč kolečkem' },null,{ info:'Na trackpadu štípni dvěma prsty.' }),
  d('Stiskni kolečko a táhni.',{ model:[3700,1800], popis:'Drž kolečko a táhni' },s => s.zoom,{ info:'Na trackpadu drž Alt a táhni.' })
],s => s.zoom && s.posun,{ vycentruj:true });
const mistnost = sPrikazem('Místnost · MS','mistnost','Místnost','MS',[
  d('Klikni na první roh.',bod(-2000,-1500),pta(/první roh/)),
  ...dveHodnoty([2000,1500],'Posuň myš šikmo doprava nahoru.','šířku','4000','hloubku','3000',s => !!s.od)
],prikaz('mistnost',e => !!root.OS.mistnost(e)));
const steny = sPrikazem('Stěny se šrafou · SM','steny','Stěny','SM',[
  d('Klikni na „Vytvořit“.',na('#okno button[value="ok"]','Vytvořit'),s => s.vidim('#okno #f_v'),{ info:'Tloušťka 300 mm a šrafa Zdivo už jsou nastavené.' })
],prikaz('steny',e => e.t === 'srafa'),{ odbocky:[maMistnost,
  d('V poli Šrafa vyber Zdivo.',na('#okno #f_v','Šrafa: Zdivo'),s => s.vidim('#okno #f_v') && s.hodnota('#f_v') === 'bez šrafy')] });
const vlozDvere = sPrikazem('Dveře · DV','dvere','Dveře','DV',[
  d('Klikni na spodní stěnu.',roh(.35,0),pta(/^Klikni na stěnu/)),
  d('Klikni dovnitř místnosti, vlevo od dveří.',roh(.22,.3),pta(/^(Kam se|Na kterou)/),{ info:'Tím určíš směr otevírání a stranu závěsu.' })
],prikaz('dvere',dvere),{ odbocky:[maMistnost] });
const vlozOkno = sPrikazem('Okno · OK','okno','Okno','OK',[
  d('Klikni na horní stěnu.',roh(.5,1),pta(/^Klikni na stěnu/)),
  d('Klikni nad stěnu: tam bude značka okna.',roh(.5,1.3),pta(/^Na kterou stranu/))
],prikaz('okno',e => root.OS.otvor(e)?.druh === 'OKNO'),{ odbocky:[maMistnost] });
const autokoty = sPrikazem('Autokóty · AK','autokoty','Autokóty','AK',[
  d('Klikni vlevo od místnosti.',bod(-3100,-600),pta(/^Začátek čáry/)),
  d('Klikni vpravo od místnosti.',bod(3100,-600),pta(/^Konec čáry/),{ info:'Čára musí protnout obě stěny.' }),
  d('Klikni pod místnost: tam budou kóty.',bod(0,-2500),pta(/^Kam s řetězcem/))
],prikaz('autokoty',e => e.t === 'kota'));
const kapitoly = [
  { id:'prvni', nazev:'První půdorys', kroky:[
    mistnost,
    pohyb,
    steny,
    vlozDvere,
    vlozOkno,
    autokoty,
    krok('Papír s rozpiskou',[
      d('Dole klikni na „+ List“.',na('[data-akce="list"]')),
      d('Klikni na „Vytvořit“.',na('#okno button[value="ok"]','Vytvořit'),s => s.vidim('#okno #f_mer'),{ info:'Papír A3 a měřítko 1:50 už jsou nastavené.' })
    ],s => !s.l.model && s.l.prvky.some(e => e.t === 'vyrez'),{ odbocky:[maMistnost] }),
    krok('Hotový výkres do PDF',[
      d('Nahoře klikni na „Vytisknout PDF“.',na('[data-akce="pdf"]')),
      d('Klikni na „Pokračovat“.',na('#okno button[value="ok"]','Pokračovat'),s => s.vidim('#okno #f_co'),{ info:'V okně tisku pak zvol Uložit jako PDF.' })
    ],s => s.tisk,{ odbocky:[maList] })
  ]},
  { id:'zaklady', nazev:'Základy kreslení', kroky:[
    pohyb,
    sPrikazem('Čára · L','cara','Čára','L',[
      d('Klikni na první bod.',bod(-3200,1300),pta(/^První bod/)),
      ...dveHodnoty([-500,2700],'Posuň myš šikmo doprava nahoru.','délku','3500','úhel','30',s => !!s.od),
      d('Ukonči čáru klávesou Esc.',psat('Esc'),s => s.bodu > 1)
    ],s => s.nove.some(e => e.t === 'cara' && !e.uz && e.b.length === 2)),
    sPrikazem('Obdélník · REC','obdelnik','Obdélník','REC',[
      d('Klikni na první roh.',bod(-4000,-2800),pta(/^První roh/)),
      ...dveHodnoty([0,200],'Posuň myš šikmo doprava nahoru.','šířku','4000','výšku','3000',s => !!s.od)
    ],prikaz('obdelnik',e => e.t === 'cara' && e.uz)),
    sPrikazem('Kružnice · C','kruh','Kružnice','C',[
      d('Klikni na střed.',bod(-1800,-1300),pta(/· Střed a poloměr$/)),
      ...hodnota('poloměr','600',pta(/^Poloměr/))
    ],prikaz('kruh',e => e.t === 'kruh'),{ odbocky:[
      d('Dole zvol „Střed a poloměr“.',na('#volby button:first-child','Střed a poloměr'),s => s.bezi === 'kruh' && /^První bod kružnice · (?!Střed)/.test(s.ptam))
    ] }),
    sPrikazem('Odsazení · O','odsad','Odsazení','O',[
      ...hodnota('vzdálenost','200',pta(/^O kolik/)),
      d('Klikni na vodorovnou čáru vpravo.',bod(2800,0),pta(/^Kterou čáru/)),
      d('Klikni pod čáru: tam bude kopie.',bod(2800,-600),pta(/^Na kterou stranu/))
    ],prikaz('odsad')),
    sPrikazem('Oříznutí · TR','orizni','Oříznutí','TR',[
      d('Klikni na čáru vpravo od křížení.',bod(3550,0),pta(/^Klikni na kus/),{ info:'Kus za křížením zmizí.' })
    ],prikaz('orizni'),{ odbocky:[
      d('Stiskni Esc.',psat('Esc'),s => s.bezi === 'orizni' && /^Druhý konec/.test(s.ptam),{ info:'Klik nepadl na čáru.' })
    ] }),
    sPrikazem('Zaoblení rohu · F','zaobli','Zaoblit','F',[
      d('Napiš poloměr 250.',psat('250'),pta(/^(První čára|Zaoblení)/)),
      d('Potvrď Enter.',psat('Enter'),s => /^(První čára|Zaoblení)/.test(s.ptam) && napsano('250',s.psano) || /^Zaoblení.*poloměr [1-9]/.test(s.ptam)),
      d('Klikni na vodorovnou čáru vlevo od křížení.',bod(2100,0),s => /^První čára.*poloměr [1-9]/.test(s.ptam) && !s.psano),
      d('Klikni na svislou čáru nad křížením.',bod(3000,950),pta(/^Druhá čára/))
    ],prikaz('zaobli')),
    krok('Výběr a úchopy',[
      d('Klikni na čáru úplně dole.',bod(2000,-1900)),
      d('Klikni na modrý čtvereček na jejím pravém konci.',bod(3500,-1900),s => !s.bezi && s.vyber.length > 0),
      d('Klikni tam, kam má konec přijít.',bod(4050,-1450),s => s.bezi === 'uchop')
    ],prikaz('uchop')),
    sVyberem('Posun · M','presun','Posun','M','Klikni na čáru úplně dole.',bod(1900,-1800),[
      d('Klikni na výchozí bod.',bod(1300,-1900),pta(/^Z bodu/)),
      d('Klikni na cílový bod.',bod(1300,-2400),pta(/^Do bodu/))
    ],prikaz('presun')),
    sVyberem('Kopie · CO','kopie','Kopie','CO','Klikni na čáru úplně dole.',bod(2000,-2285),[
      d('Klikni na výchozí bod.',bod(1300,-2400),pta(/^Z bodu/)),
      d('Klikni tam, kam patří kopie.',bod(1300,-2900),pta(/^Do bodu/))
    ],prikaz('kopie')),
    krok('Přerušení a krok zpět',[
      d('Klikni na „Čára“ nebo napiš L.',nastroj('cara')),
      d('Zruš příkaz klávesou Esc.',psat('Esc'),s => !!s.bezi),
      d('Stiskni Ctrl+Z (na Macu Cmd+Z).',psat('Ctrl / Cmd + Z'),s => s.esc && !s.bezi,{ info:'Vrátí poslední úpravu.' })
    ],s => s.esc && s.zmeny.has('zpet'),{ prikaz:{n:'cara',nazev:'Čára',zk:'L'}, odbocky:[
      d('Není co vrátit. Nakresli jednu čáru.',nastroj('cara'),s => s.esc && !s.bezi && !s.v.zpetne.length)
    ] })
  ]},
  { id:'pudorys', nazev:'Půdorys a bloky', kroky:[
    mistnost,
    steny,
    vlozDvere,
    krok('Asymetrické dveře',[
      d('Klikni na dveře.',{dvere:true,klik:true}),
      ...pole('Šířka průchodu','1250',vybrano(dvere),true),
      d('V poli Typ vyber „dvoukřídlé asymetrické“.',na('#vlast select[aria-label="Typ"]','Typ: dvoukřídlé asymetrické'),vybrano(jeSirka),{ info:'Níž pak nastavíš křídla, nadsvětlík i ostění.' })
    ],s => s.nove.some(e => { const o = root.OS.otvor(e); return o?.typ === 'A' && root.OS.pruchodOtvoru(o) === 1250; }),
    { odbocky:[chybi('dveře',s => model(s).some(dvere))] }),
    vlozOkno,
    krok('Schody · SCH',[
      d('Klikni na šipku u Schodů.',na('#nastroje [data-dalsi~="schody"]','Šipka: tvary schodiště')),
      d('Vyber „Do L, kosé stupně“.',na('#varianty [data-v="s"]','Do L, kosé stupně'),s => s.vidim('#varianty [data-n="schody"]')),
      ...behem('schody',[
        d('Klikni vpravo dole: tam schodiště začne.',bod(3200,-2700),pta(/^Začátek schodiště/)),
        d('Klikni výš: tam bude roh zatáčky.',bod(3200,1000),pta(/^Roh zatáčky/)),
        d('Klikni vpravo: tam schodiště skončí.',bod(6400,1000),pta(/^Konec 2\. ramene/),{ info:'Počet stupňů spočítá program.' })
      ])
    ],prikaz('schody',e => root.OS.schody(e)?.tvar === 'S'),{ prikaz:{n:'schody',nazev:'Schody',zk:'SCH'}, odbocky:[
      d('Dole zvol „Do L, kosé stupně“.',na('#volby button:nth-child(4)','Do L, kosé stupně'),s => s.bezi === 'schody' && /^Jaké schodiště/.test(s.ptam)),
      d('Stiskni Esc.',psat('Esc'),s => s.bezi === 'schody' && !!s.ptam && !s.vyber.length && s.hodnota('#vlast select[aria-label="Tvar"]') !== 'S',{ info:'Tohle je jiný tvar schodiště.' })
    ] }),
    krok('Začátek točení',[
      d('Klikni na schody.',{schody:true,klik:true}),
      ...pole('Začátek točení','840',vybrano(schody)).map((q,i) => i ? q : { ...q,info:'Jde to i modrým úchopem na výstupní čáře.' })
    ],s => { const z = p => { const e = p.find(q => root.OS.schody(q)); return e && root.OS.rozvrhSchodu(root.OS.schody(e)).d1; }, ted = z(s.nove); return ted != null && ted !== z([...s.pred]); },
    { odbocky:[maSchody] }),
    krok('Jalový stupeň',[
      d('Klikni na schody.',{schody:true,klik:true}),
      d('V poli Tvar vyber „do L s podestou“.',na('#vlast select[aria-label="Tvar"]','Tvar: do L s podestou'),vybrano(schody),{ info:'Program přidá půl jalového stupně.' }),
      d('V poli Jalový stupeň vyber „celý stupeň“.',na('#vlast select[aria-label="Jalový stupeň"]','Jalový stupeň: celý stupeň'),s => s.vyber.some(schody) && s.vidim('#vlast select[aria-label="Jalový stupeň"]'))
    ],s => s.nove.some(e => root.OS.schody(e)?.jal === 'C'),{ odbocky:[maSchody] }),
    vyberWC,
    krok('Otočení a řez',[
      d('Vpravo klikni na Řez.',na('#vlast .pohled button:last-child','Řez')),
      d('Vpravo klikni na Půdorys.',na('#vlast .pohled button:first-child','Půdorys'),s => !!s.rez),
      d('Otoč předmět mezerníkem.',psat('Mezerník'),s => s.prepnuto && !s.rez),
      d('Klikni do místnosti.',roh(.78,.7),s => s.prepnuto && !s.rez && Math.abs(s.nahled()?.[0]?.uhel || 0) > .001)
    ],s => s.prepnuto && s.nove.some(e => root.OS.zarizeni(e)?.b.rez && Math.abs(e.uhel) > .001),
    { vybaveni:true, nejdriv:{ kdy:s => !s.vkladany?.rez, krok:vyberWC } }),
    sVyberem('Vlastní blok · B','novyBlok','Nový blok','B','Klikni na vložený předmět.',{zarizeni:true,klik:true},[
      d('Klikni na předmět: za tenhle bod se blok bude vkládat.',{zarizeni:true,klik:true},pta(/^Bod, za který/)),
      d('Napiš název Sestava.',psat('Sestava'),s => s.vidim('#okno #f_n')),
      d('Klikni na „Vytvořit“.',na('#okno button[value="ok"]','Vytvořit'),s => s.vidim('#okno #f_n') && napsano('Sestava',s.hodnota('#f_n')))
    ],prikaz('novyBlok'),{ odbocky:[chybi('předmět z knihovny',s => model(s).some(e => root.OS.zarizeni(e)))] })
  ]},
  { id:'nastaveni', nazev:'Nastavení výkresu', kroky:[
    krok('Aktuální hladina',[
      d('Vpravo nahoře vyber hladinu Místnosti.',na('#aktualni','Hladina: Místnosti'),null,{ info:'Do aktuální hladiny se kreslí nové prvky.' })
    ],s => s.hladina === 'Místnosti',{ odbocky:[zalozkaHladin,d('Zruš výběr klávesou Esc.',psat('Esc'),s => s.vyber.length > 0)] }),
    krok('Viditelnost a zámek',[
      d('U hladiny Šrafy klikni na oko.',na('#hladiny [aria-label="Skrýt Šrafy"]')),
      d('U hladiny Šrafy klikni na zámek.',na('#hladiny [aria-label="Zamknout Šrafy"]'),s => !s.v.hladiny.get('Šrafy')?.vid,{ info:'Skrytá šrafa ve výkresu zůstává.' })
    ],s => s.v.hladiny.get('Šrafy')?.zamek && !s.v.hladiny.get('Šrafy').vid,{ odbocky:[zalozkaHladin] }),
    krok('Měřítko výkresu',[
      d('Dole vyber Měřítko výkresu 1:100.',na('#meritko','Měřítko: 1:100'),null,{ info:'Popisy a šrafy se přepočítají samy.' })
    ],s => s.mer === 100),
    sPrikazem('Detail · MO','oblast','Oblast','MO',[
      d('Klikni na první roh detailu.',bod(-2700,900),pta(/první roh/)),
      d('Klikni na protější roh.',bod(-1400,2100),pta(/^Protější roh/)),
      ...hodnota('měřítko','5',pta(/^Měřítko uvnitř/),true,'Detail bude 1:5.')
    ],s => s.nove.some(e => e.hl === 'Měřítko 1_5'),
    { odbocky:[vModelu], pozor:s => s.nove.some(e => /^Měřítko 1_/.test(e.hl)) && !s.bezi ? 'Detail má jiné měřítko. Označ ho znovu.' : '' }),
    krok('List s rozpiskou',[
      d('Dole klikni na „+ List“.',na('[data-akce="list"]')),
      d('V poli Měřítko vyber 1:50.',na('#okno #f_mer','Měřítko: 1:50'),s => s.vidim('#okno #f_mer'),{ info:'Papír A3 už je nastavený.' }),
      d('Klikni na „Vytvořit“.',na('#okno button[value="ok"]','Vytvořit'),s => s.vidim('#okno #f_mer') && s.hodnota('#f_mer') === '1:50')
    ],s => !s.l.model && s.l.prvky.some(e => e.t === 'vyrez')),
    krok('Popisy podle výřezu',[
      d('Klikni na spodní okraj výřezu, nad rozpiskou.',{okrajVyrezu:true,klik:true}),
      d('Vpravo klikni na „Přepočítat obsah výřezu“.',na('#vlast button[data-prepocet]','Přepočítat obsah'),s => s.vidim('#vlast button[data-prepocet]'),{ info:'Výkres je 1:100, výřez 1:50.' })
    ],s => s.nove.some(e => e.hl === 'Měřítko 1_50'),{ odbocky:[maList,naListu,
      d('Klikni na „Přeskočit krok“.',na('#preskocKrok'),s => s.vyber.some(e => e.t === 'vyrez') && !s.vidim('#vlast button[data-prepocet]'),{ info:'Výřez má stejné měřítko jako výkres, není co přepočítat.' })] }),
    krok('Vstup do výřezu',[
      d('Dvakrát rychle klikni dovnitř výřezu.',{vyrez:true,klik:true,popis:'Dvojklik'},null,{ info:'Uvnitř posuneš půdorys tažením kolečka.' })
    ],s => !!s.vyrez,{ odbocky:[maList,naListu] }),
    krok('Uložení do PDF',[
      d('Vrať se na list klávesou Esc.',psat('Esc'),s => !!s.vyrez),
      d('Nahoře klikni na „Vytisknout PDF“.',na('[data-akce="pdf"]'),s => !s.vyrez),
      d('Klikni na „Pokračovat“.',na('#okno button[value="ok"]','Pokračovat'),s => s.vidim('#okno #f_co'),{ info:'V okně tisku pak zvol Uložit jako PDF.' })
    ],s => s.tisk,{ odbocky:[maList] })
  ]},
  { id:'automatizace', nazev:'Automatizace', kroky:[
    autokoty,
    kotaZNabidky('Pokračování řetězce · DCO','kotaDal','Pokračovat v řetězci','DCO',[
      d('Klikni na pravý konec řetězce kót.',{kota:true,klik:true},pta(/^Na kterou kótu/)),
      d('Klikni na další měřený bod vpravo.',bod(3600,-1500),pta(/^Další bod řetězce/))
    ],prikaz('kotaDal',e => e.t === 'kota'),{ odbocky:[chybi('kóta',s => model(s).some(e => e.t === 'kota'))] }),
    kotaZNabidky('Šikmá kóta · DAL','kotaSikma','Kóta šikmá','DAL',[
      d('Klikni na dolní konec šikmé čáry.',bod(3100,500),pta(/^Odkud/)),
      d('Klikni na horní konec šikmé čáry.',bod(4600,2000),pta(/^Kam$/)),
      d('Klikni vedle čáry: tam bude kóta.',bod(3250,1500),pta(/^Poloha kótovací čáry/),{ info:'Číslo je skutečná délka čáry.' })
    ],prikaz('kotaSikma',e => e.t === 'kota' && e.uhel == null)),
    kotaZNabidky('Úhlová kóta · DAN','kotaUhel','Úhlová kóta','DAN',[
      d('Klikni na šikmou čáru.',bod(3850,1250),pta(/^První úsečka/)),
      d('Klikni na vodorovnou čáru pod ní.',bod(4100,500),pta(/^Druhá úsečka/)),
      d('Klikni mezi čáry: tam bude oblouk.',bod(4200,960),pta(/^Poloha kótovacího oblouku/))
    ],prikaz('kotaUhel')),
    sPrikazem('Výšková kóta · VK','vyska','Výška','VK',[
      d('Dole zvol „Půdorys“.',na('#volby button:nth-child(2)','Půdorys'),pta(/^Bod výškové kóty/)),
      d('Klikni do místnosti.',bod(900,700),s => /^Bod výškové kóty/.test(s.ptam) && s.ptam.includes(root.OS.DRUHY_VYSKY.pudorys)),
      d('Napiš výšku +0,150.',psat('+0,150'),s => s.vidim('#psani')),
      d('Potvrď Enter.',psat('Enter'),s => s.vidim('#psani') && s.hodnota('#psani') !== '±0,000' && napsano('+0,150',s.hodnota('#psani')))
    ],prikaz('vyska',e => root.OS.vyska(e)?.druh === 'pudorys')),
    sPrikazem('Osa se značkou · OS','osa','Osa','OS',[
      d('Klikni pod místnost: tam bude značka.',bod(-2150,-3100),pta(/první bod/)),
      d('Klikni nad místnost: tam osa skončí.',bod(-2150,2300),pta(/druhý bod/),{ info:'Svislé osy mají čísla, vodorovné písmena.' })
    ],s => s.zmeny.has('osa') && s.nove.some(e => root.OS.osaBlok(s.v,e))),
    sPrikazem('Tabulka místností · TM','tabMist','Tabulka','TM',[
      d('Klikni nad místnost: tam bude tabulka.',bod(-2100,3400),pta(/^Kam s tabulkou/))
    ],s => s.nove.some(e => e.nazev?.startsWith('OS-TABMIST-')),{ odbocky:[
      d('Klikni na „Přeskočit krok“.',na('#preskocKrok'),s => !s.bezi && [...s.pred].some(e => e.nazev?.startsWith('OS-TABMIST-')),{ info:'Tabulka už ve výkresu je.' })
    ] }),
    sPrikazem('Legenda šraf · LG','legenda','Legenda','LG',[
      d('Klikni vpravo od místnosti: tam bude legenda.',bod(3000,-800),pta(/^Kam s legendou/))
    ],prikaz('legenda',e => e.t === 'text'))
  ]},
  { id:'podklad', nazev:'Podklad z PDF', kroky:[
    krok('Měřítko podkladu · KP',[
      d('Napiš KP.',psat('KP'),null,{ info:'PDF pod výkresem má špatné měřítko. Opraví ho kalibrace.' }),
      d('Potvrď Enter.',psat('Enter'),s => !s.bezi && s.psano.toUpperCase() === 'KP'),
      ...behem('kalibruj',[
        d('Klikni na levý konec spodní stěny.',{podklad:[20,20],klik:true},pta(/^Kalibrace/)),
        d('Klikni na pravý konec spodní stěny.',{podklad:[140,20],klik:true},pta(/^Druhý bod/)),
        ...hodnota('délku','6000',pta(/^Skutečná délka/),true,'Tolik má stěna podle čísla v PDF.')
      ])
    ],s => s.nove.some(e => e.nazev?.startsWith('Podklad ') && Math.abs(e.sx-50) < .5),
    { odbocky:[maPodklad], pozor:s => !s.bezi && s.nove.some(e => e.nazev?.startsWith('Podklad ')) ? 'Délka nesedí. Zopakuj kalibraci celé spodní stěny.' : '' }),
    sPrikazem('Kontrola míry · D','kota','Kóta','D',[
      d('Klikni na dolní konec pravé stěny.',{podklad:[140,20],klik:true},pta(/^Odkud/)),
      d('Klikni na horní konec pravé stěny.',{podklad:[140,100],klik:true},pta(/^Kam$/)),
      d('Klikni vpravo od stěny: tam bude kóta.',{podklad:[165,60],klik:true},pta(/^Poloha kótovací čáry/),{ info:'Kóta má ukázat 4000, stejně jako číslo v PDF.' })
    ],prikaz('kota',e => e.t === 'kota' && Math.abs(delkaKoty(e)-4000) < 40),
    { odbocky:[maPodklad], pozor:s => s.nove.some(e => e.t === 'kota') ? 'Kóta neukázala 4000. Změř celou pravou stěnu.' : '' }),
    krok('Rozložení na čáry · RP',[
      d('Napiš RP.',psat('RP'),null,{ info:'Z PDF vzniknou běžné čáry a texty. Sken rozložit nejde.' }),
      d('Potvrď Enter.',psat('Enter'),s => s.psano.toUpperCase() === 'RP')
    ],s => s.nove.some(e => e.hl === 'PDF Čáry'),{ odbocky:[maPodklad] })
  ]},
  { id:'agent', nazev:'Kreslení s agentem', kroky:[
    sPrikazem('Připomínka · KM','pripominka','Poznámka','KM',[
      d('Klikni na místo ve výkresu.',bod(0,1500),pta(/^(Klikni na místo|Protější roh)/),{ info:'Tady je to jen ukázka, nic se neodesílá.' }),
      d('Napiš: Zkontroluj rozměry.',psat('Zkontroluj rozměry'),s => s.vidim('#okno textarea')),
      d('Klikni na „Uložit“.',na('#okno button[value="ok"]','Uložit'),s => s.vidim('#okno textarea') && napsano('Zkontroluj rozměry',s.hodnota('#okno textarea')))
    ],s => s.pripominky.some(p => p.stav === 'nova')),
    krok('Předání nanečisto',[
      d('Vpravo klikni na „Předat agentovi“.',na('#pripominky [data-predat]'),null,{ info:'Běžně se tím uloží DXF pro agenta.' })
    ],s => s.pripominky.some(p => p.stav === 'predano'),{ odbocky:[chybi('připomínka',s => s.pripominky.length > 0)] }),
    krok('Jak agent odpoví',[
      d('Počkej na odpověď vpravo.',na('#pripominky','Odpověď agenta'),null,{ info:'Skutečný agent spustí node nastroje/agent.js CESTA.dxf. Opravený výkres se načte sám.' })
    ],s => s.pripominky.some(p => p.stav === 'hotovo' && p.odpoved),{ odpoved:true })
  ]}
];

// Výchozí předlohy vznikají pouze při založení nové cvičné záložky.
function priprav(v,id) {
  const OS = root.OS;
  const cara = (a,b) => ({t:'cara',hl:'0',uz:false,b:[a,b]});
  const p = v.model.prvky;
  if (!v.hladiny.has('Místnosti')) v.hladiny.set('Místnosti',{...v.hladiny.get('0'),nazev:'Místnosti'});
  if (id === 'zaklady') {
    p.push(cara([1200,0],[4000,0]),cara([3000,-1000],[3000,1700]),cara([1300,-1900],[3500,-1900]));
  } else if (id === 'podklad') { // stránka v mm papíru, správně patří do měřítka 1:50, vložená je v 1:40
    const u = (...b) => ({t:'cara',hl:'0',uz:false,b,tl:.35}), text = (s,p,uhel) => ({t:'text',hl:'0',s,p,v:3.5,uhel,zar:0,svis:0});
    const prvky = [u([20,20],[140,20]),u([140,20],[140,100]),u([140,100],[20,100]),u([20,100],[20,20]),u([80,20],[80,100]),
      u([20,10],[140,10]),u([150,20],[150,100]),text('6000',[74,11.5],0),text('4000',[148.5,54],Math.PI/2)];
    OS.podkladPdf(v,'Podklad Ukázka PDF',{w:170,h:110,prvky,obrazy:[],meritka:[],preskoceno:{}},'Standard');
    v.hladiny.set('Podklad',{...v.hladiny.get('0'),nazev:'Podklad',barva:8,zamek:true});
    p.push({t:'blok',spod:true,hl:'Podklad',nazev:'Podklad Ukázka PDF',p:[-3700,-2700],sx:40,sy:40,uhel:0,at:[]});
  } else if (id !== 'pudorys' && id !== 'prvni') {
    const m = OS.vytvorMistnost(v,{w:4000,h:3000,m:50},[-2000,-1500],0,'Místnosti',{CISLO:'1.01',NAZEV:'Pokoj'});
    const hr = OS.stenyZMistnosti(v,[m],300);
    p.push({t:'srafa',hl:'Šrafy',hr,vzor:'Zdivo',rady:OS.radyVzoru('Zdivo',50),spod:true},
      ...hr.map(b => ({t:'cara',hl:'Konstrukce v řezu',b,uz:true})),m);
    if (id === 'automatizace') p.push(cara([3100,500],[4600,2000]),cara([3100,500],[5000,500]));
  }
}
// Vrstva jen ukazuje cíle. Nikdy nevolá click, nemění výběr ani neposílá klávesy.
function prehravac(duch) {
  let beh;
  const bublina = duch.querySelector('div');
  function stop() {
    beh?.abort();
    beh = null;
    duch.hidden = true;
    duch.querySelector('i').hidden = true;
    document.querySelectorAll('.cilLekce').forEach(e => e.classList.remove('cilLekce'));
  }
  function cil(k) {
    if (k.na) {
      const e = document.querySelector(k.na);
      if (!e) return null;
      const hlavicka = e.closest('#nastroje > div')?.previousElementSibling;
      if (hlavicka?.classList.contains('sbal')) {
        hlavicka.classList.remove('sbal');
        hlavicka.setAttribute('aria-expanded','true');
      }
      if (!e.getClientRects().length) return null;
      e.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
      e.classList.add('cilLekce');
      const r = e.getBoundingClientRect();
      return [r.left + r.width/2, r.top + r.height/2];
    }
    const app = root.OSapp, v = app.V, r = document.querySelector('#vrch').getBoundingClientRect();
    let bod = k.model;
    if (k.mistnost) {
      const m = v.model.prvky.find(root.OS.mistnost);
      if (!m) return null;
      const [x,y,a,b] = root.OS.ramMistnosti(v,m);
      bod = [x+(a-x)*k.mistnost[0], y+(b-y)*k.mistnost[1]];
    }
    if (k.zarizeni) {
      const e = v.model.prvky.findLast(q => root.OS.zarizeni(q));
      if (!e) return null;
      bod = e.p;
    }
    if (k.dvere || k.schody) { // bod na čáře prvku, aby ho klik opravdu vybral
      const e = v.model.prvky.findLast(q => k.dvere ? root.OS.otvor(q)?.druh === 'DVERE' : root.OS.schody(q));
      const g = e && v.rozloz(e).g.filter(q => q.k === 'cara' && q.b.length > 1).at(-1);
      if (!g) return null;
      bod = [(g.b[0][0]+g.b[1][0])/2,(g.b[0][1]+g.b[1][1])/2];
    }
    if (k.podklad) {
      const e = v.model.prvky.find(q => q.nazev?.startsWith('Podklad '));
      if (!e) return null;
      bod = [e.p[0]+k.podklad[0]*e.sx,e.p[1]+k.podklad[1]*e.sy];
    }
    if (k.okrajVyrezu) {
      const e = app.L.prvky.find(q => q.t === 'vyrez');
      if (!e) return null;
      bod = [e.s[0]-.2*e.w,e.s[1]-e.h/2];
    }
    if (k.kota) {
      const osy = v.model.prvky.filter(q => q.t === 'kota').map(q => v.osaKoty(q));
      if (!osy.length) return null;
      const {A,B} = osy.reduce((m,q) => q.B[0] > m.B[0]+1 ? q : m); // poslední kóta vpravo
      bod = [(A[0]+3*B[0])/4,(A[1]+3*B[1])/4];
    }
    if (k.vyrez) {
      const e = app.L.prvky.find(q => q.t === 'vyrez');
      if (!e) return null;
      bod = [e.s[0]-.37*e.w,e.s[1]+.35*e.h];
    }
    const [x,y] = app.naPx(bod);
    if (x<0 || y<0 || x>r.width || y>r.height) return null;
    return [r.left+x,r.top+y];
  }
  // odkud = poloha myši, aby kurzor-duch vyšel od ruky uživatele
  async function ukaz(kroky,odkud) {
    stop();
    beh = new AbortController();
    const {signal} = beh;
    const klid = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cekej = ms => new Promise(ok => setTimeout(ok,ms));
    let [x,y] = odkud || [innerWidth/2,innerHeight/2];
    const umisti = () => {
      duch.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      const left = Math.max(8-x, Math.min(-bublina.offsetWidth/2,innerWidth-x-bublina.offsetWidth-8));
      bublina.style.left = left + 'px';
      bublina.style.top = (y<80 ? 35 : -bublina.offsetHeight-16) + 'px';
    };
    duch.hidden = false;
    bublina.replaceChildren();
    umisti();
    for (const k of kroky) {
      if (signal.aborted) return;
      if (k.klavesy) {
        bublina.replaceChildren();
        for (const klavesa of k.klavesy) {
          if (signal.aborted) return;
          const t = document.createElement('kbd');
          t.textContent = klavesa;
          bublina.append(t);
          umisti();
          await cekej(520);
        }
        await cekej(700);
        continue;
      }
      document.querySelectorAll('.cilLekce').forEach(e => e.classList.remove('cilLekce'));
      const c = cil(k);
      bublina.textContent = k.popis || (k.na && document.querySelector(k.na)?.classList.contains('vice') ? 'Šipkou otevři nabídku a vyber nástroj' : '');
      if (!c) {
        bublina.textContent = k.popis || 'Cíl není vidět. Zkontroluj předchozí krok a pohled.';
        umisti();
        await cekej(1700);
        continue;
      }
      const [a,b] = c, start = performance.now(), ox = x, oy = y;
      do {
        if (signal.aborted) return;
        const t = klid ? 1 : Math.min(1,(performance.now()-start)/580);
        x = ox+(a-ox)*t*t*(3-2*t);
        y = oy+(b-oy)*t*t*(3-2*t);
        umisti();
        if (t===1) break;
        await new Promise(requestAnimationFrame);
      } while (true);
      if (k.klik) {
        const ring = duch.querySelector('i');
        ring.hidden = false;
        if (!klid) ring.animate([{transform:'scale(.25)',opacity:1},{transform:'scale(1.5)',opacity:0}],{duration:500,iterations:k.vyrez ? 2 : 1});
        await cekej(k.vyrez ? 1000 : 550);
        if (signal.aborted) return;
        ring.hidden = true;
      } else await cekej(650);
    }
    if (signal.aborted) return;
    stop();
    return true; // přehrála se celá
  }
  return {ukaz,stop,cil};
}
const kurz = { kapitoly, priprav, prehravac, aktualni };
if (typeof module !== 'undefined') module.exports = kurz;
else root.Pruvodce = kurz;
})(globalThis);
