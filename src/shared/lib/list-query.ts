/**
 * List filters in the URL (?tab=…&q=…&page=…) — the same for every list page, so links can be
 * shared and the server filters. Use with <TokScanList>.
 *
 *   const query = parseListQuery(await searchParams, ['all', 'active', 'hidden'] as const)
 *   listHref('/menu/categories', { ...query, tab: 'hidden' })   → "/menu/categories?tab=hidden"
 */
type Params = Record<string, string | string[] | undefined>

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export type ListQuery<T extends string> = { tab: T; q: string; page: number }

/** `tabs[0]` is the default tab (usually "all"); search is trimmed to 80 characters */
export function parseListQuery<T extends string>(
     params: Params,
     tabs: readonly [T, ...T[]],
): ListQuery<T> {
     const tab = first(params.tab)
     const page = Number(first(params.page))
     return {
          tab: tabs.find((t) => t === tab) ?? tabs[0],
          q: (first(params.q) ?? '').trim().slice(0, 80),
          page: Number.isInteger(page) && page > 1 ? page : 1,
     }
}

/**
 * The list URL with these filters. Empty values, page 1 and the default tab (`defaultTab`,
 * "all") are left out, so the plain URL is the unfiltered list.
 */
export function listHref(
     base: string,
     filters: Record<string, string | number | null | undefined>,
     defaultTab = 'all',
): string {
     const params = new URLSearchParams()
     for (const [key, value] of Object.entries(filters)) {
          if (value === null || value === undefined || value === '') continue
          if (key === 'tab' && value === defaultTab) continue
          if (key === 'page' && Number(value) <= 1) continue
          params.set(key, String(value))
     }
     const search = params.toString()
     return search ? `${base}?${search}` : base
}
