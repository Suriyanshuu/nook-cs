import { expect, test } from '@playwright/test'
import { expectNoAxeViolations, unlock } from './helpers.ts'

// WCAG 2.1 AA audit: axe on every route in every theme and mode (Soft is README-allowed below 4.5:1, so it only skips colour-contrast),
// WCAG 1.4.12 text spacing, 2.4.2 titles.

const routes = ['/', '/m/binary-numbers', '/m/binary-numbers/bin-01/1', '/settings', '/help', '/how-this-works', '/account', '/nowhere']

for (const theme of ['standard', 'soft', 'high'])
  for (const mode of ['light', 'dark'])
    test(`axe: all routes, ${theme} ${mode}`, async ({ page }) => {
      await page.addInitScript(([theme, mode]) => localStorage.setItem('calmcs.settings', JSON.stringify({ theme, mode })), [theme, mode])
      for (const path of routes) {
        await page.goto(path)
        await expectNoAxeViolations(page, theme === 'soft')
      }
    })

test('every route has its own page title (WCAG 2.4.2)', async ({ page }) => {
  const titles = new Set<string>()
  for (const path of routes.slice(0, 7)) {
    await page.goto(path)
    const title = await page.title()
    expect(title, path).not.toBe('')
    titles.add(title)
  }
  expect(titles.size).toBe(7)
})

const spacing = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`

for (const width of [320, 1280])
  test(`text-spacing override (WCAG 1.4.12) clips nothing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await unlock(page, ['wcd-01', 'wcd-02', 'wcd-03'])
    for (const path of ['/', '/m/binary-numbers', '/m/binary-numbers/bin-01/2', '/settings']) {
      await page.goto(path)
      await page.addStyleTag({ content: spacing })
      const bad = await page.evaluate(() => {
        const out: string[] = []
        if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways')
        for (const el of document.querySelectorAll<HTMLElement>('main *, .site-header *, .lesson-bar *')) {
          const s = getComputedStyle(el)
          if (s.display === 'inline' || el.closest('svg') || el.closest('.visually-hidden')) continue
          const clips = s.overflowX !== 'visible' || s.overflowY !== 'visible'
          if (clips && el.getBoundingClientRect().width > 1 && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1))
            out.push(`${el.tagName}.${el.className} clipped`)
        }
        return out
      })
      expect(bad, path).toEqual([])
    }
  })
