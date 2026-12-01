/**
 * How people may write the brand when they search. Google reads these from the structured data
 * (Organization / WebSite `alternateName`), so "tokscan" or "Tok Scan" still find tok-scan.
 */
export const BRAND_NAME = 'tok-scan'
export const BRAND_ALTERNATE_NAMES = [
     'tokscan',
     'TokScan',
     'Tok Scan',
     'tok scan',
     'Tok-Scan',
     'tok·scan',
] as const

/** The public address, used in structured data, the sitemap and robots.txt */
export function siteUrl(serverUrl: string): string {
     return serverUrl || 'https://tok-scan.store'
}
