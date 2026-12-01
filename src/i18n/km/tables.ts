/** Khmer — the floor plan (/tables). */
import type { TablesContent } from '../en/tables'

export const tables: TablesContent = {
     meta: { title: 'តុ' },
     floor: {
          zones: 'តំបន់',
          hint: 'អូសតុដើម្បីរៀបចំប្លង់ · ចុចពីរដងដើម្បីកែ',
          hintReadOnly: 'មានតែម្ចាស់ ឬអ្នកគ្រប់គ្រងទេ ដែលអាចផ្លាស់ទី និងកែតុបាន។',
          canvasLabel: 'ប្លង់តុ {zone}',
          listLabel: 'តុក្នុង {zone}',
          seats: { other: '{count} កៅអី' },
          moveFailed: 'មិនអាចរក្សាទុកទីតាំងថ្មីបានទេ។ សូមព្យាយាមម្តងទៀត។',
          empty: 'មិនទាន់មានតុនៅឡើយ។ បន្ថែមវានៅខាងក្រោម។',
          printAll: 'បោះពុម្ព QR ទាំងអស់',
          manage: 'ចំនួនតុ',
     },
     form: {
          title: 'តុ {label}',
          zone: 'តំបន់',
          zonePlaceholder: 'ខាងក្នុង, រានហាល, VIP…',
          seats: 'កៅអី',
          fewer: 'បន្ថយកៅអី',
          more: 'បន្ថែមកៅអី',
          shape: 'រាង',
          shapes: { square: 'ការ៉េ', round: 'មូល', long: 'វែង' },
          qr: 'កូដ QR របស់តុ',
          qrHint: 'ភ្ញៀវស្កេនកូដនេះ ដើម្បីបើកម៉ឺនុយនៅតុនេះ។',
          save: 'រក្សាទុកតុ',
          saving: 'កំពុងរក្សាទុក…',
          saved: 'បានរក្សាទុកតុ',
     },
     status: {
          available: 'ទំនេរ',
          occupied: 'មានភ្ញៀវ',
          ordering: 'កំពុងកុម្ម៉ង់',
          awaiting: 'រង់ចាំការទូទាត់',
     },
     errors: {
          required: 'សូមជ្រើសរើសមួយ។',
          tooLong: 'វែងពេក។',
          seatsInvalid: 'ចំនួនកៅអីត្រូវជាលេខគត់ពី ១ ដល់ ៤០។',
          generic: 'មានបញ្ហាមួយ។ សូមព្យាយាមម្តងទៀត។',
     },
}
