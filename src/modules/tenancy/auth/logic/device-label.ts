/**
 * A short name for a browser, from its User-Agent: "Chrome · Mac", "Safari · iPad". Pure. Used to
 * tell staff devices apart on the Staff page (never for security: a User-Agent can say anything).
 */
const BROWSERS: [RegExp, string][] = [
     [/Edg\//, 'Edge'],
     [/OPR\/|Opera/, 'Opera'],
     [/SamsungBrowser/, 'Samsung Internet'],
     [/Firefox\/|FxiOS/, 'Firefox'],
     [/Chrome\/|CriOS/, 'Chrome'],
     [/Safari\//, 'Safari'],
]
const SYSTEMS: [RegExp, string][] = [
     [/iPad/, 'iPad'],
     [/iPhone/, 'iPhone'],
     [/Android.*Mobile/, 'Android phone'],
     [/Android/, 'Android tablet'],
     [/Windows/, 'Windows'],
     [/Macintosh|Mac OS X/, 'Mac'],
     [/CrOS/, 'Chromebook'],
     [/Linux/, 'Linux'],
]

const first = (list: [RegExp, string][], ua: string) => list.find(([re]) => re.test(ua))?.[1]

export function deviceLabel(userAgent: string | null | undefined): string {
     const ua = userAgent ?? ''
     const browser = first(BROWSERS, ua)
     const system = first(SYSTEMS, ua)
     return [browser, system].filter(Boolean).join(' · ') || 'Browser'
}
