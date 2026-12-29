import {useEffect, useState, useSyncExternalStore} from 'react';
import {
  initPWAInstallStore,
  pwaInstallStore,
  type PWAInstallResult,
  type PWAInstallSnapshot,
} from '../services/pwaInstallStore';

export type {
  BeforeInstallPromptEvent,
  PWAInstallOutcome,
  PWAInstallResult,
  PWAInstallSnapshot,
} from '../services/pwaInstallStore';

export function usePWAInstall(): PWAInstallSnapshot & {
  install: () => Promise<PWAInstallResult>;
} {
  const snapshot = useSyncExternalStore(
    pwaInstallStore.subscribe,
    pwaInstallStore.getSnapshot,
    pwaInstallStore.getServerSnapshot,
  );

  return {
    ...snapshot,
    install: pwaInstallStore.install,
  };
}

export {initPWAInstallStore};

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}
