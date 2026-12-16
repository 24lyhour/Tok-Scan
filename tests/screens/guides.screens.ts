/**
 * The guide pages' pictures: REAL screenshots of tok-scan in a demo restaurant (Mekong Kitchen,
 * tests/screens/demo-restaurant.ts), one per guide, in English, Khmer and Chinese →
 * public/guides/<guide>.<lang>.webp. Run again whenever the screens change:
 *
 *   yarn screens:guides        (needs the dev server with ABA_FAKE=1, and a LOCAL database)
 */
import { mkdirSync } from 'node:fs'

import config from '@payload-config'
import { type Browser, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { assistant as assistantEn } from '../../src/i18n/en/assistant'
import { billing as billingEn } from '../../src/i18n/en/billing'
import { workspace as workspaceEn } from '../../src/i18n/en/workspace'
import { assistant as assistantKm } from '../../src/i18n/km/assistant'
import { billing as billingKm } from '../../src/i18n/km/billing'
import { workspace as workspaceKm } from '../../src/i18n/km/workspace'
import { assistant as assistantZh } from '../../src/i18n/zh/assistant'
import { billing as billingZh } from '../../src/i18n/zh/billing'
import { workspace as workspaceZh } from '../../src/i18n/zh/workspace'
import { SERVER_WRITE } from '../../src/modules/ordering/collections/server-write'
import { apiLogin } from '../helpers/api-login'
import { openCashDrawer } from '../helpers/billing'
import { createDemoRestaurant, DEMO_TABLE, demoOwner, demoRestaurant } from './demo-restaurant'

const LOCALES = ['en', 'km', 'zh'] as const
type Locale = (typeof LOCALES)[number]
const T = {
     en: { billing: billingEn, workspace: workspaceEn, assistant: assistantEn },
     km: { billing: billingKm, workspace: workspaceKm, assistant: assistantKm },
     zh: { billing: billingZh, workspace: workspaceZh, assistant: assistantZh },
} as const

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000'
const RAW = 'test-results/guide-screens'
const OUT = 'public/guides'
/** The app on a laptop / the guest on a phone */
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
/** The app without its sidebar: the part that shows the feature */
const MAIN = { x: 264, y: 0, width: DESKTOP.width - 264, height: DESKTOP.height }

const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** A translated label as a pattern: `{name}` placeholders filled, or any text when not given */
const label = (template: string, values: Record<string, string> = {}) =>
     new RegExp(
          `^${esc(template).replace(/\\\{(\w+)\\\}/g, (_, key: string) => (key in values ? esc(values[key]!) : '.+'))}$`,
     )

/** Dev-only overlays (Next.js badge), the help bubble and the fake bank's test buttons are not
 *  part of the product: hidden in the pictures */
async function clean(page: Page) {
     await page.addStyleTag({
          content: 'nextjs-portal{display:none!important} *{caret-color:transparent!important}',
     })
     await page.evaluate(
          ({ launchers, fakeTitles }) => {
               // The TOKSCAN help bubble (its launcher and the greeting beside it)
               for (const label of launchers)
                    document
                         .querySelectorAll<HTMLElement>(`[aria-label="${label}"]`)
                         .forEach((el) => {
                              const box = el.closest<HTMLElement>('.fixed') ?? el
                              box.style.display = 'none'
                         })
               // The fake bank's test box (its title and Simulate buttons)
               for (const p of document.querySelectorAll<HTMLElement>('p'))
                    if (fakeTitles.includes(p.textContent?.trim() ?? ''))
                         (p.parentElement ?? p).style.display = 'none'
          },
          {
               launchers: LOCALES.map((l) => T[l].assistant.launcher.open),
               fakeTitles: LOCALES.map((l) => T[l].billing.guest.fakeTitle),
          },
     )
     await page.waitForTimeout(300)
}

/** Save a picture: PNG while running, WebP for the site (2× for sharp text, sized for the page) */
async function save(
     page: Page,
     name: string,
     locale: Locale,
     clip?: { x: number; y: number; width: number; height: number },
) {
     await clean(page)
     const png = `${RAW}/${name}.${locale}.png`
     await page.screenshot({ path: png, clip })
     await sharp(png)
          .resize({ width: clip ? 1600 : page.viewportSize()!.width > 500 ? 1800 : 780 })
          .webp({ quality: 82 })
          .toFile(`${OUT}/${name}.${locale}.webp`)
}

async function app(browser: Browser, locale: Locale) {
     const ctx = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 2 })
     await ctx.addCookies([
          { name: 'tok-scan-consent', value: 'essential', url: BASE },
          { name: 'tok-locale', value: locale, url: BASE },
     ])
     const page = await ctx.newPage()
     await apiLogin(page, demoOwner)
     return page
}

async function guest(browser: Browser, locale: Locale) {
     const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 2 })
     await ctx.addCookies([
          { name: 'tok-scan-consent', value: 'essential', url: BASE },
          { name: 'tok-locale', value: locale, url: BASE },
     ])
     return ctx.newPage()
}

async function go(page: Page, path: string) {
     await page.goto(path)
     await page.waitForLoadState('networkidle')
}

async function visitOf(label: string) {
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: {
               'tenant.slug': { equals: demoRestaurant.slug },
               'table.label': { equals: label },
               status: { not_equals: 'closed' },
          },
          sort: '-startedAt',
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const id = docs[0]?.id
     if (!id) throw new Error(`No open visit at ${label}`)
     return id
}

/** The kitchen hands a table's orders over (so it can be paid) */
async function served(label: string) {
     const payload = await getPayload({ config })
     const session = await visitOf(label)
     const now = new Date().toISOString()
     await payload.update({
          collection: 'orders',
          where: { session: { equals: session }, status: { not_equals: 'cancelled' } },
          data: { status: 'served', servedAt: now },
          overrideAccess: true,
          context: SERVER_WRITE,
     })
}

/** Two of the team clocked in, so "Working now" isn't empty */
async function clockIn(names: string[]) {
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'staff-members',
          where: { 'tenant.slug': { equals: demoRestaurant.slug }, name: { in: names } },
          depth: 0,
          overrideAccess: true,
     })
     const day = new Date().toISOString().slice(0, 10)
     for (const s of docs) {
          await payload.create({
               collection: 'staff-shifts',
               data: {
                    tenant: s.tenant,
                    staff: s.id,
                    outlet: s.outlet,
                    businessDay: day,
                    mode: 'manual',
                    clockIn: new Date(Date.now() - 3 * 3600_000).toISOString(),
                    status: 'open',
               },
               overrideAccess: true,
          })
     }
}

test('guide pictures: real screens of tok-scan in 3 languages', async ({ browser }) => {
     mkdirSync(RAW, { recursive: true })
     mkdirSync(OUT, { recursive: true })
     if (process.env.SCREENS_SEED !== '0') await createDemoRestaurant()
     const week = new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10)
     const today = new Date().toISOString().slice(0, 10)

     // Kitchen display: before anything is handed over, every column busy
     for (const l of LOCALES) {
          const page = await app(browser, l)
          await go(page, '/kitchen')
          await save(page, 'kitchenDisplay', l)
          await page.context().close()
     }

     // The cashier's drawer is open (with its float), as during service
     {
          const page = await app(browser, 'en')
          await go(page, '/pos')
          await openCashDrawer(page, '100')
          // A cash sale (T07, given $20) and ice bought from the market
          await go(page, `/pos?visit=${await visitOf('T07')}&pay=1`)
          const pay = page.getByRole('dialog')
          await pay.getByRole('radio', { name: 'Cash', exact: true }).click()
          await pay.getByRole('textbox', { name: 'Received (USD)' }).fill('20')
          await pay.getByRole('button', { name: /^Confirm cash/ }).click()
          await page.getByRole('button', { name: 'Next sale' }).click()
          await go(page, '/billing/drawer')
          await page.getByRole('button', { name: 'Pay in / out' }).click()
          const move = page.getByRole('dialog', { name: 'Pay in / pay out' })
          await move.getByLabel('Amount (USD)').fill('3.50')
          await move.getByLabel('Reason').fill('Ice from the market')
          await move.getByRole('button', { name: 'Save' }).click()
          await move.waitFor({ state: 'detached' })
          await page.context().close()
     }
     await clockIn(['Sokha', 'Dara'])
     await served('T05')
     await served('T03')

     for (const l of LOCALES) {
          const t = T[l]
          const page = await app(browser, l)

          // POS: a table's bill next to the menu
          await go(page, `/pos?visit=${await visitOf('T06')}`)
          await save(page, 'restaurantPos', l, MAIN)

          // Cash drawer: open, what should be in it
          await go(page, '/billing/drawer')
          await save(page, 'cashDrawer', l, MAIN)

          // Staff: roles, branch, who is working
          await go(page, '/staff')
          await save(page, 'staffShifts', l, MAIN)

          // Sales reports: the last 7 days
          await go(page, `/reports?from=${week}&to=${today}`)
          await save(page, 'salesReports', l, MAIN)

          // Multi-outlet: the branch switcher open
          await go(page, '/dashboard')
          await page.getByRole('button', { name: t.workspace.switcher.label }).click()
          await page.waitForTimeout(600)
          await save(page, 'multiOutlet', l, { x: 0, y: 0, width: 960, height: DESKTOP.height })

          // Split payment: half by KHQR added, cash pays the rest
          await go(page, `/pos?visit=${await visitOf('T05')}&pay=1`)
          const pay = page.getByRole('dialog')
          await pay.getByRole('button', { name: t.billing.desk.split.button }).click()
          await pay.getByRole('radio', { name: t.billing.methods.khqr, exact: true }).click()
          await pay
               .getByRole('button', { name: label(t.billing.desk.split.ways, { count: '2' }) })
               .click()
          await pay
               .getByRole('button', {
                    name: label(t.billing.desk.split.add, { method: t.billing.methods.khqr }),
               })
               .click()
          await page.waitForTimeout(400)
          await save(page, 'splitPayments', l, MAIN)

          await page.context().close()
     }

     // Guest menu and KHQR: on the guest's phone at T03 (the ABA QR is opened once, then shown
     // again in each language)
     for (const [i, l] of LOCALES.entries()) {
          const phone = await guest(browser, l)
          const table = `/r/${demoRestaurant.slug}/t/${DEMO_TABLE.label}?k=${DEMO_TABLE.qrKey}&lang=${l}`
          await go(phone, table)
          await save(phone, 'digitalMenu', l)

          await go(
               phone,
               `/r/${demoRestaurant.slug}/t/${DEMO_TABLE.label}/bill?k=${DEMO_TABLE.qrKey}&lang=${l}`,
          )
          if (i === 0) {
               // ABA KHQR (picked first), then Pay: the QR code opens
               await phone.getByRole('radio', { name: /^ABA KHQR/ }).check()
               await phone.getByRole('button', { name: /^Pay / }).click()
               await phone.getByText(T[l].billing.guest.waiting ?? '').waitFor()
          }
          // Down to the QR code and its "waiting" line
          await phone.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
          await phone.waitForTimeout(400)
          await save(phone, 'khqrPayments', l)
          await phone.context().close()
     }
})
