import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from 'react-error-boundary';
import App from './App.tsx';
import { queryClient } from './lib/queryClient';
import './index.css';

// Only enable React Query DevTools in development
const isDevelopment = Boolean(import.meta?.env?.DEV);

const ReactQueryDevtoolsLazy = isDevelopment
  ? lazy(() =>
    import('@tanstack/react-query-devtools').then((m) => ({
      default: m.ReactQueryDevtools,
    }))
  )
  : null;

import { ErrorFallbackWrapper } from './components/common/ErrorFallbackWrapper.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary
      FallbackComponent={ErrorFallbackWrapper}
      onError={(error) => {
        // Log to console — Sentry or monitoring service can be wired here
        console.error('[StudyNest Crash]', error);
      }}
    >
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
        {isDevelopment && ReactQueryDevtoolsLazy ? (
          <Suspense fallback={null}>
            <ReactQueryDevtoolsLazy initialIsOpen={false} />
          </Suspense>
        ) : null}
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>
);
