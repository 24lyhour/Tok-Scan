/**
 * The outlet the owner is working in (spec §6.1): its id in the `tok-outlet` cookie, set by the
 * switcher. Checked on every request — an outlet of another organization, an archived one or a
 * missing one falls back to the organization's first open outlet.
 */
export const ACTIVE_OUTLET_COOKIE = 'tok-outlet'

/** A year: the switcher's choice lasts until the owner switches again */
export const ACTIVE_OUTLET_MAX_AGE = 60 * 60 * 24 * 365

type Pickable = { id: number; status?: string | null }

/**
 * The organization's outlets (oldest first) → the one to work in: the cookie's, if it is one of
 * them and not archived; else the first not archived; else the first.
 */
export function pickActiveOutlet<T extends Pickable>(
     outlets: readonly T[],
     cookie: string | undefined,
): T | null {
     const open = outlets.filter((o) => o.status !== 'archived')
     const wanted = Number(cookie)
     return open.find((o) => o.id === wanted) ?? open[0] ?? outlets[0] ?? null
}
