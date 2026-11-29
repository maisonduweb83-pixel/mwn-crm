import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initMonitoring } from './lib/monitoring';
import { migrateLegacyStorage } from './lib/storage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './state/AuthContext';
import { BrandingProvider } from './state/BrandingContext';

initMonitoring();
migrateLegacyStorage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrandingProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </BrandingProvider>
    </AuthProvider>
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
