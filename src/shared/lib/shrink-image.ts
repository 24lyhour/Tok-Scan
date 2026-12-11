/**
 * Photos people pick — a phone photo is often 4–10 MB — are made smaller IN THE BROWSER before they
 * are sent (decided 2026-12-11): at most 2,000 px on the long side, under the server's limit (2 MB).
 * Vercel takes at most 4.5 MB a request, so a big photo could never reach the server as it is; and
 * a guest's phone loads a 300 KB photo much faster than a 8 MB one. A PNG keeps its transparency
 * (a logo): it becomes a WebP, or stays a PNG where the browser can't write WebP.
 *
 *   const shrunk = await shrinkImage(file, { maxBytes: 2 * 1024 * 1024, types: ['image/jpeg', …] })
 *   if (!shrunk.ok) showError(shrunk.error)   // 'type' | 'tooBig'
 *   else upload(shrunk.file)
 *
 * Browser only (canvas). Small enough photos are sent as they are, untouched.
 */

/** The biggest photo people may pick (it's made smaller before it's sent) */
export const PICK_MAX_BYTES = 10 * 1024 * 1024
/** Long side of a photo after shrinking — sharp on a big screen, light on a phone */
export const PHOTO_MAX_SIDE = 2000

export type ShrinkResult = { ok: true; file: File } | { ok: false; error: 'type' | 'tooBig' }

/** Encode tries, best first: [scale of the long side, quality] — stops at the first that fits */
const TRIES = [
     [1, 0.86],
     [1, 0.76],
     [0.8, 0.76],
     [0.6, 0.72],
     [0.45, 0.7],
] as const

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
     return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

const EXTENSION: Record<string, string> = {
     'image/jpeg': 'jpg',
     'image/png': 'png',
     'image/webp': 'webp',
}

/** "IMG_2041.HEIC.jpeg" + webp → "IMG_2041.HEIC.webp" */
const renamed = (name: string, type: string) =>
     `${name.replace(/\.[^.]+$/, '') || 'photo'}.${EXTENSION[type] ?? 'jpg'}`

export async function shrinkImage(
     file: File,
     { maxBytes, types }: { maxBytes: number; types: readonly string[] },
): Promise<ShrinkResult> {
     if (!types.includes(file.type)) return { ok: false, error: 'type' }
     if (file.size > PICK_MAX_BYTES) return { ok: false, error: 'tooBig' }
     if (file.size <= maxBytes) return { ok: true, file }

     let bitmap: ImageBitmap
     try {
          // Turned the right way up (a phone photo taken sideways)
          bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
     } catch {
          return { ok: false, error: 'type' }
     }
     try {
          const longSide = Math.max(bitmap.width, bitmap.height)
          const transparent = file.type === 'image/png'
          for (const [scale, quality] of TRIES) {
               const ratio = (Math.min(PHOTO_MAX_SIDE, longSide) * scale) / longSide
               const canvas = document.createElement('canvas')
               canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
               canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
               const context = canvas.getContext('2d')
               if (!context) return { ok: false, error: 'tooBig' }
               context.imageSmoothingQuality = 'high'
               context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
               // WebP: small, keeps transparency. A browser that can't write it gives a PNG back
               let blob = await toBlob(canvas, 'image/webp', quality)
               if (!blob || blob.type !== 'image/webp')
                    blob = await toBlob(canvas, transparent ? 'image/png' : 'image/jpeg', quality)
               if (blob && blob.size <= maxBytes && types.includes(blob.type))
                    return {
                         ok: true,
                         file: new File([blob], renamed(file.name, blob.type), {
                              type: blob.type,
                              lastModified: Date.now(),
                         }),
                    }
          }
          return { ok: false, error: 'tooBig' }
     } finally {
          bitmap.close()
     }
}
