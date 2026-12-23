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

/** The photo as the browser shows it, already the right way up. */
async function readPhoto(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (image.naturalWidth === 0 || image.naturalHeight === 0) throw new Error('Empty image')
    return image
  } catch (error) {
    throw new UnreadablePhotoError(String(error))
  } finally {
    URL.revokeObjectURL(url)
  }
}

function draw(image: HTMLImageElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new UnreadablePhotoError('No canvas')
  // JPEG has no transparency: paper is white, not black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new UnreadablePhotoError('Not encoded'))), type, quality)
  })
}

/** First less quality, down to where a receipt is still easy to read; then a smaller photo. */
const ATTEMPTS: [maxSide: number, quality: number][] = [
  [MAX_SIDE_PX, 0.8],
  [MAX_SIDE_PX, 0.7],
  [MAX_SIDE_PX, 0.6],
  [MAX_SIDE_PX, 0.5],
  [1360, 0.5],
  [1160, 0.5],
  [980, 0.5],
]

/**
 * Shrinks a camera/gallery photo: long side <= 1600 px, WebP (JPEG where
 * WebP can't be encoded), aiming at <= 300 KB. All on the phone, with the
 * browser's own encoder: nothing to download, no outside code sees the photo.
 */
export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  const webp = supportsWebpEncoding()
  const contentType = webp ? 'image/webp' : 'image/jpeg'
  const image = await readPhoto(file)
  let canvas: HTMLCanvasElement | null = null
  let side = 0
  let blob: Blob | null = null
  for (const [maxSide, quality] of ATTEMPTS) {
    if (!canvas || maxSide !== side) canvas = draw(image, maxSide)
    side = maxSide
    blob = await encode(canvas, contentType, quality)
    if (blob.size <= TARGET_BYTES) break
  }
  if (!canvas || !blob) throw new UnreadablePhotoError('Not encoded')
  if (blob.size > MAX_BYTES) throw new PhotoTooLargeError(`${blob.size} bytes`)
  return { blob, contentType, extension: webp ? 'webp' : 'jpg', width: canvas.width, height: canvas.height }
}
