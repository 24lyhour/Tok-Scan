import type { MetadataRoute } from 'next'

import { COLORS } from '@/shared/config/colors'

/**
 * Web app manifest — the installed app: added to a phone's home screen, installed from Edge /
 * Chrome, and the Microsoft Store package (made from this manifest on pwabuilder.com, see
 * docs/windows-store.md). It opens on the POS like the Play Store app (decided 2026-12-16).
 */
export default function manifest(): MetadataRoute.Manifest {
     return {
          name: 'tok·scan',
          short_name: 'tok·scan',
          description: 'QR ordering, kitchen display and KHQR billing for restaurants.',
          // Kept '/': the app's identity, unchanged since the first installs
          id: '/',
          start_url: '/pos',
          scope: '/',
          display: 'standalone',
          background_color: COLORS.paper,
          theme_color: COLORS['brand-900'],
          categories: ['business', 'food', 'productivity'],
          icons: [
               { src: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
               { src: '/icon-192.png', type: 'image/png', sizes: '192x192' },
               { src: '/icon-512.png', type: 'image/png', sizes: '512x512' },
               // Android crops icons to its own shape: full-bleed, the logo inside the safe circle
               {
                    src: '/icon-maskable-512.png',
                    type: 'image/png',
                    sizes: '512x512',
                    purpose: 'maskable',
               },
          ],
     }
}
