/**
 * IndexNow (decided 2026-12-07): tell Bing and the other IndexNow search engines (Yandex, Seznam,
 * Naver…) about every page in the live sitemap, in one request — run after a deploy that adds or
 * changes public pages:
 *
 *   yarn seo:indexnow                       # https://tok-scan.store
 *   SITE=https://example.com yarn seo:indexnow
 *
 * The key proves the site is ours: it is served at /<key>.txt (public/). Google does not use
 * IndexNow — request indexing in Search Console for Google.
 */
const KEY = 'c6da6f90261537ea09dda01565ae2048'
const SITE = (process.env.SITE ?? 'https://tok-scan.store').replace(/\/$/, '')

async function main() {
     const keyLocation = `${SITE}/${KEY}.txt`
     const served = await fetch(keyLocation).then((r) => (r.ok ? r.text() : ''))
     if (served.trim() !== KEY) {
          throw new Error(`The key file is not live at ${keyLocation} yet: deploy first.`)
     }
     const sitemap = await fetch(`${SITE}/sitemap.xml`).then((r) => r.text())
     const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!)
     if (!urlList.length) throw new Error('No pages found in the sitemap.')

     const response = await fetch('https://api.indexnow.org/indexnow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation, urlList }),
     })
     // 200 = received, 202 = received (the key is checked later)
     if (response.status !== 200 && response.status !== 202) {
          throw new Error(`IndexNow answered ${response.status}: ${await response.text()}`)
     }
     console.log(`IndexNow: ${urlList.length} pages sent (${response.status}).`)
     for (const url of urlList) console.log(`  ${url}`)
}

main().catch((error: unknown) => {
     console.error(error instanceof Error ? error.message : error)
     process.exit(1)
})
