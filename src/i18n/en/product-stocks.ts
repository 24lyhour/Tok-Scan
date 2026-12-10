/** English — the source of truth for product stocks (product-stocks module): km and zh must match it. */
import type { ProductStocksErrorCode, ProductStockStatus } from '@/modules/product-stocks'

export const productStocks = {
     meta: { title: 'Product stocks' },
     intro: 'Every product stock of your restaurant, in one place.',
     list: {
          add: 'Add product stock',
          empty: 'No product stocks yet.',
          delete: 'Delete',
          /** `{name}` */
          deleteTitle: 'Delete “{name}”?',
          deleteBody: 'This can’t be undone.',
          status: { active: 'Active', archived: 'Archived' } satisfies Record<
               ProductStockStatus,
               string
          >,
     },
     form: {
          addTitle: 'Add product stock',
          name: 'Name',
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<ProductStocksErrorCode, string>,
}

export type ProductStocksContent = typeof productStocks
