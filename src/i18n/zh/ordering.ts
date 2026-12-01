/** Chinese — the guest's table page (machine-assisted: have a native speaker check before launch). */
import type { OrderingContent } from '../en/ordering'

export const ordering: OrderingContent = {
     guest: {
          table: '{label} 号桌',
          language: '语言',
          metaTitle: '{restaurant} · 菜单',
          invalid: {
               title: '此二维码已失效',
               body: '这可能是旧的二维码。请重新扫描您餐桌上的二维码，或询问服务员。',
          },
          unavailable: {
               title: '{restaurant} 此处暂未营业',
               body: '暂时无法打开菜单，请询问服务员。',
          },
     },
}
