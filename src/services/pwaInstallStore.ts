export type PWAInstallOutcome = 'accepted' | 'dismissed' | 'error' | 'unconfirmed';
export type PWAInstallResult = 'accepted' | 'dismissed' | 'unavailable' | 'error';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice?: Promise<{outcome: 'accepted' | 'dismissed'; platform?: string}>;
}

export interface PWAInstallSnapshot {
  isInstallable: boolean;
  isInstalled: boolean;
  isInstalling: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  lastOutcome: PWAInstallOutcome | null;
}

export interface PWAInstallMediaQueryListLike {
  matches: boolean;
  addEventListener?: (
    type: 'change',
    listener: (event: {matches: boolean}) => void,
  ) => void;
  removeEventListener?: (
    type: 'change',
    listener: (event: {matches: boolean}) => void,
  ) => void;
  addListener?: (listener: (event: {matches: boolean}) => void) => void;
  removeListener?: (listener: (event: {matches: boolean}) => void) => void;
}

export interface PWAInstallWindowLike {
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  removeEventListener: (type: string, listener: (event: Event) => void) => void;
  matchMedia?: (query: string) => PWAInstallMediaQueryListLike | null;
  navigator?: {
    userAgent?: string;
    standalone?: boolean;
    platform?: string;
    maxTouchPoints?: number;
  };
}

export interface PWAInstallStoreOptions {
  confirmTimeoutMs?: number;
  setTimer?: (callback: () => void, delayMs: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

const INITIAL_SNAPSHOT: PWAInstallSnapshot = {
  isInstallable: false,
  isInstalled: false,
  isInstalling: false,
  isIOS: false,
  isAndroid: false,
  isStandalone: false,
  lastOutcome: null,
};

function getBrowserWindow(): PWAInstallWindowLike | null {
  if (typeof window === 'undefined') return null;
  return window as unknown as PWAInstallWindowLike;
}

/**
 * Module-level singleton store for PWA installation state.
 *
 * It listens for beforeinstallprompt, appinstalled, and standalone display-mode
 * changes exactly once, then shares that state with every hook subscriber.
 */
export class PWAInstallStore {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private isInstalled = false;
  private isInstalling = false;
  private isIOS = false;
  private isAndroid = false;
  private isStandalone = false;
  private lastOutcome: PWAInstallOutcome | null = null;
  private initialized = false;
  private disposed = false;
  private boundWindow: PWAInstallWindowLike | null = null;
  private mediaQueryList: PWAInstallMediaQueryListLike | null = null;
  private mediaQueryListener: ((event: {matches: boolean}) => void) | null = null;
  private installConfirmTimer: unknown | null = null;
  private readonly confirmTimeoutMs: number;
  private readonly setTimer: (callback: () => void, delayMs: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private listeners = new Set<() => void>();
  private snapshot: PWAInstallSnapshot = INITIAL_SNAPSHOT;

  constructor(
    private readonly windowProvider: () => PWAInstallWindowLike | null = getBrowserWindow,
    options: PWAInstallStoreOptions = {},
  ) {
    this.confirmTimeoutMs = options.confirmTimeoutMs ?? 12000;
    this.setTimer =
      options.setTimer ?? ((callback, delayMs) => setTimeout(callback, delayMs));
    this.clearTimer =
      options.clearTimer ??
      ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  }

  init(): void {
    if (this.initialized || this.disposed) return;
    const win = this.windowProvider();
    if (!win) return;

    this.initialized = true;
    this.boundWindow = win;
    const nav = win.navigator;
    const userAgent = (nav?.userAgent ?? '').toLowerCase();
    const isIPadOS = nav?.platform === 'MacIntel' && (nav?.maxTouchPoints ?? 0) > 1;
    this.isIOS = /iphone|ipad|ipod/.test(userAgent) || isIPadOS;
    this.isAndroid = /android/.test(userAgent);

    let standalone = nav?.standalone === true;
    try {
      const mediaQuery = win.matchMedia?.('(display-mode: standalone)') ?? null;
      this.mediaQueryList = mediaQuery;
      if (mediaQuery) {
        standalone = standalone || Boolean(mediaQuery.matches);
        const handleChange = (event: {matches: boolean}) => {
          this.handleStandaloneChange(Boolean(event.matches));
        };
        this.mediaQueryListener = handleChange;
        if (typeof mediaQuery.addEventListener === 'function') {
          mediaQuery.addEventListener('change', handleChange);
        } else if (typeof mediaQuery.addListener === 'function') {
          mediaQuery.addListener(handleChange);
        }
      }
    } catch {
      // Older or locked-down environments may not expose matchMedia.
    }

    this.isStandalone = standalone;
    this.isInstalled = standalone;

    win.addEventListener('beforeinstallprompt', this.handleBeforeInstall);
    win.addEventListener('appinstalled', this.handleAppInstalled);
    this.refreshSnapshot();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.init();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): PWAInstallSnapshot => this.snapshot;

  getServerSnapshot = (): PWAInstallSnapshot => INITIAL_SNAPSHOT;

  install = async (): Promise<PWAInstallResult> => {
    const promptEvent = this.deferredPrompt;
    if (!promptEvent) return 'unavailable';

    // Chromium prompts are single-use; clear before awaiting so concurrent
    // subscribers cannot reuse the same event.
    this.deferredPrompt = null;
    this.refreshSnapshot();
    this.notifyListeners();

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      const outcome = choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
      this.clearInstallConfirmationTimer();
      this.lastOutcome = outcome;
      if (outcome === 'accepted') {
        if (this.isInstalled) {
          this.isInstalling = false;
        } else {
          this.isInstalling = true;
          this.startInstallConfirmationTimer();
        }
      } else {
        this.isInstalling = false;
      }
      this.refreshSnapshot();
      this.notifyListeners();
      return outcome;
    } catch {
      this.clearInstallConfirmationTimer();
      this.isInstalling = false;
      this.lastOutcome = 'error';
      this.refreshSnapshot();
      this.notifyListeners();
      return 'error';
    }
  };

  dispose(): void {
    this.clearInstallConfirmationTimer();
    if (this.boundWindow) {
      this.boundWindow.removeEventListener('beforeinstallprompt', this.handleBeforeInstall);
      this.boundWindow.removeEventListener('appinstalled', this.handleAppInstalled);
    }
    if (this.mediaQueryList && this.mediaQueryListener) {
      if (typeof this.mediaQueryList.removeEventListener === 'function') {
        this.mediaQueryList.removeEventListener('change', this.mediaQueryListener);
      } else if (typeof this.mediaQueryList.removeListener === 'function') {
        this.mediaQueryList.removeListener(this.mediaQueryListener);
      }
    }
    this.boundWindow = null;
    this.mediaQueryList = null;
    this.mediaQueryListener = null;
    this.listeners.clear();
    this.deferredPrompt = null;
    this.isInstalled = false;
    this.isInstalling = false;
    this.isIOS = false;
    this.isAndroid = false;
    this.isStandalone = false;
    this.lastOutcome = null;
    this.initialized = false;
    this.disposed = true;
    this.snapshot = INITIAL_SNAPSHOT;
  }

  private handleBeforeInstall = (event: Event): void => {
    event.preventDefault();
    if (this.isInstalled) return;
    this.deferredPrompt = event as BeforeInstallPromptEvent;
    this.refreshSnapshot();
    this.notifyListeners();
  };

  private handleAppInstalled = (): void => {
    this.clearInstallConfirmationTimer();
    this.deferredPrompt = null;
    this.isInstalling = false;
    this.isInstalled = true;
    this.refreshSnapshot();
    this.notifyListeners();
  };

  private handleStandaloneChange(matches: boolean): void {
    this.isStandalone = matches;
    if (matches) {
      this.clearInstallConfirmationTimer();
      this.isInstalling = false;
      this.isInstalled = true;
    }
    this.refreshSnapshot();
    this.notifyListeners();
  }

  private startInstallConfirmationTimer(): void {
    this.clearInstallConfirmationTimer();
    this.installConfirmTimer = this.setTimer(() => {
      this.installConfirmTimer = null;
      this.isInstalling = false;
      if (!this.isInstalled) {
        this.lastOutcome = 'unconfirmed';
      }
      this.refreshSnapshot();
      this.notifyListeners();
    }, this.confirmTimeoutMs);
  }

  private clearInstallConfirmationTimer(): void {
    if (this.installConfirmTimer === null) return;
    this.clearTimer(this.installConfirmTimer);
    this.installConfirmTimer = null;
  }

  private refreshSnapshot(): void {
    this.snapshot = {
      isInstallable: this.deferredPrompt !== null,
      isInstalled: this.isInstalled,
      isInstalling: this.isInstalling,
      isIOS: this.isIOS,
      isAndroid: this.isAndroid,
      isStandalone: this.isStandalone,
      lastOutcome: this.lastOutcome,
    };
  }

  private notifyListeners(): void {
    for (const listener of Array.from(this.listeners)) {
      listener();
    }
  }
}

export const pwaInstallStore = new PWAInstallStore();

export function initPWAInstallStore(): void {
  pwaInstallStore.init();
}
