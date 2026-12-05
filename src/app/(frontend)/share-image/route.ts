import { renderShareImage } from '@/modules/marketing'

/**
 * The share picture at a fixed address, for pages whose own link-preview tags would otherwise drop
 * the home page's `opengraph-image` (the guides set their own Open Graph type and locale).
 */
export const GET = () => renderShareImage()
