import { type ListQuery, parseListQuery } from '@/shared/lib/list-query'

/** Inventory → Products tabs: every dish, running low, none left, no recipe yet */
export const PRODUCT_STOCK_TABS = ['all', 'low', 'out', 'missing'] as const
export type ProductStockTab = (typeof PRODUCT_STOCK_TABS)[number]
export type ProductStockQuery = ListQuery<ProductStockTab>

export const parseProductStockQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery(params, PRODUCT_STOCK_TABS)
