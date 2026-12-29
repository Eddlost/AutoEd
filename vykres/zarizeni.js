// Pozná telefon a tablet podle dotyku a velikosti obrazovky. Nic neukládá a nikam neposílá.
// Načítá se jako první. Telefon pošle na lehkou stránku telefon.html a kreslicí program se na něm vůbec nespustí.
(function () {
'use strict';
// iPad se hlásí jako Mac. Mac ale dotykovou obrazovku nemá, takže Mac s dotykem je iPad.
// hruby = hlavní ovládání je prst. Notebook s dotykovou obrazovkou má hlavní myš, zůstane počítačem.
// Bere se kratší strana celé obrazovky, ne okna: iPad s rozdělenou obrazovkou by jinak vypadal jako telefon a otočení telefonu nic nezmění.
const druhZarizeni = ({ dotyku = 0, hruby = false, mac = false, sirka = 0, vyska = 0 }) => !(hruby || mac && dotyku > 1) ? 'pocitac' : Math.min(sirka, vyska) < 600 ? 'telefon' : 'tablet';
if (typeof module !== 'undefined') { module.exports = { druhZarizeni }; return; }
// Na kořeni stránky, ne v OS: jádro si OS při načtení založí znovu
const druh = document.documentElement.dataset.zarizeni = druhZarizeni({ dotyku: navigator.maxTouchPoints || 0, hruby: matchMedia('(pointer:coarse)').matches, mac: /Mac/.test(navigator.platform || ''), sirka: screen.width, vyska: screen.height });
if (druh === 'telefon' && !document.documentElement.hasAttribute('data-telefon')) { window.stop(); location.replace('telefon.html'); } // stop: skripty níž se už nespustí, i když je prohlížeč stihl stáhnout
})();
