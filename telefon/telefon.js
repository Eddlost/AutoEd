// Uvítací stránka pro telefon: pošle člověku odkaz na AutoEd, ať ho otevře u počítače. Sama nic neodesílá.
'use strict';
{
  const odkaz = new URL('./', location.href).href.split(/[?#]/)[0], stav = document.querySelector('#odkazStav');
  document.querySelector('#poslatOdkaz').onclick = async () => { // nabídka sdílení telefonu; kde chybí, tam prázdný e-mail s odkazem
    if (!navigator.share) { location.href = 'mailto:?subject=' + encodeURIComponent('AutoEd na počítač') + '&body=' + encodeURIComponent(odkaz); return; }
    try { await navigator.share({ title: 'AutoEd', url: odkaz }); }
    catch (e) { if (e.name === 'AbortError') return; try { await navigator.clipboard.writeText(odkaz); stav.textContent = 'Odkaz je zkopírovaný. Vlož ho třeba do zprávy sobě.'; } catch { stav.textContent = 'Odkaz si opiš: ' + odkaz; } }
  };
  document.querySelector('#napsat').onclick = () => OS.hlaseni.otevri();
  const telefon = document.documentElement.dataset.zarizeni === 'telefon';
  if (telefon) { // video má 5 MB, proto ho stránka vloží až na telefonu; počítač a tablet mají jen obrázek
    const ram = document.querySelector('figure'), pust = () => {
      const v = document.createElement('video'); v.muted = v.autoplay = v.playsInline = v.controls = true; v.poster = 'telefon/ukazka.jpg'; v.setAttribute('muted', ''); v.setAttribute('aria-label', 'Ukázka kreslení půdorysu v AutoEd, bez zvuku');
      v.onerror = () => v.remove(); v.src = 'telefon/ukazka.mp4'; ram.append(v); // když video nejde přehrát, zůstane obrázek pod ním
    };
    if ((navigator.connection || {}).saveData || matchMedia('(prefers-reduced-motion: reduce)').matches) { // kdo šetří data nebo nechce pohyb, pustí si ho sám; preload="none" nestačí, některé prohlížeče stahují i tak
      const b = document.createElement('button'); b.id = 'pustit'; b.type = 'button'; b.textContent = 'Pustit ukázku (5 MB)'; b.onclick = () => { b.remove(); pust(); }; ram.append(b);
    } else pust();
  }
  document.querySelector('#naPocitaci').hidden = telefon; // kdo stránku otevřel na počítači, dostane cestu do programu
}
