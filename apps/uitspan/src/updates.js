// Keeps the game up to date. Looks for a new version when the game opens, whenever it comes back to the front, and every half hour.
let ready = false, tell = () => {};
export const VERSION = __VERSION__;
export function onUpdate(fn) { tell = fn; if (ready) fn(); return () => { tell = () => {}; }; }

export function watchForUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker, had = !!sw.controller;   // no controller: this is the first visit, so nothing is out of date
  sw.addEventListener('message', (e) => { if (e.data !== 'uitspan-new-version') return; e.source?.postMessage('uitspan-will-update'); if (had && !ready) { ready = true; tell(); } });
  addEventListener('load', async () => {
    try {
      const reg = await sw.register('./sw.js', { scope: './', updateViaCache: 'none' }), look = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') look(); }); setInterval(look, 30 * 60e3);
    } catch { /* the game still works, but not without internet */ }
  });
}
