import { describe, expect, test } from 'vitest'
import { contrast, themes } from './themes'

const textKeys = ['text', 'text-muted', 'ok', 'not-yet', 'accent'] as const

describe('theme contrast (README §14)', () => {
  for (const [name, modes] of Object.entries(themes)) {
    for (const [mode, t] of Object.entries(modes)) {
      // Soft is the only theme allowed below 4.5:1; it still has to stay readable.
      const min = name === 'soft' ? 3 : 4.5
      test(`${name} ${mode}`, () => {
        for (const k of textKeys) {
          expect(contrast(t[k], t.bg), `${k} on bg`).toBeGreaterThanOrEqual(min)
          expect(contrast(t[k], t.surface), `${k} on surface`).toBeGreaterThanOrEqual(min)
          expect(contrast(t[k], t['code-bg']), `${k} on code-bg`).toBeGreaterThanOrEqual(min)
        }
        for (const k of ['code-string', 'code-number', 'code-keyword'] as const)
          expect(contrast(t[k], t['code-bg']), `${k} on code-bg`).toBeGreaterThanOrEqual(min)
        expect(contrast(t['accent-text'], t.accent), 'accent-text on accent').toBeGreaterThanOrEqual(min)
        // Text sits on the soft tints too: a chosen answer, feedback boxes, Comparison boxes.
        for (const bg of ['accent-soft', 'ok-soft', 'not-yet-soft'] as const) {
          expect(contrast(t.text, t[bg]), `text on ${bg}`).toBeGreaterThanOrEqual(min)
          expect(contrast(t.accent, t[bg]), `accent on ${bg}`).toBeGreaterThanOrEqual(min)
        }
        expect(contrast(t.ok, t['ok-soft']), 'ok on ok-soft').toBeGreaterThanOrEqual(min)
        expect(contrast(t['not-yet'], t['not-yet-soft']), 'not-yet on not-yet-soft').toBeGreaterThanOrEqual(min)
        expect(contrast(t.border, t.bg), 'border on bg (WCAG 1.4.11)').toBeGreaterThanOrEqual(3)
        expect(contrast(t.focus, t.bg), 'focus on bg').toBeGreaterThanOrEqual(3)
      })
    }
  }
})
