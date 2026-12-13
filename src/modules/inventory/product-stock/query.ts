import { type ListQuery, parseListQuery } from '@/shared/lib/list-query'

/** Inventory → Products tabs: every dish, running low, none left, no recipe yet */
export const PRODUCT_STOCK_TABS = ['all', 'low', 'out', 'missing'] as const
export type ProductStockTab = (typeof PRODUCT_STOCK_TABS)[number]
export type ProductStockQuery = ListQuery<ProductStockTab>

export const parseProductStockQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery(params, PRODUCT_STOCK_TABS)

/** The Sold column's days: today's business day, or the last 7 (today included) */
export const SOLD_PERIODS = ['today', 'week'] as const
export type SoldPeriod = (typeof SOLD_PERIODS)[number]

export const parseSoldPeriod = (value: string | string[] | undefined): SoldPeriod =>
     (Array.isArray(value) ? value[0] : value) === 'week' ? 'week' : 'today'
