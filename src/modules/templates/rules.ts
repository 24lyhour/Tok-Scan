/**
 * BROWSER-SAFE / Payload-safe entry of the templates module: the registry and error codes only
 * (plain data — no pages, no fonts, no server code). Collections and other modules' rules import
 * this; routes import `@/modules/templates`.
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
