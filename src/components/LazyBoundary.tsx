import React from 'react';

interface ChunkErrorBoundaryProps {
  lang: 'es' | 'en';
  children: React.ReactNode;
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
}

/**
 * Catches a failed dynamic import for a lazily loaded section and offers a
 * bilingual reload action instead of leaving an empty screen.
 */
export class ChunkErrorBoundary extends React.Component<
  ChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  state: ChunkErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ChunkErrorBoundaryState {
    return {hasError: true};
  }

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;

    const isSpanish = this.props.lang === 'es';
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[var(--accent-terracotta)]/30 bg-[var(--accent-terracotta-soft)] p-5 text-center"
      >
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {isSpanish ? 'No pudimos abrir esta sección.' : 'We could not open this section.'}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
          {isSpanish ? 'Revisa tu conexión y vuelve a intentarlo.' : 'Check your connection and try again.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="fm-btn-secondary mt-3 min-h-[40px] rounded-lg px-4 text-xs font-semibold"
        >
          {isSpanish ? 'Recargar' : 'Reload'}
        </button>
      </div>
    );
  }
}

export const ViewLoadingFallback: React.FC<{lang: 'es' | 'en'}> = ({lang}) => (
  <div
    role="status"
    className="flex min-h-[40vh] items-center justify-center gap-2 text-xs text-[var(--text-muted)]"
  >
    <span
      aria-hidden="true"
      className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
    {lang === 'es' ? 'Cargando sección...' : 'Loading section...'}
  </div>
);

interface ModalChunkErrorBoundaryProps {
  lang: 'es' | 'en';
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Catches a failed dynamic import for a lazily loaded modal and lets the user
 * dismiss the notice or reload without leaving the app stuck.
 */
export class ModalChunkErrorBoundary extends React.Component<
  ModalChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  state: ChunkErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ChunkErrorBoundaryState {
    return {hasError: true};
  }

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;

    const isSpanish = this.props.lang === 'es';
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div
          role="alert"
          className="w-full max-w-sm rounded-2xl border border-[var(--accent-terracotta)]/40 bg-[var(--bg-surface)] p-5 text-center shadow-2xl"
        >
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {isSpanish ? 'No pudimos abrir esta ventana.' : 'We could not open this window.'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {isSpanish
              ? 'Revisa tu conexión e inténtalo de nuevo.'
              : 'Check your connection and try again.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.props.onClose}
              className="fm-btn-secondary min-h-[40px] rounded-lg px-4 text-xs font-semibold"
            >
              {isSpanish ? 'Cerrar' : 'Close'}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--accent-emerald)] px-4 text-xs font-semibold text-[var(--btn-primary-text)] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              {isSpanish ? 'Recargar' : 'Reload'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
