/**
 * A full demo menu for a LOCAL restaurant — about 40 Khmer dishes and drinks in 8 categories
 * (English, Khmer, Chinese), some with options (spice, meat, sugar, size), a few badges, one sold
 * out — so the POS, the guest menu and the reports look like a real restaurant.
 *
 *   SEED_ORG=my-restaurant yarn seed:menu    add the demo menu to that restaurant (slug)
 *   yarn seed:menu                           only lists the local restaurants to choose
 *
 * Safe to run again: a category or dish already there (same English name) is left alone, and your
 * own dishes are never changed. The new categories are put on every menu the restaurant has, so
 * they show whatever the time. No photos (a dish without one shows a placeholder): add them in
 * Menu Management. LOCAL databases only — no override.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import type { Product } from '@/payload-types'

const dbHost = (() => {
     try {
          return new URL(process.env.DATABASE_URL ?? '').hostname
     } catch {
          return ''
     }
})()
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(dbHost)) {
     console.error(
          `Refusing: the demo menu is for a local database only (this is ${dbHost || 'unknown'}).`,
     )
     process.exit(1)
}

type Text = { en: string; km: string; zh: string }
type Options = NonNullable<Product['optionGroups']>
type Dish = {
     name: Text
     price: number
     prepMinutes?: number
     badge?: 'signature' | 'bestseller'
     /** Sold out today */
     soldOut?: boolean
     options?: Options
}

const choice = (en: string, km: string, zh: string, priceDelta = 0) => ({
     name: { en, km, zh },
     priceDelta,
})
const SPICE: Options[number] = {
     name: { en: 'Spice level', km: 'កម្រិតហឹរ', zh: '辣度' },
     type: 'single',
     required: false,
     choices: [
          choice('Mild', 'ហឹរតិច', '微辣'),
          choice('Medium', 'ហឹរមធ្យម', '中辣'),
          choice('Hot', 'ហឹរខ្លាំង', '特辣'),
     ],
}
const MEAT: Options[number] = {
     name: { en: 'Meat', km: 'សាច់', zh: '肉类' },
     type: 'single',
     required: true,
     choices: [
          choice('Chicken', 'សាច់មាន់', '鸡肉'),
          choice('Beef', 'សាច់គោ', '牛肉', 1),
          choice('Seafood', 'គ្រឿងសមុទ្រ', '海鲜', 1.5),
     ],
}
const SUGAR: Options[number] = {
     name: { en: 'Sugar', km: 'ស្ករ', zh: '糖度' },
     type: 'single',
     required: true,
     choices: [
          choice('Normal', 'ធម្មតា', '正常'),
          choice('Less sugar', 'ស្ករតិច', '少糖'),
          choice('No sugar', 'គ្មានស្ករ', '无糖'),
     ],
}
const SIZE: Options[number] = {
     name: { en: 'Size', km: 'ទំហំ', zh: '杯型' },
     type: 'single',
     required: true,
     choices: [choice('Regular', 'ធម្មតា', '中杯'), choice('Large', 'ធំ', '大杯', 0.5)],
}
const EXTRA_RICE: Options[number] = {
     name: { en: 'Add-ons', km: 'បន្ថែម', zh: '加料' },
     type: 'multiple',
     required: false,
     choices: [
          choice('Extra rice', 'បាយបន្ថែម', '加饭', 0.5),
          choice('Fried egg', 'ពងទាចៀន', '煎蛋', 0.5),
     ],
}

const MENU: { category: Text; dishes: Dish[] }[] = [
     {
          category: { en: 'Starters', km: 'ម្ហូបសម្រន់', zh: '前菜' },
          dishes: [
               {
                    name: { en: 'Fresh Spring Rolls', km: 'ណែមស្រស់', zh: '鲜春卷' },
                    price: 3.5,
                    badge: 'bestseller',
                    prepMinutes: 8,
               },
               {
                    name: { en: 'Fried Spring Rolls', km: 'ណែមចៀន', zh: '炸春卷' },
                    price: 3.5,
                    prepMinutes: 10,
               },
               {
                    name: { en: 'Green Mango Salad', km: 'ញាំស្វាយ', zh: '青芒果沙拉' },
                    price: 4,
                    options: [SPICE],
               },
               {
                    name: { en: 'Banana Blossom Salad', km: 'ញាំត្រយូងចេក', zh: '香蕉花沙拉' },
                    price: 4.5,
                    options: [SPICE],
               },
               {
                    name: { en: 'Num Pang Pâté', km: 'នំបុ័ងប៉ាតេ', zh: '肉酱法棍' },
                    price: 3,
                    prepMinutes: 5,
               },
          ],
     },
     {
          category: { en: 'Soups', km: 'សម្ល', zh: '汤' },
          dishes: [
               {
                    name: { en: 'Samlor Korko', km: 'សម្លកកូរ', zh: '高棉什锦蔬菜汤' },
                    price: 5.5,
                    badge: 'signature',
                    prepMinutes: 15,
               },
               {
                    name: { en: 'Sour Fish Soup', km: 'សម្លម្ជូរត្រី', zh: '酸鱼汤' },
                    price: 5.5,
                    prepMinutes: 15,
                    options: [SPICE],
               },
               {
                    name: { en: 'Chicken Lemongrass Soup', km: 'ស្ងោរមាន់ស្លឹកគ្រៃ', zh: '香茅鸡汤' },
                    price: 5,
                    prepMinutes: 12,
               },
               { name: { en: 'Pumpkin Soup', km: 'ស៊ុបល្ពៅ', zh: '南瓜汤' }, price: 4 },
          ],
     },
     {
          category: { en: 'Rice & Noodles', km: 'បាយ និងមី', zh: '米饭和面' },
          dishes: [
               {
                    name: { en: 'Bai Sach Chrouk', km: 'បាយសាច់ជ្រូក', zh: '烤猪肉饭' },
                    price: 4.5,
                    badge: 'signature',
                    prepMinutes: 8,
                    options: [EXTRA_RICE],
               },
               {
                    name: { en: 'Fried Rice', km: 'បាយឆា', zh: '炒饭' },
                    price: 4.5,
                    prepMinutes: 10,
                    options: [MEAT, EXTRA_RICE],
               },
               {
                    name: { en: 'Lort Cha', km: 'លតឆា', zh: '炒短米粉' },
                    price: 3.5,
                    prepMinutes: 8,
               },
               {
                    name: { en: 'Nom Banh Chok', km: 'នំបញ្ចុក', zh: '高棉米线' },
                    price: 4,
                    prepMinutes: 6,
               },
               {
                    name: { en: 'Fried Noodles', km: 'មីឆា', zh: '炒面' },
                    price: 4.5,
                    prepMinutes: 10,
                    options: [MEAT],
               },
          ],
     },
     {
          category: { en: 'Curries & Stir-fries', km: 'ការី និងម្ហូបឆា', zh: '咖喱和炒菜' },
          dishes: [
               {
                    name: { en: 'Khmer Chicken Curry', km: 'ការីសាច់មាន់', zh: '高棉咖喱鸡' },
                    price: 6.5,
                    badge: 'bestseller',
                    prepMinutes: 15,
                    options: [SPICE, EXTRA_RICE],
               },
               {
                    name: { en: 'Ginger Chicken Stir-fry', km: 'ឆាខ្ញីសាច់មាន់', zh: '姜炒鸡' },
                    price: 5.5,
                    prepMinutes: 10,
                    options: [EXTRA_RICE],
               },
               {
                    name: { en: 'Prahok Ktis', km: 'ប្រហុកខ្ទិះ', zh: '椰奶鱼酱肉末' },
                    price: 6,
                    prepMinutes: 12,
               },
               {
                    name: { en: 'Stir-fried Morning Glory', km: 'ឆាត្រកួន', zh: '炒空心菜' },
                    price: 3.5,
                    prepMinutes: 6,
                    options: [SPICE],
               },
               {
                    name: { en: 'Sweet & Sour Fish', km: 'ត្រីជូរអែម', zh: '糖醋鱼' },
                    price: 7.5,
                    prepMinutes: 18,
               },
          ],
     },
     {
          category: { en: 'Grills', km: 'ម្ហូបអាំង', zh: '烧烤' },
          dishes: [
               {
                    name: { en: 'Grilled Pork Ribs', km: 'ឆ្អឹងជំនីជ្រូកអាំង', zh: '烤猪排骨' },
                    price: 7,
                    prepMinutes: 20,
               },
               {
                    name: { en: 'Grilled Chicken', km: 'មាន់អាំង', zh: '烤鸡' },
                    price: 6.5,
                    prepMinutes: 20,
               },
               {
                    name: { en: 'Grilled Squid', km: 'មឹកអាំង', zh: '烤鱿鱼' },
                    price: 7.5,
                    prepMinutes: 15,
                    soldOut: true,
               },
               {
                    name: { en: 'Beef Skewers', km: 'សាច់គោចង្កាក់', zh: '牛肉串' },
                    price: 5,
                    prepMinutes: 12,
                    options: [SPICE],
               },
          ],
     },
     {
          category: { en: 'Desserts', km: 'បង្អែម', zh: '甜点' },
          dishes: [
               { name: { en: 'Num Ansom', km: 'នំអន្សម', zh: '粽子' }, price: 2.5 },
               {
                    name: { en: 'Pumpkin Custard', km: 'សង់ខ្យាល្ពៅ', zh: '南瓜布丁' },
                    price: 3,
                    badge: 'signature',
               },
               {
                    name: { en: 'Banana in Coconut Milk', km: 'ចេកខ្ទិះ', zh: '椰奶香蕉' },
                    price: 2.5,
               },
               { name: { en: 'Coconut Ice Cream', km: 'ការ៉េមដូង', zh: '椰子冰淇淋' }, price: 2 },
          ],
     },
     {
          category: { en: 'Drinks', km: 'ភេសជ្ជៈ', zh: '饮品' },
          dishes: [
               {
                    name: { en: 'Sugarcane Juice', km: 'ទឹកអំពៅ', zh: '甘蔗汁' },
                    price: 1.5,
                    options: [SIZE],
               },
               {
                    name: { en: 'Fresh Lime Juice', km: 'ទឹកក្រូចឆ្មា', zh: '鲜青柠汁' },
                    price: 1.5,
                    options: [SUGAR],
               },
               {
                    name: { en: 'Fresh Orange Juice', km: 'ទឹកក្រូចស្រស់', zh: '鲜橙汁' },
                    price: 2.5,
               },
               { name: { en: 'Soft Drink', km: 'ភេសជ្ជៈកំប៉ុង', zh: '汽水' }, price: 1.5 },
               { name: { en: 'Mineral Water', km: 'ទឹកសុទ្ធ', zh: '矿泉水' }, price: 1 },
               {
                    name: { en: 'Angkor Beer', km: 'ស្រាបៀរអង្គរ', zh: '吴哥啤酒' },
                    price: 2,
                    badge: 'bestseller',
               },
          ],
     },
     {
          category: { en: 'Coffee & Tea', km: 'កាហ្វេ និងតែ', zh: '咖啡和茶' },
          dishes: [
               {
                    name: { en: 'Hot Coffee', km: 'កាហ្វេក្តៅ', zh: '热咖啡' },
                    price: 1.5,
                    options: [SUGAR],
               },
               {
                    name: { en: 'Iced Milk Tea', km: 'តែទឹកដោះគោទឹកកក', zh: '冰奶茶' },
                    price: 2,
                    options: [SUGAR, SIZE],
               },
               {
                    name: { en: 'Iced Lemon Tea', km: 'តែក្រូចឆ្មាទឹកកក', zh: '冰柠檬茶' },
                    price: 1.75,
                    options: [SUGAR],
               },
               { name: { en: 'Jasmine Tea', km: 'តែម្លិះ', zh: '茉莉花茶' }, price: 1 },
               {
                    name: { en: 'Iced Latte', km: 'ឡាតេទឹកកក', zh: '冰拿铁' },
                    price: 2.5,
                    options: [SUGAR, SIZE],
               },
          ],
     },
]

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
          'Nothing seeded. Choose a restaurant:  SEED_ORG=<slug> yarn seed:menu\n' +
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
     console.error(`No restaurant with the slug "${slug}". Run yarn seed:menu to see the list.`)
     process.exit(1)
}
const tenant = { tenant: { equals: organization.id } }
const all = { depth: 0, pagination: false, overrideAccess: true } as const

const [menus, categories, products] = await Promise.all([
     payload.find({ collection: 'menus', where: tenant, select: { title: true }, ...all }),
     payload.find({ collection: 'categories', where: tenant, ...all }),
     payload.find({
          collection: 'products',
          where: tenant,
          select: { name: true },
          ...all,
     }),
])
const menuIds = menus.docs.map((m) => m.id)
const english = (name: unknown) =>
     (typeof name === 'object' && name && 'en' in name ? String(name.en) : String(name ?? ''))
          .trim()
          .toLowerCase()
const categoryOf = new Map(categories.docs.map((c) => [english(c.name), c.id]))
const dishOf = new Map(products.docs.map((p) => [english(p.name), p]))

const lastSort = Math.max(0, ...categories.docs.map((c) => c.sortOrder ?? 0))

let newCategories = 0
let newDishes = 0
for (const [i, { category, dishes }] of MENU.entries()) {
     let categoryId = categoryOf.get(english(category))
     if (!categoryId) {
          categoryId = (
               await payload.create({
                    collection: 'categories',
                    data: {
                         tenant: organization.id,
                         name: category,
                         // On every menu the restaurant has: shown whatever the time
                         ...(menuIds.length ? { menus: menuIds } : {}),
                         sortOrder: lastSort + i + 1,
                    },
                    overrideAccess: true,
               })
          ).id
          newCategories++
     }
     for (const [j, dish] of dishes.entries()) {
          if (dishOf.has(english(dish.name))) continue
          const created = await payload.create({
               collection: 'products',
               data: {
                    tenant: organization.id,
                    category: categoryId,
                    name: dish.name,
                    price: dish.price,
                    status: 'active',
                    available: !dish.soldOut,
                    badge: dish.badge ?? 'none',
                    ...(dish.prepMinutes ? { prepMinutes: dish.prepMinutes } : {}),
                    ...(dish.options ? { optionGroups: dish.options } : {}),
                    sortOrder: j + 1,
               },
               overrideAccess: true,
          })
          dishOf.set(english(dish.name), created)
          newDishes++
     }
}
console.log(
     `${organization.name}: added ${newCategories} categories and ${newDishes} dishes` +
          (menuIds.length ? `, on its ${menuIds.length} menus.` : '.'),
)
process.exit(0)
