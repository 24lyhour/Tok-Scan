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
} & Record<GuideId, GuideContent>

export const guides: GuidesContent = {
     home: 'Home',
     forWho: 'For restaurants, cafés and bars in Phnom Penh, Siem Reap and all of Cambodia',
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
