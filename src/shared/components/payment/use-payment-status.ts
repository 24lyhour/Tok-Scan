'use client'

import { useEffect, useRef } from 'react'

/**
 * Asks "paid yet?" every `everyMs` while a payment waits (the bank's pushback may answer first —
 * the server settles it either way). `check` returns true once it is over (paid, failed, expired):
 * the asking stops. One loop per `key` (a new QR starts a new one); `check` may change freely.
 * Used by every screen waiting for an ABA payment: the guest's bill, the POS, the customer display.
 */
export function usePaymentStatus(
     check: () => Promise<boolean>,
     { key, everyMs = 4000, enabled = true }: { key: string; everyMs?: number; enabled?: boolean },
) {
     const latest = useRef(check)
     useEffect(() => {
          latest.current = check
     })
     useEffect(() => {
          if (!enabled) return
          let stopped = false
          let asking = false
          const poll = setInterval(async () => {
               // One question at a time: a slow answer is never asked over
               if (stopped || asking) return
               asking = true
               try {
                    if (await latest.current()) {
                         stopped = true
                         clearInterval(poll)
                    }
               } finally {
                    asking = false
               }
          }, everyMs)
          return () => {
               stopped = true
               clearInterval(poll)
          }
     }, [key, everyMs, enabled])
}
