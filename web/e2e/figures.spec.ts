import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { expectNoAxeViolations, unlock } from './helpers.ts'

// Every lesson figure (content/FIGURES.md), on its concept screen or worked-example screen at 320 px: the alt is the
// accessible name, the caption shows, the SVG loaded, nothing scrolls sideways, and axe finds no WCAG 2.1 A/AA issue.

type Fig = { src: string; alt: string; caption: string }
const dir = new URL('../content/lessons/', import.meta.url)
const lessons = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
// Screen order is src/lesson/parts.ts: objectives, recap (if any), terms, the concept screens, then the worked example.
const figures = lessons.flatMap((l) => {
  const first = 3 + (l.recap?.length ? 1 : 0)
  return [
    ...l.concept.flatMap((c: { figure?: Fig }, i: number) => (c.figure ? [{ path: `/m/${l.moduleId}/${l.id}/${first + i}`, ...c.figure }] : [])),
    ...l.workedExample.flatMap((s: { figure?: Fig }) => (s.figure ? [{ path: `/m/${l.moduleId}/${l.id}/${first + l.concept.length}`, ...s.figure }] : [])),
  ]
})

test('every lesson figure is accessible at 320px', async ({ page }) => {
  expect(figures.length).toBeGreaterThan(0)
  await page.setViewportSize({ width: 320, height: 568 })
  await unlock(page, lessons.map((l) => l.id))
  // Show every worked-example step, so a figure on a later step is on the page.
  await page.addInitScript((steps) => {
    const p = JSON.parse(localStorage.getItem('calmcs.progress')!)
    for (const [id, n] of Object.entries(steps)) p.lessons[id].answers.worked = n
    localStorage.setItem('calmcs.progress', JSON.stringify(p))
  }, Object.fromEntries(lessons.map((l) => [l.id, l.workedExample.length])))
  for (const f of figures) {
    await page.goto(f.path)
    const fig = page.locator(`figure[data-figure="${f.src}"]`)
    await expect(fig.getByRole('img', { name: f.alt, exact: true }), f.src).toBeVisible()
    await expect(fig.locator('svg > title'), f.src).toHaveCount(1)
    await expect(fig.locator('figcaption'), f.src).toHaveText(f.caption)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${f.src} scrolls sideways`).toBe(true)
    await expectNoAxeViolations(page)
  }
})
