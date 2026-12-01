/** Khmer — the guest's table page (machine-assisted: have a native speaker check before launch). */
import type { OrderingContent } from '../en/ordering'

export const ordering: OrderingContent = {
     guest: {
          table: 'តុ {label}',
          language: 'ភាសា',
          metaTitle: '{restaurant} · ម៉ឺនុយ',
          invalid: {
               title: 'កូដ QR នេះមិនដំណើរការទៀតទេ',
               body: 'វាអាចជាកូដចាស់។ សូមស្កេនកូដ QR លើតុរបស់អ្នកម្តងទៀត ឬសួរបុគ្គលិក។',
          },
          unavailable: {
               title: '{restaurant} មិនបើកនៅទីនេះទេពេលនេះ',
               body: 'មិនអាចបើកម៉ឺនុយបានទេពេលនេះ។ សូមសួរបុគ្គលិក។',
          },
     },
}
