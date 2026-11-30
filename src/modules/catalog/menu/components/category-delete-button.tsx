'use client'

import { Trash2 } from 'lucide-react'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { toast } from '@/shared/components/toast'

import type { MenuCategory } from '../../types'
import { deleteCategory } from '../category/actions'

/**
 * 🗑 for one category, with "Delete …?" confirm. A category that still has products can't be
 * deleted (the confirm says so; the server refuses too). The result shows as a toast.
 */
export function CategoryDeleteButton({ category }: { category: MenuCategory }) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.categories
     const common = useTranslations('common').m
     const [pending, startTransition] = useTransition()
     const name = pickText(category.name, locale)

     return (
          <TokScanConfirmModal
               title={interpolate(copy.deleteTitle, { name })}
               description={category.dishes > 0 ? copy.inUse : copy.deleteBody}
               trigger={
                    <Button
                         aria-label={`${copy.delete} · ${name}`}
                         className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-error data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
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
                         {category.dishes === 0 && (
                              <button
                                   type="button"
                                   disabled={pending}
                                   onClick={() =>
                                        startTransition(async () => {
                                             const result = await deleteCategory(category.id)
                                             if (result.ok) toast.success(common.toast.deleted)
                                             else toast.error(m.errors[result.error])
                                             close()
                                        })
                                   }
                                   className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                              >
                                   {copy.delete}
                              </button>
                         )}
                    </>
               )}
          />
     )
}
