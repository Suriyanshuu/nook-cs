import { expect, test } from 'vitest'
import { mergeProgress, type Progress } from './progress'

const lp = (updatedAt: number, part: number) => ({ part, answers: {}, completed: false, skipped: false, updatedAt })

test('merge keeps the newer copy of each lesson and the union of days', () => {
  const device: Progress = { lessons: { a: lp(5, 3), b: lp(1, 1) }, days: ['2026-10-01'], last: { lessonId: 'a', part: 3, at: 5 } }
  const server: Progress = { lessons: { a: lp(2, 2), b: lp(9, 4), c: lp(3, 1) }, days: ['2026-09-30', '2026-10-01'], last: { lessonId: 'b', part: 4, at: 9 } }
  const m = mergeProgress(device, server)
  expect(m.lessons.a.part).toBe(3)
  expect(m.lessons.b.part).toBe(4)
  expect(m.lessons.c.part).toBe(1)
  expect(m.days).toEqual(['2026-09-30', '2026-10-01'])
  expect(m.last?.lessonId).toBe('b')
  expect(mergeProgress(m, device)).toEqual(m)
})

test('skipping a lesson does not count as a practised day', async () => {
  const { progressStore, saveLesson, emptyProgress } = await import('./progress')
  progressStore.set(emptyProgress)
  saveLesson('wcd-01', { skipped: true }, { touchLast: false, practice: false })
  expect(progressStore.get().days).toEqual([])
  saveLesson('wcd-01', { part: 2 })
  expect(progressStore.get().days).toHaveLength(1)
})

test('every module opens on its first lesson; inside a module, lessons open in order', async () => {
  const { isUnlocked, emptyProgress } = await import('./progress')
  const { modules } = await import('../content')
  for (const m of modules) {
    expect(isUnlocked(emptyProgress, m.lessons[0])).toBe(true)
    expect(isUnlocked(emptyProgress, m.lessons[1])).toBe(false)
  }
})
