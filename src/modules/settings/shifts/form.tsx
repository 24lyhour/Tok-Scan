'use client'

import { Moon, Plus } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import {
     ACCOUNT_IDS,
     type AccountId,
     type DrawerCurrencies,
     type ShiftMode,
} from '@/modules/tenancy/rules'
import {
     ChoiceChips,
     Field,
     FormAlert,
     inputClass,
     SubmitButton,
     TimeSelect,
     Toggle,
     useActionForm,
} from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import { SettingsSection } from '../components/settings-section'
import { validate } from '../validation/errors'
import {
     shiftField,
     type ShiftGroup,
     SHIFTS_FIELDS,
     type ShiftsField,
     shiftsSchema,
} from '../validation/shifts.schema'
import { saveShifts } from './actions'

/** Slots on screen before "Add shift" */
const DEFAULT_SHOWN = 3

/** "22:00" + 240 → "02:00" */
function addMinutes(time: string, minutes: number) {
     const [h = 0, m = 0] = time.split(':').map(Number)
     const total = (h * 60 + m + minutes) % (24 * 60)
     return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export type SlotValues = { id: string; name: string; starts: string; ends: string; active: boolean }
export type ShiftsValues = {
     org: SlotValues[]
     own: SlotValues[]
     mode: ShiftMode
     accounts: Record<AccountId, string>
     drawer: DrawerCurrencies
}

/** Re-mounts the form with the saved data after a save (keyed by `version`); a toast confirms it. */
export function ShiftsEditor({
     version,
     ...props
}: {
     version: string
     outletName: string
     values: ShiftsValues
     canEdit: boolean
}) {
     const common = useTranslations('common').m
     return (
          <ShiftsForm key={version} {...props} onSaved={() => toast.success(common.toast.saved)} />
     )
}

function ShiftsForm({
     outletName,
     values,
     canEdit,
     onSaved,
}: {
     outletName: string
     values: ShiftsValues
     canEdit: boolean
     onSaved: () => void
}) {
     const { m } = useTranslations('settings')
     const copy = m.shifts
     const form = useActionForm({
          action: saveShifts,
          validate: (data) => validate(shiftsSchema, formValues(data)),
          fields: SHIFTS_FIELDS,
          onSuccess: onSaved,
     })
     const [mode, setMode] = useState<ShiftMode>(values.mode)
     const error = (field: ShiftsField) => {
          const code = form.errors[field]
          return code ? m.errors[code] : undefined
     }

     return (
          <form {...form.formProps} className="space-y-5">
               <FormAlert
                    message={
                         !form.hasErrors && form.state.formError
                              ? m.errors[form.state.formError]
                              : undefined
                    }
               />
               <fieldset disabled={!canEdit} className="space-y-5">
                    <SettingsSection title={copy.restaurant} note={copy.restaurantHint}>
                         <ShiftSlots group="org" slots={values.org} form={form} error={error} />
                    </SettingsSection>

                    <SettingsSection
                         title={interpolate(copy.branch, { name: outletName })}
                         note={copy.branchHint}
                    >
                         <ChoiceChips
                              id={form.id('mode')}
                              name="mode"
                              label={interpolate(copy.branch, { name: outletName })}
                              options={[
                                   { value: 'restaurant' as const, label: copy.modes.restaurant },
                                   { value: 'own' as const, label: copy.modes.own },
                              ]}
                              value={mode}
                              onChange={setMode}
                         />
                         {/* Hidden, not removed, so its slots keep what was typed */}
                         <div hidden={mode !== 'own'}>
                              <ShiftSlots
                                   group="own"
                                   slots={values.own}
                                   form={form}
                                   error={error}
                              />
                         </div>
                    </SettingsSection>

                    <SettingsSection
                         title={interpolate(copy.drawer, { name: outletName })}
                         note={copy.drawerHint}
                    >
                         <DrawerCurrencyToggles
                              initial={values.drawer}
                              errorId={form.id('drawerUsd')}
                              error={error('drawerUsd')}
                              onChange={() => form.clearError('drawerUsd')}
                         />
                    </SettingsSection>

                    <SettingsSection title={copy.accounts} note={copy.accountsHint}>
                         <div className="grid gap-4 sm:grid-cols-2">
                              {ACCOUNT_IDS.map((id) => (
                                   <Field
                                        key={id}
                                        id={form.id(id)}
                                        label={copy.accountNames[id]}
                                        error={error(id)}
                                   >
                                        <input
                                             {...form.fieldProps(id)}
                                             defaultValue={values.accounts[id]}
                                             onChange={() => form.clearError(id)}
                                             inputMode="text"
                                             autoComplete="off"
                                             className={inputClass}
                                        />
                                   </Field>
                              ))}
                         </div>
                    </SettingsSection>
               </fieldset>

               {canEdit ? (
                    <div className="flex flex-col-reverse items-center gap-3 sm:flex-row sm:justify-end">
                         <div className="w-full sm:w-48">
                              <SubmitButton
                                   pending={form.pending}
                                   disabled={false}
                                   label={m.save}
                                   pendingLabel={m.saving}
                              />
                         </div>
                    </div>
               ) : (
                    <p className="text-sm text-ink-3">{m.readOnly}</p>
               )}
          </form>
     )
}

/** Dollars · Riel, each on or off (at least one: the save says so) */
function DrawerCurrencyToggles({
     initial,
     errorId,
     error,
     onChange,
}: {
     initial: DrawerCurrencies
     errorId: string
     error?: string
     onChange: () => void
}) {
     const copy = useTranslations('settings').m.shifts
     const [on, setOn] = useState(initial)
     return (
          <div className="space-y-2" data-testid="drawer-currencies">
               {error && (
                    <p role="alert" id={errorId} className="text-sm font-medium text-error">
                         {error}
                    </p>
               )}
               {(['usd', 'khr'] as const).map((currency) => {
                    const label = currency === 'usd' ? copy.drawerUsd : copy.drawerKhr
                    return (
                         <label
                              key={currency}
                              className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-sm font-semibold text-ink"
                         >
                              {label}
                              <Toggle
                                   name={currency === 'usd' ? 'drawerUsd' : 'drawerKhr'}
                                   checked={on[currency]}
                                   onChange={(checked) => {
                                        setOn((o) => ({ ...o, [currency]: checked }))
                                        onChange()
                                   }}
                                   label={label}
                              />
                         </label>
                    )
               })}
          </div>
     )
}

type Form = {
     id: (field: ShiftsField) => string
     fieldProps: (field: ShiftsField) => object
     clearError: (field: ShiftsField) => void
}

/**
 * The shift slots: In use · Name · Starts · Ends (a hint when it ends after midnight). Three show
 * (or as many as are used); "Add shift" opens the next one, up to MAX_SHIFTS, starting where the
 * shift before ends. Unopened slots stay in the form, hidden, so every slot is posted.
 */
function ShiftSlots({
     group,
     slots,
     form,
     error,
}: {
     group: ShiftGroup
     slots: SlotValues[]
     form: Form
     error: (field: ShiftsField) => string | undefined
}) {
     const { m, locale } = useTranslations('settings')
     const copy = m.shifts
     const [rows, setRows] = useState(slots)
     const used = (row: SlotValues) => row.active || row.name.trim() !== ''
     const [shown, setShown] = useState(() =>
          slots.reduce((count, row, i) => (used(row) ? i + 1 : count), DEFAULT_SHOWN),
     )
     const set = (i: number, patch: Partial<SlotValues>) =>
          setRows((all) => all.map((row, j) => (j === i ? { ...row, ...patch } : row)))
     const setError = error(`${group}Shifts`)

     return (
          <div className="space-y-3">
               {setError && (
                    <p
                         role="alert"
                         id={form.id(`${group}Shifts`)}
                         className="text-sm font-medium text-error"
                    >
                         {setError}
                    </p>
               )}
               {rows.map((row, i) => {
                    const n = i + 1
                    const field = (part: 'Id' | 'Name' | 'Starts' | 'Ends' | 'Active') =>
                         shiftField(group, n, part)
                    const title = interpolate(copy.shift, { n: localizeDigits(n, locale) })
                    return (
                         <fieldset
                              key={n}
                              hidden={i >= shown}
                              aria-label={title}
                              className="space-y-3 rounded-xl border border-line p-4 data-[off=true]:bg-paper"
                              data-off={!row.active}
                         >
                              <input type="hidden" name={field('Id')} value={row.id} />
                              <div className="flex items-center justify-between gap-3">
                                   <legend className="text-sm font-semibold text-ink">
                                        {title}
                                   </legend>
                                   <label className="flex items-center gap-2 text-xs text-ink-2">
                                        {copy.active}
                                        <Toggle
                                             name={field('Active')}
                                             checked={row.active}
                                             onChange={(active) => set(i, { active })}
                                             label={`${title} · ${copy.active}`}
                                        />
                                   </label>
                              </div>
                              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10.5rem_10.5rem]">
                                   <Field
                                        id={form.id(field('Name'))}
                                        label={copy.name}
                                        error={error(field('Name'))}
                                   >
                                        <input
                                             {...form.fieldProps(field('Name'))}
                                             value={row.name}
                                             onChange={(e) => {
                                                  set(i, { name: e.target.value })
                                                  form.clearError(field('Name'))
                                             }}
                                             placeholder={copy.placeholders[i] ?? ''}
                                             autoComplete="off"
                                             className={inputClass}
                                        />
                                   </Field>
                                   <Field id={`${group}-${n}-starts`} label={copy.starts}>
                                        <TimeSelect
                                             id={`${group}-${n}-starts`}
                                             name={field('Starts')}
                                             label={`${title} · ${copy.starts}`}
                                             value={row.starts}
                                             onChange={(starts) => set(i, { starts })}
                                             locale={locale}
                                        />
                                   </Field>
                                   <Field id={`${group}-${n}-ends`} label={copy.ends}>
                                        <TimeSelect
                                             id={`${group}-${n}-ends`}
                                             name={field('Ends')}
                                             label={`${title} · ${copy.ends}`}
                                             value={row.ends}
                                             onChange={(ends) => set(i, { ends })}
                                             locale={locale}
                                             note={
                                                  row.ends <= row.starts
                                                       ? copy.overnight
                                                       : undefined
                                             }
                                             noteIcon={Moon}
                                        />
                                   </Field>
                              </div>
                         </fieldset>
                    )
               })}
               {shown < rows.length && (
                    <button
                         type="button"
                         onClick={() => {
                              // The new shift starts where the one before ends, 4 hours long
                              const starts = rows[shown - 1]?.ends ?? '06:00'
                              set(shown, { active: true, starts, ends: addMinutes(starts, 240) })
                              setShown(shown + 1)
                         }}
                         className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-line px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                    >
                         <Plus aria-hidden className="size-4" />
                         {copy.addShift}
                    </button>
               )}
               {!rows.some((r) => r.active) && <p className="text-xs text-ink-3">{copy.noneOn}</p>}
          </div>
     )
}
