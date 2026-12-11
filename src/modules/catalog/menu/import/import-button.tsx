'use client'

import {
     AlertTriangle,
     CheckCircle2,
     Download,
     FileSpreadsheet,
     FolderPlus,
     Image as ImageIcon,
     ImageOff,
     SkipForward,
     Upload,
} from 'lucide-react'
import { useRef, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import { shrinkImage } from '@/shared/lib/shrink-image'
import { cn } from '@/shared/lib/utils'

import { PHOTO_TYPES, PRODUCT_LIMITS } from '../../collections/products/constants'

import {
     attachImportedPhoto,
     type ImportFileError,
     type ImportPreview,
     importMenu,
     previewMenuImport,
} from './actions'
import { findPhoto, readImportZip, type ZipPhotos } from './zip'

type Step =
     | { kind: 'choose' }
     | { kind: 'checking' }
     | { kind: 'preview'; preview: ImportPreview }
     | { kind: 'error'; error: ImportFileError }

export const secondaryButton =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper'

/**
 * Menu → Import from Excel (decided 2026-12-07): download the template, upload the filled file,
 * see what it will add (dishes, new categories, skipped, rows with a mistake), then Import — all of
 * it in one go. Nothing is saved before Import.
 */
export function ImportMenuButton() {
     const { m, locale } = useTranslations('catalog')
     const common = useTranslations('common').m
     const copy = m.import
     const [open, setOpen] = useState(false)
     const [file, setFile] = useState<File | null>(null)
     /** The spreadsheet to send (the file itself, or the one inside a .zip) and the zip's photos */
     const [sheet, setSheet] = useState<{ file: File; photos: ZipPhotos } | null>(null)
     const [adding, setAdding] = useState<{ done: number; total: number } | null>(null)
     const [step, setStep] = useState<Step>({ kind: 'choose' })
     const [importing, startImport] = useTransition()
     const input = useRef<HTMLInputElement>(null)
     const n = (value: number) => localizeDigits(value, locale)

     const reset = () => {
          setFile(null)
          setSheet(null)
          setAdding(null)
          setStep({ kind: 'choose' })
          if (input.current) input.current.value = ''
     }
     const close = (next: boolean) => {
          setOpen(next)
          if (!next) reset()
     }

     const check = async (picked: File) => {
          setFile(picked)
          setStep({ kind: 'checking' })
          let read: { file: File; photos: ZipPhotos } = { file: picked, photos: new Map() }
          if (picked.name.toLowerCase().endsWith('.zip')) {
               const opened = await readImportZip(picked).catch(() => null)
               if (!opened) return setStep({ kind: 'error', error: 'fileType' })
               read = { file: opened.sheet, photos: opened.photos }
          }
          setSheet(read)
          const data = new FormData()
          data.set('file', read.file)
          const result = await previewMenuImport(data).catch(() => null)
          if (!result) setStep({ kind: 'error', error: 'generic' })
          else if (result.ok) setStep({ kind: 'preview', preview: result.preview })
          else setStep({ kind: 'error', error: result.error })
     }

     const runImport = () => {
          if (!sheet) return
          startImport(async () => {
               const data = new FormData()
               data.set('file', sheet.file)
               const result = await importMenu(data).catch(() => null)
               if (result?.ok) {
                    // Then each photo on its own, onto its new dish
                    const photos = result.photos.flatMap((p) => {
                         const photo = findPhoto(sheet.photos, p.path)
                         return photo ? [{ product: p.product, photo }] : []
                    })
                    let failed = 0
                    for (const [i, p] of photos.entries()) {
                         setAdding({ done: i, total: photos.length })
                         // A big photo in the zip (up to 10 MB) is made smaller first
                         const shrunk = await shrinkImage(p.photo, {
                              maxBytes: PRODUCT_LIMITS.photoBytes,
                              types: PHOTO_TYPES,
                         }).catch(() => null)
                         if (!shrunk?.ok) {
                              failed++
                              continue
                         }
                         const one = new FormData()
                         one.set('product', String(p.product))
                         one.set('file', shrunk.file)
                         const added = await attachImportedPhoto(one).catch(() => ({ ok: false }))
                         if (!added.ok) failed++
                    }
                    if (result.count > 0) toast.success(plural(locale, result.count, copy.done))
                    else toast.success(plural(locale, photos.length - failed, copy.photosAdded))
                    if (failed) toast.warning(plural(locale, failed, copy.photosFailed))
                    close(false)
               } else {
                    setStep({ kind: 'error', error: result ? result.error : 'generic' })
               }
          })
     }

     const preview = step.kind === 'preview' ? step.preview : null
     /** Photos in the .zip for dishes already on the menu without one */
     const existingFound =
          preview && sheet
               ? preview.existingPhotos.filter((p) => findPhoto(sheet.photos, p)).length
               : 0

     return (
          <>
               <button type="button" onClick={() => setOpen(true)} className={secondaryButton}>
                    <FileSpreadsheet aria-hidden className="size-4 text-brand-700" />
                    {copy.button}
               </button>
               <TokScanModal
                    isOpen={open}
                    onOpenChange={close}
                    title={copy.title}
                    description={copy.intro}
                    size="lg"
               >
                    <ModalBody>
                         <div className="space-y-5">
                              <section className="space-y-2">
                                   <h3 className="text-sm font-semibold text-ink">{copy.step1}</h3>
                                   <p className="text-sm text-ink-2">{copy.step1Body}</p>
                                   <a
                                        href={APP_ROUTES.menuImportTemplate}
                                        download
                                        className={secondaryButton}
                                   >
                                        <Download aria-hidden className="size-4" />
                                        {copy.template}
                                   </a>
                              </section>

                              <section className="space-y-2">
                                   <h3 className="text-sm font-semibold text-ink">{copy.step2}</h3>
                                   <p className="text-sm text-ink-2">{copy.step2Body}</p>
                                   <input
                                        ref={input}
                                        type="file"
                                        accept=".xlsx,.csv,.zip"
                                        className="sr-only"
                                        aria-label={copy.choose}
                                        onChange={(e) => {
                                             const picked = e.target.files?.[0]
                                             if (picked) void check(picked)
                                        }}
                                   />
                                   <div className="flex flex-wrap items-center gap-3">
                                        <button
                                             type="button"
                                             onClick={() => input.current?.click()}
                                             disabled={step.kind === 'checking' || importing}
                                             className={cn(secondaryButton, 'disabled:opacity-50')}
                                        >
                                             <Upload aria-hidden className="size-4" />
                                             {file ? copy.another : copy.choose}
                                        </button>
                                        {file && (
                                             <span className="truncate text-sm text-ink-2">
                                                  {file.name}
                                             </span>
                                        )}
                                   </div>
                              </section>

                              {step.kind === 'checking' && (
                                   <p role="status" className="text-sm text-ink-2">
                                        {copy.checking}
                                   </p>
                              )}

                              {step.kind === 'error' && (
                                   <p
                                        role="alert"
                                        className="flex gap-2 rounded-2xl bg-error/10 p-4 text-sm text-error"
                                   >
                                        <AlertTriangle
                                             aria-hidden
                                             className="mt-0.5 size-4 shrink-0"
                                        />
                                        {copy.fileErrors[step.error]}
                                   </p>
                              )}

                              {preview && (
                                   <PreviewPanel
                                        preview={preview}
                                        n={n}
                                        found={
                                             sheet
                                                  ? preview.photos.filter((p) =>
                                                         findPhoto(sheet.photos, p),
                                                    ).length
                                                  : 0
                                        }
                                        existingFound={existingFound}
                                   />
                              )}
                         </div>
                    </ModalBody>
                    <ModalFooter>
                         <button
                              type="button"
                              onClick={() => close(false)}
                              className={secondaryButton}
                         >
                              {common.actions.cancel}
                         </button>
                         <button
                              type="button"
                              onClick={runImport}
                              disabled={
                                   !preview ||
                                   (preview.dishes === 0 && existingFound === 0) ||
                                   importing
                              }
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
                         >
                              {adding
                                   ? interpolate(copy.addingPhotos, {
                                          done: n(adding.done),
                                          total: n(adding.total),
                                     })
                                   : importing
                                     ? copy.importing
                                     : preview && preview.dishes === 0 && existingFound > 0
                                       ? plural(locale, existingFound, copy.addPhotos)
                                       : plural(locale, preview?.dishes ?? 0, copy.import)}
                         </button>
                    </ModalFooter>
               </TokScanModal>
          </>
     )
}

/** What the file will add: ready, new categories, skipped, rows with a mistake, the first dishes */
function PreviewPanel({
     preview,
     n,
     found,
     existingFound,
}: {
     preview: ImportPreview
     n: (v: number) => string
     /** The new dishes' photos found in the .zip */
     found: number
     /** Photos found for dishes already on the menu without one */
     existingFound: number
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.import
     return (
          <section aria-live="polite" className="space-y-3 rounded-2xl border border-line p-4">
               <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <CheckCircle2 aria-hidden className="size-4 text-brand-700" />
                    {plural(locale, preview.dishes, copy.ready)}
               </p>
               {preview.newCategories.length > 0 && (
                    <p className="flex items-start gap-2 text-sm text-ink-2">
                         <FolderPlus aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" />
                         {interpolate(copy.newCategories, {
                              list: preview.newCategories.join(', '),
                         })}
                    </p>
               )}
               {found > 0 && (
                    <p className="flex items-start gap-2 text-sm text-ink-2">
                         <ImageIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" />
                         {plural(locale, found, copy.photosReady)}
                    </p>
               )}
               {existingFound > 0 && (
                    <p className="flex items-start gap-2 text-sm text-ink-2">
                         <ImageIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" />
                         {plural(locale, existingFound, copy.photosForExisting)}
                    </p>
               )}
               {preview.photos.length > found && (
                    <p className="flex items-start gap-2 text-sm text-ink-2">
                         <ImageOff aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" />
                         {plural(locale, preview.photos.length - found, copy.photosMissing)}
                    </p>
               )}
               {preview.skipped.length > 0 && (
                    <p className="flex items-start gap-2 text-sm text-ink-2">
                         <SkipForward aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" />
                         {plural(locale, preview.skipped.length, copy.skipped)}
                    </p>
               )}
               {preview.problems.length > 0 && (
                    <div className="rounded-xl bg-saffron-50 p-3">
                         <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                              <AlertTriangle aria-hidden className="size-4 text-saffron-600" />
                              {copy.problemsTitle} ({n(preview.problems.length)})
                         </p>
                         <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm text-ink-2">
                              {preview.problems.map((p) => (
                                   <li key={p.row}>
                                        <span className="font-medium text-ink">
                                             {interpolate(copy.row, { row: n(p.row) })}
                                        </span>
                                        {' · '}
                                        {copy.rowErrors[p.error]}
                                   </li>
                              ))}
                         </ul>
                    </div>
               )}
               {preview.sample.length > 0 && (
                    <div>
                         <p className="mb-1 text-xs font-medium text-ink-3">{copy.preview}</p>
                         <table className="tabular w-full text-sm">
                              <tbody>
                                   {preview.sample.map((d) => (
                                        <tr key={d.row} className="border-t border-line">
                                             <td className="py-1.5 pr-3 text-ink-3">{n(d.row)}</td>
                                             <td className="py-1.5 pr-3 text-ink-2">
                                                  {d.category}
                                             </td>
                                             <td className="py-1.5 pr-3 font-medium text-ink">
                                                  {d.name}
                                             </td>
                                             <td className="py-1.5 text-right text-ink">
                                                  {formatMoney(d.price)}
                                             </td>
                                        </tr>
                                   ))}
                              </tbody>
                         </table>
                    </div>
               )}
          </section>
     )
}
