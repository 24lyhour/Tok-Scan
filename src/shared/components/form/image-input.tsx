'use client'

import { ImagePlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '@/shared/lib/utils'

import { Field } from './field'

const ASPECT = {
     square: 'aspect-square w-20',
     photo: 'aspect-[4/3] w-28',
     wide: 'aspect-[16/9] w-40',
} as const

/**
 * An image upload with a preview: choose / replace a file, or remove the current image (posts
 * `<removeName>=on`). Works with useActionForm: pass `form.fieldProps(name, { hint: true })`.
 * Used for dish photos, logos, cover photos…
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
     error,
     onPick,
     labels,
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
     aspect?: keyof typeof ASPECT
     error?: string
     onPick?: () => void
     labels: { choose: string; replace: string; remove: string }
}) {
     const fileRef = useRef<HTMLInputElement>(null)
     const [preview, setPreview] = useState<string | null>(currentUrl)
     const [removed, setRemoved] = useState(false)
     // Free the browser's copy of a picked file
     useEffect(
          () => () => {
               if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
          },
          [preview],
     )

     return (
          <Field id={id} label={label} hint={hint} error={error}>
               <div className="flex items-center gap-4">
                    <span
                         className={cn(
                              'flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-paper text-ink-3',
                              ASPECT[aspect],
                         )}
                    >
                         {preview ? (
                              // eslint-disable-next-line @next/next/no-img-element -- local preview or stored image
                              <img src={preview} alt="" className="size-full object-cover" />
                         ) : (
                              <ImagePlus aria-hidden className="size-6" />
                         )}
                    </span>
                    <div className="flex flex-col items-start gap-1.5">
                         <input
                              {...inputProps}
                              ref={fileRef}
                              type="file"
                              accept={accept}
                              className="sr-only"
                              onChange={(e) => {
                                   const file = e.target.files?.[0]
                                   setPreview(file ? URL.createObjectURL(file) : currentUrl)
                                   setRemoved(false)
                                   onPick?.()
                              }}
                         />
                         <button
                              type="button"
                              onClick={() => fileRef.current?.click()}
                              className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {preview ? labels.replace : labels.choose}
                         </button>
                         {preview && (
                              <button
                                   type="button"
                                   onClick={() => {
                                        if (fileRef.current) fileRef.current.value = ''
                                        setPreview(null)
                                        setRemoved(Boolean(currentUrl))
                                   }}
                                   className="text-xs font-semibold text-error hover:underline"
                              >
                                   {labels.remove}
                              </button>
                         )}
                         {removed && <input type="hidden" name={removeName} value="on" />}
                    </div>
               </div>
          </Field>
     )
}
