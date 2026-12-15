'use client'

import { Lock, LockOpen, Send } from 'lucide-react'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import {
     Field,
     FieldLock,
     FormAlert,
     inputClass,
     LockState,
     SubmitButton,
     SwitchRow,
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
     NOTIFICATION_FIELDS,
     type NotificationField,
     notificationsSchema,
} from '../validation/notifications.schema'
import { saveNotifications, sendTelegramTest } from './actions'

type Values = { chatId: string; topicId: string; payments: boolean; refunds: boolean }

const secondary =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60'

/**
 * Re-mounts the form with the saved data after a save (keyed by the organization's `updatedAt`);
 * a "Changes saved" toast confirms it. Once a group is saved the form is LOCKED (as the ABA keys,
 * decided 2026-12-15): shown read-only, changed only after "Unlock to change" — a wrong chat ID
 * would send the restaurant's alerts to another group. "Send a test message" still tests the
 * saved group while locked.
 */
export function NotificationsEditor({
     version,
     ...props
}: {
     version: string
     values: Values
     /** This server has tok-scan's Telegram bot (else nothing can be sent) */
     ready: boolean
     botName: string | null
     canEdit: boolean
}) {
     return <NotificationsForm key={version} {...props} />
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
          onSuccess: () => toast.success(common.toast.saved),
     })
     const error = (field: NotificationField) => {
          const code = form.errors[field]
          return code ? m.errors[code] : undefined
     }

     // Tests what is typed now, saved or not — locked: the saved group (its boxes are disabled)
     const test = (formElement: HTMLFormElement | null) => {
          const data = new FormData(formElement ?? undefined)
          const typed = (name: keyof Values) => String(data.get(name) ?? '').trim()
          const chatId = locked ? values.chatId : typed('chatId')
          const topicId = locked ? values.topicId : typed('topicId')
          if (!chatId) {
               toast.error(copy.testNeedsChat)
               return
          }
          startTest(async () => {
               const result = await sendTelegramTest({ chatId, topicId })
               if (result.ok) toast.success(copy.testSent)
               else if (result.error === 'telegram')
                    toast.error(interpolate(copy.testFailed, { message: result.message }))
               else if (result.error === 'noBot') toast.error(copy.notReady)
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

               <SettingsSection title={copy.alerts}>
                    <fieldset
                         disabled={!canEdit || locked}
                         className={cn('space-y-4', locked && 'opacity-70')}
                    >
                         <SwitchRow
                              name="payments"
                              label={copy.payments}
                              hint={copy.paymentsHint}
                              initial={values.payments}
                         />
                         <SwitchRow
                              name="refunds"
                              label={copy.refunds}
                              hint={copy.refundsHint}
                              initial={values.refunds}
                         />
                    </fieldset>
               </SettingsSection>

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
