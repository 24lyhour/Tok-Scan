'use client'

import { Share2 } from 'lucide-react'

import { toast } from '@/shared/components/toast'
import { cn } from '@/shared/lib/utils'

/**
 * Share a link: the phone's share sheet (Telegram, email, …) where the browser has one, else the
 * link is copied and a toast says so. Hidden when printing.
 */
export function ShareButton({
     url,
     title,
     text,
     labels,
     className,
}: {
     url: string
     title: string
     /** The message shared with the link */
     text?: string
     labels: { share: string; copied: string; failed: string }
     className?: string
}) {
     const share = async () => {
          if (typeof navigator.share === 'function') {
               try {
                    await navigator.share({ title, text, url })
                    return
               } catch (error) {
                    // Closed the share sheet: nothing to do
                    if (error instanceof DOMException && error.name === 'AbortError') return
               }
          }
          try {
               await navigator.clipboard.writeText(url)
               toast.success(labels.copied)
          } catch {
               toast.error(labels.failed)
          }
     }
     return (
          <button
               type="button"
               onClick={share}
               data-share-url={url}
               className={cn(
                    'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper focus-visible:ring-3 focus-visible:ring-brand-300 focus-visible:outline-none print:hidden',
                    className,
               )}
          >
               <Share2 aria-hidden className="size-4" />
               {labels.share}
          </button>
     )
}
