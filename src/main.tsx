// We load self-hosted AURA fonts (Space Grotesk & Inter), Czech-first i18n, and mount BARFiq cleanly.
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import './styles/tokens.css';
import './i18n';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';

// Register Workbox service worker in prompt mode so unsaved forms are never interrupted unexpectedly.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: false });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
