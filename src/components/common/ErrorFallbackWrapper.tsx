import { Suspense, lazy } from 'react';
import { BrowserRouter } from 'react-router-dom';

const ErrorFallbackLazy = lazy(() => import('./ErrorFallback'));

export function ErrorFallbackWrapper({ error, resetErrorBoundary }: { error: Error; resetErrorBoundary: () => void }) {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <ErrorFallbackLazy error={error} resetErrorBoundary={resetErrorBoundary} />
      </Suspense>
    </BrowserRouter>
  );
}
