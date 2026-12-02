import { expect, test, type Page } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { choice, partCount, unlock } from './helpers.ts'

// README §14 (updated): 320 px without horizontal scrolling, one main action per screen,
// themes recolour diagrams, and both lesson views show the same parts with shared answers.

const lessonsToCheck = ['/m/what-a-computer-does/wcd-02', '/m/what-a-computer-does/wcd-04', '/m/binary-numbers/bin-01', '/m/binary-numbers/bin-04']
const unlockAll = (page: Page) => unlock(page, ['wcd-01', 'wcd-02', 'wcd-03', 'bin-01', 'bin-02', 'bin-03'])
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test.describe('320 px wide: no page scrolls sideways', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  for (const path of ['/', '/m/binary-numbers', '/settings', '/help', '/how-this-works', '/account']) {
    test(path, async ({ page }) => {
      await page.goto(path)
      expect(await noSideScroll(page)).toBe(true)
    })
  }
  for (const lesson of lessonsToCheck) {
    test(`every part of ${lesson}, both views`, async ({ page }) => {
      await unlockAll(page)
      await page.goto(`${lesson}/1`)
      const n = await partCount(page)
      for (let p = 1; p <= n; p++) {
        await page.goto(`${lesson}/${p}`)
        expect(await noSideScroll(page), `part ${p}`).toBe(true)
      }
      await page.evaluate(() => localStorage.setItem('calmcs.settings', JSON.stringify({ lessonView: 'whole' })))
      await page.goto(`${lesson}/1`)
      expect(await noSideScroll(page), 'whole lesson view').toBe(true)
    })
  }
})

/** Visible links and buttons drawn as filled (main action) buttons. */
const primaryButtons = (page: Page) =>
  page.evaluate(() => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    const probe = document.createElement('i')
    probe.style.color = hex
    document.body.append(probe)
    const accent = getComputedStyle(probe).color
    probe.remove()
    return [...document.querySelectorAll('a, button')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && getComputedStyle(el).backgroundColor === accent)
      .map((el) => (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim())
  })

test('every lesson screen has exactly one main (filled) button', async ({ page }) => {
  await unlockAll(page)
  for (const lesson of lessonsToCheck) {
    await page.goto(`${lesson}/1`)
    const n = await partCount(page)
    for (let p = 1; p <= n; p++) {
      await page.goto(`${lesson}/${p}`)
      expect(await primaryButtons(page), `${lesson} part ${p}`).toHaveLength(1)
    }
  }
  // Whole lesson view: the one filled button is the main action at the end of the lesson; the bar's
  // "Skip to the end" and every task button are quiet (Fixes.md 14).
  await page.evaluate(() => localStorage.setItem('calmcs.settings', JSON.stringify({ lessonView: 'whole' })))
  for (const lesson of lessonsToCheck) {
    await page.goto(`${lesson}/1`)
    expect(await primaryButtons(page), `${lesson} whole view`).toEqual([expect.stringMatching(/^(Go to Check|Start next lesson|Back to modules)/)])
  }
  await page.evaluate(() => localStorage.setItem('calmcs.settings', JSON.stringify({ lessonView: 'step' })))
  // Also after a wrong answer: Try again becomes the one main action.
  await page.goto('/m/binary-numbers/bin-01/9')
  await page.getByRole('radio', { name: choice('bin-01', 0, false), exact: true }).check()
  await page.getByRole('button', { name: 'Check my answer' }).click()
  expect(await primaryButtons(page)).toEqual(['Try again'])
})

test('switching themes recolours diagrams and Soft filters images', async ({ page }) => {
  await unlockAll(page)
  const fills: string[] = []
  const shots: string[] = []
  for (const s of [{ theme: 'standard', mode: 'light' }, { theme: 'soft', mode: 'light' }, { theme: 'high', mode: 'dark' }]) {
    await page.evaluate((v) => localStorage.setItem('calmcs.settings', JSON.stringify(v)), s).catch(() => {})
    await page.goto('/m/what-a-computer-does/wcd-02/4')
    await page.evaluate((v) => localStorage.setItem('calmcs.settings', JSON.stringify(v)), s)
    await page.reload()
    const figure = page.locator('figure[data-diagram="input-process-output"]')
    fills.push(await figure.locator('rect.dg-box').first().evaluate((el) => getComputedStyle(el).fill + getComputedStyle(el).stroke))
    shots.push((await figure.screenshot()).toString('base64'))
  }
  expect(new Set(fills).size).toBe(3)
  expect(new Set(shots).size).toBe(3)

  const filterFor = async (theme: string) => {
    await page.evaluate((v) => localStorage.setItem('calmcs.settings', JSON.stringify({ theme: v })), theme)
    await page.reload()
    return page.evaluate(() => {
      const img = document.createElement('img')
      document.querySelector('main')!.append(img)
      return getComputedStyle(img).filter
    })
  }
  expect(await filterFor('standard')).toBe('none')
  expect(await filterFor('soft')).toContain('saturate')
})

test('Step by step and Whole lesson views show the same parts in the same order and share answers', async ({ page }) => {
  await unlockAll(page)
  const lesson = '/m/binary-numbers/bin-01'
  await page.goto(`${lesson}/1`)
  const n = await partCount(page)
  const stepNames: string[] = []
  for (let p = 1; p <= n; p++) {
    await page.goto(`${lesson}/${p}`)
    stepNames.push(await page.getByRole('heading', { level: 1 }).innerText())
  }
  // Answer the first check question in Step by step view.
  await page.goto(`${lesson}/9`)
  await page.getByRole('radio', { name: choice('bin-01', 0, true), exact: true }).check()
  await page.getByRole('button', { name: 'Check my answer' }).click()

  await page.evaluate(() => localStorage.setItem('calmcs.settings', JSON.stringify({ lessonView: 'whole' })))
  await page.goto(`${lesson}/1`)
  const wholeNames = await page.locator('section.whole-part > h2').allInnerTexts()
  expect(wholeNames).toEqual(stepNames)
  await expect(page.locator('#part-9 .feedback')).toContainText('Correct.')

  // Answer the second check question in Whole lesson view; Step by step view shows it.
  await page.locator('#part-10').getByRole('radio', { name: choice('bin-01', 1, false), exact: true }).check()
  await page.locator('#part-10').getByRole('button', { name: 'Check my answer' }).click()
  await page.evaluate(() => localStorage.setItem('calmcs.settings', JSON.stringify({ lessonView: 'step' })))
  await page.goto(`${lesson}/10`)
  await expect(page.locator('.feedback')).toContainText('Not this one.')
})

// Every lesson of every module, at 320 px: no sideways scroll and exactly one main button on each part.
const content = (p: string) => new URL(`../content/${p}`, import.meta.url)
const allModules = readdirSync(content('modules')).map((f) => JSON.parse(readFileSync(content(`modules/${f}`), 'utf8')) as { id: string; lessons: string[] })
test.describe('every lesson of every module at 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  for (const m of allModules) {
    test(m.id, async ({ page }) => {
      test.setTimeout(120_000)
      await unlock(page, m.lessons)
      for (const id of m.lessons) {
        await page.goto(`/m/${m.id}/${id}/1`)
        const n = await partCount(page)
        for (let p = 1; p <= n; p++) {
          await page.goto(`/m/${m.id}/${id}/${p}`)
          await expect(page.locator('h1')).toHaveCount(1)
          expect(await noSideScroll(page), `${id} part ${p}`).toBe(true)
          expect(await primaryButtons(page), `${id} part ${p}`).toHaveLength(1)
        }
      }
    })
  }
})
