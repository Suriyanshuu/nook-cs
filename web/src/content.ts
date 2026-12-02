import type { GlossaryEntry, Lesson, Module } from '../content/schema'
import glossaryData from '../content/glossary.json'

// ponytail: every lesson is bundled eagerly; switch to lazy glob imports when content outgrows the 200 KB budget.
const moduleFiles = import.meta.glob<Module>('../content/modules/*.json', { eager: true, import: 'default' })
const lessonFiles = import.meta.glob<Lesson>('../content/lessons/*.json', { eager: true, import: 'default' })

export const modules: Module[] = Object.values(moduleFiles).sort((a, b) => a.number - b.number)
export const lessons: Record<string, Lesson> = Object.fromEntries(Object.values(lessonFiles).map((l) => [l.id, l]))
export const glossary = glossaryData as GlossaryEntry[]
export const allLessonIds = modules.flatMap((m) => m.lessons)

export const moduleById = (id: string | undefined) => modules.find((m) => m.id === id)
