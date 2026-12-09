/**
 * Demo orders for a LOCAL restaurant, to see the Orders page busy — every status, a late order,
 * a table with two orders, notes, options — and, for the Sales summary, the week before: closed
 * visits in a Morning / Afternoon / Night shift, served by demo staff (Sokha, Dara, Vanna,
 * Sreypov, Rithy), a few cancelled. The restaurant gets those three demo shifts when it has none.
 *
 *   SEED_ORG=my-restaurant yarn seed:demo                add demo orders to that restaurant (slug)
 *   SEED_ORG=my-restaurant SEED_FRESH=1 yarn seed:demo   first delete its orders and visits
 *   yarn seed:demo                                       only lists the local restaurants to choose
 *   SEED_DAYS=14 …   days of history (default 7, 0 = none) · SEED_SHIFTS=0 …   keep its shifts as they are
 *
 * The restaurant must always be named: it never picks one by itself. (`payload run` doesn't pass
 * command-line flags to the script, so the choice is in variables.) Adds a few demo dishes, with
 * photos (`demo-photos/`, credits in its README), when the menu has fewer than 3 — and gives its
 * own demo dishes from an earlier run their photo when they have none. Uses the real rules (database prices, totals with service charge +
 * VAT, order numbers). LOCAL databases only — no override: demo orders never reach a real one.
 */
import { fileURLToPath } from 'node:url'

import config from '@payload-config'
import { getPayload } from 'payload'

import type { MenuDish } from '@/modules/catalog'
import type { Product } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { SERVER_WRITE } from '../collections/server-write'
import type { OrderStatus } from '../collections/orders/constants'
import { STATUS_TIME_FIELD } from '../logic/lifecycle'
import {
     nextSequence,
     orderDay,
     orderNumber,
     orderPrefix,
     sessionNumber,
     startOfRestaurantDay,
} from '../logic/numbers'
import { priceLines } from '../logic/price-lines'
import { orderTotals, taxSettingsOf } from '../logic/totals'

const dbHost = (() => {
     try {
          return new URL(process.env.DATABASE_URL ?? '').hostname
     } catch {
          return ''
     }
})()
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(dbHost)) {
     console.error(
          `Refusing: demo orders are for a local database only (this is ${dbHost || 'unknown'}).`,
     )
     process.exit(1)
}

const payload = await getPayload({ config })
const ctx = { overrideAccess: true, context: SERVER_WRITE } as const

// The restaurant must be named — never "the first one" (it could be the one you're working on)
const slug = process.env.SEED_ORG?.trim()
if (!slug) {
     const all = await payload.find({
          collection: 'organizations',
          sort: 'name',
          limit: 100,
          depth: 0,
          overrideAccess: true,
     })
     console.error(
          'Nothing seeded. Choose a restaurant:  SEED_ORG=<slug> yarn seed:demo\n' +
               all.docs.map((o) => `  ${o.slug}   (${o.name})`).join('\n'),
     )
     process.exit(1)
}
const found = await payload.find({
     collection: 'organizations',
     where: { slug: { equals: slug } },
     limit: 1,
     depth: 0,
     overrideAccess: true,
})
const organization = found.docs[0]
if (!organization) {
     console.error(`No restaurant with the slug "${slug}". Run yarn seed:demo to see the list.`)
     process.exit(1)
}
const { docs: tables } = await payload.find({
     collection: 'tables',
     where: { tenant: { equals: organization.id }, active: { not_equals: false } },
     sort: 'number',
     limit: 8,
     depth: 0,
     overrideAccess: true,
})
const outletId = relationId(tables[0]?.outlet)
const outlet = outletId
     ? await payload.findByID({
            collection: 'outlets',
            id: outletId,
            depth: 0,
            overrideAccess: true,
       })
     : null
if (!outlet) {
     console.error(`"${organization.name}" has no tables yet. Finish onboarding (Tables) first.`)
     process.exit(1)
}
const tenant = { tenant: { equals: organization.id } }

if (process.env.SEED_FRESH === '1') {
     for (const collection of ['orders', 'table-sessions'] as const) {
          await payload.delete({ collection, where: tenant, overrideAccess: true })
     }
     console.log('Deleted the old orders and visits.')
}

// The menu: active, available dishes (a few demo ones when there are fewer than 3)
const loadDishes = async () =>
     (
          await payload.find({
               collection: 'products',
               where: { ...tenant, status: { equals: 'active' }, available: { not_equals: false } },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
     ).docs
/** The demo dishes, each with its photo in demo-photos/<photo>.jpg */
const DEMO: {
     en: string
     km: string
     zh: string
     price: number
     photo: string
     options?: boolean
}[] = [
     {
          en: 'Fish Amok',
          km: 'អាម៉ុកត្រី',
          zh: '鱼肉阿莫克',
          price: 6.5,
          photo: 'fish-amok',
          options: true,
     },
     { en: 'Beef Lok Lak', km: 'ឡុកឡាក់សាច់គោ', zh: '牛肉炒蔬菜', price: 7, photo: 'beef-lok-lak' },
     { en: 'Kuy Teav', km: 'គុយទាវ', zh: '粿条汤', price: 4.5, photo: 'kuy-teav' },
     { en: 'Iced Coffee', km: 'កាហ្វេទឹកកក', zh: '冰咖啡', price: 2, photo: 'iced-coffee' },
     { en: 'Fresh Coconut', km: 'ដូងស្រស់', zh: '鲜椰子', price: 2.5, photo: 'fresh-coconut' },
     {
          en: 'Mango Sticky Rice',
          km: 'បាយដំណើបស្វាយ',
          zh: '芒果糯米饭',
          price: 3,
          photo: 'mango-sticky-rice',
     },
]

/** Uploads a demo photo into this restaurant's media (local files: /media) */
const uploadPhoto = async (d: (typeof DEMO)[number]) =>
     (
          await payload.create({
               collection: 'media',
               data: { tenant: organization.id, alt: d.en },
               filePath: fileURLToPath(new URL(`./demo-photos/${d.photo}.jpg`, import.meta.url)),
               overrideAccess: true,
          })
     ).id

let products = await loadDishes()
if (products.length < 3) {
     const category = await payload.create({
          collection: 'categories',
          data: {
               tenant: organization.id,
               name: { en: 'Khmer Classics', km: 'ម្ហូបខ្មែរ', zh: '高棉经典' },
          },
          overrideAccess: true,
     })
     for (const d of DEMO) {
          await payload.create({
               collection: 'products',
               data: {
                    tenant: organization.id,
                    category: category.id,
                    name: { en: d.en, km: d.km, zh: d.zh },
                    price: d.price,
                    photo: await uploadPhoto(d),
                    status: 'active',
                    ...(d.options
                         ? {
                                optionGroups: [
                                     {
                                          name: { en: 'Portion', km: 'ទំហំ', zh: '份量' },
                                          type: 'single' as const,
                                          required: true,
                                          choices: [
                                               {
                                                    name: {
                                                         en: 'Regular',
                                                         km: 'ធម្មតា',
                                                         zh: '常规',
                                                    },
                                                    priceDelta: 0,
                                               },
                                               {
                                                    name: { en: 'Large', km: 'ធំ', zh: '大份' },
                                                    priceDelta: 1.5,
                                               },
                                          ],
                                     },
                                     {
                                          name: { en: 'Add-ons', km: 'បន្ថែម', zh: '加料' },
                                          type: 'multiple' as const,
                                          required: false,
                                          choices: [
                                               {
                                                    name: {
                                                         en: 'Extra rice',
                                                         km: 'បាយបន្ថែម',
                                                         zh: '加饭',
                                                    },
                                                    priceDelta: 0.5,
                                               },
                                          ],
                                     },
                                ],
                           }
                         : {}),
               },
               overrideAccess: true,
          })
     }
     products = await loadDishes()
     console.log(`Added ${DEMO.length} demo dishes with photos.`)
} else {
     // Demo dishes from an earlier run, still without a photo → their photo (yours are left alone)
     let photos = 0
     for (const d of DEMO) {
          for (const p of products.filter((x) => x.name.en === d.en && !x.photo)) {
               await payload.update({
                    collection: 'products',
                    id: p.id,
                    data: { photo: await uploadPhoto(d) },
                    overrideAccess: true,
               })
               photos++
          }
     }
     if (photos) {
          products = await loadDishes()
          console.log(`Added photos to ${photos} demo dishes.`)
     }
}

const toDish = (p: Product): MenuDish => ({
     id: p.id,
     name: p.name,
     description: p.description ?? null,
     price: p.price,
     status: p.status,
     category: relationId(p.category) ?? 0,
     available: p.available !== false,
     badge: 'none',
     prepMinutes: null,
     photo: null,
     optionGroups: (p.optionGroups ?? []).map((g) => ({
          name: g.name,
          type: g.type,
          required: g.required ?? false,
          choices: (g.choices ?? []).map((c) => ({ name: c.name, priceDelta: c.priceDelta ?? 0 })),
     })),
})
const dishes = new Map(products.map((p) => [p.id, toDish(p)]))
const dishList = [...dishes.values()]

/** Every table gets a story: a status and how many minutes ago it was ordered */
const STORIES: { status: OrderStatus; minutes: number }[][] = [
     [{ status: 'pending', minutes: 2 }],
     [{ status: 'preparing', minutes: 9 }],
     [{ status: 'ready', minutes: 14 }],
     [
          { status: 'served', minutes: 35 },
          { status: 'pending', minutes: 1 },
     ],
     [{ status: 'pending', minutes: 22 }],
     [{ status: 'preparing', minutes: 18 }],
     [{ status: 'served', minutes: 28 }],
     [{ status: 'cancelled', minutes: 6 }],
]
const STEPS: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'served']
const NOTES = ['', 'No chilli please', '', 'Less sugar', '', 'Extra spicy']

const taxes = taxSettingsOf(outlet.taxes)
const now = Date.now()

/** Demo staff: who served (and closed) each order, per shift — shows in Sales summary → Sales by staff */
const STAFF: Record<string, string[]> = {
     morning: ['Sokha', 'Dara'],
     afternoon: ['Vanna', 'Sreypov'],
     night: ['Rithy'],
}
const ALL_STAFF = Object.values(STAFF).flat()

/** 1–3 dishes, picked from (a, b) so every order looks different */
const linesFor = (a: number, b: number) =>
     Array.from({ length: 1 + ((a + b) % 3) }, (_, i) => {
          const dish = dishList[(a * 3 + b * 2 + i) % dishList.length]!
          return {
               dish: dish.id,
               quantity: 1 + ((a + i) % 3),
               choices: dish.optionGroups.flatMap((g, gi) =>
                    g.type === 'single' && g.required
                         ? [{ group: gi, choice: (a + i) % g.choices.length }]
                         : [],
               ),
               note: NOTES[(a + b) % NOTES.length] ?? '',
          }
     })

/** Order numbers already taken, per day (ORD-YYMMDD-…) */
const usedNumbers = new Map<string, string[]>()
const takeNumber = async (placed: Date) => {
     const d = orderDay(placed)
     if (!usedNumbers.has(d)) {
          const { docs } = await payload.find({
               collection: 'orders',
               where: {
                    ...tenant,
                    outlet: { equals: outlet.id },
                    number: { like: orderPrefix(d) },
               },
               select: { number: true },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
          usedNumbers.set(
               d,
               docs.map((o) => o.number),
          )
     }
     const used = usedNumbers.get(d)!
     const number = orderNumber(d, nextSequence(used, d))
     used.push(number)
     return number
}

/** One order through the real rules (prices, totals, number); each step a few minutes apart */
const addOrder = async ({
     table,
     session,
     status,
     placed,
     lines,
     staff,
     note = '',
}: {
     table: (typeof tables)[number]
     session: { id: number }
     status: OrderStatus
     placed: Date
     lines: ReturnType<typeof linesFor>
     staff: string
     note?: string
}) => {
     const priced = priceLines(lines, dishes)
     if (!priced.ok) return false
     // Cancelled: right after it was placed. Completed: once the table was closed.
     const reached: OrderStatus[] =
          status === 'cancelled'
               ? ['pending', 'cancelled']
               : status === 'completed'
                 ? [...STEPS, 'completed']
                 : STEPS.slice(0, STEPS.indexOf(status) + 1)
     const at = (i: number) =>
          new Date(placed.getTime() + i * (status === 'completed' ? 6 : 2) * 60_000).toISOString()
     await payload.create({
          collection: 'orders',
          data: {
               tenant: organization.id,
               outlet: outlet.id,
               table: table.id,
               session: session.id,
               number: await takeNumber(placed),
               status,
               source: 'qr',
               note,
               items: priced.lines,
               ...orderTotals(priced.lines, taxes),
               ...Object.fromEntries(reached.map((s, i) => [STATUS_TIME_FIELD[s], at(i)])),
               placedAt: placed.toISOString(),
               activity: reached.map((s, i) => ({
                    at: at(i),
                    status: s,
                    by: i === 0 ? `Guest · ${table.label}` : staff,
               })),
          },
          ...ctx,
     })
     return true
}

// The demo shifts come FIRST, before any order: each new order is filed in the shift it was
// placed in. Only when the restaurant has none (SEED_SHIFTS=0: leave them).
const DAYS = Math.min(31, Math.max(0, Number(process.env.SEED_DAYS ?? 7) || 0))
const DEMO_SHIFTS = [
     { key: 'morning', name: 'Morning', starts: '06:00', ends: '14:00', active: true },
     { key: 'afternoon', name: 'Afternoon', starts: '14:00', ends: '22:00', active: true },
     { key: 'night', name: 'Night', starts: '22:00', ends: '06:00', active: true },
]
if (DAYS && !organization.shifts?.length && process.env.SEED_SHIFTS !== '0') {
     await payload.update({
          collection: 'organizations',
          id: organization.id,
          data: { shifts: DEMO_SHIFTS.map(({ key: _key, ...s }) => s) },
          ...ctx,
     })
     console.log(
          'Set the demo shifts: Morning 06:00–14:00, Afternoon 14:00–22:00, Night 22:00–06:00.',
     )
}
let created = 0

// Now: every table busy with a different story (the Orders page) — but never a second open visit
// at a table that already has one (running the seed twice must not seat two parties at once)
const { docs: openVisits } = await payload.find({
     collection: 'table-sessions',
     where: {
          tenant: { equals: organization.id },
          outlet: { equals: outlet.id },
          status: { not_equals: 'closed' },
     },
     select: { table: true },
     pagination: false,
     depth: 0,
     ...ctx,
})
const seated = new Set(openVisits.map((v) => relationId(v.table)))
for (const [t, table] of tables.entries()) {
     if (seated.has(table.id)) {
          console.log(`${table.label} already has an open visit: left as it is.`)
          continue
     }
     const story = STORIES[t % STORIES.length]!
     const startedAt = new Date(now - Math.max(...story.map((s) => s.minutes)) * 60_000)
     const session = await payload.create({
          collection: 'table-sessions',
          data: {
               tenant: organization.id,
               outlet: outlet.id,
               table: table.id,
               number: sessionNumber(table.label, startedAt),
               status: 'open',
               startedAt: startedAt.toISOString(),
          },
          ...ctx,
     })
     for (const [o, { status, minutes }] of story.entries()) {
          const ok = await addOrder({
               table,
               session,
               status,
               placed: new Date(now - minutes * 60_000),
               lines: linesFor(t, o),
               staff: ALL_STAFF[t % ALL_STAFF.length]!,
               note: t === 0 ? 'Birthday — bring the dessert together please' : '',
          })
          if (ok) created++
     }
}

// The week before: closed visits in every shift, served by the demo staff (the Sales summary)
/** Orders per shift: [minutes after the shift starts], a few more at the weekend-ish */
const SLOTS: Record<string, number[]> = {
     morning: [70, 150, 250, 340, 420],
     afternoon: [60, 180, 300, 330, 390, 450],
     night: [40, 110, 170],
}
const today = startOfRestaurantDay(new Date(now)).getTime()
let history = 0
for (let d = DAYS; d >= 1; d--) {
     const dayStart = today - d * 24 * 60 * 60_000
     for (const [s, shift] of DEMO_SHIFTS.entries()) {
          const [h = 0, m = 0] = shift.starts.split(':').map(Number)
          const slots = SLOTS[shift.key]!.slice(0, 3 + ((d + s) % (SLOTS[shift.key]!.length - 2)))
          for (const [k, minutes] of slots.entries()) {
               const placed = new Date(dayStart + (h * 60 + m + minutes) * 60_000)
               const table = tables[(d + s * 2 + k) % tables.length]!
               const staff = STAFF[shift.key]![(d + k) % STAFF[shift.key]!.length]!
               const session = await payload.create({
                    collection: 'table-sessions',
                    data: {
                         tenant: organization.id,
                         outlet: outlet.id,
                         table: table.id,
                         number: sessionNumber(table.label, placed),
                         status: 'closed',
                         startedAt: placed.toISOString(),
                         closedAt: new Date(placed.getTime() + 45 * 60_000).toISOString(),
                    },
                    ...ctx,
               })
               const ok = await addOrder({
                    table,
                    session,
                    // About one order in eleven is cancelled
                    status: (d * 5 + s * 3 + k) % 11 === 0 ? 'cancelled' : 'completed',
                    placed,
                    lines: linesFor(d + k, s + 1),
                    staff,
               })
               if (ok) history++
          }
     }
}

console.log(
     `Added ${created} demo orders to "${organization.name}" (${tables.length} tables)` +
          (DAYS ? `, and ${history} closed orders over the ${DAYS} days before.\n` : '.\n') +
          `Open http://localhost:3000/orders (signed in as its owner) to see them,\n` +
          `and http://localhost:3000/reports?from=<day>&to=<day> for the Sales summary.`,
)
process.exit(0)
