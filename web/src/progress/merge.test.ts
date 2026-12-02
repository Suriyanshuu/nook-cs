import { expect, test } from 'vitest'
import { mergeProgress, type Progress } from './merge'

const lp = (updatedAt: number, part: number) => ({ part, answers: {}, completed: false, skipped: false, updatedAt })
const empty: Progress = { lessons: {}, days: [] }

test('the newer copy of each lesson wins; a tie keeps the first copy', () => {
  const a: Progress = { lessons: { x: lp(5, 3), y: lp(1, 1), t: lp(4, 1) }, days: [] }
  const b: Progress = { lessons: { x: lp(2, 2), y: lp(9, 4), z: lp(3, 1), t: lp(4, 2) }, days: [] }
  const m = mergeProgress(a, b)
  expect(m.lessons).toEqual({ x: lp(5, 3), y: lp(9, 4), z: lp(3, 1), t: lp(4, 1) })
})

test('days are a sorted union without duplicates', () => {
  const m = mergeProgress({ ...empty, days: ['2026-10-02', '2026-10-01'] }, { ...empty, days: ['2026-10-01', '2026-09-30'] })
  expect(m.days).toEqual(['2026-09-30', '2026-10-01', '2026-10-02'])
})

test('last: the newer one wins, either may be missing, and it is left out when both are', () => {
  const old = { lessonId: 'a', part: 1, at: 1 }, recent = { lessonId: 'b', part: 2, at: 2 }
  expect(mergeProgress({ ...empty, last: old }, { ...empty, last: recent }).last).toEqual(recent)
  expect(mergeProgress({ ...empty, last: recent }, { ...empty, last: old }).last).toEqual(recent)
  expect(mergeProgress({ ...empty, last: old }, empty).last).toEqual(old)
  expect(mergeProgress(empty, { ...empty, last: old }).last).toEqual(old)
  expect('last' in mergeProgress(empty, empty)).toBe(false)
})

test('merging is idempotent and does not change its inputs', () => {
  const a: Progress = { lessons: { x: lp(1, 1) }, days: ['2026-10-01'] }
  const b: Progress = { lessons: { x: lp(2, 2) }, days: ['2026-10-02'] }
  const m = mergeProgress(a, b)
  expect(mergeProgress(m, b)).toEqual(m)
  expect(mergeProgress(m, a)).toEqual(m)
  expect(a.lessons.x.part).toBe(1)
  expect(a.days).toEqual(['2026-10-01'])
})
