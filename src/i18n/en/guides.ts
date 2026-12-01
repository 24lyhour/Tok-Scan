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

export type GuidesContent = {
     /** Breadcrumb: the home page */
     home: string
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
                    'Make a digital menu for your restaurant in Cambodia: a QR code menu guests open on their phone, with food photos and prices in Khmer, English and Chinese. Free 14-day trial.',
          },
          breadcrumb: 'Digital menu',
          eyebrow: 'Digital menu · Cambodia',
          title: 'Digital menu for restaurants in Cambodia',
          intro: 'Put your food menu online in minutes. Guests scan a QR code on the table, see photos and prices in Khmer, English or Chinese, order from their phone and pay by KHQR. No app to download, no menus to reprint.',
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
                         title: 'Orders and KHQR payment',
                         body: 'Guests order and pay by KHQR, ABA, card or cash. Orders go straight to the kitchen screen.',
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
                         body: 'Guests scan with their phone camera, order and pay. You see every order live.',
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
                         a: 'Yes. A QR menu is a digital menu guests open by scanning a QR code. With tok-scan they can also order and pay from it.',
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
}
