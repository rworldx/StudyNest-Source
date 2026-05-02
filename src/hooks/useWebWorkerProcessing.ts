import { useEffect, useRef } from 'react';

export const useWebWorkerProcessing = () => {
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/dataProcessor.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    // pre-warm
    worker.postMessage({ type: 'warmup' });
    return () => {
      try { worker.terminate(); } catch {
        // Ignore termination errors
      }
      workerRef.current = null;
    };
  }, []);

  const processData = (data: unknown): Promise<unknown> => {
    return new Promise((resolve) => {
      const worker = workerRef.current;
      if (!worker) return resolve(data);
      const handler = (e: MessageEvent) => {
        if (e.data?.type === 'done') {
          worker.removeEventListener('message', handler);
          resolve(e.data.payload);
        }
      };
      worker.addEventListener('message', handler);
      worker.postMessage({ type: 'process', data });
    });
  };

  return { processData };
};

export default useWebWorkerProcessing;


