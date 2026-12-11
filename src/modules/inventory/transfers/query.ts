import { type ListQuery, parseListQuery } from '@/shared/lib/list-query'

/** Transfers tabs: every transfer, waiting for this branch, sent and on the way, done */
export const TRANSFER_TABS = ['all', 'incoming', 'outgoing', 'done'] as const
export type TransferTab = (typeof TRANSFER_TABS)[number]
export type TransferQuery = ListQuery<TransferTab>

export const parseTransferQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery(params, TRANSFER_TABS)
