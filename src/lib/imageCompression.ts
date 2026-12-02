// We shrink every uploaded dog, label, or veterinary photo right on the user's device before saving or uploading.
// Keeping photos under 1200px in WebP or JPEG cuts bandwidth and keeps BARFiq 100% free to operate.
// Source: https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob
import { ALLOWED_IMAGE_MIME_TYPES, MAX_RAW_IMAGE_BYTES } from '../validation/schemas';

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

export interface ImageCompressionAdapter {
  loadDimensions(file: File): Promise<{ width: number; height: number; source: unknown }>;
  renderCompressedBlob(
    source: unknown,
    width: number,
    height: number,
    mimeType: 'image/webp' | 'image/jpeg',
    quality: number,
  ): Promise<Blob | null>;
}

export interface CompressImageOptions {
  maxDimensionPx?: number;
  quality?: number;
  adapter?: ImageCompressionAdapter;
}

// We check file type and size at the doorstep so unsafe scripts or oversized files are stopped immediately.
export function validateImageFile(file: File): void {
  const allowed: readonly string[] = ALLOWED_IMAGE_MIME_TYPES;
  if (!allowed.includes(file.type)) {
    throw new Error('Nepodporovaný formát obrázku. Použijte JPEG, PNG nebo WebP.');
  }
  if (file.size <= 0 || file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Obrázek je příliš velký (maximum je 15 MB před kompresí).');
  }
}

// We scale width and height proportionally like shrinking a poster without stretching the picture.
export function calculateTargetDimensions(
  width: number,
  height: number,
  maxDimensionPx: number = 1200,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const longestSide = Math.max(safeW, safeH);

  if (longestSide <= maxDimensionPx) {
    return { width: safeW, height: safeH };
  }

  const ratio = maxDimensionPx / longestSide;
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

// Default browser canvas adapter used in web, PWA, and Capacitor Android WebView.
const browserCanvasAdapter: ImageCompressionAdapter = {
  loadDimensions(file: File) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve({ width: img.naturalWidth, height: img.naturalHeight, source: img });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Nepodařilo se načíst obrázek ke kompresi.'));
      };
      img.src = url;
    });
  },
  renderCompressedBlob(source, width, height, mimeType, quality) {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(source as CanvasImageSource, 0, 0, width, height);
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    });
  },
};

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Nepodařilo se převést komprimovaný obrázek.'));
    reader.readAsDataURL(blob);
  });
}

// We compress every photo to WebP (with JPEG fallback) under 1200px before any local storage or cloud upload.
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {},
): Promise<CompressedImageResult> {
  validateImageFile(file);

  const maxDimensionPx = options.maxDimensionPx ?? 1200;
  const quality = options.quality ?? 0.8;
  const adapter = options.adapter ?? browserCanvasAdapter;

  const loaded = await adapter.loadDimensions(file);
  const { width, height } = calculateTargetDimensions(loaded.width, loaded.height, maxDimensionPx);

  let chosenMime: 'image/webp' | 'image/jpeg' = 'image/webp';
  let blob = await adapter.renderCompressedBlob(loaded.source, width, height, 'image/webp', quality);

  // Older WebViews may not encode WebP; cleanly fall back to JPEG when needed.
  if (!blob || blob.type !== 'image/webp') {
    chosenMime = 'image/jpeg';
    blob = await adapter.renderCompressedBlob(loaded.source, width, height, 'image/jpeg', 0.82);
  }

  if (!blob) {
    throw new Error('Komprese obrázku na zařízení se nezdařila.');
  }

  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    mimeType: chosenMime,
    width,
    height,
    originalBytes: file.size,
    compressedBytes: blob.size,
  };
}
