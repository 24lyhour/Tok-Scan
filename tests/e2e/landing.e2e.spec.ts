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
     // Development only: Next's dev tools badge can sit bottom-right, over the chat button
     await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })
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

test('any device: install steps per system, this device marked, one-tap install', async ({
     page,
}) => {
     await page.goto('/')
     const section = page.locator('#devices')
     await section.scrollIntoViewIfNeeded()
     await expect(
          section.getByRole('heading', {
               name: 'Start today on the phones and laptops you already own',
          }),
     ).toBeVisible()
     await expect(section.locator('[data-device]')).toHaveCount(4)
     await expect(section.getByText('Tap “Install app”')).toBeVisible()
     await expect(section.getByText('Safari: File → Add to Dock')).toBeVisible()

     // Playwright's desktop Chrome says Windows → that card is "This device"
     await expect(section.locator('[data-device="windows"]')).toContainText('This device')
     await expect(section.locator('[data-device="android"]')).not.toContainText('This device')

     // Store buttons only when their links are set (.env: GOOGLE_PLAY_URL, MICROSOFT_STORE_URL)
     const storeLinks = [process.env.GOOGLE_PLAY_URL, process.env.MICROSOFT_STORE_URL].filter(
          (url) => url?.trim().startsWith('https://'),
     ).length
     await expect(section.getByRole('link', { name: /Google Play|Microsoft Store/ })).toHaveCount(
          storeLinks,
     )
     // No install offer yet → no Install button
     const install = section.getByRole('button', { name: 'Install tok-scan' })
     await expect(install).toHaveCount(0)

     // The browser offers install → the button opens the browser's install window, once
     await page.evaluate(() => {
          const offer = Object.assign(new Event('beforeinstallprompt'), {
               prompt: async () => {
                    ;(window as unknown as { prompted: number }).prompted =
                         ((window as unknown as { prompted?: number }).prompted ?? 0) + 1
               },
               userChoice: Promise.resolve({ outcome: 'accepted' }),
          })
          window.dispatchEvent(offer)
     })
     await install.click()
     expect(await page.evaluate(() => (window as unknown as { prompted: number }).prompted)).toBe(1)
     await expect(install).toHaveCount(0)

     // What the installed app does on its own: no internet (honest: it needs the internet), speed, updates
     await expect(section.locator('[data-device-point]')).toHaveCount(3)
     await expect(
          section.getByRole('heading', { name: 'Internet drops? No confusion' }),
     ).toBeVisible()
     await expect(
          section.getByText(/clear “You’re offline” notice instead of an error/),
     ).toBeVisible()
     await expect(page.getByText('Does tok-scan work without internet?')).toBeVisible()

     // Footer link and FAQ
     await expect(page.getByRole('link', { name: 'Install the app' })).toHaveAttribute(
          'href',
          '#devices',
     )
     await expect(
          page.getByText('Is there a tok-scan app for Android, iPhone, Windows or Mac?'),
     ).toBeVisible()

     // Khmer and Chinese
     await page.goto('/km')
     await expect(
          page.getByRole('heading', { name: 'ចាប់ផ្តើមថ្ងៃនេះ លើទូរសព្ទ និងកុំព្យូទ័រដែលអ្នកមានស្រាប់' }),
     ).toBeAttached()
     await page.goto('/zh')
     await expect(
          page.getByRole('heading', { name: '今天就能用，用您现有的手机和电脑' }),
     ).toBeAttached()
     await page.goto('/')
})

test('Telegram alerts: receipts, refunds, daily report and shifts, with a sample chat', async ({
     page,
}) => {
     await page.goto('/')
     const section = page.locator('#alerts')
     await section.scrollIntoViewIfNeeded()
     await expect(
          section.getByRole('heading', {
               name: 'Know your sales from anywhere, without calling the shop',
          }),
     ).toBeVisible()
     await expect(section.locator('[data-alert]')).toHaveCount(4)
     await expect(
          section.getByRole('heading', { name: 'Close the day without counting' }),
     ).toBeVisible()
     await expect(section.getByText('🧾 $15.00 paid · KHQR + Cash')).toBeVisible()
     await expect(section.getByText('Sales summary.xlsx')).toBeVisible()
     if (shots) await section.screenshot({ path: `${shots}/telegram-alerts.png` })

     // The report step says it, the footer links to it, the FAQ answers it
     await expect(
          page.getByText('Export to Excel, or get it on Telegram every night.'),
     ).toBeAttached()
     await expect(page.getByRole('link', { name: 'Telegram alerts' })).toHaveAttribute(
          'href',
          '#alerts',
     )
     await expect(page.getByText('Can I get my sales and receipts on Telegram?')).toBeVisible()

     await page.goto('/km')
     await expect(
          page.getByRole('heading', { name: 'ដឹងពីការលក់ពីគ្រប់ទីកន្លែង ដោយមិនចាំបាច់ទូរសព្ទទៅហាង' }),
     ).toBeAttached()
     await page.goto('/zh')
     await expect(
          page.getByRole('heading', { name: '随时随地掌握销售，不用打电话问店里' }),
     ).toBeAttached()
     await page.goto('/')
})

test('install button: the offer sent before the page has started still shows it', async ({
     page,
}) => {
     // Chrome sends its install offer once, often before React starts: send it that early
     await page.addInitScript(() => {
          document.addEventListener('DOMContentLoaded', () => {
               const offer = Object.assign(new Event('beforeinstallprompt'), {
                    prompt: async () => {
                         ;(window as unknown as { prompted: boolean }).prompted = true
                    },
                    userChoice: Promise.resolve({ outcome: 'accepted' }),
               })
               window.dispatchEvent(offer)
          })
     })
     await page.goto('/')
     const install = page.locator('#devices').getByRole('button', { name: 'Install tok-scan' })
     await install.scrollIntoViewIfNeeded()
     await install.click()
     expect(await page.evaluate(() => (window as unknown as { prompted: boolean }).prompted)).toBe(
          true,
     )
     await expect(install).toHaveCount(0)
})

test('header: "Get the app" goes to the install section; the menu stays on one line', async ({
     browser,
}) => {
     const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
     await context.addCookies([{ name: 'tok-consent', value: 'all', url: 'http://localhost:3000' }])
     const page = await context.newPage()
     // Every language: no menu item, logo, language switch or button wraps onto 2 lines
     for (const path of ['/km', '/zh', '/']) {
          // /km and /zh remember their language: back to English for the home page
          if (path === '/') {
               await context.addCookies([
                    { name: 'tok-locale', value: 'en', url: 'http://localhost:3000' },
               ])
          }
          await page.goto(path)
          const tallest = await page
               .locator('header nav a, header a[href="/login"]')
               .evaluateAll((items) =>
                    Math.max(...items.map((a) => a.getBoundingClientRect().height)),
               )
          expect(tallest, path).toBeLessThan(40)
     }
     const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', {
          name: 'Get the app',
     })
     await expect(link).toHaveAttribute('href', '#devices')
     await link.click()
     await expect(page).toHaveURL(/#devices$/)
     await expect(page.locator('#devices').getByRole('heading', { level: 2 })).toBeInViewport()

     // Smaller laptops, tablets and phones: in the ☰ menu
     await page.setViewportSize({ width: 1024, height: 800 })
     await page.goto('/')
     await page.getByRole('button', { name: 'Open menu' }).click()
     await expect(page.getByRole('dialog').getByRole('link', { name: 'Get the app' })).toBeVisible()
     await context.close()
})

test('why owners choose tok-scan: 4 business results right after the hero', async ({ page }) => {
     await page.goto('/')
     const section = page.locator('#benefits')
     await expect(
          section.getByRole('heading', {
               name: 'Less cash lost. Faster service. Clear numbers every night.',
          }),
     ).toBeAttached()
     await expect(section.locator('[data-benefit]')).toHaveCount(4)
     await expect(section.getByRole('heading', { name: 'Stop cash going missing' })).toBeAttached()
     await expect(section.getByText('Cash drawer per cashier')).toBeAttached()
     // Straight after the hero: the first section of the page after it
     const order = await page
          .locator('main > section')
          .evaluateAll((sections) => sections.map((s) => s.id))
     expect(order.indexOf('benefits')).toBe(1)

     await page.goto('/km')
     await expect(page.getByRole('heading', { name: 'បញ្ឈប់ការបាត់សាច់ប្រាក់' })).toBeAttached()
     await page.goto('/zh')
     await expect(page.getByRole('heading', { name: '杜绝现金流失' })).toBeAttached()
     await page.goto('/')
})

test('before / after: 5 everyday problems next to tok-scan, after "Made for"', async ({ page }) => {
     await page.goto('/')
     const section = page.locator('#before-after')
     await expect(
          section.getByRole('heading', { name: 'From paper and guesswork to clear, live numbers' }),
     ).toBeAttached()
     await expect(section.locator('[data-row]')).toHaveCount(5)
     const cash = section.locator('[data-row="cash"]')
     await expect(cash).toContainText('Cash is counted at night, and nobody knows who is short.')
     await expect(cash).toContainText('short or over shows at once')
     const order = await page
          .locator('main > section')
          .evaluateAll((sections) => sections.map((s) => s.id))
     expect(order.indexOf('before-after')).toBe(order.indexOf('made-for') + 1)

     await page.goto('/km')
     await expect(
          page.getByRole('heading', { name: 'ពីក្រដាស និងការស្មាន ទៅជាលេខច្បាស់ និងផ្ទាល់' }),
     ).toBeAttached()
     await page.goto('/zh')
     await expect(
          page.getByRole('heading', { name: '从纸笔和猜测，到清楚的实时数字' }),
     ).toBeAttached()
     await page.goto('/')
})

test('start with no risk: trial, setup, data, contract and Telegram help, after Pricing', async ({
     page,
}) => {
     await page.goto('/')
     const section = page.locator('#start')
     await expect(
          section.getByRole('heading', { name: 'Try it on your busiest night before you pay' }),
     ).toBeAttached()
     await expect(section.locator('[data-trust]')).toHaveCount(4)
     await expect(
          section.getByRole('heading', { name: 'Free for 14 days, no card' }),
     ).toBeAttached()
     await expect(section.getByRole('heading', { name: 'Your data stays yours' })).toBeAttached()
     // Help: the tok-scan team's Telegram, in a new tab
     const help = section.getByRole('link', { name: 'Message us on Telegram' })
     await expect(help).toHaveAttribute('href', /^https:\/\/t\.me\//)
     await expect(help).toHaveAttribute('target', '_blank')
     const order = await page
          .locator('main > section')
          .evaluateAll((sections) => sections.map((s) => s.id))
     expect(order.indexOf('start')).toBe(order.indexOf('pricing') + 1)

     await page.goto('/km')
     await expect(
          page.getByRole('heading', { name: 'សាកល្បងនៅយប់ដែលរវល់បំផុត មុននឹងបង់ប្រាក់' }),
     ).toBeAttached()
     await page.goto('/zh')
     await expect(
          page.getByRole('heading', { name: '先在最忙的晚上试用，再决定付费' }),
     ).toBeAttached()
     await page.goto('/')
})

test('see tok-scan in action: real screens in tabs, in the visitor’s language', async ({
     page,
}) => {
     await page.goto('/')
     const section = page.locator('#screens')
     await expect(
          section.getByRole('heading', { name: 'See what your team uses every day' }),
     ).toBeAttached()
     const tabs = section.getByRole('tab')
     await expect(tabs).toHaveCount(6)
     // The guest's menu first: its real screenshot, in English
     await expect(section.getByRole('tab', { name: 'QR menu' })).toHaveAttribute(
          'aria-selected',
          'true',
     )
     const menu = section.getByRole('tabpanel', { name: 'QR menu' })
     await expect(menu.getByRole('img')).toHaveAttribute('src', /digitalMenu\.en\.webp/)

     // A click opens the POS; the arrow keys move on to the kitchen
     await section.getByRole('tab', { name: 'POS' }).click()
     const pos = section.getByRole('tabpanel', { name: 'POS' })
     await pos.scrollIntoViewIfNeeded()
     await expect(pos.getByRole('img')).toBeVisible()
     await expect(pos.getByRole('img')).toHaveAttribute('src', /restaurantPos\.en\.webp/)
     await expect(menu).toBeHidden()
     await page.keyboard.press('ArrowRight')
     await expect(section.getByRole('tab', { name: 'Kitchen' })).toBeFocused()
     await expect(section.getByRole('tabpanel', { name: 'Kitchen' })).toBeVisible()
     await expect(
          section
               .getByRole('tabpanel', { name: 'Kitchen' })
               .getByRole('link', { name: 'Read the guide' }),
     ).toHaveAttribute('href', '/kitchen-display-cambodia')
     // Shown after How it works
     const order = await page
          .locator('main > section')
          .evaluateAll((sections) => sections.map((s) => s.id))
     expect(order.indexOf('screens')).toBe(order.indexOf('how-it-works') + 1)

     // Khmer visitors see the Khmer screens
     await page.goto('/km')
     await expect(page.locator('#screens [data-screen="digitalMenu"] img')).toHaveAttribute(
          'src',
          /digitalMenu\.km\.webp/,
     )
     await page.goto('/')
})
