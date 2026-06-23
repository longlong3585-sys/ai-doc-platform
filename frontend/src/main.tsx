import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Toaster
      position="top-center"
      richColors
      closeButton
      toastOptions={{
        style: {
          fontFamily: "'Inter', system-ui, sans-serif",
          fontSize: '14px',
          borderRadius: '8px',
        },
      }}
    />
  </StrictMode>,
);
