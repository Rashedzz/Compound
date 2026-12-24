/* Compound service worker: network-first for the app shell so updates arrive, cache fallback for offline use */
const CACHE = 'compound-v8';
const SHELL = ['/', '/styles.css', '/core.js', '/store.js', '/ui.js', '/screens.js', '/screens2.js', '/extras.js', '/main.js', '/bizly.js', '/late.js', '/cloud.js', '/link.js', '/bld1.js', '/bld2.js', '/bld3.js', '/bld4.js', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url);
  if (u.origin === location.origin) {
    e.respondWith(fetch(r).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); return res; }).catch(() => caches.match(r).then((m) => m || caches.match('/'))));
  } else if (/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(u.hostname)) {
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); return res; })));
  }
});

/* reminders: fire notifications that are due, from the snapshot the app saved (titles only, no amounts) */
function kvOpen() { return new Promise((res, rej) => { const r = indexedDB.open('compound_notify', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
const kvGet = (db, k) => new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
const kvSet = (db, k, v) => new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; });
async function fireDueSW() {
  try {
    const db = await kvOpen(); const snap = await kvGet(db, 'snap'); if (!snap || !snap.items) return; const done = (await kvGet(db, 'done')) || {}; const now = Date.now();
    for (const it of snap.items) { if (it.fireAt <= now && now <= it.expire && !done[it.id]) { done[it.id] = now; await self.registration.showNotification(it.title, { body: it.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: it.id, data: { url: '/' } }); } }
    await kvSet(db, 'done', done);
  } catch (e) {}
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'compound-due') e.waitUntil(fireDueSW()); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { for (const c of cs) { if ('focus' in c) return c.focus(); } return self.clients.openWindow('/'); })); });

/* server push: the payload holds only reminder ids; titles come from the snapshot already on this phone */
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let ids = []; try { ids = (e.data && e.data.json().ids) || []; } catch (x) {}
    let shown = 0;
    try {
      const db = await kvOpen(); const snap = await kvGet(db, 'snap'); const done = (await kvGet(db, 'done')) || {};
      for (const it of ((snap && snap.items) || [])) { if (ids.indexOf(it.id) >= 0 && !done[it.id]) { done[it.id] = Date.now(); shown++; await self.registration.showNotification(it.title, { body: it.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: it.id, data: { url: '/' } }); } }
      await kvSet(db, 'done', done);
    } catch (x) {}
    if (!shown && ids.length) await self.registration.showNotification('Compound reminder', { body: 'Something is due. Open Compound to see it.', icon: '/icon-192.png', tag: 'compound-generic', data: { url: '/' } });
  })());
});
