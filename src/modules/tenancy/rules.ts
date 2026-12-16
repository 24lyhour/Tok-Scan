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
     RATE_ADJUST_LIMIT,
     RATE_DEFAULTS,
     RATE_MODES,
     RATE_ROUNDINGS,
     type RateMode,
     type RateRounding,
     WEEKDAYS,
     type Weekday,
} from './collections/outlets/constants'
export {
     BOTH_DRAWER_CURRENCIES,
     type DrawerCurrencies,
     drawerCurrenciesOf,
     shownCurrencies,
} from './collections/outlets/drawer-currencies'
export { openingHoursFields, OUTLET_LIST_FIELDS } from './onboarding/outlet/schema'
export type { OnboardingErrorCode } from './onboarding/errors'
export {
     dropStaleOtherType,
     organizationCoreFields,
     requireOtherType,
} from './onboarding/organization/schema'
export { NAME_MAX, normalizeCambodianPhone } from './onboarding/signup/schema'
export {
     activeShifts,
     addDays,
     ALL_DAY,
     businessDayBounds,
     businessDayStart,
     shiftWindow,
     isBusinessDay,
     isReservedShiftName,
     MAX_SHIFTS,
     OUTSIDE_SHIFTS,
     placeInShift,
     SHIFT_MODES,
     SHIFT_NAME_MAX,
     shiftProblem,
     shiftsFor,
     timeOf,
     type Shift,
     type ShiftMode,
     type ShiftSetting,
} from './shifts/logic'
export {
     ACCOUNT_CODE_MAX,
     ACCOUNT_DEFAULTS,
     ACCOUNT_IDS,
     accountCodesOf,
     type AccountId,
} from './accounting/constants'
