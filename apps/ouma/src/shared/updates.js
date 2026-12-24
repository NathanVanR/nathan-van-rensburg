/* Keeps the Speelkamer up to date by itself. It looks for a new version when the app opens, whenever it comes back
   to the front, and every half hour. App.jsx decides when to load it. See also public/takeover.js. */
let ready = false, tell = () => {}, touched = false;

export function onUpdate(fn) { tell = fn; if (ready) fn(); return () => { tell = () => {}; }; }

/* Nothing has been tapped since the app opened or came back to the front. */
export const untouched = () => !touched;

export function watchForUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker, had = !!sw.controller; // no controller: a first visit, so nothing is out of date
  addEventListener('pointerdown', () => { touched = true; }, true);
  sw.addEventListener('message', e => {
    if (e.data !== 'speelkamer-new-version') return;
    e.source?.postMessage('speelkamer-will-update');
    if (had && !ready) { ready = true; tell(); }
  });
  addEventListener('load', async () => {
    try {
      const reg = await sw.register('./sw.js', { scope: './', updateViaCache: 'none' });
      const look = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        touched = false;
        look();
      });
      setInterval(look, 30 * 60e3);
    } catch { /* the games still work, but not without internet */ }
  });
}
