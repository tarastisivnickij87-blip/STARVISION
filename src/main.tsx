import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseProvider } from './lib/FirebaseContext';
import { I18nProvider } from './lib/i18n';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <I18nProvider>
      <FirebaseProvider>
        <App />
      </FirebaseProvider>
    </I18nProvider>
  </ErrorBoundary>
);
