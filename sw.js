/* Кеш для повторных заходов. Хранит только файлы с номером версии (?v=) и библиотеки со шрифтами:
   сменился номер - берётся новый файл, старый удаляется. Сама страница и видео первого экрана сюда не попадают */
const C = 'ttf-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('ttf-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || r.mode === 'navigate' || r.headers.has('range') || r.destination === 'video' || !u.href.startsWith(self.registration.scope)) return;
  if (!/^\?v=\d+$/.test(u.search) && !/\/(vendor|fonts)\//.test(u.pathname)) return;
  e.respondWith(caches.open(C).then(c => c.match(r.url).then(hit => hit || fetch(r).then(a => {
    if (a.status === 200) { const b = a.clone(); e.waitUntil(c.delete(r.url, { ignoreSearch: true }).then(() => c.put(r.url, b)).catch(() => {})); }
    return a;
  }))));
});
