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
