/**
 * Plan & billing auto-renew (ABA Credentials on File, tok-scan's plan subscription) against real
 * Payload + Postgres, with a FAKE ABA PayWay (fetch is replaced for *.payway.com.kh only): the card
 * saved by the first payment (ABA's token callback, believed only as far as it can do no harm), the
 * daily job charging it before the month ends — once — retrying a declined card (the owner emailed)
 * and stopping after 4 declines or a plan change;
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
const { sendAutoRenewReminders } = await import('@/modules/subscriptions/server/reminders')
const { alertStaff } = await import('@/modules/subscriptions/server/staff-alert')
const {
     applyDueInvoices,
     createPlanInvoice,
     recordPlanPayment,
     startPlanCardPayment,
     subscriptionOf,
} = await import('@/modules/subscriptions/server/invoices')
const { planAbaCallback } = await import('@/modules/subscriptions/server/callback')
const { quotePlan } = await import('@/modules/subscriptions/logic/billing')
const { abaCtid } = await import('@/modules/payment-methods')
const { encryptSecret } = await import('@/modules/payment-methods/payload')

const run = Date.now().toString(36)
const DAY = 24 * 60 * 60 * 1000
let payload: Payload
let owner: User
let org: Organization
let savedGateway: TokscanBilling | null = null

/** What the fake ABA answers to check-transaction (0 approved · 2 pending · 3 declined) */
let aba: { code: number; amount?: number } = { code: 2 }
/** What the fake ABA answers to Get token details (the token a link saved), and to close-transaction */
const ACCOUNT_TOKEN = {
     pwt: 'PWT-ACCOUNT',
     source_of_fund: '000 111 222',
     type: 'ABA ACCOUNT',
}
let linked: { pwt: string; source_of_fund: string; type: string } = ACCOUNT_TOKEN
let closes = true
/** check-transaction answers in turn, before falling back to `aba` */
let nextChecks: { code: number; amount?: number }[] = []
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
               payment_credential: { ctid: abaCtid(org.id), ...linked, status: 1 },
               status: { code: '00', message: 'Success.' },
          })
     }
     if (url.includes('close-transaction') && !closes) {
          return Response.json({ status: { code: '99', message: 'Not closed.' } }, { status: 500 })
     }
     if (url.includes('check-transaction')) {
          const answer = nextChecks.shift() ?? aba
          return Response.json({
               data: {
                    payment_status_code: answer.code,
                    payment_amount: answer.amount,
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
     linked = ACCOUNT_TOKEN
     closes = true
     nextChecks = []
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

          // A forged token without the first payment's tran_id (or with another): never taken
          for (const forged of [{}, { tran_id: 'TSGUESS0001' }]) {
               await callback({
                    ...forged,
                    payment_credential: { ctid, pwt: 'PWT-FORGED', type: 'Visa', status: 1 },
               })
          }
          expect(await autopay(true)).toMatchObject({ status: 'pending', pwt: null })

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

     it('declined: tried again 1, 2 and 2 days later, the owner emailed each time; stopped after 4', async () => {
          const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined as never)
          const toOwner = () => sendEmail.mock.calls.filter(([e]) => e.to === owner.email)
          try {
               // From the day after the last charge (one try a day), within the last 3 days
               const end = new Date(Date.now() + 4 * DAY)
               await setOrg({ paidUntil: end.toISOString() })
               aba = { code: 3 }
               const first = new Date(end.getTime() - 3 * DAY + DAY / 2)
               const at = (days: number) => new Date(first.getTime() + days * DAY)
               let last: Awaited<ReturnType<typeof chargeDueAutopays>> | null = null
               // Tries on days 0, 1, 3 and 5; nothing in between
               for (const [day, tries] of [
                    [0, 1],
                    [1, 1],
                    [2, 0],
                    [3, 1],
                    [4, 0],
                    [5, 1],
               ] as const) {
                    last = await chargeDueAutopays(payload, at(day))
                    expect(last.declined).toBe(tries)
               }
               expect(charges()).toHaveLength(4)

               // An email after each decline: the first three name the next try, the last says stopped
               const subjects = toOwner().map(([e]) => e.subject)
               expect(subjects).toHaveLength(4)
               expect(subjects.slice(0, 3)).toEqual(
                    Array(3).fill(`Auto-renew couldn’t charge your card for ${org.name}`),
               )
               expect(subjects[3]).toBe(
                    `Auto-renew stopped for ${org.name}: pay $49.00 to keep it open`,
               )
               const firstEmail = String(toOwner()[0]![0].html)
               expect(firstEmail).toContain('We’ll try again on')
               expect(firstEmail).toContain('/settings/billing')
               expect(String(toOwner()[3]![0].html)).toContain('declined each time')

               // Staff are told it stopped (the daily job emails them)
               expect(last!.problems).toContainEqual({ kind: 'stopped', organizationId: org.id })
               const row = await autopay(true)
               expect(row).toMatchObject({
                    status: 'failed',
                    stopped: 'declined',
                    pwt: null,
                    failures: 4,
               })
               expect(calls.some((c) => c.path.endsWith('/remove-token'))).toBe(true)
               // One renewal invoice, tried four times, still waiting for the owner
               const { docs } = await payload.find({
                    collection: 'plan-invoices',
                    where: { tenant: { equals: org.id }, status: { equals: 'unpaid' } },
                    depth: 0,
                    overrideAccess: true,
               })
               expect(docs).toHaveLength(1)
          } finally {
               sendEmail.mockRestore()
          }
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

          // Anyone can post to the callback: a forged token is never saved — the callback only
          // makes tok-scan ask ABA (Get token details, by the link's request_id)
          linked = { pwt: 'PWT-LINKED', source_of_fund: '424242******4242', type: 'Visa' }
          await callback({
               request_id: pending.requestId,
               payment_credential: {
                    ctid: abaCtid(org.id),
                    pwt: 'PWT-FORGED',
                    source_of_fund: '999999******9999',
                    type: 'JCB',
                    status: 1,
               },
          })
          const asked = calls.find((c) => c.path.endsWith('/get-token-details'))
          expect(asked?.body).toMatchObject({ request_id: pending.requestId })
          expect(await autopay()).toMatchObject({
               status: 'active',
               cardType: 'Visa',
               last4: '4242',
          })
          const { decryptSecret } = await import('@/modules/payment-methods/payload')
          expect(decryptSecret((await autopay(true)).pwt!)).toBe('PWT-LINKED')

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

     it('yesterday’s charge still pending at ABA: never charged again until ABA has closed it', async () => {
          const { encryptSecret } = await import('@/modules/payment-methods/payload')
          const end = new Date(Date.now() + 2 * DAY)
          await setOrg({ plan: 'growth', planPeriod: 'month', paidUntil: end.toISOString() })
          const mine = { tenant: { equals: org.id } }
          await payload.delete({ collection: 'plan-invoices', where: mine, overrideAccess: true })
          const row = await autopay()
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: {
                    status: 'active',
                    method: 'linkCard',
                    plan: 'growth',
                    amount: 49,
                    stopped: null,
                    failures: 0,
                    lastTriedAt: null,
                    pwt: encryptSecret('PWT-HELD'),
               },
               depth: 0,
               overrideAccess: true,
          })
          // Day 1: ABA takes the charge but hasn't confirmed it
          const day1 = new Date(end.getTime() - 2 * DAY)
          expect((await chargeDueAutopays(payload, day1)).pending).toBe(1)
          expect(charges()).toHaveLength(1)

          // Day 2: still pending and ABA won't close it → not charged a second time
          calls.length = 0
          closes = false
          const day2 = await chargeDueAutopays(payload, new Date(day1.getTime() + DAY))
          expect(day2.held).toBe(1)
          // Staff are told it is held (check it in ABA's portal)
          expect(day2.problems).toContainEqual({ kind: 'held', organizationId: org.id })
          expect(calls.some((c) => c.path.endsWith('/close-transaction'))).toBe(true)
          expect(charges()).toHaveLength(0)
          expect(await autopay()).toMatchObject({ status: 'active', failures: 1 })

          // Day 3: ABA closes it (the old try: pending, then closed) → charged again, approved
          calls.length = 0
          closes = true
          nextChecks = [{ code: 2 }, { code: 0, amount: 49 }]
          const outcome = await chargeDueAutopays(payload, new Date(day1.getTime() + 2 * DAY))
          expect(outcome.charged).toBe(1)
          expect(charges()).toHaveLength(1)
          expect(await autopay()).toMatchObject({ status: 'active', failures: 0 })
     })

     it('reminder emails: "renews on" a week before, "card expires" within 30 days — each once', async () => {
          const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined as never)
          const toOwner = () => sendEmail.mock.calls.filter(([e]) => e.to === owner.email)
          try {
               await setOrg({
                    plan: 'growth',
                    planPeriod: 'month',
                    paidUntil: new Date(Date.now() + 5 * DAY).toISOString(),
                    menuLanguage: 'km',
               })
               const row = await autopay()
               await payload.update({
                    collection: 'plan-autopay',
                    id: row.id,
                    data: {
                         status: 'active',
                         method: 'linkCard',
                         plan: 'growth',
                         amount: 49,
                         stopped: null,
                         failures: 0,
                         cardType: 'Visa',
                         last4: '4242',
                         expiresAt: new Date(Date.now() + 20 * DAY).toISOString(),
                         lastChargedAt: null,
                         remindedFor: null,
                         expiryWarnedFor: null,
                    },
                    depth: 0,
                    overrideAccess: true,
               })

               // Both due: one email, in the restaurant's language (Khmer), to the owner
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)
               const [email] = toOwner()[0]!
               expect(email.subject).toContain('tok-scan')
               expect(email.html).toContain('lang="km"')
               expect(email.html).toContain('Visa •••• 4242')
               expect(email.html).toContain('$49.00')
               expect(email.html).toContain('/settings/billing')
               const sent = await autopay()
               expect(sent.remindedFor).toBeTruthy()
               expect(sent.expiryWarnedFor).toBeTruthy()

               // The next day: nothing sent again
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)

               // Can't be sent: staff are told, and it is tried again the next day
               await payload.update({
                    collection: 'plan-autopay',
                    id: row.id,
                    data: { remindedFor: null },
                    depth: 0,
                    overrideAccess: true,
               })
               sendEmail.mockRejectedValueOnce(new Error('Resend is down'))
               const failed = await sendAutoRenewReminders(payload)
               expect(failed.problems).toContainEqual({
                    kind: 'emailFailed',
                    organizationId: org.id,
                    message: 'Resend is down',
               })
               expect((await autopay()).remindedFor).toBeNull()
          } finally {
               sendEmail.mockRestore()
               await setOrg({ menuLanguage: 'en' })
          }
     })

     it('staff alert: one email to every tok-scan staff account, naming each restaurant', async () => {
          const staff = await payload.create({
               collection: 'admins',
               data: { email: `alert-${run}@test.tok-scan.local`, password: 'test-password-123' },
               overrideAccess: true,
          })
          const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined as never)
          try {
               expect(await alertStaff(payload, [])).toBe(false)
               expect(sendEmail).not.toHaveBeenCalled()

               const sent = await alertStaff(payload, [
                    { kind: 'held', organizationId: org.id },
                    { kind: 'abaOff', count: 2 },
               ])
               expect(sent).toBe(true)
               expect(sendEmail).toHaveBeenCalledTimes(1)
               const [email] = sendEmail.mock.calls[0]!
               expect(email.to).toContain(staff.email)
               expect(email.subject).toBe('tok-scan: plan billing needs a look (2)')
               expect(email.html).toContain(`IT Autopay ${run}: a renewal is held.`)
               expect(email.html).toContain('ABA is switched off in the console: 2 auto-renew')
               expect(email.html).toContain('/console')
          } finally {
               sendEmail.mockRestore()
               await payload.delete({ collection: 'admins', id: staff.id, overrideAccess: true })
          }
     })
})

describe('booked changes: nothing paid when booked, paid when they start (decided 2026-12-14)', () => {
     /** A fresh start: no invoices, Growth monthly ending in `days`, the card as given */
     async function start(days: number, card: Partial<PlanAutopay>) {
          await payload.delete({
               collection: 'plan-invoices',
               where: { tenant: { equals: org.id } },
               overrideAccess: true,
          })
          await setOrg({
               plan: 'growth',
               planPeriod: 'month',
               paidUntil: new Date(Date.now() + days * DAY).toISOString(),
          })
          const row = await autopay()
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: {
                    status: 'active',
                    stopped: null,
                    failures: 0,
                    lastTriedAt: null,
                    lastChargedAt: null,
                    plan: 'growth',
                    amount: 49,
                    pwt: encryptSecret('PWT-BOOKED'),
                    ...card,
               },
               depth: 0,
               overrideAccess: true,
          })
     }
     const book = (
          plan: 'starter' | 'growth' | 'premium',
          prepaid: Parameters<typeof quotePlan>[3] = null,
     ) =>
          createPlanInvoice(
               payload,
               org.id,
               quotePlan(subscriptionOf(org), { plan, period: 'month' }, new Date(), prepaid),
          )
     const invoice = (id: number) =>
          payload.findByID({ collection: 'plan-invoices', id, depth: 0, overrideAccess: true })

     it('a linked card pays the booked change when it starts, then renews the new plan', async () => {
          await start(2, { method: 'linkCard' })
          const booked = await book('starter')
          expect(booked).toMatchObject({ kind: 'scheduled', status: 'unpaid', amount: 19 })

          aba = { code: 0, amount: 19 }
          expect((await chargeDueAutopays(payload)).charged).toBe(1)
          expect(charges()).toHaveLength(1)
          expect(charges()[0]!.body).toMatchObject({ amount: 19, token_flag: 'MITU_FLEX' })
          // Paid, waiting for its start; the card now renews Starter
          expect(await invoice(booked.id)).toMatchObject({ status: 'paid', applied: false })
          expect(await autopay()).toMatchObject({ status: 'active', plan: 'starter', amount: 19 })
          expect(subscriptionOf(org).plan).toBe('growth')
     })

     it('a card saved with a payment (fixed amount) can’t pay it: stopped, left for the owner', async () => {
          await start(2, { method: 'subscription' })
          const booked = await book('starter')
          expect((await chargeDueAutopays(payload)).stopped).toBe(1)
          expect(charges()).toHaveLength(0)
          expect(await autopay()).toMatchObject({ status: 'off', stopped: 'planChanged' })
          expect(await invoice(booked.id)).toMatchObject({ status: 'unpaid' })
     })

     it('a next period already paid is credit: Keep Growth costs the difference; the old one never starts', async () => {
          await start(10, { method: 'linkCard' })
          // An older booked change, paid when it was booked (before this rule)
          const old = await book('starter')
          await recordPlanPayment(payload, old.id, { via: 'manual', markedBy: 'it' })
          expect(await invoice(old.id)).toMatchObject({ status: 'paid', applied: false })

          // "Keep Growth": Growth for that same period, the $19 already paid as credit
          const keep = await book('growth', await invoice(old.id))
          expect(keep).toMatchObject({ kind: 'scheduled', listPrice: 49, credit: 19, amount: 30 })
          // While it waits, the paid one is still there (nothing lost if the owner gives up)
          expect(await invoice(old.id)).toMatchObject({ status: 'paid', applied: false })

          await recordPlanPayment(payload, keep.id, { via: 'manual', markedBy: 'it' })
          // The old payment is used up: marked applied without switching
          expect(await invoice(old.id)).toMatchObject({ status: 'paid', applied: true })
          const end = new Date(subscriptionOf(org).paidUntil!)
          expect(await applyDueInvoices(payload, new Date(end.getTime() + 1000), org.id)).toBe(1)
          const after = await payload.findByID({
               collection: 'organizations',
               id: org.id,
               depth: 0,
               overrideAccess: true,
          })
          expect(after.plan).toBe('growth')
          expect(new Date(after.paidUntil!).getTime()).toBeGreaterThan(end.getTime() + 27 * DAY)
     })

     it('reminder emails name the booked change; one the card can’t pay says “pay it yourself”', async () => {
          const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined as never)
          const toOwner = () => sendEmail.mock.calls.filter(([e]) => e.to === owner.email)
          const fresh = {
               remindedFor: null,
               expiryWarnedFor: null,
               expiresAt: new Date(Date.now() + 400 * DAY).toISOString(),
          }
          try {
               // A linked card follows the booked change: "renews on", for Starter's $19
               await start(5, { method: 'linkCard', ...fresh })
               await setOrg({ menuLanguage: 'en' })
               await book('starter')
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)
               expect(toOwner()[0]![0].subject).toContain('Your tok-scan plan renews on')
               expect(toOwner()[0]![0].html).toContain('$19.00')

               // A card saved with a payment (fixed $49) can't pay it: told to pay it themselves
               sendEmail.mockClear()
               await start(5, { method: 'subscription', ...fresh })
               await book('starter')
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)
               const [email] = toOwner()[0]!
               expect(email.subject).toBe('Auto-renew can’t pay your next tok-scan plan')
               expect(email.html).toContain('Starter (Monthly) starts on')
               // Once
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)
          } finally {
               sendEmail.mockRestore()
          }
     })

     it('"card expires" a last time 3 days before, when the same card is still saved — once', async () => {
          const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined as never)
          const toOwner = () => sendEmail.mock.calls.filter(([e]) => e.to === owner.email)
          // Warned 30 days before already; it expires in 2 days; the period runs another 20
          const expiresAt = new Date(Date.now() + 2 * DAY).toISOString()
          try {
               await start(20, {
                    method: 'linkCard',
                    cardType: 'Visa',
                    last4: '4242',
                    expiresAt,
                    remindedFor: null,
                    expiryWarnedFor: expiresAt,
                    expiryFinalWarnedFor: null,
               })
               await setOrg({ menuLanguage: 'en' })
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)
               const [email] = toOwner()[0]!
               expect(email.subject).toMatch(/^Last reminder: your card for tok-scan expires on /)
               expect(email.html).toContain('Visa •••• 4242')
               expect(email.html).toContain('still the card on file')
               expect(email.html).toContain('/settings/billing')
               expect(new Date((await autopay()).expiryFinalWarnedFor!).toISOString()).toBe(
                    expiresAt,
               )
               // The next day: nothing again
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)

               // A new card linked (another expiry, years away): no reminder
               sendEmail.mockClear()
               await start(20, {
                    method: 'linkCard',
                    expiresAt: new Date(Date.now() + 700 * DAY).toISOString(),
               })
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(0)
          } finally {
               sendEmail.mockRestore()
          }
     })

     it('"card expired": once, alone (no "renews on"), with the date to pay by', async () => {
          const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined as never)
          const toOwner = () => sendEmail.mock.calls.filter(([e]) => e.to === owner.email)
          // Expired yesterday, both "expires" emails sent; the period ends in 5 days
          const expiresAt = new Date(Date.now() - DAY).toISOString()
          try {
               await start(5, {
                    method: 'linkCard',
                    cardType: 'Visa',
                    last4: '4242',
                    expiresAt,
                    remindedFor: null,
                    expiryWarnedFor: expiresAt,
                    expiryFinalWarnedFor: expiresAt,
                    expiredWarnedFor: null,
               })
               await setOrg({ menuLanguage: 'en' })
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)
               const [email] = toOwner()[0]!
               expect(email.subject).toBe('Your card for tok-scan has expired')
               expect(email.html).toContain('Visa •••• 4242')
               expect(email.html).toContain('so it can’t renew Growth')
               expect(email.html).toMatch(/pay yourself before .+ so nothing stops/)
               expect(email.html).not.toContain('will be charged')
               const row = await autopay()
               expect(new Date(row.expiredWarnedFor!).toISOString()).toBe(expiresAt)
               // "Renews on" is never sent for it
               expect(row.remindedFor).toBeNull()

               // The next day: nothing again
               await sendAutoRenewReminders(payload)
               expect(toOwner()).toHaveLength(1)
          } finally {
               sendEmail.mockRestore()
          }
     })

     it('renewal due with an expired card: never charged — auto-renew stops, one “pay it yourself” email', async () => {
          const sendEmail = vi.spyOn(payload, 'sendEmail').mockResolvedValue(undefined as never)
          const toOwner = () => sendEmail.mock.calls.filter(([e]) => e.to === owner.email)
          try {
               // The period ends in 2 days (renewal due); the card expired yesterday
               await start(2, {
                    method: 'linkCard',
                    cardType: 'Visa',
                    last4: '4242',
                    expiresAt: new Date(Date.now() - DAY).toISOString(),
               })
               await setOrg({ menuLanguage: 'en' })
               const result = await chargeDueAutopays(payload)
               expect(result.stopped).toBe(1)
               expect(charges()).toHaveLength(0)
               const row = await autopay()
               expect(row.status).toBe('failed')
               expect(row.stopped).toBe('expired')
               // The renewal invoice stays, for the owner to pay
               const { docs } = await payload.find({
                    collection: 'plan-invoices',
                    where: { tenant: { equals: org.id }, status: { equals: 'unpaid' } },
                    depth: 0,
                    overrideAccess: true,
               })
               expect(docs).toHaveLength(1)
               expect(docs[0]!.amount).toBe(49)
               expect(toOwner()).toHaveLength(1)
               const [email] = toOwner()[0]!
               expect(email.subject).toBe('Your card expired: pay $49.00 for tok-scan yourself')
               expect(email.html).toContain('we didn’t charge it and auto-renew is now off')
               expect(email.html).toMatch(/before .+ to keep IT Autopay/)

               // The next run: nothing more (auto-renew is off)
               sendEmail.mockClear()
               await chargeDueAutopays(payload)
               await sendAutoRenewReminders(payload)
               expect(charges()).toHaveLength(0)
               expect(toOwner()).toHaveLength(0)
          } finally {
               sendEmail.mockRestore()
          }
     })
})
