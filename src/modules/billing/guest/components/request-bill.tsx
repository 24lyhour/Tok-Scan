'use client'

import { ReceiptText } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'

import { requestBill } from '../actions'

/**
 * The guest's "Request bill" (saffron, guide S06): staff see "Bill requested"; this phone then
 * keeps the bill's private link (`v`) so it can show the receipt once paid.
 */
export function RequestBill({
     org,
     table,
     tableKey,
     lang,
}: {
     org: string
     table: string
     tableKey: string
     lang: string
}) {
     const { m } = useTranslations('billing')
     const router = useRouter()
     const [pending, startTransition] = useTransition()
     return (
          <button
               type="button"
               disabled={pending}
               onClick={() =>
                    startTransition(async () => {
                         const result = await requestBill({ org, table, key: tableKey })
                         if (!result.ok) {
                              toast.error(m.errors[result.error])
                              return
                         }
                         router.replace(
                              `?${new URLSearchParams({ k: tableKey, lang, v: result.link })}`,
                         )
                    })
               }
               className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-600 disabled:opacity-60"
          >
               <ReceiptText aria-hidden className="size-4" />
               {m.guest.request}
          </button>
     )
}
