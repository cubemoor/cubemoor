// Cubemoor service worker (1.0.9): notifications of the Messenger (Web Push). No caching.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Cubemoor', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // the game is open and looked at: it shows its own toast
    if (d.tag !== 'test' && wins.some((w) => w.visibilityState === 'visible' && w.focused)) return;
    if (self.navigator.setAppBadge && d.unread) { try { await self.navigator.setAppBadge(d.unread); } catch { /* */ } }
    await self.registration.showNotification(d.title || 'Cubemoor', {
      body: d.body || '',
      tag: d.tag || 'cubemoor',
      renotify: true,
      icon: '/icon-192.png',
      badge: '/favicon-32.png',
      data: { from: d.from || 0 },
      vibrate: [80, 40, 80],
    });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const uid = (e.notification.data && e.notification.data.from) || 0;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      try { await w.focus(); w.postMessage(uid === -2 ? { t: 'news' } : { t: 'dm', uid }); return; } catch { /* */ }
    }
    await self.clients.openWindow(uid === -2 ? '/?news=1' : uid ? '/?dm=' + uid : '/');
  })());
});
