export const PWA_INSTALL_BANNER_DISMISSED_KEY = 'finmentor_pwa_install_banner_dismissed_v1';

export function isPWAInstallBannerDismissed(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(PWA_INSTALL_BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissPWAInstallBanner(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PWA_INSTALL_BANNER_DISMISSED_KEY, '1');
  } catch {
    // Storage can be unavailable in private contexts; the banner still hides for this session.
  }
}
