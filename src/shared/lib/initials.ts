/**
 * Up to two initials of a name or email ("E2E Bistro" → "EB", "sok.dara@x.com" → "SD"). Used by
 * every avatar and monogram, so they always agree. Works per character (Khmer, Chinese too).
 */
export function initials(name: string, fallback = 'T') {
     const parts = name
          .replace(/@.*/, '')
          .split(/[\s._-]+/)
          .filter(Boolean)
     const first = (part?: string) => (part ? (Array.from(part)[0] ?? '') : '')
     return (first(parts[0]) + first(parts[1])).toUpperCase() || fallback
}
