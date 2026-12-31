import '@fontsource/ibm-plex-sans-hebrew/400.css';
import '@fontsource/ibm-plex-sans-hebrew/500.css';
import '@fontsource/ibm-plex-sans-hebrew/600.css';
import '@fontsource/ibm-plex-sans-hebrew/700.css';
import '@fontsource-variable/frank-ruhl-libre';
import './styles.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router';
import { api, client } from './api.ts';
import { App } from './App.tsx';
import { mustInstall, PHONE } from './edition.ts';
import { keepFresh, useWaitingVersion } from './phone/version.ts';
import { InstallGuide } from './phone/Start.tsx';
import { Toaster } from './toast.tsx';
import { applyTheme } from './ui.tsx';

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
const guide = mustInstall();
if (PHONE) {
  await useWaitingVersion();
  if (!guide) keepFresh();
  // For the browser tests, and for looking into a problem on a device.
  Object.assign(globalThis, { lessonly: api });
} else if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});
// Links work from any folder and without a server to answer them.
const Router = PHONE ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    {guide ? <InstallGuide /> : <Router><App /></Router>}
    <Toaster />
  </QueryClientProvider>,
);
