import React, {lazy, Suspense, useRef, useState} from 'react';
import {Camera, Crop, RotateCcw} from 'lucide-react';
import {sanitizeAvatarDataUrl} from '../services/storageService';
import type {LanguageCode} from '../types/finance';
import type {ImageCropResult} from './ImageCropEditorModal';

export const AVATAR_RENDER_SIZE = 160;
export const MAX_AVATAR_OUTPUT_BYTES = 100 * 1024;
export const MAX_AVATAR_SOURCE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

const ImageCropEditorModal = lazy(() =>
  import('./ImageCropEditorModal').then((module) => ({default: module.ImageCropEditorModal})),
);

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const AVATAR_SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-7 w-7 aspect-square text-[10px]',
  sm: 'h-9 w-9 aspect-square text-xs',
  md: 'h-12 w-12 aspect-square text-sm',
  lg: 'h-16 w-16 aspect-square text-lg',
  xl: 'h-24 w-24 aspect-square text-2xl',
};

export function getProfileInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .map((word) => Array.from(word).filter((char) => /[\p{L}\p{N}]/u.test(char)).join(''))
    .filter((word) => word.length > 0);

  if (words.length === 0) return 'FM';
  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join('').toLocaleUpperCase();
  }
  const first = Array.from(words[0])[0] ?? '';
  const last = Array.from(words[words.length - 1])[0] ?? '';
  return `${first}${last}`.toLocaleUpperCase();
}

function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return Number.POSITIVE_INFINITY;
  const payload = dataUrl.slice(comma + 1);
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  return Math.ceil((payload.length * 3) / 4) - padding;
}

function loadImageFromBlob(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('avatar_unreadable'));
    };
    image.src = objectUrl;
  });
}

/**
 * Browser-only photo helper. The picture is cropped to a square, resized to
 * 160x160, and compressed to WebP or JPEG under 100 KB. Nothing leaves the
 * device and no network request is made.
 */
export async function resizeAvatarFile(file: File): Promise<string> {
  if (!ACCEPTED_AVATAR_TYPES.includes(file.type as (typeof ACCEPTED_AVATAR_TYPES)[number])) {
    throw new Error('avatar_unsupported_type');
  }
  if (file.size > MAX_AVATAR_SOURCE_BYTES) {
    throw new Error('avatar_source_too_large');
  }
  if (typeof document === 'undefined') {
    throw new Error('avatar_unavailable');
  }

  const image = await loadImageFromBlob(file);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_RENDER_SIZE;
  canvas.height = AVATAR_RENDER_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('avatar_unavailable');

  const sourceSize = Math.min(image.naturalWidth, image.naturalHeight);
  const sourceX = Math.max(0, (image.naturalWidth - sourceSize) / 2);
  const sourceY = Math.max(0, (image.naturalHeight - sourceSize) / 2);
  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceSize,
    sourceSize,
    0,
    0,
    AVATAR_RENDER_SIZE,
    AVATAR_RENDER_SIZE,
  );

  const attempts: {type: 'image/webp' | 'image/jpeg'; quality: number}[] = [
    {type: 'image/webp', quality: 0.82},
    {type: 'image/webp', quality: 0.66},
    {type: 'image/jpeg', quality: 0.82},
    {type: 'image/jpeg', quality: 0.62},
  ];

  let smallest = '';
  for (const attempt of attempts) {
    const dataUrl = canvas.toDataURL(attempt.type, attempt.quality);
    if (!dataUrl.startsWith(`data:${attempt.type}`)) continue;
    if (!smallest || dataUrlBytes(dataUrl) < dataUrlBytes(smallest)) {
      smallest = dataUrl;
    }
    if (dataUrlBytes(dataUrl) <= MAX_AVATAR_OUTPUT_BYTES) {
      return dataUrl;
    }
  }

  if (smallest && dataUrlBytes(smallest) <= MAX_AVATAR_OUTPUT_BYTES) return smallest;
  throw new Error('avatar_too_large');
}

export const ProfileAvatar: React.FC<{
  name: string;
  avatarDataUrl?: string;
  size?: AvatarSize;
  className?: string;
  alt?: string;
  showRing?: boolean;
}> = ({name, avatarDataUrl, size = 'md', className = '', alt, showRing = true}) => {
  const frameClass = showRing
    ? 'ring-2 ring-[var(--bg-surface)] shadow-[0_6px_18px_-10px_rgba(8,108,117,0.55)]'
    : '';

  return (
    <span
      className={`inline-flex box-border shrink-0 items-center justify-center overflow-hidden rounded-full ${AVATAR_SIZE_CLASSES[size]} ${frameClass} ${className}`}
    >
      {avatarDataUrl ? (
        <img
          src={avatarDataUrl}
          alt={alt ?? name}
          width={AVATAR_RENDER_SIZE}
          height={AVATAR_RENDER_SIZE}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="fm-avatar-initials inline-flex h-full w-full items-center justify-center font-display font-bold tracking-tight"
        >
          {getProfileInitials(name)}
        </span>
      )}
    </span>
  );
};

export const ProfileAvatarPicker: React.FC<{
  name: string;
  subtitle?: string;
  avatarDataUrl?: string;
  lang: LanguageCode;
  inputId: string;
  onChange: (next: string | undefined) => void;
}> = ({name, subtitle, avatarDataUrl, lang, inputId, onChange}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<File | string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const noteId = `${inputId}-note`;
  const errorId = `${inputId}-error`;

  const errorCopy = (code: string): string => {
    if (code === 'avatar_unsupported_type') {
      return lang === 'es'
        ? 'Elige una foto PNG, JPG o WebP.'
        : 'Choose a PNG, JPG, or WebP photo.';
    }
    if (code === 'avatar_source_too_large') {
      return lang === 'es'
        ? 'La foto original supera 10 MB. Elige una más liviana.'
        : 'The original photo is above 10 MB. Choose a lighter one.';
    }
    if (code === 'avatar_too_large') {
      return lang === 'es'
        ? 'No pudimos reducirla por debajo de 100 KB. Prueba otra foto.'
        : 'We could not shrink it below 100 KB. Try another photo.';
    }
    return lang === 'es'
      ? 'No pudimos leer esa foto. Prueba con otra imagen.'
      : 'We could not read that photo. Try another image.';
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!ACCEPTED_AVATAR_TYPES.includes(file.type as (typeof ACCEPTED_AVATAR_TYPES)[number])) {
      setError(errorCopy('avatar_unsupported_type'));
    } else if (file.size > MAX_AVATAR_SOURCE_BYTES) {
      setError(errorCopy('avatar_source_too_large'));
    } else {
      setCropSource(file);
      setCropOpen(true);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const closeCropEditor = () => {
    setCropOpen(false);
    setCropSource(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-4 pb-1 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        <div className="h-[104px] w-[104px] aspect-square shrink-0 overflow-hidden rounded-full bg-gradient-to-tr from-[#56D4C3] via-[#7AD692] to-[#FF8176] p-[2px]">
          <div className="h-full w-full aspect-square overflow-hidden rounded-full bg-[var(--bg-surface)] p-[2px]">
            <ProfileAvatar name={name} avatarDataUrl={avatarDataUrl} size="xl" showRing={false} />
          </div>
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl">
            {name}
          </p>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs font-medium text-[var(--text-secondary)]">
              {subtitle}
            </p>
          )}
          <p id={noteId} className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
            {lang === 'es'
              ? 'Tu foto nunca se sube a un servidor.'
              : 'Your photo is never uploaded to a server.'}
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 sm:shrink-0 sm:items-end">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label={lang === 'es' ? 'Seleccionar foto de perfil' : 'Select profile photo'}
          aria-describedby={`${noteId}${error ? ` ${errorId}` : ''}`}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label={lang === 'es' ? 'Elegir foto' : 'Choose photo'}
            title={lang === 'es' ? 'Elegir foto' : 'Choose photo'}
            className="fm-btn-secondary fm-gradient-border inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--accent-emerald)]"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
          </button>
          {avatarDataUrl && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setCropSource(avatarDataUrl);
                setCropOpen(true);
              }}
              aria-label={lang === 'es' ? 'Ajustar encuadre' : 'Adjust framing'}
              title={lang === 'es' ? 'Ajustar encuadre' : 'Adjust framing'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]/70"
            >
              <Crop className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setError(null);
              onChange(undefined);
            }}
            disabled={!avatarDataUrl}
            aria-label={lang === 'es' ? 'Usar iniciales' : 'Use initials'}
            title={lang === 'es' ? 'Usar iniciales' : 'Use initials'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]/70 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {error && (
          <p id={errorId} role="status" className="max-w-[240px] text-[11px] text-[var(--accent-terracotta)]">
            {error}
          </p>
        )}
      </div>
      {cropOpen && (
        <Suspense fallback={null}>
          <ImageCropEditorModal
            isOpen={cropOpen}
            source={cropSource}
            lang={lang}
            shape="circle"
            initialAspect="1:1"
            outputMaxSize={AVATAR_RENDER_SIZE}
            maxOutputBytes={MAX_AVATAR_OUTPUT_BYTES}
            title={lang === 'es' ? 'Ajustar foto' : 'Adjust photo'}
            onCancel={closeCropEditor}
            onSave={(result: ImageCropResult) => {
              const safeDataUrl = sanitizeAvatarDataUrl(result.dataUrl);
              if (!safeDataUrl) {
                setError(errorCopy('avatar_unreadable'));
                return;
              }
              onChange(safeDataUrl);
              closeCropEditor();
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
