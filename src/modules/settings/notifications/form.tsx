'use client'

import { Send } from 'lucide-react'
import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import {
     Field,
     FormAlert,
     inputClass,
     SubmitButton,
     SwitchRow,
     useActionForm,
} from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { TELEGRAM_LIMITS } from '@/shared/lib/telegram'
import { formValues } from '@/shared/lib/validation'

import { SettingsSection } from '../components/settings-section'
import { validate } from '../validation/errors'
import {
     NOTIFICATION_FIELDS,
     type NotificationField,
     notificationsSchema,
} from '../validation/notifications.schema'
import { saveNotifications, sendTelegramTest } from './actions'

type Values = { chatId: string; topicId: string; payments: boolean }

/**
 * Re-mounts the form with the saved data after a save (keyed by the organization's `updatedAt`);
 * a "Changes saved" toast confirms it.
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

     // Tests what is typed now, saved or not
     const test = (formElement: HTMLFormElement | null) => {
          const data = new FormData(formElement ?? undefined)
          const chatId = String(data.get('chatId') ?? '').trim()
          if (!chatId) {
               toast.error(copy.testNeedsChat)
               return
          }
          startTest(async () => {
               const result = await sendTelegramTest({
                    chatId,
                    topicId: String(data.get('topicId') ?? ''),
               })
               if (result.ok) toast.success(copy.testSent)
               else if (result.error === 'telegram')
                    toast.error(interpolate(copy.testFailed, { message: result.message }))
               else if (result.error === 'noBot') toast.error(copy.notReady)
               else if (result.error === 'invalid') toast.error(m.errors.telegramChatId)
               else toast.error(m.errors.generic)
          })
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
               {!ready && (
                    <p
                         data-testid="telegram-not-ready"
                         className="rounded-xl bg-saffron-50 px-4 py-3 text-sm text-ink"
                    >
                         {copy.notReady}
                    </p>
               )}
               <fieldset disabled={!canEdit} className="space-y-5">
                    <SettingsSection title={copy.telegram} note={copy.telegramNote}>
                         <ol className="list-decimal space-y-1 ps-5 text-sm text-ink-2">
                              <li>
                                   {botName
                                        ? interpolate(copy.steps.add, { bot: `@${botName}` })
                                        : copy.steps.addNoName}
                              </li>
                              <li>{copy.steps.chatId}</li>
                              <li>{copy.steps.test}</li>
                         </ol>
                         <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                              <Field
                                   id={form.id('chatId')}
                                   label={copy.chatId}
                                   hint={copy.chatIdHint}
                                   error={error('chatId')}
                              >
                                   <input
                                        {...form.fieldProps('chatId', { hint: true })}
                                        defaultValue={values.chatId}
                                        maxLength={TELEGRAM_LIMITS.chatId}
                                        placeholder="-1001234567890"
                                        inputMode="text"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        onChange={() => form.clearError('chatId')}
                                        className={inputClass}
                                   />
                              </Field>
                              <Field
                                   id={form.id('topicId')}
                                   label={copy.topicId}
                                   hint={copy.topicIdHint}
                                   error={error('topicId')}
                              >
                                   <input
                                        {...form.fieldProps('topicId', { hint: true })}
                                        defaultValue={values.topicId}
                                        inputMode="numeric"
                                        maxLength={10}
                                        onChange={() => form.clearError('topicId')}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>
                         <button
                              type="button"
                              onClick={(event) => test(event.currentTarget.form)}
                              disabled={!ready || testing}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60"
                         >
                              <Send aria-hidden className="size-4" />
                              {testing ? copy.testing : copy.test}
                         </button>
                    </SettingsSection>

                    <SettingsSection title={copy.alerts}>
                         <SwitchRow
                              name="payments"
                              label={copy.payments}
                              hint={copy.paymentsHint}
                              initial={values.payments}
                         />
                    </SettingsSection>
               </fieldset>

               {canEdit ? (
                    <div className="flex justify-end">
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
