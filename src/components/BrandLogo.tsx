import React, {useId, useState} from 'react';
import {Download, WifiOff} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

// Exact 64x64 Brújula de claridad geometry from Figma Direction E (node 326:150)
export const COMPASS_ARC_PATH =
  'M44 17 C37 10 27 10 20 16 C12 22 9 32 13 42 C16 51 25 55 34 52 C44 49 51 41 51 32';
export const COMPASS_NEEDLE_PATH = 'M38 25 L27 39 L41 33 Z';
export const COMPASS_DOT = {cx: 51, cy: 14, r: 4.3};

export const FinMentorLogo: React.FC<{
  size?: number;
  variant?: 'badge' | 'bare';
  monochrome?: boolean;
  nonScalingStroke?: boolean;
  interactive?: boolean;
  pulseDot?: boolean;
}> = ({
  size = 42,
  variant = 'badge',
  monochrome = false,
  nonScalingStroke = true,
  interactive = false,
  pulseDot = false,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  if (variant === 'bare') {
    const strokeGradId = `fm-bare-stroke-${uid}`;
    const needleGradId = `fm-bare-needle-${uid}`;
    const dotGradId = `fm-bare-dot-${uid}`;

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        overflow="visible"
        aria-hidden="true"
        className="shrink-0"
      >
        {!monochrome && (
          <defs>
            <linearGradient
              id={strokeGradId}
              x1="10"
              y1="52"
              x2="52"
              y2="14"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--fm-svg-arc-1)" />
              <stop offset="60%" stopColor="var(--fm-svg-arc-2)" />
              <stop offset="100%" stopColor="var(--fm-svg-arc-3)" />
            </linearGradient>
            <linearGradient
              id={needleGradId}
              x1="27"
              y1="39"
              x2="42"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--fm-svg-arc-1)" />
              <stop offset="62%" stopColor="var(--fm-svg-arc-2)" />
              <stop offset="100%" stopColor="var(--fm-svg-arc-3)" />
            </linearGradient>
            <radialGradient id={dotGradId} cx="36%" cy="32%" r="72%">
              <stop offset="0%" stopColor="var(--fm-dot-hi)" />
              <stop offset="100%" stopColor="var(--fm-dot-bare)" />
            </radialGradient>
          </defs>
        )}
        <path
          d={COMPASS_ARC_PATH}
          stroke={monochrome ? 'var(--fm-accion)' : `url(#${strokeGradId})`}
          strokeWidth={4.8}
          vectorEffect={nonScalingStroke ? 'non-scaling-stroke' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={COMPASS_NEEDLE_PATH}
          fill={monochrome ? 'var(--fm-accion)' : `url(#${needleGradId})`}
          className={interactive ? 'fm-compass-needle' : undefined}
        />
        {!monochrome && pulseDot && (
          <>
            <circle
              cx={COMPASS_DOT.cx}
              cy={COMPASS_DOT.cy}
              r={COMPASS_DOT.r}
              fill="var(--fm-dot-wave-bare)"
              className="fm-compass-dot-halo"
            />
            <circle
              cx={COMPASS_DOT.cx}
              cy={COMPASS_DOT.cy}
              r={COMPASS_DOT.r}
              fill="none"
              stroke="var(--fm-dot-wave-bare)"
              strokeWidth={2.4}
              className="fm-compass-dot-wave"
            />
          </>
        )}
        <circle
          cx={COMPASS_DOT.cx}
          cy={COMPASS_DOT.cy}
          r={COMPASS_DOT.r}
          fill={monochrome ? 'var(--fm-accion)' : `url(#${dotGradId})`}
          className={!monochrome && pulseDot ? 'fm-compass-dot-core' : undefined}
        />
      </svg>
    );
  }

  // Exact Figma badge framing: 42px tile -> 30px symbol (6px inset), 40px tile -> 28px symbol (6px inset)
  const inset = size === 40 || size === 42 ? 6 : Math.max(4, Math.round(size * (6 / 42)));
  const innerSize = Math.max(16, size - inset * 2);
  const rx = Number((size * (10 / 42)).toFixed(2));
  const tileGradId = `fm-tile-grad-${uid}`;
  const tileCoralId = `fm-tile-coral-${uid}`;
  const arcInkId = `fm-tile-arc-${uid}`;
  const needleInkId = `fm-tile-needle-${uid}`;
  const dotGradId = `fm-tile-dot-${uid}`;

  return (
    <span
      className={`inline-flex shrink-0 rounded-[24%] ${interactive ? 'fm-logo-tile' : ''}`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        fill="none"
        overflow="visible"
        aria-hidden="true"
        className="shrink-0"
      >
        {!monochrome && (
          <defs>
            <linearGradient
              id={tileGradId}
              x1="0"
              y1={size}
              x2={size}
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--fm-tile-1)" />
              <stop offset="56%" stopColor="var(--fm-tile-2)" />
              <stop offset="100%" stopColor="var(--fm-tile-3)" />
            </linearGradient>
            <radialGradient id={tileCoralId} cx="90%" cy="12%" r="54%">
              <stop offset="0%" stopColor="var(--fm-coral)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--fm-coral)" stopOpacity="0" />
            </radialGradient>
            <linearGradient
              id={arcInkId}
              x1="10"
              y1="52"
              x2="52"
              y2="14"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--fm-tile-ink-1)" />
              <stop offset="62%" stopColor="var(--fm-tile-ink-2)" />
              <stop offset="100%" stopColor="var(--fm-tile-ink-3)" />
            </linearGradient>
            <linearGradient
              id={needleInkId}
              x1="27"
              y1="39"
              x2="42"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--fm-tile-ink-1)" />
              <stop offset="62%" stopColor="var(--fm-tile-ink-2)" />
              <stop offset="100%" stopColor="var(--fm-tile-ink-3)" />
            </linearGradient>
            <radialGradient id={dotGradId} cx="36%" cy="32%" r="72%">
              <stop offset="0%" stopColor="var(--fm-dot-hi)" />
              <stop offset="100%" stopColor="var(--fm-dot-lo)" />
            </radialGradient>
          </defs>
        )}
        <rect
          width={size}
          height={size}
          rx={rx}
          fill={monochrome ? 'var(--fm-accion)' : `url(#${tileGradId})`}
        />
        {!monochrome && (
          <rect width={size} height={size} rx={rx} fill={`url(#${tileCoralId})`} />
        )}
        <svg
          x={inset}
          y={inset}
          width={innerSize}
          height={innerSize}
          viewBox="0 0 64 64"
          overflow="visible"
        >
          <path
            d={COMPASS_ARC_PATH}
            stroke={monochrome ? 'var(--fm-tinta-accion)' : `url(#${arcInkId})`}
            strokeWidth={4.8}
            vectorEffect={nonScalingStroke ? 'non-scaling-stroke' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={COMPASS_NEEDLE_PATH}
            fill={monochrome ? 'var(--fm-tinta-accion)' : `url(#${needleInkId})`}
            className={interactive ? 'fm-compass-needle' : undefined}
          />
          {!monochrome && pulseDot && (
            <>
              <circle
                cx={COMPASS_DOT.cx}
                cy={COMPASS_DOT.cy}
                r={COMPASS_DOT.r}
                fill="var(--fm-dot-wave)"
                className="fm-compass-dot-halo"
              />
              <circle
                cx={COMPASS_DOT.cx}
                cy={COMPASS_DOT.cy}
                r={COMPASS_DOT.r}
                fill="none"
                stroke="var(--fm-dot-wave)"
                strokeWidth={2.4}
                className="fm-compass-dot-wave"
              />
            </>
          )}
          <circle
            cx={COMPASS_DOT.cx}
            cy={COMPASS_DOT.cy}
            r={COMPASS_DOT.r}
            fill={monochrome ? 'var(--fm-tinta-accion)' : `url(#${dotGradId})`}
            className={!monochrome && pulseDot ? 'fm-compass-dot-core' : undefined}
          />
        </svg>
      </svg>
    </span>
  );
};

/* Clean editorial lockup without any pill or bordered capsule behind it */
export const FinMentorLockup: React.FC<{
  variant?: 'bare' | 'badge';
  iconSize?: number;
  className?: string;
  wordmarkClassName?: string;
  interactive?: boolean;
  pulseDot?: boolean;
}> = ({
  variant = 'badge',
  iconSize = 40,
  className = '',
  wordmarkClassName = 'text-[20px] leading-none',
  interactive = true,
  pulseDot = true,
}) => (
  <span
    className={`group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}
  >
    <FinMentorLogo
      size={iconSize}
      variant={variant}
      interactive={interactive}
      pulseDot={pulseDot}
    />
    <span
      className={`font-display font-bold tracking-tight text-[var(--text-primary)] ${wordmarkClassName}`}
    >
      FinMentor
    </span>
  </span>
);

export const TutorCompassIcon: React.FC<{
  size?: number;
  monochrome?: boolean;
  className?: string;
}> = ({size = 22, monochrome = false, className = 'text-[var(--fm-accion)]'}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const strokeGradId = `fm-tutor-stroke-${uid}`;
  const needleGradId = `fm-tutor-needle-${uid}`;
  const dotGradId = `fm-tutor-dot-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {!monochrome && (
        <defs>
          <linearGradient
            id={strokeGradId}
            x1="10"
            y1="52"
            x2="52"
            y2="14"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--fm-svg-arc-1)" />
            <stop offset="60%" stopColor="var(--fm-svg-arc-2)" />
            <stop offset="100%" stopColor="var(--fm-svg-arc-3)" />
          </linearGradient>
          <linearGradient
            id={needleGradId}
            x1="27"
            y1="39"
            x2="42"
            y2="24"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--fm-svg-arc-1)" />
            <stop offset="62%" stopColor="var(--fm-svg-arc-2)" />
            <stop offset="100%" stopColor="var(--fm-svg-arc-3)" />
          </linearGradient>
          <radialGradient id={dotGradId} cx="36%" cy="32%" r="72%">
            <stop offset="0%" stopColor="var(--fm-dot-hi)" />
            <stop offset="100%" stopColor="var(--fm-dot-bare)" />
          </radialGradient>
        </defs>
      )}
      <path
        d={COMPASS_ARC_PATH}
        stroke={monochrome ? 'currentColor' : `url(#${strokeGradId})`}
        strokeWidth={4.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={COMPASS_NEEDLE_PATH}
        fill={monochrome ? 'currentColor' : `url(#${needleGradId})`}
      />
      <circle
        cx={COMPASS_DOT.cx}
        cy={COMPASS_DOT.cy}
        r={COMPASS_DOT.r}
        fill={monochrome ? 'currentColor' : `url(#${dotGradId})`}
      />
    </svg>
  );
};

export const PWAInstallButton: React.FC<{label: string; lang: 'es' | 'en'}> = ({label, lang}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="fm-btn-secondary inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
      >
        <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="fm-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
          <span>{lang === 'es' ? 'Instalar iOS' : 'Install iOS'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl">
              <h3 id="ios-install-title" className="font-display text-lg font-semibold">
                {lang === 'es' ? 'Instalar en iPhone / iPad' : 'Install on iPhone / iPad'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {lang === 'es'
                  ? '1. Toca el botón Compartir en Safari. 2. Desplázate y elige "Agregar a pantalla de inicio".'
                  : '1. Tap the Share icon in Safari. 2. Scroll down and tap "Add to Home Screen".'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="fm-btn-gradient mt-4 min-h-[44px] w-full rounded-lg px-4 py-2.5 text-sm font-semibold"
              >
                {lang === 'es' ? 'Entendido' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{label: string}> = ({label}) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--fm-cautela)] px-3 py-2 text-xs font-medium text-[var(--btn-primary-text)] shadow-md md:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
};
