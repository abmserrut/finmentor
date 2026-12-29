import React, {useId, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Check, Download, HelpCircle, Loader2, WifiOff} from 'lucide-react';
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

export type PWAInstallVariant = 'header' | 'menu' | 'card' | 'settings';

interface InstallGuideCopy {
  title: string;
  description: string;
  steps: string[];
  note: string;
  close: string;
}

function getInstallGuideCopy(
  lang: 'es' | 'en',
  isIOS: boolean,
  isAndroid: boolean,
): InstallGuideCopy {
  if (isIOS) {
    return {
      title: lang === 'es' ? 'Instalar FinMentor' : 'Install FinMentor',
      description:
        lang === 'es'
          ? 'Puedes agregar FinMentor a tu pantalla de inicio sin tienda de apps.'
          : 'You can add FinMentor to your home screen without an app store.',
      steps:
        lang === 'es'
          ? [
              'Abre esta página en Safari.',
              'Toca el botón Compartir.',
              'Desplázate y elige "Agregar a pantalla de inicio".',
            ]
          : [
              'Open this page in Safari.',
              'Tap the Share button.',
              'Scroll down and choose "Add to Home Screen".',
            ],
      note:
        lang === 'es'
          ? 'Tu progreso sigue guardado en este equipo.'
          : 'Your progress stays saved on this device.',
      close: lang === 'es' ? 'Entendido' : 'Got it',
    };
  }

  if (isAndroid) {
    return {
      title: lang === 'es' ? 'Instalar FinMentor' : 'Install FinMentor',
      description:
        lang === 'es'
          ? 'Instala FinMentor desde Chrome para abrirlo como una app, no como una página guardada.'
          : 'Install FinMentor from Chrome so it opens like an app, not as a saved webpage file.',
      steps:
        lang === 'es'
          ? [
              'Abre esta página directamente en Chrome, no dentro de un navegador integrado ni en una pestaña de la app de Google.',
              'Toca el menú de tres puntos (⋮) de Chrome y elige "Instalar app" o "Agregar a pantalla de inicio".',
              'No toques la flecha de descarga de arriba ("Descargar página"): solo guarda un archivo estático de página (.mhtml) y no instala FinMentor.',
              'Si el acceso directo no aparece de inmediato en la pantalla de inicio, revisa el cajón de apps.',
            ]
          : [
              'Open this page directly in Chrome, not inside an in-app browser or a Google Search app tab.',
              'Tap the three-dot menu (⋮) in Chrome and choose "Install app" or "Add to Home screen".',
              'Do not tap the top download arrow ("Download webpage"): it only saves a static webpage file (.mhtml) and does not install FinMentor.',
              'If the home screen shortcut does not appear right away, check your app drawer.',
            ],
      note:
        lang === 'es'
          ? 'Tu progreso sigue guardado en este equipo.'
          : 'Your progress stays saved on this device.',
      close: lang === 'es' ? 'Entendido' : 'Got it',
    };
  }

  return {
    title: lang === 'es' ? 'Instalar FinMentor' : 'Install FinMentor',
    description:
      lang === 'es'
        ? 'Puedes instalar FinMentor desde tu navegador de escritorio.'
        : 'You can install FinMentor from your desktop browser.',
    steps:
      lang === 'es'
        ? [
            'En Chrome o Edge, busca el icono de instalación en la barra de direcciones.',
            'O abre el menú del navegador y elige "Instalar FinMentor".',
            'Si tu navegador no lo ofrece, sigue usando FinMentor en esta pestaña o guárdalo en favoritos.',
          ]
        : [
            'In Chrome or Edge, look for the install icon in the address bar.',
            'Or open the browser menu and choose "Install FinMentor".',
            'If your browser does not offer it, keep using FinMentor in this tab or bookmark it.',
          ],
    note:
      lang === 'es'
        ? 'Tu progreso sigue guardado en este equipo.'
        : 'Your progress stays saved on this device.',
    close: lang === 'es' ? 'Entendido' : 'Got it',
  };
}

export const PWAInstallButton: React.FC<{
  label: string;
  lang: 'es' | 'en';
  variant?: PWAInstallVariant;
  alwaysShow?: boolean;
}> = ({label, lang, variant = 'card', alwaysShow = false}) => {
  const {
    isInstallable,
    isInstalled,
    isInstalling,
    isIOS,
    isAndroid,
    lastOutcome,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const guideTitleId = useId();
  const guideDescriptionId = useId();
  useDialog({dialogRef, isOpen: showGuide, onClose: () => setShowGuide(false)});
  const isUnconfirmed = !isInstalled && lastOutcome === 'unconfirmed';
  const effectiveLabel = isUnconfirmed
    ? lang === 'es'
      ? '¿No se instaló? Ver pasos'
      : 'Not installed? See steps'
    : label;

  const handleInstallClick = async () => {
    if (isInstalled || isInstalling) return;
    if (isUnconfirmed || !isInstallable) {
      setShowGuide(true);
      return;
    }
    const result = await install();
    if (result === 'error' || result === 'unavailable') {
      setShowGuide(true);
    }
  };

  if (isInstalled) {
    const installedLabel = lang === 'es' ? 'App instalada' : 'Installed';
    if (variant === 'header') {
      return (
        <span
          role="status"
          aria-label={installedLabel}
          title={installedLabel}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--accent-positive)]"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">{installedLabel}</span>
        </span>
      );
    }
    if (!alwaysShow && variant !== 'settings' && variant !== 'menu') {
      return null;
    }
    const installedClasses =
      variant === 'menu'
        ? 'flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-[var(--text-secondary)]'
        : 'inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)]';
    return (
      <span className={installedClasses} role="status">
        <Check className="h-4 w-4 shrink-0 text-[var(--accent-positive)]" aria-hidden="true" />
        <span>{installedLabel}</span>
      </span>
    );
  }

  if (isInstalling) {
    const pendingLabel = lang === 'es' ? 'Instalando...' : 'Installing...';
    const spinnerClasses =
      variant === 'menu' || variant === 'settings'
        ? 'h-4 w-4 shrink-0 animate-spin text-[var(--accent-emerald)]'
        : 'h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-emerald)]';
    if (variant === 'header') {
      return (
        <span
          role="status"
          aria-label={pendingLabel}
          title={pendingLabel}
          className="fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-2 rounded-full px-2.5 py-2 text-xs font-semibold whitespace-nowrap text-[var(--text-primary)] sm:px-3.5"
        >
          <Loader2 className={spinnerClasses} aria-hidden="true" />
          <span className="hidden sm:inline">{pendingLabel}</span>
        </span>
      );
    }
    const pendingClasses =
      variant === 'menu'
        ? 'flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-[var(--text-primary)]'
        : variant === 'settings'
          ? 'fm-btn-secondary fm-gradient-border inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-[var(--text-primary)]'
          : 'fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-[var(--text-primary)]';
    return (
      <span role="status" aria-label={pendingLabel} className={pendingClasses}>
        <Loader2 className={spinnerClasses} aria-hidden="true" />
        <span>{pendingLabel}</span>
      </span>
    );
  }

  if (!alwaysShow && !isUnconfirmed && !isInstallable && !isIOS) {
    return null;
  }

  const buttonClasses: Record<PWAInstallVariant, string> = {
    header:
      'fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-2 rounded-full px-2.5 py-2 text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] sm:px-3.5',
    menu:
      'flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]',
    card:
      'fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]',
    settings:
      'fm-btn-secondary fm-gradient-border inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]',
  };

  const iconClasses =
    variant === 'menu'
      ? 'h-4 w-4 shrink-0 text-[var(--accent-emerald)]'
      : variant === 'settings'
        ? 'h-4 w-4 shrink-0 text-[var(--accent-emerald)]'
        : 'h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]';

  const guide = getInstallGuideCopy(lang, isIOS, isAndroid);

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label={effectiveLabel}
        title={variant === 'header' ? effectiveLabel : undefined}
        className={buttonClasses[variant]}
      >
        {isUnconfirmed ? (
          <HelpCircle className={iconClasses} aria-hidden="true" />
        ) : (
          <Download className={iconClasses} aria-hidden="true" />
        )}
        <span className={variant === 'header' ? 'hidden sm:inline' : undefined}>
          {effectiveLabel}
        </span>
      </button>

      {showGuide && createPortal((
        <div
          ref={dialogRef}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={guideTitleId}
          aria-describedby={guideDescriptionId}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowGuide(false);
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <h3
              id={guideTitleId}
              className="font-display text-lg font-semibold text-[var(--text-primary)]"
            >
              {guide.title}
            </h3>
            <p
              id={guideDescriptionId}
              className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]"
            >
              {guide.description}
            </p>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-primary)]">
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="mt-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              {guide.note}
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="fm-btn-gradient fm-gradient-border mt-4 min-h-[44px] w-full rounded-lg px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              {guide.close}
            </button>
          </div>
        </div>
      ), document.body)}
    </>
  );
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
