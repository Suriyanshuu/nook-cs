// Content linter (README §7). Fails CI on wording that breaks the content style guide.
// Run: node scripts/lint-content.ts
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { GlossaryEntry, Lesson, Module, Question } from '../content/schema.ts'
import { loadContent, type BannedPhrases } from './content.ts'

export type Issue = { level: 'error' | 'warning'; file: string; path: string; message: string }
type Kind = 'prose' | 'comparison' | 'question'
type Field = { path: string; text: string; kind: Kind; glossary: boolean }

// Matches a whole word or phrase. Word boundaries apply only at ends that are letters, so ", right?" also matches.
const phrase = (p: string) => {
  const body = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`${/^\w/.test(p) ? "(?<![\\w'])" : ''}${body}${/\w$/.test(p) ? "(?![\\w'])" : ''}`, 'i')
}
const stripCode = (s: string) => s.replace(/`[^`]*`/g, ' CODE ')

export function sentences(text: string): string[] {
  return stripCode(text).split(/(?<=[.?!])\s+(?=[A-Z0-9"(])/).filter((s) => s.trim())
}

/** Language rules for one piece of text. */
export function lintText(text: string, kind: Kind, banned: BannedPhrases, glossary: GlossaryEntry[]): Omit<Issue, 'file' | 'path'>[] {
  const out: Omit<Issue, 'file' | 'path'>[] = []
  const plain = stripCode(text)
  for (const p of banned.idioms) if (phrase(p).test(plain)) out.push({ level: 'error', message: `idiom or playful phrase "${p}"` })
  for (const p of banned.judging) if (phrase(p).test(plain)) out.push({ level: 'error', message: `judging word "${p}"` })
  // "Python expects", "the computer can read", "what Python expects", "tell Python": describe what happens mechanically instead.
  const verbs = banned.anthropomorphicVerbs.join('|')
  const anthro = new RegExp(`\\b(${banned.anthropomorphicSubjects.join('|')})\\s+(?:can(?:not)?\\s+|does not\\s+|will\\s+)?(${verbs})\\b`, 'i')
  const told = new RegExp(`\\btells?\\s+(${banned.anthropomorphicTargets.join('|')})\\b`, 'i')
  const a = plain.match(anthro) ?? plain.match(told)
  if (a) out.push({ level: 'error', message: `anthropomorphism "${a[0]}": use checks, stores or follows` })
  if (kind !== 'comparison')
    for (const p of banned.analogyMarkers) if (phrase(p).test(plain)) out.push({ level: 'error', message: `analogy "${p}" outside a comparison box` })
  for (const g of glossary)
    for (const syn of g.doNotUse ?? []) if (phrase(syn).test(plain)) out.push({ level: 'error', message: `"${syn}": use the chosen term "${g.term}"` })
  if (/!/.test(plain)) out.push({ level: 'warning', message: 'exclamation mark' })
  for (const s of sentences(text)) {
    const words = s.trim().split(/\s+/).length
    if (words > 35) out.push({ level: 'error', message: `sentence has ${words} words (maximum 35): "${s.slice(0, 60)}…"` })
    else if (words > 25) out.push({ level: 'warning', message: `sentence has ${words} words (aim for 25 or fewer): "${s.slice(0, 60)}…"` })
  }
  if (kind === 'question') {
    if (/\b(all|none) of the above\b/i.test(plain)) out.push({ level: 'error', message: '"all/none of the above" is not allowed' })
    if (/\b(NOT|EXCEPT)\b/.test(plain)) out.push({ level: 'error', message: 'NOT/EXCEPT questions are not allowed: write a positive question' })
  }
  return out
}

function questionFields(q: Question, path: string): Field[] {
  return [
    { path: `${path}.stem`, text: q.stem, kind: 'question', glossary: true },
    ...q.options.map((o, i) => ({ path: `${path}.options.${i}`, text: o, kind: 'question' as const, glossary: true })),
    { path: `${path}.whyCorrect`, text: q.whyCorrect, kind: 'prose', glossary: true },
    ...Object.entries(q.whyWrong).map(([k, w]) => ({ path: `${path}.whyWrong.${k}`, text: w, kind: 'prose' as const, glossary: true })),
    { path: `${path}.hint`, text: q.hint, kind: 'prose', glossary: true },
  ]
}

/** Every piece of learner-facing text in a lesson, in screen order. Title and objectives may name terms before they are defined. */
export function lessonFields(l: Lesson): Field[] {
  const f = (path: string, text: string | undefined, kind: Kind = 'prose', glossary = true): Field[] => (text ? [{ path, text, kind, glossary }] : [])
  return [
    ...f('title', l.title, 'prose', false),
    ...l.objectives.flatMap((o, i) => f(`objectives.${i}`, o, 'prose', false)),
    ...(l.recap ?? []).flatMap((q, i) => questionFields(q, `recap.${i}`)),
    ...l.terms.flatMap((t, i) => [...f(`terms.${i}.everyday`, t.everyday, 'prose', false), ...f(`terms.${i}.cs`, t.cs, 'prose', false)]),
    ...l.concept.flatMap((c, i) => [
      ...f(`concept.${i}.heading`, c.heading),
      ...c.text.flatMap((s, j) => f(`concept.${i}.text.${j}`, s)),
      ...f(`concept.${i}.table.caption`, c.table?.caption),
      ...f(`concept.${i}.diagram.alt`, c.diagram?.alt),
      ...f(`concept.${i}.diagram.caption`, c.diagram?.caption),
      ...(c.diagram?.labels ?? []).flatMap((s, j) => f(`concept.${i}.diagram.labels.${j}`, s)),
      ...f(`concept.${i}.figure.alt`, c.figure?.alt),
      ...f(`concept.${i}.figure.caption`, c.figure?.caption),
      ...svgTexts(c.figure?.src).flatMap((s, j) => f(`concept.${i}.figure.svg.text.${j}`, s)),
      ...f(`concept.${i}.comparison.like`, c.comparison?.like, 'comparison'),
      ...f(`concept.${i}.comparison.difference`, c.comparison?.difference, 'comparison'),
      ...f(`concept.${i}.unplugged`, c.unplugged),
    ]),
    ...l.workedExample.flatMap((s, i) => [...f(`workedExample.${i}.label`, s.label), ...f(`workedExample.${i}.text`, s.text), ...f(`workedExample.${i}.table.caption`, s.table?.caption),
      ...f(`workedExample.${i}.figure.alt`, s.figure?.alt),
      ...f(`workedExample.${i}.figure.caption`, s.figure?.caption),
      ...svgTexts(s.figure?.src).flatMap((t, j) => f(`workedExample.${i}.figure.svg.text.${j}`, t))]),
    ...f('predictRun.explanation', l.predictRun?.explanation),
    ...f('yourTurn.instructions', l.yourTurn.instructions),
    ...(l.yourTurn.steps ?? []).flatMap((s, i) => f(`yourTurn.steps.${i}`, s)),
    ...f('yourTurn.successCriterion', l.yourTurn.successCriterion),
    ...l.yourTurn.hints.flatMap((h, i) => f(`yourTurn.hints.${i}`, h)),
    ...(l.yourTurn.answers ? f('yourTurn.solution', l.yourTurn.solution) : []),
    ...l.check.flatMap((q, i) => questionFields(q, `check.${i}`)),
    ...f('extra.title', l.extra?.title),
    ...f('extra.body', l.extra?.body),
    ...l.finished.learned.flatMap((s, i) => f(`finished.learned.${i}`, s)),
  ]
}

const figurePath = (src: string) => join(import.meta.dirname, '..', 'public', src)
/** The words inside a figure's <text> elements: learner-facing, so the §7 rules apply to them too. */
function svgTexts(src: string | undefined): string[] {
  if (!src || !existsSync(figurePath(src))) return []
  return [...readFileSync(figurePath(src), 'utf8').matchAll(/<text\b[^>]*>([^<]+)<\/text>/g)].map((m) => m[1].trim())
}

/** Figures are instructional (README §5): real alt text, and an SVG that follows content/FIGURES.md. */
export function figureIssues(l: Lesson, file: string): Issue[] {
  const items = [...l.concept.map((c, i) => ({ c, path: `concept.${i}.figure` })), ...l.workedExample.map((c, i) => ({ c, path: `workedExample.${i}.figure` }))]
  return items.flatMap(({ c, path: where }) => {
    if (!c.figure) return []
    const out: string[] = []
    const alt = c.figure.alt?.trim() ?? ''
    if (alt.length < 20) out.push('figure alt is missing or too short: describe what the diagram teaches (20+ characters)')
    if (/^(an? |the )?(image|picture|photo|graphic) of\b/i.test(alt)) out.push('figure alt starts with "image of" or "picture of": describe the content')
    const path = figurePath(c.figure.src)
    if (!existsSync(path)) out.push(`figure file public/${c.figure.src} does not exist`)
    else {
      const svg = readFileSync(path, 'utf8')
      const root = svg.match(/<svg\b[^>]*>/)?.[0] ?? ''
      if (!/<title>[^<]+<\/title>/.test(svg)) out.push(`public/${c.figure.src} has no <title>`)
      if (!/\bviewBox=/.test(root) || /\s(width|height)=/.test(root)) out.push(`public/${c.figure.src}: the <svg> needs a viewBox and no width or height`)
      if (/<(image|script|animate\w*|set|foreignObject)\b|\son\w+=|@keyframes|data:image/i.test(svg))
        out.push(`public/${c.figure.src} has raster images, scripts or animation`)
    }
    return out.map((message) => ({ level: 'error' as const, file, path: where, message }))
  })
}

/** Code that learners read. README §5: lines of 60 characters or fewer, so code never scrolls sideways on a phone. */
export function codeFields(l: Lesson): { path: string; code: string }[] {
  const c = (path: string, code: string | undefined) => (code === undefined ? [] : [{ path, code }])
  return [
    ...l.workedExample.flatMap((s, i) => c(`workedExample.${i}.code`, s.code)),
    ...c('predictRun.code', l.predictRun?.code),
    ...(l.predictRun?.options ?? []).flatMap((o, i) => c(`predictRun.options.${i}`, o)),
    ...c('yourTurn.starterCode', l.yourTurn.starterCode),
    ...(l.yourTurn.starterCode !== undefined ? c('yourTurn.solution', l.yourTurn.solution) : []),
  ]
}

/** README §8: each concept screen has 3–5 short sentences. Counts sentences, not array items. */
export function conceptSentenceIssues(l: Lesson, file: string): Issue[] {
  return l.concept.flatMap((c, i) => {
    const n = c.text.reduce((sum, t) => sum + sentences(t).length, 0)
    return n >= 3 && n <= 5 ? [] : [{ level: 'error' as const, file, path: `concept.${i}.text`, message: `concept screen has ${n} sentences (3–5 required)` }]
  })
}

/** All rules for one lesson. `definedBefore` holds the glossary terms defined in earlier lessons. */
export function lintLesson(l: Lesson, file: string, banned: BannedPhrases, glossary: GlossaryEntry[], definedBefore: Set<string>): Issue[] {
  const issues: Issue[] = []
  const defined = new Set([...definedBefore, ...l.terms.map((t) => t.term)])
  for (const field of lessonFields(l)) {
    for (const i of lintText(field.text, field.kind, banned, glossary)) issues.push({ ...i, file, path: field.path })
    if (!field.glossary) continue
    const plain = stripCode(field.text)
    for (const g of glossary) {
      if (defined.has(g.term)) continue
      const hit = [g.term, ...(g.forms ?? [])].find((w) => phrase(w).test(plain))
      if (hit) issues.push({ level: 'error', file, path: field.path, message: `glossary term "${g.term}" ("${hit}") is used before it is defined. Add it to this lesson's terms or reword.` })
    }
  }
  issues.push(...conceptSentenceIssues(l, file))
  issues.push(...figureIssues(l, file))
  for (const { path, code } of codeFields(l))
    code.split('\n').forEach((line, i) => {
      if (line.length > 60) issues.push({ level: 'error', file, path, message: `code line ${i + 1} has ${line.length} characters (maximum 60)` })
    })
  return issues
}

function main() {
  const { modules, lessons, glossary, banned, strings } = loadContent()
  const gloss = glossary.data as GlossaryEntry[]
  const byId = new Map(lessons.map(({ file, data }) => [(data as Lesson).id, { file, lesson: data as Lesson }]))
  const issues: Issue[] = []
  // Every module is open, so a lesson may use only terms defined earlier in its own module or in the modules it builds on.
  const mods = new Map(modules.map(({ file, data }) => [(data as Module).id, { file, m: data as Module }]))
  const termsOf = (id: string, seen = new Set<string>()): string[] => {
    const entry = mods.get(id)
    if (!entry || seen.has(id)) return []
    seen.add(id)
    return [...entry.m.lessons.flatMap((l) => byId.get(l)?.lesson.terms.map((t) => t.term) ?? []), ...(entry.m.buildsOn ?? []).flatMap((b) => termsOf(b, seen))]
  }
  for (const { file, m } of mods.values()) {
    for (const b of m.buildsOn ?? []) if (!mods.has(b)) issues.push({ level: 'error', file, path: 'buildsOn', message: `no module "${b}"` })
    const defined = new Set((m.buildsOn ?? []).flatMap((b) => termsOf(b)))
    for (const id of m.lessons) {
      const entry = byId.get(id)
      if (!entry) continue
      issues.push(...lintLesson(entry.lesson, entry.file, banned, gloss, defined))
      for (const t of entry.lesson.terms) defined.add(t.term)
    }
  }
  // Module cards and the glossary are learner-facing text too.
  for (const { file, data } of modules) {
    const m = data as Module
    for (const [path, text] of [['title', m.title], ['description', m.description]] as const)
      for (const i of lintText(text, 'prose', banned, gloss)) issues.push({ ...i, file, path })
  }
  gloss.forEach((g, n) => {
    for (const [path, text] of [['everyday', g.everyday], ['cs', g.cs]] as const)
      if (text) for (const i of lintText(text, 'prose', banned, gloss)) issues.push({ ...i, file: glossary.file, path: `${n}.${path}` })
  })
  for (const [key, value] of Object.entries(strings.data))
    for (const i of lintText(value, 'prose', banned, gloss)) issues.push({ ...i, file: strings.file, path: key })

  for (const i of issues) console.log(`${i.level === 'error' ? 'ERROR  ' : 'warning'} ${i.file} ${i.path}: ${i.message}`)
  const errors = issues.filter((i) => i.level === 'error').length
  console.log(`\n${errors} error(s), ${issues.length - errors} warning(s).`)
  if (errors) process.exit(1)
}

if (import.meta.main) main()
