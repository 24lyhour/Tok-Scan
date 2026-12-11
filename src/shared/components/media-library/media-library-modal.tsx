'use client'

import { Check, ImageIcon, Search, Upload } from 'lucide-react'
import { type DragEvent, useCallback, useEffect, useRef, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { shrinkImage } from '@/shared/lib/shrink-image'
import { cn } from '@/shared/lib/utils'

import { type MediaItem, useMediaLibrary } from './context'

/**
 * The media library (WordPress / Gravity Forms style): every photo the restaurant has uploaded, newest
 * first — search, drag & drop or choose a file to upload, pick one, "Use this photo". Reusable for
 * any image field: open it with `isOpen`, get the photo in `onSelect`.
 */
export function MediaLibraryModal({
     isOpen,
     onOpenChange,
     onSelect,
     accept = 'image/jpeg,image/png,image/webp',
     maxBytes = 2 * 1024 * 1024,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     onSelect: (item: MediaItem) => void
     accept?: string
     /** The server's limit: bigger photos (up to 10 MB) are made smaller before uploading */
     maxBytes?: number
}) {
     const source = useMediaLibrary()
     const { m } = useTranslations('common')
     const copy = m.mediaLibrary
     const fileRef = useRef<HTMLInputElement>(null)
     const [q, setQ] = useState('')
     const [items, setItems] = useState<MediaItem[]>([])
     const [page, setPage] = useState(1)
     const [hasMore, setHasMore] = useState(false)
     const [loading, setLoading] = useState(false)
     const [uploading, setUploading] = useState(false)
     const [dragging, setDragging] = useState(false)
     const [selected, setSelected] = useState<MediaItem | null>(null)
     const [error, setError] = useState<string | null>(null)

     const load = useCallback(
          async (query: string, nextPage: number) => {
               if (!source) return
               setLoading(true)
               try {
                    const result = await source.list({ q: query, page: nextPage })
                    setItems((prev) => (nextPage === 1 ? result.items : [...prev, ...result.items]))
                    setHasMore(result.hasMore)
                    setPage(nextPage)
               } catch {
                    setError(copy.errors.generic)
               } finally {
                    setLoading(false)
               }
          },
          [source, copy.errors.generic],
     )

     // Load when opened, and again (after a short pause) while typing a search
     useEffect(() => {
          if (!isOpen) return
          const timer = setTimeout(() => void load(q.trim(), 1), q ? 250 : 0)
          return () => clearTimeout(timer)
     }, [isOpen, q, load])

     const upload = async (file: File | undefined) => {
          if (!source || !file) return
          setError(null)
          setUploading(true)
          try {
               // Same rules as the server, checked first; a big photo (up to 10 MB) is made
               // smaller here, so it fits the server's limit (and Vercel's 4.5 MB a request)
               const shrunk = await shrinkImage(file, { maxBytes, types: accept.split(',') })
               if (!shrunk.ok)
                    return setError(
                         shrunk.error === 'type' ? copy.errors.photoType : copy.errors.photoSize,
                    )
               const data = new FormData()
               data.set('file', shrunk.file)
               const result = await source.upload(data)
               if (result.ok) {
                    setItems((prev) => [result.item, ...prev])
                    setSelected(result.item)
               } else {
                    setError(copy.errors[result.error])
               }
          } catch {
               setError(copy.errors.generic)
          } finally {
               setUploading(false)
               if (fileRef.current) fileRef.current.value = ''
          }
     }

     const onDrop = (e: DragEvent) => {
          e.preventDefault()
          setDragging(false)
          void upload(e.dataTransfer.files[0])
     }

     return (
          <TokScanModal
               title={copy.title}
               description={copy.subtitle}
               placement="center"
               size="xl"
               isOpen={isOpen}
               onOpenChange={(open) => {
                    if (!open) {
                         setSelected(null)
                         setError(null)
                    }
                    onOpenChange(open)
               }}
          >
               {(close) => (
                    <>
                         <ModalBody className="space-y-4">
                              <div className="flex flex-wrap items-center gap-2">
                                   <label className="relative min-w-48 flex-1">
                                        <span className="sr-only">{copy.search}</span>
                                        <Search
                                             aria-hidden
                                             className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                                        />
                                        <input
                                             type="search"
                                             value={q}
                                             onChange={(e) => setQ(e.target.value)}
                                             maxLength={80}
                                             placeholder={copy.search}
                                             className="h-10 w-full rounded-xl border border-line bg-white pr-3 pl-9 text-sm outline-none placeholder:text-ink-3 focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15"
                                        />
                                   </label>
                                   <input
                                        ref={fileRef}
                                        type="file"
                                        accept={accept}
                                        className="sr-only"
                                        aria-label={copy.upload}
                                        onChange={(e) => void upload(e.target.files?.[0])}
                                   />
                                   <button
                                        type="button"
                                        onClick={() => fileRef.current?.click()}
                                        disabled={uploading}
                                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                   >
                                        <Upload aria-hidden className="size-4" />
                                        {uploading ? copy.uploading : copy.upload}
                                   </button>
                              </div>

                              {error && (
                                   <p
                                        role="alert"
                                        className="rounded-xl bg-error/8 px-3.5 py-2.5 text-sm text-error"
                                   >
                                        {error}
                                   </p>
                              )}

                              <div
                                   onDragOver={(e) => {
                                        e.preventDefault()
                                        setDragging(true)
                                   }}
                                   onDragLeave={() => setDragging(false)}
                                   onDrop={onDrop}
                                   className={cn(
                                        'min-h-64 rounded-2xl border-2 border-dashed p-3 transition-colors',
                                        dragging ? 'border-brand-500 bg-brand-50' : 'border-line',
                                   )}
                              >
                                   {items.length === 0 && !loading ? (
                                        <div className="flex h-58 flex-col items-center justify-center gap-2 text-center text-sm text-ink-3">
                                             <ImageIcon aria-hidden className="size-8" />
                                             <p>{q ? copy.noResults : copy.empty}</p>
                                             <p className="text-xs">{copy.drop}</p>
                                        </div>
                                   ) : (
                                        <ul
                                             aria-label={copy.title}
                                             className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5"
                                        >
                                             {items.map((item) => {
                                                  const active = selected?.id === item.id
                                                  return (
                                                       <li key={item.id}>
                                                            <button
                                                                 type="button"
                                                                 aria-pressed={active}
                                                                 aria-label={
                                                                      item.alt || item.filename
                                                                 }
                                                                 onClick={() => setSelected(item)}
                                                                 onDoubleClick={() => {
                                                                      onSelect(item)
                                                                      close()
                                                                 }}
                                                                 className={cn(
                                                                      'group relative block aspect-square w-full overflow-hidden rounded-xl border-2 bg-paper outline-none focus-visible:ring-3 focus-visible:ring-brand-300',
                                                                      active
                                                                           ? 'border-brand-700'
                                                                           : 'border-transparent hover:border-line',
                                                                 )}
                                                            >
                                                                 {/* eslint-disable-next-line @next/next/no-img-element -- stored photo (local or blob storage) */}
                                                                 <img
                                                                      src={item.url}
                                                                      alt=""
                                                                      loading="lazy"
                                                                      className="size-full object-cover"
                                                                 />
                                                                 {active && (
                                                                      <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-brand-700 text-white shadow">
                                                                           <Check
                                                                                aria-hidden
                                                                                className="size-4"
                                                                           />
                                                                      </span>
                                                                 )}
                                                            </button>
                                                            <p className="mt-1 truncate text-xs text-ink-3">
                                                                 {item.filename}
                                                            </p>
                                                       </li>
                                                  )
                                             })}
                                        </ul>
                                   )}
                                   {hasMore && (
                                        <div className="mt-3 flex justify-center">
                                             <button
                                                  type="button"
                                                  disabled={loading}
                                                  onClick={() => void load(q.trim(), page + 1)}
                                                  className="h-10 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
                                             >
                                                  {loading ? m.states.loading : copy.loadMore}
                                             </button>
                                        </div>
                                   )}
                              </div>
                              <p className="text-xs text-ink-3">{copy.hint}</p>
                         </ModalBody>
                         <ModalFooter>
                              <button
                                   type="button"
                                   onClick={close}
                                   className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                              >
                                   {m.actions.cancel}
                              </button>
                              <button
                                   type="button"
                                   disabled={!selected}
                                   onClick={() => {
                                        if (!selected) return
                                        onSelect(selected)
                                        close()
                                   }}
                                   className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                   {copy.use}
                              </button>
                         </ModalFooter>
                    </>
               )}
          </TokScanModal>
     )
}
