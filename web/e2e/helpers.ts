import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

/** Marks these lessons as skipped (when they have no progress yet), so the lessons after them are open. */
export async function unlock(page: Page, lessonIds: string[]) {
  await page.addInitScript((ids) => {
    const p = JSON.parse(localStorage.getItem('calmcs.progress') ?? '{"lessons":{},"days":[]}')
    for (const id of ids) p.lessons[id] ??= { part: 1, answers: {}, completed: false, skipped: true, updatedAt: 1 }
    localStorage.setItem('calmcs.progress', JSON.stringify(p))
  }, lessonIds)
}

/** The text of the correct option, or of a wrong one, for a lesson's Check question (correct answers vary in position). */
export function choice(lessonId: string, checkIndex: number, correct: boolean): string {
  const lesson = JSON.parse(readFileSync(new URL(`../content/lessons/${lessonId}.json`, import.meta.url), 'utf8'))
  const q = lesson.check[checkIndex]
  return q.options[correct ? q.correctIndex : (q.correctIndex + 1) % q.options.length]
}

export async function partCount(page: Page): Promise<number> {
  const text = await page.locator('.position').innerText()
  return Number(text.match(/Part \d+ of (\d+)/)![1])
}

export async function expectNoAxeViolations(page: Page, skipContrast = false) {
  const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  if (skipContrast) builder.disableRules('color-contrast') // Soft theme: README §5 allows it below 4.5:1
  const results = await builder.analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}
