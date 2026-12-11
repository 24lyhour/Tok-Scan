import { type ListQuery, parseListQuery } from '@/shared/lib/list-query'

/**
 * The Items tab's tabs: every item, one of the restaurant's groups (its id), or the items with no
 * group. The groups are the restaurant's own (decided 2026-12-11), so the tabs come from them.
 */
export type StockItemTab = string
export type StockItemsQuery = ListQuery<StockItemTab>

/** The tab for items with no group */
export const NO_GROUP_TAB = 'none'

export const parseStockItemsQuery = (
     params: Record<string, string | string[] | undefined>,
     groupIds: readonly number[],
) => parseListQuery<StockItemTab>(params, ['all', NO_GROUP_TAB, ...groupIds.map(String)])
