'use client'

import { Lock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'

import { closeSettledVisit } from '../../desk/close-action'

/** "🔒 Close" on a bill with nothing left to pay (guide p.14): ends the visit, frees the table */
export function CloseVisitButton({ sessionId, name }: { sessionId: number; name: string }) {
     const { m } = useTranslations('billing')
     const router = useRouter()
     const [pending, startTransition] = useTransition()
     const close = () =>
          startTransition(async () => {
               const result = await closeSettledVisit({ sessionId })
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    return
               }
               toast.success(interpolate(m.pos.closed, { name }))
               router.push(APP_ROUTES.pos)
               router.refresh()
          })
     return (
          <button
               type="button"
               disabled={pending}
               onClick={close}
               className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-50"
          >
               <Lock aria-hidden className="size-4" />
               {pending ? m.desk.saving : interpolate(m.pos.close, { name })}
          </button>
     )
}
