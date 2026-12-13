import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
// The DOM build, which makes the `flushSync` navigation option work (useSearchInUrl).
import { RouterProvider } from 'react-router/dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import App from './App.tsx';
import { AuthProvider } from './auth/AuthProvider';
import { initI18n } from './i18n/i18n';
import { createQueryClient } from './queryClient';
import { ThemePreferenceProvider } from './theme/ThemePreferenceProvider';

registerSW();

const queryClient = createQueryClient();

// The texts are bundled, so this resolves at once; the first render already has them.
await initI18n();

// A data router, so pages can block navigation (useBlocker); App keeps its own <Routes>.
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <AuthProvider>
        <App />
      </AuthProvider>
    ),
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemePreferenceProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemePreferenceProvider>
  </StrictMode>,
);
