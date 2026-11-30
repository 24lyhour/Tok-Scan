'use client'

import { Trash2 } from 'lucide-react'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'

import type { MenuSummary } from '../../types'
import { deleteMenu } from '../menus/actions'

/** 🗑 for one menu, with "Delete …?" confirm; the result shows as a toast. */
export function MenuDeleteButton({ menu }: { menu: MenuSummary }) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.menus
     const common = useTranslations('common').m
     const [pending, startTransition] = useTransition()
     const name = pickText(menu.name, locale)

     return (
          <TokScanConfirmModal
               title={interpolate(copy.deleteTitle, { name })}
               description={copy.deleteBody}
               trigger={
                    <Button
                         aria-label={`${copy.delete} · ${name}`}
                         className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-error data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                    >
                         <Trash2 aria-hidden className="size-3.5" />
                    </Button>
               }
               actions={(close) => (
                    <>
                         <button
                              type="button"
                              onClick={close}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {common.actions.cancel}
                         </button>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                   startTransition(async () => {
                                        const result = await deleteMenu(menu.id)
                                        if (result.ok) toast.success(common.toast.deleted)
                                        else toast.error(m.errors[result.error])
                                        close()
                                   })
                              }
                              className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                         >
                              {copy.delete}
                         </button>
                    </>
               )}
          />
     )
}
