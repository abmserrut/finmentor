import type React from 'react';

export const NAVIGATE_EVENT = 'finmentor:navigate';
export const WORKSPACE_FLAG_KEY = 'finmentor_has_workspace';

const SAVED_WORKSPACE_KEYS = [
  'finmentor_state_v1',
  'finmentor_snapshots_v1',
  'finmentor_setup_manual_draft_v1',
  'finmentor_setup_guided_draft_v1',
] as const;

export function normalizePathname(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

export function hasSavedWorkspaceHint(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    if (window.localStorage.getItem(WORKSPACE_FLAG_KEY) === '1') return true;
    return SAVED_WORKSPACE_KEYS.some((key) => Boolean(window.localStorage.getItem(key)));
  } catch {
    return false;
  }
}

export function isStandalonePwa(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
    const nav = window.navigator as Navigator & {standalone?: boolean};
    return nav.standalone === true;
  } catch {
    return false;
  }
}

/**
 * Decides whether the current pathname should render the public landing page.
 * - /landing always renders the landing page (even with a saved workspace).
 * - /app always renders the app workspace (preserving query params).
 * - / renders the landing page only for new visitors in a normal browser tab.
 * - All other deep links (/tutor, /overview, /simulator, /ledger, /privacy, /about) render the app.
 */
export function shouldShowLandingForPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  if (normalized === '/landing') return true;
  if (normalized === '/app') return false;
  if (normalized === '/') {
    return !hasSavedWorkspaceHint() && !isStandalonePwa();
  }
  return false;
}

export function markWorkspacePresent(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WORKSPACE_FLAG_KEY, '1');
    }
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function navigateTo(path: string, options?: {replace?: boolean}): void {
  if (typeof window === 'undefined') return;
  const target = new URL(path, window.location.origin);
  const nextUrl = `${target.pathname}${target.search}${target.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    if (options?.replace) {
      window.history.replaceState(null, '', nextUrl);
    } else {
      window.history.pushState(null, '', nextUrl);
    }
  }
  window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT));
  window.scrollTo({top: 0, behavior: 'auto'});
}

export function handleClientLinkClick(
  event: React.MouseEvent<HTMLAnchorElement>,
  path: string,
): void {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  navigateTo(path);
}
