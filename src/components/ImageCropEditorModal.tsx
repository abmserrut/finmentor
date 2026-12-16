import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Minus, Plus, RotateCcw, RotateCw, X} from 'lucide-react';
import {useDialog} from '../hooks/useDialog';
import {
  clampCropTransform,
  computeCropOutputSize,
  computeDrawTransform,
  getFrameDimensions,
  normalizeRotation,
  type CropAspectPreset,
  type CropRotation,
  type CropTransform,
} from '../services/imageCropMath';
import type {LanguageCode} from '../types/finance';

export interface ImageCropResult {
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
  mimeType: string;
}

export interface ImageCropEditorModalProps {
  isOpen: boolean;
  source: File | Blob | string | null;
  lang: LanguageCode;
  shape?: 'circle' | 'rect';
  initialAspect?: CropAspectPreset;
  allowAspectChange?: boolean;
  outputMaxSize?: number;
  maxOutputBytes?: number;
  title?: string;
  onCancel: () => void;
  onSave: (result: ImageCropResult) => void;
}

type PointerPosition = {id: number; x: number; y: number};

const DEFAULT_TRANSFORM: CropTransform = {zoom: 1, offsetX: 0, offsetY: 0, rotation: 0};
const ASPECT_OPTIONS: {value: CropAspectPreset; es: string; en: string}[] = [
  {value: 'original', es: 'Original', en: 'Original'},
  {value: '1:1', es: 'Cuadrada', en: 'Square'},
  {value: '4:3', es: 'Horizontal 4:3', en: 'Landscape 4:3'},
  {value: '16:9', es: 'Panorámica 16:9', en: 'Wide 16:9'},
];
const OUTPUT_ATTEMPTS: {type: 'image/webp' | 'image/jpeg'; quality: number}[] = [
  {type: 'image/webp', quality: 0.88},
  {type: 'image/webp', quality: 0.76},
  {type: 'image/webp', quality: 0.64},
  {type: 'image/webp', quality: 0.52},
  {type: 'image/webp', quality: 0.4},
  {type: 'image/jpeg', quality: 0.86},
  {type: 'image/jpeg', quality: 0.72},
  {type: 'image/jpeg', quality: 0.58},
  {type: 'image/jpeg', quality: 0.42},
];

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('image_output_unavailable'));
    reader.onerror = () => reject(new Error('image_output_unavailable'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(source: Blob | string): {src: string; objectUrl: string | null} {
  if (typeof source === 'string') {
    const isSafeDataUrl = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(source);
    if (!isSafeDataUrl) throw new Error('image_unreadable');
    return {src: source, objectUrl: null};
  }

  if (!['image/png', 'image/jpeg', 'image/webp'].includes(source.type)) {
    throw new Error('image_unsupported');
  }
  const objectUrl = URL.createObjectURL(source);
  return {src: objectUrl, objectUrl};
}

export const ImageCropEditorModal: React.FC<ImageCropEditorModalProps> = ({
  isOpen,
  source,
  lang,
  shape = 'circle',
  initialAspect = '1:1',
  allowAspectChange = false,
  outputMaxSize = 160,
  maxOutputBytes = 100 * 1024,
  title,
  onCancel,
  onSave,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePointerRef = useRef<PointerPosition | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [aspect, setAspect] = useState<CropAspectPreset>(initialAspect);
  const [transform, setTransform] = useState<CropTransform>(DEFAULT_TRANSFORM);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDialog({dialogRef, isOpen, onClose: onCancel, initialFocusRef: closeButtonRef});

  useEffect(() => {
    if (!isOpen || !source) {
      setImage(null);
      setLoading(false);
      setError(null);
      return undefined;
    }

    setImage(null);
    setLoading(true);
    setError(null);
    setAspect(initialAspect);
    setTransform(DEFAULT_TRANSFORM);

    let disposed = false;
    let objectUrl: string | null = null;
    const loadingImage = new Image();
    try {
      const loaded = loadImage(source);
      objectUrl = loaded.objectUrl;
      loadingImage.onload = () => {
        if (disposed) return;
        if (!loadingImage.naturalWidth || !loadingImage.naturalHeight) {
          setError('image_unreadable');
        } else {
          setImage(loadingImage);
        }
        setLoading(false);
      };
      loadingImage.onerror = () => {
        if (disposed) return;
        setError('image_unreadable');
        setLoading(false);
      };
      loadingImage.src = loaded.src;
    } catch (loadError) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setLoading(false);
      setError(loadError instanceof Error ? loadError.message : 'image_unreadable');
      return undefined;
    }

    return () => {
      disposed = true;
      loadingImage.onload = null;
      loadingImage.onerror = null;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [initialAspect, isOpen, source]);

  const frame = useMemo(() => image
    ? getFrameDimensions(aspect, image.naturalWidth, image.naturalHeight, transform.rotation, 320)
    : {width: 0, height: 0}, [aspect, image, transform.rotation]);

  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image || frame.width <= 0 || frame.height <= 0) return;
    const width = Math.max(1, Math.round(frame.width));
    const height = Math.max(1, Math.round(frame.height));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return;

    context.clearRect(0, 0, width, height);
    const draw = computeDrawTransform(image.naturalWidth, image.naturalHeight, width, height, transform);
    context.save();
    context.translate(draw.centerX, draw.centerY);
    context.rotate(draw.rotationRad);
    context.drawImage(
      image,
      (-image.naturalWidth * draw.scale) / 2,
      (-image.naturalHeight * draw.scale) / 2,
      image.naturalWidth * draw.scale,
      image.naturalHeight * draw.scale,
    );
    context.restore();

    if (shape === 'circle') {
      context.save();
      context.fillStyle = 'rgba(11, 18, 20, 0.42)';
      context.beginPath();
      context.rect(0, 0, width, height);
      context.arc(width / 2, height / 2, Math.min(width, height) / 2 - 1, 0, Math.PI * 2, true);
      context.fill('evenodd');
      context.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      context.lineWidth = Math.max(1, width / 240);
      context.beginPath();
      context.arc(width / 2, height / 2, Math.min(width, height) / 2 - context.lineWidth, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    } else {
      context.save();
      context.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      context.lineWidth = Math.max(1, width / 320);
      context.setLineDash([5, 5]);
      for (const x of [width / 3, (width * 2) / 3]) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, height);
        context.stroke();
      }
      for (const y of [height / 3, (height * 2) / 3]) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(width, y);
        context.stroke();
      }
      context.restore();
    }
  }, [frame.height, frame.width, image, shape, transform]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  const updateTransform = (next: Partial<CropTransform>) => {
    setTransform((current) => {
      const updated = {...current, ...next};
      return image
        ? clampCropTransform(image.naturalWidth, image.naturalHeight, frame.width, frame.height, updated)
        : updated;
    });
  };

  const movePointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const activePointer = activePointerRef.current;
    if (!activePointer || activePointer.id !== event.pointerId) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const deltaX = (event.clientX - activePointer.x) / bounds.width;
    const deltaY = (event.clientY - activePointer.y) / bounds.height;
    activePointerRef.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
    updateTransform({offsetX: transform.offsetX + deltaX, offsetY: transform.offsetY + deltaY});
  };

  const handleSave = async () => {
    if (!image || saving) return;
    setSaving(true);
    setError(null);
    try {
      const outputSize = computeCropOutputSize(frame.width, frame.height, outputMaxSize, {
        width: image.naturalWidth,
        height: image.naturalHeight,
        rotation: transform.rotation,
        zoom: transform.zoom,
      });
      const canvas = document.createElement('canvas');
      canvas.width = outputSize.width;
      canvas.height = outputSize.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('image_output_unavailable');

      const draw = computeDrawTransform(
        image.naturalWidth,
        image.naturalHeight,
        outputSize.width,
        outputSize.height,
        transform,
      );
      context.translate(draw.centerX, draw.centerY);
      context.rotate(draw.rotationRad);
      context.drawImage(
        image,
        (-image.naturalWidth * draw.scale) / 2,
        (-image.naturalHeight * draw.scale) / 2,
        image.naturalWidth * draw.scale,
        image.naturalHeight * draw.scale,
      );

      let resultBlob: Blob | null = null;
      for (const attempt of OUTPUT_ATTEMPTS) {
        const candidate = await canvasToBlob(canvas, attempt.type, attempt.quality);
        if (!candidate || candidate.type !== attempt.type) continue;
        if (!resultBlob || candidate.size < resultBlob.size) resultBlob = candidate;
        if (candidate.size <= maxOutputBytes) {
          resultBlob = candidate;
          break;
        }
      }

      if (!resultBlob || resultBlob.size > maxOutputBytes) throw new Error('image_output_too_large');
      const dataUrl = await blobToDataUrl(resultBlob);
      onSave({
        dataUrl,
        blob: resultBlob,
        width: outputSize.width,
        height: outputSize.height,
        mimeType: resultBlob.type,
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'image_output_unavailable');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const copy = (code: string): string => {
    if (code === 'image_unsupported') {
      return lang === 'es' ? 'Elige una foto PNG, JPG o WebP.' : 'Choose a PNG, JPG, or WebP image.';
    }
    if (code === 'image_output_too_large') {
      return lang === 'es'
        ? 'La imagen no cabe en el espacio permitido. Prueba con otra imagen.'
        : 'The image does not fit within the size limit. Try another image.';
    }
    if (code === 'image_output_unavailable') {
      return lang === 'es' ? 'No pudimos preparar esta imagen. Prueba otra vez.' : 'We could not prepare this image. Try again.';
    }
    return lang === 'es' ? 'No pudimos leer esta imagen. Prueba con otra.' : 'We could not read this image. Try another one.';
  };
  const visibleTitle = title ?? (lang === 'es' ? 'Ajustar imagen' : 'Adjust image');
  const zoomLabel = lang === 'es' ? 'Acercamiento' : 'Zoom';

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 px-3 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:items-center sm:px-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-crop-title"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl sm:rounded-3xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
          <h2 id="image-crop-title" className="min-w-0 text-base font-bold">{visibleTitle}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onCancel}
            aria-label={lang === 'es' ? 'Cerrar editor' : 'Close editor'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="flex min-h-[180px] items-center justify-center overflow-hidden rounded-2xl bg-[var(--bg-canvas)] p-3">
            {loading ? (
              <p role="status" className="text-sm text-[var(--text-secondary)]">
                {lang === 'es' ? 'Preparando imagen...' : 'Preparing image...'}
              </p>
            ) : image ? (
              <canvas
                ref={canvasRef}
                aria-label={lang === 'es' ? 'Vista previa del recorte' : 'Crop preview'}
                role="img"
                tabIndex={0}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  activePointerRef.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
                }}
                onPointerMove={movePointer}
                onPointerUp={(event) => {
                  activePointerRef.current = null;
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }
                }}
                onPointerCancel={() => { activePointerRef.current = null; }}
                onKeyDown={(event) => {
                  const amount = event.shiftKey ? 0.05 : 0.01;
                  if (event.key === 'ArrowLeft') updateTransform({offsetX: transform.offsetX - amount});
                  else if (event.key === 'ArrowRight') updateTransform({offsetX: transform.offsetX + amount});
                  else if (event.key === 'ArrowUp') updateTransform({offsetY: transform.offsetY - amount});
                  else if (event.key === 'ArrowDown') updateTransform({offsetY: transform.offsetY + amount});
                  else return;
                  event.preventDefault();
                }}
                className={`block max-h-[42dvh] max-w-full touch-none select-none object-contain ${shape === 'circle' ? 'rounded-full' : 'rounded-lg'} cursor-grab active:cursor-grabbing`}
              />
            ) : (
              <p className="max-w-xs text-center text-sm text-[var(--text-secondary)]">
                {error ? copy(error) : lang === 'es' ? 'Elige una imagen para continuar.' : 'Choose an image to continue.'}
              </p>
            )}
          </div>

          {allowAspectChange && (
            <label className="mt-4 block text-xs font-semibold text-[var(--text-secondary)]">
              {lang === 'es' ? 'Proporción' : 'Aspect ratio'}
              <select
                value={aspect}
                onChange={(event) => setAspect(event.target.value as CropAspectPreset)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              >
                {ASPECT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{lang === 'es' ? option.es : option.en}</option>
                ))}
              </select>
            </label>
          )}

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <label htmlFor="image-crop-zoom" className="text-xs font-semibold text-[var(--text-secondary)]">{zoomLabel}</label>
              <span className="text-xs tabular-nums text-[var(--text-primary)]">{transform.zoom.toFixed(2)}x</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={lang === 'es' ? 'Alejar' : 'Zoom out'}
                onClick={() => updateTransform({zoom: Math.max(1, transform.zoom - 0.05)})}
                disabled={!image || transform.zoom <= 1}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-control)] disabled:opacity-45"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="image-crop-zoom"
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={transform.zoom}
                disabled={!image}
                aria-valuetext={`${transform.zoom.toFixed(2)}x`}
                onChange={(event) => updateTransform({zoom: Number(event.target.value)})}
                className="min-w-0 flex-1 accent-[var(--accent-emerald)]"
              />
              <button
                type="button"
                aria-label={lang === 'es' ? 'Acercar' : 'Zoom in'}
                onClick={() => updateTransform({zoom: Math.min(3, transform.zoom + 0.05)})}
                disabled={!image || transform.zoom >= 3}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-control)] disabled:opacity-45"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={!image}
              onClick={() => updateTransform({rotation: normalizeRotation(transform.rotation - 90) as CropRotation})}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-control)] px-3 text-xs font-semibold disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'es' ? 'Girar a la izquierda' : 'Rotate left'}
            </button>
            <button
              type="button"
              disabled={!image}
              onClick={() => updateTransform({rotation: normalizeRotation(transform.rotation + 90) as CropRotation})}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-control)] px-3 text-xs font-semibold disabled:opacity-45"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'es' ? 'Girar a la derecha' : 'Rotate right'}
            </button>
            <button
              type="button"
              disabled={!image}
              onClick={() => {
                setAspect(initialAspect);
                setTransform(DEFAULT_TRANSFORM);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'es' ? 'Centrar' : 'Reset'}
            </button>
          </div>
          {error && image && <p role="alert" className="mt-3 text-center text-xs text-[var(--accent-terracotta)]">{copy(error)}</p>}
        </div>

        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-control)] px-4 text-sm font-semibold"
          >
            {lang === 'es' ? 'Cancelar' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!image || loading || saving}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[var(--accent-emerald)] px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving
              ? lang === 'es' ? 'Guardando...' : 'Saving...'
              : lang === 'es' ? 'Guardar recorte' : 'Save crop'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};
