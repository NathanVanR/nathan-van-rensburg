// The game used to live at this address and installed an offline service worker.
// This replaces it: clear that cache, unregister, and reload so visitors see the site.
// The game is now at /liggiefeesgame/. Keep this file so old visitors get cleaned up.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // Cache names are shared across natevr.net, so only drop the ones for this path.
    await Promise.all(names.filter((n) => n.endsWith(self.registration.scope)).map((n) => caches.delete(n)));
    await self.registration.unregister();
    const pages = await self.clients.matchAll({ type: 'window' });
    pages.forEach((page) => page.navigate(page.url));
  })());
});
