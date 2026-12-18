// Plugin Architektura: zařízení, zařizovací předměty, prostupy, zeleň a doprava.
// Tvary v milimetrech, počátek = bod vložení (u věcí ke stěně střed zadní hrany).
// ['o', x, y, šířka, výška]  ['k', x, y, poloměr]  ['a', x, y, poloměr, od°, do°]  ['c', [[x, y, vydutí?]…]] čára  ['u', …] uzavřená
// Blok s rozměry: místo tvarů funkce (šířka, hloubka) → tvary a výchozí par = { s, h }. Jen { s } = kulatá věc, s je průměr.
OS.plugin({ nazev: 'Architektura', bloky: (() => {
  const N = 'Nábytek', S = 'Koupelna', K = 'Kuchyně', T = 'Prostupy a šachty', Z = 'Zeleň', D = 'Doprava';
  // Svislé řezy jsou schémata v mm. Počátek je na hotové podlaze,
  // u WC a umyvadel v líci stěny, u podélných řezů na ose předmětu.
  const misa = stojici => {
    const x = stojici ? 160 : 0, konec = stojici ? 625 : 530;
    return [
      oble(x,400,konec-x,30,12), oble(x,375,konec-x,25,9),
      cara([0,375],[konec,375],[konec-30,255,-.36],[konec-210,126],
        ...(stojici ? [[352,130],[404,0],[30,0],[45,145],[0,145]] : [[0,145]]), [0,375]),
      cara([x+72,375],[x+112,230,.38],[konec-90,238],[konec-44,375]),
      cara([x+111,235],[konec-90,235]),
      cara([x+136,207],[x+100,177],[x+65,237],[0,237]),
      cara([x+199,190],[x+96,150],[x+44,194],[0,194]),
      ...(stojici ? [
        oble(5,375,155,396,25), oble(0,771,165,24,10),
        cara([32,673],[138,673]), kruh(114,727,14)
      ] : [oble(0,940,12,150,4), cara([12,967],[22,976],[22,1054],[12,1063])])
    ];
  };
  const rezUmyvadla = h => [
    cara([0,850],[h,850],[h,804,.32],[.55*h,672],[.28*h,672],[0,725],[0,850]),
    cara([.23*h,850],[.34*h,727,.32],[.88*h,850]),
    oble(.1*h,850,.065*h,112,6), oble(.1*h,962,.32*h,18,6),
    cara([.43*h,672],[.43*h,544,-1],[.27*h,544],[.27*h,582],[0,582]),
    cara([.5*h,672],[.5*h,544,-1],[.2*h,544],[.2*h,552],[0,552])
  ];
  const spotrebic = (w,v) => [
    oble(-w/2,80,w,v-80,12), ['o',-.45*w,0,w*.9,80],
    cara([-w/2,v-115],[w/2,v-115]),kruh(w*.34,v-56,26),
    oble(-w*.39,v-80,w*.32,45,6)
  ];
  const rezDrezu = dvojity => [
    ['o',-450,860,900,40],
    ...(dvojity ? [-215,215] : [-215]).flatMap(x => [
      oble(x-188,686,376,174,42), oble(x-24,608,48,78,4),
      cara([x-170,900],[x-170,744,.35],[x-130,705],[x+130,705,.35],[x+170,744],[x+170,900])
    ]),
    cara([-16,900],[-16,1130,.5],[-215,1130],[-215,1080]),
    cara([10,900],[10,1130,.5],[-241,1130],[-241,1080],[-215,1080])
  ];
  const rezy = {
    'WC': () => misa(true),
    'WC závěsné': () => misa(false),
    'Umyvadlo': (w,h) => rezUmyvadla(h),
    'Umývátko 400': () => rezUmyvadla(250),
    'Vana': w => [
      oble(-w/2,540,w,40,12), ['o',-w*.48,0,w*.96,540],
      cara([-w*.44,580],[-w*.38,162,.35],[-w*.32,118],[w*.24,118,.3],[w*.33,188],[w*.44,580]),
      cara([-w*.34,118],[-w*.34,65],[-w*.48,65]),cara([-w*.3,118],[-w*.3,30],[-w*.48,30])
    ],
    'Sprcha': (w,h) => [
      ['o',0,0,h,75],['o',h*.96,75,h*.025,1950],
      cara([0,1090],[68,1090],[68,2070],[h*.46,2070]),
      oble(h*.35,2040,h*.22,30,8),oble(0,1030,124,60,14),kruh(80,1060,14)
    ],
    'Pračka': () => [...spotrebic(600,850),kruh(0,413,208),kruh(0,413,168)],
    'Podlahová vpusť': () => [['o',-75,-12,150,12],cara([-65,-12],[-49,-62],[49,-62],[65,-12]),['o',-25,-92,50,30]],
    'Dřez s odkapem': () => rezDrezu(false),
    'Dvojdřez': () => rezDrezu(true),
    'Varná deska': () => [oble(-290,900,580,12,4),['o',-264,842,528,58],oble(-206,912,125,6),oble(52,912,178,6)],
    'Kuchyňská linka': w => {
      const n = Math.max(1,Math.round(w/600)), a = w/n;
      return [['o',-w/2,860,w,40], ['o',-w*.48,0,w*.96,100],
        ...rada(n,i => [['o',-w/2+i*a,100,a,760],oble(-w/2+(i+.35)*a,785,a*.3,18,4)]).flat()];
    },
    'Lednice': w => [oble(-w/2,0,w,1850,25),cara([-w/2,640],[w/2,640]),
      oble(-w*.43,720,.04*w,380),oble(-w*.43,330,.04*w,250)],
    'Myčka': () => spotrebic(600,850)
  };
  const b = (sk, n, kresba, hl) => ({ sk, n, kresba, hl, rez: rezy[n] });
  const r = (sk, n, par, kresba, hl, dalsi) => ({ sk, n, par, kresba, hl, rez: rezy[n], ...dalsi });
  const stred = { stred: true }, rada = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const cara = (...body) => ['c', body], kruh = (x, y, r) => ['k', x, y, r];
  const kriz = (x, y, w, h) => [['o', x, y, w, h], cara([x, y], [x + w, y + h]), cara([x, y + h], [x + w, y])];
  // Zaoblené rohy jako skutečné čtvrtkružnice v DXF křivce.
  const oble = (x, y, w, h, pol = 30) => {
    const a = Math.min(pol, w * .49, h * .49), k = Math.SQRT2 - 1;
    return ['u', [[x+a,y], [x+w-a,y,k], [x+w,y+a], [x+w,y+h-a,k],
      [x+w-a,y+h], [x+a,y+h,k], [x,y+h-a], [x,y+a,k]]];
  };
  const polar = (r, u, k) => [r * Math.cos(u), r * Math.sin(u), k];
  const zidle = (x, y, u) => {
    const c = Math.cos(u), s = Math.sin(u);
    const q = (a, d, k) => [x + c*a - s*d, y + s*a + c*d, k];
    return [
      ['u', [q(-185,-210,.09), q(185,-210,.45), q(220,-175), q(190,115,.32),
        q(145,155,.13), q(-145,155,.32), q(-190,115), q(-220,-175,.45)]],
      ['u', [q(-208,115,-.24), q(208,115,1), q(236,150,.25), q(-236,150,1)]],
    ];
  };
  const stul = (w, h) => {
    const n = Math.max(1, Math.round(w / 700));
    return [oble(-w/2,-h/2,w,h,50), ...rada(n, i => {
      const x = w * ((i + .5)/n - .5);
      return [...zidle(x, h/2+242, 0), ...zidle(x, -h/2-242, Math.PI)];
    }).flat()];
  };
  const kulaty = s => {
    const n = Math.max(2, Math.min(12, Math.round(s / 300)));
    return [kruh(0,0,s/2), ...rada(n, i => {
      const u = i * Math.PI * 2 / n;
      return zidle(...polar(s/2+242,u).slice(0,2), u-Math.PI/2);
    }).flat()];
  };
  const postel = (w, h) => {
    const n = w > 1200 ? 2 : 1, a = w/n;
    return [oble(-w/2,-h,w,h,60), oble(-w*.48,-h*.98,w*.96,h*.94,75),
      ...rada(n, i => oble(-w/2+a*(i+.1),-h*.26,a*.8,h*.19,85)),
      cara([-w*.48,-h*.31],[w*.32,-h*.31],[w*.48,-h*.46]),
      cara([-w*.48,-h*.37],[w*.26,-h*.37],[w*.32,-h*.31]),
      cara([w*.26,-h*.37],[w*.48,-h*.46])];
  };
  const gauc = (w,h) => {
    const n = Math.max(1,Math.round(w/760)), a = w*.82/n;
    return [oble(-w/2,-h,w,h,100), ...[-.49,.42].map(x => oble(x*w,-h*.97,w*.07,h*.74,65)),
      ...rada(n,i => {
        const x = -w*.41 + i*a;
        return [oble(x,-h*.97,a*.99,h*.71,65), oble(x,-h*.25,a*.99,h*.22,80)];
      }).flat()];
  };
  const skrinka = (w,h,dvere) => {
    const n = Math.max(1,Math.round(w/550)), a = w/n;
    return [['o',-w/2,-h,w,h], cara([-w/2,-h*.9],[w/2,-h*.9]),
      ...rada(n,i => {
        const x = -w/2+i*a;
        return [cara([x+.35*a,-h*.96],[x+.65*a,-h*.96]),
          ...(i ? [cara([x,-h],[x,0])] : []),
          ...(dvere ? [cara([x,0],[x+a/2,-h*.9],[x+a,0])] : [])];
      }).flat()];
  };
  const umyvadlo = (w,h) => {
    const a = Math.min(w,h);
    return [oble(-w/2,-h,w,h,.14*a), oble(-w*.43,-h*.91,w*.86,h*.68,.25*a),
      kruh(0,-h*.49,a*.045), kruh(0,-h*.12,a*.055), oble(-.028*a,-.35*h,.056*a,.18*h)];
  };
  const wc = (h,nadrz) => {
    const y = nadrz ? -160 : 0;
    return [...(nadrz ? [oble(-190,y,380,160), kruh(0,-80,24)] : []),
      oble(-180,y-h,360,h,165), oble(-145,y-h+35,290,h-140,140),
      oble(-102,y-h+82,204,h-235,100), cara([-122,y-60],[122,y-60])];
  };
  const drez = x => [oble(x-190,-510,380,360,54), oble(x-165,-485,330,310,40), kruh(x,-285,28)];
  const deska = [oble(-290,-560,580,510,20), ...[-140,140].flatMap(x => [-430,-180].flatMap(y => {
    const r = (x<0) === (y < -300) ? 76 : 96;
    return [kruh(x,y,r), kruh(x,y,r*.79)];
  })), ...rada(4,i => kruh(0,-235-i*48,13))];
  // Nepravidelná koruna je deterministická i při opětovném vložení.
  const koruna = (r,n,f) => ['u',rada(n,i => {
    const u = 2*Math.PI*i/n+f;
    return polar(r*(.89+.065*Math.sin(5*u+f)+.04*Math.sin(9*u)),u,.32+.1*Math.cos(i*7));
  })];
  const strom = s => [koruna(s/2,23,0), kruh(0,0,s*.035), ...rada(7,i => {
    const u = i*2*Math.PI/7, r = s*(.28+.055*Math.sin(i*3.6));
    return [cara(polar(s*.035,u), polar(.58*r,u+.15), polar(r,u)), cara(polar(.58*r,u+.15), polar(.84*r,u+.43))];
  }).flat()];
  // Zatímco růžice má úzké listy, větší pokojovka má i řapíky a žilnatinu.
  const pokojova = s => [kruh(0,0,.24*s), kruh(0,0,.21*s), ...rada(8,i => {
    const u = i*Math.PI/4 + .11*Math.sin(i*3), r = s*(.42+.08*Math.cos(i*4));
    const bod = (d,a,k) => polar(r*d,u+a,k);
    return [cara([0,0],bod(.34,.08),bod(.85,0)),
      ['u',[bod(.34,.08,.28),bod(.61,-.22,.13),bod(1,-.04,.17),bod(.63,.31,.25)]]];
  }).flat()];
  const kvetina = (s,n) => [kruh(0,0,s*.31), ...rada(n,i => {
    const u = i*2*Math.PI/n, r = s*(.425+.075*Math.cos(i*4));
    return ['u',[polar(.03*s,u,.16),polar(r,u,.19)]];
  }),kruh(0,0,s*.03)];
  return [
    r(N,'Stůl',{s:1600,h:900},stul,undefined,stred),
    r(N,'Stůl kulatý',{s:1200},kulaty), b(N,'Židle',zidle(0,0,0)),
    r(N,'Pracovní stůl',{s:1400,h:700},(w,h) => [oble(-w/2,-h,w,h), ...zidle(0,-h-242,Math.PI),
      oble(-.2*w,-.24*h,.4*w,.08*h), oble(-.13*w,-.63*h,.26*w,.2*h,12), oble(.17*w,-.6*h,.05*w,.14*h)]),
    r(N,'Gauč',{s:2200,h:900},gauc), b(N,'Křeslo',gauc(900,900)), r(N,'Postel',{s:1800,h:2000},postel),
    r(N,'Jednolůžko',{s:900,h:2000},postel),
    r(N,'Skříň',{s:1200,h:600},(w,h) => skrinka(w,h,true)), r(N,'Komoda',{s:1200,h:450},skrinka),
    r(N,'Konferenční stolek',{s:1100,h:550},(w,h) => [oble(-w/2,-h/2,w,h,105),oble(-.47*w,-.44*h,.94*w,.88*h,90)],undefined,stred),
    b(N,'Barová stolička',[kruh(0,0,190),kruh(0,0,160),['a',0,0,230,220,320]]),
    b(N,'Noční stolek',skrinka(480,400)),
    b(S,'WC',wc(465,true),'ZTI'), b(S,'WC závěsné',wc(530,false),'ZTI'),
    r(S,'Umyvadlo',{s:600,h:450},umyvadlo,'ZTI'), b(S,'Umývátko 400',umyvadlo(400,250),'ZTI'),
    r(S,'Vana',{s:1700,h:750},(w,h) => [oble(-w/2,-h,w,h),oble(-w*.46,-h*.91,w*.92,h*.82,h*.34),
      oble(-w*.42,-h*.84,w*.84,h*.68,h*.3),kruh(-w*.32,-h/2,Math.min(w,h)*.04)],'ZTI'),
    r(S,'Sprcha',{s:900,h:900},(w,h) => [oble(-w/2,-h,w,h),oble(-w*.46,-h*.96,w*.92,h*.92,60),
      kruh(0,-h*.5,Math.min(w,h)*.05), ...[-1,1].flatMap(i => [-1,1].map(j =>
        cara([i*.43*w,(-.5+j*.43)*h],[i*.05*w,(-.5+j*.05)*h])))],'ZTI'),
    b(S,'Pračka',[oble(-300,-600,600,600),kruh(0,-255,203),kruh(0,-255,170),
      cara([-300,-510],[300,-510]), oble(-250,-577,180,46,8), kruh(180,-555,28)],'ZTI'),
    b(S,'Podlahová vpusť',[oble(-75,-75,150,150,10),kruh(0,0,56), ...rada(5,i => {
      const x = i*18-36, y = Math.sqrt(48**2-x*x); return cara([x,y],[x,-y]);
    })],'ZTI'),
    b(K,'Dřez s odkapem',[oble(-450,-550,900,450), ...drez(-215),
      ...rada(6,i => oble(25+i*70,-490,25,330,12)),kruh(-215,-125,18)],'ZTI'),
    b(K,'Dvojdřez',[oble(-450,-550,900,450),...drez(-212),...drez(212),kruh(0,-150,22)],'ZTI'),
    b(K,'Varná deska',deska),
    r(K,'Kuchyňská linka',{s:2400,h:600},skrinka),
    r(K,'Lednice',{s:600,h:650},(w,h) => [oble(-w/2,-h,w,h),cara([-w/2,-h*.89],[w/2,-h*.89]),
      cara([-w/2,0],[w/2,-h*.89]),oble(-w*.39,-h*.97,w*.26,h*.04,8)]),
    b(K,'Myčka',[...skrinka(600,600), ...rada(4,i => kruh(125+i*35,-570,9))],'ZTI'),
    r(T, 'Stoupačka DN', { s: 110 }, s => [['k', 0, 0, s / 2], ['k', 0, 0, s / 2 + 30]], 'ZTI'), r(T, 'Prostup', { s: 300, h: 300 }, (w, h) => kriz(-w / 2, -h / 2, w, h), 'Prostupy', stred), r(T, 'Prostup kruhový', { s: 200 }, s => { const a = s / 2 * Math.SQRT1_2; return [['k', 0, 0, s / 2], ['c', [[-a, -a], [a, a]]], ['c', [[-a, a], [a, -a]]]]; }, 'Prostupy'), r(T, 'Šachta', { s: 900, h: 600 }, (w, h) => [['o', -w / 2, -h / 2, w, h], ['c', [[-w / 2, h / 2], [-w / 2 + w * .3, h / 2 - h * .3], [w / 2, -h / 2]]]], 'Prostupy', stred), b(T, 'Komín', [['o', -200, -200, 400, 400], ['k', 0, 0, 100]], 'Prostupy'),
    r(Z,'Strom',{s:4000},strom,'Okolí'),
    r(Z,'Keř',{s:1200},s => [koruna(s/2,14,0),koruna(.29*s,10,.4),kruh(0,0,s*.05)],'Okolí'),
    b(Z,'Květina',kvetina(540,10),'Vybavení'),
    r(Z,'Pokojová rostlina',{s:850},pokojova,'Vybavení'),
    r(Z,'Jehličnan',{s:3200},s => [['u',rada(36,i => polar(s*(i%2 ? .29 : .47+.03*Math.sin(i)),i*Math.PI/18,-.12))],kruh(0,0,.045*s)],'Okolí'),
    r(Z,'Truhlík',{s:1200,h:360},(w,h) => {
      const n = Math.max(1,Math.round(w/h)), a = w/n;
      return [oble(-w/2,-h,w,h), ...rada(n,i => {
        const x = (i+.5)*a-w/2;
        return [kruh(x,-h/2,.055*h), ...rada(8,j => ['u', [.05,.44].map(r => {
          const [dx,dy] = polar(r*Math.min(a,h),j*Math.PI/4); return [x+dx,dy-h/2,.23];
        })])];
      }).flat()];
    },'Vybavení'),
    r(D, 'Parkovací stání', { s: 2500, h: 5000 }, (w, h) => [['o', -w / 2, 0, w, h]], 'Okolí', { vpred: true }), b(D, 'Stání ZTP', [['o', -1750, 0, 3500, 5000], ['k', 0, 2300, 420], ['k', 130, 3000, 110], ['c', [[60, 2850], [0, 2400], [380, 2400], [560, 2050]]]], 'Okolí'), b(D, 'Auto', [['u', [[-900, -2000, 0], [-700, -2250, .25], [700, -2250], [900, -2000], [900, 2000], [700, 2250, .25], [-700, 2250], [-900, 2000]]], ['u', [[-720, 900], [-600, 350], [600, 350], [720, 900]]], ['u', [[-700, -1500], [-600, -1150], [600, -1150], [700, -1500]]]], 'Okolí'), b(D, 'Severka', [['k', 0, 0, 500], ['u', [[0, 500], [-170, -460], [0, -330], [170, -460]]], ['c', [[0, 500], [0, -330]]], ['c', [[-70, 580], [-70, 780], [70, 580], [70, 780]]]], 'Popis'),
  ];
})() });
