import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

/**
 * The one public address of the site, e.g. "tok-scan.store" (no https://, no www).
 * Set it on Vercel ONLY after the domain's DNS points to Vercel — otherwise these redirects would
 * send visitors from the working vercel.app address to a domain that doesn't serve the site yet.
 * Changing it needs a redeploy (redirects are built in at build time).
 */
const canonicalHost = process.env.CANONICAL_HOST?.trim().toLowerCase()

/** Other addresses that should permanently forward to the canonical one. */
const aliasHosts = canonicalHost ? ['tok-scans.vercel.app', `www.${canonicalHost}`] : []

/**
 * This build's id, for the service worker's version (src/shared/pwa/service-worker.ts): the
 * commit on Vercel, else the build time, so every deploy (Vercel or not) updates the worker.
 */
const buildId =
     process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
     process.env.VERCEL_DEPLOYMENT_ID?.trim() ||
     `build-${Date.now().toString(36)}`

const nextConfig: NextConfig = {
     // Written into the code at build time (not a secret)
     env: { TOK_BUILD_ID: buildId },
     // tok-scans.vercel.app/... and www.tok-scan.store/... → https://tok-scan.store/... (308, keeps the path)
     // Preview deployments have their own *.vercel.app addresses and are not affected.
     async redirects() {
          // One console for tok-scan staff: Payload's dashboard (/admin) opens /console instead.
          // Payload's record pages (/admin/collections/…) stay for editing raw data.
          const consoleHome = { source: '/admin', destination: '/console', permanent: false }
          if (!canonicalHost) return [consoleHome]
          return [
               consoleHome,
               ...aliasHosts.map((host) => ({
                    source: '/:path*',
                    has: [{ type: 'host' as const, value: host }],
                    destination: `https://${canonicalHost}/:path*`,
                    permanent: true,
               })),
          ]
     },
     // Staff log in at their own address, /admin/login: it shows tok-scan's login in staff mode
     // (no Google, no free trial; then the console) instead of Payload's login page.
     async rewrites() {
          return {
               beforeFiles: [{ source: '/admin/login', destination: '/login?next=%2Fconsole' }],
               afterFiles: [],
               fallback: [],
          }
     },
     images: {
          localPatterns: [
               {
                    pathname: '/api/media/file/**',
               },
               // The guide pages' screenshots (public/guides, yarn screens:guides)
               { pathname: '/guides/**' },
          ],
          // With Payload's serverURL set, media URLs are absolute (https://tok-scan.store/api/media/file/…)
          remotePatterns: canonicalHost
               ? [{ protocol: 'https', hostname: canonicalHost, pathname: '/api/media/file/**' }]
               : [],
     },
     webpack: (webpackConfig) => {
          webpackConfig.resolve.extensionAlias = {
               '.cjs': ['.cts', '.cjs'],
               '.js': ['.ts', '.tsx', '.js', '.jsx'],
               '.mjs': ['.mts', '.mjs'],
          }

          return webpackConfig
     },
     turbopack: {
          root: path.resolve(dirname),
     },
     experimental: {
          // Branded 404 for addresses that match no page (two root layouts: see app/global-not-found.tsx)
          globalNotFound: true,
          serverActions: {
               // Forms send photos to server actions (Next's default limit is 1 MB). Photos are
               // max 2 MB each and Restaurant profile can send a logo + a cover at once; 4.5 MB is
               // also Vercel's own request limit, so a bigger body would fail there anyway.
               bodySizeLimit: '4.5mb',
          },
          // Dev only: React's debug channel makes every page wait for the dev server's WebSocket
          // before it renders, so the offline POS (/pos-offline) stays blank on `yarn dev` with no
          // network (2026-12-18). Production never has it; off = offline works locally too.
          reactDebugChannel: false,
     },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
