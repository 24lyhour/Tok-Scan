/**
 * Plan & billing auto-renew (ABA Credentials on File, tok-scan's plan subscription) against real
 * Payload + Postgres, with a FAKE ABA PayWay (fetch is replaced for *.payway.com.kh only): the card
 * saved by the first payment (ABA's token callback, believed only as far as it can do no harm), the
 * daily job charging it before the month ends — once — and stopping after declines or a plan change;
 * and a card / ABA account LINKED without paying (on at once, charged as unscheduled MITU_FLEX).
 * Creates its own restaurant; tok-scan's own ABA account (one shared record) is put back afterwards.
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import type { Organization, PlanAutopay, TokscanBilling, User } from '@/payload-types'

vi.mock('server-only', () => ({}))
vi.mock(
     'next/font/google',
     () => new Proxy({}, { get: () => () => ({ className: '', variable: '', style: {} }) }),
)
vi.mock('next/font/local', () => ({ default: () => ({ className: '', variable: '', style: {} }) }))

// The real ABA client (its fetch is faked below), and a public address without a request
process.env.ABA_FAKE = '0'
process.env.CANONICAL_HOST = 'it.tok-scan.local'

const { chargeDueAutopays } = await import('@/modules/subscriptions/server/autopay')
const { fetchLinkedToken, savingCard } =
     await import('@/modules/subscriptions/server/autopay-store')
const { startAutoRenewLink } = await import('@/modules/subscriptions/server/autopay-link')
const { createPlanInvoice, startPlanCardPayment, subscriptionOf } =
     await import('@/modules/subscriptions/server/invoices')
const { planAbaCallback } = await import('@/modules/subscriptions/server/callback')
const { quotePlan } = await import('@/modules/subscriptions/logic/billing')
const { abaCtid } = await import('@/modules/payment-methods')

const run = Date.now().toString(36)
const DAY = 24 * 60 * 60 * 1000
let payload: Payload
let owner: User
let org: Organization
let savedGateway: TokscanBilling | null = null

/** What the fake ABA answers to check-transaction (0 approved · 2 pending · 3 declined) */
let aba: { code: number; amount?: number } = { code: 2 }
const calls: { path: string; body: Record<string, unknown> | null }[] = []

const realFetch = globalThis.fetch
vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
     const url = String(input instanceof Request ? input.url : input)
     if (!url.includes('payway.com.kh')) return realFetch(input, init)
     const body =
          typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null
     calls.push({ path: new URL(url).pathname, body })
     if (url.includes('aof/link-account')) {
          return Response.json({
               qr_string: 'ABA-LINK-QR',
               abapay_deeplink: 'abamobilebank://link',
               status: { code: '00', message: 'Success.' },
          })
     }
     if (url.includes('get-token-details')) {
          return Response.json({
               payment_credential: {
                    ctid: abaCtid(org.id),
                    pwt: 'PWT-ACCOUNT',
                    source_of_fund: '000 111 222',
                    type: 'ABA ACCOUNT',
                    status: 1,
               },
               status: { code: '00', message: 'Success.' },
          })
     }
     if (url.includes('check-transaction')) {
          return Response.json({
               data: {
                    payment_status_code: aba.code,
                    payment_amount: aba.amount,
                    payment_currency: 'USD',
                    apv: '777001',
               },
               status: { code: '00', message: 'Success.' },
          })
     }
     return Response.json({ status: { code: '00', message: 'Success.' } })
})

afterEach(() => {
     aba = { code: 2 }
     calls.length = 0
})

const charges = () => calls.filter((c) => c.path.endsWith('/payment-credential'))
const callback = (body: unknown) =>
     planAbaCallback(
          new Request('http://it.tok-scan.local/payway/plan-callback', {
               method: 'POST',
               headers: { 'content-type': 'application/json' },
               body: JSON.stringify(body),
          }),
     )

async function autopay(withToken = false): Promise<PlanAutopay> {
     const { docs } = await payload.find({
          collection: 'plan-autopay',
          where: { tenant: { equals: org.id } },
          depth: 0,
          overrideAccess: true,
          showHiddenFields: withToken,
     })
     return docs[0]!
}

async function setOrg(data: Partial<Organization>) {
     org = await payload.update({
          collection: 'organizations',
          id: org.id,
          data,
          depth: 0,
          overrideAccess: true,
     })
}

beforeAll(async () => {
     payload = await getPayload({ config: await config })
     savedGateway = await payload.findGlobal({ slug: 'tokscan-billing', overrideAccess: true })
     // tok-scan's own ABA account (the key is encrypted by the global's hook), switched on
     await payload.updateGlobal({
          slug: 'tokscan-billing',
          data: {
               abaMerchantId: 'tokscan-it',
               abaApiKey: 'it-api-key',
               abaSandbox: true,
               abaActive: true,
          },
          overrideAccess: true,
     })
     owner = await payload.create({
          collection: 'users',
          data: {
               email: `autopay-owner-${run}@test.tok-scan.local`,
               password: 'test-password-123',
               name: 'owner',
          },
          overrideAccess: true,
     })
     org = await payload.create({
          collection: 'organizations',
          data: {
               name: `IT Autopay ${run}`,
               slug: `it-autopay-${run}`,
               code: `A${run}`.slice(0, 6).toUpperCase(),
               owner: owner.id,
               status: 'active',
               plan: 'growth',
               planPeriod: 'month',
               paidUntil: new Date(Date.now() + 20 * DAY).toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
})

afterAll(async () => {
     if (!payload) return
     if (org) {
          const mine = { tenant: { equals: org.id } }
          await payload.delete({ collection: 'plan-autopay', where: mine, overrideAccess: true })
          await payload.delete({ collection: 'plan-invoices', where: mine, overrideAccess: true })
          await payload.delete({ collection: 'organizations', id: org.id, overrideAccess: true })
     }
     if (owner) await payload.delete({ collection: 'users', id: owner.id, overrideAccess: true })
     if (savedGateway) {
          const g = savedGateway
          await payload.updateGlobal({
               slug: 'tokscan-billing',
               data: {
                    abaMerchantId: g.abaMerchantId ?? null,
                    // Already encrypted: written back as it was
                    abaApiKey: g.abaApiKey ?? null,
                    abaSandbox: g.abaSandbox ?? true,
                    abaActive: g.abaActive ?? false,
               },
               overrideAccess: true,
          })
     }
})

describe('auto-renew (ABA Credentials on File)', () => {
     const tranId = `TSIT${run}`.toUpperCase().slice(0, 20)

     it('the first payment saves the card: the token is kept hidden, active once that payment is paid', async () => {
          const now = new Date()
          const invoice = await createPlanInvoice(
               payload,
               org.id,
               quotePlan(subscriptionOf(org), { plan: 'growth', period: 'month' }, now),
               now,
          )
          expect(invoice.kind).toBe('renewal')
          await payload.update({
               collection: 'plan-invoices',
               id: invoice.id,
               data: { tranId },
               depth: 0,
               overrideAccess: true,
          })
          const ctid = abaCtid(org.id)
          await savingCard(payload, {
               organizationId: org.id,
               ctid,
               tranId,
               plan: 'growth',
               amount: 49,
          })

          // ABA's token arrives before the payment is confirmed: kept, still pending
          await callback({
               tran_id: tranId,
               payment_credential: {
                    ctid,
                    pwt: 'PWT-IT-1',
                    type: 'Visa',
                    source_of_fund: '411111xxxxxx4242',
                    status: 1,
               },
          })
          const saved = await autopay(true)
          expect(saved).toMatchObject({ status: 'pending', cardType: 'Visa', last4: '4242' })
          expect(saved.pwt).toMatch(/^enc:v1:/)
          // Never sent by the API, not even with full access, unless asked for by the server
          expect((await autopay()).pwt).toBeUndefined()

          // The payment is confirmed (ABA asked, never the body) → auto-renew is on
          aba = { code: 0, amount: 49 }
          await callback({ tran_id: tranId })
          expect((await autopay()).status).toBe('active')

          // Another token for the same restaurant afterwards is not taken
          await callback({ payment_credential: { ctid, pwt: 'PWT-FORGED', status: 1 } })
          expect((await autopay(true)).pwt).toBe(saved.pwt)
     })

     it('the daily job charges the saved card from 3 days before the month ends — once', async () => {
          const now = new Date()
          await setOrg({ paidUntil: new Date(now.getTime() + 10 * DAY).toISOString() })
          expect((await chargeDueAutopays(payload, now)).waiting).toBe(1)
          expect(charges()).toHaveLength(0)

          const end = new Date(now.getTime() + 2 * DAY)
          await setOrg({ paidUntil: end.toISOString() })
          aba = { code: 0, amount: 49 }
          expect((await chargeDueAutopays(payload, now)).charged).toBe(1)
          expect(charges()).toHaveLength(1)
          expect(charges()[0]!.body).toMatchObject({
               merchant_id: 'tokscan-it',
               ctid: abaCtid(org.id),
               pwt: 'PWT-IT-1',
               amount: 49,
               currency: 'USD',
               token_flag: 'MITR_FIX',
          })

          // Paid: the plan runs a month longer, the invoice says auto-renew
          const after = await payload.findByID({
               collection: 'organizations',
               id: org.id,
               depth: 0,
               overrideAccess: true,
          })
          expect(new Date(after.paidUntil!).getTime()).toBeGreaterThan(end.getTime() + 27 * DAY)
          const { docs } = await payload.find({
               collection: 'plan-invoices',
               where: { tenant: { equals: org.id }, reference: { like: 'Auto-renew' } },
               depth: 0,
               overrideAccess: true,
          })
          expect(docs).toHaveLength(1)
          expect(docs[0]).toMatchObject({ status: 'paid', paidVia: 'aba', kind: 'renewal' })

          // Run again the same day: nothing charged twice
          await setOrg({ paidUntil: end.toISOString() })
          calls.length = 0
          expect((await chargeDueAutopays(payload, now)).charged).toBe(0)
          expect(charges()).toHaveLength(0)
     })

     it('declined three days in a row → stopped, the card removed at ABA, the invoice left to pay', async () => {
          // From the day after the last charge (one try a day), within the last 3 days
          const end = new Date(Date.now() + 4 * DAY)
          await setOrg({ paidUntil: end.toISOString() })
          aba = { code: 3 }
          for (const daysBefore of [3, 2, 1]) {
               const at = new Date(end.getTime() - daysBefore * DAY + DAY / 2)
               expect((await chargeDueAutopays(payload, at)).declined).toBe(1)
          }
          expect(charges()).toHaveLength(3)
          const row = await autopay(true)
          expect(row).toMatchObject({
               status: 'failed',
               stopped: 'declined',
               pwt: null,
               failures: 3,
          })
          expect(calls.some((c) => c.path.endsWith('/remove-token'))).toBe(true)
          // One renewal invoice, tried three times, still waiting for the owner
          const { docs } = await payload.find({
               collection: 'plan-invoices',
               where: { tenant: { equals: org.id }, status: { equals: 'unpaid' } },
               depth: 0,
               overrideAccess: true,
          })
          expect(docs).toHaveLength(1)
     })

     it('a change of plan stops it', async () => {
          const row = await autopay()
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: {
                    status: 'active',
                    stopped: null,
                    failures: 0,
                    lastTriedAt: null,
                    pwt: (await import('@/modules/payment-methods/payload')).encryptSecret('PWT-2'),
               },
               depth: 0,
               overrideAccess: true,
          })
          await setOrg({ plan: 'premium' })
          expect((await chargeDueAutopays(payload)).stopped).toBe(1)
          expect(await autopay()).toMatchObject({ status: 'off', stopped: 'planChanged' })
          expect(charges()).toHaveLength(0)
     })

     it('a card linked without paying: on as soon as ABA sends its token, charged as MITU_FLEX', async () => {
          await setOrg({
               plan: 'growth',
               planPeriod: 'month',
               paidUntil: new Date(Date.now() + 20 * DAY).toISOString(),
          })
          const started = await startAutoRenewLink(payload, org, 'linkCard')
          if (!started.ok || started.method !== 'linkCard') throw new Error('link card refused')
          // ABA's web integration: a signed multipart form the owner's browser posts
          expect(started.web?.formUrl).toContain('/api/payment-credential/v3/cof/link-card')
          expect(started.web?.fields).toMatchObject({
               ctid: abaCtid(org.id),
               token_flag: 'CITI_FLEX',
               currency: 'USD',
          })
          expect(started.web?.fields.hash).toBeTruthy()
          const pending = await autopay()
          expect(pending).toMatchObject({ status: 'pending', method: 'linkCard', amount: 49 })
          expect(pending.requestId).toBe(started.web?.fields.request_id)

          await callback({
               request_id: pending.requestId,
               payment_credential: {
                    ctid: abaCtid(org.id),
                    pwt: 'PWT-LINKED',
                    source_of_fund: '424242******4242',
                    type: 'Visa',
                    status: 1,
               },
          })
          expect(await autopay()).toMatchObject({
               status: 'active',
               cardType: 'Visa',
               last4: '4242',
          })

          await setOrg({ paidUntil: new Date(Date.now() + 2 * DAY).toISOString() })
          await chargeDueAutopays(payload)
          expect(charges()).toHaveLength(1)
          expect(charges()[0]!.body).toMatchObject({
               token_flag: 'MITU_FLEX',
               ctid: abaCtid(org.id),
          })
     })

     it('an ABA account linked by QR: the token found by Get token details when no callback came', async () => {
          await setOrg({ paidUntil: new Date(Date.now() + 20 * DAY).toISOString() })
          const started = await startAutoRenewLink(payload, org, 'linkAccount')
          expect(started).toMatchObject({
               ok: true,
               qrString: 'ABA-LINK-QR',
               deeplink: 'abamobilebank://link',
          })
          // The card linked before is removed at ABA and replaced
          expect(calls.some((c) => c.path.endsWith('/remove-token'))).toBe(true)
          const pending = await autopay()
          expect(pending).toMatchObject({ status: 'pending', method: 'linkAccount' })

          await fetchLinkedToken(payload, pending)
          const asked = calls.find((c) => c.path.endsWith('/get-token-details'))
          expect(asked?.body).toMatchObject({ request_id: pending.requestId })
          expect(await autopay()).toMatchObject({ status: 'active', cardType: 'ABA ACCOUNT' })
     })

     it('ABA PAY: paid in ABA’s window — with auto-renew it links the ABA account (abapay_deeplink)', async () => {
          await setOrg({ plan: 'growth', planPeriod: 'month' })
          const now = new Date()
          const invoice = await createPlanInvoice(
               payload,
               org.id,
               quotePlan(subscriptionOf(org), { plan: 'growth', period: 'month' }, now),
               now,
          )
          const payer = { firstName: 'Test', lastName: 'Owner', email: 'o@test.local', phone: '' }
          const once = await startPlanCardPayment(payload, invoice, org.name, {
               autoRenew: false,
               payer,
               via: 'abaPay',
          })
          if (!once.ok) throw new Error('ABA PAY refused')
          expect(once.web?.fields.payment_option).toBe('abapay_khqr')
          expect(once.web?.fields.ctid).toBeUndefined()

          const renewing = await startPlanCardPayment(payload, invoice, org.name, {
               autoRenew: true,
               payer,
               via: 'abaPay',
          })
          if (!renewing.ok) throw new Error('ABA PAY refused')
          expect(renewing.web?.fields).toMatchObject({
               payment_option: 'abapay_deeplink',
               ctid: abaCtid(org.id),
               token_flag: 'CITR_FIX',
               frequency: '1M',
          })
          expect(await autopay()).toMatchObject({ status: 'pending', method: 'subscription' })
     })
})
