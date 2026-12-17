import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import WeddingApp from './WeddingApp.tsx';
import { WeddingErrorBoundary } from './components/WeddingErrorBoundary.tsx';
import './index.css';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateSW(true);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WeddingErrorBoundary>
      <WeddingApp />
    </WeddingErrorBoundary>
  </StrictMode>
);

