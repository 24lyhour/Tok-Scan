'use client'

import {
     CheckCircle2,
     Copy,
     FlaskConical,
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
     FieldLock,
     FormAlert,
     inputClass,
     LockState,
     PasswordInput,
     SubmitButton,
     SwitchRow,
     Toggle,
     useActionForm,
} from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { formatDateTime } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'
import { formValues } from '@/shared/lib/validation'

import { GATEWAY_LIMITS } from '../../collections/plan-invoices/constants'
import { validate } from '../../validation/errors'
import { GATEWAY_FIELDS, type GatewayField, gatewaySchema } from '../../validation/gateway.schema'
import type { PlanMethods } from '../../logic/pay-methods'
import { saveGateway, setGatewayActive, testGateway } from './actions'
import { GatewayMethods } from './methods-card'

const secondary =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60'

/** What the console shows of tok-scan's account (the API key itself never leaves the server) */
export type GatewayView = {
     merchantId: string
     hasKey: boolean
     sandbox: boolean
     active: boolean
     /** Each way to pay, as switched on (Payment methods) */
     methods: PlanMethods
     bankTransfer: string
     check: { ok: boolean; at: string; message: string } | null
}

/**
 * Console → Payment gateways: 1 tok-scan's ABA keys + bank-transfer details · 2 Test connection
 * and "Restaurants can pay their plan with ABA" (on only after a successful test) · 3 which ways to
 * pay (Payment methods) · 4 what to give ABA (domain, callback URL). Same steps as a restaurant's own ABA setup — and the same lock:
 * once saved, the keys are read-only until "Unlock to change" (a wrong merchant ID would send every
 * restaurant's plan payment nowhere).
 */
export function GatewayForm({
     view,
     domain,
     callbackUrl,
     fake,
}: {
     view: GatewayView
     domain: string
     callbackUrl: string
     /** ABA_FAKE=1: every ABA call is answered by a fake bank (local testing) */
     fake: boolean
}) {
     const { m, locale } = useTranslations('subscriptions')
     const common = useTranslations('common').m
     const copy = m.gateway
     const router = useRouter()
     // Saved keys are locked; the lock button unlocks them (and locks them again)
     const saved = !!view.merchantId
     const [editing, setEditing] = useState(!saved)
     const locked = saved && !editing
     // Locking again puts the saved values back (the boxes are re-drawn)
     const [formKey, setFormKey] = useState(0)
     const relock = () => {
          setEditing(false)
          setFormKey((k) => k + 1)
     }
     const form = useActionForm({
          action: saveGateway,
          validate: (data) => validate(gatewaySchema, formValues(data)),
          fields: GATEWAY_FIELDS,
          onSuccess: () => {
               toast.success(common.states.saved)
               setEditing(false)
               router.refresh()
          },
     })
     const error = (field: GatewayField) => {
          const code = form.errors[field]
          return code ? m.errors[code] : undefined
     }
     const [testing, startTest] = useTransition()
     const [switching, startSwitch] = useTransition()
     const [active, setActive] = useState(view.active)

     const test = () =>
          startTest(async () => {
               const result = await testGateway()
               if (result.ok) toast.success(copy.testOk)
               else {
                    toast.error(copy.testFailed)
                    setActive(false)
               }
               router.refresh()
          })
     const flip = (on: boolean) => {
          setActive(on)
          startSwitch(async () => {
               const result = await setGatewayActive(on)
               if (!result.ok) {
                    setActive(!on)
                    toast.error(m.errors[result.error])
               } else toast.success(on ? copy.activeOn : copy.activeOff)
               router.refresh()
          })
     }
     const copyText = (value: string) => {
          void navigator.clipboard.writeText(value).then(() => toast.success(copy.copied))
     }

     return (
          <div className="space-y-5">
               {fake && (
                    <p className="flex items-start gap-2 rounded-xl bg-saffron-50 p-3 text-sm text-ink">
                         <FlaskConical
                              aria-hidden
                              className="mt-0.5 size-4 shrink-0 text-saffron-600"
                         />
                         {copy.fake}
                    </p>
               )}

               <SettingsSection title={copy.title} note={copy.note}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                         <LockState
                              state={!saved ? 'new' : locked ? 'locked' : 'unlocked'}
                              copy={copy}
                         />
                         <button
                              type="button"
                              // Nothing saved yet: nothing to lock — "Save and lock" does it
                              disabled={!saved}
                              title={!saved ? copy.lockAfterSave : undefined}
                              onClick={() => (locked ? setEditing(true) : relock())}
                              aria-pressed={!locked}
                              className={secondary}
                         >
                              {locked ? (
                                   <LockOpen aria-hidden className="size-4" />
                              ) : (
                                   <Lock aria-hidden className="size-4" />
                              )}
                              {!saved ? copy.lockNew : locked ? copy.change : copy.cancel}
                         </button>
                    </div>
                    <form key={formKey} {...form.formProps} className="space-y-4">
                         <fieldset
                              disabled={locked}
                              className={cn('space-y-4', locked && 'opacity-70')}
                         >
                              {saved && !locked && (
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
                                             maxLength={GATEWAY_LIMITS.merchantId}
                                             defaultValue={view.merchantId}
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
                                             ? view.hasKey
                                                  ? copy.keySaved
                                                  : copy.keyMissing
                                             : view.hasKey
                                               ? copy.apiKeyKeep
                                               : copy.apiKeyHint
                                   }
                                   error={error('apiKey')}
                                   required={!locked && !view.hasKey}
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
                                             required={!view.hasKey}
                                             autoComplete="new-password"
                                             maxLength={GATEWAY_LIMITS.apiKey}
                                             placeholder={view.hasKey ? '••••••••••••' : ''}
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
                                   initial={view.sandbox}
                              />
                              <Field
                                   id={form.id('bankTransfer')}
                                   label={copy.bankTransfer}
                                   hint={copy.bankTransferHint}
                                   error={error('bankTransfer')}
                              >
                                   <textarea
                                        id={form.id('bankTransfer')}
                                        name="bankTransfer"
                                        rows={3}
                                        maxLength={GATEWAY_LIMITS.bankTransfer}
                                        defaultValue={view.bankTransfer}
                                        aria-invalid={!!error('bankTransfer')}
                                        className={cn(inputClass, 'h-auto py-3')}
                                   />
                              </Field>
                              {locked ? (
                                   <p className="flex items-start gap-2 text-xs text-ink-3">
                                        <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                                        {copy.lockedNote}
                                   </p>
                              ) : (
                                   <>
                                        {!saved && (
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
                                             label={saved ? copy.save : copy.saveAndLock}
                                             pendingLabel={copy.saving}
                                        />
                                   </>
                              )}
                         </fieldset>
                    </form>
               </SettingsSection>

               <SettingsSection title={copy.connection} note={copy.connectionNote}>
                    {view.check && (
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
                         disabled={!view.merchantId || !view.hasKey || testing}
                         className={secondary}
                    >
                         <PlugZap aria-hidden className="size-4 text-brand-700" />
                         {testing ? copy.testing : copy.test}
                    </button>

                    <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
                         <div>
                              <p className="text-sm font-medium text-ink">{copy.active}</p>
                              <p className="text-xs text-ink-3">
                                   {active ? copy.activeOnHint : copy.activeOffHint}
                              </p>
                         </div>
                         <Toggle
                              name="active"
                              checked={active}
                              onChange={flip}
                              label={copy.active}
                              disabled={switching || (!active && !view.check?.ok)}
                         />
                    </div>
               </SettingsSection>

               <GatewayMethods methods={view.methods} active={active} />

               <SettingsSection title={copy.setupTitle} note={copy.setupNote}>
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
                                        aria-label={`${copy.copy} · ${row.label}`}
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
