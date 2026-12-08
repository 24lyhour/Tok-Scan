'use client'

import type { FeedTicket } from '@/shared/lib/customer-feed'
import { useFeedPart, useFeedSink } from '@/shared/lib/use-customer-feed'

import { saveCustomerDisplay } from '../../display/actions'

/**
 * Renders nothing: the POS's ticket for this till's customer display — at once to a display window
 * on this computer, and saved for a display on another device (a tablet).
 */
export function PosDisplayFeed({ ticket }: { ticket: FeedTicket }) {
     useFeedSink(saveCustomerDisplay)
     useFeedPart('ticket', ticket)
     return null
}
