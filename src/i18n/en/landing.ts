/**
 * Shape of the landing page copy. Items are keyed by the ids in data.ts, so reordering or adding
 * an item can't attach the wrong icon or link.
 */
import type {
     alertIds,
     beforeAfterIds,
     benefitIds,
     businessIds,
     deviceIds,
     devicePointIds,
     featureIds,
     footerColumns,
     navItems,
     PlanId,
     showcaseIds,
     stepIds,
     trustIds,
} from '@/modules/marketing'

type StepId = (typeof stepIds)[number]
type BusinessId = (typeof businessIds)[number]
type DeviceId = (typeof deviceIds)[number]
type DevicePointId = (typeof devicePointIds)[number]
type AlertId = (typeof alertIds)[number]
type BenefitId = (typeof benefitIds)[number]
type BeforeAfterId = (typeof beforeAfterIds)[number]
type TrustId = (typeof trustIds)[number]
type ShowcaseId = (typeof showcaseIds)[number]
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
     /** Why owners choose tok-scan: business results, each backed by a real feature (added 2026-12-16) */
     benefits: {
          eyebrow: string
          title: string
          body: string
          /** `proof`: the features behind the result, as a short chip */
          items: Record<BenefitId, TitleBody & { proof: string }>
     }
     /** Who tok-scan is for: restaurants, cafés, bakeries, bars (added 2026-12-09) */
     businesses: {
          eyebrow: string
          title: string
          body: string
          /** `tags`: the setup that fits, 2–3 short chips */
          items: Record<BusinessId, TitleBody & { tags: string[] }>
     }
     /** Before / after: the day without tok-scan next to the day with it (added 2026-12-16) */
     beforeAfter: {
          eyebrow: string
          title: string
          body: string
          /** Column labels */
          without: string
          with: string
          rows: Record<BeforeAfterId, { before: string; after: string }>
     }
     /** See tok-scan in action: real screens of the app, one tab each (added 2026-12-16) */
     showcase: {
          eyebrow: string
          title: string
          body: string
          /** The tab list's name (screen readers) */
          tabs: string
          /** Link to the screen's guide page */
          guide: string
          /** Under the picture: the restaurant shown is a demo */
          demo: string
          /** `label`: the tab; `title` + `body`: beside the picture */
          items: Record<ShowcaseId, { label: string; title: string; body: string }>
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
     /** Start with no risk: the trial, your data, no contract, help on Telegram (added 2026-12-16) */
     trust: {
          eyebrow: string
          title: string
          body: string
          items: Record<TrustId, TitleBody>
          /** The Telegram card: talk to the tok-scan team */
          help: { title: string; body: string; cta: string }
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
     /** Telegram alerts: receipts, refunds, the daily sales report, staff shifts (added 2026-12-16) */
     alerts: {
          eyebrow: string
          title: string
          body: string
          items: Record<AlertId, TitleBody>
          setup: string
          /** The sample Telegram chat (sample data; first line of each message is bold) */
          chat: {
               group: string
               bot: string
               receipt: string[]
               summary: string[]
               file: string
               clockIn: string[]
          }
     }
     /** Install tok-scan on any device: browser install steps, store links (added 2026-12-16) */
     devices: {
          eyebrow: string
          title: string
          body: string
          /** The one-tap install button (only when the browser offers it) */
          install: string
          /** Chip on the card of the visitor's own device */
          yourDevice: string
          items: Record<DeviceId, { title: string; steps: string[] }>
          googlePlay: string
          microsoftStore: string
          /** Under the cards: no internet (the offline page), fast loading, updates (public/sw.js) */
          points: Record<DevicePointId, TitleBody>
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
               devices: 'Get the app',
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
     benefits: {
          eyebrow: 'Why owners choose tok-scan',
          title: 'Less cash lost. Faster service. Clear numbers every night.',
          body: 'tok-scan is built around what keeps a restaurant or café profitable, not only around taking orders.',
          items: {
               cash: {
                    title: 'Stop cash going missing',
                    body: 'Every cashier opens and counts their own drawer in dollars and riel. Short or over shows at once, and every refund names who did it and who approved it.',
                    proof: 'Cash drawer per cashier',
               },
               speed: {
                    title: 'Serve more tables with the same staff',
                    body: 'Guests order and pay from the QR code on their table, and the kitchen sees each order in seconds. Waiters spend less time taking orders and carrying bills.',
                    proof: 'QR ordering · Kitchen display',
               },
               numbers: {
                    title: 'Know your numbers every night',
                    body: 'Net sales, best sellers, each cashier’s payments and cash short or over: in Reports, in Excel, and on Telegram after closing.',
                    proof: 'Reports · Excel · Telegram',
               },
               money: {
                    title: 'Your money, straight to you',
                    body: 'Guests pay by ABA KHQR, card or cash, straight to you. tok-scan never holds your money: you only pay the monthly plan.',
                    proof: 'ABA PAY · KHQR',
               },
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
     beforeAfter: {
          eyebrow: 'Before and after',
          title: 'From paper and guesswork to clear, live numbers',
          body: 'What changes on your first day with tok-scan.',
          without: 'Without tok-scan',
          with: 'With tok-scan',
          rows: {
               orders: {
                    before: 'Paper orders get lost or misread, and dishes come out wrong.',
                    after: 'Orders reach the kitchen screen in seconds, with every note.',
               },
               bills: {
                    before: 'Staff add up bills by hand, and every mistake costs you money.',
                    after: 'The bill adds itself up: split it, discount it, print an 80 mm receipt.',
               },
               cash: {
                    before: 'Cash is counted at night, and nobody knows who is short.',
                    after: 'Each cashier counts their own drawer in dollars and riel: short or over shows at once.',
               },
               payments: {
                    before: 'Guests wait for the bill, and you check KHQR screenshots.',
                    after: 'Guests pay from their phone with ABA or KHQR, and the bill is marked paid by itself.',
               },
               reports: {
                    before: 'You call the shop to ask how today went.',
                    after: 'The day’s sales arrive on Telegram after closing, with the Excel file.',
               },
          },
     },
     showcase: {
          eyebrow: 'The real app',
          title: 'See what your team uses every day',
          body: 'Real screens from a demo restaurant, not drawings. Pick a screen to look closer.',
          tabs: 'tok-scan screens',
          guide: 'Read the guide',
          demo: 'Real screenshots · Mekong Kitchen is a demo restaurant',
          items: {
               digitalMenu: {
                    label: 'QR menu',
                    title: 'The menu your guests open at the table',
                    body: 'Guests scan the QR code, see photos and prices in Khmer, English or Chinese, and order without waiting for a waiter.',
               },
               restaurantPos: {
                    label: 'POS',
                    title: 'Ring up a table or a takeaway in seconds',
                    body: 'Tap dishes, send them to the kitchen and see the bill with service charge, VAT and the total in riel.',
               },
               kitchenDisplay: {
                    label: 'Kitchen',
                    title: 'The kitchen sees every order at once',
                    body: 'New, preparing and ready, with the table, notes like “no chilli” and a red alert when an order is late.',
               },
               cashDrawer: {
                    label: 'Cash drawer',
                    title: 'Every dollar and riel accounted for',
                    body: 'Each cashier opens their own drawer and sees what should be in it now: the float, cash sales, pay ins and pay outs.',
               },
               khqrPayments: {
                    label: 'KHQR',
                    title: 'Guests pay the bill from their phone',
                    body: 'An ABA KHQR code on the guest’s phone: the money goes straight to your ABA account, and the bill shows paid at once.',
               },
               salesReports: {
                    label: 'Reports',
                    title: 'Your numbers, ready every night',
                    body: 'Sales by day and shift, best sellers and each cashier’s payments for the last 7 days, with an Excel export.',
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
                    body: 'Sales by day and shift, best sellers, what each staff member took, cash drawers and a journal, for one branch or all. Export to Excel, or get it on Telegram every night.',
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
     trust: {
          eyebrow: 'Start with no risk',
          title: 'Try it on your busiest night before you pay',
          body: 'What owners ask before they switch, answered up front.',
          items: {
               trial: {
                    title: 'Free for 14 days, no card',
                    body: 'Set up your menu, tables and staff, and take real orders and payments. You pay nothing until you choose a plan.',
               },
               setup: {
                    title: 'Ready in 15 minutes',
                    body: 'Add your dishes, print the QR codes for your tables and give each staff member a PIN. No technician, no installation.',
               },
               data: {
                    title: 'Your data stays yours',
                    body: 'Nothing is deleted when the trial ends. Export your sales, payments and reports to Excel whenever you want.',
               },
               contract: {
                    title: 'No long contract',
                    body: 'Pay for the plan you use and cancel anytime. Add a branch only when you open one.',
               },
          },
          help: {
               title: 'Questions? Talk to the tok-scan team',
               body: 'Message us on Telegram for a demo or help with your setup.',
               cta: 'Message us on Telegram',
          },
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
     alerts: {
          eyebrow: 'Telegram alerts',
          title: 'Know your sales from anywhere, without calling the shop',
          body: 'Every payment, refund and the day’s total arrive in your Telegram group as they happen. Spot missing cash, wrong refunds and slow days early, even when you’re not there.',
          items: {
               receipt: {
                    title: 'See every dollar come in',
                    body: 'A receipt for each payment from the POS or the digital menu: what was sold, how it was paid and which cashier took it.',
               },
               refund: {
                    title: 'Stop refund abuse',
                    body: 'Every refund tells you how much, why, who did it and who approved it. None goes unnoticed.',
               },
               summary: {
                    title: 'Close the day without counting',
                    body: 'After closing: net sales against last week, cash short or over and best sellers, with the Excel file for your accountant.',
               },
               shifts: {
                    title: 'Know who works, and when',
                    body: 'Who clocked in on time or late, and each shift’s sales and cash drawer when it ends.',
               },
          },
          setup: 'Connect your Telegram group in Settings → Notifications in 2 minutes.',
          chat: {
               group: 'My restaurant · Alerts',
               bot: 'tok-scan bot',
               receipt: [
                    '🧾 $15.00 paid · KHQR + Cash',
                    '📱 Digital menu · Table T03',
                    '2× Fish Amok — $13.00',
                    '1× Iced Coffee — $2.00',
                    'Total $15.00',
                    '👤 By Dara',
               ],
               summary: [
                    '📊 Daily summary',
                    '💰 Net sales $1,199.80 ▲ 8% vs last Tue',
                    'Orders 46 · average $26.08',
                    '⚠️ Cash short −$3.50',
               ],
               file: 'Sales summary.xlsx',
               clockIn: ['🟢 Clocked in — Dara (Cashier)', 'On time · 06:58'],
          },
     },
     devices: {
          eyebrow: 'Any device',
          title: 'Start today on the phones and laptops you already own',
          body: 'No new hardware and no app store: install tok-scan from the browser. Staff phones, the kitchen tablet and the cashier laptop all show the same live orders.',
          install: 'Install tok-scan',
          yourDevice: 'This device',
          items: {
               android: {
                    title: 'Android phone or tablet',
                    steps: [
                         'Open tok-scan in Chrome',
                         'Tap ⋮ at the top right',
                         'Tap “Install app”',
                    ],
               },
               ios: {
                    title: 'iPhone & iPad',
                    steps: [
                         'Open tok-scan in Safari',
                         'Tap Share (the square with an arrow)',
                         'Tap “Add to Home Screen”',
                    ],
               },
               windows: {
                    title: 'Windows',
                    steps: [
                         'Open tok-scan in Edge or Chrome',
                         'Click the install icon at the right of the address bar',
                         'Click “Install”',
                    ],
               },
               mac: {
                    title: 'Mac',
                    steps: [
                         'Chrome or Edge: click the install icon in the address bar',
                         'Safari: File → Add to Dock',
                    ],
               },
          },
          googlePlay: 'Get it on Google Play',
          microsoftStore: 'Get it from Microsoft Store',
          points: {
               offline: {
                    title: 'Internet drops? No confusion',
                    body: 'Staff see a clear “You’re offline” notice instead of an error, and tok-scan comes back by itself when the internet returns.',
               },
               fast: {
                    title: 'Fast at the busiest hour',
                    body: 'The app’s files stay saved on each device, so screens open quickly even on slow shop Wi-Fi.',
               },
               updates: {
                    title: 'Nothing to maintain',
                    body: 'New features arrive by themselves on every device. No updates to install, no IT person needed.',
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
                    q: 'Is there a tok-scan app for Android, iPhone, Windows or Mac?',
                    a: 'Yes. Install tok-scan from the browser on Android, iPhone, iPad, Windows or Mac: it opens like an app in its own window, and updates arrive by themselves.',
               },
               {
                    q: 'Does tok-scan work without internet?',
                    a: 'tok-scan needs the internet to take orders and payments, so every phone, tablet and the kitchen see the same live orders and money. If the internet drops, it shows a clear “You’re offline” notice instead of an error, keeps the open screen, and opens again by itself when the internet is back.',
               },
               {
                    q: 'Can I get my sales and receipts on Telegram?',
                    a: 'Yes. Connect your Telegram group in Settings → Notifications. tok-scan sends a receipt for every payment, refunds, staff clock in and out, and a daily sales report with the Excel file after closing.',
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
               install: 'Install the app',
               alerts: 'Telegram alerts',
          },
          rights: '© {year} tok-scan · {owner}. All rights reserved.',
          tagline: 'Scan · Order · Pay',
     },
}
