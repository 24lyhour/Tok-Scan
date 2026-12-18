import { type ListQuery, parseListQuery } from '@/shared/lib/list-query'

/** Stocktakes tabs: every count, still counting, completed, cancelled */
export const STOCKTAKE_TABS = ['all', 'counting', 'completed', 'cancelled'] as const
export type StocktakeTab = (typeof STOCKTAKE_TABS)[number]
export type StocktakeQuery = ListQuery<StocktakeTab>

export const parseStocktakeQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery(params, STOCKTAKE_TABS)
