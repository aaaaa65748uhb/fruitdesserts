/** The phone edition runs and keeps everything on the device itself, with no
 *  server and no account. It is the same app, built with `--mode phone`. */
export const PHONE = import.meta.env.MODE === 'phone';

export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isInstalled = () => (navigator as any).standalone === true || matchMedia('(display-mode: standalone)').matches;

/** An iPhone keeps the data of an app on the home screen apart from Safari, and
 *  may clear Safari's. So there the app has to be on the home screen first. */
export const mustInstall = () => PHONE && isApple() && !isInstalled();
