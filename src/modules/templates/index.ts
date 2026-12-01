/**
 * Templates — the guest menu's design (decided 2026-11-30): 6 templates, one free, all from Growth.
 * Layout: the CRUD module standard (docs/ARCHITECTURE.md).
 *
 *   menu-templates/   registry (palettes, fonts, layout) · contrast check · fonts · theme
 *   validation/       error codes + Zod schema
 *   types/            derived types
 *   design/           the owner's Menu design page (/menu/design): pick a template
 *   preview/          full-page preview of a template with the owner's menu (/menu/design/preview?template=…)
 *
 * Public API. The registry is plain data, safe everywhere (also in Payload collections).
 */
export {
     canUseMenuTemplate,
     FREE_MENU_TEMPLATE,
     isMenuTemplateId,
     MENU_TEMPLATE_IDS,
     MENU_TEMPLATES,
     menuTemplateOf,
} from './menu-templates/registry'
export { isTemplateErrorCode, TEMPLATE_ERROR_CODES } from './validation/errors'
export type * from './types'
export { MenuDesignPage, menuDesignMetadata } from './design/page'
export { MenuPreviewPage, menuPreviewMetadata } from './preview/page'
/** The guest menu itself — for the guest QR page (Module 1) */
export { GuestMenu } from './menu-templates/components/guest-menu'
export { type MenuBanner, menuBannerOf } from './menu-templates/menu-banner'
export { profileOf, type RestaurantProfile, todayAtRestaurant } from './server/profile'
