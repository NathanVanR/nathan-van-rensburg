// Runs inside the service worker. When a new version takes over, every open page is told. Pages that know how to
// update answer, and choose their own moment. Pages from before this existed cannot answer, so they are reloaded:
// otherwise they would go on showing the old game. Their progress is saved as the page closes.
const answered = new Set();
self.addEventListener('message', (e) => { if (e.data === 'uitspan-will-update' && e.source) answered.add(e.source.id); });
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
  setTimeout(async () => {   // after activation, because a reload has to wait for it
    const open = await self.clients.matchAll({ type: 'window' }); for (const c of open) c.postMessage('uitspan-new-version');
    setTimeout(() => { for (const c of open) if (!answered.has(c.id)) c.navigate(c.url).catch(() => {}); }, 2000);
  }, 300);
});
