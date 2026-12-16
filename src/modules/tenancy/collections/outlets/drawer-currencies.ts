/**
 * The currencies a branch's cash drawer counts (decided 2026-12-16, Settings → Shifts &
 * accounting): dollars, Riel or both. One switched off is hidden everywhere in the drawer — open,
 * count, pay in / out. Both off can't be saved; an outlet saved before the setting counts both.
 */
export type DrawerCurrencies = { usd: boolean; khr: boolean }

export const BOTH_DRAWER_CURRENCIES: DrawerCurrencies = { usd: true, khr: true }

type WithDrawer = { cashDrawer?: { usd?: boolean | null; khr?: boolean | null } | null }

export function drawerCurrenciesOf(outlet: WithDrawer): DrawerCurrencies {
     const usd = outlet.cashDrawer?.usd !== false
     const khr = outlet.cashDrawer?.khr !== false
     return usd || khr ? { usd, khr } : BOTH_DRAWER_CURRENCIES
}

/**
 * The currencies a drawer form shows: the branch's, and also one switched off while the drawer
 * still holds some of it (so it is counted, never lost)
 */
export const shownCurrencies = (
     on: DrawerCurrencies,
     holds: { usd: number; khr: number } = { usd: 0, khr: 0 },
): DrawerCurrencies => ({ usd: on.usd || holds.usd !== 0, khr: on.khr || holds.khr !== 0 })
