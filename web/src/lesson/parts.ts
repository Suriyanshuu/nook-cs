import type { Lesson } from '../../content/schema'
import { t } from '../strings/t'

// Every lesson becomes the same ordered list of screens (README §8).
export type Part =
  | { kind: 'objectives' }
  | { kind: 'recap' }
  | { kind: 'terms' }
  | { kind: 'concept'; index: number }
  | { kind: 'worked' }
  | { kind: 'predict' }
  | { kind: 'yourTurn' }
  | { kind: 'check'; index: number }
  | { kind: 'extra' }
  | { kind: 'finished' }

export function partsOf(l: Lesson): Part[] {
  return [
    { kind: 'objectives' },
    ...(l.recap?.length ? [{ kind: 'recap' } as const] : []),
    { kind: 'terms' },
    ...l.concept.map((_, index) => ({ kind: 'concept', index }) as const),
    { kind: 'worked' },
    ...(l.predictRun ? [{ kind: 'predict' } as const] : []),
    { kind: 'yourTurn' },
    ...l.check.map((_, index) => ({ kind: 'check', index }) as const),
    ...(l.extra ? [{ kind: 'extra' } as const] : []),
    { kind: 'finished' },
  ]
}

/**
 * The part's name with its number when the lesson has more than one of that kind (Fixes.md 9), for example
 * "Concept 1 of 2" or "Check 3 of 3". Used in the h1, the page title, the step bar and the Back/Next labels.
 */
export function partName(p: Part, l: Lesson): string {
  if (p.kind === 'concept' && l.concept.length > 1) return t('section.conceptN', { n: p.index + 1, total: l.concept.length })
  if (p.kind === 'check' && l.check.length > 1) return t('section.checkN', { n: p.index + 1, total: l.check.length })
  return sectionName(p)
}

export function sectionName(p: Part): string {
  return t(`section.${p.kind}`)
}

/** A name that is unique within the lesson, for the Whole lesson contents list. */
export function partLabel(p: Part, l: Lesson): string {
  if (p.kind === 'concept') return t('lesson.contentsConcept', { n: p.index + 1, total: l.concept.length, heading: l.concept[p.index].heading })
  if (p.kind === 'check') return t('lesson.contentsCheck', { n: p.index + 1, total: l.check.length })
  return sectionName(p)
}
