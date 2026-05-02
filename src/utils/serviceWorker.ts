export const registerSW = () => {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
           
          console.log('SW registered:', registration.scope);
          setInterval(() => {
            try { 
              registration.update(); 
            } catch {
              // Ignore background update errors
            }
          }, 30000);
        })
        .catch((err) => {
           
          console.log('SW registration failed:', err);
        });
    });
  }
};


