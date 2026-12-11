/** Khmer texts of stock locations (inventory module) — same keys as en. */
import type { InventoryStockLocationsContent } from '../en/inventory-stock-locations'

export const inventoryStockLocations: InventoryStockLocationsContent = {
     meta: { title: 'ទីតាំងស្តុក' },
     intro: 'កន្លែងដែល {branch} រក្សាស្តុក៖ បន្ទប់ស្តុក ផ្ទះបាយ បារ។ ស្តុកត្រូវរាប់តាមទីតាំងនីមួយៗ។',
     list: {
          add: 'បន្ថែមទីតាំង',
          empty: 'សាខានេះមិនទាន់មានទីតាំងស្តុកទេ។',
          edit: 'កែ',
          archive: 'ទុកក្នុងបណ្ណសារ',
          archiveTitle: 'ទុក «{name}» ក្នុងបណ្ណសារ?',
          archiveBody: 'វានឹងចេញពីបញ្ជី ប៉ុន្តែប្រវត្តិរបស់វានៅដដែល។',
          archived: 'បានទុកក្នុងបណ្ណសារ',
          salesDefault: 'មុខម្ហូបដែលលក់ដកស្តុកពីទីនេះ',
          status: { active: 'កំពុងប្រើ', archived: 'បណ្ណសារ' },
     },
     columns: {
          name: 'ឈ្មោះ',
          kind: 'ប្រភេទ',
          sales: 'ការលក់',
          actions: 'សកម្មភាព',
     },
     usual: {
          button: 'បន្ថែមបន្ទប់ស្តុក និងផ្ទះបាយ',
          store: 'បន្ទប់ស្តុក',
          kitchen: 'ផ្ទះបាយ',
     },
     kinds: { store: 'បន្ទប់ស្តុក', kitchen: 'ផ្ទះបាយ', bar: 'បារ' },
     form: {
          addTitle: 'បន្ថែមទីតាំងស្តុក',
          editTitle: 'កែទីតាំងស្តុក',
          name: 'ឈ្មោះ',
          namePlaceholder: 'ឧ. បន្ទប់ស្តុក បន្ទប់ត្រជាក់ បារ',
          kind: 'ប្រភេទ',
          salesDefault: 'មុខម្ហូបដែលលក់ដកស្តុកពីទីនេះ',
          salesDefaultHint: 'ពេលកំណត់រូបមន្ត មុខម្ហូបនីមួយៗដែលលក់នឹងដកគ្រឿងផ្សំពីទីតាំងនេះ។ មួយក្នុងមួយសាខា។',
          save: 'រក្សាទុក',
          saving: 'កំពុងរក្សាទុក…',
     },
     errors: {
          required: 'សូមបំពេញចំណុចនេះ។',
          tooLong: 'វែងពេក។',
          tooMany: 'សាខានេះមានទីតាំងច្រើនបំផុតហើយ។',
          generic: 'មានបញ្ហាអ្វីមួយ។ សូមព្យាយាមម្តងទៀត។',
     },
}
