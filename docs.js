/* просмотр сертификата крупно: любая кнопка с data-doc="имя файла" */
(() => {
  const B = window.BASE || '', NAMES = { 'deklaraciya-eaes': 'Декларация о соответствии ЕАЭС', 'sertifikat-hassp': 'Сертификат ХАССП' };
  let dlg = null;
  document.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.doc;
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'doc-dlg'; dlg.setAttribute('data-lenis-prevent', '');
      dlg.innerHTML = '<div class="doc-bar"><a class="send" target="_blank" rel="noopener">Скачать PDF</a><button type="button" class="doc-x" aria-label="Закрыть">&times;</button></div><div class="doc-view" data-lenis-prevent tabindex="0"><img alt=""></div>';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.doc-x')) dlg.close(); });
      dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
    }
    const im = dlg.querySelector('img');
    dlg.querySelector('a').href = `${B}docs/cert/${k}.pdf`; dlg.querySelector('a').download = `${k}.pdf`;
    im.removeAttribute('data-ru-alt'); im.width = 1300; im.height = 1839; im.src = `${B}docs/cert/${k}.webp?v=1`; im.alt = NAMES[k];
    document.documentElement.style.overflow = 'hidden'; dlg.showModal(); dlg.querySelector('.doc-view').scrollTop = 0;
    dispatchEvent(new Event('doc:open'));
  }));
})();
