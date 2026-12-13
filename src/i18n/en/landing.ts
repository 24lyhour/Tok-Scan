/**
 * Shape of the landing page copy. Items are keyed by the ids in data.ts, so reordering or adding
 * an item can't attach the wrong icon or link.
 */
import type {
     businessIds,
     featureIds,
     footerColumns,
     navItems,
     PlanId,
     stepIds,
} from '@/modules/marketing'

type StepId = (typeof stepIds)[number]
type BusinessId = (typeof businessIds)[number]
type FeatureId = (typeof featureIds)[number]
type NavId = (typeof navItems)[number]['id']
type FooterColumnId = (typeof footerColumns)[number]['id']
type FooterLinkId = (typeof footerColumns)[number]['links'][number]['id']
type TitleBody = { title: string; body: string }
type PlanCopy = { limits: string; features: string[]; cta: string; badge: string }

/** Shape every language must provide. */
export type LandingContent = {
     meta: { title: string; description: string; imageTagline: string }
     header: {
          nav: Record<NavId, string>
          login: string
          startTrial: string
          freeTrial: string
          openMenu: string
          closeMenu: string
          menu: string
          mainNav: string
          premiumTeaser: string
          perMonth: string
          questions: string
     }
     hero: {
          eyebrow: string
          titleLine1: string
          titleLine2: string
          body: string
          bodyShort: string
          /** "All in one": what tok-scan covers, one chip each (updated 2026-12-05) */
          includesLabel: string
          includes: string[]
          primaryCta: string
          secondaryCta: string
          checks: string[]
          paymentsLabel: string
          payments: string[]
          visualLabel: string
          /** Text inside the phone / kitchen-ticket illustration */
          visual: {
               signature: string
               dish: string
               dishDescription: string
               add: string
               paid: string
               ticketItem: string
               ticketNote: string
               markReady: string
          }
     }
     /** Who tok-scan is for: restaurants, cafés, bakeries, bars (added 2026-12-09) */
     businesses: {
          eyebrow: string
          title: string
          body: string
          /** `tags`: the setup that fits, 2–3 short chips */
          items: Record<BusinessId, TitleBody & { tags: string[] }>
     }
     how: { eyebrow: string; title: string; body: string; steps: Record<StepId, TitleBody> }
     features: {
          eyebrow: string
          title: string
          compare: string
          /** Under a card with its own guide page */
          learnMore: string
          items: Record<FeatureId, TitleBody>
     }
     chains: {
          eyebrow: string
          title: string
          body: string
          points: string[]
          diagramLabel: string
          platform: string
          platformSub: string
          organization: string
          organizationSub: string
          /** What every branch has of its own (no sample branches: decided 2026-12-05) */
          branch: { title: string; items: string[] }
          note: string
     }
     pricing: {
          eyebrow: string
          title: string
          body: string
          billingPeriod: string
          monthly: string
          yearly: string
          yearlyNote: string
          perMonth: string
          /** `{amount}` = formatted yearly total */
          billedYearly: string
          billedMonthly: string
          volume: string
          custom: string
          note: string
          plans: Record<PlanId, PlanCopy>
     }
     /** The SEO section: what a QR menu is, for restaurants in Cambodia's cities */
     qrMenu: {
          eyebrow: string
          title: string
          body: string
          points: string[]
          citiesLabel: string
          cities: string[]
          /** Link to the digital menu guide */
          guideLink: string
     }
     /** Answers may use `{price}` = the cheapest plan per month */
     faq: { eyebrow: string; title: string; curious: string; items: { q: string; a: string }[] }
     finalCta: { title: string; body: string; primary: string; secondary: string }
     footer: {
          blurb: string
          payments: string
          columns: Record<FooterColumnId, string>
          links: Record<FooterLinkId, string>
          /** `{year}` = current year · `{owner}` = the copyright holder (COPYRIGHT_HOLDER) */
          rights: string
          tagline: string
     }
}

/** English landing copy. */

export const landing: LandingContent = {
     meta: {
          title: 'tok-scan: QR Menu, POS, Live Stock & ABA Pay for Restaurants & Cafés in Cambodia',
          description:
               'QR menu, POS, live stock and ABA PAY for restaurants & cafés in Cambodia. Guests pay with ABA Mobile or KHQR; kitchen & bar display, stock per branch, split bills, USD & riel cash drawer, Excel reports. 14-day free trial.',
          /** The feature line on the link-preview picture (opengraph-image) */
          imageTagline: 'QR menu · POS · Live stock · ABA PAY',
     },
     header: {
          nav: {
               features: 'Features',
               how: 'How it works',
               pricing: 'Pricing',
               chains: 'For chains',
               faq: 'FAQ',
          },
          login: 'Log in',
          startTrial: 'Start free trial',
          freeTrial: 'Free trial',
          openMenu: 'Open menu',
          closeMenu: 'Close menu',
          menu: 'Menu',
          mainNav: 'Main',
          premiumTeaser: '5 outlets · priority support',
          perMonth: '/ month',
          questions: 'Questions? Telegram',
     },
     hero: {
          eyebrow: 'QR menu, POS & billing for restaurants & cafés in Cambodia',
          titleLine1: 'Scan. Order. Pay.',
          titleLine2: 'Every table.',
          body: 'Guests order from the QR menu on their table, staff ring up takeaway and coffee to go at the POS, and the kitchen or bar sees every order at once. Take cash, KHQR or card, and close each cashier’s drawer in dollars and riel — for one restaurant, one café or many branches.',
          bodyShort:
               'QR menu, POS, kitchen display and billing in one app — for restaurants, cafés and coffee shops, one shop or many branches.',
          includesLabel: 'All in one',
          includes: [
               'QR menu',
               'POS',
               'Kitchen display',
               'Cash drawer',
               'Staff & shifts',
               'Sales reports',
               'Multi-branch',
          ],
          primaryCta: 'Start 14-day free trial',
          secondaryCta: 'Book a demo',
          checks: ['No card needed', 'Set up in 15 minutes', 'Khmer, English & Chinese'],
          paymentsLabel: 'Supported payments',
          payments: ['KHQR', 'Visa · Mastercard', 'Cash · USD & riel'],
          visualLabel:
               "tok-scan on a guest's phone: a Fish Amok menu card, a KHQR bill marked Paid, and the kitchen ticket for table 7",
          visual: {
               signature: 'Signature',
               dish: 'Fish Amok',
               dishDescription: 'Steamed fish in coconut-kroeung curry, banana leaf.',
               add: 'Add',
               paid: 'Paid',
               ticketItem: '2× Fish Amok',
               ticketNote: 'No chilli · extra rice',
               markReady: 'Mark ready',
          },
     },
     businesses: {
          eyebrow: 'Made for',
          title: 'Restaurants, cafés and everything in between',
          body: 'Turn tables, the kitchen screen and pay-first on or off in Settings, so tok-scan fits the way you serve.',
          items: {
               restaurant: {
                    title: 'Restaurants',
                    body: 'Guests order from the QR code on their table, the kitchen sees it at once and the bill adds itself up. Split it, discount it, close the drawer.',
                    tags: ['Table QR', 'Kitchen display', 'Split bills'],
               },
               cafe: {
                    title: 'Coffee shops & cafés',
                    body: 'Take orders at the counter with the guest’s name, or let guests scan and pay first. Size, sugar and ice as options, and the barista sees every drink.',
                    tags: ['Counter POS', 'Pay first', 'Drink options'],
               },
               bakery: {
                    title: 'Bakeries, tea & dessert shops',
                    body: 'Quick takeaway sales at the counter, no tables needed. Mark items sold out in a tap and see your best sellers every day.',
                    tags: ['Takeaway', 'No tables', 'Best sellers'],
               },
               bar: {
                    title: 'Bars & night spots',
                    body: 'Keep each table’s bill open, add rounds from the POS or the guest’s phone, and settle at the end by cash, KHQR or card.',
                    tags: ['Open bills', 'Order more', 'USD & riel'],
               },
          },
     },
     how: {
          eyebrow: 'How it works',
          title: "From the first order to the day's report",
          body: 'No app for guests, no new hardware for you. Phones, a tablet and a laptop are enough to start tonight.',
          steps: {
               scan: {
                    title: 'Guests scan and order',
                    body: 'Every table has its own QR code. The menu opens in the browser in Khmer, English or Chinese, and the table is already known.',
               },
               counter: {
                    title: 'Or order at the counter',
                    body: 'Staff ring up takeaway or dine-in orders on the POS, with the guest’s name and notes. With or without tables.',
               },
               cook: {
                    title: 'The kitchen or bar prepares',
                    body: 'Orders reach the kitchen or barista screen in seconds, with their notes. No screen? Counter orders count as served at once.',
               },
               pay: {
                    title: 'Pay your way',
                    body: 'Cash in dollars or riel with the change shown, KHQR or card. Split the bill, add a discount, print an 80 mm receipt.',
               },
               close: {
                    title: 'Close the shift',
                    body: 'Each cashier counts their own drawer, over or short per currency, or hands it to the next cashier. Everyone gets an end-of-shift report.',
               },
               report: {
                    title: 'See the whole day',
                    body: 'Sales by day and shift, best sellers, what each staff member took, cash drawers and a journal, for one branch or all. Export to Excel.',
               },
          },
     },
     features: {
          eyebrow: 'Features',
          title: 'Everything a busy restaurant or café needs',
          compare: 'Compare plans',
          learnMore: 'Learn more',
          items: {
               menu: {
                    title: 'QR menu & ordering',
                    body: 'Photos, options like size, sugar or ice, add-ons, sold-out states and a cart that sits in the thumb zone. Menus in Khmer, English and Chinese.',
               },
               pos: {
                    title: 'POS & counter sales',
                    body: 'Take orders at the counter for takeaway or dine-in, name the guest, and send them to the kitchen. Works with or without tables.',
               },
               kitchen: {
                    title: 'Kitchen & bar display',
                    body: 'Live tickets in three columns (new, preparing, ready) for the kitchen or the coffee bar, a timer that turns red when an order is late, and a sound on every new order.',
               },
               split: {
                    title: 'Cashier & split payments',
                    body: 'Split a bill equally or pay it in parts by cash, KHQR and card. Discounts, refunds and 80 mm receipts. Change in USD and riel.',
               },
               khqr: {
                    title: 'KHQR, card & cash',
                    body: 'Guests pay their bill from their phone with ABA Mobile or any KHQR bank app, straight into your ABA account. At the counter: KHQR on the POS and customer display, card and cash. A bill can’t be paid twice.',
               },
               drawer: {
                    title: 'Cash drawer in USD & riel',
                    body: 'Each cashier opens their own drawer and counts it by notes at closing, over or short per currency. Hand it to the next cashier in one tap.',
               },
               staff: {
                    title: 'Staff, roles & shifts',
                    body: 'Manager, cashier, waiter and kitchen roles with a 4-digit PIN on shared devices. Shifts and an end-of-shift report with every payment taken.',
               },
               outlets: {
                    title: 'Multi-outlet',
                    body: 'One menu for the whole group. Each branch has its own tables, staff, cash drawers and reports — switch branch from the sidebar.',
               },
               reports: {
                    title: 'Sales reports & Excel',
                    body: 'Sales by day and shift, best sellers, sales by staff, every payment each cashier took, cash drawers and a journal for your accountant.',
               },
          },
     },
     chains: {
          eyebrow: 'For chains',
          title: 'One menu. Every branch. One login.',
          body: 'Run every outlet from one organization: one shared menu, staff with a role at their branch, a cash drawer per cashier, and reports for one branch or the whole group.',
          points: [
               'Switch between outlets from the sidebar',
               'Each branch has its own staff, PINs and shifts',
               'Sales reports for one branch or all of them',
               'Custom domain on Premium & Chain (coming soon)',
          ],
          diagramLabel: 'Example organization with three outlets',
          platform: 'tok·scan platform',
          platformSub: 'Plans · approvals · payment partners',
          organization: 'Your organization',
          organizationSub: 'Owner & members · shared menu · logo & colours',
          branch: {
               title: 'Each branch',
               items: [
                    'Its own tables and QR codes',
                    'Its own staff, shifts and cash drawers',
                    'Its own kitchen and sales reports',
               ],
          },
          note: 'A single restaurant or café is simply an organization with one outlet — no migration when you open a second branch.',
     },
     pricing: {
          eyebrow: 'Pricing',
          title: 'Simple plans per organization',
          body: 'Every plan starts with a 14-day free trial. Add outlets as you grow.',
          billingPeriod: 'Billing period',
          monthly: 'Monthly',
          yearly: 'Yearly',
          yearlyNote: '2 months free',
          perMonth: '/ month',
          billedYearly: '{amount} billed yearly',
          billedMonthly: 'Billed monthly',
          volume: 'Volume pricing',
          custom: 'Custom',
          note: 'Prices in USD. Your guests pay you directly — tok-scan never touches that money and only bills the subscription.',
          plans: {
               starter: {
                    limits: '{outlets} outlet · {tables} tables · {staff} staff',
                    features: ['QR menu & ordering', 'Kitchen & cashier', 'KHQR & cash'],
                    cta: 'Start free trial',
                    badge: '',
               },
               growth: {
                    limits: '{outlets} outlets · {tables} tables · {staff} staff',
                    features: [
                         'Everything in Starter',
                         'Split & partial bills',
                         'Reports & exports',
                    ],
                    cta: 'Start free trial',
                    badge: 'Most popular',
               },
               premium: {
                    limits: '{outlets} outlets · {tables} tables · {staff} staff',
                    features: [
                         'Everything in Growth',
                         'Priority support',
                         'Custom domain · no tok-scan footer (coming soon)',
                         'Advanced analytics & loyalty (coming soon)',
                    ],
                    cta: 'Start free trial',
                    badge: '✦ Premium',
               },
               chain: {
                    limits: 'Unlimited outlets · API',
                    features: [
                         'Everything in Premium',
                         'Dedicated manager & SLA',
                         'API & accounting integrations (coming soon)',
                    ],
                    cta: 'Talk to sales',
                    badge: '',
               },
          },
     },
     qrMenu: {
          eyebrow: 'QR menu for restaurants & cafés in Cambodia',
          title: 'A digital menu your guests open by scanning a QR code',
          body: 'tok-scan turns your paper menu into a digital QR menu. Guests scan the QR code on the table with their phone camera, read the menu in Khmer, English or Chinese and order — no app to download.',
          points: [
               'Change prices or mark dishes sold out instantly — no reprinting menus',
               'Breakfast, lunch and dinner menus that switch by the clock',
               'Orders reach the kitchen instantly, and the bill adds itself up',
               'Pay by cash, KHQR or card at the counter',
          ],
          guideLink: 'What is a digital menu? Read the guide',
          citiesLabel: 'For restaurants, cafés and bars in',
          cities: ['Phnom Penh', 'Siem Reap', 'Battambang', 'Sihanoukville', 'Kampot', 'Kep'],
     },
     faq: {
          eyebrow: 'FAQ',
          title: 'Questions owners ask',
          curious: 'Still curious? Message us on',
          items: [
               {
                    q: 'What is tok-scan?',
                    a: 'tok-scan (also written tokscan or Tok Scan) is an app for restaurants, cafés and coffee shops in Cambodia: a QR menu and ordering, a POS for counter sales, a kitchen display, billing with cash, KHQR and card, a cash drawer in US dollars and riel, staff shifts and sales reports — in Khmer, English and Chinese, for one shop or many branches. “Tok” is Khmer for table.',
               },
               {
                    q: 'What is a QR menu?',
                    a: 'A QR menu is a digital menu that guests open by scanning a QR code on the table with their phone camera — no app needed. With tok-scan they can also order from the same page, and you change prices or sold-out dishes in seconds.',
               },
               {
                    q: 'How much does a QR menu cost in Cambodia?',
                    a: 'tok-scan plans start at {price} a month, with the QR menu, ordering, kitchen display and billing included. Every plan starts with a 14-day free trial, no card needed.',
               },
               {
                    q: 'Can my QR menu be in Khmer, English and Chinese?',
                    a: 'Yes. Each dish can have a Khmer, English and Chinese name and description. Guests switch language on the menu, and you choose the language they see first.',
               },
               {
                    q: 'Do guests need to download an app?',
                    a: 'No. Guests scan the QR code on the table and the menu opens in their phone’s browser. It works on any smartphone, in Khmer or English.',
               },
               {
                    q: 'When does the money from guest payments reach me?',
                    a: 'Straight away. Guests pay you directly, by cash, KHQR or card at your counter — tok-scan never holds your money. We only bill your monthly subscription.',
               },
               {
                    q: 'Can I run several branches with one menu?',
                    a: 'Yes. One organization can have many outlets. The menu is shared, and each outlet has its own tables, staff, cash drawers and sales reports.',
               },
               {
                    q: 'Do I need special printers or hardware?',
                    a: 'No. The kitchen display runs on any tablet and the cashier screen on any laptop. Invoices and 80 mm receipts print from the browser to the printer you already have.',
               },
               {
                    q: 'What happens when the 14-day trial ends?',
                    a: 'Choose a plan to keep going — nothing is deleted.',
               },
               {
                    q: 'Can tok-scan be my restaurant or café POS?',
                    a: 'Yes. Besides the QR menu, staff take orders at the counter for takeaway or dine-in, send them to the kitchen and take payment by cash, KHQR or card, with split payments, discounts, refunds and printed receipts.',
               },
               {
                    q: 'Does tok-scan work for a coffee shop or café?',
                    a: 'Yes. Turn tables off and take orders at the counter with the guest’s name, or put QR codes on the tables and let guests pay first. Drinks get options like size, sugar and ice, orders show on the barista screen (or skip it), and guests pay by cash, KHQR or card.',
               },
               {
                    q: 'Can I see what each cashier sold and the cash they hold?',
                    a: 'Yes. Each staff member signs in with their own PIN and opens their own cash drawer in USD and riel. Their end-of-shift report lists every payment they took, and Sales Reports show it per person, with an Excel export.',
               },
          ],
     },
     finalCta: {
          title: 'Put your menu on every table and counter this week.',
          body: '14-day free trial · set up in 15 minutes · cancel anytime',
          primary: 'Start free trial',
          secondary: 'Talk to sales',
     },
     footer: {
          blurb: 'QR ordering, POS, kitchen display and KHQR billing for restaurants and cafés in Cambodia. “Tok” is Khmer for table.',
          payments: 'KHQR · Visa · Mastercard · Cash',
          columns: { product: 'Product', company: 'Company', legal: 'Legal' },
          links: {
               features: 'Features',
               pricing: 'Pricing',
               chains: 'For chains',
               about: 'About tok-scan',
               contact: 'Contact',
               telegram: 'Telegram',
               terms: 'Terms',
               privacy: 'Privacy',
               digitalMenu: 'Digital menu',
               restaurantPos: 'Restaurant POS',
               cashDrawer: 'Cash drawer',
          },
          rights: '© {year} tok-scan · {owner}. All rights reserved.',
          tagline: 'Scan · Order · Pay',
     },
}
