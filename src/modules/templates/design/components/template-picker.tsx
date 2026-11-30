'use client'

import { Check, ExternalLink, Eye, Lock } from 'lucide-react'
import { useOptimistic, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { cn } from '@/shared/lib/utils'

import { TemplatePreview } from '../../menu-templates/components/template-preview'
import {
     FREE_MENU_TEMPLATE,
     MENU_TEMPLATE_IDS,
     MENU_TEMPLATES,
     type MenuTemplateId,
} from '../../menu-templates/registry'
import { chooseMenuTemplate } from '../actions'

/** The 6 templates as cards: live preview, name, best for, Free / ✦ Growth, current / use / locked. */
export function TemplatePicker({
     current,
     unlocked,
     canEdit,
}: {
     current: MenuTemplateId
     /** Templates this restaurant's plan unlocks */
     unlocked: readonly MenuTemplateId[]
     canEdit: boolean
}) {
     const { m } = useTranslations('templates')
     const [selected, setSelected] = useOptimistic(current)
     const [pending, startTransition] = useTransition()
     const [error, setError] = useState<string | null>(null)

     const choose = (id: MenuTemplateId) =>
          startTransition(async () => {
               setError(null)
               setSelected(id)
               try {
                    const result = await chooseMenuTemplate(id)
                    if (!result.ok) setError(m.errors[result.error])
               } catch {
                    // Network or server failure: say so instead of silently going back
                    setError(m.errors.generic)
               }
          })

     return (
          <div className="space-y-4">
               {!canEdit && (
                    <p className="rounded-xl bg-paper px-4 py-3 text-sm text-ink-2">{m.viewOnly}</p>
               )}
               {error && (
                    <p role="alert" className="rounded-xl bg-error/10 px-4 py-3 text-sm text-error">
                         {error}
                    </p>
               )}
               <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {MENU_TEMPLATE_IDS.map((id) => {
                         const text = m.items[id]
                         const isCurrent = selected === id
                         const isUnlocked = unlocked.includes(id)
                         return (
                              <li
                                   key={id}
                                   aria-label={text.name}
                                   className={cn(
                                        'flex flex-col rounded-3xl border bg-white p-4 transition-shadow',
                                        isCurrent
                                             ? 'border-brand-700 ring-3 ring-brand-700/15'
                                             : 'border-line',
                                   )}
                              >
                                   <div className="relative">
                                        <TemplatePreview
                                             template={MENU_TEMPLATES[id]}
                                             sample={m.sample}
                                             className="mx-auto w-full max-w-[15rem]"
                                        />
                                        {!isUnlocked && (
                                             <span className="absolute inset-0 flex items-start justify-end rounded-[22px] bg-white/30 p-2">
                                                  <span className="flex size-8 items-center justify-center rounded-full bg-ink/80 text-white">
                                                       <Lock aria-hidden className="size-4" />
                                                  </span>
                                             </span>
                                        )}
                                   </div>
                                   <a
                                        href={APP_ROUTES.menuPreview(id)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-paper"
                                   >
                                        <Eye aria-hidden className="size-4" />
                                        {m.preview}
                                        <ExternalLink aria-hidden className="size-3.5 text-ink-3" />
                                   </a>
                                   <div className="mt-4 flex items-center justify-between gap-2">
                                        <h2 className="font-bold text-ink">{text.name}</h2>
                                        <span
                                             className={cn(
                                                  'rounded-full px-2 py-0.5 text-xs font-semibold',
                                                  id === FREE_MENU_TEMPLATE
                                                       ? 'bg-success/10 text-success'
                                                       : 'bg-saffron-50 text-saffron-600',
                                             )}
                                        >
                                             {id === FREE_MENU_TEMPLATE ? m.free : m.growth}
                                        </span>
                                   </div>
                                   <p className="mt-1 text-sm text-ink-2">{text.description}</p>
                                   <p className="mt-2 text-xs text-ink-3">
                                        <span className="font-semibold">{m.bestFor}:</span>{' '}
                                        {text.bestFor}
                                   </p>
                                   <div className="mt-auto pt-4">
                                        {isCurrent ? (
                                             <p className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-50 text-sm font-semibold text-brand-700">
                                                  <Check aria-hidden className="size-4" />
                                                  {m.current}
                                             </p>
                                        ) : isUnlocked ? (
                                             <button
                                                  type="button"
                                                  disabled={!canEdit || pending}
                                                  onClick={() => choose(id)}
                                                  className="h-11 w-full rounded-xl bg-brand-700 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
                                             >
                                                  {pending ? m.using : m.use}
                                             </button>
                                        ) : (
                                             <div className="text-center">
                                                  <p className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line text-sm font-semibold text-ink-3">
                                                       <Lock aria-hidden className="size-4" />
                                                       {m.locked}
                                                  </p>
                                                  <p className="mt-1.5 text-xs text-ink-3">
                                                       {m.lockedHint}
                                                  </p>
                                             </div>
                                        )}
                                   </div>
                              </li>
                         )
                    })}
               </ul>
          </div>
     )
}
