'use client'

import { ChevronDown, Info } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { OUTLET_LIMITS } from '@/modules/tenancy/rules'
import { Field, inputClass } from '@/shared/components/form'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'

import {
     createOutlet,
     type NewOutletInput,
     outletCopyOptions,
     type OutletCopyOptions,
} from './outlet-actions'

type Copy = NewOutletInput['copy']

/** Nothing is copied until the owner ticks it */
const NOTHING: Copy = {
     settings: false,
     categories: [],
     dishes: false,
     prices: false,
     stockItems: false,
     stockLocations: false,
     tables: false,
}

const button =
     'flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-colors duration-120 disabled:cursor-not-allowed disabled:opacity-60'

/**
 * Switcher → "Create outlet": the new branch's name, address and phone, then "Copy from <the outlet
 * the owner works in>" — settings, menu categories (each one), their dishes, its own prices, stock
 * items, stock locations, tables. NOTHING is copied unless ticked (Available in, decided
 * 2026-12-13). What's typed and ticked is kept until created or cancelled; the owner then works in
 * the new outlet.
 */
export function CreateOutlet({ onClose }: { onClose: () => void }) {
     const { m, locale } = useTranslations('workspace')
     const copy = m.switcher.create
     const router = useRouter()
     const [name, setName, clearName] = usePersistedState('tok-scan:new-outlet:name', '')
     const [address, setAddress, clearAddress] = usePersistedState(
          'tok-scan:new-outlet:address',
          '',
     )
     const [phone, setPhone, clearPhone] = usePersistedState('tok-scan:new-outlet:phone', '')
     const [ticked, setTicked, clearTicked] = usePersistedState<Copy>(
          'tok-scan:new-outlet:copy',
          NOTHING,
     )
     const [options, setOptions] = useState<OutletCopyOptions | null>(null)
     const [showCategories, setShowCategories] = useState(false)
     const [pending, start] = useTransition()

     // What the current outlet has to copy (counts and its categories)
     useEffect(() => {
          let live = true
          void outletCopyOptions().then((result) => {
               if (!live) return
               if (result.ok) setOptions(result.options)
               else toast.error(m.switcher.errors[result.error])
          })
          return () => {
               live = false
          }
     }, [m.switcher.errors])

     const clearAll = () => {
          clearName()
          clearAddress()
          clearPhone()
          clearTicked()
     }
     const cancel = () => {
          clearAll()
          onClose()
     }

     const set = (patch: Partial<Copy>) => setTicked((t) => withRules({ ...t, ...patch }))
     const allCategories = options?.categories.map((c) => c.id) ?? []
     const everything: Copy | null = options && {
          settings: true,
          categories: allCategories,
          dishes: options.dishes > 0,
          prices: options.prices > 0,
          stockItems: options.stockItems > 0,
          stockLocations: options.stockLocations > 0,
          tables: options.tables > 0,
     }
     const allTicked =
          everything !== null && JSON.stringify(withRules(ticked)) === JSON.stringify(everything)

     const submit = (event: React.FormEvent) => {
          event.preventDefault()
          start(async () => {
               const result = await createOutlet({ name, address, phone, copy: withRules(ticked) })
               if (!result.ok) {
                    toast.error(m.switcher.errors[result.error])
                    if (result.error === 'limit') router.refresh()
                    return
               }
               clearAll()
               onClose()
               toast.success(interpolate(copy.created, { outlet: result.name }))
               router.refresh()
          })
     }

     const from = options?.from ?? ''
     const t = withRules(ticked)
     const chosenDishes =
          options?.categories
               .filter((c) => t.categories.includes(c.id))
               .reduce((sum, c) => sum + c.dishes, 0) ?? 0

     return (
          <TokScanModal
               isOpen
               onOpenChange={(open) => !open && cancel()}
               title={copy.title}
               size="lg"
          >
               <form
                    onSubmit={submit}
                    data-testid="create-outlet"
                    // The fields scroll; Cancel / Create stay at the bottom (ModalBody / ModalFooter)
                    className="flex min-h-0 flex-1 flex-col"
               >
                    <ModalBody className="space-y-5 pb-4">
                         <Field id="new-outlet-name" label={copy.name} required>
                              <input
                                   id="new-outlet-name"
                                   value={name}
                                   onChange={(e) => setName(e.target.value)}
                                   maxLength={OUTLET_LIMITS.name}
                                   required
                                   autoFocus
                                   className={inputClass}
                              />
                         </Field>
                         <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                              <Field id="new-outlet-address" label={copy.address}>
                                   <input
                                        id="new-outlet-address"
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        maxLength={OUTLET_LIMITS.address}
                                        className={inputClass}
                                   />
                              </Field>
                              <Field id="new-outlet-phone" label={copy.phone}>
                                   <input
                                        id="new-outlet-phone"
                                        type="tel"
                                        inputMode="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        maxLength={30}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>

                         <fieldset
                              data-testid="copy-from"
                              className="space-y-1 rounded-2xl border border-line p-4"
                              disabled={!options}
                         >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                                   <legend className="text-sm font-semibold text-ink">
                                        {interpolate(copy.copyFrom, { outlet: from })}
                                   </legend>
                                   {everything && (
                                        <button
                                             type="button"
                                             onClick={() =>
                                                  setTicked(allTicked ? NOTHING : everything)
                                             }
                                             className="text-sm font-semibold text-brand-700 hover:underline"
                                        >
                                             {allTicked ? copy.tickNone : copy.tickAll}
                                        </button>
                                   )}
                              </div>
                              <p className="pb-2 text-xs text-ink-3">{copy.copyHint}</p>

                              <CopyRow
                                   label={copy.settings}
                                   hint={copy.settingsHint}
                                   checked={t.settings}
                                   onChange={(on) => set({ settings: on })}
                              />

                              <CopyRow
                                   label={copy.categories}
                                   hint={interpolate(copy.categoriesCount, {
                                        ticked: t.categories.length,
                                        total: allCategories.length,
                                   })}
                                   checked={
                                        allCategories.length > 0 &&
                                        t.categories.length === allCategories.length
                                   }
                                   partly={
                                        t.categories.length > 0 &&
                                        t.categories.length < allCategories.length
                                   }
                                   disabled={allCategories.length === 0}
                                   onChange={(on) => set({ categories: on ? allCategories : [] })}
                                   extra={
                                        allCategories.length > 0 && (
                                             <button
                                                  type="button"
                                                  aria-expanded={showCategories}
                                                  onClick={() => setShowCategories((s) => !s)}
                                                  className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                                             >
                                                  {copy.chooseCategories}
                                                  <ChevronDown
                                                       aria-hidden
                                                       className={cn(
                                                            'size-3.5 transition-transform',
                                                            showCategories && 'rotate-180',
                                                       )}
                                                  />
                                             </button>
                                        )
                                   }
                              />
                              {showCategories && options && (
                                   <ul className="ms-7 grid gap-0.5 rounded-xl bg-paper p-2 sm:grid-cols-2">
                                        {options.categories.map((c) => (
                                             <li key={c.id}>
                                                  <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink hover:bg-white">
                                                       <input
                                                            type="checkbox"
                                                            checked={t.categories.includes(c.id)}
                                                            onChange={(e) =>
                                                                 set({
                                                                      categories: e.target.checked
                                                                           ? [...t.categories, c.id]
                                                                           : t.categories.filter(
                                                                                  (id) =>
                                                                                       id !== c.id,
                                                                             ),
                                                                 })
                                                            }
                                                            className="size-4 accent-brand-700"
                                                       />
                                                       <span className="min-w-0 flex-1 truncate">
                                                            {pickText(c.name, locale)}
                                                       </span>
                                                       <span className="tabular text-xs text-ink-3">
                                                            {c.dishes}
                                                       </span>
                                                  </label>
                                             </li>
                                        ))}
                                   </ul>
                              )}

                              <CopyRow
                                   nested
                                   label={copy.dishes}
                                   hint={interpolate(copy.dishesHint, {
                                        outlet: from,
                                        count: chosenDishes,
                                   })}
                                   checked={t.dishes}
                                   disabled={t.categories.length === 0 || chosenDishes === 0}
                                   onChange={(on) => set({ dishes: on })}
                              />
                              <CopyRow
                                   nested
                                   label={interpolate(copy.prices, { outlet: from })}
                                   hint={copy.pricesHint}
                                   checked={t.prices}
                                   disabled={!t.dishes || (options?.prices ?? 0) === 0}
                                   onChange={(on) => set({ prices: on })}
                              />
                              <CopyRow
                                   label={copy.stockItems}
                                   hint={interpolate(copy.stockItemsHint, {
                                        count: options?.stockItems ?? 0,
                                   })}
                                   checked={t.stockItems}
                                   disabled={(options?.stockItems ?? 0) === 0}
                                   onChange={(on) => set({ stockItems: on })}
                              />
                              <CopyRow
                                   label={copy.stockLocations}
                                   hint={interpolate(copy.stockLocationsHint, {
                                        count: options?.stockLocations ?? 0,
                                   })}
                                   checked={t.stockLocations}
                                   disabled={(options?.stockLocations ?? 0) === 0}
                                   onChange={(on) => set({ stockLocations: on })}
                              />
                              <CopyRow
                                   label={copy.tables}
                                   hint={interpolate(copy.tablesHint, {
                                        count: options?.tables ?? 0,
                                   })}
                                   checked={t.tables}
                                   disabled={(options?.tables ?? 0) === 0}
                                   onChange={(on) => set({ tables: on })}
                              />
                         </fieldset>

                         <p className="flex items-start gap-2 rounded-xl bg-paper px-4 py-3 text-sm text-ink-2">
                              <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" />
                              {copy.staffNote}
                         </p>
                    </ModalBody>
                    <ModalFooter>
                         <button
                              type="button"
                              onClick={cancel}
                              className={cn(
                                   button,
                                   'border border-line bg-white text-ink hover:bg-paper',
                              )}
                         >
                              {copy.cancel}
                         </button>
                         <button
                              type="submit"
                              disabled={pending || name.trim() === ''}
                              className={cn(button, 'bg-brand-700 text-white hover:bg-brand-800')}
                         >
                              {copy.submit}
                         </button>
                    </ModalFooter>
               </form>
          </TokScanModal>
     )
}

/** Dishes need their categories; the outlet's own prices need the dishes */
function withRules(c: Copy): Copy {
     const dishes = c.dishes && c.categories.length > 0
     return { ...c, dishes, prices: c.prices && dishes }
}

/** One "Copy from" tick: label, what it copies, greyed out when there is nothing to copy */
function CopyRow({
     label,
     hint,
     checked,
     partly = false,
     disabled = false,
     nested = false,
     onChange,
     extra,
}: {
     label: string
     hint: string
     checked: boolean
     /** Some of a list ticked (Menu categories) */
     partly?: boolean
     disabled?: boolean
     /** Under Menu categories */
     nested?: boolean
     onChange: (on: boolean) => void
     extra?: React.ReactNode
}) {
     return (
          <div className={cn('flex items-start gap-3 rounded-xl px-2 py-2', nested && 'ms-7')}>
               <label
                    className={cn(
                         'flex min-w-0 flex-1 cursor-pointer items-start gap-3',
                         disabled && 'cursor-not-allowed opacity-50',
                    )}
               >
                    <input
                         type="checkbox"
                         checked={checked && !disabled}
                         disabled={disabled}
                         ref={(el) => {
                              if (el) el.indeterminate = partly && !disabled
                         }}
                         onChange={(e) => onChange(e.target.checked)}
                         className="mt-0.5 size-4 shrink-0 accent-brand-700"
                    />
                    <span className="min-w-0">
                         <span className="block text-sm font-semibold text-ink">{label}</span>
                         <span className="block text-xs text-ink-3">{hint}</span>
                    </span>
               </label>
               {extra}
          </div>
     )
}
