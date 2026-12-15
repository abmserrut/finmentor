import React, {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Download, WifiOff} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';
import {useDialog} from '../hooks/useDialog';

/**
 * Official "Ritmo Compartido" bridge mark on a 64x64 canvas.
 * Two connected arches read as an implied M in negative space, with two
 * endpoint dots that keep the silhouette warm and human.
 */
export const BRIDGE_ARCH_LEFT_PATH = 'M10 37 C16 22 24 22 32 37';
export const BRIDGE_ARCH_RIGHT_PATH = 'M32 37 C40 22 48 22 54 37';
export const BRIDGE_DOT_LEFT = {cx: 10, cy: 37, r: 3.6};
export const BRIDGE_DOT_RIGHT = {cx: 54, cy: 37, r: 3.6};

function bridgeStrokeWidth(renderedSize: number): number {
  return renderedSize <= 32 ? 6 : 7;
}

export const FinMentorLogo: React.FC<{
  size?: number;
  variant?: 'badge' | 'bare';
  monochrome?: boolean;
  nonScalingStroke?: boolean;
  interactive?: boolean;
  pulseDot?: boolean;
}> = ({
  size = 42,
  variant = 'bare',
  monochrome = false,
  nonScalingStroke = false,
  interactive = false,
  pulseDot = false,
}) => {
  const strokeWidth = bridgeStrokeWidth(size);

  if (variant === 'bare') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        overflow="visible"
        aria-hidden="true"
        className={`fm-logo-mark shrink-0 ${interactive ? 'fm-logo-interactive' : ''}`}
      >
        <path
          d={BRIDGE_ARCH_LEFT_PATH}
          className="fm-logo-arch-left"
          stroke={monochrome ? 'currentColor' : 'var(--fm-accion)'}
          strokeWidth={strokeWidth}
          vectorEffect={nonScalingStroke ? 'non-scaling-stroke' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={BRIDGE_ARCH_RIGHT_PATH}
          className="fm-logo-arch-right"
          stroke={monochrome ? 'currentColor' : 'var(--fm-accion)'}
          strokeWidth={strokeWidth}
          vectorEffect={nonScalingStroke ? 'non-scaling-stroke' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {!monochrome && pulseDot && (
          <>
            <circle
              cx={BRIDGE_DOT_RIGHT.cx}
              cy={BRIDGE_DOT_RIGHT.cy}
              r={BRIDGE_DOT_RIGHT.r}
              fill="var(--fm-coral)"
              className="fm-compass-dot-halo"
            />
            <circle
              cx={BRIDGE_DOT_RIGHT.cx}
              cy={BRIDGE_DOT_RIGHT.cy}
              r={BRIDGE_DOT_RIGHT.r}
              fill="none"
              stroke="var(--fm-coral)"
              strokeWidth={2.4}
              className="fm-compass-dot-wave"
            />
          </>
        )}
        <circle
          cx={BRIDGE_DOT_LEFT.cx}
          cy={BRIDGE_DOT_LEFT.cy}
          r={BRIDGE_DOT_LEFT.r}
          className="fm-logo-dot-left"
          fill={monochrome ? 'currentColor' : 'var(--fm-coral)'}
        />
        <circle
          cx={BRIDGE_DOT_RIGHT.cx}
          cy={BRIDGE_DOT_RIGHT.cy}
          r={BRIDGE_DOT_RIGHT.r}
          className={!monochrome && pulseDot ? 'fm-logo-dot-right fm-compass-dot-core' : 'fm-logo-dot-right'}
          fill={monochrome ? 'currentColor' : 'var(--fm-coral)'}
        />
      </svg>
    );
  }

  // Badge framing: a solid tile keeps the mark at a comfortable optical
  // weight while leaving a clear safe area for maskable PWA cropping.
  const inset = size <= 24 ? 3 : Math.max(4, Math.round(size * 0.14));
  const innerSize = Math.max(12, size - inset * 2);
  const innerStrokeWidth = bridgeStrokeWidth(innerSize);
  const rx = Number((size * 0.24).toFixed(2));

  return (
    <span className={`inline-flex shrink-0 rounded-[24%] ${interactive ? 'fm-logo-tile fm-logo-interactive' : ''}`}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        fill="none"
        overflow="visible"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width={size}
          height={size}
          rx={rx}
          fill="var(--fm-accion)"
        />
        <svg
          x={inset}
          y={inset}
          width={innerSize}
          height={innerSize}
          viewBox="0 0 64 64"
          overflow="visible"
        >
          <path
            d={BRIDGE_ARCH_LEFT_PATH}
            className="fm-logo-arch-left"
            stroke={monochrome ? 'currentColor' : 'var(--fm-tinta-accion)'}
            strokeWidth={innerStrokeWidth}
            vectorEffect={nonScalingStroke ? 'non-scaling-stroke' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={BRIDGE_ARCH_RIGHT_PATH}
            className="fm-logo-arch-right"
            stroke={monochrome ? 'currentColor' : 'var(--fm-tinta-accion)'}
            strokeWidth={innerStrokeWidth}
            vectorEffect={nonScalingStroke ? 'non-scaling-stroke' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {!monochrome && pulseDot && (
            <>
              <circle
                cx={BRIDGE_DOT_RIGHT.cx}
                cy={BRIDGE_DOT_RIGHT.cy}
                r={BRIDGE_DOT_RIGHT.r}
                fill="var(--fm-coral)"
                className="fm-compass-dot-halo"
              />
              <circle
                cx={BRIDGE_DOT_RIGHT.cx}
                cy={BRIDGE_DOT_RIGHT.cy}
                r={BRIDGE_DOT_RIGHT.r}
                fill="none"
                stroke="var(--fm-coral)"
                strokeWidth={2.4}
                className="fm-compass-dot-wave"
              />
            </>
          )}
          <circle
            cx={BRIDGE_DOT_LEFT.cx}
            cy={BRIDGE_DOT_LEFT.cy}
            r={BRIDGE_DOT_LEFT.r}
            className="fm-logo-dot-left"
            fill={monochrome ? 'currentColor' : 'var(--fm-coral)'}
          />
          <circle
            cx={BRIDGE_DOT_RIGHT.cx}
            cy={BRIDGE_DOT_RIGHT.cy}
            r={BRIDGE_DOT_RIGHT.r}
            className={!monochrome && pulseDot ? 'fm-logo-dot-right fm-compass-dot-core' : 'fm-logo-dot-right'}
            fill={monochrome ? 'currentColor' : 'var(--fm-coral)'}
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
  variant = 'bare',
  iconSize = 40,
  className = '',
  wordmarkClassName = 'text-[20px] leading-none',
  interactive = true,
  pulseDot = false,
}) => (
  <span className={`fm-logo-lockup ${interactive ? 'fm-logo-interactive' : ''} inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
    <FinMentorLogo
      size={iconSize}
      variant={variant}
      interactive={interactive}
      pulseDot={pulseDot}
    />
    <span
      className={`fm-logo-wordmark font-display font-bold tracking-tight text-[var(--text-primary)] ${wordmarkClassName}`}
    >
      FinMentor
    </span>
  </span>
);

/**
 * Crisp single-color bridge mark used by the Tutor surfaces.
 * Keeps the same call signature as the previous compass icon.
 */
export const TutorCompassIcon: React.FC<{
  size?: number;
  monochrome?: boolean;
  className?: string;
}> = ({size = 22, monochrome = false, className = 'text-[var(--fm-accion)]'}) => {
  const strokeWidth = bridgeStrokeWidth(size);

  return (
    <svg
      width={size}
      height={Math.round((size*30)/56)}
      viewBox="4 17 56 30"
      fill="none"
      aria-hidden="true"
      className={`fm-logo-mark shrink-0 ${className}`}
    >
      <path
        d={BRIDGE_ARCH_LEFT_PATH}
        stroke={monochrome ? 'currentColor' : 'var(--fm-accion)'}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={BRIDGE_ARCH_RIGHT_PATH}
        stroke={monochrome ? 'currentColor' : 'var(--fm-accion)'}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={BRIDGE_DOT_LEFT.cx}
        cy={BRIDGE_DOT_LEFT.cy}
        r={BRIDGE_DOT_LEFT.r}
        fill={monochrome ? 'currentColor' : 'var(--fm-coral)'}
      />
      <circle
        cx={BRIDGE_DOT_RIGHT.cx}
        cy={BRIDGE_DOT_RIGHT.cy}
        r={BRIDGE_DOT_RIGHT.r}
        fill={monochrome ? 'currentColor' : 'var(--fm-coral)'}
      />
    </svg>
  );
};

export const PWAInstallButton: React.FC<{label: string; lang: 'es' | 'en'}> = ({label, lang}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef, isOpen: showIOSGuide, onClose: () => setShowIOSGuide(false)});

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fm-accion)]"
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
          className="fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
          <span>{lang === 'es' ? 'Instalar iOS' : 'Install iOS'}</span>
        </button>

        {showIOSGuide && createPortal((
          <div
            ref={dialogRef}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl">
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
                className="fm-btn-gradient fm-gradient-border mt-4 min-h-[44px] w-full rounded-lg px-4 py-2.5 text-sm font-semibold"
              >
                {lang === 'es' ? 'Entendido' : 'Got it'}
              </button>
            </div>
          </div>
        ), document.body)}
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
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--fm-cautela)] px-3 py-2 pb-safe text-xs font-medium text-[var(--btn-primary-text)] shadow-md md:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
};
