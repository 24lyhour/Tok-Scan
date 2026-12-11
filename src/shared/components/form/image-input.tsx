'use client'

import { ImagePlus, Pencil, X } from 'lucide-react'
import { type DragEvent, useEffect, useRef, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { MediaLibraryModal, useMediaLibrary } from '@/shared/components/media-library'
import { shrinkImage } from '@/shared/lib/shrink-image'
import { cn } from '@/shared/lib/utils'

import { Field } from './field'

/** How the image sits in the box: a logo is shown whole; photos fill the box */
const FIT = {
     square: 'object-contain p-4',
     photo: 'object-cover',
     wide: 'object-cover',
} as const

/**
 * An image field: ONE full-width drop box (200 px tall by default, like Gravity Forms). Click it
 * (or drop a photo on it) to add / change the image;
 * the ✕ on its corner removes it (posts `<removeName>=on`). Works with useActionForm: pass
 * `form.fieldProps(name, { hint: true })`.
 *
 * Inside a media library provider, with `libraryName` (e.g. "photoId"), the click opens the media
 * library — pick a photo already uploaded, or upload one there; the pick posts
 * `<libraryName>=<id>`. Without it, the click opens the file picker. Used for dish photos, logos,
 * cover photos…
 */
export function ImageInput({
     id,
     inputProps,
     label,
     hint,
     currentUrl,
     removeName,
     accept,
     aspect = 'photo',
     height = 200,
     error,
     onPick,
     labels,
     libraryName,
     maxBytes = 2 * 1024 * 1024,
}: {
     id: string
     /** `form.fieldProps(name, { hint: true })` — gives the input its name and error wiring */
     inputProps: object
     label: string
     hint?: string
     /** The saved image, if any */
     currentUrl: string | null
     /** Hidden field sent when the saved image is removed, e.g. "removePhoto" */
     removeName: string
     /** e.g. "image/jpeg,image/png,image/webp" */
     accept: string
     /** square = a logo (shown whole) · photo / wide = filled */
     aspect?: keyof typeof FIT
     /** Box height in px (full width) */
     height?: number
     error?: string
     onPick?: () => void
     labels: { choose: string; replace: string; remove: string }
     /** Hidden field for a photo picked from the media library, e.g. "photoId" */
     libraryName?: string
     /** The server's limit: a bigger photo (up to 10 MB) is made smaller in the browser first */
     maxBytes?: number
}) {
     const fileRef = useRef<HTMLInputElement>(null)
     const [preview, setPreview] = useState<string | null>(currentUrl)
     const [removed, setRemoved] = useState(false)
     const [chosen, setChosen] = useState<number | null>(null)
     const [dragging, setDragging] = useState(false)
     const [libraryOpen, setLibraryOpen] = useState(false)
     const [pickError, setPickError] = useState<string | null>(null)
     const [shrinking, setShrinking] = useState(false)
     const library = useMediaLibrary()
     const text = useTranslations('common').m.mediaLibrary
     const useLibrary = Boolean(library && libraryName)

     // Free the browser's copy of a picked file
     useEffect(
          () => () => {
               if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
          },
          [preview],
     )

     /**
      * A file chosen or dropped: made smaller in the browser if it's big (a 10 MB phone photo → a
      * sharp photo under the limit), then put in the form's file input, as if it had been chosen.
      */
     const pickFile = async (file: File | undefined) => {
          setPickError(null)
          if (!file || !fileRef.current) {
               setPreview(currentUrl)
               return
          }
          setShrinking(true)
          const shrunk = await shrinkImage(file, {
               maxBytes,
               types: accept.split(',').map((t) => t.trim()),
          })
          setShrinking(false)
          if (!shrunk.ok) {
               fileRef.current.value = ''
               setPickError(shrunk.error === 'type' ? text.errors.photoType : text.errors.photoSize)
               return
          }
          const files = new DataTransfer()
          files.items.add(shrunk.file)
          fileRef.current.files = files.files
          setPreview(URL.createObjectURL(shrunk.file))
          setRemoved(false)
          setChosen(null)
          onPick?.()
     }

     /** Click on the tile: the media library, or the file picker */
     const open = () => (useLibrary ? setLibraryOpen(true) : fileRef.current?.click())

     const remove = () => {
          if (fileRef.current) fileRef.current.value = ''
          setPreview(null)
          setChosen(null)
          setRemoved(Boolean(currentUrl))
     }

     const onDrop = (e: DragEvent) => {
          e.preventDefault()
          setDragging(false)
          const file = e.dataTransfer.files[0]
          if (file) void pickFile(file)
     }

     return (
          <Field id={id} label={label} hint={hint} error={error ?? pickError ?? undefined}>
               <div className="relative">
                    <button
                         type="button"
                         onClick={open}
                         onDragOver={(e) => {
                              e.preventDefault()
                              setDragging(true)
                         }}
                         onDragLeave={() => setDragging(false)}
                         onDrop={onDrop}
                         aria-label={preview ? labels.replace : labels.choose}
                         aria-busy={shrinking || undefined}
                         disabled={shrinking}
                         title={preview ? labels.replace : labels.choose}
                         style={{ height }}
                         className={cn(
                              'group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border bg-paper px-6 text-center text-ink-3 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-brand-300',
                              preview
                                   ? 'border-line'
                                   : 'border-2 border-dashed border-ink-3/30 hover:border-brand-500 hover:bg-brand-50/40 hover:text-brand-700',
                              dragging && 'border-brand-500 bg-brand-50 text-brand-700',
                         )}
                    >
                         {preview ? (
                              <>
                                   {/* eslint-disable-next-line @next/next/no-img-element -- local preview or stored image */}
                                   <img
                                        src={preview}
                                        alt=""
                                        className={cn('absolute inset-0 size-full', FIT[aspect])}
                                   />
                                   {/* Hover: "click to change" */}
                                   <span className="absolute inset-0 flex items-center justify-center gap-2 bg-ink/45 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                                        <Pencil aria-hidden className="size-4" />
                                        {labels.replace}
                                   </span>
                              </>
                         ) : (
                              <>
                                   <span className="flex size-12 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm">
                                        <ImagePlus aria-hidden className="size-6" />
                                   </span>
                                   <span className="text-sm font-semibold text-ink">
                                        {labels.choose}
                                   </span>
                                   <span className="max-w-xs text-xs">
                                        {useLibrary ? text.tileLibrary : text.tile}
                                   </span>
                              </>
                         )}
                    </button>
                    {preview && (
                         // ✕ on the corner removes the image
                         <button
                              type="button"
                              onClick={remove}
                              aria-label={labels.remove}
                              title={labels.remove}
                              className="absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-white/95 text-ink-2 shadow-sm outline-none hover:bg-error hover:text-white focus-visible:ring-3 focus-visible:ring-brand-300"
                         >
                              <X aria-hidden className="size-4" />
                         </button>
                    )}

                    <input
                         {...inputProps}
                         ref={fileRef}
                         type="file"
                         accept={accept}
                         tabIndex={-1}
                         className="sr-only"
                         onChange={(e) => void pickFile(e.target.files?.[0])}
                    />
                    {removed && <input type="hidden" name={removeName} value="on" />}
                    {chosen !== null && libraryName && (
                         <input type="hidden" name={libraryName} value={chosen} />
                    )}
               </div>
               {useLibrary && (
                    <MediaLibraryModal
                         isOpen={libraryOpen}
                         onOpenChange={setLibraryOpen}
                         accept={accept}
                         onSelect={(photo) => {
                              if (fileRef.current) fileRef.current.value = ''
                              setPreview(photo.url)
                              setChosen(photo.id)
                              setRemoved(false)
                              onPick?.()
                         }}
                    />
               )}
          </Field>
     )
}
