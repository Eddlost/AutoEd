// Výchozí knihovna typů čar a šraf. Soubor vyrábí nastroje/podpora.js ze složky support/, ručně ho neupravuj.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./dxf.js') : root.OS;
const LIN = `;; AutoEd – typy čar pro stavební výkresy a situace
;; Vlastní sada projektu AutoEd, licence MIT. Délky jsou v milimetrech na papíře.
;; Sítě mají značku v čáře. Kreslené značky jsou v souboru autoed.shp, ostatní jsou písmena.
;; Podzemní vedení: plná čára se značkou. Nadzemní vedení: čárkovaná čára se značkou.
;; Značky drží zvyklosti českých situací. Shodu s ČSN 01 3411 ověř před odevzdáním.
;;
;; ── konstrukce ──
*IZOLACE_VLNOVKA,Tepelná izolace SSSSSSSSSSSSSSSSSSSS
A,.001,-.5,[BAT,ltypeshp.shx,x=-.5,s=.5],-1,[BAT,ltypeshp.shx,r=180,x=.5,s=.5],-.5
*OSA_DLOUHA,Osa dlouhá ________ . ________ . ________
A,16,-2,0.5,-2
*HRANICE_POZEMKU,Hranice pozemku ____ . . ____ . . ____
A,12,-2,0.5,-2,0.5,-2
*HRANICE_STAVBY,Hranice staveniště ____ __ ____ __ ____
A,10,-2,3,-2
*BOURANE,Bourané konstrukce _ _ _ _ _ _ _ _ _
A,2,-1.5
*NOVE_NAD_REZEM,Konstrukce nad rovinou řezu __ . . __ . . __
A,6,-1.5,0.5,-1.5,0.5,-1.5
*SPAD,Spádnice, směr odvodnění ___ _ ___ _ ___
A,5,-1.2,1.2,-1.2
;; ── oplocení a pásma ──
*PLOT,Oplocení ----x----x----x----
A,10,-1.5,[PLOT,autoed.shx,s=.1],-1.5
*OCHRANNE_PASMO,Ochranné pásmo -- OP -- OP -- OP
A,5,-2,5,-1,["OP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*BEZPECNOSTNI_PASMO,Bezpečnostní pásmo -- BP -- BP -- BP
A,5,-2,5,-1,["BP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*DRENAZ,Drenáž ---- D ---- D ---- D
A,14,-1,["D",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
;; ── inženýrské sítě s kreslenou značkou ──
*VODOVOD,Vodovod, podzemní, značka VODOVOD
A,9,-4,[VODOVOD,autoed.shx,s=.1],-13
*KANALIZACE,Kanalizace bez rozlišení, podzemní, značka KANAL_1
A,9,-4,[KANAL_1,autoed.shx,s=.1],-13
*KANALIZACE_SPLASKOVA,Kanalizace splašková, podzemní, značka KANAL_2
A,9,-4,[KANAL_2,autoed.shx,s=.1],-13
*KANALIZACE_DESTOVA,Kanalizace dešťová, podzemní, značka KANAL_D
A,9,-4,[KANAL_D,autoed.shx,s=.1],-13
*KANALIZACE_JEDNOTNA,Kanalizace jednotná, podzemní, značka KANAL_3
A,9,-4,[KANAL_3,autoed.shx,s=.1],-13
*PLYN,Plynovod bez rozlišení, podzemní, značka PLYN_0
A,9,-4,[PLYN_0,autoed.shx,s=.1],-13
*PLYN_NTL,Plynovod nízkotlaký, podzemní, značka PLYN_1
A,9,-4,[PLYN_1,autoed.shx,s=.1],-13
*PLYN_STL,Plynovod středotlaký, podzemní, značka PLYN_2
A,9,-4,[PLYN_2,autoed.shx,s=.1],-13
*PLYN_VTL,Plynovod vysokotlaký, podzemní, značka PLYN_3
A,9,-4,[PLYN_3,autoed.shx,s=.1],-13
*ELEKTRO,Silové vedení bez rozlišení, podzemní, značka EL_0
A,9,-4,[EL_0,autoed.shx,s=.1],-13
*ELEKTRO_NN,Silové vedení NN, podzemní, značka EL_1
A,9,-4,[EL_1,autoed.shx,s=.1],-13
*ELEKTRO_VN,Silové vedení VN, podzemní, značka EL_2
A,9,-4,[EL_2,autoed.shx,s=.1],-13
*ELEKTRO_VVN,Silové vedení VVN, podzemní, značka EL_3
A,9,-4,[EL_3,autoed.shx,s=.1],-13
*SDELOVACI,Sdělovací vedení, podzemní, značka SDELOVACI
A,9,-4,[SDELOVACI,autoed.shx,s=.1],-13
*TEPLOVOD,Teplovod, podzemní, značka TEPLO
A,9,-4,[TEPLO,autoed.shx,s=.1],-13
*VODOVOD_NADZ,Vodovod, nadzemní, značka VODOVOD
A,3.5,-2,3.5,-4,[VODOVOD,autoed.shx,s=.1],-13
*KANALIZACE_NADZ,Kanalizace bez rozlišení, nadzemní, značka KANAL_1
A,3.5,-2,3.5,-4,[KANAL_1,autoed.shx,s=.1],-13
*KANALIZACE_SPLASKOVA_NADZ,Kanalizace splašková, nadzemní, značka KANAL_2
A,3.5,-2,3.5,-4,[KANAL_2,autoed.shx,s=.1],-13
*KANALIZACE_DESTOVA_NADZ,Kanalizace dešťová, nadzemní, značka KANAL_D
A,3.5,-2,3.5,-4,[KANAL_D,autoed.shx,s=.1],-13
*KANALIZACE_JEDNOTNA_NADZ,Kanalizace jednotná, nadzemní, značka KANAL_3
A,3.5,-2,3.5,-4,[KANAL_3,autoed.shx,s=.1],-13
*PLYN_NADZ,Plynovod bez rozlišení, nadzemní, značka PLYN_0
A,3.5,-2,3.5,-4,[PLYN_0,autoed.shx,s=.1],-13
*PLYN_NTL_NADZ,Plynovod nízkotlaký, nadzemní, značka PLYN_1
A,3.5,-2,3.5,-4,[PLYN_1,autoed.shx,s=.1],-13
*PLYN_STL_NADZ,Plynovod středotlaký, nadzemní, značka PLYN_2
A,3.5,-2,3.5,-4,[PLYN_2,autoed.shx,s=.1],-13
*PLYN_VTL_NADZ,Plynovod vysokotlaký, nadzemní, značka PLYN_3
A,3.5,-2,3.5,-4,[PLYN_3,autoed.shx,s=.1],-13
*ELEKTRO_NADZ,Silové vedení bez rozlišení, nadzemní, značka EL_0
A,3.5,-2,3.5,-4,[EL_0,autoed.shx,s=.1],-13
*ELEKTRO_NN_NADZ,Silové vedení NN, nadzemní, značka EL_1
A,3.5,-2,3.5,-4,[EL_1,autoed.shx,s=.1],-13
*ELEKTRO_VN_NADZ,Silové vedení VN, nadzemní, značka EL_2
A,3.5,-2,3.5,-4,[EL_2,autoed.shx,s=.1],-13
*ELEKTRO_VVN_NADZ,Silové vedení VVN, nadzemní, značka EL_3
A,3.5,-2,3.5,-4,[EL_3,autoed.shx,s=.1],-13
*SDELOVACI_NADZ,Sdělovací vedení, nadzemní, značka SDELOVACI
A,3.5,-2,3.5,-4,[SDELOVACI,autoed.shx,s=.1],-13
*TEPLOVOD_NADZ,Teplovod, nadzemní, značka TEPLO
A,3.5,-2,3.5,-4,[TEPLO,autoed.shx,s=.1],-13
;; ── inženýrské sítě se značkou písmeny ──
*VODOVOD_PITNA,Vodovod, pitná voda, podzemní ---- VP ---- VP ---- VP
A,14,-1,["VP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VODOVOD_UZITKOVA,Vodovod, užitková voda, podzemní ---- VU ---- VU ---- VU
A,14,-1,["VU",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_VYTLAK,Kanalizace, výtlak, podzemní ---- KV ---- KV ---- KV
A,14,-1,["KV",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VEREJNE_OSVETLENI,Veřejné osvětlení, podzemní ---- VO ---- VO ---- VO
A,14,-1,["VO",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*OPTIKA,Optický kabel, podzemní ---- OK ---- OK ---- OK
A,14,-1,["OK",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*HORKOVOD,Horkovod, podzemní ---- HV ---- HV ---- HV
A,14,-1,["HV",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*PAROVOD,Parovod, podzemní ---- PA ---- PA ---- PA
A,14,-1,["PA",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VODOVOD_PITNA_NADZ,Vodovod, pitná voda, nadzemní -- VP -- VP -- VP
A,5,-2,5,-1,["VP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VODOVOD_UZITKOVA_NADZ,Vodovod, užitková voda, nadzemní -- VU -- VU -- VU
A,5,-2,5,-1,["VU",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_VYTLAK_NADZ,Kanalizace, výtlak, nadzemní -- KV -- KV -- KV
A,5,-2,5,-1,["KV",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VEREJNE_OSVETLENI_NADZ,Veřejné osvětlení, nadzemní -- VO -- VO -- VO
A,5,-2,5,-1,["VO",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*OPTIKA_NADZ,Optický kabel, nadzemní -- OK -- OK -- OK
A,5,-2,5,-1,["OK",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*HORKOVOD_NADZ,Horkovod, nadzemní -- HV -- HV -- HV
A,5,-2,5,-1,["HV",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*PAROVOD_NADZ,Parovod, nadzemní -- PA -- PA -- PA
A,5,-2,5,-1,["PA",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
`;
const PAT = `;; AutoEd – šrafy materiálů pro stavební výkresy
;; Vlastní sada projektu AutoEd, licence MIT. Rozměry jsou v milimetrech na papíře.
;; Řádek vzoru: úhel, počátek x, počátek y, posun podél čáry, rozteč, čárka, mezera, ...
;; Vzhled drží zvyklosti českých stavebních výkresů. Shodu s ČSN 01 3420 ověř před odevzdáním.
;;
;; ── zdivo ──
*ZDIVO_STREDNI, Zdivo se střední pevností: dvojice čar
45, 0, 0, 0, 4
45, -0.7071, 0.7071, 0, 4
*ZDIVO_VYSOKE, Zdivo s vysokou pevností: trojice čar
45, 0, 0, 0, 5
45, -0.7071, 0.7071, 0, 5
45, -1.4142, 1.4142, 0, 5
*ZDIVO_LEHCENE, Zdivo lehčené, pórobeton: čára a tečky
45, 0, 0, 0, 4
45, -1.4142, 1.4142, 0, 4, 0, -2.5
*ZDIVO_BETONOVE, Zdivo z betonových tvárnic: plná a čárkovaná
45, 0, 0, 0, 4
45, -1.4142, 1.4142, 0, 4, 4, -2
*ZDIVO_KAMENNE, Zdivo kamenné: řídká mříž s přerušením
45, 0, 0, 0, 6
135, 0, 0, 3, 6, 3.5, -2.5
;; ── beton a malty ──
*BETON_LEHCENY, Beton lehčený: čárkované čáry
45, 0, 0, 2, 3, 3, -1.5, 0, -1.5
*OMITKA, Omítka, tmel, sádra: jemné tečky
0, 0, 0, 1.3, 1.1, 0, -2.6
0, 0.9, 0.55, 1.3, 1.1, 0, -2.6
*POTER, Cementový potěr, mazanina: tečky a krátké čárky
0, 0, 0, 2.1, 1.6, 0, -4.2
45, 0.6, 0.5, 3.1, 2.4, 0.9, -5.3
*SADROKARTON, Sádrokarton, sádrovláknitá deska: hustý rastr teček
0, 0, 0, 0.8, 0.8, 0, -1.6
;; ── izolace ──
*IZOLACE_MEKKA, Tepelná izolace měkká, minerální vlna: cikcak
60, 0, 0, -2, 3.4641016151, 4, -4
120, 4, 0, 2, 3.4641016151, 4, -4
*EPS, Pěnový polystyren EPS: včelí plástev
0, 0, 0, 3, 1.7320508076, 2, -4
120, 0, 0, 3, 1.7320508076, 2, -4
60, 2, 0, 3, 1.7320508076, 2, -4
*XPS, Extrudovaný polystyren XPS: kosá mříž s vodorovnou čárou
60, 0, 0, 0, 3
120, 0, 0, 0, 3
0, 0, 0, 0, 3.4641016151
*PLASTY, Plasty, pryž, fólie: mříž plná a čárkovaná
45, 0, 0, 0, 2
135, 0, 0, 1, 2, 2, -2
;; ── dřevo, kov, sklo ──
*DREVO_PODELNE, Dřevo v podélném řezu: vlákna
0, 0, 0, 0, 1.2
0, 0, 0.5, 4, 3.6, 8, -3
*DREVENE_DESKY, Desky na bázi dřeva, OSB, překližka: krátké čárky
0, 0, 0, 3, 2, 2.5, -3.5
90, 1, 0, 3, 2.5, 1.5, -3.5
*KOV, Kov: hustá šrafa
45, 0, 0, 0, 1
*SKLO, Sklo a průhledné materiály: skupiny krátkých čar
45, 0, 0, 5, 7, 6, -12
45, -0.85, 0.85, 6, 7, 4, -14
45, 0.85, -0.85, 6, 7, 3, -15
;; ── zeminy a násypy ──
*PISEK, Písek, pískové lože: řídké tečky
0, 0, 0, 1.7, 1.3, 0, -3.4
0, 0.9, 0.5, 1.1, 1.9, 0, -2.7
*ZEMINA_NASYPANA, Zemina nasypaná, zásyp: vodorovné čárky a tečky
0, 0, 0, 3, 2.5, 4, -2
0, 1.5, 1.25, 3, 2.5, 0, -6
*SUT, Stavební suť, recyklát: nepravidelné čárky
15, 0, 0, 2.3, 2.1, 1.4, -2.6
75, 1, 0.4, 1.7, 2.5, 1.1, -3.1
130, 0.4, 1.2, 2.9, 2.2, 0.8, -3.4
0, 0.2, 0.7, 1.9, 3.1, 0, -3.8
;; ── pohledy a půdorysy ploch ──
*DLAZBA_VAZBA, Dlažba nebo obklad na vazbu
0, 0, 0, 0, 3
90, 0, 0, 3, 3, 3, -3
*CIHLA_POHLED, Lícové zdivo v pohledu: běhounová vazba
0, 0, 0, 0, 1.5
90, 0, 0, 1.5, 3, 1.5, -1.5
*KRYTINA_TASKY, Skládaná krytina v půdorysu
0, 0, 0, 0, 2.5
90, 0, 0, 2.5, 1.5, 2.5, -2.5
*KRYTINA_PLECH, Plechová krytina s drážkami
90, 0, 0, 0, 4
*ZAMKOVA_DLAZBA, Zámková dlažba: rybí kost
45, 0, 0, 3, 3, 6, -6
135, 0, 0, 3, -3, 6, -6
`;
const SHP = `;; AutoEd – značky inženýrských sítí pro typy čar (zdrojový soubor tvarů)
;; Vlastní sada projektu AutoEd, licence MIT. Jednotka = 0,1 mm na papíře při měřítku tvaru s=.1.
;; Osa x jde ve směru čáry, značka je dlouhá 9 mm. Použité kódy: 001 pero dolů, 002 pero nahoru, 008 posun, 00C oblouk.
;; Jiný CAD si soubor přeloží na autoed.shx. AutoEd čte přímo tento text.
;; vodovod: šipka a hrdlo
*130,29,VODOVOD
002,008,(13,0),001,008,(77,0),002,008,(-64,13),001,008,(13,-13),008,(-13,-13),002,008,(-26,26),001,00C,
(0,-26,-127),0
;; kanalizace bez rozlišení: jedno hrdlo
*131,18,KANAL_1
002,008,(14,0),001,008,(76,0),002,008,(-90,14),001,00C,(0,-28,-127),0
;; kanalizace splašková: dvě hrdla
*132,27,KANAL_2
002,008,(14,0),001,008,(76,0),002,008,(-90,14),001,00C,(0,-28,-127),002,008,(51,28),001,00C,(0,-28,-127),0
;; kanalizace dešťová: hrdlo a příčka
*133,26,KANAL_D
002,008,(14,0),001,008,(76,0),002,008,(-90,14),001,00C,(0,-28,-127),002,008,(58,26),001,008,(0,-24),0
;; kanalizace jednotná: tři hrdla
*134,36,KANAL_3
002,008,(14,0),001,008,(76,0),002,008,(-90,14),001,00C,(0,-28,-127),002,008,(32,28),001,00C,(0,-28,-127),002,
008,(32,28),001,00C,(0,-28,-127),0
;; plynovod bez rozlišení
*135,21,PLYN_0
002,008,(90,0),001,008,(-26,0),008,(0,-13),008,(-38,0),008,(0,13),008,(-26,0),0
;; plynovod nízkotlaký
*136,29,PLYN_1
002,008,(90,0),001,008,(-26,0),008,(0,-13),008,(-38,0),008,(0,13),008,(-26,0),002,008,(45,0),001,008,(0,-13),0
;; plynovod středotlaký
*137,37,PLYN_2
002,008,(90,0),001,008,(-26,0),008,(0,-13),008,(-38,0),008,(0,13),008,(-26,0),002,008,(51,0),001,008,(0,-13),
002,008,(-12,13),001,008,(0,-13),0
;; plynovod vysokotlaký
*138,45,PLYN_3
002,008,(90,0),001,008,(-26,0),008,(0,-13),008,(-38,0),008,(0,13),008,(-26,0),002,008,(54,0),001,008,(0,-13),
002,008,(-9,13),001,008,(0,-13),002,008,(-9,13),001,008,(0,-13),0
;; silové vedení bez rozlišení
*139,18,EL_0
002,008,(90,0),001,008,(-44,0),008,(-26,12),008,(0,-12),008,(-20,0),0
;; silové vedení NN
*140,29,EL_1
002,008,(71,10),001,008,(12,-10),008,(-12,-10),002,008,(12,10),001,008,(-37,0),008,(-26,12),008,(0,-12),008,
(-20,0),0
;; silové vedení VN
*141,40,EL_2
002,008,(71,10),001,008,(12,-10),008,(-12,-10),002,008,(-13,20),001,008,(12,-10),008,(-12,-10),002,008,(25,10),
001,008,(-37,0),008,(-26,12),008,(0,-12),008,(-20,0),0
;; silové vedení VVN
*142,51,EL_3
002,008,(71,10),001,008,(12,-10),008,(-12,-10),002,008,(-13,20),001,008,(12,-10),008,(-12,-10),002,008,
(-13,20),001,008,(12,-10),008,(-12,-10),002,008,(38,10),001,008,(-37,0),008,(-26,12),008,(0,-12),008,(-20,0),0
;; sdělovací vedení: šipka a půlkruh
*143,25,SDELOVACI
001,008,(90,0),002,008,(-26,9),001,008,(26,-9),008,(-26,-9),002,008,(-41,9),001,00C,(-20,0,127),0
;; tepelné vedení: dvě příčky
*144,21,TEPLO
001,008,(90,0),002,008,(-60,12),001,008,(0,-24),002,008,(30,24),001,008,(0,-24),0
;; oplocení: křížek
*145,17,PLOT
002,008,(-10,10),001,008,(20,-20),002,008,(-20,0),001,008,(20,20),0
`;
const popisy = {}; for (const r of PAT.split(/\r?\n/)) { const m = /^\*([^,]+),\s*(.*)$/.exec(r.trim()); if (m) popisy[m[1].trim()] = m[2].trim(); }
for (const [n, r] of OS.ctiPat(PAT)) if (!OS.VZORY[n]) OS.VZORY[n] = r; // šrafy jsou hned k použití
Object.assign(OS, { PODPORA: { lin: LIN, pat: PAT, shp: SHP }, TYPY_PODPORY: OS.ctiLin(LIN), TVARY: OS.ctiShp(SHP), POPISY_VZORU: popisy }); // typy čar se do výkresu přidají, až když je někdo vybere
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
