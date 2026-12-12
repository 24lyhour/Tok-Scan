import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { migrations } from './migrations'
import {
     adminComponents,
     adminI18n,
     collections,
     emailAdapter,
     globals,
     localization,
     Admins,
     plugins,
} from './modules'
import { getServerURL } from './shared/config/server-url'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
     admin: {
          // Payload's admin (/admin/collections/…) = tok-scan staff only; owners use their own app
          user: Admins.slug,
          // tok-scan super-admin console: logo + platform overview (src/modules/super-admin)
          components: adminComponents,
          importMap: {
               baseDir: path.resolve(dirname),
          },
          // tok-scan branding in the admin tab (same icon files as the website, in /public)
          meta: {
               titleSuffix: '· tok·scan',
               icons: {
                    icon: [
                         { url: '/favicon.ico', sizes: '48x48' },
                         { url: '/favicon.svg', type: 'image/svg+xml' },
                    ],
                    apple: { url: '/apple-touch-icon.png', sizes: '180x180' },
               },
          },
     },
     collections,
     // Platform-wide single records: tok-scan's own payment account (console → Payment gateways)
     globals,
     // Content languages (menu, receipts…): en · km · zh — src/modules/core/i18n/localization.ts
     localization,
     // Admin UI languages: en · zh — src/modules/core/i18n/admin-i18n.ts
     i18n: adminI18n,
     editor: lexicalEditor(),
     secret: process.env.PAYLOAD_SECRET || '',
     // https://tok-scan.store in production: absolute API/media/admin/email links + cookie CSRF check
     serverURL: getServerURL(),
     typescript: {
          outputFile: path.resolve(dirname, 'payload-types.ts'),
     },
     db: postgresAdapter({
          // Serverless + Neon (decided 2026-12-09): Neon suspends an idle database (~5 min) and drops
          // its connections; a pooled one kept open hangs the next request ~60 s (a 500). So: close
          // idle connections early, never wait long for a new one, and keep few per instance (use
          // Neon's pooled `-pooler` URL in production).
          pool: {
               connectionString: process.env.DATABASE_URL || '',
               max: Number(process.env.DATABASE_POOL_MAX) || 5,
               idleTimeoutMillis: 30_000,
               connectionTimeoutMillis: 15_000,
               keepAlive: true,
          },
          // Production (Vercel) never auto-pushes the schema: pending migrations in src/migrations
          // run on start-up instead. After changing collections: `yarn payload migrate:create <name>`.
          prodMigrations: migrations,
     }),
     sharp,
     plugins,
     // Resend in production (RESEND_API_KEY); without a key, emails are printed to the terminal
     email: emailAdapter,
})
