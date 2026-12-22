// Obsah kurzu. Ukázky popisují pouze pohyb ukazatele, žádné události editoru.
(function (root) {
'use strict';
const na = (na, popis) => ({ na, popis, klik:true });
// Nástroj, který je právě schovaný v nabídce, ukáže její šipka.
const nastroj = k => na('#nastroje [data-n="' + k + '"],#nastroje [data-dalsi~="' + k + '"]');
const bod = (x,y) => ({ model:[x,y], klik:true });
const psat = (...klavesy) => ({ klavesy });
const rozmery = psat('4000','Tab','3000','Enter');
const krok = (nadpis,pokyn,ukazka,hotovo,volby) => ({ nadpis,pokyn,ukazka,hotovo,...volby });
const prikaz = (n,zkouska) => s => s.zmeny.has(n) && (!zkouska || s.nove.some(zkouska));
const roh = (x,y) => ({ mistnost:[x,y], klik:true });
const kapitoly = [
  { id:'zaklady', nazev:'Základy kreslení', kroky:[
    krok('Přibliž a posuň výkres', 'Otoč kolečkem a pak ho stiskni a táhni. Na trackpadu přibliž štípnutím a posuň dvěma prsty.',
      [{ model:[2500,1000], popis:'Otoč kolečkem' }, { model:[3700,1800], popis:'Drž kolečko a táhni' }],
      s => s.zoom && s.posun,{vycentruj:true}),
    krok('Čára · L', 'Klikni na první bod a posuň myš doprava nahoru. Zadej délku 3500, Tab, úhel 30 a Enter, čáru ukonči Esc.',
      [nastroj('cara'), bod(-3200,1300), {model:[-500,2700]}, psat('3500','Tab','30','Enter','Esc')],
      s => s.nove.some(e => e.t === 'cara' && !e.uz && e.b.length === 2)),
    krok('Obdélník · REC', 'Vyber první roh a posuň myš šikmo vzhůru. Napiš šířku 4000, Tab, výšku 3000 a Enter.',
      [nastroj('obdelnik'), bod(-4000,-2800), {model:[0,200]}, rozmery],
      prikaz('obdelnik',e => e.t === 'cara' && e.uz)),
    krok('Kružnice · C', 'Klikni na střed, napiš poloměr 600 a potvrď Enter.',
      [nastroj('kruh'),bod(-1800,-1300),psat('600','Enter')],prikaz('kruh',e => e.t === 'kruh')),
    krok('Odsazení · O', 'Zadej 200 a Enter. Vyber čáru nebo kružnici a klikni na stranu, kam patří kopie.',
      [nastroj('odsad'),psat('200','Enter'),bod(2800,0),bod(2800,-600)],prikaz('odsad')),
    krok('Oříznutí · TR', 'Na kříži klikni na přesah vodorovné čáry vpravo od průsečíku.',
      [nastroj('orizni'),bod(3550,0)],prikaz('orizni')),
    krok('Zaoblení rohu · F', 'Napiš 250 a Enter. Klikni na vodorovnou čáru vlevo od křížení a pak na svislou nad ním.',
      [nastroj('zaobli'),psat('250','Enter'),bod(2100,0),bod(3000,950)],prikaz('zaobli')),
    krok('Výběr a úchopy', 'Vyber čáru. Klikni na modrý čtvereček na konci a dalším kliknutím ho přesuň.',
      [bod(2000,-1900),bod(3500,-1900),bod(4050,-1450)],prikaz('uchop')),
    krok('Posun · M', 'Vyber prvek a spusť Posun. Klikni na výchozí bod a potom na cílový.',
      [bod(1900,-1800),nastroj('presun'),bod(1300,-1900),bod(1300,-2400)],prikaz('presun')),
    krok('Kopie · CO', 'Vyber prvek a spusť Kopii. Urči dvěma kliknutími směr a vzdálenost kopie.',
      [bod(2000,-2285),nastroj('kopie'),bod(1300,-2400),bod(1300,-2900)],prikaz('kopie')),
    krok('Přerušení a krok zpět', 'Spusť Čáru a zruš ji klávesou Esc. Vrať poslední úpravu přes Ctrl+Z (na Macu Cmd+Z).',
      [nastroj('cara'),psat('Esc','Ctrl / Cmd + Z')],s => s.esc && s.zmeny.has('zpet'))
  ]},
  { id:'pudorys', nazev:'Půdorys a bloky', kroky:[
    krok('Místnost · MS', 'Klikni na první roh a posuň myš doprava nahoru. Zadej 4000, Tab, 3000 a Enter pro místnost 12 m².',
      [nastroj('mistnost'),bod(-2000,-1500),{model:[2000,1500]},rozmery],prikaz('mistnost',e => !!root.OS.mistnost(e))),
    krok('Stěny se šrafou · SM', 'V Automatizaci vyber Stěny. Nech tloušťku 300 mm, zvol Zdivo a potvrď Vytvořit.',
      [nastroj('steny'),psat('300','Zdivo','Vytvořit')],prikaz('steny',e => e.t === 'srafa')),
    krok('Dveře · DV', 'Klikni na spodní stěnu. Druhým kliknutím uvnitř urči směr otevření a stranu závěsu. Stěna je nosná, dveře proto dostanou ostění se zubem a zárubeň. Změníš to vpravo v poli Ostění.',
      [nastroj('dvere'),roh(.35,0),roh(.22,.3)],prikaz('dvere',e => root.OS.otvor(e)?.druh === 'DVERE')),
    krok('Okno · OK', 'Klikni na horní stěnu a ukaž, na které straně má být bublina okna. Polohu rámu nastavíš vpravo v poli Rám: uprostřed, u líce nebo předsazené před stěnu.',
      [nastroj('okno'),roh(.5,1),roh(.5,1.3)],prikaz('okno',e => root.OS.otvor(e)?.druh === 'OKNO')),
    krok('Schody · SCH', 'Šipkou u Schodů otevři nabídku a zvol „Jiný tvar, jedním klikem“. Vpravo ve Vlastnostech zvol Tvar „do L s kosými stupni“ a klikni do volného místa vpravo od místnosti. Rovné, do L a do U umístíš body na referenční čáře.',
      [na('#nastroje [data-dalsi~="schody"]','Šipka: tvary schodiště'),na('#varianty [data-v="j"]','Jiný tvar, jedním klikem'),na('#vlast select[aria-label="Tvar"]','Tvar: do L s kosými stupni'),bod(2900,-1500)],prikaz('schody',e => !!root.OS.schody(e) && root.OS.schody(e).tvar !== 'I')),
    krok('Knihovna bloků · KN', 'Otevři knihovnu. Do vyhledávání napiš WC a stiskni Enter pro výběr prvního výsledku.',
      [na('#katalog'),psat('WC','Enter')],s => !!s.vkladany?.rez,{vyberBloku:true}),
    krok('Otočení a řez', 'Při vkládání přepni ve Vlastnostech na Řez a zpět na Půdorys. Mezerníkem otoč předmět o 90° a klikni do místnosti.',
      [na('#vlast .pohled button:last-child','Řez'),na('#vlast .pohled button:first-child','Půdorys'),psat('Mezerník'),roh(.78,.7)],
      s => s.prepnuto && s.nove.some(e => root.OS.zarizeni(e)?.b.rez && Math.abs(e.uhel) > .001),{vybaveni:true}),
    krok('Vlastní blok · B', 'Vyber vložený předmět a spusť Nový blok. Klikni na bod vložení, zadej název a potvrď Vytvořit.',
      [{zarizeni:true,klik:true},nastroj('novyBlok'),{zarizeni:true,klik:true},psat('Sestava','Vytvořit')],prikaz('novyBlok'))
  ]},
  { id:'nastaveni', nazev:'Nastavení výkresu', kroky:[
    krok('Aktuální hladina', 'Vpravo nahoře vyber z rozbalovacího seznamu hladinu Místnosti.',
      [na('#aktualni'),psat('Místnosti','Enter')],s => s.hladina === 'Místnosti'),
    krok('Viditelnost a zámek', 'U hladiny Šrafy klikni na oko a pak na zámek. Skrytá šrafa ve výkresu zůstává.',
      [na('#hladiny [aria-label="Skrýt Šrafy"]'),na('#hladiny [aria-label="Zamknout Šrafy"]')],
      s => s.v.hladiny.get('Šrafy')?.zamek && !s.v.hladiny.get('Šrafy').vid),
    krok('Měřítko výkresu', 'Na spodní liště nastav měřítko výkresu na 1:100. Určuje velikost popisů v modelu, existující se přepočítají.',
      [na('#meritko'),psat('1:100','Enter')],s => s.mer === 100),
    krok('Detail · MO', 'Označ dva rohy detailu v modelu. Napiš 5 a potvrď Enter pro oblast 1:5.',
      [nastroj('oblast'),bod(-2700,900),bod(-1400,2100),psat('5','Enter')],
      s => s.nove.some(e => e.hl === 'Měřítko 1_5')),
    krok('List s rozpiskou', 'Dole klikni na + List. Zvol papír A3 a měřítko výřezu 1:50, pak potvrď vytvoření listu.',
      [na('[data-akce="list"]'),psat('A3','1:50','Enter')],s => !s.l.model && s.l.prvky.some(e => e.t === 'vyrez')),
    krok('Vstup do výřezu', 'Dvakrát rychle klikni do prázdného místa uvnitř výřezu. Tažením kolečka posuneš půdorys na papíře.',
      [{vyrez:true,klik:true,popis:'Dvojklik'}],s => !!s.vyrez),
    krok('Uložení do PDF', 'Vrať se na list přes Esc. Klikni na Vytisknout PDF, zkontroluj listy a barvy a pokračuj do tisku.',
      [psat('Esc'),na('[data-akce="pdf"]'),psat('Pokračovat','Uložit jako PDF')],s => s.tisk)
  ]},
  { id:'automatizace', nazev:'Automatizace', kroky:[
    krok('Autokóty · AK', 'Veď dvěma kliknutími čáru napříč oběma stěnami. Třetím kliknutím pod půdorysem umísti řetězec kót.',
      [nastroj('autokoty'),bod(-3100,-600),bod(3100,-600),bod(0,-2500)],prikaz('autokoty',e => e.t === 'kota')),
    krok('Pokračování řetězce · DCO', 'Klikni na kótu poblíž konce, na který chceš navázat. Potom ukaž další měřený bod.',
      [nastroj('kotaDal'),{kota:true,klik:true},bod(3600,-1500)],prikaz('kotaDal',e => e.t === 'kota')),
    krok('Šikmá kóta · DAL', 'Vyber konce šikmé čáry a umísti kótu vedle ní. Číslo udává skutečnou délku čáry.',
      [nastroj('kotaSikma'),bod(3100,500),bod(4600,2000),bod(3250,1500)],prikaz('kotaSikma',e => e.t === 'kota' && e.uhel == null)),
    krok('Úhlová kóta · DAN', 'Vyber šikmou a vodorovnou úsečku vpravo od místnosti. Kliknutím mezi nimi umísti oblouk úhlu.',
      [nastroj('kotaUhel'),bod(3850,1250),bod(4100,500),bod(4200,960)],prikaz('kotaUhel')),
    krok('Tabulka místností · TM', 'Spusť Tabulku a klikni do prázdného místa nad místností. Zkontroluj název a plochu.',
      [nastroj('tabMist'),bod(-2100,3400)],s => s.nove.some(e => e.nazev?.startsWith('OS-TABMIST-'))),
    krok('Legenda šraf · LG', 'Spusť Legendu a umísti přehled použitých materiálů vedle půdorysu.',
      [nastroj('legenda'),bod(3000,-800)],prikaz('legenda',e => e.t === 'text'))
  ]},
  { id:'agent', nazev:'Kreslení s agentem', kroky:[
    krok('Připomínka · KM', 'Klikni do výkresu, napiš požadavek na úpravu a potvrď ho. V této kapitole pracuješ s místní simulací.',
      [nastroj('pripominka'),bod(0,1500),psat('Zkontroluj rozměry','Uložit')],s => s.pripominky.some(p => p.stav === 'nova')),
    krok('Předání nanečisto', 'Klikni na Předat agentovi. Běžně se uloží DXF, tady se jen místně simuluje odpověď bez sítě a ukládání souboru.',
      [na('#pripominky [data-predat]')],s => s.pripominky.some(p => p.stav === 'predano')),
    krok('Jak agent odpoví', 'Agent spustí node nastroje/agent.js CESTA.dxf, provede úpravu a zavolá vyrid a uloz. Editor změnu načte sám, tady počkej na ukázkovou odpověď vpravo.',
      [na('#pripominky','Odpověď agenta')],s => s.pripominky.some(p => p.stav === 'hotovo' && p.odpoved),{odpoved:true})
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
  } else if (id !== 'pudorys') {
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
    if (k.kota) {
      const e = v.model.prvky.find(q => q.t === 'kota');
      if (!e) return null;
      const {A,B} = v.osaKoty(e);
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
  async function ukaz(kroky) {
    stop();
    beh = new AbortController();
    const {signal} = beh;
    const klid = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cekej = ms => new Promise(ok => setTimeout(ok,ms));
    let x = innerWidth/2, y = innerHeight/2;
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
    if (!signal.aborted) stop();
  }
  return {ukaz,stop};
}
const kurz = { kapitoly, priprav, prehravac };
if (typeof module !== 'undefined') module.exports = kurz;
else root.Pruvodce = kurz;
})(globalThis);
