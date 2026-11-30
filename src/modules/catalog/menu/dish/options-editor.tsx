'use client'

import { Plus, Trash2, X } from 'lucide-react'
import { useId, useState } from 'react'

import type { CatalogContent } from '@/i18n/messages'
import { inputClass } from '@/shared/components/form'
import { cn } from '@/shared/lib/utils'

import { OPTION_TYPES, PRODUCT_LIMITS, type OptionType } from '../../collections/products/constants'
import type { MenuOptionGroup } from '../../types'

type Text = { en: string; km: string; zh: string }
type ChoiceState = { key: string; name: Text; priceDelta: string }
type GroupState = {
     key: string
     name: Text
     type: OptionType
     required: boolean
     choices: ChoiceState[]
}

const text = (t?: { en: string; km?: string | null; zh?: string | null }): Text => ({
     en: t?.en ?? '',
     km: t?.km ?? '',
     zh: t?.zh ?? '',
})
let next = 0
const newKey = () => `k${++next}`
const newChoice = (): ChoiceState => ({ key: newKey(), name: text(), priceDelta: '0' })

/**
 * Option groups of a dish (guide S03): "Portion · pick one" / "Add-ons · pick any", each choice
 * with an extra price. Edited here, sent as ONE hidden JSON field (`name`), checked by dishSchema.
 */
export function OptionsEditor({
     name,
     initial,
     error,
     copy,
     onChange,
}: {
     name: string
     initial: MenuOptionGroup[]
     error?: string
     copy: CatalogContent['dishForm']['options']
     onChange?: () => void
}) {
     const uid = useId()
     const [groups, setGroups] = useState<GroupState[]>(() =>
          initial.map((g) => ({
               key: newKey(),
               name: text(g.name),
               type: g.type,
               required: g.required,
               choices: g.choices.map((c) => ({
                    key: newKey(),
                    name: text(c.name),
                    priceDelta: String(c.priceDelta),
               })),
          })),
     )

     const update = (key: string, change: (g: GroupState) => GroupState) => {
          setGroups((all) => all.map((g) => (g.key === key ? change(g) : g)))
          onChange?.()
     }
     const updateChoice = (groupKey: string, choiceKey: string, change: Partial<ChoiceState>) =>
          update(groupKey, (g) => ({
               ...g,
               choices: g.choices.map((c) => (c.key === choiceKey ? { ...c, ...change } : c)),
          }))

     return (
          <section aria-labelledby={`${uid}-title`} className="space-y-3">
               <div>
                    <h3 id={`${uid}-title`} className="text-sm font-semibold text-ink">
                         {copy.title}
                    </h3>
                    <p className="text-xs text-ink-3">{copy.hint}</p>
               </div>
               <input
                    type="hidden"
                    name={name}
                    value={JSON.stringify(
                         groups.map(({ key: _k, ...g }) => ({
                              ...g,
                              choices: g.choices.map(({ key: _c, ...c }) => c),
                         })),
                    )}
               />

               {groups.map((g, gi) => (
                    <div
                         key={g.key}
                         className="space-y-3 rounded-2xl border border-line bg-paper/50 p-3"
                    >
                         <div className="flex items-start gap-2">
                              <label className="min-w-0 flex-1">
                                   <span className="sr-only">{copy.groupName}</span>
                                   <input
                                        value={g.name.en}
                                        maxLength={PRODUCT_LIMITS.optionName}
                                        placeholder={copy.groupPlaceholder}
                                        aria-label={`${copy.groupName} ${gi + 1}`}
                                        onChange={(e) =>
                                             update(g.key, (x) => ({
                                                  ...x,
                                                  name: { ...x.name, en: e.target.value },
                                             }))
                                        }
                                        className={cn(inputClass, 'h-10 font-semibold')}
                                   />
                              </label>
                              <button
                                   type="button"
                                   aria-label={copy.removeGroup}
                                   title={copy.removeGroup}
                                   onClick={() => {
                                        setGroups((all) => all.filter((x) => x.key !== g.key))
                                        onChange?.()
                                   }}
                                   className="flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-white hover:text-error"
                              >
                                   <Trash2 aria-hidden className="size-4" />
                              </button>
                         </div>

                         <div className="flex flex-wrap items-center gap-2">
                              {OPTION_TYPES.map((type) => (
                                   <button
                                        key={type}
                                        type="button"
                                        aria-pressed={g.type === type}
                                        onClick={() => update(g.key, (x) => ({ ...x, type }))}
                                        className={cn(
                                             'rounded-full border px-3 py-1 text-xs font-semibold',
                                             g.type === type
                                                  ? 'border-ink bg-ink text-white'
                                                  : 'border-line bg-white text-ink-2 hover:bg-paper',
                                        )}
                                   >
                                        {copy[type]}
                                   </button>
                              ))}
                              {g.type === 'single' && (
                                   <label className="ml-1 flex items-center gap-1.5 text-xs text-ink-2">
                                        <input
                                             type="checkbox"
                                             checked={g.required}
                                             onChange={(e) =>
                                                  update(g.key, (x) => ({
                                                       ...x,
                                                       required: e.target.checked,
                                                  }))
                                             }
                                             className="size-4 accent-brand-700"
                                        />
                                        {copy.required}
                                   </label>
                              )}
                         </div>

                         <ul className="space-y-2">
                              {g.choices.map((c, ci) => (
                                   <li key={c.key} className="flex items-center gap-2">
                                        <input
                                             value={c.name.en}
                                             maxLength={PRODUCT_LIMITS.optionName}
                                             placeholder={copy.choicePlaceholder}
                                             aria-label={`${copy.choiceName} ${ci + 1}`}
                                             onChange={(e) =>
                                                  updateChoice(g.key, c.key, {
                                                       name: { ...c.name, en: e.target.value },
                                                  })
                                             }
                                             className={cn(inputClass, 'h-10 min-w-0 flex-1')}
                                        />
                                        <label className="relative w-28 shrink-0">
                                             <span className="sr-only">{copy.priceDelta}</span>
                                             <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-3">
                                                  +$
                                             </span>
                                             <input
                                                  value={c.priceDelta}
                                                  inputMode="decimal"
                                                  aria-label={`${copy.priceDelta} ${ci + 1}`}
                                                  onChange={(e) =>
                                                       updateChoice(g.key, c.key, {
                                                            priceDelta: e.target.value,
                                                       })
                                                  }
                                                  className={cn(inputClass, 'tabular h-10 pl-8')}
                                             />
                                        </label>
                                        <button
                                             type="button"
                                             aria-label={copy.removeChoice}
                                             title={copy.removeChoice}
                                             disabled={g.choices.length === 1}
                                             onClick={() =>
                                                  update(g.key, (x) => ({
                                                       ...x,
                                                       choices: x.choices.filter(
                                                            (y) => y.key !== c.key,
                                                       ),
                                                  }))
                                             }
                                             className="flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-white hover:text-ink disabled:opacity-30"
                                        >
                                             <X aria-hidden className="size-4" />
                                        </button>
                                   </li>
                              ))}
                         </ul>

                         <button
                              type="button"
                              disabled={g.choices.length >= PRODUCT_LIMITS.choicesPerGroup}
                              onClick={() =>
                                   update(g.key, (x) => ({
                                        ...x,
                                        choices: [...x.choices, newChoice()],
                                   }))
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline disabled:opacity-40"
                         >
                              <Plus aria-hidden className="size-3.5" />
                              {copy.addChoice}
                         </button>
                    </div>
               ))}

               {error && (
                    <p role="alert" className="text-xs text-error">
                         {error}
                    </p>
               )}

               <button
                    type="button"
                    disabled={groups.length >= PRODUCT_LIMITS.optionGroups}
                    onClick={() => {
                         setGroups((all) => [
                              ...all,
                              {
                                   key: newKey(),
                                   name: text(),
                                   type: 'single',
                                   required: false,
                                   choices: [newChoice()],
                              },
                         ])
                         onChange?.()
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-40"
               >
                    <Plus aria-hidden className="size-4" />
                    {copy.addGroup}
               </button>
          </section>
     )
}
