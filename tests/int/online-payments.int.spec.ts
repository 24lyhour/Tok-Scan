/**
 * Online payments (Module 4) against real Payload + Postgres, with a FAKE ABA PayWay (fetch is
 * replaced for *.payway.com.kh only) — no sandbox keys needed. Checks what settling a guest's
 * checkout does: the invoice + ABA payment + paid orders, never billing twice, the callback never
 * trusting its body, and the failed / expired / duplicate endings.
 * Creates its own restaurant with a unique suffix and removes it afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { CheckoutPayment, Organization, Outlet, Table, User } from '@/payload-types'

// Server modules guard themselves with `import 'server-only'` (Next.js); a test runs them directly
vi.mock('server-only', () => ({}))
// Pulled in through the modules' page exports: a font loader is a Next.js build step
vi.mock(
     'next/font/google',
     () => new Proxy({}, { get: () => () => ({ className: '', variable: '', style: {} }) }),
)
vi.mock('next/font/local', () => ({ default: () => ({ className: '', variable: '', style: {} }) }))

const { abaCallback } = await import('@/modules/billing/online/callback')
const { settleCheckout, settleLeftCheckouts } =
     await import('@/modules/billing/online/server/settle')
const { onlinePaymentPending } = await import('@/modules/billing/online/server/checkout')

const run = Date.now().toString(36)
let payload: Payload
let owner: User
let org: Organization
let outlet: Outlet
let table: Table
let seq = 0

/** What the fake ABA answers to check-transaction (payment_status_code: 0 approved · 2 pending · 3 declined) */
let aba: { code: number; amount?: number; currency?: string; down?: boolean } = { code: 2 }
const abaCalls: string[] = []

const realFetch = globalThis.fetch
/** Telegram's sendMessage (a fake: the bill-paid alert, Settings → Notifications) */
const telegramCalls: Record<string, unknown>[] = []
vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
     const url = String(input instanceof Request ? input.url : input)
     if (url.startsWith('https://api.telegram.org/')) {
          telegramCalls.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
          return Response.json({ ok: true, result: {} })
     }
     if (!url.includes('payway.com.kh')) return realFetch(input, init)
     abaCalls.push(url)
     if (aba.down) throw new TypeError('fetch failed')
     return Response.json({
          data: {
               payment_status_code: aba.code,
               payment_amount: aba.amount,
               payment_currency: aba.currency ?? 'USD',
               apv: '544415',
          },
          status: { code: '00', message: 'Success.' },
     })
})

afterEach(() => {
     aba = { code: 2 }
     abaCalls.length = 0
})

/** A table visit with one served order of `total` dollars, and the guest's pending checkout for it */
async function servedVisitWithCheckout(total = 13, minutesLeft = 5) {
     const n = ++seq
     const now = new Date()
     const session = await payload.create({
          collection: 'table-sessions',
          data: {
               tenant: org.id,
               outlet: outlet.id,
               table: table.id,
               type: 'dine_in',
               number: `IT-${run}-${n}`,
               status: 'open',
               startedAt: now.toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
     const order = await payload.create({
          collection: 'orders',
          data: {
               tenant: org.id,
               outlet: outlet.id,
               table: table.id,
               type: 'dine_in',
               session: session.id,
               number: `ORD-${run}-${n}`,
               status: 'served',
               source: 'qr',
               items: [
                    { name: { en: 'Fish Amok' }, unitPrice: total, quantity: 1, lineTotal: total },
               ],
               subtotal: total,
               serviceCharge: 0,
               vat: 0,
               total,
               placedAt: now.toISOString(),
               servedAt: now.toISOString(),
               activity: [{ at: now.toISOString(), status: 'served', by: 'test' }],
          },
          depth: 0,
          overrideAccess: true,
     })
     const checkout = await payload.create({
          collection: 'checkout-payments',
          data: {
               tenant: org.id,
               outlet: outlet.id,
               session: session.id,
               orders: [order.id],
               billKey: String(order.id),
               tranId: `TSIT${run}${n}`.slice(0, 20).toUpperCase(),
               amount: total,
               status: 'pending',
               qrString: 'TEST KHQR',
               source: 'guest',
               flow: 'qr',
               expiresAt: new Date(now.getTime() + minutesLeft * 60_000).toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
     return { session, order, checkout }
}

const reload = (checkout: CheckoutPayment) =>
     payload.findByID({
          collection: 'checkout-payments',
          id: checkout.id,
          depth: 0,
          overrideAccess: true,
     })

const invoicesOf = async (sessionId: number) =>
     (
          await payload.find({
               collection: 'invoices',
               where: { session: { equals: sessionId } },
               depth: 0,
               overrideAccess: true,
          })
     ).docs

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `pay-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Pay ${run}`,
               slug: `it-pay-${run}`,
               code: `P${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
          },
          overrideAccess: true,
     })
     outlet = await payload.create({
          collection: 'outlets',
          data: { name: 'P1', tenant: org.id, currency: { exchangeRate: 4100 } },
          overrideAccess: true,
     })
     table = await payload.create({
          collection: 'tables',
          data: { tenant: org.id, outlet: outlet.id, number: 1, label: 'T01', qrKey: `pay${run}` },
          overrideAccess: true,
     })
     // The restaurant's ABA PayWay (the key is encrypted by the collection's hook)
     await payload.create({
          collection: 'payment-methods',
          data: {
               tenant: org.id,
               provider: 'aba_payway',
               merchantId: 'ec000002',
               apiKey: 'test-api-key',
               sandbox: true,
               active: true,
          },
          overrideAccess: true,
     })
})

afterAll(async () => {
     if (!payload || !org) return
     const mine = { tenant: { equals: org.id } }
     for (const collection of [
          'checkout-payments',
          'payments',
          'invoices',
          'orders',
          'table-sessions',
          'tables',
          'payment-methods',
          'outlets',
     ] as const) {
          await payload.delete({ collection, where: mine, overrideAccess: true })
     }
     await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
})

describe('settling a guest’s online payment', () => {
     it('ABA approved the full amount → invoice, ABA payment, paid orders, checkout paid, table free', async () => {
          const { session, order, checkout } = await servedVisitWithCheckout(13)
          aba = { code: 0, amount: 13 }

          expect(await settleCheckout(payload, checkout)).toBe('paid')

          const [invoice] = await invoicesOf(session.id)
          expect(invoice).toMatchObject({ status: 'paid', total: 13, by: 'ABA PayWay' })
          expect(invoice?.number).toMatch(/^INV-/)
          const payments = await payload.find({
               collection: 'payments',
               where: { invoice: { equals: invoice!.id } },
               depth: 0,
               overrideAccess: true,
          })
          expect(payments.docs).toHaveLength(1)
          expect(payments.docs[0]).toMatchObject({ method: 'aba', amount: 13, reference: '544415' })
          expect((await reload(checkout)).status).toBe('paid')
          const paid = await payload.findByID({
               collection: 'orders',
               id: order.id,
               depth: 0,
               overrideAccess: true,
          })
          expect(paid.paidAt).toBeTruthy()
          const visit = await payload.findByID({
               collection: 'table-sessions',
               id: session.id,
               depth: 0,
               overrideAccess: true,
          })
          expect(visit.status).toBe('closed')
     })

     it('two confirmations at once (callback + the guest’s screen) → billed once', async () => {
          const { session, checkout } = await servedVisitWithCheckout(20)
          aba = { code: 0, amount: 20 }

          const results = await Promise.all([
               settleCheckout(payload, checkout),
               settleCheckout(payload, checkout),
          ])

          expect(results).toEqual(['paid', 'paid'])
          expect(await invoicesOf(session.id)).toHaveLength(1)
     })

     it('ABA still waiting → stays pending, nothing billed; the counter is blocked meanwhile', async () => {
          const { session, order, checkout } = await servedVisitWithCheckout()
          aba = { code: 2 }

          expect(await settleCheckout(payload, checkout)).toBe('pending')
          expect(await invoicesOf(session.id)).toHaveLength(0)
          expect(await onlinePaymentPending(payload, session.id)).toBe(true)
          // …and the counter can't change its orders (void) meanwhile
          expect(await onlinePaymentPending(payload, { order: order.id })).toBe(true)
     })

     it('ABA declined → failed, and the counter can take payment again', async () => {
          const { session, checkout } = await servedVisitWithCheckout()
          aba = { code: 3 }

          expect(await settleCheckout(payload, checkout)).toBe('failed')
          expect(await invoicesOf(session.id)).toHaveLength(0)
          expect(await onlinePaymentPending(payload, session.id)).toBe(false)
     })

     it('approved for another amount → failed, never marked paid', async () => {
          const { session, checkout } = await servedVisitWithCheckout(13)
          aba = { code: 0, amount: 1 }

          expect(await settleCheckout(payload, checkout)).toBe('failed')
          expect(await invoicesOf(session.id)).toHaveLength(0)
          expect((await reload(checkout)).message).toMatch(/Amount differs/)
     })

     it('QR ran out long ago and ABA has nothing → expired', async () => {
          const { checkout } = await servedVisitWithCheckout(13, -10)
          aba = { code: 2 }

          expect(await settleCheckout(payload, checkout)).toBe('expired')
     })

     it('QR ran out but ABA can’t be reached → stays pending (never expired on a guess)', async () => {
          const { checkout } = await servedVisitWithCheckout(13, -10)
          aba = { code: 2, down: true }

          expect(await settleCheckout(payload, checkout)).toBe('pending')
          expect((await reload(checkout)).status).toBe('pending')
     })

     it('a QR paid at the last second, never confirmed → settled before the counter takes money', async () => {
          const { session, checkout } = await servedVisitWithCheckout(11, -10)
          // Ran out long ago: it no longer blocks the counter…
          expect(await onlinePaymentPending(payload, session.id)).toBe(false)
          aba = { code: 0, amount: 11 }

          // …so the counter (and a new QR) first asks ABA about it: paid → the bill is paid
          await settleLeftCheckouts(payload, session.id)

          expect((await reload(checkout)).status).toBe('paid')
          expect(await invoicesOf(session.id)).toHaveLength(1)
     })

     it('left payments: one still unpaid at ABA → expired, nothing billed', async () => {
          const { session, checkout } = await servedVisitWithCheckout(7, -10)
          aba = { code: 2 }

          await settleLeftCheckouts(payload, session.id)

          expect((await reload(checkout)).status).toBe('expired')
          expect(await invoicesOf(session.id)).toHaveLength(0)
     })

     it('approved, but the orders were already paid at the counter → duplicate, not billed again', async () => {
          const first = await servedVisitWithCheckout(9)
          aba = { code: 0, amount: 9 }
          expect(await settleCheckout(payload, first.checkout)).toBe('paid')
          // A second checkout for the same (now paid) orders
          const again = await payload.create({
               collection: 'checkout-payments',
               data: {
                    tenant: org.id,
                    outlet: outlet.id,
                    session: first.session.id,
                    orders: [first.order.id],
                    billKey: String(first.order.id),
                    tranId: `TSDUP${run}`.slice(0, 20).toUpperCase(),
                    amount: 9,
                    status: 'pending',
                    qrString: 'TEST KHQR',
                    source: 'guest',
                    flow: 'qr',
                    expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
               },
               depth: 0,
               overrideAccess: true,
          })

          expect(await settleCheckout(payload, again)).toBe('duplicate')
          expect(await invoicesOf(first.session.id)).toHaveLength(1)
     })
})

describe('Telegram alert (Settings → Notifications)', () => {
     const setTelegram = (telegram: Organization['telegram']) =>
          payload.update({
               collection: 'organizations',
               id: org.id,
               data: { telegram },
               depth: 0,
               overrideAccess: true,
          })
     afterEach(async () => {
          delete process.env.TELEGRAM_BOT_TOKEN
          telegramCalls.length = 0
          await setTelegram({ chatId: null, topicId: null, payments: true })
     })

     it('a bill paid → one message to the restaurant’s group (and topic): amount, table, how, who', async () => {
          process.env.TELEGRAM_BOT_TOKEN = 'it-bot-token'
          await setTelegram({ chatId: '-1007770001', topicId: 5, payments: true })
          const { session, checkout } = await servedVisitWithCheckout(13)
          aba = { code: 0, amount: 13 }
          expect(await settleCheckout(payload, checkout)).toBe('paid')

          await vi.waitFor(() => expect(telegramCalls).toHaveLength(1))
          const [invoice] = await invoicesOf(session.id)
          const sent = telegramCalls[0]!
          expect(sent).toMatchObject({
               chat_id: '-1007770001',
               message_thread_id: 5,
               parse_mode: 'HTML',
          })
          const text = String(sent.text)
          expect(text).toContain('<b>$13.00 paid</b>')
          expect(text).toContain(`Table T01 · ${invoice!.number}`)
          expect(text).toContain('ABA KHQR $13.00')
          expect(text).toContain('By ABA PayWay')
     })

     it('switched off, no group saved, or no bot on the server → nothing sent', async () => {
          process.env.TELEGRAM_BOT_TOKEN = 'it-bot-token'
          await setTelegram({ chatId: '-1007770001', topicId: null, payments: false })
          aba = { code: 0, amount: 13 }
          expect(await settleCheckout(payload, (await servedVisitWithCheckout(13)).checkout)).toBe(
               'paid',
          )
          await setTelegram({ chatId: null, topicId: null, payments: true })
          expect(await settleCheckout(payload, (await servedVisitWithCheckout(13)).checkout)).toBe(
               'paid',
          )
          delete process.env.TELEGRAM_BOT_TOKEN
          await setTelegram({ chatId: '-1007770001', topicId: null, payments: true })
          expect(await settleCheckout(payload, (await servedVisitWithCheckout(13)).checkout)).toBe(
               'paid',
          )
          await new Promise((resolve) => setTimeout(resolve, 300))
          expect(telegramCalls).toHaveLength(0)
     })
})

describe('POST /payway/callback', () => {
     const post = (body: unknown) =>
          abaCallback(
               new Request('http://localhost/payway/callback', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify(body),
               }),
          )

     it('never trusts its body: "status 0" while ABA says pending → still pending', async () => {
          const { session, checkout } = await servedVisitWithCheckout()
          aba = { code: 2 }

          const response = await post({ tran_id: checkout.tranId, status: '0', apv: '999999' })

          expect(response.status).toBe(200)
          expect(abaCalls.some((u) => u.includes('check-transaction-2'))).toBe(true)
          expect((await reload(checkout)).status).toBe('pending')
          expect(await invoicesOf(session.id)).toHaveLength(0)
     })

     it('ABA confirms → the bill is paid', async () => {
          const { checkout } = await servedVisitWithCheckout(13)
          aba = { code: 0, amount: 13 }

          await post({ tran_id: checkout.tranId })

          expect((await reload(checkout)).status).toBe('paid')
     })

     it('unknown or odd tran_id → 200, ABA not even asked', async () => {
          expect((await post({ tran_id: 'TSNOSUCHONE' })).status).toBe(200)
          expect((await post({ tran_id: 'bad;id' })).status).toBe(200)
          expect(abaCalls).toHaveLength(0)
     })
})
