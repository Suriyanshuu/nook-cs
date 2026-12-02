// Checks every module, lesson and glossary file against the schema (README §8). Exits 1 on any problem.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { GlossaryEntry, Lesson, Module } from '../content/schema.ts'
import { loadContent } from './content.ts'

const { modules, lessons, glossary } = loadContent()
const problems: string[] = []
const parse = <T,>(schema: z.ZodType<T>, file: string, data: unknown): T | undefined => {
  const r = schema.safeParse(data)
  if (!r.success) for (const i of r.error.issues) problems.push(`${file}: ${i.path.join('.') || '(root)'}: ${i.message}`)
  return r.success ? r.data : undefined
}

const terms = new Set((parse(z.array(GlossaryEntry), glossary.file, glossary.data) ?? []).map((g) => g.term))
const byId = new Map<string, { lesson: Lesson; file: string }>()
for (const { file, data } of lessons) {
  const l = parse(Lesson, file, data)
  if (!l) continue
  if (!file.endsWith(`/${l.id}.json`)) problems.push(`${file}: the file name must be ${l.id}.json`)
  for (const c of l.concept)
    if (c.diagram && !existsSync(join(import.meta.dirname, '..', 'src', 'diagrams', `${c.diagram.src}.tsx`)))
      problems.push(`${file}: diagram "${c.diagram.src}" does not exist in src/diagrams/`)
  for (const term of l.terms) if (!terms.has(term.term)) problems.push(`${file}: term "${term.term}" is not in content/glossary.json`)
  byId.set(l.id, { lesson: l, file })
}

const used = new Set<string>()
for (const { file, data } of modules) {
  const m = parse(Module, file, data)
  if (!m) continue
  m.lessons.forEach((id, i) => {
    const entry = byId.get(id)
    if (!entry) return problems.push(`${file}: lesson "${id}" does not exist`)
    used.add(id)
    const { lesson: l, file: lf } = entry
    if (l.moduleId !== m.id) problems.push(`${lf}: moduleId is "${l.moduleId}" but the lesson is listed in module "${m.id}"`)
    if (l.number !== i + 1) problems.push(`${lf}: number is ${l.number} but it is lesson ${i + 1} in ${m.id}`)
    if ((l.finished.nextLessonId ?? null) !== (m.lessons[i + 1] ?? null))
      problems.push(`${lf}: finished.nextLessonId must be "${m.lessons[i + 1] ?? '(none)'}"`)
  })
}
for (const id of byId.keys()) if (!used.has(id)) problems.push(`content/lessons/${id}.json: no module lists this lesson`)

// README §8: a JSON Schema for lesson files, generated from the same zod schema so the two never disagree.
// Editors can use it for autocompletion. CI fails if the committed file is out of date (run with --write to update).
const schemaPath = join(import.meta.dirname, '..', 'content', 'lesson.schema.json')
const jsonSchema = JSON.stringify(z.toJSONSchema(Lesson, { unrepresentable: 'any' }), null, 2) + '\n'
if (process.argv.includes('--write')) writeFileSync(schemaPath, jsonSchema)
else if (!existsSync(schemaPath) || readFileSync(schemaPath, 'utf8') !== jsonSchema)
  problems.push('content/lesson.schema.json is out of date. Run: node scripts/validate-content.ts --write')

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem(s) found.`)
  process.exit(1)
}
console.log(`Content is valid: ${byId.size} lessons, ${modules.length} modules, ${terms.size} glossary terms.`)
