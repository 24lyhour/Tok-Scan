'use client'

import { ImagePlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, Toggle } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { formValues } from '@/shared/lib/validation'
import { cn } from '@/shared/lib/utils'

import { PHOTO_TYPES, PRODUCT_BADGES, PRODUCT_LIMITS } from '../../collections/products/constants'
import type { MenuCategory, MenuDish } from '../../types'
import { DISH_FIELDS, dishSchema } from '../../validation/dish.schema'
import { validate } from '../../validation/errors'
import { saveDish } from './actions'
import { OptionsEditor } from './options-editor'

/** Add a dish (no `dish`) or edit one — the side drawer from guide p.9. */
export function DishFormModal({
     isOpen,
     onOpenChange,
     dish,
     categories,
     defaultCategory,
     exchangeRate,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     dish?: MenuDish
     categories: MenuCategory[]
     /** Pre-selected category for a new dish (the one chosen in the side panel) */
     defaultCategory?: number | null
     /** Outlet rate, for the "≈ KHR" hint */
     exchangeRate: number
}) {
     const { m, locale } = useTranslations('catalog')
     const copy = m.dishForm

     return (
          <TokScanFormModal
               layout="drawer"
               size="lg"
               title={dish ? copy.editTitle : copy.addTitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveDish}
               validate={(data) => validate(dishSchema, formValues(data))}
               fields={DISH_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-5 pb-4">
                         {dish && <input type="hidden" name="id" value={dish.id} />}

                         <PhotoField
                              id={form.id('photo')}
                              inputProps={form.fieldProps('photo', { hint: true })}
                              currentUrl={dish?.photo?.url ?? null}
                              error={form.error('photo')}
                              onPick={() => form.clearError('photo')}
                              copy={copy}
                         />

                         <Field
                              id={form.id('nameEn')}
                              label={copy.nameEn}
                              error={form.error('nameEn')}
                              required
                         >
                              <input
                                   {...form.fieldProps('nameEn')}
                                   required
                                   maxLength={PRODUCT_LIMITS.name}
                                   placeholder={copy.namePlaceholder}
                                   defaultValue={dish?.name.en}
                                   onChange={() => form.clearError('nameEn')}
                                   className={inputClass}
                              />
                         </Field>

                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('category')}
                                   label={copy.category}
                                   error={form.error('category')}
                                   required
                              >
                                   <select
                                        {...form.fieldProps('category')}
                                        required
                                        defaultValue={dish?.category ?? defaultCategory ?? ''}
                                        onChange={() => form.clearError('category')}
                                        className={inputClass}
                                   >
                                        <option value="" disabled>
                                             {copy.categoryPlaceholder}
                                        </option>
                                        {categories.map((c) => (
                                             <option key={c.id} value={c.id}>
                                                  {pickText(c.name, locale)}
                                             </option>
                                        ))}
                                   </select>
                              </Field>
                              <PriceField
                                   id={form.id('price')}
                                   inputProps={form.fieldProps('price', { hint: true })}
                                   label={copy.price}
                                   khrLabel={copy.priceKhr}
                                   initial={dish ? String(dish.price) : ''}
                                   exchangeRate={exchangeRate}
                                   error={form.error('price')}
                                   onEdit={() => form.clearError('price')}
                              />
                         </div>

                         <Field
                              id={form.id('descriptionEn')}
                              label={copy.descriptionEn}
                              error={form.error('descriptionEn')}
                         >
                              <textarea
                                   {...form.fieldProps('descriptionEn')}
                                   rows={2}
                                   maxLength={PRODUCT_LIMITS.description}
                                   placeholder={copy.descriptionPlaceholder}
                                   defaultValue={dish?.description?.en ?? ''}
                                   className={cn(inputClass, 'h-auto py-2.5')}
                              />
                         </Field>

                         <details
                              className="rounded-2xl border border-line p-4"
                              open={Boolean(dish?.name.km || dish?.name.zh)}
                         >
                              <summary className="cursor-pointer text-sm font-semibold text-ink">
                                   {copy.translations}
                                   <span className="ml-2 font-normal text-ink-3">
                                        {copy.translationsHint}
                                   </span>
                              </summary>
                              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                   <Field
                                        id={form.id('nameKm')}
                                        label={copy.nameKm}
                                        error={form.error('nameKm')}
                                   >
                                        <input
                                             {...form.fieldProps('nameKm')}
                                             lang="km"
                                             maxLength={PRODUCT_LIMITS.name}
                                             defaultValue={dish?.name.km ?? ''}
                                             className={inputClass}
                                        />
                                   </Field>
                                   <Field
                                        id={form.id('nameZh')}
                                        label={copy.nameZh}
                                        error={form.error('nameZh')}
                                   >
                                        <input
                                             {...form.fieldProps('nameZh')}
                                             lang="zh"
                                             maxLength={PRODUCT_LIMITS.name}
                                             defaultValue={dish?.name.zh ?? ''}
                                             className={inputClass}
                                        />
                                   </Field>
                                   <Field
                                        id={form.id('descriptionKm')}
                                        label={copy.descriptionKm}
                                        error={form.error('descriptionKm')}
                                   >
                                        <textarea
                                             {...form.fieldProps('descriptionKm')}
                                             lang="km"
                                             rows={2}
                                             maxLength={PRODUCT_LIMITS.description}
                                             defaultValue={dish?.description?.km ?? ''}
                                             className={cn(inputClass, 'h-auto py-2.5')}
                                        />
                                   </Field>
                                   <Field
                                        id={form.id('descriptionZh')}
                                        label={copy.descriptionZh}
                                        error={form.error('descriptionZh')}
                                   >
                                        <textarea
                                             {...form.fieldProps('descriptionZh')}
                                             lang="zh"
                                             rows={2}
                                             maxLength={PRODUCT_LIMITS.description}
                                             defaultValue={dish?.description?.zh ?? ''}
                                             className={cn(inputClass, 'h-auto py-2.5')}
                                        />
                                   </Field>
                              </div>
                         </details>

                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('badge')}
                                   label={copy.badge}
                                   error={form.error('badge')}
                              >
                                   <select
                                        {...form.fieldProps('badge')}
                                        defaultValue={dish?.badge ?? 'none'}
                                        className={inputClass}
                                   >
                                        {PRODUCT_BADGES.map((b) => (
                                             <option key={b} value={b}>
                                                  {copy.badges[b]}
                                             </option>
                                        ))}
                                   </select>
                              </Field>
                              <Field
                                   id={form.id('prepMinutes')}
                                   label={copy.prepMinutes}
                                   error={form.error('prepMinutes')}
                              >
                                   <input
                                        {...form.fieldProps('prepMinutes')}
                                        inputMode="numeric"
                                        defaultValue={dish?.prepMinutes ?? ''}
                                        onChange={() => form.clearError('prepMinutes')}
                                        className={cn(inputClass, 'tabular')}
                                   />
                              </Field>
                         </div>

                         <div className="space-y-3 rounded-2xl border border-line p-4">
                              <SwitchRow
                                   name="available"
                                   label={copy.available}
                                   hint={copy.availableHint}
                                   initial={dish?.available ?? true}
                              />
                              <SwitchRow
                                   name="draft"
                                   label={copy.draft}
                                   hint={copy.draftHint}
                                   initial={dish?.status === 'draft'}
                              />
                         </div>

                         <OptionsEditor
                              name="optionGroups"
                              initial={dish?.optionGroups ?? []}
                              error={form.error('optionGroups')}
                              copy={copy.options}
                              onChange={() => form.clearError('optionGroups')}
                         />
                    </div>
               )}
          </TokScanFormModal>
     )
}

/** Toggle with a label and a hint line; posts "on" / "off" under `name`. */
function SwitchRow({
     name,
     label,
     hint,
     initial,
}: {
     name: string
     label: string
     hint: string
     initial: boolean
}) {
     const [on, setOn] = useState(initial)
     return (
          <div className="flex items-start justify-between gap-4">
               <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{label}</p>
                    <p className="text-xs text-ink-3">{hint}</p>
               </div>
               <Toggle name={name} checked={on} onChange={setOn} label={label} />
          </div>
     )
}

/** Price in USD with a live "≈ KHR 26,700" hint at the outlet's rate. */
function PriceField({
     id,
     inputProps,
     label,
     khrLabel,
     initial,
     exchangeRate,
     error,
     onEdit,
}: {
     id: string
     inputProps: object
     label: string
     khrLabel: string
     initial: string
     exchangeRate: number
     error?: string
     onEdit: () => void
}) {
     const [value, setValue] = useState(initial)
     const usd = Number(value.replace(/,/g, ''))
     const hint =
          value && Number.isFinite(usd) && usd >= 0
               ? interpolate(khrLabel, { amount: formatMoney(usdToKhr(usd, exchangeRate), 'KHR') })
               : undefined
     return (
          <Field id={id} label={label} hint={hint} error={error} required>
               <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3">
                         $
                    </span>
                    <input
                         {...inputProps}
                         required
                         inputMode="decimal"
                         value={value}
                         onChange={(e) => {
                              setValue(e.target.value)
                              onEdit()
                         }}
                         className={cn(inputClass, 'tabular pl-7')}
                    />
               </div>
          </Field>
     )
}

/** Photo with preview: choose / replace, or remove the current one. */
function PhotoField({
     id,
     inputProps,
     currentUrl,
     error,
     onPick,
     copy,
}: {
     id: string
     inputProps: object
     currentUrl: string | null
     error?: string
     onPick: () => void
     copy: {
          photo: string
          photoHint: string
          choosePhoto: string
          replacePhoto: string
          removePhoto: string
     }
}) {
     const fileRef = useRef<HTMLInputElement>(null)
     const [preview, setPreview] = useState<string | null>(currentUrl)
     const [removed, setRemoved] = useState(false)
     // Free the browser's copy of a picked file
     useEffect(
          () => () => {
               if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
          },
          [preview],
     )

     return (
          <Field id={id} label={copy.photo} hint={copy.photoHint} error={error}>
               <div className="flex items-center gap-4">
                    <span className="flex aspect-[4/3] w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-paper text-ink-3">
                         {preview ? (
                              // eslint-disable-next-line @next/next/no-img-element -- local preview or stored photo
                              <img src={preview} alt="" className="size-full object-cover" />
                         ) : (
                              <ImagePlus aria-hidden className="size-6" />
                         )}
                    </span>
                    <div className="flex flex-col items-start gap-1.5">
                         <input
                              {...inputProps}
                              ref={fileRef}
                              type="file"
                              accept={PHOTO_TYPES.join(',')}
                              className="sr-only"
                              onChange={(e) => {
                                   const file = e.target.files?.[0]
                                   setPreview(file ? URL.createObjectURL(file) : currentUrl)
                                   setRemoved(false)
                                   onPick()
                              }}
                         />
                         <button
                              type="button"
                              onClick={() => fileRef.current?.click()}
                              className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {preview ? copy.replacePhoto : copy.choosePhoto}
                         </button>
                         {preview && (
                              <button
                                   type="button"
                                   onClick={() => {
                                        if (fileRef.current) fileRef.current.value = ''
                                        setPreview(null)
                                        setRemoved(Boolean(currentUrl))
                                   }}
                                   className="text-xs font-semibold text-error hover:underline"
                              >
                                   {copy.removePhoto}
                              </button>
                         )}
                         {removed && <input type="hidden" name="removePhoto" value="on" />}
                    </div>
               </div>
          </Field>
     )
}
