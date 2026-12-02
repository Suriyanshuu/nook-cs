import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { partCount, unlock } from './helpers.ts'

// One test per item in Fixes.md (the item number is in each test name).

const fresh = { storageState: { cookies: [], origins: [] } }
const progress = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('calmcs.progress') ?? '{"lessons":{}}'))
const unlockAll = (page: Page) => unlock(page, ['wcd-01', 'wcd-02', 'wcd-03', 'bin-01', 'bin-02', 'bin-03'])

/** Goes to a part and waits until that screen itself has rendered. */
async function openPart(page: Page, lesson: string, p: number) {
  await page.goto(`${lesson}/${p}`)
  await expect(page.locator('.position')).toContainText(`Part ${p} of`)
}

/** Answers every Check question of a lesson with "I'm not sure — show me" (an answer, README §9). */
async function answerAllChecks(page: Page, lesson: string) {
  await openPart(page, lesson, 1)
  const n = await partCount(page)
  for (let p = 1; p <= n; p++) {
    await openPart(page, lesson, p)
    if (!(await page.locator('h1').innerText()).startsWith('Check')) continue
    await page.getByRole('radio', { name: "I'm not sure — show me" }).check()
    await page.getByRole('button', { name: 'Check my answer' }).click()
  }
}

test.describe('fresh learner', () => {
  test.use(fresh)

  test('1. opening the last screen does not complete a lesson; answering every Check does', async ({ page }) => {
    await page.goto('/m/what-a-computer-does/wcd-01/1')
    const n = await partCount(page)
    await openPart(page, '/m/what-a-computer-does/wcd-01', n)
    expect((await progress(page)).lessons['wcd-01'].completed).toBe(false)
    await expect(page.locator('main')).toContainText('The lesson is finished when every Check question has an answer.')
    await page.goto('/')
    await expect(page.getByRole('article', { name: 'Module 1: What a computer does' })).not.toContainText('Completed')

    await answerAllChecks(page, '/m/what-a-computer-does/wcd-01')
    expect((await progress(page)).lessons['wcd-01'].completed).toBe(true)
    await openPart(page, '/m/what-a-computer-does/wcd-01', n)
    await expect(page.locator('main')).toContainText('You finished Lesson 1.')
  })

  test('1. skipping stores skipped, never completed, and shows Skipped', async ({ page }) => {
    await page.goto('/m/what-a-computer-does')
    await page.getByRole('button', { name: 'Skip Lesson 1' }).click()
    const lp = (await progress(page)).lessons['wcd-01']
    expect(lp.skipped).toBe(true)
    expect(lp.completed).toBe(false)
    await expect(page.locator('article', { hasText: 'Lesson 1: Input and output' })).toContainText('Status: Skipped')
  })

  test('2. a locked lesson address redirects to the nearest open lesson, with a message', async ({ page }) => {
    await page.goto('/m/what-a-computer-does/wcd-03/4')
    await expect(page).toHaveURL(/\/m\/what-a-computer-does\/wcd-01\/1$/)
    await expect(page.getByRole('status')).toContainText('Module 1, Lesson 3 opens after you answer the Check questions of Module 1, Lesson 1, or skip Module 1, Lesson 1.')
    await expect(page.getByRole('status')).toContainText('You are now on Module 1, Lesson 1.')
    expect((await progress(page)).lessons['wcd-03']).toBeUndefined()
  })

  test('8. the not-found page has one h1 and a normal button', async ({ page }) => {
    for (const path of ['/no-such-page', '/m/no-such-module', '/m/what-a-computer-does/wcd-01/999']) {
      await page.goto(path)
      await expect(page.locator('h1')).toHaveText('This page does not exist')
      await expect(page.locator('h1')).toHaveCount(1)
      const link = page.getByRole('link', { name: 'Go to the module list' })
      await expect(link).toHaveClass(/button/)
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
  })
})

test('3. focus mode keeps Exit focus mode, Help and Settings in the lesson; Exit is within 3 Tab stops', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('calmcs.settings', JSON.stringify({ focusMode: 'on' })))
  await page.goto('/m/what-a-computer-does/wcd-01/3')
  const exit = page.getByRole('button', { name: 'Exit focus mode' })
  await expect(exit).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Help', exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Settings', exact: true })).toBeVisible()
  let reached = false
  for (let i = 0; i < 3 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = await exit.evaluate((el) => el === document.activeElement)
  }
  expect(reached).toBe(true)
  await page.keyboard.press('Enter')
  await expect(exit).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('calmcs.settings')!).focusMode)).toBe('off')
})

for (const size of [{ width: 1280, height: 720 }, { width: 320, height: 568 }]) {
  test(`4. a revealed hint is fully on screen and not under the lesson bar (${size.width}×${size.height})`, async ({ page }) => {
    await page.setViewportSize(size)
    await page.goto('/m/binary-numbers/bin-01/11')
    await page.getByRole('button', { name: 'See a hint' }).first().click()
    const hint = page.locator('p.revealed')
    await expect(hint).toBeFocused()
    const box = (await hint.boundingBox())!
    const barTop = await page.locator('.lesson-bar').evaluate((el) => el.getBoundingClientRect().top)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(barTop)
  })
}

test('5. the Check preamble shows once; on Check 2 and 3 the question is visible without scrolling at 1280×720', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await openPart(page, '/m/binary-numbers/bin-01', 9)
  await expect(page.locator('ul.notes', { hasText: 'This question is not timed.' })).toBeVisible()
  for (const p of [10, 11]) {
    await openPart(page, '/m/binary-numbers/bin-01', p)
    await expect(page.getByText('Same as before: choose one answer, then press Check my answer.')).toBeVisible()
    await expect(page.locator('ul.notes', { hasText: 'This question is not timed.' })).toBeHidden()
    expect((await page.locator('legend').boundingBox())!.y).toBeLessThan(720)
    await page.getByText('Show how this works').click()
    await expect(page.locator('ul.notes', { hasText: 'This question is not timed.' })).toBeVisible()
  }
})

test('6. at 320×568 with the largest settings the lesson bar is at most 20% of the screen, with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(() => localStorage.setItem('calmcs.settings', JSON.stringify({ textSize: 'xl', spacing: 'wide', lineSpacing: '2.0' })))
  await unlockAll(page)
  for (const p of [1, 2, 6, 9]) {
    await openPart(page, '/m/binary-numbers/bin-01', p)
    const h = await page.locator('.lesson-bar').evaluate((el) => el.getBoundingClientRect().height)
    expect(h / 568, `part ${p}`).toBeLessThanOrEqual(0.2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    // The destination stays in the accessible name even when it is not shown.
    const dest = await page.getByTestId('nav-next').locator('.where').textContent()
    await expect(page.getByTestId('nav-next')).toHaveAccessibleName(new RegExp(`^Next\\s*: ${dest}$`))
  }
})

test('9. repeated part names are numbered in the h1, the page title and the step bar', async ({ page }) => {
  await openPart(page, '/m/binary-numbers/bin-01', 4)
  await expect(page.locator('h1')).toHaveText('Concept 1 of 2')
  await expect(page).toHaveTitle(/^Concept 1 of 2 · /)
  await openPart(page, '/m/binary-numbers/bin-01', 10)
  await expect(page.locator('h1')).toHaveText('Check 2 of 3')
  await expect(page).toHaveTitle(/^Check 2 of 3 · /)
  await expect(page.locator('.step-bar li[aria-current="step"]')).toHaveText('Part 10, Check 2 of 3: you are here')
  await expect(page.locator('.step-bar li').nth(3)).toHaveText('Part 4, Concept 1 of 2: done')
})

test('10. after Show the answer, the correct option says "Correct answer" and the choice says "Your choice"', async ({ page }) => {
  await openPart(page, '/m/binary-numbers/bin-01', 9)
  const options = page.locator('label.option')
  const count = await options.count()
  // Choose a wrong option (one whose text is not the correct answer), check, then show the answer.
  for (let i = 0; i < count - 1; i++) {
    await options.nth(i).locator('input').check()
    await page.getByRole('button', { name: 'Check my answer' }).click()
    if (await page.getByText('Not this one.').count()) break
    await page.reload()
  }
  await page.getByRole('button', { name: 'Show the answer' }).click()
  await expect(page.locator('label.option.correct-answer')).toHaveCount(1)
  await expect(page.locator('label.option.correct-answer')).toContainText('Correct answer')
  await expect(page.locator('label.option', { hasText: 'Your choice' })).toHaveCount(1)
  await expect(page.locator('label.option', { hasText: 'Your choice' })).not.toHaveClass(/correct-answer/)
  await expect(page.locator('main')).not.toContainText(/wrong/i)
})

test('11. home: progress squares are labelled in words, and the resume line gives "part N of M"', async ({ page }) => {
  await openPart(page, '/m/binary-numbers/bin-01', 3)
  await page.goto('/')
  const rows = page.locator('.progress-list li')
  await expect(rows.first()).toContainText(/Module 1: \d of 4 lessons done/)
  await expect(rows.first().locator('[role="img"]')).toHaveAttribute('aria-label', /^Lesson 1 of 4: (done|not done yet), Lesson 2 of 4/)
  await expect(page.locator('main')).toContainText(/part 3 of 13/)
  await expect(page.getByRole('link', { name: 'Resume where I stopped' })).toBeVisible()
})

test('12. settings that do nothing yet are not shown', async ({ page }) => {
  await page.goto('/settings')
  await expect(page.locator('main')).not.toContainText('later version')
  await expect(page.getByRole('radio', { name: /Show badges and collection/ })).toHaveCount(0)
  for (const gone of ['Example theme', 'Language level', 'Reminders']) await expect(page.getByText(gone, { exact: true })).toHaveCount(0)
})

test('14. Whole lesson view: the bar offers a quiet "Skip to the end"; the main action is at the end', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('calmcs.settings', JSON.stringify({ lessonView: 'whole' })))
  await page.goto('/m/binary-numbers/bin-01/1')
  const next = page.getByTestId('nav-next')
  await expect(next).toContainText('Skip to the end')
  const filled = await next.evaluate((el) => getComputedStyle(el).backgroundColor === getComputedStyle(document.querySelector('.primary.finish-main')!).backgroundColor)
  expect(filled).toBe(false)
  await next.click()
  await expect(page).toHaveURL(/#part-13$/)
})

for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
  test(`axe: zero serious or critical issues on home, Check, Run, Your turn and not-found pages (${size.width} px)`, async ({ page }) => {
    // Desktop width too: there the Back/Next destination is visible, so its accessible name must contain that text.
    await page.setViewportSize(size)
    await unlockAll(page)
    for (const path of ['/', '/m/binary-numbers/bin-01/9', '/m/binary-numbers/bin-01/7', '/m/what-a-computer-does/wcd-04/9', '/m/what-a-computer-does/wcd-01/8', '/no-such-page']) {
      await page.goto(path)
      // No tag filter: every axe rule, including WCAG 2.5.3 label-in-name.
      const r = await new AxeBuilder({ page }).analyze()
      expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id), path).toEqual([])
    }
  })
}
