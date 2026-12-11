'use client'

import { FileDown } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { secondaryButton } from '../import/import-button'
import { menuExportPhotos } from './actions'

/** Photos fetched at the same time */
const PARALLEL = 4

/** Save a file the browser made */
function save(blob: Blob, name: string) {
     const url = URL.createObjectURL(blob)
     const a = document.createElement('a')
     a.href = url
     a.download = name
     document.body.append(a)
     a.click()
     a.remove()
     setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

/** The server's file name (Content-Disposition), e.g. tok-scan-menu-2026-12-11.xlsx */
const fileName = (res: Response) =>
     res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ??
     'tok-scan-menu.xlsx'

/**
 * Menu → Export to Excel: every dish in the Import template's columns. Without photos, the .xlsx;
 * with photos, a .zip of the .xlsx and a `photos/` folder that the Import reads back whole. The
 * browser fetches each photo and packs the .zip itself — one large server response would pass
 * Vercel's 4.5 MB limit.
 */
export function ExportMenuButton() {
     const { m, locale } = useTranslations('catalog')
     const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

     const run = async () => {
          setProgress({ done: 0, total: 0 })
          try {
               const [photos, sheet] = await Promise.all([
                    menuExportPhotos(),
                    fetch(APP_ROUTES.menuExport, { cache: 'no-store' }),
               ])
               if (!sheet.ok) throw new Error(`export ${sheet.status}`)
               const name = fileName(sheet)
               const xlsx = await sheet.blob()
               if (!photos.length) return save(xlsx, name)

               const { default: JSZip } = await import('jszip')
               const zip = new JSZip()
               zip.file(name, xlsx)
               let done = 0
               setProgress({ done, total: photos.length })
               const queue = [...photos]
               await Promise.all(
                    Array.from({ length: PARALLEL }, async () => {
                         for (let p = queue.shift(); p; p = queue.shift()) {
                              // A photo that can't be fetched is left out; its dish keeps the path
                              const res = await fetch(p.url).catch(() => null)
                              if (res?.ok) zip.file(p.path, await res.blob())
                              setProgress({ done: ++done, total: photos.length })
                         }
                    }),
               )
               save(await zip.generateAsync({ type: 'blob' }), name.replace(/\.xlsx$/, '.zip'))
          } catch {
               toast.error(m.export.failed)
          } finally {
               setProgress(null)
          }
     }

     return (
          <button
               type="button"
               onClick={run}
               disabled={progress !== null}
               title={m.export.hint}
               className={cn(secondaryButton, 'disabled:opacity-60')}
          >
               <FileDown aria-hidden className="size-4" />
               {progress && progress.total > 0
                    ? interpolate(m.export.exporting, {
                           done: localizeDigits(progress.done, locale),
                           total: localizeDigits(progress.total, locale),
                      })
                    : m.export.button}
          </button>
     )
}
