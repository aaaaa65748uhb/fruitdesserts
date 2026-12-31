import { api } from './api.ts';

export type PushState = 'on' | 'off' | 'blocked' | 'install' | 'insecure' | 'none';

const registration = () => navigator.serviceWorker.getRegistration();

export async function pushState(): Promise<PushState> {
  if (!isSecureContext) return 'insecure';
  // iPhones allow notifications only after the app is added to the home screen.
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !matchMedia('(display-mode: standalone)').matches) return 'install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'none';
  if (Notification.permission === 'denied') return 'blocked';
  return (await (await registration())?.pushManager.getSubscription()) ? 'on' : 'off';
}

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function enablePush(key: string) {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('הדפדפן לא קיבל הרשאה להציג התראות.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await api('POST', '/api/push', sub.toJSON());
}

export async function disablePush() {
  const sub = await (await registration())?.pushManager.getSubscription();
  if (!sub) return;
  await api('POST', '/api/push/remove', { endpoint: sub.endpoint });
  await sub.unsubscribe();
}
