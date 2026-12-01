import { siteSitemap } from '@/modules/marketing'
import { getServerURL } from '@/shared/config/server-url'

export default function sitemap() {
     return siteSitemap(getServerURL())
}
