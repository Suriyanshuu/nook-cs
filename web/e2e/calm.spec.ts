import { expect, test } from '@playwright/test'
import { choice, expectNoAxeViolations, partCount, unlock } from './helpers.ts'

// README §14: automated checks that must pass for every feature and lesson.

test.describe('axe: 0 WCAG 2.2 AA violations on every page type', () => {
  for (const path of ['/', '/m/binary-numbers', '/settings', '/help', '/how-this-works', '/account']) {
    test(path, async ({ page }) => {
      await page.goto(path)
      await expectNoAxeViolations(page)
    })
  }

  for (const lesson of ['/m/binary-numbers/bin-01', '/m/what-a-computer-does/wcd-04', '/m/text-pictures-and-sound/tps-02', '/m/instructions-and-algorithms/alg-02']) {
    test(`every part of ${lesson}`, async ({ page }) => {
      await unlock(page, ['wcd-01', 'wcd-02', 'wcd-03'])
      await page.goto(`${lesson}/1`)
      const n = await partCount(page)
      for (let p = 1; p <= n; p++) {
        await page.goto(`${lesson}/${p}`)
        await expectNoAxeViolations(page)
      }
    })
  }

  test('Whole lesson on one page view', async ({ page }) => {
    await unlock(page, ['wcd-01', 'wcd-02', 'wcd-03'])
    await page.addInitScript(() => localStorage.setItem('calmcs.settings', JSON.stringify({ lessonView: 'whole' })))
    for (const lesson of ['/m/binary-numbers/bin-01/1', '/m/what-a-computer-does/wcd-04/1']) {
      await page.goto(lesson)
      await expectNoAxeViolations(page)
    }
  })

  test('dark mode and high contrast', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/m/binary-numbers/bin-01/4')
    await expectNoAxeViolations(page)
    await page.evaluate(() => localStorage.setItem('calmcs.settings', JSON.stringify({ theme: 'high' })))
    await page.reload()
    await expectNoAxeViolations(page)
  })
})

test('reduced motion: no transition or animation runs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/m/binary-numbers/bin-01/1')
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll('*')].filter((el) => {
      const s = getComputedStyle(el)
      return s.transitionDuration.split(',').some((d) => parseFloat(d) > 0) || s.animationDuration.split(',').some((d) => parseFloat(d) > 0)
    }).length,
  )
  expect(moving).toBe(0)
})

test('no autoplaying media and no sound on load or answer', async ({ page }) => {
  await page.addInitScript(() => {
    ;(window as unknown as { __sounds: number }).__sounds = 0
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      ;(window as unknown as { __sounds: number }).__sounds++
      return play.call(this)
    }
  })
  await page.goto('/m/binary-numbers/bin-01/9')
  await page.getByRole('radio').first().check()
  await page.getByRole('button', { name: 'Check my answer' }).click()
  expect(await page.locator('video[autoplay], audio[autoplay]').count()).toBe(0)
  expect(await page.evaluate(() => (window as unknown as { __sounds: number }).__sounds)).toBe(0)
})

test('Back, Next, Help and Settings have identical boxes on every lesson screen', async ({ page }) => {
  await page.goto('/m/binary-numbers/bin-01/1')
  const n = await partCount(page)
  let first: string | undefined
  for (let p = 1; p <= n; p++) {
    await page.goto(`/m/binary-numbers/bin-01/${p}`)
    // Measure after the web font has loaded; before that, text is shown in the fallback font.
    await page.evaluate(() => document.fonts.ready)
    const boxes = await Promise.all(
      [page.getByTestId('nav-back'), page.getByTestId('nav-next'), page.getByRole('link', { name: 'Help', exact: true }), page.getByRole('link', { name: 'Settings', exact: true })]
        .map((l) => l.boundingBox()),
    )
    const key = JSON.stringify(boxes)
    first ??= key
    expect(key, `part ${p}`).toBe(first)
  }
})

test('choosing an option does not grade it; only Check my answer does', async ({ page }) => {
  await page.goto('/m/binary-numbers/bin-01/9')
  await page.getByRole('radio', { name: choice('bin-01', 0, false), exact: true }).check()
  await expect(page.locator('.feedback')).toHaveCount(0)
  await page.getByRole('button', { name: 'Check my answer' }).click()
  await expect(page.locator('.feedback')).toContainText('Not this one.')
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('radio', { name: choice('bin-01', 0, true), exact: true }).check()
  await page.getByRole('button', { name: 'Check my answer' }).click()
  await expect(page.locator('.feedback')).toContainText('Correct.')
})

test('refresh returns to the same step with answers kept; going offline loses nothing', async ({ page, context }) => {
  await page.goto('/m/binary-numbers/bin-01/9')
  await context.setOffline(true)
  await page.getByRole('radio', { name: choice('bin-01', 0, false), exact: true }).check()
  await page.getByRole('button', { name: 'Check my answer' }).click()
  await page.getByTestId('nav-next').click()
  await expect(page.locator('.position')).toContainText('Part 10 of')
  await page.getByRole('radio', { name: choice('bin-01', 1, true), exact: true }).check()
  await context.setOffline(false)
  await page.reload()
  await expect(page).toHaveURL(/bin-01\/10$/)
  await expect(page.getByRole('radio', { name: choice('bin-01', 1, true), exact: true })).toBeChecked()
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Resume where I stopped' })).toHaveAttribute('href', '/m/binary-numbers/bin-01/10')
  await page.goto('/m/binary-numbers/bin-01/9')
  await expect(page.locator('.feedback')).toContainText('Not this one.')
})

test('every button and link has visible text', async ({ page }) => {
  for (const path of ['/', '/m/binary-numbers/bin-01/7', '/settings', '/help']) {
    await page.goto(path)
    const empty = await page.evaluate(() =>
      [...document.querySelectorAll('button, a')].filter((el) => (el as HTMLElement).offsetParent !== null && !(el as HTMLElement).innerText.trim()).map((el) => el.outerHTML),
    )
    expect(empty, path).toEqual([])
  }
})

test('settings change only after Apply, and Reset can be undone', async ({ page }) => {
  await page.goto('/settings')
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  const before = await bg()
  await page.getByRole('radio', { name: 'High contrast' }).check()
  await page.getByRole('radio', { name: 'Dark' }).check()
  expect(await bg()).toBe(before)
  await page.getByRole('button', { name: 'Apply these settings' }).click()
  expect(await bg()).toBe('rgb(0, 0, 0)')
  await page.getByRole('button', { name: 'Reset to default' }).click()
  await page.getByRole('button', { name: 'Yes, reset every setting' }).click()
  expect(await bg()).toBe(before)
  await page.getByRole('button', { name: 'Undo the reset' }).click()
  expect(await bg()).toBe('rgb(0, 0, 0)')
})

test('a full lesson can be completed and the next lesson opens', async ({ page }) => {
  await page.goto('/m/what-a-computer-does/wcd-01/1')
  const n = await partCount(page)
  for (let p = 1; p < n; p++) {
    // Every Check question needs an answer before the lesson is completed (Fixes.md 1). "I'm not sure" is an answer.
    if ((await page.getByRole('heading', { level: 1 }).innerText()).startsWith('Check')) {
      await page.getByRole('radio', { name: "I'm not sure — show me" }).check()
      await page.getByRole('button', { name: 'Check my answer' }).click()
    }
    await page.getByTestId('nav-next').click()
    // Wait for the new screen itself, not only the address, before reading its heading.
    await expect(page.locator('.position')).toContainText(`Part ${p + 1} of`)
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You have finished')
  await page.getByRole('link', { name: 'Start next lesson', exact: true }).click()
  await expect(page).toHaveURL(/wcd-02\/1$/)
})
