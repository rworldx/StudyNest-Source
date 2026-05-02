import { useEffect } from 'react';

export const useSmartPreloader = () => {
  useEffect(() => {
    const routes = ['/dashboard', '/profile', '/messages', '/bookmarks'];
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback || ((cb: () => void) => setTimeout(cb, 500));

    const cleanups: Array<() => void> = [];
    idle(() => {
      routes.forEach((route) => {
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = route;
        document.head.appendChild(link);
        cleanups.push(() => {
          try { document.head.removeChild(link); } catch {
            // ignore
          }
        });
      });

      // Preconnect likely origins (e.g., API and image CDN) if envs exist
      const apiUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
      const cdnUrl = import.meta.env.VITE_CDN_BASE_URL as string | undefined;
      [apiUrl, cdnUrl].filter(Boolean).forEach((url) => {
        try {
          const u = new URL(url as string);
          const pre = document.createElement('link');
          pre.rel = 'preconnect';
          pre.href = `${u.protocol}//${u.host}`;
          pre.crossOrigin = '';
          document.head.appendChild(pre);
          cleanups.push(() => {
            try { document.head.removeChild(pre); } catch {
              // ignore
            }
          });
        } catch {
          // Ignore invalid URL or preconnect failures
        }
      });
    });

    return () => { cleanups.forEach((fn) => fn()); };
  }, []);
};

export default useSmartPreloader;


