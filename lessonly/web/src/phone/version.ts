// A new version is downloaded quietly in the background and takes over the next
// time the app is opened, before anything is on the screen.
const supported = 'serviceWorker' in navigator && import.meta.env.PROD;

export async function useWaitingVersion() {
  if (!supported) return;
  const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  if (!reg?.waiting || !navigator.serviceWorker.controller) return;
  const switched = new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
  reg.waiting.postMessage('use-now');
  if (await Promise.race([switched, new Promise((r) => setTimeout(r, 2000, null))])) { location.reload(); await new Promise(() => {}); }
}

export function keepFresh() {
  if (!supported) return;
  void navigator.serviceWorker.register('./sw.js').then((reg) => {
    let checked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < 6 * 3600_000) return;
      checked = Date.now();
      void reg.update().catch(() => {});
    });
  }).catch(() => {});
}
