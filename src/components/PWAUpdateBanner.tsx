import React from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';
import type {LanguageCode} from '../types/finance';

export const PWAUpdateBanner: React.FC<{lang: LanguageCode}> = ({lang}) => {
  const {needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker} = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-primary)] shadow-lg md:bottom-4 md:left-4"
    >
      <span className="font-medium">
        {lang === 'es' ? 'Hay una actualización lista.' : 'An update is ready.'}
      </span>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="min-h-[36px] shrink-0 rounded-lg bg-[var(--btn-primary-bg)] px-3 font-semibold text-[var(--btn-primary-text)]"
      >
        {lang === 'es' ? 'Actualizar ahora' : 'Update now'}
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label={lang === 'es' ? 'Descartar actualización' : 'Dismiss update'}
        className="min-h-[36px] min-w-[36px] rounded-lg px-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-emerald)]"
      >
        {lang === 'es' ? 'Cerrar' : 'Dismiss'}
      </button>
    </div>
  );
};
