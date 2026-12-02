import type { Module } from '../../content/schema'
import { allLessonIds, lessons } from '../content'
import { persisted } from '../lib/store'

export type { LessonProgress, Progress } from './merge'
export { mergeProgress } from './merge'
import type { LessonProgress, Progress } from './merge'

export type Status = 'notStarted' | 'inProgress' | 'completed'

export const emptyProgress: Progress = { lessons: {}, days: [] }
export const progressStore = persisted<Progress>('calmcs.progress', emptyProgress)

const blank: LessonProgress = { part: 1, answers: {}, completed: false, skipped: false, updatedAt: 0 }
const today = () => new Date().toISOString().slice(0, 10)

export const lessonProgress = (p: Progress, id: string): LessonProgress => p.lessons[id] ?? blank

/**
 * Autosave: every answer and every step goes through here.
 * `practice: false` for actions that are not practice (skipping), so they do not add a practised day (README §11).
 */
export function saveLesson(lessonId: string, patch: Partial<LessonProgress>, opts: { touchLast?: boolean; practice?: boolean } = {}) {
  const p = progressStore.get()
  const now = Date.now()
  const lesson = { ...lessonProgress(p, lessonId), ...patch, updatedAt: now }
  const day = today()
  progressStore.set({
    lessons: { ...p.lessons, [lessonId]: lesson },
    days: opts.practice === false || p.days.includes(day) ? p.days : [...p.days, day],
    last: opts.touchLast === false ? p.last : { lessonId, part: lesson.part, at: now },
  })
}

export function saveAnswer(lessonId: string, key: string, value: unknown) {
  const lp = lessonProgress(progressStore.get(), lessonId)
  saveLesson(lessonId, { answers: { ...lp.answers, [key]: value } })
}

export function lessonStatus(p: Progress, id: string): Status {
  const lp = p.lessons[id]
  if (lp?.completed) return 'completed'
  // A lesson that was only skipped has not been started.
  return lp && (lp.part > 1 || Object.keys(lp.answers).length > 0) ? 'inProgress' : 'notStarted'
}

type CheckAnswer = { selected: number | null; checked: boolean; revealed: boolean }
const checkAnswers = (p: Progress, id: string) =>
  (lessons[id]?.check ?? []).map((q, i) => ({ q, a: lessonProgress(p, id).answers[`check-${i}`] as CheckAnswer | undefined }))

/** Every Check question of the lesson was answered (checked) or its answer was shown. */
export const checkDone = (p: Progress, id: string) => checkAnswers(p, id).every(({ a }) => !!a && (a.checked || a.revealed))

/**
 * The only way a lesson becomes completed (Fixes.md 1): every Check question has a checked answer, or its answer was
 * shown (README §9: no penalty for Show the answer). Visiting a screen never completes a lesson. Skipping is stored as
 * `skipped`, never as `completed`. Test out uses this same rule. Returns true when this call completed the lesson.
 */
export function completeIfChecksDone(lessonId: string): boolean {
  const p = progressStore.get()
  if (lessonProgress(p, lessonId).completed || !checkDone(p, lessonId)) return false
  saveLesson(lessonId, { completed: true }, { touchLast: false })
  return true
}

/** The first Check question (0-based) that has no checked or shown answer yet, or -1 when all are done. */
export const firstOpenCheck = (p: Progress, id: string) => checkAnswers(p, id).findIndex(({ a }) => !(a && (a.checked || a.revealed)))

/** Where to send a learner who opens a locked lesson: the nearest open lesson before it (Fixes.md 2). */
export function nearestUnlocked(p: Progress, id: string): string {
  for (let i = allLessonIds.indexOf(id) - 1; i >= 0; i--) if (isUnlocked(p, allLessonIds[i])) return allLessonIds[i]
  return allLessonIds[0]
}

/**
 * README §8: a lesson opens after the Check of the lesson before it. It also opens when the lesson before it is
 * completed or skipped (Skip this lesson / Test out). Every module is open, so learners choose what to learn: the first
 * lesson of each module is always open, and the order applies only inside a module.
 */
export function isUnlocked(p: Progress, id: string): boolean {
  const i = allLessonIds.indexOf(id)
  const prevId = allLessonIds[i - 1]
  if (i <= 0 || lessons[prevId].moduleId !== lessons[id].moduleId) return true
  const prev = p.lessons[prevId]
  return (!!prev && (prev.completed || prev.skipped)) || checkDone(p, prevId)
}

export function moduleStatus(p: Progress, m: Module): Status {
  if (m.lessons.every((id) => p.lessons[id]?.completed)) return 'completed'
  return m.lessons.some((id) => lessonStatus(p, id) !== 'notStarted') ? 'inProgress' : 'notStarted'
}

export const completedCount = (p: Progress) => allLessonIds.filter((id) => p.lessons[id]?.completed).length
