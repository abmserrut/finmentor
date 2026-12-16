export type CropAspectPreset = '1:1' | 'original' | '4:3' | '16:9' | '3:4';
export type CropRotation = 0 | 90 | 180 | 270;

/** Offsets are fractions of the frame dimensions to preserve the crop across output sizes. */
export interface CropTransform {
  zoom: number;
  offsetX: number;
  offsetY: number;
  rotation: CropRotation;
}

export interface DrawTransform {
  scale: number;
  centerX: number;
  centerY: number;
  rotationRad: number;
  clamped: CropTransform;
}

function positiveFinite(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clampOffset(value: number, maxOffset: number): number {
  if (maxOffset <= 0) return 0;
  return Math.min(maxOffset, Math.max(-maxOffset, value));
}

export function normalizeRotation(degrees: number): CropRotation {
  if (!Number.isFinite(degrees)) return 0;
  const positiveDegrees = ((degrees % 360) + 360) % 360;
  const quarterTurn = (Math.round(positiveDegrees / 90) * 90) % 360;
  return quarterTurn as CropRotation;
}

export function getRotatedDimensions(
  width: number,
  height: number,
  rotation: CropRotation,
): {width: number; height: number} {
  const safeWidth = positiveFinite(width);
  const safeHeight = positiveFinite(height);
  if (!safeWidth || !safeHeight) return {width: 0, height: 0};
  return rotation === 90 || rotation === 270
    ? {width: safeHeight, height: safeWidth}
    : {width: safeWidth, height: safeHeight};
}

function getAspectRatio(
  preset: CropAspectPreset,
  imageWidth: number,
  imageHeight: number,
  rotation: CropRotation,
): number {
  switch (preset) {
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '16:9':
      return 16 / 9;
    case '3:4':
      return 3 / 4;
    case 'original': {
      const dimensions = getRotatedDimensions(imageWidth, imageHeight, rotation);
      return dimensions.height > 0 ? dimensions.width / dimensions.height : 0;
    }
  }
}

export function getFrameDimensions(
  preset: CropAspectPreset,
  imageWidth: number,
  imageHeight: number,
  rotation: CropRotation,
  maxBoxSize: number,
): {width: number; height: number} {
  const safeMaxBoxSize = positiveFinite(maxBoxSize);
  const aspectRatio = getAspectRatio(preset, imageWidth, imageHeight, rotation);
  if (!safeMaxBoxSize || !Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    return {width: 0, height: 0};
  }
  return aspectRatio >= 1
    ? {width: safeMaxBoxSize, height: safeMaxBoxSize / aspectRatio}
    : {width: safeMaxBoxSize * aspectRatio, height: safeMaxBoxSize};
}

export function clampCropTransform(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  transform: CropTransform,
): CropTransform {
  const zoom = Math.min(3, Math.max(1, finiteOr(transform.zoom, 1)));
  const rotation = normalizeRotation(transform.rotation);
  const safeTransform: CropTransform = {
    zoom,
    offsetX: finiteOr(transform.offsetX, 0),
    offsetY: finiteOr(transform.offsetY, 0),
    rotation,
  };
  const safeImageWidth = positiveFinite(imageWidth);
  const safeImageHeight = positiveFinite(imageHeight);
  const safeFrameWidth = positiveFinite(frameWidth);
  const safeFrameHeight = positiveFinite(frameHeight);
  if (!safeImageWidth || !safeImageHeight || !safeFrameWidth || !safeFrameHeight) {
    return {...safeTransform, offsetX: 0, offsetY: 0};
  }

  const rotated = getRotatedDimensions(safeImageWidth, safeImageHeight, rotation);
  const baseScale = Math.max(safeFrameWidth / rotated.width, safeFrameHeight / rotated.height);
  const renderedWidth = rotated.width * baseScale * zoom;
  const renderedHeight = rotated.height * baseScale * zoom;
  const maxOffsetX = Math.max(0, (renderedWidth - safeFrameWidth) / (2 * safeFrameWidth));
  const maxOffsetY = Math.max(0, (renderedHeight - safeFrameHeight) / (2 * safeFrameHeight));

  return {
    ...safeTransform,
    offsetX: clampOffset(safeTransform.offsetX, maxOffsetX),
    offsetY: clampOffset(safeTransform.offsetY, maxOffsetY),
  };
}

export function computeDrawTransform(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  transform: CropTransform,
): DrawTransform {
  const clamped = clampCropTransform(
    imageWidth,
    imageHeight,
    frameWidth,
    frameHeight,
    transform,
  );
  const safeImageWidth = positiveFinite(imageWidth);
  const safeImageHeight = positiveFinite(imageHeight);
  const safeFrameWidth = positiveFinite(frameWidth);
  const safeFrameHeight = positiveFinite(frameHeight);
  const rotated = getRotatedDimensions(safeImageWidth, safeImageHeight, clamped.rotation);
  const hasDimensions = rotated.width > 0 && rotated.height > 0 && safeFrameWidth > 0 && safeFrameHeight > 0;
  const baseScale = hasDimensions
    ? Math.max(safeFrameWidth / rotated.width, safeFrameHeight / rotated.height)
    : 0;

  return {
    scale: baseScale * clamped.zoom,
    centerX: safeFrameWidth * (0.5 + clamped.offsetX),
    centerY: safeFrameHeight * (0.5 + clamped.offsetY),
    rotationRad: (clamped.rotation * Math.PI) / 180,
    clamped,
  };
}

export interface CropOutputSource {
  width: number;
  height: number;
  rotation?: CropRotation;
  zoom?: number;
}

export function computeCropOutputSize(
  frameWidth: number,
  frameHeight: number,
  maxDimension: number,
  source?: CropOutputSource,
): {width: number; height: number} {
  const safeFrameWidth = positiveFinite(frameWidth);
  const safeFrameHeight = positiveFinite(frameHeight);
  if (!safeFrameWidth || !safeFrameHeight) return {width: 1, height: 1};

  let baseWidth = safeFrameWidth;
  let baseHeight = safeFrameHeight;

  if (source) {
    const rotation = normalizeRotation(source.rotation ?? 0);
    const rotated = getRotatedDimensions(source.width, source.height, rotation);
    if (rotated.width > 0 && rotated.height > 0) {
      const zoom = Math.min(3, Math.max(1, finiteOr(source.zoom ?? 1, 1)));
      const previewScale =
        Math.max(safeFrameWidth / rotated.width, safeFrameHeight / rotated.height) * zoom;
      if (Number.isFinite(previewScale) && previewScale > 0) {
        baseWidth = safeFrameWidth / previewScale;
        baseHeight = safeFrameHeight / previewScale;
      }
    }
  }

  const naturalMax = Math.max(baseWidth, baseHeight);
  const requestedMax = positiveFinite(maxDimension);
  const limit = Math.max(1, Math.floor(requestedMax || Math.ceil(naturalMax)));
  const scale = Math.min(1, limit / naturalMax);
  return {
    width: Math.max(1, Math.round(baseWidth * scale)),
    height: Math.max(1, Math.round(baseHeight * scale)),
  };
}
