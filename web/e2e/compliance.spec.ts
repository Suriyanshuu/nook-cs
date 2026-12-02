import { expect, test, type Page } from '@playwright/test'
import { choice, expectNoAxeViolations, partCount, unlock } from './helpers.ts'

// More README checks: §4 targets, 200% / text spacing, keyboard focus; §2 no pop-ups; §5 the main action; §7 purpose lines.

const unlockAll = (page: Page) => unlock(page, ['wcd-01', 'wcd-02', 'wcd-03', 'bin-01', 'bin-02', 'bin-03'])

/** Links, buttons and form controls smaller than 44 × 44 px. README §4 has no exceptions. */
const smallTargets = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a, button, summary, label.option, label.check, input[type="text"], input[type="email"], input[type="password"], textarea')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || (el as HTMLElement).offsetParent === null) return false
        return r.height < 43.5 || r.width < 43.5
      })
      .map((el) => `${el.tagName} "${el.textContent!.trim().slice(0, 40)}" ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`),
  )

test('every click target is at least 44 × 44 px (README §4)', async ({ page }) => {
  await unlockAll(page)
  for (const path of ['/', '/m/binary-numbers', '/settings', '/help', '/how-this-works', '/account']) {
    await page.goto(path)
    expect(await smallTargets(page), path).toEqual([])
  }
  for (const lesson of ['/m/binary-numbers/bin-01', '/m/what-a-computer-does/wcd-04']) {
    await page.goto(`${lesson}/1`)
    const n = await partCount(page)
    for (let p = 1; p <= n; p++) {
      await page.goto(`${lesson}/${p}`)
      expect(await smallTargets(page), `${lesson}/${p}`).toEqual([])
    }
  }
})

const spacingOverrides = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`

/** True when no Back/Next text is cut off or spills out of its button. */
const barFits = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('.lesson-bar .button')].every((b) => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1))

test.describe('320 px with text-spacing overrides (WCAG 1.4.12) and with Extra large text', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  for (const variant of ['spacing', 'xl'] as const) {
    test(variant, async ({ page }) => {
      await unlockAll(page)
      if (variant === 'xl') await page.addInitScript(() => localStorage.setItem('calmcs.settings', JSON.stringify({ textSize: 'xl' })))
      for (const lesson of ['/m/binary-numbers/bin-01', '/m/what-a-computer-does/wcd-02']) {
        await page.goto(`${lesson}/1`)
        const n = await partCount(page)
        for (let p = 1; p <= n; p++) {
          await page.goto(`${lesson}/${p}`)
          if (variant === 'spacing') await page.addStyleTag({ content: spacingOverrides })
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${lesson}/${p} sideways`).toBe(true)
          expect(await barFits(page), `${lesson}/${p} Back/Next text`).toBe(true)
        }
      }
    })
  }
})

test('keyboard focus moves to the result after Check my answer, and back to the options after Try again', async ({ page }) => {
  await page.goto('/m/binary-numbers/bin-01/9')
  await page.getByRole('radio', { name: choice('bin-01', 0, false), exact: true }).check()
  await page.getByRole('button', { name: 'Check my answer' }).press('Enter')
  await expect(page.locator(':focus')).toContainText('Not this one.')
  await page.getByRole('button', { name: 'Try again' }).press('Enter')
  await expect(page.getByRole('radio').first()).toBeFocused()
})

test('forms never show the browser\'s own pop-up validation; messages are inline', async ({ page }) => {
  await page.goto('/account')
  expect(await page.locator('form:not([novalidate])').count()).toBe(0)
  const signup = page.locator('section', { hasText: 'Create an account' })
  await signup.getByLabel('Email address').fill('not-an-email')
  await signup.getByRole('button', { name: 'Create account' }).click()
  await expect(signup.getByRole('status')).toContainText('An email address looks like name@example.com.')
  const emailField = signup.getByLabel('Email address')
  await expect(emailField).toHaveAttribute('aria-invalid', 'true')
  const errId = await emailField.getAttribute('aria-describedby')
  await expect(page.locator(`[id="${errId}"]`)).toContainText('An email address looks like name@example.com.')
  await page.goto('/help')
  expect(await page.locator('form:not([novalidate])').count()).toBe(0)
})

test('on screens with a task, the one main button is the task, not Next (README §5)', async ({ page }) => {
  await unlockAll(page)
  const taskSections = ['Quick recap', 'Predict, then Run', 'Your turn', 'Check']
  for (const lesson of ['/m/binary-numbers/bin-01', '/m/what-a-computer-does/wcd-04']) {
    await page.goto(`${lesson}/1`)
    const n = await partCount(page)
    for (let p = 1; p <= n; p++) {
      await page.goto(`${lesson}/${p}`)
      const section = await page.getByRole('heading', { level: 1 }).innerText()
      const nextIsFilled = await page.getByTestId('nav-next').evaluate((el) => getComputedStyle(el).backgroundColor !== getComputedStyle(document.body).backgroundColor && getComputedStyle(el).backgroundColor !== getComputedStyle(el.parentElement!.parentElement!).backgroundColor)
      // Part names are numbered when repeated ("Check 2 of 3", Fixes.md 9).
      const isTask = taskSections.some((name) => section.startsWith(name))
      expect(nextIsFilled, `${lesson}/${p} (${section})`).toBe(!isTask && section !== 'Worked example' && section !== 'You have finished')
    }
  }
})

test('every lesson screen says what it is for (README §7)', async ({ page }) => {
  await page.goto('/m/binary-numbers/bin-01/1')
  const n = await partCount(page)
  for (let p = 1; p <= n; p++) {
    await page.goto(`/m/binary-numbers/bin-01/${p}`)
    await expect(page.locator('h1 + p.purpose'), `part ${p}`).toHaveText(/^(This part|In this part)/)
  }
})

test('breadcrumb is exactly Modules > module title > Lesson n (README §6)', async ({ page }) => {
  await page.goto('/m/binary-numbers/bin-01/1')
  expect((await page.locator('.breadcrumb li').allInnerTexts()).map((s) => s.replace(/^>\s*/, '').trim())).toEqual(['Modules', 'Binary numbers', 'Lesson 1'])
})

test('Test out: answering every Check question correctly completes the lesson and opens the next (README §8)', async ({ page }) => {
  await page.goto('/m/binary-numbers')
  await expect(page.getByText('This lesson opens after you answer the Check questions of Lesson 1').first()).toBeVisible()
  await page.getByRole('link', { name: 'Test out of Lesson 1' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Check 1 of /)
  for (let i = 0; i < 3; i++) {
    await expect(page.locator('.position')).toContainText(`Part ${9 + i} of`)
    await page.getByRole('radio', { name: choice('bin-01', i, true), exact: true }).check()
    await page.getByRole('button', { name: 'Check my answer' }).click()
    await page.getByTestId('nav-next').click()
  }
  await page.goto('/m/binary-numbers')
  await expect(page.locator('#lesson-bin-01').locator('..')).toContainText('Status: Completed')
  await expect(page.getByRole('link', { name: /Lesson 2: Place value in binary/ })).toBeVisible()
})

test('a lesson opens after the previous lesson\'s Check questions are answered, even wrongly (README §8)', async ({ page }) => {
  for (let i = 0; i < 3; i++) {
    await page.goto(`/m/binary-numbers/bin-01/${9 + i}`)
    await page.getByRole('radio').nth(1).check()
    await page.getByRole('button', { name: 'Check my answer' }).click()
  }
  await page.goto('/m/binary-numbers/bin-02/1')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('In this lesson you will learn')
})

test('Hints "Offer after a wrong attempt" offers a hint but does not show it (README §10)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('calmcs.settings', JSON.stringify({ hints: 'afterWrong' })))
  await page.goto('/m/binary-numbers/bin-01/9')
  await page.getByRole('radio', { name: choice('bin-01', 0, false), exact: true }).check()
  await page.getByRole('button', { name: 'Check my answer' }).click()
  await expect(page.locator('.feedback')).toContainText('A hint is available.')
  await expect(page.getByText('Hint:')).toHaveCount(0)
  await page.locator('.feedback').getByRole('button', { name: 'See a hint' }).click()
  await expect(page.getByText('Hint:')).toBeVisible()
})

test('a diagram directly follows the concept text, and the text keeps a full-width line (README §5, §8)', async ({ page }) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/m/binary-numbers/bin-01/4')
    await page.evaluate(() => document.fonts.ready)
    // No other element between the concept sentences and the diagram.
    expect(await page.locator('.concept-text + figure.diagram').count(), `${width}px`).toBe(1)
    // The text column above the diagram holds at least 60 characters per line (wide screens).
    const chars = await page.locator('.concept-text p').first().evaluate((p) => {
      const probe = document.createElement('span')
      probe.textContent = 'x'.repeat(100)
      probe.style.visibility = 'hidden'
      p.append(probe)
      const perChar = probe.getBoundingClientRect().width / 100
      probe.remove()
      return Math.floor(p.getBoundingClientRect().width / perChar)
    })
    if (width === 1280) expect(chars).toBeGreaterThanOrEqual(60)
  }
})

test('focus mode on a lesson screen hides everything except content, progress, Back and Next (README §10)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('calmcs.settings', JSON.stringify({ focusMode: 'on' })))
  await page.goto('/m/binary-numbers/bin-01/4')
  await expect(page.locator('.site-header')).toBeHidden()
  await expect(page.locator('.breadcrumb')).toBeHidden()
  await expect(page.locator('.step-bar')).toBeVisible()
  await expect(page.getByTestId('nav-back')).toBeVisible()
  await expect(page.getByTestId('nav-next')).toBeVisible()
  await page.goto('/m/binary-numbers')
  await expect(page.getByRole('link', { name: 'Settings', exact: true })).toBeVisible()
})

test.describe('learner choice (fresh start)', () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  test('every module can be started; a module that uses other modules\' words links to them; lessons inside a module go in order (README §8)', async ({ page }) => {
    await page.goto('/')
    // One main action per screen (README §5): the first module's button is filled, every other module's is not.
    await expect(page.locator('.module-card .button')).toHaveCount(9)
    await expect(page.locator('.module-card .button.primary')).toHaveCount(1)
    await page.getByRole('link', { name: 'Start Module 6: Text, pictures and sound' }).click()
    await expect(page).toHaveURL(/\/m\/text-pictures-and-sound\/tps-01\/1$/)
    await page.goto('/m/text-pictures-and-sound')
    await expect(page.getByText('This module uses words from')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Module 2: Binary numbers' })).toBeVisible()
    await expect(page.getByText('This lesson opens after you answer the Check questions of Lesson 1').first()).toBeVisible()
    // A locked lesson address goes to the nearest open lesson in the same module, which says why (Fixes.md 2).
    await page.goto('/m/text-pictures-and-sound/tps-02/1')
    await expect(page).toHaveURL(/\/m\/text-pictures-and-sound\/tps-01\/1$/)
    await expect(page.getByRole('status')).toContainText('Module 6, Lesson 2 opens after you answer the Check questions of Module 6, Lesson 1')
  })

  test('Skip all lessons in a module asks first, marks each lesson skipped, and can be undone (README §6, §8)', async ({ page }) => {
    await page.goto('/m/what-a-computer-does')
    await page.getByRole('button', { name: 'Skip all lessons in Module 1' }).click()
    await expect(page.getByText('Each lesson is marked as skipped. You can still do these lessons later.')).toBeVisible()
    await page.getByRole('button', { name: 'Yes, skip all lessons' }).click()
    await expect(page.getByText('All lessons in Module 1 are skipped.')).toBeVisible()
    await expect(page.getByText('Status: Skipped')).toHaveCount(4)
    await page.getByRole('button', { name: 'Undo skipping the lessons' }).click()
    await expect(page.getByText('Status: Skipped')).toHaveCount(0)
  })
})

test('lesson terms are explained in a static "Words on this screen" box, with no small buttons (README §4, §12)', async ({ page }) => {
  await page.goto('/m/binary-numbers/bin-01/4')
  const box = page.getByRole('complementary', { name: 'Words on this screen' })
  await expect(box).toContainText('The smallest unit of information in a computer.')
  await expect(box).toContainText('A way to write numbers using only the digits 0 and 1.')
  await expect(page.locator('button.term')).toHaveCount(0)
})

test('Your turn: a wrong text answer gives Verdict, Why and Next actions (README §9)', async ({ page }) => {
  await page.goto('/m/binary-numbers/bin-01/8')
  await page.getByLabel('Your answer').fill('12')
  await page.getByRole('button', { name: 'Check my answer' }).click()
  const fb = page.locator('.feedback')
  await expect(fb).toContainText('Not this one.')
  await expect(fb).toContainText('Your answer is "12". This is not the answer that the task asks for.')
  await expect(fb.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(fb.getByRole('button', { name: 'See hint 1' })).toBeVisible()
})

test('Put back the starting code can be undone (README §6)', async ({ page }) => {
  await unlockAll(page)
  await page.goto('/m/binary-numbers/bin-04/8')
  await page.getByLabel('Your code').fill('print(2 ** 8)')
  await page.getByRole('button', { name: 'Put back the starting code' }).click()
  await page.getByRole('button', { name: 'Yes, put it back' }).click()
  await expect(page.getByLabel('Your code')).toHaveValue('print(2 ** 4)')
  await page.getByRole('button', { name: 'Undo: bring back my code' }).click()
  await expect(page.getByLabel('Your code')).toHaveValue('print(2 ** 8)')
})

test('a wrapped code line shows the wrap marker on its extra rows (README §5)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/m/binary-numbers/bin-01/4')
  // Draw one long line with the lesson's own CodeBlock styles and compare one-row vs wrapped rows.
  const heights = await page.evaluate(() => {
    const pre = document.createElement('pre')
    pre.className = 'code-block'
    pre.innerHTML = '<code><span class="code-line"><span class="ln">1</span><span class="lc">short</span></span><span class="code-line"><span class="ln">2</span><span class="lc">' + 'x'.repeat(120) + '</span></span></code>'
    document.querySelector('main')!.append(pre)
    const marker = (el: Element) => parseFloat(getComputedStyle(el, '::before').height)
    const [a, b] = [...pre.querySelectorAll('.lc')]
    return { short: marker(a), long: marker(b), mask: getComputedStyle(b, '::before').maskImage || getComputedStyle(b, '::before').webkitMaskImage }
  })
  expect(heights.short).toBeLessThan(1)
  expect(heights.long).toBeGreaterThan(10)
  expect(heights.mask).toContain('svg')
})

test.describe('module page layout (README §4, §5, §6, §8)', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false })

  test('text lines hold at most 80 characters, at every text size', async ({ page }) => {
    for (const textSize of ['medium', 'xl']) {
      await page.evaluate((s) => localStorage.setItem('calmcs.settings', JSON.stringify({ textSize: s })), textSize).catch(() => {})
      for (const path of ['/', '/m/what-a-computer-does', '/m/binary-numbers/bin-01/4', '/help', '/settings']) {
        await page.goto(path)
        await page.evaluate((s) => localStorage.setItem('calmcs.settings', JSON.stringify({ textSize: s })), textSize)
        await page.reload()
        // Wait for the real font: fonts.ready can resolve before the web font has started loading.
        await page.evaluate(() => document.fonts.load('1em "Atkinson Hyperlegible Next"'))
        const chars = await page.evaluate(() => {
          const main = document.querySelector('main')!
          const sample = 'Each module is a group of short lessons and your progress is saved after every step of the way.'
          // One unwrapped line, so the width is the text's own width, not the column's.
          const span = document.createElement('span'); span.style.whiteSpace = 'nowrap'; span.style.position = 'absolute'; span.textContent = sample; main.append(span)
          const perChar = span.getBoundingClientRect().width / sample.length; span.remove()
          const cs = getComputedStyle(main)
          return (main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / perChar
        })
        expect(chars, `${path} at ${textSize}`).toBeLessThanOrEqual(80)
        expect(chars, `${path} at ${textSize}`).toBeGreaterThanOrEqual(60)
      }
    }
  })

  test('breadcrumb items sit on one line', async ({ page }) => {
    for (const path of ['/m/what-a-computer-does', '/m/what-a-computer-does/wcd-01/3']) {
      await page.goto(path)
      const centres = await page.locator('.breadcrumb li').evaluateAll((lis) =>
        lis.map((li) => [...li.childNodes].map((n) => {
          const r = n.nodeType === 1 ? (n as Element).getBoundingClientRect() : (() => { const rg = document.createRange(); rg.selectNode(n); return rg.getBoundingClientRect() })()
          return Math.round(r.top + r.height / 2)
        })).flat(),
      )
      expect(new Set(centres).size, path).toBe(1)
    }
  })

  test('summary under the title, and one button per lesson card', async ({ page }) => {
    await page.goto('/m/what-a-computer-does')
    await expect(page.locator('p.summary')).toHaveText(/^4 lessons · About 40–⁠55 minutes · \d of 4 completed$/)
    for (const card of await page.locator('.card-list article').all()) {
      expect(await card.locator('a.button, button:not(.text-button)').count()).toBeLessThanOrEqual(1)
    }
    // Skip all is a quiet text button below the lesson list.
    const skipAll = page.getByRole('button', { name: /Skip all lessons in Module 1/ })
    await expect(skipAll).toHaveClass(/text-button/)
    const listBottom = await page.locator('.card-list').evaluate((el) => el.getBoundingClientRect().bottom)
    expect(await skipAll.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(listBottom)
  })
})

test('a lesson figure renders inline with its alt text, follows the theme, fits 320 px and has no axe violations', async ({ page }) => {
  await unlockAll(page)
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/m/binary-numbers/bin-03/4')
  const figure = page.getByRole('img', { name: /^A place-value table that converts 11 to binary/ })
  await expect(figure.locator('svg rect.dg-on').first()).toBeVisible() // inlined, so theme classes apply
  await expect(page.locator('figure[data-figure] figcaption')).toContainText('The bits are 1011.')
  // Not decorative: the default (hide decorative images) still shows it.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('calmcs.settings') ?? '{}').decorativeImages ?? 'hide')).toBe('hide')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expectNoAxeViolations(page)
})
