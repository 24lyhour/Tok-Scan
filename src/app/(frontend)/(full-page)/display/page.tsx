import { CustomerDisplayPage, customerDisplayMetadata } from '@/modules/billing'

export const generateMetadata = customerDisplayMetadata

/** /display?till=… — a till's customer display: a second monitor or a tablet at the counter, no sidebar */
export default CustomerDisplayPage
