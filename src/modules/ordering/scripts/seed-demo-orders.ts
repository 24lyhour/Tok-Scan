/**
 * Demo orders for a LOCAL restaurant, to see the Orders page busy — every status, a late order,
 * a table with two orders, notes, options:
 *
 *   SEED_ORG=my-restaurant yarn seed:demo                add demo orders to that restaurant (slug)
 *   SEED_ORG=my-restaurant SEED_FRESH=1 yarn seed:demo   first delete its orders and visits
 *   yarn seed:demo                                       only lists the local restaurants to choose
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
import { nextSequence, orderDay, orderNumber, orderPrefix, sessionNumber } from '../logic/numbers'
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
const DEMO: { en: string; km: string; price: number; photo: string; options?: boolean }[] = [
     { en: 'Fish Amok', km: 'អាម៉ុកត្រី', price: 6.5, photo: 'fish-amok', options: true },
     { en: 'Beef Lok Lak', km: 'ឡុកឡាក់សាច់គោ', price: 7, photo: 'beef-lok-lak' },
     { en: 'Kuy Teav', km: 'គុយទាវ', price: 4.5, photo: 'kuy-teav' },
     { en: 'Iced Coffee', km: 'កាហ្វេទឹកកក', price: 2, photo: 'iced-coffee' },
     { en: 'Fresh Coconut', km: 'ដូងស្រស់', price: 2.5, photo: 'fresh-coconut' },
     { en: 'Mango Sticky Rice', km: 'បាយដំណើបស្វាយ', price: 3, photo: 'mango-sticky-rice' },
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
                    name: { en: d.en, km: d.km },
                    price: d.price,
                    photo: await uploadPhoto(d),
                    status: 'active',
                    ...(d.options
                         ? {
                                optionGroups: [
                                     {
                                          name: { en: 'Portion' },
                                          type: 'single' as const,
                                          required: true,
                                          choices: [
                                               { name: { en: 'Regular' }, priceDelta: 0 },
                                               { name: { en: 'Large' }, priceDelta: 1.5 },
                                          ],
                                     },
                                     {
                                          name: { en: 'Add-ons' },
                                          type: 'multiple' as const,
                                          required: false,
                                          choices: [
                                               { name: { en: 'Extra rice' }, priceDelta: 0.5 },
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
const day = orderDay(new Date(now))
const used = (
     await payload.find({
          collection: 'orders',
          where: { ...tenant, outlet: { equals: outlet.id }, number: { like: orderPrefix(day) } },
          select: { number: true },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
).docs.map((o) => o.number)

let created = 0
for (const [t, table] of tables.entries()) {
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
          // 1–3 dishes, picked so every table looks different
          const lines = Array.from({ length: 1 + ((t + o) % 3) }, (_, i) => {
               const dish = dishList[(t * 3 + o * 2 + i) % dishList.length]!
               return {
                    dish: dish.id,
                    quantity: 1 + ((t + i) % 3),
                    choices: dish.optionGroups.flatMap((g, gi) =>
                         g.type === 'single' && g.required
                              ? [{ group: gi, choice: (t + i) % g.choices.length }]
                              : [],
                    ),
                    note: NOTES[(t + i) % NOTES.length] ?? '',
               }
          })
          const priced = priceLines(lines, dishes)
          if (!priced.ok) continue
          const placed = new Date(now - minutes * 60_000)
          // Each step a few minutes after the last (cancelled: right after it was placed)
          const reached: OrderStatus[] =
               status === 'cancelled'
                    ? ['pending', 'cancelled']
                    : STEPS.slice(0, STEPS.indexOf(status) + 1)
          const times = Object.fromEntries(
               reached.map((s, i) => [
                    STATUS_TIME_FIELD[s],
                    new Date(placed.getTime() + i * 2 * 60_000).toISOString(),
               ]),
          )
          const number = orderNumber(day, nextSequence(used, day))
          used.push(number)
          await payload.create({
               collection: 'orders',
               data: {
                    tenant: organization.id,
                    outlet: outlet.id,
                    table: table.id,
                    session: session.id,
                    number,
                    status,
                    source: 'qr',
                    note: t === 0 ? 'Birthday — bring the dessert together please' : '',
                    items: priced.lines,
                    ...orderTotals(priced.lines, taxes),
                    ...times,
                    placedAt: placed.toISOString(),
                    activity: reached.map((s, i) => ({
                         at: new Date(placed.getTime() + i * 2 * 60_000).toISOString(),
                         status: s,
                         by: i === 0 ? `Guest · ${table.label}` : 'Demo staff',
                    })),
               },
               ...ctx,
          })
          created++
     }
}

console.log(
     `Added ${created} demo orders to "${organization.name}" (${tables.length} tables).\n` +
          `Open http://localhost:3000/orders (signed in as its owner) to see them.`,
)
process.exit(0)
