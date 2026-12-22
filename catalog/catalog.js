/* каталог: фильтр по формату, выбор формата на странице продукта, RU/EN */
(() => {
  const $ = id => document.getElementById(id), EN = window.EN || {};
  let lang = 'ru'; try { lang = localStorage.getItem('lang') === 'en' ? 'en' : 'ru'; } catch (e) {}
  const store = l => { try { localStorage.setItem('lang', l); } catch (e) {} };
  const tr = s => {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), k = m[2].replace(/\u00a0/g, ' ');
    let t = EN[k];
    if (t == null && /^\d+-\d+ мм$/.test(k)) t = k.replace('мм', 'mm');
    if (t == null && /, 100 %$/.test(k)) t = (EN[k.slice(0, -7)] || k.slice(0, -7)) + ', 100 %';
    if (t == null && /, сублимированная$/.test(k)) t = 'Freeze-dried ' + (EN[k.split(',')[0]] || '').toLowerCase();
    if (t == null && /^PDF, \d+ КБ$/.test(k)) t = k.replace('КБ', 'KB');
    if (t == null && /^[\d, или]+ кг$/.test(k)) t = k.replace('или', 'or').replace('кг', 'kg');
    let c; if (t == null && (c = k.match(/^([^,]+), (.+)$/)) && EN[c[1]]) t = EN[c[1]] + ', ' + tr(c[2]);
    if (t == null && (c = k.match(/^около (\d+) кг свежего сырья$/))) t = `about ${c[1]} kg of fresh fruit`;
    if (t == null && (c = k.match(/^(.+) сублимационной сушки: форматы и спецификации - ТТ-Фудпак$/))) t = `Freeze-dried ${(EN[c[1]] || c[1]).toLowerCase()}: formats and specifications - TT-Foodpack`;
    return t == null ? s : m[1] + t.replace(/ (%|kg|°C|mm)/g, '\u00a0$1') + m[3];
  };
  const ru = new WeakMap(), title = document.title, ATTR = ['aria-label', 'alt'];
  function paint() {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      if (!/\S/.test(n.data) || n.parentElement.closest('script')) continue;
      if (!ru.has(n)) { if (!/[а-яё]/i.test(n.data)) continue; ru.set(n, n.data); }
      const t = lang === 'en' ? tr(ru.get(n)) : ru.get(n); if (n.data !== t) n.data = t;
    }
    document.querySelectorAll('[aria-label],[alt]').forEach(e => ATTR.forEach(a => {
      if (!e.getAttribute(a) || e.id === 'langBtn') return; const k = a === 'alt' ? 'ruAlt' : 'ruLabel';
      if (!(k in e.dataset)) e.dataset[k] = e.getAttribute(a);
      e.setAttribute(a, lang === 'en' ? tr(e.dataset[k]) : e.dataset[k]);
    }));
    document.querySelectorAll('td[data-l]').forEach(e => { e.dataset.ru = e.dataset.ru || e.dataset.l; e.dataset.l = lang === 'en' ? tr(e.dataset.ru) : e.dataset.ru; });
    document.documentElement.lang = lang; document.title = lang === 'en' ? tr(title) : title;
    btn.classList.toggle('en', lang === 'en'); btn.setAttribute('aria-checked', lang === 'en'); btn.setAttribute('aria-label', lang === 'en' ? 'Русская версия' : 'English version');
  }
  const put = (el, s) => { el.textContent = s; };   /* новый текстовый узел: paint() переведёт его сам */
  const btn = $('langBtn');
  btn.addEventListener('click', () => { lang = lang === 'en' ? 'ru' : 'en'; store(lang); paint(); });
  addEventListener('doc:open', paint);
  document.querySelectorAll('.nav nav a').forEach(a => { if (/catalog\/$/.test(a.getAttribute('href'))) a.setAttribute('aria-current', 'page'); });

  /* список: фильтр остаётся в адресе, поэтому «назад» возвращает к тому же выбору */
  const filter = $('filter');
  if (filter) {
    const set = k => {
      filter.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
      document.querySelectorAll('#cards li').forEach(l => { l.hidden = !!k && !l.dataset.kinds.split(' ').includes(k); const a = l.firstElementChild; a.href = a.getAttribute('href').split('#')[0] + (k ? '#' + k : ''); });
    };
    filter.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, go = () => set(k);
      history.replaceState(null, '', k ? '#' + k : location.pathname);
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.startViewTransition(go); else go();
    });
    const h = location.hash.slice(1); if (filter.querySelector(`[data-k="${CSS.escape(h)}"]`)) set(h);
  }

  /* продукт: формат меняет спецификацию и заявку на образец */
  const data = $('data');
  if (data) {
    const { key, forms } = JSON.parse(data.textContent), tabs = [...$('forms').children], pdf = $('getPdf'), ask = $('ask');
    /* у каждого формата, кроме «целой», своя картинка: качаем их заранее, меняем только когда новая готова */
    const box = document.querySelector('.vimg'), first = box.querySelector('.own'), whole = box.querySelector('.fly'); let cur = 0;
    const own = forms.map((f, i) => { if (!f.img) return null; if (!i && first) return first; const m = new Image(); m.className = 'own float' + (f.wide ? ' wide' : ''); m.alt = `${document.querySelector('.p-hero h1').textContent}, сублимированная`; m.decoding = 'async'; box.appendChild(m); return m; });
    const face = () => { const m = own[cur]; if (m && !m.src) m.src = forms[cur].img; if (m && !(m.complete && m.naturalWidth)) { m.onload = face; return; } own.forEach(o => o && o.classList.toggle('on', o === m)); box.classList.toggle('alt', !!m); };
    const ahead = () => own.forEach((m, i) => { if (m && !m.src) m.src = forms[i].img; });
    if (document.readyState === 'complete') ahead(); else addEventListener('load', ahead);
    const pick = i => {
      const f = forms[i], rfq = `../../?p=${key}&f=${f.kind}#contact`;
      tabs.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
      pdf.href = f.pdf || rfq; ask.href = rfq;
      if (f.pdf) { pdf.target = '_blank'; pdf.rel = 'noopener'; } else pdf.removeAttribute('target');
      put($('getT'), f.pdf ? 'Спецификация PDF' : 'Запросить спецификацию');
      cur = i; face();
      put($('box'), f.box);
      put($('note'), f.pdf ? `PDF, ${f.kb} КБ` : 'Пришлём спецификацию на этот формат по запросу');
      paint();
    };
    tabs.forEach((b, i) => b.addEventListener('click', () => { pick(i); history.replaceState(null, '', '#' + forms[i].slug); }));
    const h = location.hash.slice(1), at = forms.findIndex(f => f.slug === h || f.kind === h); if (at > 0) pick(at);
    if (whole && window.Spin) { Spin.el.classList.add('float'); Spin.show(key, null); }
    if (whole) whole.classList.add('float');
  }
  paint();
})();
