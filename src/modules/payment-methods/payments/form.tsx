'use client'

import {
     CheckCircle2,
     CircleDashed,
     Copy,
     Lock,
     LockOpen,
     PlugZap,
     TriangleAlert,
     XCircle,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { SettingsSection } from '@/modules/settings/rules'
import {
     Field,
     FormAlert,
     inputClass,
     PasswordInput,
     SubmitButton,
     SwitchRow,
     Toggle,
     useActionForm,
} from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { cn } from '@/shared/lib/utils'
import { formatDateTime } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import type { AbaPaywayView } from '../types'
import { validate } from '../validation/errors'
import {
     ABA_PAYWAY_FIELDS,
     type AbaPaywayField,
     abaPaywaySchema,
} from '../validation/payment-method.schema'
import { saveAbaPayway, setAbaActive, testAbaPayway } from './actions'

const secondary =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60'

/**
 * Settings → Payments → ABA PayWay (Module 4, decided 2026-12-07): 1 the keys (merchant ID, API
 * key, sandbox / live) · 2 Test connection · 3 "Guests can pay with ABA" — on only after a
 * successful test. What to give ABA (domain, callback URL) is shown with a Copy button.
 * Saved keys are LOCKED (shown read-only): changing them takes "Change keys" first, with a warning —
 * a wrong merchant ID would send guests' payments nowhere, so it is never edited by mistake.
 */
export function AbaPaywaySettings({
     view,
     callbackUrl,
     domain,
     canEdit,
}: {
     view: AbaPaywayView | null
     /** Where ABA confirms payments (whitelisted by ABA) */
     callbackUrl: string
     domain: string
     canEdit: boolean
}) {
     const { m, locale } = useTranslations('paymentMethods')
     const common = useTranslations('common').m
     const copy = m.aba
     const router = useRouter()
     // Locked once saved; the lock button next to the form unlocks it (and locks it again)
     const [editing, setEditing] = useState(!view?.merchantId)
     const locked = !!view && !editing
     // Locking again puts the saved values back (the boxes are re-drawn)
     const [formKey, setFormKey] = useState(0)
     const relock = () => {
          setEditing(false)
          setFormKey((k) => k + 1)
     }
     const form = useActionForm({
          action: saveAbaPayway,
          validate: (data) => validate(abaPaywaySchema, formValues(data)),
          fields: ABA_PAYWAY_FIELDS,
          onSuccess: () => {
               toast.success(common.states.saved)
               setEditing(false)
               router.refresh()
          },
     })
     const error = (field: AbaPaywayField) => {
          const code = form.errors[field]
          return code ? m.errors[code] : undefined
     }
     const [testing, startTest] = useTransition()
     const [switching, startSwitch] = useTransition()
     const [active, setActive] = useState(view?.active ?? false)

     const test = () =>
          startTest(async () => {
               const result = await testAbaPayway()
               if (result.ok) toast.success(copy.testOk)
               else toast.error(copy.testFailed)
               router.refresh()
          })
     const flip = (on: boolean) => {
          setActive(on)
          startSwitch(async () => {
               const result = await setAbaActive(on)
               if (!result.ok) {
                    setActive(!on)
                    toast.error(m.errors[result.error])
               } else toast.success(common.states.saved)
          })
     }
     const copyText = (value: string) => {
          void navigator.clipboard.writeText(value).then(() => toast.success(copy.copied))
     }

     return (
          <div className="space-y-5">
               <SettingsSection title={copy.title} note={copy.note}>
                    {/* The lock, next to the form: locked = the boxes can't be changed */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                         <KeysState
                              state={!view ? 'new' : locked ? 'locked' : 'unlocked'}
                              copy={copy}
                         />
                         {canEdit && (
                              <button
                                   type="button"
                                   // Nothing saved yet: nothing to lock — "Save and lock" does it
                                   disabled={!view}
                                   title={!view ? copy.lockAfterSave : undefined}
                                   onClick={() => (locked ? setEditing(true) : relock())}
                                   aria-pressed={!locked}
                                   className={secondary}
                              >
                                   {locked ? (
                                        <LockOpen aria-hidden className="size-4" />
                                   ) : (
                                        <Lock aria-hidden className="size-4" />
                                   )}
                                   {!view ? copy.lockNew : locked ? copy.change : copy.cancel}
                              </button>
                         )}
                    </div>
                    <form key={formKey} {...form.formProps} className="space-y-4">
                         <fieldset
                              disabled={!canEdit || locked}
                              className={cn('space-y-4', locked && 'opacity-70')}
                         >
                              {view && !locked && (
                                   <p className="flex items-start gap-2 rounded-xl bg-saffron-50 p-3 text-sm text-ink">
                                        <TriangleAlert
                                             aria-hidden
                                             className="mt-0.5 size-4 shrink-0 text-saffron-600"
                                        />
                                        {copy.changeWarning}
                                   </p>
                              )}
                              <FormAlert
                                   message={
                                        !form.hasErrors && form.state.formError
                                             ? m.errors[form.state.formError]
                                             : undefined
                                   }
                              />
                              <Field
                                   id={form.id('merchantId')}
                                   label={copy.merchantId}
                                   hint={copy.merchantIdHint}
                                   error={error('merchantId')}
                                   required={!locked}
                              >
                                   <div className="relative">
                                        <input
                                             id={form.id('merchantId')}
                                             name="merchantId"
                                             required
                                             autoComplete="off"
                                             defaultValue={view?.merchantId ?? ''}
                                             aria-invalid={!!error('merchantId')}
                                             className={cn(inputClass, locked && 'pr-10')}
                                        />
                                        {locked && <FieldLock />}
                                   </div>
                              </Field>
                              <Field
                                   id={form.id('apiKey')}
                                   label={copy.apiKey}
                                   hint={
                                        locked
                                             ? view?.hasKey
                                                  ? copy.keySaved
                                                  : copy.keyMissing
                                             : view?.hasKey
                                               ? copy.apiKeyKeep
                                               : copy.apiKeyHint
                                   }
                                   error={error('apiKey')}
                                   required={!locked && !view?.hasKey}
                              >
                                   {locked ? (
                                        <div className="relative">
                                             <input
                                                  id={form.id('apiKey')}
                                                  readOnly
                                                  value="••••••••••••"
                                                  className={cn(inputClass, 'pr-10')}
                                             />
                                             <FieldLock />
                                        </div>
                                   ) : (
                                        <PasswordInput
                                             id={form.id('apiKey')}
                                             name="apiKey"
                                             required={!view?.hasKey}
                                             autoComplete="new-password"
                                             placeholder={view?.hasKey ? '••••••••••••' : ''}
                                             aria-invalid={!!error('apiKey')}
                                             showLabel={copy.show}
                                             hideLabel={copy.hide}
                                        />
                                   )}
                              </Field>
                              <SwitchRow
                                   name="sandbox"
                                   label={copy.sandbox}
                                   hint={copy.sandboxHint}
                                   initial={view?.sandbox ?? true}
                              />
                              {locked ? (
                                   <p className="flex items-start gap-2 text-xs text-ink-3">
                                        <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                                        {copy.lockedNote}
                                   </p>
                              ) : (
                                   <>
                                        {!view && (
                                             <p className="flex items-start gap-2 text-xs text-ink-3">
                                                  <Lock
                                                       aria-hidden
                                                       className="mt-0.5 size-3.5 shrink-0"
                                                  />
                                                  {copy.lockAfterSave}
                                             </p>
                                        )}
                                        <SubmitButton
                                             pending={form.pending}
                                             disabled={!form.ready}
                                             label={view ? copy.save : copy.saveAndLock}
                                             pendingLabel={copy.saving}
                                        />
                                   </>
                              )}
                         </fieldset>
                    </form>
               </SettingsSection>

               <SettingsSection title={copy.connection} note={copy.connectionNote}>
                    {view?.check && (
                         <p
                              role="status"
                              className={
                                   view.check.ok
                                        ? 'flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-800'
                                        : 'flex items-start gap-2 rounded-xl bg-error/10 p-3 text-sm text-error'
                              }
                         >
                              {view.check.ok ? (
                                   <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />
                              ) : (
                                   <XCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
                              )}
                              <span>
                                   <span className="font-semibold">
                                        {view.check.ok ? copy.testOk : copy.testFailed}
                                   </span>{' '}
                                   · {formatDateTime(view.check.at, locale)}
                                   <span className="block text-xs opacity-80">
                                        {view.check.message}
                                   </span>
                              </span>
                         </p>
                    )}
                    <button
                         type="button"
                         onClick={test}
                         disabled={!canEdit || !view || testing}
                         className={secondary}
                    >
                         <PlugZap aria-hidden className="size-4 text-brand-700" />
                         {testing ? copy.testing : copy.test}
                    </button>

                    <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
                         <div>
                              <p className="text-sm font-medium text-ink">{copy.active}</p>
                              <p className="text-xs text-ink-3">
                                   {active ? copy.activeOn : copy.activeOff}
                              </p>
                         </div>
                         <Toggle
                              name="active"
                              checked={active}
                              onChange={flip}
                              label={copy.active}
                              disabled={!canEdit || switching || (!active && !view?.check?.ok)}
                         />
                    </div>
               </SettingsSection>

               <SettingsSection title={copy.setupTitle} note={copy.setupNote}>
                    <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-2">
                         {copy.steps.map((step) => (
                              <li key={step}>{step}</li>
                         ))}
                    </ol>
                    {[
                         { label: copy.domain, value: domain },
                         { label: copy.callback, value: callbackUrl },
                    ].map((row) => (
                         <div key={row.label} className="space-y-1">
                              <p className="text-xs font-medium text-ink-3">{row.label}</p>
                              <div className="flex items-center gap-2">
                                   <code className="min-w-0 flex-1 truncate rounded-lg bg-paper px-3 py-2 text-xs text-ink">
                                        {row.value}
                                   </code>
                                   <button
                                        type="button"
                                        onClick={() => copyText(row.value)}
                                        className={secondary}
                                   >
                                        <Copy aria-hidden className="size-4" />
                                        {copy.copy}
                                   </button>
                              </div>
                         </div>
                    ))}
               </SettingsSection>
          </div>
     )
}

/** The padlock inside a locked box */
function FieldLock() {
     return (
          <Lock
               aria-hidden
               className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-3"
          />
     )
}

/** Where the keys stand, always shown: not set up yet · 🔒 locked · 🔓 unlocked (being changed) */
function KeysState({
     state,
     copy,
}: {
     state: 'new' | 'locked' | 'unlocked'
     copy: { stateNew: string; stateLocked: string; stateUnlocked: string }
}) {
     const look = {
          new: { icon: CircleDashed, label: copy.stateNew, className: 'bg-paper text-ink-2' },
          locked: { icon: Lock, label: copy.stateLocked, className: 'bg-brand-50 text-brand-800' },
          unlocked: {
               icon: LockOpen,
               label: copy.stateUnlocked,
               className: 'bg-saffron-50 text-ink',
          },
     }[state]
     const Icon = look.icon
     return (
          <p
               role="status"
               className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${look.className}`}
          >
               <Icon aria-hidden className="size-3.5" />
               {look.label}
          </p>
     )
}
