;; AutoEd – šrafy materiálů pro stavební výkresy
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
