/** Khmer texts of Inventory → Products (inventory module) — same keys as en. */
import type { InventoryProductsContent } from '../en/inventory-products'

export const inventoryProducts: InventoryProductsContent = {
     meta: { title: 'ផលិតផល' },
     intro: 'ចំនួនចានដែល {branch} នៅអាចធ្វើបាននៃមុខម្ហូបនីមួយៗ ពីអ្វីដែលមាននៅ {location} (កន្លែងដែលការកុម្ម៉ង់ដែលបានបម្រើដកស្តុក) គណនាតាមរូបមន្តរបស់វា។',
     noSalesLocation: 'សូមជ្រើសរើសទីតាំងដែលការកុម្ម៉ង់ដកស្តុក ដើម្បីមើលចំនួនចាននៅសល់។',
     chooseSalesLocation: 'ជ្រើសរើសទីតាំងលក់',
     tabsLabel: 'បង្ហាញ',
     tabs: { all: 'ទាំងអស់', low: 'ជិតអស់', out: 'អស់', missing: 'គ្មានរូបមន្ត' },
     searchPlaceholder: 'ស្វែងរកមុខម្ហូប',
     noMatch: 'គ្មានមុខម្ហូបត្រូវគ្នា។',
     noProducts: 'មិនទាន់មានមុខម្ហូបក្នុងម៉ឺនុយនៅឡើយ។',
     tableCaption: 'ចំនួនចាននៅសល់តាមមុខម្ហូប',
     soldLabel: 'លក់ក្នុង',
     soldPeriods: { today: 'ថ្ងៃនេះ', week: '7 ថ្ងៃចុងក្រោយ' },
     totalDishes: 'សរុប · មុខម្ហូប {count}',
     columns: {
          product: 'មុខម្ហូប',
          category: 'ប្រភេទ',
          portions: 'ចាននៅសល់',
          limit: 'អស់មុនគេ',
          sold: { today: 'លក់ថ្ងៃនេះ', week: 'លក់ · 7 ថ្ងៃ' },
     },
     low: 'ជិតអស់',
     out: 'អស់',
     onHand: '(នៅសល់ {quantity})',
     setRecipe: 'កំណត់រូបមន្ត',
     draft: 'ព្រាង',
}
