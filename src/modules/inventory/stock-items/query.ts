import { type ListQuery, parseListQuery } from '@/shared/lib/list-query'

import { STOCK_GROUPS, type StockGroup } from '../collections/stock-items/constants'

/** The Items tab's tabs: every item, or one group */
export const STOCK_ITEM_TABS = ['all', ...STOCK_GROUPS] as const
export type StockItemTab = 'all' | StockGroup
export type StockItemsQuery = ListQuery<StockItemTab>

export const parseStockItemsQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery<StockItemTab>(params, STOCK_ITEM_TABS)
