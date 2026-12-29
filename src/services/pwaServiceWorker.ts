import {useEffect, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';

interface ServiceWorkerUpdateState {
  needRefresh: boolean;
  offlineReady: boolean;
}

let initialized = false;
let needRefresh = false;
let offlineReady = false;
let updateServiceWorkerFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

/**
 * Single service-worker registration path for the whole app.
 * Keeping registerType 'prompt' means updates wait for the banner action.
 */
export function initServiceWorker(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  if (!('serviceWorker' in navigator)) return;

  updateServiceWorkerFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true;
      notifyListeners();
    },
    onOfflineReady() {
      offlineReady = true;
      notifyListeners();
    },
  });
}

export function useServiceWorkerUpdate(): ServiceWorkerUpdateState & {
  updateServiceWorker: (reloadPage?: boolean) => Promise<void>;
  dismissNeedRefresh: () => void;
} {
  const [state, setState] = useState<ServiceWorkerUpdateState>({
    needRefresh,
    offlineReady,
  });

  useEffect(() => {
    initServiceWorker();
    const sync = () => setState({needRefresh, offlineReady});
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return {
    ...state,
    updateServiceWorker: async (reloadPage = true) => {
      await updateServiceWorkerFn?.(reloadPage);
    },
    dismissNeedRefresh: () => {
      needRefresh = false;
      notifyListeners();
    },
  };
}
