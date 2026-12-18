// Výchozí knihovna typů čar a šraf. Soubor vyrábí nastroje/podpora.js ze složky support/, ručně ho neupravuj.
(function (root) {
'use strict';
const OS = typeof module !== 'undefined' ? require('./dxf.js') : root.OS;
const LIN = `;; AutoEd – typy čar pro stavební výkresy a situace
;; Vlastní sada projektu AutoEd, licence MIT. Délky jsou v milimetrech na papíře.
;; Sítě mají značku písmeny přímo v čáře, není potřeba žádný soubor tvarů.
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
*PLOT,Oplocení ---- x ---- x ---- x
A,14,-1,["x",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*OCHRANNE_PASMO,Ochranné pásmo -- OP -- OP -- OP
A,5,-2,5,-1,["OP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*BEZPECNOSTNI_PASMO,Bezpečnostní pásmo -- BP -- BP -- BP
A,5,-2,5,-1,["BP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*DRENAZ,Drenáž ---- D ---- D ---- D
A,14,-1,["D",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
;; ── inženýrské sítě ──
*VODOVOD,Vodovod, podzemní ---- V ---- V ---- V
A,14,-1,["V",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*VODOVOD_PITNA,Vodovod, pitná voda, podzemní ---- VP ---- VP ---- VP
A,14,-1,["VP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VODOVOD_UZITKOVA,Vodovod, užitková voda, podzemní ---- VU ---- VU ---- VU
A,14,-1,["VU",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE,Kanalizace bez rozlišení, podzemní ---- K ---- K ---- K
A,14,-1,["K",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*KANALIZACE_SPLASKOVA,Kanalizace splašková, podzemní ---- KS ---- KS ---- KS
A,14,-1,["KS",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_DESTOVA,Kanalizace dešťová, podzemní ---- KD ---- KD ---- KD
A,14,-1,["KD",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_JEDNOTNA,Kanalizace jednotná, podzemní ---- KJ ---- KJ ---- KJ
A,14,-1,["KJ",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_VYTLAK,Kanalizace, výtlak, podzemní ---- KV ---- KV ---- KV
A,14,-1,["KV",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*PLYN,Plynovod bez rozlišení, podzemní ---- P ---- P ---- P
A,14,-1,["P",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*PLYN_NTL,Plynovod nízkotlaký, podzemní ---- NTL ---- NTL ---- NTL
A,14,-1,["NTL",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*PLYN_STL,Plynovod středotlaký, podzemní ---- STL ---- STL ---- STL
A,14,-1,["STL",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*PLYN_VTL,Plynovod vysokotlaký, podzemní ---- VTL ---- VTL ---- VTL
A,14,-1,["VTL",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*ELEKTRO,Silové vedení bez rozlišení, podzemní ---- E ---- E ---- E
A,14,-1,["E",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*ELEKTRO_NN,Silové vedení NN, podzemní ---- NN ---- NN ---- NN
A,14,-1,["NN",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*ELEKTRO_VN,Silové vedení VN, podzemní ---- VN ---- VN ---- VN
A,14,-1,["VN",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*ELEKTRO_VVN,Silové vedení VVN, podzemní ---- VVN ---- VVN ---- VVN
A,14,-1,["VVN",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*VEREJNE_OSVETLENI,Veřejné osvětlení, podzemní ---- VO ---- VO ---- VO
A,14,-1,["VO",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*SDELOVACI,Sdělovací vedení, podzemní ---- SD ---- SD ---- SD
A,14,-1,["SD",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*OPTIKA,Optický kabel, podzemní ---- OK ---- OK ---- OK
A,14,-1,["OK",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*TEPLOVOD,Teplovod, podzemní ---- T ---- T ---- T
A,14,-1,["T",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*HORKOVOD,Horkovod, podzemní ---- HV ---- HV ---- HV
A,14,-1,["HV",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*PAROVOD,Parovod, podzemní ---- PA ---- PA ---- PA
A,14,-1,["PA",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VODOVOD_NADZ,Vodovod, nadzemní -- V -- V -- V
A,5,-2,5,-1,["V",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*VODOVOD_PITNA_NADZ,Vodovod, pitná voda, nadzemní -- VP -- VP -- VP
A,5,-2,5,-1,["VP",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*VODOVOD_UZITKOVA_NADZ,Vodovod, užitková voda, nadzemní -- VU -- VU -- VU
A,5,-2,5,-1,["VU",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_NADZ,Kanalizace bez rozlišení, nadzemní -- K -- K -- K
A,5,-2,5,-1,["K",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*KANALIZACE_SPLASKOVA_NADZ,Kanalizace splašková, nadzemní -- KS -- KS -- KS
A,5,-2,5,-1,["KS",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_DESTOVA_NADZ,Kanalizace dešťová, nadzemní -- KD -- KD -- KD
A,5,-2,5,-1,["KD",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_JEDNOTNA_NADZ,Kanalizace jednotná, nadzemní -- KJ -- KJ -- KJ
A,5,-2,5,-1,["KJ",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*KANALIZACE_VYTLAK_NADZ,Kanalizace, výtlak, nadzemní -- KV -- KV -- KV
A,5,-2,5,-1,["KV",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*PLYN_NADZ,Plynovod bez rozlišení, nadzemní -- P -- P -- P
A,5,-2,5,-1,["P",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*PLYN_NTL_NADZ,Plynovod nízkotlaký, nadzemní -- NTL -- NTL -- NTL
A,5,-2,5,-1,["NTL",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*PLYN_STL_NADZ,Plynovod středotlaký, nadzemní -- STL -- STL -- STL
A,5,-2,5,-1,["STL",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*PLYN_VTL_NADZ,Plynovod vysokotlaký, nadzemní -- VTL -- VTL -- VTL
A,5,-2,5,-1,["VTL",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*ELEKTRO_NADZ,Silové vedení bez rozlišení, nadzemní -- E -- E -- E
A,5,-2,5,-1,["E",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
*ELEKTRO_NN_NADZ,Silové vedení NN, nadzemní -- NN -- NN -- NN
A,5,-2,5,-1,["NN",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*ELEKTRO_VN_NADZ,Silové vedení VN, nadzemní -- VN -- VN -- VN
A,5,-2,5,-1,["VN",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*ELEKTRO_VVN_NADZ,Silové vedení VVN, nadzemní -- VVN -- VVN -- VVN
A,5,-2,5,-1,["VVN",STANDARD,S=2,R=0.0,X=0,Y=-1],-6.9
*VEREJNE_OSVETLENI_NADZ,Veřejné osvětlení, nadzemní -- VO -- VO -- VO
A,5,-2,5,-1,["VO",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*SDELOVACI_NADZ,Sdělovací vedení, nadzemní -- SD -- SD -- SD
A,5,-2,5,-1,["SD",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*OPTIKA_NADZ,Optický kabel, nadzemní -- OK -- OK -- OK
A,5,-2,5,-1,["OK",STANDARD,S=2,R=0.0,X=0,Y=-1],-5.2
*TEPLOVOD_NADZ,Teplovod, nadzemní -- T -- T -- T
A,5,-2,5,-1,["T",STANDARD,S=2,R=0.0,X=0,Y=-1],-3.5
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
60, 0, 0, -2, 3.4641, 4, -4
120, 4, 0, 2, 3.4641, 4, -4
*EPS, Pěnový polystyren EPS: kosá mříž
60, 0, 0, 0, 3
120, 0, 0, 0, 3
*XPS, Extrudovaný polystyren XPS: kosá mříž s vodorovnou čárou
60, 0, 0, 0, 3
120, 0, 0, 0, 3
0, 0, 0, 0, 3.4641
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
const popisy = {}; for (const r of PAT.split(/\r?\n/)) { const m = /^\*([^,]+),\s*(.*)$/.exec(r.trim()); if (m) popisy[m[1].trim()] = m[2].trim(); }
for (const [n, r] of OS.ctiPat(PAT)) if (!OS.VZORY[n]) OS.VZORY[n] = r; // šrafy jsou hned k použití
Object.assign(OS, { PODPORA: { lin: LIN, pat: PAT }, TYPY_PODPORY: OS.ctiLin(LIN), POPISY_VZORU: popisy }); // typy čar se do výkresu přidají, až když je někdo vybere
if (typeof module !== 'undefined') module.exports = OS;
})(typeof window !== 'undefined' ? window : globalThis);
