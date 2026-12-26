import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './wave-loop';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* Outside App so changing screens never restarts it. Colours: --wave-* in styles.css. */}
    <wave-loop class="backdrop" look="inked" period="10" fps="12" aria-hidden="true" />
    <App />
  </React.StrictMode>,
);

// Offline app shell (public/sw.js). Production only, so the dev server never serves stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
}
