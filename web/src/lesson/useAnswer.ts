import { lessonProgress, progressStore, saveAnswer } from '../progress/progress'

/** State for one answer inside a lesson. Every change is autosaved, so a refresh returns the same state. */
export function useAnswer<T>(lessonId: string, key: string, initial: T): [T, (v: T) => void] {
  const progress = progressStore.use()
  const value = (lessonProgress(progress, lessonId).answers[key] as T | undefined) ?? initial
  return [value, (v: T) => saveAnswer(lessonId, key, v)]
}
