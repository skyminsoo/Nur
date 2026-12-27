/* Noor Online · 기도 알림을 받는 작은 일꾼 (게임을 닫아 두어도 동작) */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Noor Online', {
    body: d.body || '', tag: d.tag || 'noor-prayer', renotify: true, dir: d.dir || 'auto', lang: d.lang || '', timestamp: d.at || Date.now(),
    icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', vibrate: [300, 150, 300, 150, 500]
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { for (const c of l) if ('focus' in c) return c.focus(); return self.clients.openWindow('/') }));
});
