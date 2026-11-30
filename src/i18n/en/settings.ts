/** English — the source of truth for Settings (Module 13): km and zh must match it. */
import type { SettingsErrorCode } from '@/modules/settings'

export const settings = {
     meta: { profile: 'Restaurant profile', menu: 'Guest menu' },
     nav: 'Settings sections',
     tabs: { profile: 'Restaurant profile', menu: 'Guest menu' },
     preview: 'See it on your menu',
     save: 'Save changes',
     saving: 'Saving…',
     saved: 'Saved',
     readOnly: 'Only the owner or an admin can change these settings.',
     profile: {
          title: 'Restaurant profile',
          subtitle:
               'Your logo, cover, description and social links — the same for every branch. Guests see them on your menu.',
          brand: 'Logo & cover',
          about: 'About',
          social: 'Social links',
          socialHint:
               'A link (https://…) or @handle. Guests see the icons at the bottom of the menu.',
          socialPlaceholder: {
               facebook: 'https://facebook.com/yourpage',
               instagram: '@yourrestaurant',
               tiktok: '@yourrestaurant',
               telegram: '@yourrestaurant',
          },
          logo: 'Logo',
          logoHint: 'Square, at least 512 px · JPG, PNG or WebP · max 2 MB',
          cover: 'Cover photo',
          coverHint: 'Wide photo, about 1600 × 900 · max 2 MB',
          choose: 'Choose',
          replace: 'Replace',
          remove: 'Remove',
          descriptionEn: 'Description (English)',
          descriptionPlaceholder: 'e.g. Modern Khmer kitchen on Street 240',
          descriptionKm: 'Khmer description',
          descriptionZh: 'Chinese description',
     },
     menu: {
          title: 'Guest menu',
          subtitle: 'The defaults for the menu guests open from the table QR — for every branch.',
          design: 'Default design',
          designHint: 'The template guests see. Compare them all in Menu design.',
          designLabel: 'Design',
          lockedOption: '{name} — ✦ Growth plan',
          language: 'Default language',
          languageHint: 'The language guests see first. They can switch to another one.',
          prices: 'Prices',
          showKhr: 'Show prices in Riel too',
          showKhrHint: 'e.g. {example} (this branch: 1 USD = {rate} KHR)',
     },
     errors: {
          templateLocked: 'This design is available from the Growth plan.',
          tooLong: 'This is too long.',
          photoType: 'Use a JPG, PNG or WebP image.',
          photoSize: 'The image must be 2 MB or smaller.',
          linkInvalid: 'Enter a link (https://…) or an @handle.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<SettingsErrorCode, string>,
}

export type SettingsContent = typeof settings
