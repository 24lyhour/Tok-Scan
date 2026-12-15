'use client'

import { ChartColumn, Lock, LockOpen, Send } from 'lucide-react'
import { type ReactNode, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import {
     Field,
     FieldLock,
     FormAlert,
     inputClass,
     LockState,
     SubmitButton,
     Toggle,
     useActionForm,
} from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { TELEGRAM_LIMITS } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { formValues } from '@/shared/lib/validation'

import { SettingsSection } from '../components/settings-section'
import { validate } from '../validation/errors'
import {
     type AlertSwitch,
     NOTIFICATION_FIELDS,
     type NotificationField,
     notificationsSchema,
} from '../validation/notifications.schema'
import {
     saveAlertSwitch,
     saveNotifications,
     sendAlertTest,
     sendTelegramTest,
     sendTodaysSummary,
} from './actions'

type Values = Record<NotificationField, string> & Record<AlertSwitch, boolean>

const secondary =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60'

/**
 * The Telegram card re-mounts with the saved group after a save (keyed by the chat ID and topic);
 * a "Changes saved" toast confirms it. Once a group is saved the card is LOCKED (as the ABA keys,
 * decided 2026-12-15): shown read-only, changed only after "Unlock to change" — a wrong chat ID
 * would send the restaurant's alerts to another group. "Send a test message" still tests the
 * saved group while locked. The alerts' switches are NOT locked (decided 2026-12-15): each saves
 * the moment it is flipped — they change what is sent, never where.
 */
export function NotificationsEditor(props: {
     values: Values
     /** This server has tok-scan's Telegram bot (else nothing can be sent) */
     ready: boolean
     botName: string | null
     canEdit: boolean
}) {
     return (
          <div className="space-y-5">
               <NotificationsForm
                    key={NOTIFICATION_FIELDS.map((f) => props.values[f]).join('|')}
                    {...props}
               />
          </div>
     )
}

function NotificationsForm({
     values,
     ready,
     botName,
     canEdit,
}: {
     values: Values
     ready: boolean
     botName: string | null
     canEdit: boolean
}) {
     const { m } = useTranslations('settings')
     const common = useTranslations('common').m
     const copy = m.notifications
     const [testing, startTest] = useTransition()
     // A group saved: locked until "Unlock to change"
     const saved = values.chatId !== ''
     const [editing, setEditing] = useState(!saved)
     const locked = saved && !editing
     // Locking again puts the saved values back (the form is re-drawn)
     const [formKey, setFormKey] = useState(0)
     const relock = () => {
          setEditing(false)
          setFormKey((k) => k + 1)
     }
     const form = useActionForm({
          action: saveNotifications,
          validate: (data) => validate(notificationsSchema, formValues(data)),
          fields: NOTIFICATION_FIELDS,
          onSuccess: () => {
               toast.success(common.toast.saved)
               // Saved the same group again: locked all the same
               setEditing(false)
          },
     })
     const error = (field: NotificationField) => {
          const code = form.errors[field]
          return code ? m.errors[code] : undefined
     }

     // What is typed now, saved or not — locked: the saved groups (their boxes are disabled)
     const typedIn = (formElement: HTMLFormElement | null) => {
          const data = new FormData(formElement ?? undefined)
          return Object.fromEntries(
               NOTIFICATION_FIELDS.map((f) => [
                    f,
                    locked ? values[f] : String(data.get(f) ?? '').trim(),
               ]),
          ) as Record<NotificationField, string>
     }

     const test = (formElement: HTMLFormElement | null) => {
          const typed = typedIn(formElement)
          if (!typed.chatId) {
               toast.error(copy.testNeedsChat)
               return
          }
          startTest(async () => {
               const result = await sendTelegramTest(typed)
               if (result.ok)
                    toast.success(
                         result.groups > 1
                              ? interpolate(copy.testSentMany, { count: result.groups })
                              : copy.testSent,
                    )
               else if (result.error === 'telegram')
                    toast.error(
                         interpolate(copy.testFailedFor, {
                              alerts: result.alerts || copy.mainGroup,
                              message: result.message,
                         }),
                    )
               else if (result.error === 'noBot') toast.error(copy.notReady)
               else if (result.error === 'invalid') toast.error(m.errors.telegramChatId)
               else toast.error(m.errors.generic)
          })
     }

     // "Send test" under one alert: only the group that alert goes to
     const testAlert = (formElement: HTMLFormElement | null, alert: AlertSwitch, label: string) => {
          const typed = typedIn(formElement)
          if (!typed.chatId && !typed[`${alert}ChatId`]) {
               toast.error(copy.testNeedsChat)
               return
          }
          startTest(async () => {
               const result = await sendAlertTest(typed, alert)
               if (result.ok) toast.success(interpolate(copy.testSentFor, { alert: label }))
               else if (result.error === 'telegram')
                    toast.error(
                         interpolate(copy.testFailedFor, {
                              alerts: label,
                              message: result.message,
                         }),
                    )
               else if (result.error === 'noBot') toast.error(copy.notReady)
               else if (result.error === 'noGroup') toast.error(copy.testNeedsChat)
               else if (result.error === 'invalid') toast.error(m.errors.telegramChatId)
               else toast.error(m.errors.generic)
          })
     }

     return (
          <form key={formKey} {...form.formProps} className="space-y-5">
               <FormAlert
                    message={
                         !form.hasErrors && form.state.formError
                              ? m.errors[form.state.formError]
                              : undefined
                    }
               />
               {!ready && (
                    <p
                         data-testid="telegram-not-ready"
                         className="rounded-xl bg-saffron-50 px-4 py-3 text-sm text-ink"
                    >
                         {copy.notReady}
                    </p>
               )}
               <SettingsSection title={copy.telegram} note={copy.telegramNote}>
                    {/* The lock: locked = the boxes and switches can't be changed */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                         <LockState
                              state={!saved ? 'new' : locked ? 'locked' : 'unlocked'}
                              copy={copy}
                         />
                         {canEdit && saved && (
                              <button
                                   type="button"
                                   onClick={() => (locked ? setEditing(true) : relock())}
                                   aria-pressed={!locked}
                                   className={secondary}
                              >
                                   {locked ? (
                                        <LockOpen aria-hidden className="size-4" />
                                   ) : (
                                        <Lock aria-hidden className="size-4" />
                                   )}
                                   {locked ? copy.change : copy.cancel}
                              </button>
                         )}
                    </div>
                    <ol className="list-decimal space-y-1 ps-5 text-sm text-ink-2">
                         <li>
                              {botName
                                   ? interpolate(copy.steps.add, { bot: `@${botName}` })
                                   : copy.steps.addNoName}
                         </li>
                         <li>{copy.steps.chatId}</li>
                         <li>{copy.steps.test}</li>
                    </ol>
                    <fieldset
                         disabled={!canEdit || locked}
                         className={cn('space-y-4', locked && 'opacity-70')}
                    >
                         <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                              <Field
                                   id={form.id('chatId')}
                                   label={copy.chatId}
                                   hint={copy.chatIdHint}
                                   error={error('chatId')}
                              >
                                   <div className="relative">
                                        <input
                                             {...form.fieldProps('chatId', { hint: true })}
                                             defaultValue={values.chatId}
                                             maxLength={TELEGRAM_LIMITS.chatId}
                                             placeholder="-1001234567890"
                                             inputMode="text"
                                             autoCapitalize="none"
                                             spellCheck={false}
                                             onChange={() => form.clearError('chatId')}
                                             className={cn(inputClass, locked && 'pr-10')}
                                        />
                                        {locked && <FieldLock />}
                                   </div>
                              </Field>
                              <Field
                                   id={form.id('topicId')}
                                   label={copy.topicId}
                                   hint={copy.topicIdHint}
                                   error={error('topicId')}
                              >
                                   <div className="relative">
                                        <input
                                             {...form.fieldProps('topicId', { hint: true })}
                                             defaultValue={values.topicId}
                                             inputMode="numeric"
                                             maxLength={10}
                                             onChange={() => form.clearError('topicId')}
                                             className={cn(inputClass, locked && 'pr-10')}
                                        />
                                        {locked && <FieldLock />}
                                   </div>
                              </Field>
                         </div>
                    </fieldset>
                    <button
                         type="button"
                         onClick={(event) => test(event.currentTarget.form)}
                         disabled={!ready || testing || !canEdit}
                         className={secondary}
                    >
                         <Send aria-hidden className="size-4" />
                         {testing ? copy.testing : copy.test}
                    </button>
               </SettingsSection>

               {/* The alerts: each switch (saves at once) with, under it, the group it goes to —
                   empty = the main group; locked with the Telegram card (decided 2026-12-15) */}
               <AlertSwitches
                    values={values}
                    ready={ready}
                    canEdit={canEdit}
                    group={(alert, label) => {
                         const chat = `${alert}ChatId` as const
                         const topic = `${alert}TopicId` as const
                         return (
                              <>
                                   <fieldset
                                        disabled={!canEdit || locked}
                                        className={cn(
                                             'grid gap-3 sm:grid-cols-[2fr_1fr]',
                                             locked && 'opacity-70',
                                        )}
                                   >
                                        <Field
                                             id={form.id(chat)}
                                             label={copy.groups.chatId}
                                             error={error(chat)}
                                        >
                                             <div className="relative">
                                                  <input
                                                       {...form.fieldProps(chat)}
                                                       defaultValue={values[chat]}
                                                       maxLength={TELEGRAM_LIMITS.chatId}
                                                       placeholder={copy.mainGroup}
                                                       inputMode="text"
                                                       autoCapitalize="none"
                                                       spellCheck={false}
                                                       onChange={() => form.clearError(chat)}
                                                       className={cn(inputClass, locked && 'pr-10')}
                                                  />
                                                  {locked && <FieldLock />}
                                             </div>
                                        </Field>
                                        <Field
                                             id={form.id(topic)}
                                             label={copy.groups.topicId}
                                             error={error(topic)}
                                        >
                                             <div className="relative">
                                                  <input
                                                       {...form.fieldProps(topic)}
                                                       defaultValue={values[topic]}
                                                       inputMode="numeric"
                                                       maxLength={10}
                                                       placeholder="—"
                                                       onChange={() => form.clearError(topic)}
                                                       className={cn(inputClass, locked && 'pr-10')}
                                                  />
                                                  {locked && <FieldLock />}
                                             </div>
                                        </Field>
                                   </fieldset>
                                   {/* Outside the locked boxes: a saved group can still be tested */}
                                   <button
                                        type="button"
                                        data-testid="alert-test"
                                        onClick={(event) =>
                                             testAlert(event.currentTarget.form, alert, label)
                                        }
                                        disabled={!ready || testing || !canEdit}
                                        className={cn(secondary, 'h-9 px-3 text-xs')}
                                   >
                                        <Send aria-hidden className="size-3.5" />
                                        {testing ? copy.testing : copy.testOne}
                                   </button>
                              </>
                         )
                    }}
               />

               {!canEdit ? (
                    <p className="text-sm text-ink-3">{m.readOnly}</p>
               ) : locked ? (
                    <p className="flex items-start gap-2 text-xs text-ink-3">
                         <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                         {copy.lockedNote}
                    </p>
               ) : (
                    <div className="flex flex-wrap items-center justify-end gap-3">
                         {!saved && (
                              <p className="flex flex-1 items-start gap-2 text-xs text-ink-3">
                                   <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                                   {copy.lockAfterSave}
                              </p>
                         )}
                         <div className="w-full sm:w-48">
                              <SubmitButton
                                   pending={form.pending}
                                   disabled={false}
                                   label={saved ? m.save : copy.saveAndLock}
                                   pendingLabel={m.saving}
                              />
                         </div>
                    </div>
               )}
          </form>
     )
}

/**
 * Guest payments, refunds, daily summary, shift closed: each switch saves the moment it is flipped, with a
 * "Saved" toast (as Kitchen & service); a failed save puts it back. "Send today's summary now"
 * sends this outlet's day so far to the saved group.
 */
function AlertSwitches({
     values,
     ready,
     canEdit,
     group,
}: {
     values: Values
     ready: boolean
     canEdit: boolean
     /** Under each switch: the group that alert goes to (the form's boxes) */
     group: (alert: AlertSwitch, label: string) => ReactNode
}) {
     const { m } = useTranslations('settings')
     const common = useTranslations('common').m
     const copy = m.notifications
     const [alerts, setAlerts] = useState<Record<AlertSwitch, boolean>>({
          payments: values.payments,
          refunds: values.refunds,
          daily: values.daily,
          shifts: values.shifts,
     })
     const [pending, startTransition] = useTransition()
     const [summarizing, startSummary] = useTransition()

     const flip = (alert: AlertSwitch, on: boolean) => {
          const before = alerts[alert]
          setAlerts((a) => ({ ...a, [alert]: on }))
          startTransition(async () => {
               const result = await saveAlertSwitch({ alert, on })
               if (result.ok) {
                    toast.success(common.states.saved)
               } else {
                    setAlerts((a) => ({ ...a, [alert]: before }))
                    toast.error(m.errors.generic)
               }
          })
     }

     const summaryNow = () =>
          startSummary(async () => {
               const result = await sendTodaysSummary()
               if (result.ok) toast.success(copy.testSent)
               else if (result.error === 'telegram')
                    toast.error(interpolate(copy.testFailed, { message: result.message }))
               else if (result.error === 'noBot') toast.error(copy.notReady)
               else if (result.error === 'noGroup') toast.error(copy.testNeedsChat)
               else toast.error(m.errors.generic)
          })

     const rows: { alert: AlertSwitch; label: string; hint: string }[] = [
          { alert: 'payments', label: copy.payments, hint: copy.paymentsHint },
          { alert: 'refunds', label: copy.refunds, hint: copy.refundsHint },
          { alert: 'daily', label: copy.daily, hint: copy.dailyHint },
          { alert: 'shifts', label: copy.shifts, hint: copy.shiftsHint },
     ]

     return (
          <SettingsSection title={copy.alerts} note={copy.alertsNote}>
               <div data-testid="alert-groups" className="divide-y divide-line">
                    {rows.map((row) => (
                         <div
                              key={row.alert}
                              data-alert={row.alert}
                              className="space-y-3 py-4 first:pt-0 last:pb-0"
                         >
                              <div className="flex items-start justify-between gap-4">
                                   <div className="min-w-0">
                                        <p className="text-sm font-medium text-ink">{row.label}</p>
                                        <p className="text-xs text-ink-3">{row.hint}</p>
                                   </div>
                                   <fieldset disabled={!canEdit || pending}>
                                        <Toggle
                                             name={row.alert}
                                             checked={alerts[row.alert]}
                                             onChange={(on) => flip(row.alert, on)}
                                             label={row.label}
                                        />
                                   </fieldset>
                              </div>
                              {group(row.alert, row.label)}
                         </div>
                    ))}
               </div>
               {/* Sends to the saved group: nothing to send to before one is saved */}
               {values.chatId !== '' && (
                    <button
                         type="button"
                         onClick={summaryNow}
                         disabled={!ready || summarizing || !canEdit}
                         className={secondary}
                    >
                         <ChartColumn aria-hidden className="size-4" />
                         {summarizing ? copy.testing : copy.sendSummary}
                    </button>
               )}
          </SettingsSection>
     )
}
