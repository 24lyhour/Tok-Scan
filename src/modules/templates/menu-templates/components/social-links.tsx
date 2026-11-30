import { SOCIAL_NETWORK_NAMES, SOCIAL_NETWORKS, type SocialNetwork } from '@/modules/tenancy/rules'

/** Brand marks (simplified, single path) — lucide has no brand icons */
const ICON: Record<SocialNetwork, string> = {
     facebook:
          'M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4A21 21 0 0 0 14.3 4c-2.3 0-3.8 1.4-3.8 3.9v2.6H8v3h2.5V21h3Z',
     instagram:
          'M12 7.4a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2Zm0 7.6a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm4.8-8.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM12 3c-2.4 0-2.7 0-3.7.1-3.3.1-5.1 2-5.2 5.2C3 9.3 3 9.6 3 12s0 2.7.1 3.7c.1 3.2 2 5.1 5.2 5.2 1 .1 1.3.1 3.7.1s2.7 0 3.7-.1c3.2-.1 5.1-2 5.2-5.2.1-1 .1-1.3.1-3.7s0-2.7-.1-3.7c-.1-3.2-2-5.1-5.2-5.2C14.7 3 14.4 3 12 3Zm0 1.6c2.4 0 2.6 0 3.6.1 2.4.1 3.6 1.3 3.7 3.7.1 1 .1 1.2.1 3.6s0 2.6-.1 3.6c-.1 2.4-1.3 3.6-3.7 3.7-1 .1-1.2.1-3.6.1s-2.6 0-3.6-.1c-2.4-.1-3.6-1.3-3.7-3.7-.1-1-.1-1.2-.1-3.6s0-2.6.1-3.6c.1-2.4 1.3-3.6 3.7-3.7 1-.1 1.2-.1 3.6-.1Z',
     tiktok: 'M16.6 3h-3v12.2a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.6a5.7 5.7 0 1 0 4.8 5.6V9a7.3 7.3 0 0 0 4.2 1.3v-3A4.2 4.2 0 0 1 16.6 3Z',
     telegram:
          'M20.7 4.3 3.4 11c-1.2.5-1.2 1.2-.2 1.5l4.4 1.4 1.7 5.2c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.1-2 4.4 3.2c.8.4 1.4.2 1.6-.8l2.9-13.6c.3-1.2-.4-1.7-1.4-1.3ZM8.6 13.6l9.3-5.9c.5-.3.9-.1.5.2l-7.9 7.2-.3 3.4-1.6-4.9Z',
}

const URL_OF: Record<SocialNetwork, (handle: string) => string> = {
     facebook: (h) => `https://facebook.com/${h}`,
     instagram: (h) => `https://instagram.com/${h}`,
     tiktok: (h) => `https://www.tiktok.com/@${h}`,
     telegram: (h) => `https://t.me/${h}`,
}

/** A saved link ("https://…" or "@handle") → the page to open */
export function socialUrl(network: SocialNetwork, value: string): string {
     return /^https?:\/\//i.test(value) ? value : URL_OF[network](value.replace(/^@/, ''))
}

/** Round social icons in the guest menu footer (only the networks the restaurant filled in). */
export function SocialLinks({ links }: { links: Partial<Record<SocialNetwork, string>> }) {
     const entries = SOCIAL_NETWORKS.filter((n) => links[n])
     if (entries.length === 0) return null
     return (
          <ul className="flex justify-center gap-2">
               {entries.map((n) => (
                    <li key={n}>
                         <a
                              href={socialUrl(n, links[n] ?? '')}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={SOCIAL_NETWORK_NAMES[n]}
                              className="flex size-10 items-center justify-center rounded-full border border-(--tpl-border) text-(--tpl-text) hover:bg-(--tpl-surface)"
                         >
                              <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current">
                                   <path d={ICON[n]} />
                              </svg>
                         </a>
                    </li>
               ))}
          </ul>
     )
}
