import type { Order } from '@/payload-types'
import type { Locale } from '@/shared/i18n/locales'
import { isTranslatedText, pickText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'

type OrderItem = NonNullable<Order['items']>[number]

/**
 * Which dish an order line is, for adding lines up across orders: its product, or (dish deleted
 * since) its English name; a line with neither stays on its own. The name in the reader's language.
 */
export function dishOf(
     item: Pick<OrderItem, 'product' | 'name'>,
     orderId: number,
     index: number,
     locale: Locale,
): { key: string; name: string; productId: number | null } {
     const text = isTranslatedText(item.name) ? item.name : null
     const productId = relationId(item.product) ?? null
     return {
          key: productId ? `p${productId}` : text ? `n${text.en}` : `l${orderId}-${index}`,
          name: text ? pickText(text, locale) : '',
          productId,
     }
}
