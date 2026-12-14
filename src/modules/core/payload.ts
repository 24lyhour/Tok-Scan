/**
 * Backend entry of the core module (Payload only — never import from browser code):
 * collections, storage and admin i18n for the registry (src/modules/index.ts), and the access
 * rules that every module's collections use.
 */
export * from './access'
export { menuLimitFor, planOf } from './plans'
export { ADMIN_GROUPS } from './admin-groups'
export { enforcePlanLimit, limitsNow, type BookedLimit, type LimitsNow } from './plan-limits'
export { anyPlanLocked, planLockNow, refuseLockedApiWrites } from './plan-lock'
export { adminTitleField, translatedTextField } from './fields/translated-text-field'
export { availableIn, availableInField, requireOwnOutlets } from './fields/available-in'
export { addOutletTo, type AvailableInCollection } from './fields/available-in-server'
export { appendSortOrder } from './sort-order'
export { ownMediaId, uploadMedia } from './upload-media'
export { requireCaptchaOnApiLogin } from './require-captcha'
export { coreCollections, coreTenantScoped, Media, mediaStorage } from './collections'
export { emailAdapter } from './email'
export { adminI18n, localization } from './i18n'
