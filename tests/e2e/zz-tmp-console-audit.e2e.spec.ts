import { writeFileSync } from 'node:fs'

import { type Page, test } from '@playwright/test'

import { apiLogin } from '../helpers/api-login'
import {
     createTestPendingOrg,
     ensureTestSuperAdmin,
     resetTestOwner,
     testSuperAdmin,
} from '../helpers/test-owner'

const dir = '/private/tmp/claude-501/s/561503204977/scratchpad/console'
const SIZES = [
     ['desk', 1440, 900],
     ['laptop', 1024, 768],
     ['phone', 390, 844],
] as const
const LOCALES = ['en', 'km', 'zh'] as const

/** Layout problems: page wider than the screen, text cut off, boxes overlapping their neighbours */
async function problems(page: Page) {
     return page.evaluate(() => {
          const out: string[] = []
          const vw = document.documentElement.clientWidth
          if (document.documentElement.scrollWidth > vw + 1)
               out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${vw}`)
          const label = (el: Element) =>
               `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} "${(el.textContent ?? '').trim().slice(0, 40)}"`
          for (const el of document.querySelectorAll<HTMLElement>('body *')) {
               const style = getComputedStyle(el)
               if (style.display === 'none' || style.visibility === 'hidden') continue
               const r = el.getBoundingClientRect()
               if (!r.width || !r.height) continue
               // Off the right edge of the screen (not inside a scroller)
               if (r.right > vw + 1 && !el.closest('[class*="overflow-x"],table,[role="dialog"]'))
                    out.push(`off screen (${Math.round(r.right)}px): ${label(el)}`)
               // Text cut off: a leaf whose text is wider than its box, nothing to scroll it
               if (
                    el.children.length === 0 &&
                    (el.textContent ?? '').trim() &&
                    el.scrollWidth > el.clientWidth + 2 &&
                    style.overflowX !== 'auto' &&
                    style.overflowX !== 'scroll' &&
                    style.textOverflow !== 'ellipsis'
               )
                    out.push(`text overflows its box: ${label(el)}`)
          }
          // Buttons / links overlapping each other
          const hits = [...document.querySelectorAll<HTMLElement>('button, a, h1, h2, h3')].filter(
               (el) => {
                    const s = getComputedStyle(el)
                    const r = el.getBoundingClientRect()
                    return s.visibility !== 'hidden' && r.width > 0 && r.height > 0
               },
          )
          for (let i = 0; i < hits.length; i++)
               for (let j = i + 1; j < hits.length; j++) {
                    const a = hits[i]!.getBoundingClientRect()
                    const b = hits[j]!.getBoundingClientRect()
                    if (hits[i]!.contains(hits[j]!) || hits[j]!.contains(hits[i]!)) continue
                    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
                    const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
                    if (x > 4 && y > 4)
                         out.push(`overlap: ${label(hits[i]!)} × ${label(hits[j]!)}`)
               }
          return [...new Set(out)].slice(0, 25)
     })
}

test('console audit', async ({ page, context }) => {
     test.setTimeout(900_000)
     await ensureTestSuperAdmin()
     await resetTestOwner()
     await createTestPendingOrg()
     await apiLogin(page, testSuperAdmin)
     await page.goto('/console/organizations')
     const edit = await page
          .locator('a[href*="/console/organizations/"][href$="/edit"]')
          .first()
          .getAttribute('href')
          .catch(() => null)
     const routes = [
          ['overview', '/console'],
          ['organizations', '/console/organizations'],
          ['approvals', '/console/approvals'],
          ['gateways', '/console/gateways'],
          ...(edit ? [['edit', edit] as const] : []),
     ] as const
     const report: string[] = [`edit link: ${edit}`]
     for (const locale of LOCALES) {
          await context.addCookies([{ name: 'tok-locale', value: locale, url: 'http://localhost:3000' }])
          for (const [size, w, h] of SIZES) {
               await page.setViewportSize({ width: w, height: h })
               for (const [name, path] of routes) {
                    await page.goto(path)
                    await page.waitForLoadState('networkidle')
                    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
                    await page.waitForTimeout(400)
                    const found = await problems(page)
                    report.push(`## ${name} ${size} ${locale} (${page.url()})`, ...found.map((f) => `- ${f}`))
                    if (locale === 'en' || size !== 'laptop')
                         await page.screenshot({
                              path: `${dir}/${name}-${size}-${locale}.png`,
                              fullPage: true,
                         })
               }
          }
     }
     writeFileSync(`${dir}/report.md`, report.join('\n'))
})
