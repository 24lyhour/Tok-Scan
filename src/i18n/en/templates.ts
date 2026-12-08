/** English — the source of truth for menu templates (decided 2026-11-30): km and zh must match it. */
import type { MenuTemplateId, TemplateErrorCode } from '@/modules/templates'

type TemplateText = { name: string; description: string; bestFor: string }

export const templates = {
     meta: { title: 'Menu design' },
     title: 'Menu design',
     subtitle:
          'Choose how guests see your menu when they scan the table QR. Payment screens always stay tok-scan’s.',
     back: 'Back to menu',
     open: 'Menu design',
     free: 'Free',
     growth: '✦ Growth',
     current: 'Current design',
     use: 'Use this design',
     preview: 'Preview',
     close: 'Close',
     using: 'Saving…',
     locked: 'Available from the Growth plan',
     lockedHint: 'Ask tok-scan to upgrade your plan to unlock it.',
     viewOnly: 'Only the owner or an admin can change the design.',
     bestFor: 'Best for',
     items: {
          'pure-elegance': {
               name: 'Pure Élégance',
               description:
                    'Clean white with champagne-gold accents, elegant type and large food photos.',
               bestFor: 'Cafés, restaurants, bakeries, hotels',
          },
          'maison-luxe': {
               name: 'Maison Luxe',
               description:
                    'Navy and black with antique gold, elegant typography, big food photography.',
               bestFor: 'Premium restaurants',
          },
          'minimal-atelier': {
               name: 'Minimal Atelier',
               description: 'White, warm cream and charcoal. Clean, iOS-like and simple.',
               bestFor: 'Any menu, even without photos',
          },
          'rustic-harvest': {
               name: 'Rustic Harvest',
               description: 'Earth brown, olive and beige with a natural, organic feel.',
               bestFor: 'Cafés and local restaurants',
          },
          'urban-bites': {
               name: 'Urban Bites',
               description: 'Black, orange and white with bold type and large food cards.',
               bestFor: 'Fast food and casual dining',
          },
          'grand-hospitality': {
               name: 'Grand Hospitality',
               description: 'Navy, ivory and champagne gold in an editorial layout.',
               bestFor: 'Hotels and fine dining',
          },
     } satisfies Record<MenuTemplateId, TemplateText>,
     /** Menu design → Profile tab: what guests see at the top of the menu and in its info card */
     tabs: { design: 'Design', profile: 'Profile' },
     profile: {
          title: 'Restaurant profile',
          subtitle: 'This branch’s Wi-Fi, phone, address and opening hours on your guest menu.',
          edit: 'Edit branch info',
          save: 'Save branch info',
          saving: 'Saving…',
          contact: 'Contact & opening hours',
          wifi: 'Wi-Fi',
          social: 'Social links',
          phone: 'Phone',
          phonePlaceholder: '012 345 678',
          address: 'Address',
          addressPlaceholder: '#24, Street 240, Phnom Penh',
          wifiName: 'Wi-Fi name',
          wifiPassword: 'Wi-Fi password',
          wifiShow: 'Show Wi-Fi on the menu',
          wifiShowHint: 'Guests tap to copy the password.',
          notSet: 'Not set',
          branchNote: 'Wi-Fi, phone, address and hours are for this branch: {outlet}.',
          branchTitle: 'Branch info · {outlet}',
          editInSettings: 'Edit in Settings',
          orgNote: 'Logo, cover, description and social links are the same for every branch.',
     },
     /** The guest menu (QR page) and the owner's full-page preview */
     guest: {
          soldOut: 'Sold out',
          /** A dish with options (size, spice…): which, before the guest taps + */
          options: 'Options: {names}',
          minutes: '{count} min',
          badges: { signature: 'Signature', bestseller: 'Best seller' },
          categories: 'Menu categories',
          empty: 'The menu is being prepared.',
          powered: 'Powered by',
          wifi: 'Wi-Fi',
          password: 'Password',
          copy: 'Copy',
          copied: 'Copied',
          call: 'Call',
          directions: 'Directions',
          openToday: 'Open today · {opens}–{closes}',
          closedToday: 'Closed today',
          nextMenu: '{name} from {time}',
          follow: 'Follow us',
          previewBar: 'Preview · {name}',
          previewHint: 'Only you see this bar. Sample dishes are shown until you add your own.',
          previewBack: 'Back to Menu design',
     },
     /** Sample content in the small previews */
     sample: {
          restaurant: 'Your restaurant',
          table: 'Table 07',
          categories: ['Khmer Classics', 'Noodles', 'Drinks'],
          dishes: [
               { name: 'Fish Amok', note: 'Steamed fish curry', price: '$6.50' },
               { name: 'Beef Lok Lak', note: 'Wok-seared beef', price: '$7.00' },
               { name: 'Kuy Teav', note: 'Rice noodle soup', price: '$4.50' },
               { name: 'Iced Coffee', note: 'With condensed milk', price: '$2.00' },
          ],
     },
     errors: {
          templateLocked: 'This design is available from the Growth plan.',
          tooLong: 'This is too long.',
          phoneInvalid: 'Enter a Cambodian phone number, e.g. 012 345 678.',
          days: 'Choose at least one day.',
          time: 'Choose a time.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<TemplateErrorCode, string>,
}

export type TemplatesContent = typeof templates
