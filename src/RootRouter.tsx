import React, {lazy, Suspense, useEffect, useState} from 'react';
import {NAVIGATE_EVENT, shouldShowLandingForPath} from './navigation';

const App = lazy(() => import('./App'));
const LandingPage = lazy(() =>
  import('./landing/LandingPage').then((module) => ({default: module.LandingPage})),
);

function getInitialLoaderTheme(): 'dark' | 'light' {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'dark';
    return window.localStorage.getItem('finmentor_landing_theme') === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function BrandLoader(): React.ReactElement {
  const isLight = getInitialLoaderTheme() === 'light';
  const bg = isLight ? 'bg-[#F7F5EF]' : 'bg-[#102328]';
  const text = isLight ? 'text-[#18343B]' : 'text-[#F6F8F2]';
  const arch = isLight ? '#086C75' : '#56D4C3';
  const dot = isLight ? '#E06D53' : '#FF8176';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading FinMentor"
      className={`flex min-h-screen min-h-[100dvh] flex-col items-center justify-center gap-4 px-6 ${bg} ${text}`}
    >
      <div className="flex flex-col items-center gap-3 motion-safe:animate-pulse">
        <svg
          width="64"
          height="64"
          viewBox="0 0 64 64"
          fill="none"
          overflow="visible"
          aria-hidden="true"
        >
          <path
            d="M10 37 C16 22 24 22 32 37"
            stroke={arch}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M32 37 C40 22 48 22 54 37"
            stroke={arch}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="37" r="3.6" fill={dot} />
          <circle cx="54" cy="37" r="3.6" fill={dot} />
        </svg>
        <span className="font-display text-xl font-bold tracking-[-0.025em]">
          FinMentor
        </span>
      </div>
    </div>
  );
}

/**
 * Unified single-deployment router:
 * - New visitors at / see the lazy LandingPage.
 * - Returning users (saved workspace or installed PWA) at / go straight into App.
 * - /landing always renders LandingPage; /app and deep links always render App.
 */
export function RootRouter(): React.ReactElement {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', sync);
    window.addEventListener(NAVIGATE_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(NAVIGATE_EVENT, sync);
    };
  }, []);

  const showLanding = shouldShowLandingForPath(pathname);

  return (
    <Suspense fallback={<BrandLoader />}>
      {showLanding ? <LandingPage /> : <App />}
    </Suspense>
  );
}

export default RootRouter;
