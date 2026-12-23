/** Long side limit and size target for receipt photos. */
export const MAX_SIDE_PX = 1600
export const TARGET_BYTES = 300 * 1024
/** Hard limit enforced by storage.rules. */
export const MAX_BYTES = 2 * 1024 * 1024

export interface CompressedPhoto {
  blob: Blob
  contentType: 'image/webp' | 'image/jpeg'
  extension: 'webp' | 'jpg'
  width: number
  height: number
}

function supportsWebpEncoding(): boolean {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  return canvas.toDataURL('image/webp').startsWith('data:image/webp')
}

export class UnreadablePhotoError extends Error {}
export class PhotoTooLargeError extends Error {}

/**
 * Shrinks a camera/gallery photo: long side <= 1600 px, WebP (JPEG where
 * WebP can't be encoded), aiming at <= 300 KB.
 */
export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  const webp = supportsWebpEncoding()
  const contentType = webp ? 'image/webp' : 'image/jpeg'
  let output: Blob
  try {
    // Loaded on the first photo only (precached by the service worker for offline use).
    const { default: imageCompression } = await import('browser-image-compression')
    output = await imageCompression(file, {
      maxWidthOrHeight: MAX_SIDE_PX,
      maxSizeMB: TARGET_BYTES / (1024 * 1024),
      fileType: contentType,
      initialQuality: 0.8,
      useWebWorker: true,
      maxIteration: 12,
    })
  } catch (error) {
    throw new UnreadablePhotoError(String(error))
  }
  if (output.size > MAX_BYTES) throw new PhotoTooLargeError(`${output.size} bytes`)

  let width = 0
  let height = 0
  try {
    const bitmap = await createImageBitmap(output)
    width = bitmap.width
    height = bitmap.height
    bitmap.close()
  } catch (error) {
    throw new UnreadablePhotoError(String(error))
  }
  return { blob: output, contentType, extension: webp ? 'webp' : 'jpg', width, height }
}
