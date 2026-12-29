import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  PWAInstallStore,
  type BeforeInstallPromptEvent,
  type PWAInstallMediaQueryListLike,
  type PWAInstallWindowLike,
} from './pwaInstallStore';

interface FakeWindow {
  window: PWAInstallWindowLike;
  dispatch: (type: string, event?: Event) => void;
  addCalls: string[];
  removeCalls: string[];
}

function createFakeWindow(options: {
  userAgent?: string;
  standalone?: boolean;
  mediaQueryList?: PWAInstallMediaQueryListLike | null;
} = {}): FakeWindow {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  const addCalls: string[] = [];
  const removeCalls: string[] = [];
  const fakeWindow: PWAInstallWindowLike = {
    addEventListener(type, listener) {
      addCalls.push(type);
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(listener);
    },
    removeEventListener(type, listener) {
      removeCalls.push(type);
      listeners.get(type)?.delete(listener);
    },
    matchMedia: () => options.mediaQueryList ?? null,
    navigator: {
      userAgent: options.userAgent ?? 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0.0.0 Safari/537.36',
      standalone: options.standalone,
    },
  };

  return {
    window: fakeWindow,
    addCalls,
    removeCalls,
    dispatch(type, event = {} as Event) {
      for (const listener of Array.from(listeners.get(type) ?? [])) {
        listener(event);
      }
    },
  };
}

function createMediaQueryList(initialMatches = false): PWAInstallMediaQueryListLike & {
  emitChange: (matches: boolean) => void;
  registered: number;
} {
  const listeners = new Set<(event: {matches: boolean}) => void>();
  const mql: PWAInstallMediaQueryListLike & {
    emitChange: (matches: boolean) => void;
    registered: number;
  } = {
    matches: initialMatches,
    registered: 0,
    addEventListener(_type, listener) {
      mql.registered += 1;
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener);
    },
    emitChange(matches: boolean) {
      mql.matches = matches;
      for (const listener of Array.from(listeners)) {
        listener({matches});
      }
    },
  };
  return mql;
}

function createLegacyMediaQueryList(initialMatches = false): PWAInstallMediaQueryListLike {
  const listeners = new Set<(event: {matches: boolean}) => void>();
  const mql: PWAInstallMediaQueryListLike = {
    matches: initialMatches,
    addListener(listener) {
      listeners.add(listener);
    },
    removeListener(listener) {
      listeners.delete(listener);
    },
  };
  return Object.assign(mql, {
    emitChange(matches: boolean) {
      mql.matches = matches;
      for (const listener of Array.from(listeners)) listener({matches});
    },
  });
}

function createBeforeInstallPrompt(options: {
  outcome?: 'accepted' | 'dismissed';
  promptError?: Error;
  choiceError?: Error;
} = {}) {
  let promptCalls = 0;
  let prevented = false;
  const event = {
    preventDefault() {
      prevented = true;
    },
    async prompt() {
      promptCalls += 1;
      if (options.promptError) throw options.promptError;
    },
    get userChoice() {
      return options.choiceError
        ? Promise.reject(options.choiceError)
        : Promise.resolve({outcome: options.outcome ?? 'accepted', platform: 'web'});
    },
  } as unknown as BeforeInstallPromptEvent;

  return {
    event,
    get promptCalls() {
      return promptCalls;
    },
    get prevented() {
      return prevented;
    },
  };
}

interface FakeTimers {
  setTimer: (callback: () => void, delayMs: number) => number;
  clearTimer: (handle: unknown) => void;
  runPending: () => void;
  readonly delays: number[];
  readonly pendingCount: number;
  readonly clearCalls: number[];
}

function createFakeTimers(): FakeTimers {
  let nextHandle = 1;
  const pending = new Map<number, {delayMs: number; callback: () => void}>();
  const clearCalls: number[] = [];

  return {
    setTimer(callback, delayMs) {
      const handle = nextHandle;
      nextHandle += 1;
      pending.set(handle, {delayMs, callback});
      return handle;
    },
    clearTimer(handle) {
      const id = Number(handle);
      clearCalls.push(id);
      pending.delete(id);
    },
    runPending() {
      const scheduled = Array.from(pending.values());
      pending.clear();
      for (const timer of scheduled) {
        timer.callback();
      }
    },
    get delays() {
      return Array.from(pending.values()).map((timer) => timer.delayMs);
    },
    get pendingCount() {
      return pending.size;
    },
    get clearCalls() {
      return clearCalls;
    },
  };
}

describe('pwaInstallStore', () => {
  it('initializes once and shares events across multiple subscribers', () => {
    const mql = createMediaQueryList(false);
    const fake = createFakeWindow({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/120.0.0.0 Mobile Safari/537.36',
      mediaQueryList: mql,
    });
    const store = new PWAInstallStore(() => fake.window);
    const seenByFirst: boolean[] = [];
    const seenBySecond: boolean[] = [];
    const unsubscribeFirst = store.subscribe(() => seenByFirst.push(store.getSnapshot().isInstallable));
    const unsubscribeSecond = store.subscribe(() => seenBySecond.push(store.getSnapshot().isInstallable));

    assert.equal(fake.addCalls.filter((type) => type === 'beforeinstallprompt').length, 1);
    assert.equal(fake.addCalls.filter((type) => type === 'appinstalled').length, 1);
    assert.equal(mql.registered, 1);
    assert.equal(store.getSnapshot().isAndroid, true);
    assert.equal(store.getSnapshot().isIOS, false);
    assert.equal(store.getSnapshot().isStandalone, false);

    const prompt = createBeforeInstallPrompt({outcome: 'accepted'});
    fake.dispatch('beforeinstallprompt', prompt.event);

    assert.equal(prompt.prevented, true);
    assert.equal(store.getSnapshot().isInstallable, true);
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.deepEqual(seenByFirst, [true]);
    assert.deepEqual(seenBySecond, [true]);

    unsubscribeFirst();
    unsubscribeSecond();
    assert.equal(fake.removeCalls.length, 0);
  });

  it('clears deferredPrompt after prompt, returns structured outcomes, and prevents reuse', async () => {
    const timers = createFakeTimers();
    const fake = createFakeWindow();
    const store = new PWAInstallStore(() => fake.window, {
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
    });
    store.init();

    assert.equal(await store.install(), 'unavailable');

    const accepted = createBeforeInstallPrompt({outcome: 'accepted'});
    fake.dispatch('beforeinstallprompt', accepted.event);
    const acceptedResult = await store.install();

    assert.equal(acceptedResult, 'accepted');
    assert.equal(accepted.promptCalls, 1);
    assert.equal(store.getSnapshot().isInstallable, false);
    assert.equal(store.getSnapshot().isInstalling, true);
    assert.equal(store.getSnapshot().isInstalled, false);
    assert.equal(store.getSnapshot().lastOutcome, 'accepted');
    assert.deepEqual(timers.delays, [12000]);
    assert.equal(timers.pendingCount, 1);
    assert.equal(await store.install(), 'unavailable');
    assert.equal(accepted.promptCalls, 1);

    timers.runPending();
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.equal(store.getSnapshot().isInstalled, false);
    assert.equal(store.getSnapshot().lastOutcome, 'unconfirmed');
    assert.equal(timers.pendingCount, 0);

    const dismissedFake = createFakeWindow();
    const dismissedStore = new PWAInstallStore(() => dismissedFake.window);
    dismissedStore.init();
    const dismissed = createBeforeInstallPrompt({outcome: 'dismissed'});
    dismissedFake.dispatch('beforeinstallprompt', dismissed.event);
    assert.equal(dismissedStore.getSnapshot().isInstallable, true);
    const dismissedResult = await dismissedStore.install();
    assert.equal(dismissedResult, 'dismissed');
    assert.equal(dismissed.promptCalls, 1);
    assert.equal(dismissedStore.getSnapshot().isInstallable, false);
    assert.equal(dismissedStore.getSnapshot().isInstalling, false);
    assert.equal(dismissedStore.getSnapshot().isInstalled, false);
    assert.equal(dismissedStore.getSnapshot().lastOutcome, 'dismissed');
    assert.equal(await dismissedStore.install(), 'unavailable');
    assert.equal(dismissed.promptCalls, 1);
  });

  it('waits for appinstalled to confirm installation and clears the pending timer', async () => {
    const timers = createFakeTimers();
    const fake = createFakeWindow();
    const store = new PWAInstallStore(() => fake.window, {
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
    });
    store.init();
    const accepted = createBeforeInstallPrompt({outcome: 'accepted'});
    fake.dispatch('beforeinstallprompt', accepted.event);

    assert.equal(await store.install(), 'accepted');
    assert.equal(store.getSnapshot().isInstalling, true);
    assert.equal(store.getSnapshot().isInstalled, false);
    assert.equal(timers.pendingCount, 1);

    fake.dispatch('appinstalled');

    assert.equal(store.getSnapshot().isInstalled, true);
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.equal(store.getSnapshot().lastOutcome, 'accepted');
    assert.equal(timers.pendingCount, 0);
    assert.equal(timers.clearCalls.length, 1);

    timers.runPending();
    assert.equal(store.getSnapshot().isInstalled, true);
    assert.equal(store.getSnapshot().lastOutcome, 'accepted');
  });

  it('confirms installation when standalone display mode activates while pending', async () => {
    const timers = createFakeTimers();
    const mql = createMediaQueryList(false);
    const fake = createFakeWindow({mediaQueryList: mql});
    const store = new PWAInstallStore(() => fake.window, {
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
    });
    store.init();
    const accepted = createBeforeInstallPrompt({outcome: 'accepted'});
    fake.dispatch('beforeinstallprompt', accepted.event);

    assert.equal(await store.install(), 'accepted');
    assert.equal(store.getSnapshot().isInstalling, true);
    assert.equal(store.getSnapshot().isInstalled, false);
    assert.equal(timers.pendingCount, 1);

    mql.emitChange(true);

    assert.equal(store.getSnapshot().isStandalone, true);
    assert.equal(store.getSnapshot().isInstalled, true);
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.equal(timers.pendingCount, 0);
  });

  it('clears the pending confirmation timer on dispose and honors a configured timeout', async () => {
    const timers = createFakeTimers();
    const fake = createFakeWindow();
    const store = new PWAInstallStore(() => fake.window, {
      confirmTimeoutMs: 250,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
    });
    store.init();
    const accepted = createBeforeInstallPrompt({outcome: 'accepted'});
    fake.dispatch('beforeinstallprompt', accepted.event);
    await store.install();

    assert.deepEqual(timers.delays, [250]);
    assert.equal(timers.pendingCount, 1);

    store.dispose();
    assert.equal(timers.pendingCount, 0);
    assert.equal(timers.clearCalls.length, 1);
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.equal(store.getSnapshot().isInstalled, false);
  });

  it('handles prompt errors and choice errors as error outcomes', async () => {
    const fake = createFakeWindow();
    const store = new PWAInstallStore(() => fake.window);
    store.init();

    const promptFailure = createBeforeInstallPrompt({
      promptError: new Error('prompt failed'),
      outcome: 'accepted',
    });
    fake.dispatch('beforeinstallprompt', promptFailure.event);
    const promptErrorResult = await store.install();

    assert.equal(promptErrorResult, 'error');
    assert.equal(store.getSnapshot().lastOutcome, 'error');
    assert.equal(store.getSnapshot().isInstallable, false);
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.equal(store.getSnapshot().isInstalled, false);
    assert.equal(await store.install(), 'unavailable');

    const choiceFailure = createBeforeInstallPrompt({
      choiceError: new Error('choice failed'),
    });
    fake.dispatch('beforeinstallprompt', choiceFailure.event);
    const choiceErrorResult = await store.install();

    assert.equal(choiceErrorResult, 'error');
    assert.equal(store.getSnapshot().lastOutcome, 'error');
    assert.equal(store.getSnapshot().isInstallable, false);
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.equal(store.getSnapshot().isInstalled, false);
  });

  it('clears the deferred prompt when appinstalled fires', () => {
    const fake = createFakeWindow();
    const store = new PWAInstallStore(() => fake.window);
    store.init();
    const prompt = createBeforeInstallPrompt();
    fake.dispatch('beforeinstallprompt', prompt.event);
    assert.equal(store.getSnapshot().isInstallable, true);

    fake.dispatch('appinstalled');

    assert.equal(store.getSnapshot().isInstalled, true);
    assert.equal(store.getSnapshot().isInstalling, false);
    assert.equal(store.getSnapshot().isInstallable, false);
  });

  it('tracks standalone display-mode changes and falls back to legacy matchMedia listeners', () => {
    const mql = createMediaQueryList(false);
    const fake = createFakeWindow({mediaQueryList: mql});
    const store = new PWAInstallStore(() => fake.window);
    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    mql.emitChange(true);
    assert.equal(store.getSnapshot().isStandalone, true);
    assert.equal(store.getSnapshot().isInstalled, true);
    assert.equal(store.getSnapshot().isInstallable, false);
    assert.equal(notifications, 1);

    const legacyFake = createFakeWindow({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      mediaQueryList: createLegacyMediaQueryList(false),
    });
    const legacyStore = new PWAInstallStore(() => legacyFake.window);
    legacyStore.init();
    assert.equal(legacyStore.getSnapshot().isIOS, true);
    (legacyFake.window.matchMedia?.('(display-mode: standalone)') as unknown as {
      emitChange: (matches: boolean) => void;
    }).emitChange(true);
    assert.equal(legacyStore.getSnapshot().isStandalone, true);
    assert.equal(legacyStore.getSnapshot().isInstalled, true);
  });

  it('detects an already installed standalone launch', () => {
    const fake = createFakeWindow({standalone: true});
    const store = new PWAInstallStore(() => fake.window);
    store.init();

    assert.equal(store.getSnapshot().isStandalone, true);
    assert.equal(store.getSnapshot().isInstalled, true);
    assert.equal(store.getSnapshot().isInstallable, false);
  });
});
