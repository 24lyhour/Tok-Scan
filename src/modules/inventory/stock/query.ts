import { type ListQuery, parseListQuery } from '@/shared/lib/list-query'

/** The Stock tab's tabs: every item, those at or below their low level, those below zero */
export const STOCK_TABS = ['all', 'low', 'negative'] as const
export type StockTab = (typeof STOCK_TABS)[number]
export type StockQuery = ListQuery<StockTab>

export const parseStockQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery(params, STOCK_TABS)
