/**
 * Settings (Module 13, guide p.18–19) — started with Restaurant profile.
 * Layout: the CRUD module standard (docs/ARCHITECTURE.md).
 *
 *   validation/           error codes + Zod schemas
 *   components/           Settings header (section tabs) + section card — also used by other
 *                         modules' settings pages (payment-methods: /settings/payments)
 *   restaurant-profile/   /settings/profile: logo, cover, description, social links (organization)
 *   guest-menu/           /settings/menu: default design, first language, Riel prices
 *   shifts/               /settings/shifts: work shifts (restaurant + branch), journal account codes
 *   notifications/        /settings/notifications: Telegram alerts (group chat ID, topic, guest payments)
 *   printer/              /settings/printer: this device's printer, test page, auto print
 *   offline/              /settings/offline: send offline sales by themselves, or ask
 */
export {
     isSettingsErrorCode,
     SETTINGS_ERROR_CODES,
     type SettingsErrorCode,
} from './validation/errors'
export { SettingsHeader, type SettingsTab } from './components/settings-header'
export { GuestMenuSettingsPage, guestMenuSettingsMetadata } from './guest-menu/page'
export { RestaurantProfilePage, restaurantProfileMetadata } from './restaurant-profile/page'
export { ServiceSettingsPage, serviceSettingsMetadata } from './service/page'
export { PrinterSettingsPage, printerSettingsMetadata } from './printer/page'
export { OfflineSettingsPage, offlineSettingsMetadata } from './offline/page'
export { ShiftsSettingsPage, shiftsSettingsMetadata } from './shifts/page'
export { NotificationSettingsPage, notificationSettingsMetadata } from './notifications/page'
