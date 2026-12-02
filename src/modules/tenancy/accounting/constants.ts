/**
 * Account codes for the Sales summary's journal (Settings → Shifts & accounting): each business
 * day posts  Dr clearing (total collected) = Cr sales (net) + Cr service charge + Cr VAT payable.
 * The restaurant sets its own chart-of-accounts codes; these are the defaults.
 */
export const ACCOUNT_IDS = ['clearing', 'sales', 'serviceCharge', 'vat'] as const
export type AccountId = (typeof ACCOUNT_IDS)[number]

export const ACCOUNT_DEFAULTS: Record<AccountId, string> = {
     clearing: '1200',
     sales: '4000',
     serviceCharge: '4100',
     vat: '2100',
}

export const ACCOUNT_CODE_MAX = 20

/** The codes in use: the saved ones, defaults for any left empty */
export function accountCodesOf(
     saved: Partial<Record<AccountId, string | null>> | null | undefined,
): Record<AccountId, string> {
     return Object.fromEntries(
          ACCOUNT_IDS.map((id) => [id, saved?.[id]?.trim() || ACCOUNT_DEFAULTS[id]]),
     ) as Record<AccountId, string>
}
