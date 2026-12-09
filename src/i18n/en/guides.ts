/**
 * English — guide pages: one public page per topic people search for (the source of truth; km
 * and zh must match it). Written for restaurant owners. `{price}` = the cheapest plan per month.
 */
import type { GuideId } from '@/modules/marketing'

type TitleBody = { title: string; body: string }

export type GuideContent = {
     meta: { title: string; description: string }
     /** Short name in the breadcrumb */
     breadcrumb: string
     eyebrow: string
     title: string
     intro: string
     primaryCta: string
     secondaryCta: string
     what: { title: string; body: string[] }
     compare: {
          title: string
          /** Column headings */
          topic: string
          ours: string
          theirs: string
          rows: { topic: string; ours: string; theirs: string }[]
     }
     features: { title: string; items: TitleBody[] }
     steps: { title: string; items: TitleBody[] }
     price: TitleBody
     faq: { title: string; items: { q: string; a: string }[] }
     final: TitleBody & { cta: string }
}

/** "About tok-scan" (/about): what tok-scan is, the line search engines and AI answers quote */
export type AboutContent = {
     meta: { title: string; description: string }
     breadcrumb: string
     title: string
     /** The definition: one sentence that says what tok-scan is */
     intro: string
     whatTitle: string
     whoTitle: string
     who: string[]
     factsTitle: string
     /** `{price}` = the cheapest plan per month */
     facts: { label: string; value: string }[]
     contactTitle: string
     contactBody: string
     cta: string
}

export type GuidesContent = {
     /** Breadcrumb: the home page */
     home: string
     about: AboutContent
     /** Under the title: who it's for */
     forWho: string
     /** The screenshot beside each guide's title: what it shows (screen readers, search engines) */
     visuals: Record<GuideId, string>
} & Record<GuideId, GuideContent>

export const guides: GuidesContent = {
     home: 'Home',
     forWho: 'For restaurants, cafés and bars in Phnom Penh, Siem Reap and all of Cambodia',
     visuals: {
          digitalMenu:
               "The tok-scan guest menu on a phone at table T03: the restaurant's name, opening hours, categories and Fish Amok with its photo, options and price in dollars and riel",
          restaurantPos:
               "The tok-scan POS: the menu with photos on the left, table T06's bill with service charge, VAT and the total in dollars and riel on the right",
          cashDrawer:
               'The tok-scan cash drawer: float, cash sales, change given, pay in and out, and what should be in the drawer, in dollars and in riel',
          kitchenDisplay:
               "The tok-scan kitchen display: new orders, preparing and ready to serve, each table's ticket with its dishes, the guests' notes and the time waited",
          staffShifts:
               "tok-scan Staff: each person's role and branch, who is on shift now, and what each role may do",
          khqrPayments:
               "Paying by KHQR on the guest's phone: the bill's ABA KHQR code, waiting for payment, confirmed by the bank",
          salesReports:
               "tok-scan Sales Reports: the last 7 days' net sales, total collected, orders and cancellations, by shift, with Export to Excel",
          multiOutlet:
               'Switching branch in tok-scan: one restaurant with three outlets — Riverside, BKK1 and Siem Reap — and all outlets for the reports',
          splitPayments:
               "Splitting a bill in tok-scan: half of table T05's bill added as a KHQR part, and what is left to pay",
     },
     digitalMenu: {
          meta: {
               title: 'Digital Menu for Restaurants in Cambodia | tok-scan',
               description:
                    'Make a digital menu for your restaurant in Cambodia: a QR code menu guests open on their phone, with photos and prices in Khmer, English and Chinese. Free trial.',
          },
          breadcrumb: 'Digital menu',
          eyebrow: 'Digital menu · Cambodia',
          title: 'Digital menu for restaurants in Cambodia',
          intro: 'Put your food menu online in minutes. Guests scan a QR code on the table, see photos and prices in Khmer, English or Chinese and order from their phone, then pay by cash, KHQR or card at the counter. No app to download, no menus to reprint.',
          primaryCta: 'Make my digital menu free',
          secondaryCta: 'See prices',
          what: {
               title: 'What is a digital menu?',
               body: [
                    'A digital menu (also called an online menu, e-menu or menu digital) is your restaurant’s food menu on a web page. Guests open it by scanning a QR code with their phone camera — no app needed.',
                    'With tok-scan, your digital menu is also how guests order: the order goes straight to your kitchen, and the bill adds itself up. You change prices, photos and sold-out dishes yourself, at any time.',
               ],
          },
          compare: {
               title: 'Digital menu vs paper menu',
               topic: '',
               ours: 'Digital menu (tok-scan)',
               theirs: 'Paper menu',
               rows: [
                    {
                         topic: 'Change a price',
                         ours: 'In seconds, on your phone',
                         theirs: 'Reprint every menu',
                    },
                    {
                         topic: 'Sold out',
                         ours: 'Hidden at once — guests can’t order it',
                         theirs: 'Staff must tell each table',
                    },
                    {
                         topic: 'Languages',
                         ours: 'Khmer, English and Chinese',
                         theirs: 'One or two, fixed',
                    },
                    {
                         topic: 'Food photos',
                         ours: 'Every dish, any time',
                         theirs: 'Costly to print',
                    },
                    {
                         topic: 'Ordering',
                         ours: 'Guests order from the table',
                         theirs: 'Wait for a waiter',
                    },
                    {
                         topic: 'Hygiene',
                         ours: 'Nothing to touch or clean',
                         theirs: 'Passed from hand to hand',
                    },
               ],
          },
          features: {
               title: 'Everything your digital food menu needs',
               items: [
                    {
                         title: 'Photos and descriptions',
                         body: 'Show every dish with a photo, a short description, options like size or spice level, and allergy notes.',
                    },
                    {
                         title: 'Khmer, English and Chinese',
                         body: 'Guests read the menu in their language. Prices in US dollars, with Riel shown too if you like.',
                    },
                    {
                         title: 'A QR code for every table',
                         body: 'Print one QR code per table. Each order arrives with its table number — no mix-ups.',
                    },
                    {
                         title: 'Breakfast, lunch and dinner',
                         body: 'Make several menus that switch by the clock, or give a table (VIP, terrace) its own menu.',
                    },
                    {
                         title: 'Sold out in one tap',
                         body: 'Mark a dish sold out and it disappears from the menu instantly. Turn it back on just as fast.',
                    },
                    {
                         title: 'Orders and payment',
                         body: 'Guests order from the table and orders go straight to the kitchen screen. They pay by cash, KHQR or card at the counter.',
                    },
               ],
          },
          steps: {
               title: 'How to make a digital menu in 3 steps',
               items: [
                    {
                         title: 'Add your dishes',
                         body: 'Type your categories and dishes, add photos and prices. Translations into Khmer and Chinese are optional.',
                    },
                    {
                         title: 'Print your QR codes',
                         body: 'tok-scan makes one QR code per table, ready to print and put on table stands.',
                    },
                    {
                         title: 'Guests scan and order',
                         body: 'Guests scan with their phone camera and order. You see every order live, and they pay at the counter.',
                    },
               ],
          },
          price: {
               title: 'How much does a digital menu cost?',
               body: 'Plans start at {price} per month, with a 14-day free trial and no card needed. No setup fee: you can set up your digital menu yourself in an afternoon.',
          },
          faq: {
               title: 'Digital menu questions',
               items: [
                    {
                         q: 'Do guests need to download an app?',
                         a: 'No. Guests scan the QR code with their phone camera and the digital menu opens in their browser, on any iPhone or Android phone.',
                    },
                    {
                         q: 'Is a QR menu the same as a digital menu?',
                         a: 'Yes. A QR menu is a digital menu guests open by scanning a QR code. With tok-scan they can also order from it.',
                    },
                    {
                         q: 'Can my digital menu be in Khmer?',
                         a: 'Yes. Every dish can have its name and description in Khmer, English and Chinese, and guests choose their language.',
                    },
                    {
                         q: 'How much does a digital menu cost in Cambodia?',
                         a: 'tok-scan plans start at {price} per month, after a 14-day free trial. There is no setup fee.',
                    },
                    {
                         q: 'Can I change prices or hide a dish myself?',
                         a: 'Yes. Change a price, a photo or mark a dish sold out from your phone or computer — guests see it straight away.',
                    },
                    {
                         q: 'Does it work for cafés, bars and food courts?',
                         a: 'Yes. tok-scan works for restaurants, cafés, bars and food stalls of any size, from one branch to many.',
                    },
               ],
          },
          final: {
               title: 'Make your digital menu today',
               body: 'Start free for 14 days. Your first QR codes can be on the tables tonight.',
               cta: 'Start my free trial',
          },
     },
     restaurantPos: {
          meta: {
               title: 'Restaurant POS System in Cambodia | tok-scan',
               description:
                    'Restaurant POS for Cambodia in your browser: takeaway and dine-in sales, QR ordering, kitchen display, cash, KHQR and card, split bills, receipts. Free trial.',
          },
          breadcrumb: 'Restaurant POS',
          eyebrow: 'Restaurant POS · Cambodia',
          title: 'Restaurant POS system for Cambodia',
          intro: 'Take orders at the counter, send them to the kitchen and get paid by cash, KHQR or card, on the phones, tablets and laptops you already have. With a QR menu on every table, guests can order too.',
          primaryCta: 'Try the POS free',
          secondaryCta: 'See prices',
          what: {
               title: 'What is a restaurant POS?',
               body: [
                    'A POS (point of sale) is where your restaurant takes orders and payments. Older POS systems need a special terminal, a cash register and a technician to set them up.',
                    'tok-scan is a cloud POS: it runs in the browser on any device. Staff ring up takeaway and dine-in orders at the counter, guests can order from the QR menu on their table, and every order reaches the same kitchen screen and the same bill.',
               ],
          },
          compare: {
               title: 'tok-scan vs a traditional POS',
               topic: '',
               ours: 'tok-scan (cloud POS)',
               theirs: 'Traditional POS terminal',
               rows: [
                    {
                         topic: 'Hardware',
                         ours: 'Any phone, tablet or laptop',
                         theirs: 'A special terminal to buy',
                    },
                    {
                         topic: 'Setup',
                         ours: 'Yourself, in an afternoon',
                         theirs: 'A technician visit',
                    },
                    {
                         topic: 'Guest ordering',
                         ours: 'A QR menu on every table',
                         theirs: 'A waiter takes every order',
                    },
                    {
                         topic: 'Payments',
                         ours: 'Cash, KHQR and card, split as guests like',
                         theirs: 'Often cash and card only',
                    },
                    {
                         topic: 'Dollars and riel',
                         ours: 'Change shown in both',
                         theirs: 'Worked out by hand',
                    },
                    {
                         topic: 'Reports',
                         ours: 'Live, from anywhere, export to Excel',
                         theirs: 'Printed at the till',
                    },
               ],
          },
          features: {
               title: 'Everything your counter needs',
               items: [
                    {
                         title: 'Counter sales',
                         body: 'Ring up takeaway or dine-in orders in a few taps, name the guest, add notes and send them to the kitchen.',
                    },
                    {
                         title: 'Tables or counter service',
                         body: 'Give each table its own QR code, or run counter service without tables. Move a table, or add orders to a bill that is still open.',
                    },
                    {
                         title: 'Kitchen display',
                         body: 'Orders appear on the kitchen screen at once, with their notes. No kitchen screen? Counter orders count as served straight away.',
                    },
                    {
                         title: 'Payments and split bills',
                         body: 'Cash, KHQR or card. Split a bill equally or pay it in parts with different methods. Discounts and refunds are recorded with a reason.',
                    },
                    {
                         title: 'Receipts and invoices',
                         body: 'Print 80 mm receipts and invoices from the browser to the printer you already have.',
                    },
                    {
                         title: 'Staff and cash drawer',
                         body: 'Each staff member signs in with a 4-digit PIN. Cashiers open their own cash drawer in dollars and riel and get an end-of-shift report.',
                    },
               ],
          },
          steps: {
               title: 'Start selling in 3 steps',
               items: [
                    {
                         title: 'Add your menu',
                         body: 'Type your categories, dishes and prices. Photos and translations can come later.',
                    },
                    {
                         title: 'Add your staff',
                         body: 'Give each person a role (manager, cashier, waiter or kitchen) and a 4-digit PIN.',
                    },
                    {
                         title: 'Open the POS',
                         body: 'Sign in on the counter device, open your cash drawer and take the first order.',
                    },
               ],
          },
          price: {
               title: 'How much does a restaurant POS cost?',
               body: 'Plans start at {price} per month, with the POS, QR menu, kitchen display and billing included. No terminal to buy and no setup fee: start with a 14-day free trial, no card needed.',
          },
          faq: {
               title: 'Restaurant POS questions',
               items: [
                    {
                         q: 'Do I need to buy POS hardware?',
                         a: 'No. tok-scan runs in the browser on any phone, tablet or laptop, and receipts print to the printer you already have.',
                    },
                    {
                         q: 'Does it work for takeaway and counter service?',
                         a: 'Yes. Take takeaway or dine-in orders at the counter, with or without tables, and with or without a kitchen screen.',
                    },
                    {
                         q: 'Which payments can I take?',
                         a: 'Cash in US dollars or riel, KHQR and card. A bill can be split equally or paid in parts with different methods.',
                    },
                    {
                         q: 'Can I see what each cashier sold?',
                         a: 'Yes. Every payment names who took it. Each person gets an end-of-shift report, and Sales Reports show the money taken per person, with an Excel export.',
                    },
                    {
                         q: 'Does it work in Khmer?',
                         a: 'Yes. tok-scan works in Khmer, English and Chinese, and your menu can be in all three.',
                    },
                    {
                         q: 'How much does a restaurant POS cost in Cambodia?',
                         a: 'tok-scan plans start at {price} per month, after a 14-day free trial. There is no setup fee and no hardware to buy.',
                    },
               ],
          },
          final: {
               title: 'Start selling with tok-scan today',
               body: 'Free for 14 days. Set up your menu and staff this afternoon and take your first order tonight.',
               cta: 'Start my free trial',
          },
     },
     cashDrawer: {
          meta: {
               title: 'Restaurant Cash Drawer in USD & Riel | tok-scan',
               description:
                    'Restaurant cash drawer in US dollars and riel: a drawer per cashier, count by notes, over or short per currency, pay ins and outs, shift handover. Free trial.',
          },
          breadcrumb: 'Cash drawer',
          eyebrow: 'Cash drawer · USD & riel',
          title: 'Cash drawer in US dollars and riel for restaurants',
          intro: 'Know exactly how much cash should be in the drawer, in dollars and in riel, each on its own. Every cashier has their own drawer, counts it at the end of the shift, and hands it to the next person in one tap.',
          primaryCta: 'Try it free',
          secondaryCta: 'See prices',
          what: {
               title: 'How does the tok-scan cash drawer work?',
               body: [
                    'When a cashier starts, they open their drawer with the cash already in it (the float), in dollars and riel. Every cash payment, the change given back, pay ins, pay outs and cash refunds update what the drawer should hold.',
                    'At the end of the shift they count the notes. tok-scan compares the count with what should be there, dollars with dollars and riel with riel, never mixed at a rate, and shows Even, Over or Short. A difference needs a note, so you always know why.',
               ],
          },
          compare: {
               title: 'tok-scan vs a notebook and calculator',
               topic: '',
               ours: 'tok-scan cash drawer',
               theirs: 'Notebook and calculator',
               rows: [
                    {
                         topic: 'Expected cash',
                         ours: 'Worked out live from every sale',
                         theirs: 'Added up by hand at night',
                    },
                    {
                         topic: 'Dollars and riel',
                         ours: 'Counted each on its own',
                         theirs: 'Mixed at a rough rate',
                    },
                    {
                         topic: 'Change given',
                         ours: 'Recorded with each payment',
                         theirs: 'Not recorded',
                    },
                    {
                         topic: 'Who held the cash',
                         ours: 'A drawer per cashier',
                         theirs: 'One drawer, many hands',
                    },
                    {
                         topic: 'Shift change',
                         ours: 'Handover in one tap, both counts kept',
                         theirs: 'Counted again, or not at all',
                    },
                    {
                         topic: 'Over or short',
                         ours: 'Shown at once, with a reason',
                         theirs: 'Found days later',
                    },
               ],
          },
          features: {
               title: 'Everything your cash-up needs',
               items: [
                    {
                         title: 'A drawer per cashier',
                         body: 'Each cashier opens, works and closes their own drawer. Only their cash goes in it, so closing it is their cash-up.',
                    },
                    {
                         title: 'Count by notes',
                         body: 'Type how many of each dollar and riel note you have and the total adds itself up, or type the totals straight in.',
                    },
                    {
                         title: 'Change in dollars and riel',
                         body: 'When a guest pays in riel and gets dollars back, or the other way round, the drawer knows exactly what went in and out.',
                    },
                    {
                         title: 'Pay ins and pay outs',
                         body: 'Record cash put in (more change) or taken out (ice, a supplier) with a reason. Never more out than the drawer holds.',
                    },
                    {
                         title: 'Handover between shifts',
                         body: 'The next cashier taps Continue, checks the cash (already filled in) and can add their own. The first drawer closes, theirs opens, and both are recorded.',
                    },
                    {
                         title: 'Reports for the owner',
                         body: 'Every drawer with its float, cash sales, pay ins and outs, count and difference, in Sales Reports, from anywhere.',
                    },
               ],
          },
          steps: {
               title: 'Your first cash-up in 3 steps',
               items: [
                    {
                         title: 'Open the drawer',
                         body: 'Enter the cash in the drawer when you start, in dollars and riel.',
                    },
                    {
                         title: 'Take payments',
                         body: 'Cash payments, change, refunds, pay ins and pay outs are added up for you.',
                    },
                    {
                         title: 'Count and close',
                         body: 'Count the notes at the end of the shift, see Even, Over or Short, and close, or hand over to the next cashier.',
                    },
               ],
          },
          price: {
               title: 'How much does it cost?',
               body: 'Plans start at {price} per month, with the cash drawer, POS, QR menu and kitchen display included. Try it free for 14 days, no card needed.',
          },
          faq: {
               title: 'Cash drawer questions',
               items: [
                    {
                         q: 'Can I count dollars and riel separately?',
                         a: 'Yes. tok-scan keeps dollars and riel apart: the float, the expected cash, the count and the difference are each in their own currency, never converted at a rate.',
                    },
                    {
                         q: 'Can each cashier have their own drawer?',
                         a: 'Yes. Every cashier opens and closes their own drawer and sees only their own sales. The owner and managers see every drawer.',
                    },
                    {
                         q: 'What if a cashier leaves without closing their drawer?',
                         a: 'The owner or a manager can count and close it, or the next cashier can continue it: their count closes the first drawer and opens theirs with the same cash.',
                    },
                    {
                         q: 'What happens when the cash is over or short?',
                         a: 'tok-scan shows Over or Short with the amount, per currency, and asks for a note. The difference stays on the drawer, in the history and in Sales Reports.',
                    },
                    {
                         q: 'Can I record cash taken out for expenses?',
                         a: 'Yes. A pay out with a reason (ice, gas, a supplier) comes off what the drawer should hold. Pay ins work the same way.',
                    },
                    {
                         q: 'Do I need a cash register?',
                         a: 'No. Any drawer or cash box works: tok-scan keeps the count on your phone, tablet or laptop.',
                    },
               ],
          },
          final: {
               title: 'Close every shift to the cent and the riel',
               body: 'Free for 14 days. Open your first drawer today.',
               cta: 'Start my free trial',
          },
     },
     kitchenDisplay: {
          meta: {
               title: 'Kitchen Display System for Restaurants in Cambodia',
               description:
                    'Kitchen display for restaurants in Cambodia: orders in seconds with notes, a timer that turns red when late, and a sound on every new order. Any tablet works.',
          },
          breadcrumb: 'Kitchen display',
          eyebrow: 'Kitchen display · Cambodia',
          title: 'Kitchen display system for restaurants in Cambodia',
          intro: 'Replace paper tickets with a screen in the kitchen. Every order from the QR menu, the waiters or the counter appears in seconds, with its notes, and a timer shows which table has waited too long.',
          primaryCta: 'Try it free',
          secondaryCta: 'See prices',
          what: {
               title: 'What is a kitchen display system?',
               body: [
                    'A kitchen display system (KDS) is a screen in the kitchen that shows every order instead of paper tickets. Cooks see what to make, in what order, and what is late.',
                    'With tok-scan, the kitchen display runs in the browser on any tablet, phone or laptop. Orders arrive from the QR menu on the tables, from waiters and from the POS at the counter, all on the same screen.',
               ],
          },
          compare: {
               title: 'Kitchen display vs paper tickets',
               topic: '',
               ours: 'tok-scan kitchen display',
               theirs: 'Paper tickets',
               rows: [
                    {
                         topic: 'New order',
                         ours: 'On screen in seconds, with a sound',
                         theirs: 'Walked to the kitchen by a waiter',
                    },
                    {
                         topic: 'Notes and choices',
                         ours: 'Highlighted on every ticket',
                         theirs: 'Hard to read, easy to miss',
                    },
                    {
                         topic: 'Late orders',
                         ours: 'Timer turns red after 15 minutes',
                         theirs: 'Nobody knows until the guest asks',
                    },
                    {
                         topic: 'Lost tickets',
                         ours: 'Never: every order stays on screen',
                         theirs: 'Lost, wet or torn',
                    },
                    {
                         topic: 'Ready to serve',
                         ours: 'One tap tells the floor staff',
                         theirs: 'Shouting across the kitchen',
                    },
                    {
                         topic: 'Hardware',
                         ours: 'Any tablet you already have',
                         theirs: 'A ticket printer and paper',
                    },
               ],
          },
          features: {
               title: 'Everything your kitchen needs',
               items: [
                    {
                         title: 'Three clear columns',
                         body: 'New orders, Preparing and Ready to serve. Each ticket moves across with one tap: accept, mark ready, served.',
                    },
                    {
                         title: 'Table first',
                         body: 'The table number is the biggest text on the ticket, with the order number, item count and where it came from (QR or waiter). Takeaway and dine-in are marked.',
                    },
                    {
                         title: 'Notes and choices',
                         body: 'Every dish shows its options, and notes like "no chilli" are highlighted so the kitchen never misses them.',
                    },
                    {
                         title: 'Timer and late alerts',
                         body: 'Each ticket shows how long it has waited. After 15 minutes it turns red and says OVERDUE.',
                    },
                    {
                         title: 'Sound on new orders',
                         body: 'New tickets chime and pulse, so the kitchen hears them even when busy. Cooks can tick off dishes as they go.',
                    },
                    {
                         title: 'Works on any screen',
                         body: 'A wall tablet, a phone or a laptop. On phones and portrait tablets, swipe between the columns.',
                    },
               ],
          },
          steps: {
               title: 'Start in 3 steps',
               items: [
                    {
                         title: 'Add your menu',
                         body: 'Type your dishes and their options. The kitchen display is part of tok-scan, nothing extra to install.',
                    },
                    {
                         title: 'Open it in the kitchen',
                         body: 'Sign in on the kitchen tablet with a kitchen staff PIN and open the kitchen display.',
                    },
                    {
                         title: 'Take orders',
                         body: 'Orders from the QR menu, waiters and the counter appear on the screen at once.',
                    },
               ],
          },
          price: {
               title: 'How much does a kitchen display cost?',
               body: 'The kitchen display is included in tok-scan, with plans from {price} per month together with the QR menu, POS and billing. Use a tablet you already have. Try it free for 14 days.',
          },
          faq: {
               title: 'Kitchen display questions',
               items: [
                    {
                         q: 'Do I need a special kitchen screen?',
                         a: 'No. Any tablet, phone or laptop with a browser works. Many restaurants use a cheap Android tablet on the wall.',
                    },
                    {
                         q: 'Where do the orders come from?',
                         a: 'From the QR menu on the tables, from waiters taking orders, and from the POS at the counter. All of them appear on the same kitchen screen.',
                    },
                    {
                         q: 'How does the kitchen know an order is late?',
                         a: 'Every ticket has a timer. After 15 minutes it turns red and shows OVERDUE, so the kitchen sees which table to cook for first.',
                    },
                    {
                         q: 'Can the kitchen reject an order?',
                         a: 'Yes. If a dish is not available, the kitchen can reject the order, which cancels it, and staff can tell the guest.',
                    },
                    {
                         q: "What if we don't want a kitchen screen?",
                         a: 'You can turn the kitchen display off for a branch. Counter orders then count as served straight away, which suits cafés and counter service.',
                    },
                    {
                         q: 'Does it work in Khmer?',
                         a: 'Yes. tok-scan works in Khmer, English and Chinese, and dish names show in the language you entered.',
                    },
               ],
          },
          final: {
               title: 'No more lost tickets',
               body: 'Free for 14 days. Put a tablet in the kitchen today.',
               cta: 'Start my free trial',
          },
     },
     staffShifts: {
          meta: {
               title: 'Restaurant Staff Management & Shifts in Cambodia | tok-scan',
               description:
                    'Restaurant staff management in Cambodia: roles, 4-digit PIN sign-in, clock in and out, breaks, and an end-of-shift report with every payment each person took.',
          },
          breadcrumb: 'Staff & shifts',
          eyebrow: 'Staff & shifts · Cambodia',
          title: 'Staff management and shifts for restaurants',
          intro: "Give every staff member a role and a 4-digit PIN. They sign in on the restaurant's tablets, clock in and out, and close their shift with a report. You see who did what, and who took which payment.",
          primaryCta: 'Try it free',
          secondaryCta: 'See prices',
          what: {
               title: 'How does staff management work in tok-scan?',
               body: [
                    'The owner adds each staff member with a name, a role (manager, cashier, waiter or kitchen), a branch, a work shift and a 4-digit PIN. Staff need no email and no password.',
                    "On the restaurant's devices, staff sign in with their PIN. Their role decides what they can do, and every order step and payment is saved under their name. At the end of the shift, each person closes their shift and gets a report.",
               ],
          },
          compare: {
               title: 'tok-scan vs a shared login and a notebook',
               topic: '',
               ours: 'tok-scan staff & shifts',
               theirs: 'Shared login and notebook',
               rows: [
                    {
                         topic: 'Signing in',
                         ours: 'Each person with their own PIN',
                         theirs: 'One password everyone knows',
                    },
                    {
                         topic: 'Who can do what',
                         ours: 'Set by role: cashier, waiter, kitchen, manager',
                         theirs: 'Everyone can do everything',
                    },
                    {
                         topic: 'Working hours',
                         ours: 'Clock in, breaks, clock out recorded',
                         theirs: 'Written by hand, if at all',
                    },
                    {
                         topic: 'Who took the money',
                         ours: 'Every payment names who took it',
                         theirs: 'Nobody knows',
                    },
                    {
                         topic: 'End of shift',
                         ours: 'A report with sales and payments',
                         theirs: 'Counted together at night',
                    },
                    {
                         topic: 'For the owner',
                         ours: 'Every shift in Sales Reports, with Excel',
                         theirs: 'Ask each person',
                    },
               ],
          },
          features: {
               title: 'Everything you need to manage your team',
               items: [
                    {
                         title: 'Roles and permissions',
                         body: 'Manager, cashier, waiter and kitchen roles. A cashier can take payments and small discounts; refunds and bigger discounts need a manager.',
                    },
                    {
                         title: '4-digit PIN sign-in',
                         body: "The owner puts a tablet or PC in staff mode. Staff sign in with their PIN, only on their own branch's devices.",
                    },
                    {
                         title: 'Clock in, breaks, clock out',
                         body: 'Each person clocks in and out and starts or ends a break. With Auto on, their time follows their shift with no clicking.',
                    },
                    {
                         title: 'My shift',
                         body: 'Staff see their own shift: hours, the orders they served, and every payment they took, by cash, KHQR or card.',
                    },
                    {
                         title: 'End-of-shift report',
                         body: 'Closing a shift saves a report with hours, breaks, orders and the money taken, which the owner can view and print.',
                    },
                    {
                         title: 'Reports for the owner',
                         body: 'Sales Reports show every staff shift, sales by staff and every payment each person took, with an Excel export.',
                    },
               ],
          },
          steps: {
               title: 'Set up your team in 3 steps',
               items: [
                    {
                         title: 'Add your staff',
                         body: 'Name, role, branch, work shift and a 4-digit PIN for each person.',
                    },
                    {
                         title: 'Turn on staff mode',
                         body: 'On the counter tablet or the kitchen screen, the owner turns on staff mode once.',
                    },
                    {
                         title: 'Staff sign in',
                         body: 'Each person signs in with their PIN, works their shift, and closes it with a report.',
                    },
               ],
          },
          price: {
               title: 'How much does it cost?',
               body: 'Staff management is included in tok-scan, with plans from {price} per month together with the QR menu, POS, kitchen display and billing. Try it free for 14 days.',
          },
          faq: {
               title: 'Staff and shift questions',
               items: [
                    {
                         q: 'Do my staff need an email address?',
                         a: "No. Each staff member only has a 4-digit PIN. They sign in on the restaurant's devices; only the owner signs in with an email.",
                    },
                    {
                         q: 'Can a cashier give refunds?',
                         a: 'No. Cashiers can take payments and give discounts up to 10%. Refunds, bigger discounts and cancelling a paid order need a manager or the owner.',
                    },
                    {
                         q: 'How are working hours recorded?',
                         a: 'Staff clock in and out on the device, and start or end their breaks. With Auto on, the first sign-in of a shift starts it and it ends with the shift.',
                    },
                    {
                         q: 'Can I see what each cashier took?',
                         a: 'Yes. Every payment names who took it. The end-of-shift report and Sales Reports show the money each person took, payment by payment.',
                    },
                    {
                         q: 'Can a staff PIN be used at another branch?',
                         a: 'No. A PIN signs in only on the devices of the branch the person works at.',
                    },
                    {
                         q: 'Can I export staff shifts to Excel?',
                         a: 'Yes. The Sales Reports export has sheets for staff shifts, the money collected by staff and every payment by staff.',
                    },
               ],
          },
          final: {
               title: 'Know who did what, every shift',
               body: 'Free for 14 days. Add your team this afternoon.',
               cta: 'Start my free trial',
          },
     },
     khqrPayments: {
          meta: {
               title: 'KHQR Payments for Restaurants in Cambodia | ABA PayWay | tok-scan',
               description:
                    'Let guests pay their restaurant bill with ABA Mobile or any KHQR bank app, straight into your own ABA account. KHQR at the counter, card and cash too. Free trial.',
          },
          breadcrumb: 'KHQR payments',
          eyebrow: 'KHQR, card & cash · Cambodia',
          title: 'KHQR payments for restaurants in Cambodia',
          intro: 'Guests pay their bill from their phone with ABA Mobile or any KHQR bank app, and the money goes straight to your own ABA account. At the counter the cashier shows the same KHQR on the POS and the customer display, and takes card and cash too.',
          primaryCta: 'Try it free',
          secondaryCta: 'See prices',
          what: {
               title: 'How do KHQR payments work in tok-scan?',
               body: [
                    'You connect your own ABA PayWay merchant account once, in Settings → Payments. On their bill, the guest taps ABA KHQR: a QR for the exact amount opens on their phone. They pay in their bank app and tok-scan confirms it with ABA automatically. The bill is paid and the receipt appears, with no staff needed.',
                    'At the counter, the cashier taps Charge, then KHQR: the QR shows on the POS and on the customer display facing the guest. Card and cash are recorded the same way, and a bill can be paid in parts by different methods. You choose which methods guests see on the menu and which the cashier can take on the POS.',
               ],
          },
          compare: {
               title: 'tok-scan vs a printed QR stand',
               topic: '',
               ours: 'tok-scan KHQR',
               theirs: 'Printed QR stand',
               rows: [
                    {
                         topic: 'Amount',
                         ours: 'The exact bill, filled in',
                         theirs: 'Typed by the guest',
                    },
                    {
                         topic: 'Checking the payment',
                         ours: 'Confirmed by ABA automatically',
                         theirs: 'Staff look at the guest’s phone',
                    },
                    {
                         topic: 'Bill and receipt',
                         ours: 'Marked paid, receipt on the phone',
                         theirs: 'Marked paid by hand',
                    },
                    {
                         topic: 'Paying twice',
                         ours: 'A paid bill can’t be paid again',
                         theirs: 'Easy to pay twice or not at all',
                    },
                    {
                         topic: 'Where the money goes',
                         ours: 'Straight to your ABA account',
                         theirs: 'Straight to your account',
                    },
                    {
                         topic: 'Reports',
                         ours: 'Every payment by method, staff and shift',
                         theirs: 'Bank statement only',
                    },
               ],
          },
          features: {
               title: 'Everything your payments need',
               items: [
                    {
                         title: 'Guests pay from their phone',
                         body: 'ABA Mobile opens straight from the bill on a phone, or the guest scans the QR with any KHQR bank app. tok-scan confirms it with ABA, no screenshot needed.',
                    },
                    {
                         title: 'KHQR at the counter',
                         body: 'The cashier shows the QR on the POS and on the customer display. It survives a reload, and the display says Thank you once the bank confirms.',
                    },
                    {
                         title: 'Card and cash too',
                         body: 'Record card and cash at the counter, with change in dollars and riel. Each payment goes to the cashier who took it and their cash drawer.',
                    },
                    {
                         title: 'Choose where each method is offered',
                         body: 'For example, no cash from the guest menu but cash at the counter. Each method has its own switch for the guest menu and the POS.',
                    },
                    {
                         title: 'Pay before the kitchen',
                         body: 'Per branch, QR orders can be paid first: the kitchen gets the order only once it is paid. Good for food courts and busy counters.',
                    },
                    {
                         title: 'Never paid twice',
                         body: 'A bill already paid can’t be charged again. While a guest is paying on their phone, the POS warns the cashier to wait.',
                    },
               ],
          },
          steps: {
               title: 'Take your first KHQR payment in 3 steps',
               items: [
                    {
                         title: 'Connect ABA PayWay',
                         body: 'Enter the merchant ID and API key ABA gave you, then tap Test connection.',
                    },
                    {
                         title: 'Choose your methods',
                         body: 'Switch KHQR, card and cash on or off, for the guest menu and the POS.',
                    },
                    {
                         title: 'Get paid',
                         body: 'Guests pay from their bill, or the cashier shows the QR at the counter. Every payment lands in your reports.',
                    },
               ],
          },
          price: {
               title: 'How much does it cost?',
               body: 'Plans start at {price} per month, with KHQR, card and cash included. tok-scan takes no commission: guests pay you directly. Try it free for 14 days, no card needed.',
          },
          faq: {
               title: 'KHQR payment questions',
               items: [
                    {
                         q: 'Do I need an ABA account?',
                         a: 'For guests to pay from their phone, and for the QR at the counter, you need your own ABA PayWay merchant account. Without it you can still record KHQR, card and cash taken at the counter.',
                    },
                    {
                         q: 'Does tok-scan take a commission on payments?',
                         a: 'No. The money goes straight from the guest’s bank to your ABA account. tok-scan only bills its monthly subscription.',
                    },
                    {
                         q: 'Can guests pay with banks other than ABA?',
                         a: 'Yes. The QR is a KHQR code, so guests can scan it with any banking app in Cambodia that supports KHQR. On a phone with ABA Mobile it opens directly.',
                    },
                    {
                         q: 'What if a guest pays twice?',
                         a: 'tok-scan won’t let a paid bill be charged again. If a bank still sends a second payment, it is marked as a duplicate so you can refund it in ABA.',
                    },
                    {
                         q: 'Can I stop guests choosing cash on the menu?',
                         a: 'Yes. Each method has two switches, Guest menu and POS: for example cash off on the menu but on at the counter.',
                    },
                    {
                         q: 'Are prices shown in riel too?',
                         a: 'Yes. Bills and the POS show the riel amount at your branch’s exchange rate, which you can update in Settings whenever it moves.',
                    },
               ],
          },
          final: {
               title: 'Get paid by KHQR, card and cash, without the guesswork',
               body: 'Free for 14 days. Connect ABA PayWay in minutes.',
               cta: 'Start my free trial',
          },
     },
     salesReports: {
          meta: {
               title: 'Restaurant Sales Reports & Excel Export in Cambodia | tok-scan',
               description:
                    'Restaurant sales reports by business day and shift: payment methods, best sellers, sales by staff, cash drawers and a journal for your accountant. Export to Excel. Free trial.',
          },
          breadcrumb: 'Sales reports',
          eyebrow: 'Sales reports & Excel · Cambodia',
          title: 'Sales reports and Excel export for restaurants',
          intro: 'See what you sold, how it was paid and who took it, for any days and any branch. Then export it all to Excel, with a preview that shows each sheet exactly as it will be in the file.',
          primaryCta: 'Try it free',
          secondaryCta: 'See prices',
          what: {
               title: 'How do sales reports work in tok-scan?',
               body: [
                    'Every order, payment, discount, refund and cash drawer is saved as it happens, so the reports are always up to date. Pick the business days and one branch or all of them; a business day follows your shifts, so a night shift after midnight still counts for the day it started.',
                    'Sales Reports has a tab for each question: Summary, Transactions, By staff, By item, Journal and Cash drawers. Export to Excel puts the sheets you choose in one file, from the summary by shift to the journal for your accountant.',
               ],
          },
          compare: {
               title: 'tok-scan vs adding it up by hand',
               topic: '',
               ours: 'tok-scan Sales Reports',
               theirs: 'Notebook and spreadsheet',
               rows: [
                    {
                         topic: 'When it’s ready',
                         ours: 'Live, as you sell',
                         theirs: 'After closing, if there’s time',
                    },
                    {
                         topic: 'Shifts after midnight',
                         ours: 'Counted on the right business day',
                         theirs: 'Split across two dates',
                    },
                    {
                         topic: 'Payment methods',
                         ours: 'KHQR, card and cash, each on its own',
                         theirs: 'One total',
                    },
                    {
                         topic: 'Who sold and who took the money',
                         ours: 'Per staff member',
                         theirs: 'Not known',
                    },
                    {
                         topic: 'Every branch',
                         ours: 'One branch or all together',
                         theirs: 'A file per branch',
                    },
                    {
                         topic: 'For the accountant',
                         ours: 'Excel file and journal with account codes',
                         theirs: 'Typed in again',
                    },
               ],
          },
          features: {
               title: 'Everything your numbers need',
               items: [
                    {
                         title: 'Summary by day and shift',
                         body: 'Gross sales, discounts, refunds, net sales, service charge, VAT and total collected, for each business day and shift. Cancelled orders kept apart.',
                    },
                    {
                         title: 'Payment methods',
                         body: 'How much came in by KHQR, card and cash, with split payments counted part by part.',
                    },
                    {
                         title: 'Best sellers and item sales',
                         body: 'What sold, how many and for how much, so you know what to keep, push or take off the menu.',
                    },
                    {
                         title: 'Sales by staff',
                         body: 'The orders each person served, the money each cashier collected, and every payment they took, shift by shift.',
                    },
                    {
                         title: 'Cash drawers and journal',
                         body: 'Each drawer with its count and over or short, and a journal with account codes your accountant can use straight away.',
                    },
                    {
                         title: 'Export to Excel',
                         body: 'Choose the days, branch, shifts and sheets. The preview shows each sheet exactly as it will be in the file; your choices are kept for next time.',
                    },
               ],
          },
          steps: {
               title: 'Your first report in 3 steps',
               items: [
                    {
                         title: 'Sell as usual',
                         body: 'Orders and payments from the POS and the QR menu are recorded for you.',
                    },
                    {
                         title: 'Pick the days',
                         body: 'Choose the business days, one branch or all, and the tab you need.',
                    },
                    {
                         title: 'Export',
                         body: 'Tap Export to Excel, check the preview and download the file.',
                    },
               ],
          },
          price: {
               title: 'How much does it cost?',
               body: 'Plans start at {price} per month. Sales reports and Excel export are in the Growth plan and up. Try it free for 14 days, no card needed.',
          },
          faq: {
               title: 'Sales report questions',
               items: [
                    {
                         q: 'Can I see reports for all my branches together?',
                         a: 'Yes. Every report can show one branch or all of them, and the Excel file can too.',
                    },
                    {
                         q: 'What happens with a shift that ends after midnight?',
                         a: 'tok-scan counts sales by business day, which follows your shifts. A night shift from 6 pm to 2 am counts for the day it started.',
                    },
                    {
                         q: 'What is in the Excel file?',
                         a: 'The sheets you choose: summary by shift, payment methods, item sales, order list, orders served by staff, money collected by staff, payments by staff, staff shifts and the journal.',
                    },
                    {
                         q: 'Can my accountant use it?',
                         a: 'Yes. The journal lists sales, service charge and VAT with account codes, and the Excel file opens in Excel, Google Sheets and Numbers.',
                    },
                    {
                         q: 'Can I check sales from my phone?',
                         a: 'Yes. Reports work in the browser on any phone, tablet or laptop, from anywhere.',
                    },
                    {
                         q: 'Can staff see the reports?',
                         a: 'Only the owner and the staff you allow. A cashier sees their own shift report, not the whole restaurant’s sales.',
                    },
               ],
          },
          final: {
               title: 'Know your numbers every day',
               body: 'Free for 14 days. Your first report is ready after your first sale.',
               cta: 'Start my free trial',
          },
     },
     multiOutlet: {
          meta: {
               title: 'Multi-Outlet Restaurant Software for Chains in Cambodia | tok-scan',
               description:
                    'Run every branch from one login: one shared menu, staff with a role at their branch, cash drawers per cashier, and sales reports for one branch or all. Free trial.',
          },
          breadcrumb: 'Multi-outlet',
          eyebrow: 'Multi-outlet · For chains',
          title: 'One system for every branch of your restaurant',
          intro: 'Open a second branch without starting again. One organization holds your menu, staff and reports; each branch keeps its own tables, staff, cash drawers and settings. Switch branch from the sidebar.',
          primaryCta: 'Try it free',
          secondaryCta: 'See prices',
          what: {
               title: 'How does multi-outlet work in tok-scan?',
               body: [
                    'Your restaurant is one organization with one or more outlets (branches). The menu is shared by the whole group, so a new dish or price is added once. Each outlet has its own address, tables and QR codes, opening hours, shifts and exchange rate.',
                    'Staff are added with a role at their branch, so a cashier in one branch never sees another branch’s sales. The owner switches branch from the sidebar, and every report can show one branch or the whole group.',
               ],
          },
          compare: {
               title: 'tok-scan vs a separate system per branch',
               topic: '',
               ours: 'tok-scan multi-outlet',
               theirs: 'A system per branch',
               rows: [
                    {
                         topic: 'Logins',
                         ours: 'One login for every branch',
                         theirs: 'A login per branch',
                    },
                    {
                         topic: 'Menu',
                         ours: 'One shared menu',
                         theirs: 'Copied and kept in sync by hand',
                    },
                    {
                         topic: 'Staff',
                         ours: 'A role at their own branch',
                         theirs: 'Set up again in each system',
                    },
                    {
                         topic: 'Cash',
                         ours: 'A drawer per cashier, per branch',
                         theirs: 'Different in every branch',
                    },
                    {
                         topic: 'Reports',
                         ours: 'One branch or the whole group',
                         theirs: 'Added up from several files',
                    },
                    {
                         topic: 'New branch',
                         ours: 'Added in minutes',
                         theirs: 'A new setup from scratch',
                    },
               ],
          },
          features: {
               title: 'Everything a group of restaurants needs',
               items: [
                    {
                         title: 'One shared menu',
                         body: 'Dishes, photos, options and prices in Khmer, English and Chinese, kept once for every branch.',
                    },
                    {
                         title: 'Each branch its own floor',
                         body: 'Tables, QR codes, opening hours and shifts per branch. Kitchen display and tables on or off for each one.',
                    },
                    {
                         title: 'Staff per branch',
                         body: 'Managers, cashiers, waiters and kitchen staff with a role and a PIN at their own branch.',
                    },
                    {
                         title: 'Cash drawers per cashier',
                         body: 'Each cashier’s drawer in dollars and riel, at their branch, with its count and over or short.',
                    },
                    {
                         title: 'Switch from the sidebar',
                         body: 'The owner moves between branches in one tap, without logging out.',
                    },
                    {
                         title: 'Reports for the whole group',
                         body: 'Sales, payments, staff and Excel export for one branch or all of them together.',
                    },
               ],
          },
          steps: {
               title: 'Add a branch in 3 steps',
               items: [
                    {
                         title: 'Add the outlet',
                         body: 'Name, address, opening hours, shifts and exchange rate.',
                    },
                    {
                         title: 'Set up its floor',
                         body: 'Add its tables and print their QR codes. The menu is already there.',
                    },
                    {
                         title: 'Add its staff',
                         body: 'Give each person a role and a PIN at the new branch, and start selling.',
                    },
               ],
          },
          price: {
               title: 'How much does it cost?',
               body: 'Plans start at {price} per month for one outlet. Growth includes 3 outlets, Premium 5, and Chain as many as you need. Try it free for 14 days, no card needed.',
          },
          faq: {
               title: 'Multi-outlet questions',
               items: [
                    {
                         q: 'Do all branches share the same menu?',
                         a: 'Yes. The menu belongs to your organization, so every branch shows the same dishes, and a change is made once.',
                    },
                    {
                         q: 'Can a cashier see another branch’s sales?',
                         a: 'No. Staff work at their own branch and only see what their role allows there. The owner sees every branch.',
                    },
                    {
                         q: 'Can I see all branches together in one report?',
                         a: 'Yes. Every sales report and the Excel export can show one branch or all branches together.',
                    },
                    {
                         q: 'Can each branch have different settings?',
                         a: 'Yes. Tables, opening hours, shifts, the exchange rate, the kitchen display and table service are set per branch.',
                    },
                    {
                         q: 'How many branches can I have?',
                         a: 'Starter has 1 outlet, Growth 3, Premium 5, and Chain is unlimited. You can upgrade at any time.',
                    },
                    {
                         q: 'Do I need a new login for each branch?',
                         a: 'No. One login opens every branch; switch from the sidebar.',
                    },
               ],
          },
          final: {
               title: 'Grow to your next branch with the same system',
               body: 'Free for 14 days. Add your outlets as you grow.',
               cta: 'Start my free trial',
          },
     },
     splitPayments: {
          meta: {
               title: 'Restaurant Cashier & Split Bill in Cambodia | tok-scan',
               description:
                    'Restaurant cashier for Cambodia: split a bill evenly or pay it in parts by cash, KHQR and card, change in dollars and riel, discounts, refunds and 80 mm receipts. Free trial.',
          },
          breadcrumb: 'Cashier & split bill',
          eyebrow: 'Cashier & split payments · Cambodia',
          title: 'Cashier and split bills for restaurants',
          intro: 'Take payment the way guests really pay: split evenly between friends, part by KHQR and the rest in cash, change in dollars or riel. Discounts, refunds and receipts in a few taps.',
          primaryCta: 'Try it free',
          secondaryCta: 'See prices',
          what: {
               title: 'How does the tok-scan cashier work?',
               body: [
                    'When a table is ready to pay, the cashier opens its bill on the POS and taps Charge. The bill shows every dish, the service charge, VAT and the total in dollars and riel. The cashier picks cash, KHQR or card, or splits the payment.',
                    'Splitting evenly works out each guest’s share. Paying in parts lets one guest pay by KHQR, another by card and the rest in cash. Cash payments work out the change in dollars, riel or both, and everything goes into the cashier’s drawer and the reports.',
               ],
          },
          compare: {
               title: 'tok-scan vs a calculator at the counter',
               topic: '',
               ours: 'tok-scan cashier',
               theirs: 'Calculator and paper bill',
               rows: [
                    {
                         topic: 'Splitting the bill',
                         ours: 'Evenly or in parts, worked out for you',
                         theirs: 'Worked out by hand',
                    },
                    {
                         topic: 'Several methods',
                         ours: 'KHQR, card and cash on one bill',
                         theirs: 'Hard to keep track',
                    },
                    {
                         topic: 'Change',
                         ours: 'In dollars, riel or both',
                         theirs: 'Mental maths',
                    },
                    {
                         topic: 'Discounts',
                         ours: 'With who approved it',
                         theirs: 'Not recorded',
                    },
                    {
                         topic: 'Refunds',
                         ours: 'Recorded, never more than was paid',
                         theirs: 'Taken from the drawer',
                    },
                    {
                         topic: 'Receipt',
                         ours: '80 mm printed or on the guest’s phone',
                         theirs: 'Handwritten',
                    },
               ],
          },
          features: {
               title: 'Everything your counter needs',
               items: [
                    {
                         title: 'Split evenly',
                         body: 'Choose how many guests and each share is worked out, rounded so the total is always right.',
                    },
                    {
                         title: 'Pay in parts',
                         body: 'Part by KHQR, part by card, the rest in cash. Each part is recorded on its own, in the cashier’s drawer and the reports.',
                    },
                    {
                         title: 'Change in dollars and riel',
                         body: 'Quick amounts for common notes, and change given in dollars, riel or a mix, at your exchange rate.',
                    },
                    {
                         title: 'Discounts with approval',
                         body: 'A percentage discount with a reason. On staff devices, more than 10% needs a manager’s PIN.',
                    },
                    {
                         title: 'Voids and refunds',
                         body: 'Void an order with a reason before it is paid, or refund part of a payment after, never more than what is left.',
                    },
                    {
                         title: 'Receipts and the customer display',
                         body: '80 mm receipts to print or to see on the guest’s phone, and a customer display showing the order and the total.',
                    },
               ],
          },
          steps: {
               title: 'Your first split bill in 3 steps',
               items: [
                    {
                         title: 'Open the bill',
                         body: 'Tap the table on the POS: every served dish and the total are there.',
                    },
                    {
                         title: 'Split it',
                         body: 'Split evenly between guests, or add parts by KHQR and card.',
                    },
                    {
                         title: 'Take the rest',
                         body: 'The cash part shows the change; print the receipt and start the next sale.',
                    },
               ],
          },
          price: {
               title: 'How much does it cost?',
               body: 'Plans start at {price} per month with the POS, cashier and cash drawer. Split and partial bills are in the Growth plan and up. Try it free for 14 days, no card needed.',
          },
          faq: {
               title: 'Cashier and split bill questions',
               items: [
                    {
                         q: 'Can guests split the bill evenly?',
                         a: 'Yes. Choose the number of guests and tok-scan shows each share. Each guest can pay by a different method.',
                    },
                    {
                         q: 'Can one bill be paid by KHQR, card and cash?',
                         a: 'Yes. Add a part for each method; cash pays what is left and shows the change.',
                    },
                    {
                         q: 'Can I give change in riel?',
                         a: 'Yes. Change can be given in dollars, riel or both, at your branch’s exchange rate, and the drawer records exactly what went out.',
                    },
                    {
                         q: 'Who can give a discount?',
                         a: 'The owner and managers. On a staff device, a cashier needs a manager’s PIN for more than 10%, and the reason and approver are saved.',
                    },
                    {
                         q: 'Can I refund a guest?',
                         a: 'Yes. Refund all or part of a payment; a cash refund comes out of the drawer, and you can never refund more than was paid.',
                    },
                    {
                         q: 'Do I need a receipt printer?',
                         a: 'No. Guests can see their receipt on their phone. If you have an 80 mm printer, tok-scan prints to it from the browser.',
                    },
               ],
          },
          final: {
               title: 'A counter that keeps up with the rush',
               body: 'Free for 14 days. Take your first payment today.',
               cta: 'Start my free trial',
          },
     },
     about: {
          meta: {
               title: 'About tok-scan: Restaurant App for Cambodia',
               description:
                    'tok-scan (tokscan) is a restaurant app for Cambodia: QR menu and ordering, POS, kitchen display, billing, USD & riel cash drawer, staff shifts and sales reports.',
          },
          breadcrumb: 'About',
          title: 'About tok-scan',
          intro: 'tok-scan (also written tokscan or Tok Scan) is a restaurant app made for Cambodia: a QR menu and ordering, a POS for counter sales, a kitchen display, billing with cash, KHQR and card, a cash drawer in US dollars and riel, staff shifts and sales reports — in Khmer, English and Chinese, for one restaurant or many branches. “Tok” is Khmer for table.',
          whatTitle: 'What tok-scan does',
          whoTitle: 'Who it is for',
          who: [
               'Restaurants, cafés, bars and food stalls in Cambodia',
               'Dine-in with a QR code on every table, or counter service and takeaway',
               'One restaurant, or a group with many branches',
               'Owners who want to see sales, cash and staff from anywhere',
          ],
          factsTitle: 'Key facts',
          facts: [
               {
                    label: 'Name',
                    value: 'tok-scan',
               },
               {
                    label: 'Also written',
                    value: 'tokscan, TokScan, Tok Scan',
               },
               {
                    label: 'Made for',
                    value: 'Restaurants in Cambodia',
               },
               {
                    label: 'Languages',
                    value: 'Khmer, English and Chinese',
               },
               {
                    label: 'Payments',
                    value: 'Cash (US dollars and riel), KHQR and card',
               },
               {
                    label: 'Works on',
                    value: 'Any phone, tablet or laptop, in the browser',
               },
               {
                    label: 'Price',
                    value: 'From {price} per month, 14-day free trial',
               },
               {
                    label: 'Website',
                    value: 'tok-scan.store',
               },
          ],
          contactTitle: 'Talk to the tok-scan team',
          contactBody:
               'Questions, a demo or help setting up: message us on Telegram, or start your free trial now.',
          cta: 'Start my free trial',
     },
}
