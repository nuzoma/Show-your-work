import { upload } from '@vercel/blob/client';
import { getToken } from '../api';

/** Same rules as the server (POST /api/uploads). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_WIDTH = 1600;

/** An error message for a file that can't be uploaded, or null if it's fine. */
export function checkImageFile(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) {
    return 'Please pick a JPEG, PNG or WebP image.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Please pick an image smaller than 5 MB.';
  }
  return null;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This image could not be read. Try another file.'));
    };
    img.src = url;
  });
}

/**
 * Redraws the image at most MAX_WIDTH pixels wide. Re-encoding also drops
 * metadata such as GPS location. PNGs stay PNG (transparency); others become JPEG.
 */
async function resizeImage(file: File): Promise<{ blob: Blob; extension: string }> {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot prepare the image.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
  if (!blob) throw new Error('This browser cannot prepare the image.');
  return { blob, extension: type === 'image/png' ? 'png' : 'jpg' };
}

/**
 * Resizes the image in the browser, uploads it straight to Vercel Blob (the
 * server only issues a short-lived token), and returns its public URL.
 */
export async function uploadImage(file: File): Promise<string> {
  const problem = checkImageFile(file);
  if (problem) throw new Error(problem);

  const { blob, extension } = await resizeImage(file);
  if (blob.size > MAX_IMAGE_BYTES) {
    throw new Error('This image is still larger than 5 MB after resizing. Try a smaller one.');
  }

  const baseName =
    file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^A-Za-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'image';
  const token = getToken();

  try {
    const result = await upload(`projects/${baseName}.${extension}`, blob, {
      access: 'public',
      handleUploadUrl: '/api/uploads',
      contentType: blob.type,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return result.url;
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    throw new Error(message ? `Image upload failed: ${message}` : 'Image upload failed. Try again.');
  }
}
