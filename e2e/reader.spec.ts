import { expect, test, type Page } from '@playwright/test'

type Log = { loads: string[]; fills: unknown[] }
const log = (page: Page) => page.evaluate(() => (window as unknown as { log: Log }).log)
const count = (page: Page) => page.locator('.br-count')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('covers the site, with the controls in the corners and 44px targets', async ({ page }) => {
    await page.goto('/')
    const box = async (name: string, role: 'button' | 'link' = 'button') =>
      (await page.getByRole(role, { name, exact: true }).boundingBox())!
    const back = await box('All books', 'link')
    const contents = await box('Contents')
    const prev = await box('Previous page')
    const next = await box('Next page')
    expect(back.x).toBeLessThan(20)
    expect(back.y).toBeLessThan(20)
    expect(contents.x + contents.width).toBeGreaterThan(370)
    expect(contents.y).toBeLessThan(20)
    expect(prev.x).toBeLessThan(20)
    expect(prev.y + prev.height).toBeGreaterThan(824)
    expect(next.x + next.width).toBeGreaterThan(370)
    for (const target of await page.locator('.br-btn').all()) {
      const { width, height } = (await target.boundingBox())!
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
    }
    // The top controls must not run into each other.
    expect(back.x + back.width).toBeLessThanOrEqual((await page.locator('.br-tools').boundingBox())!.x)
    expect(await page.locator('.br').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  })

  test('the opening tap asks for full screen and leaving releases it', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'iPhone has no full screen for pages')
    await page.goto('/?list')
    const isFull = () => page.evaluate(() => !!document.fullscreenElement)
    await button(page, 'Open the book').click()
    await expect.poll(isFull).toBe(true)
    await page.getByRole('link', { name: 'All books' }).click()
    await expect(button(page, 'Open the book')).toBeVisible()
    await expect.poll(isFull).toBe(false)
  })

  test('the contents sheet leads to a page and closes', async ({ page }) => {
    await page.goto('/')
    await button(page, 'Contents').click()
    await page.getByRole('button', { name: 'Part two 18' }).click()
    await expect(count(page)).toHaveText('20 / 40')
    await expect(page.getByRole('navigation')).toHaveCount(0)
  })

  test('the feed loads ahead inside its own scroller and drops far pages without a jump', async ({ page }) => {
    await page.goto('/?mode=feed&page=10')
    await expect(page.locator('[data-slot="10"] h2')).toBeInViewport()
    await expect(count(page)).toHaveText('10 / 40')
    // Page 12 is off the screen, and there already.
    await expect(page.locator('[data-slot="12"] h2')).toHaveCount(1)
    await expect(page.locator('[data-slot="12"] h2')).not.toBeInViewport()
    expect((await log(page)).loads.length).toBeLessThan(12)

    const height = () => page.locator('.br').evaluate((el) => el.scrollHeight)
    await page.mouse.move(195, 400)
    await page.mouse.wheel(0, 1200)
    await expect(count(page)).not.toHaveText('10 / 40')
    const before = await height()
    await button(page, 'Contents').click()
    await page.getByRole('button', { name: 'Part two 18' }).click()
    await expect(count(page)).toHaveText('20 / 40')
    await expect(page.locator('[data-slot="20"] h2')).toBeInViewport()
    await expect(page.locator('[data-slot="10"] h2')).toHaveCount(0)
    expect(Math.abs((await height()) - before)).toBeLessThan(400)
  })
})

test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('shows a spread beside the docked contents', async ({ page }) => {
    await page.goto('/?page=4')
    await expect(page.getByRole('heading')).toHaveText(['en page 4', 'en page 5'])
    await expect(page.getByRole('navigation', { name: 'Contents' })).toBeVisible()
    await button(page, 'Next page').click()
    await expect(page.getByRole('heading')).toHaveText(['en page 6', 'en page 7'])
  })

  test('contents rows inside a page follow their link or their printed number', async ({ page }) => {
    await page.goto('/?page=2')
    await page.getByText('Nine').click()
    await expect(count(page)).toHaveText('9 / 40')
    await page.goto('/?page=2')
    await page.getByText('Printed ten').click()
    await expect(count(page)).toHaveText('12 / 40')
  })

  test('blanks take the saved values and report changes', async ({ page }) => {
    await page.goto('/')
    const name = page.getByRole('textbox', { name: 'Name' })
    await expect(name).toHaveValue('Saved')
    await name.fill('New')
    await page.getByRole('checkbox', { name: 'Done' }).check()
    expect((await log(page)).fills).toEqual([
      { field: '1.0', value: 'New', done: false },
      { field: '1.0', value: 'New', done: true },
      { field: '1.1', value: true, done: false },
      { field: '1.1', value: true, done: true }
    ])
    // The values come back after the page was away.
    await button(page, 'Next page').click()
    await button(page, 'Previous page').click()
    await expect(name).toHaveValue('New')
  })

  test('switches the language and the mode in place', async ({ page }) => {
    await page.goto('/?page=8')
    await button(page, 'Continuous').click()
    await expect(page.locator('[data-slot="8"] h2')).toBeInViewport()
    await expect(count(page)).toHaveText('8 / 40')
    await button(page, 'Português').click()
    await expect(page.locator('[data-slot="8"] h2')).toHaveText('pt page 8')
    await expect(count(page)).toHaveText('8 / 40')
  })

  test('a page that failed offers another try', async ({ page }) => {
    await page.goto('/?broken')
    await button(page, 'The page did not load. Try again').click()
    await expect(page.getByRole('heading')).toHaveText('en page 1')
  })
})
