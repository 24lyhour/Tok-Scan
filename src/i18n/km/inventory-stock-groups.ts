/** ខ្មែរ — ក្រុមស្តុក (inventory module) */
import type { InventoryStockGroupsContent } from '../en/inventory-stock-groups'

export const inventoryStockGroups: InventoryStockGroupsContent = {
     meta: { title: 'ក្រុមស្តុក' },
     intro: 'ក្រុមផ្ទាល់ខ្លួនសម្រាប់ទំនិញស្តុក — សាច់ និងត្រី, ទំនិញស្ងួត, បារ… បញ្ជីតែមួយសម្រាប់គ្រប់សាខា។',
     columns: { name: 'ក្រុម', items: 'ទំនិញ', order: 'លំដាប់', actions: 'សកម្មភាព' },
     list: {
          add: 'បន្ថែមក្រុម',
          empty: 'មិនទាន់មានក្រុមទេ។ បន្ថែមក្រុមផ្ទាល់ខ្លួន ឬចាប់ផ្តើមជាមួយក្រុមធម្មតា។',
          edit: 'ប្តូរឈ្មោះ',
          delete: 'លុប',
          deleteTitle: 'លុប “{name}”?',
          deleteBody: 'ក្រុមនេះនឹងបាត់។ ទំនិញដែលបានទុកក្នុងប័ណ្ណសារនៅរក្សាប្រវត្តិរបស់វា។',
          deleted: 'បានលុបក្រុម',
          items: { other: 'ទំនិញ {count}' },
     },
     usual: {
          button: 'បន្ថែមក្រុមធម្មតា',
          names: {
               meatFish: 'សាច់ និងត្រី',
               vegetables: 'បន្លែ និងផ្លែឈើ',
               dryGoods: 'ទំនិញស្ងួត',
               dairy: 'ទឹកដោះគោ និងពង',
               drinks: 'ភេសជ្ជៈ',
               packaging: 'វេចខ្ចប់',
               other: 'ផ្សេងៗ',
          },
     },
     form: {
          addTitle: 'បន្ថែមក្រុម',
          editTitle: 'ប្តូរឈ្មោះក្រុម',
          nameEn: 'ឈ្មោះ (អង់គ្លេស)',
          namePlaceholder: 'ឧ. ទឹកជ្រលក់ និងគ្រឿងទេស',
          nameKm: 'ឈ្មោះ (ខ្មែរ)',
          nameZh: 'ឈ្មោះ (ចិន)',
          sortOrder: 'លំដាប់',
          sortOrderHint: 'លេខតូចមកមុនក្នុងផ្ទាំង និងបញ្ជី។',
          save: 'រក្សាទុក',
          saving: 'កំពុងរក្សាទុក…',
     },
     errors: {
          required: 'សូមបំពេញ។',
          tooLong: 'វែងពេក។',
          numberInvalid: 'សូមបញ្ចូលលេខពី 0 ដល់ 999។',
          tooMany: 'អ្នកមានក្រុមច្រើនបំផុតហើយ (50)។',
          inUse: 'នៅមានទំនិញក្នុងក្រុមនេះ។ សូមផ្លាស់វាទៅក្រុមផ្សេងសិន។',
          generic: 'មានបញ្ហា។ សូមព្យាយាមម្តងទៀត។',
     },
}
