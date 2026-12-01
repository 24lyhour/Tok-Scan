import { siteRobots } from '@/modules/marketing'
import { getServerURL } from '@/shared/config/server-url'

export default function robots() {
     return siteRobots(getServerURL())
}
