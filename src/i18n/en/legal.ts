/**
 * English — the source of truth for the Privacy Policy and the Terms (km and zh must match it).
 * Plain language, written for tok-scan as it works today. `{owner}`, `{telegram}` are filled in.
 */
import type { PrivacySectionId, TermsSectionId } from '@/modules/marketing'

type Section = { title: string; body: string[] }
type LegalDocCopy<Id extends string> = {
     metaTitle: string
     metaDescription: string
     title: string
     intro: string
     sections: Record<Id, Section>
}

export type LegalContent = {
     /** `{date}` = the last change */
     updated: string
     contactLabel: string
     privacy: LegalDocCopy<PrivacySectionId>
     terms: LegalDocCopy<TermsSectionId>
}

export const legal: LegalContent = {
     updated: 'Last updated: {date}',
     contactLabel: 'Questions? Message us on Telegram:',
     privacy: {
          metaTitle: 'Privacy Policy',
          metaDescription:
               'How tok-scan collects, uses and protects the data of restaurants, their staff and their guests.',
          title: 'Privacy Policy',
          intro: 'This page explains, in plain words, what data tok-scan keeps, why, and what you can do about it.',
          sections: {
               who: {
                    title: 'Who we are',
                    body: [
                         'tok-scan (tok-scan.store) is a QR menu, ordering and billing service for restaurants in Cambodia, run by {owner}.',
                         'For anything about your data, message us on Telegram: {telegram}.',
                    ],
               },
               collect: {
                    title: 'What we collect',
                    body: [
                         'Restaurant owners and staff: your name, email address, phone number and password (stored only as a secure hash), and your restaurant’s details — name, address, opening hours, tax and currency settings, menu, photos and tables.',
                         'Guests: what you order at a table and the table number. Guests don’t need an account.',
                         'Technical data: your IP address and browser details in our server logs, and a security check at sign-up and login that stops bots.',
                    ],
               },
               use: {
                    title: 'How we use it',
                    body: [
                         'To run the service: show menus, send orders to the kitchen, build bills and sign you in.',
                         'To send account emails, such as password resets and important notices about your account.',
                         'To keep tok-scan secure, prevent abuse and improve the product.',
                         'We do not sell personal data.',
                    ],
               },
               payments: {
                    title: 'Payments',
                    body: [
                         'When guests pay by KHQR or ABA, the money goes directly to the restaurant’s own bank or merchant account. Card and bank details are handled by the bank or payment provider; tok-scan never stores card numbers.',
                    ],
               },
               cookies: {
                    title: 'Cookies',
                    body: [
                         'We use essential cookies only: to keep you signed in, remember your language and your cookie choice, run the security check, and complete Google sign-in.',
                         'We would use analytics cookies only with your permission. We don’t use any today.',
                    ],
               },
               providers: {
                    title: 'Services we use',
                    body: [
                         'We use trusted providers to run tok-scan: Vercel (hosting and file storage), our database provider, Resend (emails), Cloudflare Turnstile (bot protection) and Google (only if you choose to sign in with Google).',
                         'They process data only to provide their service to us.',
                    ],
               },
               keep: {
                    title: 'How long we keep it',
                    body: [
                         'We keep your data while your account is active. When a restaurant closes its account, we keep only what the law requires (for example invoices) and delete the rest.',
                    ],
               },
               rights: {
                    title: 'Your choices',
                    body: [
                         'You can ask us to show, correct or delete your personal data, and you can change your cookie choice at any time.',
                         'To ask, message us on Telegram: {telegram}.',
                    ],
               },
               changes: {
                    title: 'Changes to this policy',
                    body: [
                         'When this policy changes, we update the date at the top. If a change is important, we also tell restaurant owners by email.',
                    ],
               },
          },
     },
     terms: {
          metaTitle: 'Terms of Service',
          metaDescription:
               'The terms for using tok-scan, the QR menu, ordering and billing service for restaurants in Cambodia.',
          title: 'Terms of Service',
          intro: 'These terms explain the rules for using tok-scan. Please read them before you sign up.',
          sections: {
               agreement: {
                    title: 'Agreement',
                    body: [
                         'By using tok-scan, you accept these terms. If you sign up for a business, you confirm that you may act for it.',
                    ],
               },
               service: {
                    title: 'The service',
                    body: [
                         'tok-scan gives restaurants tools for QR menus, ordering, kitchen display and billing. Features may change as we improve the product.',
                    ],
               },
               account: {
                    title: 'Your account',
                    body: [
                         'Keep your login details safe and your information accurate. You are responsible for what happens in your account, including by your staff.',
                    ],
               },
               plans: {
                    title: 'Free trial and plans',
                    body: [
                         'New restaurants get a 14-day free trial, no card needed. After it, you choose a plan to keep using tok-scan.',
                         'Prices are in US dollars per month, as shown on our website. We tell you before prices change.',
                    ],
               },
               content: {
                    title: 'Your content',
                    body: [
                         'You own your menu, photos and restaurant data. You allow us to store them and show them to your guests so the service works.',
                         'You are responsible for your prices, dish descriptions, allergy information and taxes being correct.',
                    ],
               },
               payments: {
                    title: 'Guest payments',
                    body: [
                         'Guest payments are made to your own merchant account through banks and payment providers. tok-scan is not a bank and does not hold your money. Online payments are switched on after we verify your restaurant.',
                    ],
               },
               fairUse: {
                    title: 'Fair use',
                    body: [
                         'Don’t use tok-scan for anything illegal, for spam or abuse, and don’t try to break, copy or overload the service.',
                    ],
               },
               availability: {
                    title: 'Availability',
                    body: [
                         'We work to keep tok-scan running reliably, but we can’t promise it will never be interrupted, for example during maintenance.',
                    ],
               },
               liability: {
                    title: 'Liability',
                    body: [
                         'tok-scan is provided as it is. As far as the law allows, we are not responsible for indirect losses, such as lost profits, and our total responsibility is limited to the fees you paid us in the last three months.',
                    ],
               },
               ending: {
                    title: 'Ending',
                    body: [
                         'You can stop using tok-scan at any time. We may suspend an account that breaks these terms. Your data is then handled as described in our Privacy Policy.',
                    ],
               },
               law: {
                    title: 'Law',
                    body: [
                         'These terms follow the laws of the Kingdom of Cambodia. Questions? Message us on Telegram: {telegram}.',
                    ],
               },
          },
     },
}
