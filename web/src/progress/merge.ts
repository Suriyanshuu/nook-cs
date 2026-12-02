// Kept free of lesson content so the server (web/functions) can share the same merge rule.

export type LessonProgress = {
  part: number // 1-based part the learner last opened
  answers: Record<string, unknown>
  completed: boolean
  skipped: boolean
  updatedAt: number
}
export type Progress = {
  lessons: Record<string, LessonProgress>
  days: string[] // dates (YYYY-MM-DD) with any activity; a total, never a streak
  last?: { lessonId: string; part: number; at: number }
}

/** Combines two copies of progress (this device and the server). The newer copy of each lesson wins. Nothing goes down. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const lessons = { ...a.lessons }
  for (const [id, lp] of Object.entries(b.lessons)) {
    if (!lessons[id] || lp.updatedAt > lessons[id].updatedAt) lessons[id] = lp
  }
  const last = !a.last ? b.last : !b.last ? a.last : a.last.at >= b.last.at ? a.last : b.last
  return { lessons, days: [...new Set([...a.days, ...b.days])].sort(), ...(last ? { last } : {}) }
}
