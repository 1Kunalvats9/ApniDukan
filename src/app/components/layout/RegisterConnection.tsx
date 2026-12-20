'use client';

import { useEffect, useState } from 'react';
import { WifiOff, HardDrive } from 'lucide-react';

export default function RegisterConnection() {
  const [offline, setOffline] = useState(false);
  const [cache, setCache] = useState<'loading'|'ready'|'unavailable'>('loading');
  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    online();
    window.addEventListener('online', online);
    window.addEventListener('offline', online);
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/register-worker.js', { type:'module', updateViaCache:'none' })
        .then(registration => {
          const installing = registration.installing;
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'redundant' && !registration.active) setCache('unavailable');
          });
          return navigator.serviceWorker.ready;
        })
        .then(() => setCache('ready'))
        .catch(() => setCache('unavailable'));
    } else setCache('unavailable');

    // Offline document navigation uses the installed page, avoiding a server
    // component request. Browser storage remains the source of shop records.
    const navigate = (event: MouseEvent) => {
      if (navigator.onLine || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.altKey || event.shiftKey || !(event.target instanceof Element)) return;
      const link = event.target.closest('a');
      if (!link || link.origin !== location.origin || !link.pathname.startsWith('/portal/') ||
        !navigator.serviceWorker?.controller) return;
      event.preventDefault();
      event.stopPropagation();
      window.location.assign(link.href);
    };
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', online);
      document.removeEventListener('click', navigate, true);
    };
  }, []);
  return <span role="status" className="connection" data-offline={offline}>
    {offline ? <WifiOff size={17}/> : <HardDrive size={17}/>}
    {offline ? 'Offline · saving here' : cache === 'ready' ? 'Offline ready' : 'Saved on device'}
  </span>;
}
