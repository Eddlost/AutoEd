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
  document.querySelector('#naPocitaci').hidden = document.documentElement.dataset.zarizeni === 'telefon'; // kdo stránku otevřel na počítači, dostane cestu do programu
}
