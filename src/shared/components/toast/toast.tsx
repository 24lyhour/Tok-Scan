'use client'

import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import {
     Button,
     Text,
     UNSTABLE_Toast as Toast,
     UNSTABLE_ToastContent as ToastContent,
     UNSTABLE_ToastQueue as ToastQueue,
     UNSTABLE_ToastRegion as ToastRegion,
} from 'react-aria-components'
import { useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { cn } from '@/shared/lib/utils'

export type ToastTone = 'success' | 'error' | 'warning' | 'info'
type ToastMessage = { tone: ToastTone; title: string; description?: string }
export type ToastOptions = {
     /** A second line under the title */
     description?: string
     /** Milliseconds before it closes itself (default: 4 s; errors 8 s). 0 = stays until closed */
     timeout?: number
     /** A progress bar (0–1) under the title; `toast.progress(key, value)` moves it */
     progress?: number
}

/** One queue for the whole app (react-aria: announced to screen readers, F6 jumps to it) */
const queue = new ToastQueue<ToastMessage>({ maxVisibleToasts: 4 })

/** The progress bars of the toasts that have one (0–1), by toast key */
const progressOf = new Map<string, number>()
const progressListeners = new Set<() => void>()

function setProgress(key: string, value: number) {
     progressOf.set(key, Math.min(1, Math.max(0, value)))
     progressListeners.forEach((listener) => listener())
}

function subscribeProgress(listener: () => void) {
     progressListeners.add(listener)
     return () => {
          progressListeners.delete(listener)
     }
}

function show(
     tone: ToastTone,
     title: string,
     { description, timeout, progress }: ToastOptions = {},
) {
     const ms = timeout ?? (tone === 'error' ? 8000 : 4000)
     const key = queue.add({ tone, title, description }, ms > 0 ? { timeout: ms } : undefined)
     if (progress !== undefined) setProgress(key, progress)
     return key
}

/** The bar under a toast's title, filling up as `toast.progress` moves it */
function ToastProgress({ id }: { id: string }) {
     const value = useSyncExternalStore(
          subscribeProgress,
          () => progressOf.get(id),
          () => undefined,
     )
     if (value === undefined) return null
     const percent = Math.round(value * 100)
     return (
          <div
               role="progressbar"
               aria-valuenow={percent}
               aria-valuemin={0}
               aria-valuemax={100}
               className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper"
          >
               <div
                    className="h-full rounded-full bg-progress transition-[width] duration-300"
                    style={{ width: `${percent}%` }}
               />
          </div>
     )
}

/**
 * THE toast for tok-scan — a short message in the corner that closes itself. Call it from any
 * client component (after a server action answers):
 *
 *   toast.success('Changes saved')
 *   toast.error(m.errors[code])
 *   toast.info('Dinner menu starts at 17:00', { description: '…', timeout: 0 })
 *
 * <Toaster /> is mounted once in the root layout (top-right; `position` changes it). Form drawers (TokScanFormModal) already show
 * "Changes saved" after a save.
 */
export const toast = {
     success: (title: string, options?: ToastOptions) => show('success', title, options),
     error: (title: string, options?: ToastOptions) => show('error', title, options),
     warning: (title: string, options?: ToastOptions) => show('warning', title, options),
     info: (title: string, options?: ToastOptions) => show('info', title, options),
     /** Moves a toast's progress bar (0–1; the key `toast.info(…, { progress: 0 })` returned) */
     progress: (key: string, value: number) => setProgress(key, value),
     /** Close one toast early (the key `toast.success(…)` returned) */
     dismiss: (key: string) => {
          queue.close(key)
          progressOf.delete(key)
     },
}

const TONE = {
     success: { icon: CircleCheck, color: 'text-success' },
     error: { icon: CircleAlert, color: 'text-error' },
     warning: { icon: TriangleAlert, color: 'text-saffron-600' },
     info: { icon: Info, color: 'text-progress' },
} as const

export type ToastPosition = 'top-right' | 'top-center' | 'bottom-right' | 'bottom-center'

/** Phones: always full width at the top or bottom. From `sm`: the corner / centre. */
const POSITION: Record<ToastPosition, string> = {
     'top-right': 'top-4 flex-col sm:top-6 sm:right-6 sm:left-auto',
     'top-center': 'top-4 flex-col sm:top-6 sm:left-1/2 sm:-translate-x-1/2',
     'bottom-right': 'bottom-4 flex-col-reverse sm:right-6 sm:bottom-6 sm:left-auto',
     'bottom-center': 'bottom-4 flex-col-reverse sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2',
}

/** Where toasts appear (default: top-right), above modals. Mount once (root layout). */
export function Toaster({ position = 'top-right' }: { position?: ToastPosition }) {
     const { m } = useTranslations('common')
     const fromTop = position.startsWith('top')
     return (
          <ToastRegion
               queue={queue}
               aria-label={m.toast.region}
               className={cn(
                    'fixed inset-x-4 z-[60] flex items-stretch gap-2 outline-none sm:inset-x-auto sm:w-96',
                    POSITION[position],
                    // Newest next to the edge it comes from
                    fromTop ? '[&>*]:slide-in-from-top-2' : '[&>*]:slide-in-from-bottom-2',
               )}
          >
               {({ toast: item }) => {
                    const { icon: Icon, color } = TONE[item.content.tone]
                    return (
                         <Toast
                              toast={item}
                              className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-dialog outline-none animate-in fade-in-0 duration-200 data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                         >
                              <Icon aria-hidden className={cn('mt-0.5 size-5 shrink-0', color)} />
                              <ToastContent className="min-w-0 flex-1">
                                   <Text
                                        slot="title"
                                        className="block text-sm font-semibold text-ink"
                                   >
                                        {item.content.title}
                                   </Text>
                                   {item.content.description && (
                                        <Text
                                             slot="description"
                                             className="mt-0.5 block text-xs text-ink-3"
                                        >
                                             {item.content.description}
                                        </Text>
                                   )}
                                   <ToastProgress id={item.key} />
                              </ToastContent>
                              <Button
                                   slot="close"
                                   aria-label={m.actions.close}
                                   className="-mt-0.5 -mr-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                              >
                                   <X aria-hidden className="size-4" />
                              </Button>
                         </Toast>
                    )
               }}
          </ToastRegion>
     )
}
