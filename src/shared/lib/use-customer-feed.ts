'use client'

import { useEffect, useState } from 'react'

import {
     type DisplayFeed,
     type FeedAdding,
     type FeedPayment,
     type FeedTicket,
     isTillCode,
     mergeTotals,
} from './customer-feed'

/** The customer display's live feed in the browser (see `customer-feed.ts`) */
const CHANNEL = 'tok-scan:customer-display'
const TILL_KEY = 'tok-scan:till'
/**
 * Sending waits a moment, so changes made together go as one: a reload paints the POS before its
 * saved cart and payment are read back (and React's dev checks mount twice) — sent at once, the
 * display would flash empty ("Welcome") and back
 */
const SEND_DELAY_MS = 120
/** Saving waits for the cashier to pause (each tap would be a save) */
const SINK_DELAY_MS = 300

type Parts = {
     ticket: FeedTicket | null
     adding: FeedAdding | null
     paying: string | null
     payment: FeedPayment | null
}
type Part = keyof Parts

/** This device's till code: 6 letters and digits, kept on the device ("K7P2QX") */
export function tillCode(): string {
     const saved = localStorage.getItem(TILL_KEY)
     if (isTillCode(saved)) return saved
     const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
     const code = Array.from(
          crypto.getRandomValues(new Uint8Array(6)),
          (b) => alphabet[b % alphabet.length],
     ).join('')
     localStorage.setItem(TILL_KEY, code)
     return code
}

/** This device's till code, once in the browser (null while rendering on the server) */
export function useTillCode(): string | null {
     const [code, setCode] = useState<string | null>(null)
     // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage: browser only
     useEffect(() => setCode(tillCode()), [])
     return code
}

// This tab's till: its parts, the last branch seen, where the feed is saved
const parts: Parts = { ticket: null, adding: null, paying: null, payment: null }
let branch: number | null = null
let sink: ((feed: DisplayFeed) => unknown) | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let channel: BroadcastChannel | null = null
let last: DisplayFeed | null = null

const openChannel = () => {
     if (channel || typeof BroadcastChannel === 'undefined') return channel
     channel = new BroadcastChannel(CHANNEL)
     // A display opened: it gets the feed now
     channel.onmessage = (e: MessageEvent<{ hello?: boolean }>) => {
          if (e.data?.hello && last) channel?.postMessage(last)
     }
     return channel
}

let sendTimer: ReturnType<typeof setTimeout> | null = null

/** A part changed: the whole feed goes out once the changes settle */
function publish() {
     if (sendTimer) clearTimeout(sendTimer)
     sendTimer = setTimeout(() => {
          sendTimer = null
          send()
     }, SEND_DELAY_MS)
}

function send() {
     const ticket = parts.ticket
     if (ticket) branch = ticket.outlet
     if (branch === null) return
     const adding = parts.adding
     last = {
          outlet: branch,
          till: tillCode(),
          title: ticket?.title ?? '',
          rate: ticket?.rate ?? 0,
          lines: [...(ticket?.lines ?? []), ...(adding?.lines ?? [])],
          totals: mergeTotals(ticket?.totals ?? null, adding?.totals ?? null),
          paid: ticket?.paid ?? null,
          paying: parts.paying,
          payment: parts.payment,
          at: Date.now(),
     }
     openChannel()?.postMessage(last)
     // The POS left (no ticket): idle sent; nothing more from this tab until a POS is open again
     // (an order pad elsewhere — a waiter's page — is not the till's)
     if (!ticket) branch = null
     if (timer) clearTimeout(timer)
     timer = setTimeout(() => {
          timer = null
          if (last) void Promise.resolve(sink?.(last)).catch(() => undefined)
     }, SINK_DELAY_MS)
}

/**
 * Publishes one part of this till's ticket every time it changes; clears it when the screen that
 * shows it goes (the cashier left the POS: the display is idle again).
 */
export function useFeedPart<P extends Part>(part: P, data: Parts[P]) {
     const json = JSON.stringify(data ?? null)
     useEffect(() => {
          parts[part] = JSON.parse(json)
          publish()
     }, [part, json])
     useEffect(
          () => () => {
               parts[part] = null
               publish()
          },
          [part],
     )
}

/** Where the till's feed is saved (the server), for displays on other devices */
export function useFeedSink(save: (feed: DisplayFeed) => unknown) {
     useEffect(() => {
          sink = save
          return () => {
               if (sink === save) sink = null
          }
     }, [save])
}

/**
 * The display's side, in this browser: the newest feed of a POS tab of this branch (`till`: only
 * that till's). Asks the open POS tabs to send theirs when it opens.
 */
export function useLocalFeed(outlet: number, till: string | null): DisplayFeed | null {
     const [feed, setFeed] = useState<DisplayFeed | null>(null)
     useEffect(() => {
          if (typeof BroadcastChannel === 'undefined') return
          const c = new BroadcastChannel(CHANNEL)
          c.onmessage = (e: MessageEvent<DisplayFeed | { hello: true }>) => {
               const m = e.data
               if (!m || 'hello' in m || m.outlet !== outlet) return
               if (till && m.till !== till) return
               setFeed((f) => (f && f.at > m.at ? f : m))
          }
          c.postMessage({ hello: true })
          return () => c.close()
     }, [outlet, till])
     return feed
}
