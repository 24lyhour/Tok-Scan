/**
 * Import from Excel → a .zip from Export to Excel, opened in the browser: the spreadsheet inside
 * (sent to the server like a plain .xlsx) and its photos (sent one by one after the dishes are
 * saved — Vercel takes at most 4.5 MB a request). Works if the zip was unpacked and packed again
 * into a folder (`my-menu/photos/…`), and ignores macOS extras (`__MACOSX/`, `._file`).
 */
import type JSZip from 'jszip'

/** The zip's photos: path (lower case, `/`) → the file */
export type ZipPhotos = ReadonlyMap<string, Blob>

const MIME: Record<string, string> = {
     jpg: 'image/jpeg',
     jpeg: 'image/jpeg',
     png: 'image/png',
     webp: 'image/webp',
}

const clean = (path: string) => path.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase()
const isJunk = (path: string) => path.startsWith('__macosx/') || /(^|\/)\._/.test(path)

/** The .zip → its spreadsheet (the first .xlsx / .csv) and photos; null = no spreadsheet inside */
export async function readImportZip(
     file: File,
): Promise<{ sheet: File; photos: ZipPhotos } | null> {
     const { default: Zip } = await import('jszip')
     const zip: JSZip = await Zip.loadAsync(file)
     const entries = Object.values(zip.files).filter((e) => !e.dir && !isJunk(clean(e.name)))
     const sheetEntry = entries.find((e) => /\.(xlsx|csv)$/i.test(e.name))
     if (!sheetEntry) return null
     const photos = new Map<string, Blob>()
     for (const e of entries) {
          const ext = e.name.split('.').pop()?.toLowerCase() ?? ''
          if (!MIME[ext]) continue
          photos.set(clean(e.name), new Blob([await e.async('arraybuffer')], { type: MIME[ext] }))
     }
     const name = sheetEntry.name.split('/').pop() ?? 'menu.xlsx'
     return { sheet: new File([await sheetEntry.async('arraybuffer')], name), photos }
}

/** A Photo cell's file in the zip: the same path, or the same path inside a folder */
export function findPhoto(photos: ZipPhotos, path: string): File | null {
     const want = clean(path.trim())
     if (!want) return null
     let blob = photos.get(want)
     if (!blob)
          for (const [key, value] of photos)
               if (key.endsWith(`/${want}`)) {
                    blob = value
                    break
               }
     return blob ? new File([blob], want.split('/').pop()!, { type: blob.type }) : null
}
