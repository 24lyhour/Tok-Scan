/**
 * Landing page extras: cookie consent banner and the TOKSCAN assistant (UI preview).
 */
import { expect, test } from '@playwright/test'

const shots = process.env.E2E_SCREENSHOTS // optional folder for screenshots

test('cookie banner: both choices work and are remembered', async ({ page }) => {
     await page.goto('/')
     const banner = page.getByRole('region', { name: 'Cookie consent' })
     await expect(banner).toBeVisible()
     await page.getByRole('button', { name: 'Essential only' }).click()
     await expect(banner).toBeHidden()

     const cookies = await page.context().cookies()
     expect(cookies.find((c) => c.name === 'tok-consent')?.value).toBe('essential')

     await page.reload()
     await expect(page.getByRole('region', { name: 'Cookie consent' })).toHaveCount(0)
})

test('TOKSCAN: greeting, answers, full screen', async ({ page }) => {
     await page.goto('/')

     // Greeting waves hello on first open — together with the cookie banner
     const greeting = page.getByText('How can tok-scan help you?')
     await expect(greeting).toBeVisible({ timeout: 5000 })
     await expect(page.getByRole('region', { name: 'Cookie consent' })).toBeVisible()
     if (shots) await page.screenshot({ path: `${shots}/tokscan-first-open.png` })
     await page.getByRole('button', { name: 'Accept all' }).click()
     await greeting.click()

     const chat = page.getByRole('dialog', { name: 'TOKSCAN' })
     await expect(chat).toBeVisible()

     // Suggested question → ready-made answer with the real starting price
     await page.getByRole('button', { name: 'How much does it cost?' }).click()
     await expect(chat.getByText(/Plans start at \$19/)).toBeVisible()

     // Typed question → matched by keywords
     await page.getByRole('textbox', { name: 'Ask TOKSCAN…' }).fill('Can guests pay with ABA?')
     await page.keyboard.press('Enter')
     await expect(chat.getByText(/your own ABA PayWay account/)).toBeVisible()

     // Full screen: fills the window, page behind stops scrolling
     await page.getByRole('button', { name: 'Full screen' }).click()
     const viewport = page.viewportSize()!
     const box = (await chat.boundingBox())!
     expect(box.width).toBe(viewport.width)
     expect(box.height).toBe(viewport.height)
     expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden')
     if (shots) await page.screenshot({ path: `${shots}/tokscan-fullscreen.png` })

     // Esc: leave full screen first, then close
     await page.keyboard.press('Escape')
     await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible()
     expect(await page.evaluate(() => document.body.style.overflow)).toBe('')
     await page.keyboard.press('Escape')
     await expect(chat).toBeHidden()
     await expect(page.getByRole('button', { name: 'Chat with TOKSCAN' })).toBeFocused()

     // Greeting only once per session
     await page.reload()
     await page.waitForTimeout(2500)
     await expect(page.getByText('How can tok-scan help you?')).toHaveCount(0)
})

test('TOKSCAN full screen on a phone', async ({ browser }) => {
     const context = await browser.newContext({
          viewport: { width: 390, height: 844 },
          isMobile: true,
     })
     await context.addCookies([{ name: 'tok-consent', value: 'all', url: 'http://localhost:3000' }])
     const page = await context.newPage()
     await page.goto('/')
     await page.getByRole('button', { name: 'Chat with TOKSCAN' }).click()
     await page.getByRole('button', { name: 'Full screen' }).click()
     // Wait for the grow animation to finish before measuring
     const dialog = page.getByRole('dialog', { name: 'TOKSCAN' })
     await expect.poll(async () => (await dialog.boundingBox())?.width).toBe(390)
     if (shots) await page.screenshot({ path: `${shots}/tokscan-fullscreen-phone.png` })
     await context.close()
})

test('phone, first open: greeting sits above the cookie banner', async ({ browser }) => {
     const context = await browser.newContext({
          viewport: { width: 390, height: 844 },
          isMobile: true,
     })
     const page = await context.newPage()
     await page.goto('/')
     const banner = page.getByRole('region', { name: 'Cookie consent' })
     const launcher = page.getByRole('button', { name: 'Chat with TOKSCAN' })
     await expect(page.getByText('How can tok-scan help you?')).toBeVisible({ timeout: 5000 })
     await page.waitForTimeout(400) // let the button glide into place
     const bannerTop = (await banner.boundingBox())!.y
     const launcherBottom =
          (await launcher.boundingBox())!.y + (await launcher.boundingBox())!.height
     expect(launcherBottom).toBeLessThanOrEqual(bannerTop)
     if (shots) await page.screenshot({ path: `${shots}/tokscan-first-open-phone.png` })

     // After the choice the button drops back to the corner
     await page.getByRole('button', { name: 'Accept all' }).click()
     await page.waitForTimeout(400)
     const box = (await launcher.boundingBox())!
     expect(844 - (box.y + box.height)).toBeLessThan(40)
     await context.close()
})

test('SEO: Khmer and Chinese home pages have their own URLs, linked by hreflang', async ({
     page,
     context,
}) => {
     await context.clearCookies()
     await page.goto('/')
     // The language switch moves to the language's own URL
     await page
          .getByRole('group', { name: /language/i })
          .first()
          .getByRole('button', { name: 'ខ្មែរ' })
          .click()
     await expect(page).toHaveURL(/\/km$/)
     await expect(page.locator('html')).toHaveAttribute('lang', 'km')
     await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/km$/)
     await expect(page.locator('link[rel="alternate"][hreflang="zh"]')).toHaveAttribute(
          'href',
          /\/zh$/,
     )
     // The QR menu section and the FAQ answer with the price
     await expect(page.locator('#qr-menu')).toBeVisible()
     await page.goto('/zh')
     await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
})

test('SEO: the hero heading holds the keywords; footer links reach every language and the legal pages', async ({
     page,
     context,
}) => {
     await context.clearCookies()
     await page.goto('/')
     await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          /QR menu, POS & billing for restaurants & cafés in Cambodia\s+Scan\. Order\. Pay\. Every table\./,
     )

     const footer = page.locator('footer')
     await expect(footer.getByRole('link', { name: 'ខ្មែរ' })).toHaveAttribute('href', '/km')
     await expect(footer.getByRole('link', { name: '中文' })).toHaveAttribute('href', '/zh')

     // Privacy: own title + canonical; the menu's section links go back through the home page
     await footer.getByRole('link', { name: 'Privacy' }).click()
     await expect(page).toHaveURL(/\/privacy$/)
     await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible()
     await expect(page).toHaveTitle('Privacy Policy · tok-scan')
     await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/privacy$/)
     await expect(page.locator('footer').getByRole('link', { name: 'Pricing' })).toHaveAttribute(
          'href',
          '/#pricing',
     )

     // Terms, in Khmer after choosing ខ្មែរ in the footer
     await page.goto('/terms')
     await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible()
     await page.locator('footer').getByRole('link', { name: 'ខ្មែរ' }).click()
     await expect(page).toHaveURL(/\/km$/)
     await page.goto('/terms')
     await expect(page.getByRole('heading', { level: 1, name: 'លក្ខខណ្ឌប្រើប្រាស់' })).toBeVisible()
     await context.clearCookies()
})

test('SEO: the digital menu guide — its own page in 3 languages, linked from the home page', async ({
     page,
     context,
}) => {
     await context.clearCookies()
     await page.goto('/')
     // The home page links to it (QR menu section and footer)
     await page.getByRole('link', { name: 'What is a digital menu? Read the guide' }).click()
     await expect(page).toHaveURL(/\/digital-menu-cambodia$/)
     await expect(page).toHaveTitle('Digital Menu for Restaurants in Cambodia | tok-scan')
     await expect(
          page.getByRole('heading', { level: 1, name: 'Digital menu for restaurants in Cambodia' }),
     ).toBeVisible()
     await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          'href',
          /\/digital-menu-cambodia$/,
     )
     await expect(page.locator('link[rel="alternate"][hreflang="km"]')).toHaveAttribute(
          'href',
          /\/km\/digital-menu-cambodia$/,
     )
     // FAQ + breadcrumb for Google
     const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents()
     expect(jsonLd.join()).toContain('"FAQPage"')
     expect(jsonLd.join()).toContain('"BreadcrumbList"')
     // The answers say the real starting price
     await page.getByText('How much does a digital menu cost in Cambodia?').click()
     await expect(page.getByText(/tok-scan plans start at \$\d+ per month/)).toBeVisible()

     // The language switch goes to the same guide in Khmer
     await page
          .getByRole('group', { name: /language/i })
          .first()
          .getByRole('button', { name: 'ខ្មែរ' })
          .click()
     await expect(page).toHaveURL(/\/km\/digital-menu-cambodia$/)
     await expect(page.locator('html')).toHaveAttribute('lang', 'km')
     await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          'ម៉ឺនុយឌីជីថលសម្រាប់ភោជនីយដ្ឋាននៅកម្ពុជា',
     )
     // …and its footer links stay in Khmer
     await expect(page.locator('footer').getByRole('link', { name: 'ម៉ឺនុយឌីជីថល' })).toHaveAttribute(
          'href',
          '/km/digital-menu-cambodia',
     )
     await context.clearCookies()
})

test('every guide shows a real screenshot of tok-scan, in the page’s language', async ({
     page,
     request,
}) => {
     const guides: [string, string, RegExp][] = [
          ['/digital-menu-cambodia', 'digitalMenu', /guest menu on a phone/],
          ['/restaurant-pos-cambodia', 'restaurantPos', /^The tok-scan POS/],
          ['/cash-drawer-cambodia', 'cashDrawer', /cash drawer: float/],
          ['/kitchen-display-cambodia', 'kitchenDisplay', /kitchen display: new orders/],
          ['/restaurant-staff-management-cambodia', 'staffShifts', /^tok-scan Staff/],
          ['/khqr-payment-cambodia', 'khqrPayments', /^Paying by KHQR/],
          ['/restaurant-sales-reports-cambodia', 'salesReports', /Sales Reports: the last 7 days/],
          ['/multi-outlet-restaurant-cambodia', 'multiOutlet', /^Switching branch/],
          ['/split-bill-cashier-cambodia', 'splitPayments', /^Splitting a bill/],
     ]
     for (const [path, id, alt] of guides) {
          await page.goto(path)
          const img = page.getByRole('img', { name: alt })
          await expect(img).toBeVisible()
          // Loaded (not a broken picture)
          await expect
               .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
               .toBeGreaterThan(0)
          for (const lang of ['en', 'km', 'zh'])
               expect((await request.get(`/guides/${id}.${lang}.webp`)).ok()).toBe(true)
     }
     // The Khmer page shows the Khmer screenshot
     await page.goto('/km/restaurant-pos-cambodia')
     await expect(page.getByRole('img', { name: /^POS tok-scan/ })).toHaveAttribute(
          'src',
          /restaurantPos\.km\.webp/,
     )
})
