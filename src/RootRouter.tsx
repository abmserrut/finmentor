import React, {lazy, Suspense} from 'react';
import App from './App';

const LandingPage = lazy(() =>
  import('./landing/LandingPage').then((module) => ({default: module.LandingPage})),
);

function isLandingPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/landing';
}

/**
 * Sends only the dedicated public landing route to its lazy chunk.
 * Every existing path renders the original App untouched.
 */
export function RootRouter(): React.ReactElement {
  const onLanding =
    typeof window !== 'undefined' && isLandingPath(window.location.pathname);

  if (!onLanding) {
    return <App />;
  }

  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="flex min-h-screen min-h-[100dvh] items-center justify-center bg-[#102328] px-6 text-sm font-medium text-[#F6F8F2]"
        >
          FinMentor...
        </div>
      }
    >
      <LandingPage />
    </Suspense>
  );
}

export default RootRouter;
