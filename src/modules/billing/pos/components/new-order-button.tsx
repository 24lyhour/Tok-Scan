'use client'

import { Plus, ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'

/**
 * "+ New order" on the POS: a takeaway (no table: its own bill, no service charge), or a free table
 * for walk-in guests; its order pad opens. A table that already has guests gets dishes from its
 * own bill ("Add items").
 */
export function NewOrderButton({
     takeawayHref,
     free,
}: {
     takeawayHref: string
     free: { tableId: number; label: string; href: string }[]
}) {
     const { m } = useTranslations('billing')
     const copy = m.pos
     return (
          <TokScanModal
               title={copy.newOrderTitle}
               description={copy.newOrderBody}
               placement="center"
               size="sm"
               trigger={
                    <Button className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800">
                         <Plus aria-hidden className="size-4" />
                         {copy.newOrder}
                    </Button>
               }
          >
               {(close) => (
                    <ModalBody className="space-y-4 pb-5">
                         <Link
                              href={takeawayHref}
                              onClick={close}
                              className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 hover:border-brand-700 hover:bg-brand-50"
                         >
                              <ShoppingBag aria-hidden className="size-5 shrink-0 text-brand-700" />
                              <span className="min-w-0 flex-1">
                                   <span className="block text-sm font-semibold text-ink">
                                        {copy.takeaway}
                                   </span>
                                   <span className="block text-xs text-ink-2">
                                        {copy.takeawayHint}
                                   </span>
                              </span>
                         </Link>
                         {free.length ? (
                              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                                   {free.map((t) => (
                                        <li key={t.tableId}>
                                             <Link
                                                  href={t.href}
                                                  onClick={close}
                                                  aria-label={interpolate(m.desk.table, {
                                                       label: t.label,
                                                  })}
                                                  className="flex h-14 items-center justify-center rounded-xl border border-line bg-white text-base font-bold text-ink hover:border-brand-700 hover:bg-brand-50"
                                             >
                                                  {t.label}
                                             </Link>
                                        </li>
                                   ))}
                              </ul>
                         ) : (
                              <p className="text-sm text-ink-2">{copy.noFree}</p>
                         )}
                    </ModalBody>
               )}
          </TokScanModal>
     )
}
