/**
 * BROWSER-SAFE entry: validation rules and constants only (pure — no server code), for client
 * forms in other modules, e.g. the console's Edit organization. Server code imports
 * `@/modules/tenancy` as usual.
 */
export {
     BUSINESS_TYPES,
     type BusinessType,
     ORGANIZATION_LIMITS,
     isSocialLink,
     SOCIAL_NETWORK_NAMES,
     SOCIAL_NETWORKS,
     type SocialNetwork,
} from './collections/organizations/constants'
export {
     type OrganizationProfile,
     organizationProfileOf,
} from './collections/organizations/profile'
export {
     OUTLET_DEFAULTS,
     OUTLET_LIMITS,
     WEEKDAYS,
     type Weekday,
} from './collections/outlets/constants'
export { openingHoursFields, OUTLET_LIST_FIELDS } from './onboarding/outlet/schema'
export type { OnboardingErrorCode } from './onboarding/errors'
export {
     dropStaleOtherType,
     organizationCoreFields,
     requireOtherType,
} from './onboarding/organization/schema'
export { NAME_MAX, normalizeCambodianPhone } from './onboarding/signup/schema'
