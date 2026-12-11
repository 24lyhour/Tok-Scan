import type { StockTransferStatus } from '../collections/stock-transfers/constants'
import type { StockOnHand } from './stock'

/** A location a transfer can go to: this branch's, or another branch's (named with it) */
export type TransferLocationOption = {
     id: number
     name: string
     outlet: { id: number; name: string }
     /** Of this branch */
     here: boolean
     archived: boolean
}

/** A transfer as this branch sees it */
export type TransferRow = {
     id: number
     number: string
     status: StockTransferStatus
     /** out = this branch sent it to another · in = sent here by another · here = inside this branch */
     direction: 'out' | 'in' | 'here'
     from: number
     to: number
     lines: { item: number; sent: number; received: number | null }[]
     note: string | null
     sentAt: string
     by: string
     receivedAt: string | null
     receivedBy: string | null
}

export type TransfersData = {
     transfers: TransferRow[]
     locations: TransferLocationOption[]
     onHand: StockOnHand
}
