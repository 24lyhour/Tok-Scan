/** Every settings error code; `src/i18n/<lang>/settings.ts → errors` translates each one. */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const SETTINGS_ERROR_CODES = [
     // Guest menu
     'templateLocked',
     // Restaurant profile
     'tooLong',
     'photoType',
     'photoSize',
     'linkInvalid',
     // Shifts & accounting
     'shiftName',
     'shiftReserved',
     'shiftOverlap',
     'shiftTooLong',
     'accountCode',
     /** Cash drawer: both currencies off */
     'drawerCurrency',
     // Notifications (Telegram)
     'telegramChatId',
     'telegramTopicId',
     'generic',
] as const
export type SettingsErrorCode = (typeof SETTINGS_ERROR_CODES)[number]

export const isSettingsErrorCode = (value: unknown): value is SettingsErrorCode =>
     SETTINGS_ERROR_CODES.some((code) => code === value)

export const validate = createValidator<SettingsErrorCode>()
export type SettingsFormState<F extends string> = FormState<F, SettingsErrorCode>
