import { expect, test } from '@playwright/test'
import { unlock } from './helpers.ts'

// Downloads Pyodide from jsDelivr, so it needs the internet. Skip with SKIP_NETWORK=1.
test.skip(!!process.env.SKIP_NETWORK, 'needs the internet')
test.setTimeout(180_000)

test('Your turn: running correct code shows the output is correct; an error is explained calmly', async ({ page }) => {
  await unlock(page, ['wcd-01', 'wcd-02', 'wcd-03'])
  await page.goto('/m/what-a-computer-does/wcd-04/1')
  const n = Number((await page.locator('.position').innerText()).match(/Part \d+ of (\d+)/)![1])
  for (let p = 1; p <= n; p++) {
    await page.goto(`/m/what-a-computer-does/wcd-04/${p}`)
    if ((await page.getByRole('heading', { level: 1 }).innerText()) === 'Your turn') break
  }
  const code = page.getByLabel('Your code')
  await code.fill('print("Goodbye"')
  await page.getByRole('button', { name: 'Run the code' }).click()
  await expect(page.locator('.feedback')).toContainText('The code did not run.', { timeout: 150_000 })
  await expect(page.locator('.feedback')).toContainText('Line 1: the closing bracket ) is missing.')
  await code.fill('print("Goodbye")')
  await page.getByRole('button', { name: 'Run the code' }).click()
  await expect(page.locator('.feedback')).toContainText('The output is correct.')
})

test('Fixes.md 7: the page does not scroll while Python loads; "Loading" then "Running" appear in place', async ({ browser }) => {
  // A fresh context, so Python really downloads for the first time.
  const context = await browser.newContext({ viewport: { width: 390, height: 700 } })
  const page = await context.newPage()
  await page.goto('/m/binary-numbers/bin-01/7')
  await page.getByRole('radio').first().check()
  const run = page.getByRole('button', { name: 'Run the code' })
  await run.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  await run.click()
  await expect(page.getByText(/^Loading Python/)).toBeVisible()
  // Record scroll position until the result appears. While loading and running, it must not move.
  const positions: number[] = []
  while (!(await page.locator('.feedback').count())) {
    positions.push(await page.evaluate(() => scrollY))
    await page.waitForTimeout(200)
  }
  expect(Math.min(...positions)).toBe(before)
  expect(Math.max(...positions)).toBe(before)
  await context.close()
})
