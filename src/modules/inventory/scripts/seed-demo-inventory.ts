/**
 * Demo inventory for a LOCAL restaurant (Module 17), tied to its products: about 36 stock items
 * (rice, meat, vegetables, drinks, cups…) with buying units and costs, the usual locations in every
 * branch (Store room, Kitchen = where sales take stock, Bar), opening stock, and a recipe for each
 * dish of the demo menu (`yarn seed:menu`), so serving an order takes its ingredients from stock and
 * the Recipes tab shows a cost and margin per dish. A few items start low, so the Low tab has rows.
 *
 *   SEED_ORG=my-restaurant yarn seed:inventory    add the demo inventory to that restaurant (slug)
 *   yarn seed:inventory                           only lists the local restaurants to choose
 *
 * Safe to run again: an item (same English name), a location (same name in the branch), stock
 * already counted for an item × location and a dish that already has a recipe are left alone.
 * Dishes not on the menu are skipped (run `yarn seed:menu` first for the full set). Opening stock
 * goes through the ledger (`opening` movements), like the Adjust stock form. LOCAL databases only.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { inventoryStockGroups as en } from '@/i18n/en/inventory-stock-groups'
import { inventoryStockGroups as km } from '@/i18n/km/inventory-stock-groups'
import { inventoryStockGroups as zh } from '@/i18n/zh/inventory-stock-groups'

import { USUAL_STOCK_GROUPS, type UsualStockGroup } from '../collections/stock-groups/constants'
import type { StockUnit } from '../collections/stock-items/constants'
import { roundQty } from '../logic/stock'
import { writeMovement } from '../server/stock-writes'

const dbHost = (() => {
     try {
          return new URL(process.env.DATABASE_URL ?? '').hostname
     } catch {
          return ''
     }
})()
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(dbHost)) {
     console.error(
          `Refusing: the demo inventory is for a local database only (this is ${dbHost || 'unknown'}).`,
     )
     process.exit(1)
}

type Text = { en: string; km: string; zh: string }
type Item = {
     name: Text
     /** One of the usual groups — created for the restaurant (names from the i18n files) */
     group: UsualStockGroup
     baseUnit: StockUnit
     /** The unit it is bought in, and how many base units that is */
     buy: [unit: string, factor: number]
     /** USD for one buying unit */
     cost: number
     /** Low at, in base units */
     min: number
     /** Opening stock in the kitchen, in base units (below `min` = starts low) */
     kitchen: number
}

const t = (en: string, km: string, zh: string): Text => ({ en, km, zh })

/** Keyed by a short id, used by the recipes below */
const ITEMS = {
     rice: {
          name: t('Jasmine rice', 'អង្ករម្លិះ', '茉莉香米'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['sack 25 kg', 25_000],
          cost: 30,
          min: 5_000,
          kitchen: 20_000,
     },
     riceNoodles: {
          name: t('Rice noodles', 'គុយទាវ', '米粉'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['pack 1 kg', 1_000],
          cost: 2,
          min: 2_000,
          kitchen: 6_000,
     },
     eggNoodles: {
          name: t('Egg noodles', 'មីពងទា', '鸡蛋面'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['pack 1 kg', 1_000],
          cost: 2.5,
          min: 1_000,
          kitchen: 4_000,
     },
     baguette: {
          name: t('Baguette', 'នំបុ័ង', '法棍'),
          group: 'dryGoods',
          baseUnit: 'piece',
          buy: ['bag 10', 10],
          cost: 3,
          min: 10,
          kitchen: 30,
     },
     oil: {
          name: t('Cooking oil', 'ប្រេងឆា', '食用油'),
          group: 'dryGoods',
          baseUnit: 'ml',
          buy: ['bottle 5 L', 5_000],
          cost: 9,
          min: 2_000,
          kitchen: 10_000,
     },
     fishSauce: {
          name: t('Fish sauce', 'ទឹកត្រី', '鱼露'),
          group: 'dryGoods',
          baseUnit: 'ml',
          buy: ['bottle 700 ml', 700],
          cost: 1.5,
          min: 700,
          kitchen: 2_800,
     },
     prahok: {
          name: t('Prahok', 'ប្រហុក', '鱼酱'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['jar 500 g', 500],
          cost: 2,
          min: 500,
          kitchen: 1_000,
     },
     kroeung: {
          name: t('Kroeung paste', 'គ្រឿង', '高棉香料酱'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 6,
          min: 500,
          kitchen: 2_000,
     },
     sugar: {
          name: t('Palm sugar', 'ស្ករត្នោត', '棕榈糖'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['bag 1 kg', 1_000],
          cost: 1.5,
          min: 2_000,
          kitchen: 5_000,
     },
     coffee: {
          name: t('Coffee beans', 'គ្រាប់កាហ្វេ', '咖啡豆'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['bag 1 kg', 1_000],
          cost: 12,
          min: 500,
          kitchen: 2_000,
     },
     tea: {
          name: t('Tea leaves', 'ស្លឹកតែ', '茶叶'),
          group: 'dryGoods',
          baseUnit: 'g',
          buy: ['bag 500 g', 500],
          cost: 4,
          min: 250,
          kitchen: 1_000,
     },
     pork: {
          name: t('Pork', 'សាច់ជ្រូក', '猪肉'),
          group: 'meatFish',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 7,
          min: 3_000,
          kitchen: 8_000,
     },
     porkRibs: {
          name: t('Pork ribs', 'ឆ្អឹងជំនីជ្រូក', '猪排骨'),
          group: 'meatFish',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 8,
          min: 2_000,
          kitchen: 4_000,
     },
     chicken: {
          name: t('Chicken', 'សាច់មាន់', '鸡肉'),
          group: 'meatFish',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 5,
          min: 3_000,
          kitchen: 9_000,
     },
     beef: {
          name: t('Beef', 'សាច់គោ', '牛肉'),
          group: 'meatFish',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 10,
          min: 2_000,
          kitchen: 5_000,
     },
     fish: {
          name: t('Fish fillet', 'សាច់ត្រី', '鱼片'),
          group: 'meatFish',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 8,
          min: 2_000,
          kitchen: 2_500,
     },
     squid: {
          name: t('Squid', 'មឹក', '鱿鱼'),
          group: 'meatFish',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 9,
          min: 1_000,
          kitchen: 800,
     },
     morningGlory: {
          name: t('Morning glory', 'ត្រកួន', '空心菜'),
          group: 'vegetables',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 1.5,
          min: 1_000,
          kitchen: 3_000,
     },
     greenMango: {
          name: t('Green mango', 'ស្វាយខ្ចី', '青芒果'),
          group: 'vegetables',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 1.2,
          min: 1_000,
          kitchen: 2_000,
     },
     lemongrass: {
          name: t('Lemongrass', 'ស្លឹកគ្រៃ', '香茅'),
          group: 'vegetables',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 1.5,
          min: 500,
          kitchen: 1_500,
     },
     garlic: {
          name: t('Garlic', 'ខ្ទឹមស', '大蒜'),
          group: 'vegetables',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 3,
          min: 500,
          kitchen: 1_500,
     },
     pumpkin: {
          name: t('Pumpkin', 'ល្ពៅ', '南瓜'),
          group: 'vegetables',
          baseUnit: 'g',
          buy: ['kg', 1_000],
          cost: 1,
          min: 2_000,
          kitchen: 5_000,
     },
     banana: {
          name: t('Banana', 'ចេក', '香蕉'),
          group: 'vegetables',
          baseUnit: 'piece',
          buy: ['bunch 12', 12],
          cost: 2,
          min: 12,
          kitchen: 36,
     },
     lime: {
          name: t('Lime', 'ក្រូចឆ្មា', '青柠'),
          group: 'vegetables',
          baseUnit: 'piece',
          buy: ['bag 50', 50],
          cost: 3,
          min: 30,
          kitchen: 100,
     },
     orange: {
          name: t('Orange', 'ក្រូចពោធិ៍សាត់', '橙子'),
          group: 'vegetables',
          baseUnit: 'piece',
          buy: ['bag 20', 20],
          cost: 5,
          min: 20,
          kitchen: 15,
     },
     sugarcane: {
          name: t('Sugarcane', 'អំពៅ', '甘蔗'),
          group: 'vegetables',
          baseUnit: 'piece',
          buy: ['bundle 10', 10],
          cost: 3,
          min: 10,
          kitchen: 30,
     },
     eggs: {
          name: t('Eggs', 'ពងមាន់', '鸡蛋'),
          group: 'dairy',
          baseUnit: 'piece',
          buy: ['tray 30', 30],
          cost: 4,
          min: 30,
          kitchen: 90,
     },
     coconutMilk: {
          name: t('Coconut milk', 'ខ្ទិះដូង', '椰奶'),
          group: 'dairy',
          baseUnit: 'ml',
          buy: ['carton 1 L', 1_000],
          cost: 3,
          min: 2_000,
          kitchen: 6_000,
     },
     condensedMilk: {
          name: t('Condensed milk', 'ទឹកដោះគោខាប់', '炼乳'),
          group: 'dairy',
          baseUnit: 'ml',
          buy: ['can 390 ml', 390],
          cost: 1.2,
          min: 780,
          kitchen: 2_340,
     },
     freshMilk: {
          name: t('Fresh milk', 'ទឹកដោះគោស្រស់', '鲜牛奶'),
          group: 'dairy',
          baseUnit: 'ml',
          buy: ['carton 1 L', 1_000],
          cost: 2,
          min: 2_000,
          kitchen: 4_000,
     },
     beer: {
          name: t('Angkor Beer (can)', 'ស្រាបៀរអង្គរ (កំប៉ុង)', '吴哥啤酒（罐）'),
          group: 'drinks',
          baseUnit: 'piece',
          buy: ['case 24', 24],
          cost: 14,
          min: 24,
          kitchen: 72,
     },
     softDrink: {
          name: t('Soft drink (can)', 'ភេសជ្ជៈ (កំប៉ុង)', '汽水（罐）'),
          group: 'drinks',
          baseUnit: 'piece',
          buy: ['case 24', 24],
          cost: 9,
          min: 24,
          kitchen: 48,
     },
     water: {
          name: t('Mineral water (bottle)', 'ទឹកសុទ្ធ (ដប)', '矿泉水（瓶）'),
          group: 'drinks',
          baseUnit: 'piece',
          buy: ['case 24', 24],
          cost: 3,
          min: 24,
          kitchen: 48,
     },
     ice: {
          name: t('Ice', 'ទឹកកក', '冰块'),
          group: 'other',
          baseUnit: 'g',
          buy: ['bag 20 kg', 20_000],
          cost: 1.5,
          min: 10_000,
          kitchen: 40_000,
     },
     cup: {
          name: t('Plastic cup', 'កែវប្លាស្ទិក', '塑料杯'),
          group: 'packaging',
          baseUnit: 'piece',
          buy: ['pack 50', 50],
          cost: 3,
          min: 50,
          kitchen: 150,
     },
     box: {
          name: t('Takeaway box', 'ប្រអប់ខ្ចប់', '外卖盒'),
          group: 'packaging',
          baseUnit: 'piece',
          buy: ['pack 100', 100],
          cost: 8,
          min: 50,
          kitchen: 200,
     },
} satisfies Record<string, Item>
type ItemKey = keyof typeof ITEMS

/** A dish of the demo menu (by English name) → what one portion uses, in base units */
const RECIPES: Record<string, [ItemKey, number][]> = {
     'Fresh Spring Rolls': [
          ['riceNoodles', 40],
          ['pork', 40],
          ['garlic', 5],
     ],
     'Fried Spring Rolls': [
          ['pork', 50],
          ['oil', 30],
          ['garlic', 5],
     ],
     'Green Mango Salad': [
          ['greenMango', 150],
          ['fishSauce', 15],
          ['lime', 1],
          ['sugar', 10],
     ],
     'Banana Blossom Salad': [
          ['chicken', 80],
          ['lime', 1],
          ['fishSauce', 15],
     ],
     'Num Pang Pâté': [
          ['baguette', 1],
          ['pork', 60],
     ],
     'Samlor Korko': [
          ['pork', 80],
          ['pumpkin', 100],
          ['kroeung', 30],
          ['prahok', 15],
     ],
     'Sour Fish Soup': [
          ['fish', 150],
          ['lime', 1],
          ['fishSauce', 15],
     ],
     'Chicken Lemongrass Soup': [
          ['chicken', 150],
          ['lemongrass', 30],
          ['lime', 1],
     ],
     'Pumpkin Soup': [
          ['pumpkin', 250],
          ['coconutMilk', 100],
     ],
     'Bai Sach Chrouk': [
          ['rice', 200],
          ['pork', 150],
          ['garlic', 5],
          ['fishSauce', 10],
     ],
     'Fried Rice': [
          ['rice', 200],
          ['eggs', 1],
          ['chicken', 80],
          ['oil', 20],
     ],
     'Lort Cha': [
          ['riceNoodles', 150],
          ['eggs', 1],
          ['beef', 60],
          ['oil', 20],
     ],
     'Nom Banh Chok': [
          ['riceNoodles', 200],
          ['fish', 80],
          ['kroeung', 30],
          ['coconutMilk', 50],
     ],
     'Fried Noodles': [
          ['eggNoodles', 180],
          ['chicken', 80],
          ['eggs', 1],
          ['oil', 20],
     ],
     'Khmer Chicken Curry': [
          ['chicken', 200],
          ['coconutMilk', 150],
          ['kroeung', 40],
     ],
     'Ginger Chicken Stir-fry': [
          ['chicken', 180],
          ['garlic', 10],
          ['oil', 20],
     ],
     'Prahok Ktis': [
          ['pork', 120],
          ['prahok', 40],
          ['coconutMilk', 120],
     ],
     'Stir-fried Morning Glory': [
          ['morningGlory', 200],
          ['garlic', 15],
          ['oil', 15],
     ],
     'Sweet & Sour Fish': [
          ['fish', 200],
          ['sugar', 20],
          ['oil', 30],
     ],
     'Grilled Pork Ribs': [
          ['porkRibs', 300],
          ['garlic', 10],
     ],
     'Grilled Chicken': [
          ['chicken', 300],
          ['lemongrass', 20],
     ],
     'Grilled Squid': [
          ['squid', 250],
          ['lime', 1],
     ],
     'Beef Skewers': [
          ['beef', 150],
          ['kroeung', 20],
     ],
     'Num Ansom': [
          ['rice', 120],
          ['pork', 40],
          ['banana', 1],
     ],
     'Pumpkin Custard': [
          ['pumpkin', 150],
          ['eggs', 2],
          ['coconutMilk', 80],
          ['sugar', 30],
     ],
     'Banana in Coconut Milk': [
          ['banana', 2],
          ['coconutMilk', 150],
          ['sugar', 20],
     ],
     'Coconut Ice Cream': [
          ['coconutMilk', 120],
          ['sugar', 25],
     ],
     'Sugarcane Juice': [
          ['sugarcane', 1],
          ['ice', 150],
          ['cup', 1],
     ],
     'Fresh Lime Juice': [
          ['lime', 2],
          ['sugar', 25],
          ['ice', 150],
          ['cup', 1],
     ],
     'Fresh Orange Juice': [
          ['orange', 3],
          ['ice', 100],
          ['cup', 1],
     ],
     'Soft Drink': [['softDrink', 1]],
     'Mineral Water': [['water', 1]],
     'Angkor Beer': [['beer', 1]],
     'Hot Coffee': [
          ['coffee', 18],
          ['condensedMilk', 30],
     ],
     'Iced Milk Tea': [
          ['tea', 8],
          ['condensedMilk', 40],
          ['freshMilk', 60],
          ['ice', 150],
          ['cup', 1],
     ],
     'Iced Lemon Tea': [
          ['tea', 8],
          ['lime', 1],
          ['sugar', 20],
          ['ice', 150],
          ['cup', 1],
     ],
     'Jasmine Tea': [['tea', 5]],
     'Iced Latte': [
          ['coffee', 18],
          ['freshMilk', 150],
          ['ice', 150],
          ['cup', 1],
     ],
}

/** The usual places in a branch; the Kitchen is where sales take stock from */
const LOCATIONS = [
     { name: 'Store room', kind: 'store', salesDefault: false },
     { name: 'Kitchen', kind: 'kitchen', salesDefault: true },
     { name: 'Bar', kind: 'bar', salesDefault: false },
] as const

const payload = await getPayload({ config })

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
          'Nothing seeded. Choose a restaurant:  SEED_ORG=<slug> yarn seed:inventory\n' +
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
     console.error(
          `No restaurant with the slug "${slug}". Run yarn seed:inventory to see the list.`,
     )
     process.exit(1)
}
const tenant = { tenant: { equals: organization.id } }
const all = { depth: 0, pagination: false, overrideAccess: true } as const
const english = (name: unknown) =>
     (typeof name === 'object' && name && 'en' in name ? String(name.en) : String(name ?? ''))
          .trim()
          .toLowerCase()
const relId = (v: number | { id: number } | null | undefined) =>
     v == null ? null : typeof v === 'number' ? v : v.id

// 0. The usual groups (the restaurant's own; an existing one with the same English name is reused)
const existingGroups = await payload.find({ collection: 'stock-groups', where: tenant, ...all })
const groupByName = new Map(existingGroups.docs.map((g) => [english(g.name), g.id]))
const groupOf = new Map<UsualStockGroup, number>()
let newGroups = 0
for (const [i, key] of USUAL_STOCK_GROUPS.entries()) {
     const name = { en: en.usual.names[key], km: km.usual.names[key], zh: zh.usual.names[key] }
     let id = groupByName.get(english(name))
     if (id === undefined) {
          const created = await payload.create({
               collection: 'stock-groups',
               data: { tenant: organization.id, name, sortOrder: i + 1 },
               overrideAccess: true,
          })
          id = created.id
          newGroups++
     }
     groupOf.set(key, id)
}

// 1. Stock items (the organization's, shared by its branches)
const existingItems = await payload.find({ collection: 'stock-items', where: tenant, ...all })
const itemByName = new Map(existingItems.docs.map((i) => [english(i.name), i]))
const itemOf = new Map<ItemKey, { id: number; averageCost: number }>()
let newItems = 0
for (const [key, item] of Object.entries(ITEMS) as [ItemKey, Item][]) {
     let doc = itemByName.get(english(item.name))
     if (!doc) {
          const [buyUnit, buyFactor] = item.buy
          doc = await payload.create({
               collection: 'stock-items',
               data: {
                    tenant: organization.id,
                    name: item.name,
                    group: groupOf.get(item.group),
                    baseUnit: item.baseUnit,
                    buyUnit,
                    buyFactor,
                    // USD per base unit (the form takes it per buying unit)
                    averageCost: Math.round((item.cost / buyFactor) * 1e6) / 1e6,
                    minLevel: item.min,
                    status: 'active',
               },
               overrideAccess: true,
          })
          newItems++
     } else if (doc.group == null) {
          // An item from before groups: put it in its usual group
          doc = await payload.update({
               collection: 'stock-items',
               id: doc.id,
               data: { group: groupOf.get(item.group) },
               overrideAccess: true,
          })
     }
     itemOf.set(key, { id: doc.id, averageCost: doc.averageCost })
}

// 2. Recipes: each demo dish on the menu → its ingredients (one recipe per product)
const [products, recipes] = await Promise.all([
     payload.find({ collection: 'products', where: tenant, select: { name: true }, ...all }),
     payload.find({ collection: 'recipes', where: tenant, select: { product: true }, ...all }),
])
const withRecipe = new Set(recipes.docs.map((r) => relId(r.product)))
const productByName = new Map(products.docs.map((p) => [english(p.name), p.id]))
let newRecipes = 0
let missingDishes = 0
for (const [dish, lines] of Object.entries(RECIPES)) {
     const product = productByName.get(english(dish))
     if (!product) {
          missingDishes++
          continue
     }
     if (withRecipe.has(product)) continue
     await payload.create({
          collection: 'recipes',
          data: {
               tenant: organization.id,
               product,
               lines: lines.map(([key, quantity]) => ({ item: itemOf.get(key)!.id, quantity })),
          },
          overrideAccess: true,
     })
     newRecipes++
}

// 3. Every branch: its locations, then opening stock (one transaction per branch)
const outlets = await payload.find({ collection: 'outlets', where: tenant, ...all })
const who = { by: 'Demo seed', staff: null }
let newLocations = 0
let openingLines = 0
for (const outlet of outlets.docs) {
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const branch = { ...tenant, outlet: { equals: outlet.id } }
     const existing = await payload.find({
          collection: 'stock-locations',
          where: { ...branch, status: { not_equals: 'archived' } },
          ...all,
     })
     const hasSales = existing.docs.some((l) => l.salesDefault)
     const locationOf = new Map(existing.docs.map((l) => [l.name.trim().toLowerCase(), l.id]))
     for (const location of LOCATIONS) {
          if (locationOf.has(location.name.toLowerCase())) continue
          const created = await payload.create({
               collection: 'stock-locations',
               data: {
                    tenant: organization.id,
                    outlet: outlet.id,
                    name: location.name,
                    kind: location.kind,
                    // Never a second sales location in a branch that has one
                    salesDefault: location.salesDefault && !hasSales,
                    status: 'active',
               },
               overrideAccess: true,
          })
          locationOf.set(location.name.toLowerCase(), created.id)
          newLocations++
     }

     const kitchen = locationOf.get('kitchen')!
     const store = locationOf.get('store room')!
     const levels = await payload.find({
          collection: 'stock-levels',
          where: { ...branch, location: { in: [kitchen, store] } },
          ...all,
     })
     const counted = new Set(levels.docs.map((l) => `${relId(l.item)}:${relId(l.location)}`))
     const transactionID = await payload.db.beginTransaction()
     const req = transactionID != null ? { transactionID } : undefined
     try {
          for (const [key, item] of Object.entries(ITEMS) as [ItemKey, Item][]) {
               const stock = itemOf.get(key)!
               // The kitchen's working stock, and one more buying unit put away in the store room
               for (const [location, quantity] of [
                    [kitchen, item.kitchen],
                    [store, item.buy[1]],
               ] as const) {
                    if (counted.has(`${stock.id}:${location}`)) continue
                    await writeMovement(payload, req, {
                         scope,
                         item: { id: stock.id },
                         unitCost: stock.averageCost,
                         location,
                         kind: 'opening',
                         quantity: roundQty(quantity),
                         reason: 'Demo opening stock',
                         who,
                         at: new Date().toISOString(),
                    })
                    openingLines++
               }
          }
          if (transactionID != null) await payload.db.commitTransaction(transactionID)
     } catch (error) {
          if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
          throw error
     }
}

console.log(
     `${organization.name}: added ${newGroups} groups, ${newItems} stock items, ${newRecipes} recipes, ` +
          `${newLocations} locations and ${openingLines} opening stock lines ` +
          `in ${outlets.docs.length} branch${outlets.docs.length === 1 ? '' : 'es'}.` +
          (missingDishes
               ? `\n${missingDishes} demo dishes are not on the menu (no recipe) — run yarn seed:menu first for all of them.`
               : ''),
)
process.exit(0)
