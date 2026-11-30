/**
 * BROWSER-SAFE entry of the menu module: constants, Zod schemas and error codes only (no server
 * code), for client forms in OTHER modules. Inside this module, import relatively.
 */
export * from './collections/categories/constants'
export * from './collections/products/constants'
export { CATEGORY_FIELDS, categorySchema } from './validation/category.schema'
export { DISH_FIELDS, dishSchema } from './validation/dish.schema'
export { isMenuErrorCode, MENU_ERROR_CODES, validate as validateMenu } from './validation/errors'
export type * from './types'
