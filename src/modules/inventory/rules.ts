/**
 * BROWSER-SAFE entry of the inventory module: constants, Zod schemas and error codes only (no
 * server code), for client forms in OTHER modules. Inside this module, import relatively.
 */
export * from './collections/inventories/constants'
export { INVENTORY_FIELDS, inventorySchema } from './validation/inventory.schema'
export {
     isInventoryErrorCode,
     INVENTORY_ERROR_CODES,
     validate as validateInventory,
} from './validation/errors'
export type * from './types'
