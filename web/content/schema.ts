// Lesson data schema (README §8). The app imports only the types; CI parses every JSON file with these schemas.
import { z } from 'zod'

const text = z.string().trim().min(1)

const Table = z.object({
  caption: text,
  head: z.array(text).min(1),
  rows: z.array(z.array(z.string())).min(1),
})

// An instructional SVG in web/public/figures/, inlined so it uses theme tokens (authoring rules: content/FIGURES.md).
// Not decorative: the Decorative images setting never hides it. The linter checks alt, caption and the SVG file.
const Figure = z.object({ src: z.string().regex(/^figures\/[a-z0-9-]+\.svg$/), alt: text, caption: text })

export const Question = z
  .object({
    stem: text,
    options: z.array(text).min(3).max(4),
    correctIndex: z.number().int().min(0),
    whyCorrect: text,
    whyWrong: z.record(z.string(), text),
    hint: text,
  })
  .superRefine((q, ctx) => {
    if (q.correctIndex >= q.options.length) ctx.addIssue({ code: 'custom', message: 'correctIndex is outside options' })
    q.options.forEach((_, i) => {
      if (i !== q.correctIndex && !q.whyWrong[String(i)])
        ctx.addIssue({ code: 'custom', message: `whyWrong is missing an explanation for option ${i}` })
    })
  })

export const ConceptScreen = z.object({
  heading: text,
  text: z.array(text).min(3).max(5), // 3–5 short sentences (README §8)
  table: Table.optional(),
  // src names an SVG diagram in web/src/diagrams/<src>.tsx, drawn with theme tokens. labels (an addition) are the words inside it.
  diagram: z.object({ src: z.string().regex(/^[a-z0-9-]+$/), alt: text, caption: text, labels: z.array(text).min(1).optional() }).optional(),
  // See Figure above.
  figure: Figure.optional(),
  comparison: z.object({ like: text, difference: text }).optional(),
  unplugged: text.optional(),
})

export const Step = z.object({
  figure: Figure.optional(), // same as a concept figure: one visual per worked example, on the step it sums up
  label: text,
  text: text,
  code: z.string().optional(),
  table: Table.optional(),
})

export const Lesson = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    moduleId: text,
    number: z.number().int().min(1),
    title: text,
    timeRangeMinutes: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
    objectives: z.array(text.startsWith('You will be able to')).min(2).max(3),
    recap: z.array(Question).max(2).optional(),
    terms: z.array(z.object({ term: text, everyday: text.optional(), cs: text })).min(2).max(4),
    concept: z.array(ConceptScreen).min(1).max(3),
    workedExample: z.array(Step).min(1),
    predictRun: z
      .object({
        code: text,
        options: z.array(text).length(3),
        correctIndex: z.number().int().min(0).max(2),
        explanation: text,
        expectedOutput: z.string(),
      })
      .optional(),
    yourTurn: z
      .object({
        instructions: text,
        steps: z.array(text).min(1).max(5).optional(), // addition: numbered steps, one action each
        starterCode: z.string().optional(),
        expectedOutput: z.string().optional(),
        answers: z.array(text).min(1).optional(), // text task: every accepted answer
        successCriterion: text,
        hints: z.tuple([text, text]),
        solution: text,
      })
      .refine((t) => (t.starterCode !== undefined && t.expectedOutput !== undefined) !== (t.answers !== undefined), {
        message: 'yourTurn needs either starterCode + expectedOutput (code task) or answers (text task), not both',
      }),
    check: z.array(Question).min(2).max(4),
    extra: z.object({ title: text, body: text, themed: z.boolean() }).optional(), // body: paragraphs separated by a blank line
    finished: z.object({ learned: z.array(text).min(1), nextLessonId: z.string().optional() }),
  })
  .refine((l) => l.timeRangeMinutes[0] <= l.timeRangeMinutes[1], { message: 'timeRangeMinutes must be [low, high]' })

export const Module = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  number: z.number().int().min(1),
  title: text,
  description: text,
  timeRangeMinutes: z.tuple([z.number().int(), z.number().int()]),
  lessons: z.array(z.string()).min(1),
  // Modules whose words this module uses. Every module is open; the module page names these, and the linter checks that
  // every glossary term is defined in this module or in one of these (or in a module they build on).
  buildsOn: z.array(z.string()).optional(),
  // The module's one icon (README §5): a 5 × 5 grid of bits, one string of 0s and 1s per row.
  icon: z.array(z.string().regex(/^[01]{5}$/)).length(5),
})

export const GlossaryEntry = z.object({
  term: text,
  everyday: text.optional(),
  cs: text,
  forms: z.array(text).optional(), // extra spellings the linter should match, e.g. plurals
  doNotUse: z.array(text).optional(),
})

export type Question = z.infer<typeof Question>
export type ConceptScreen = z.infer<typeof ConceptScreen>
export type Step = z.infer<typeof Step>
export type Lesson = z.infer<typeof Lesson>
export type Module = z.infer<typeof Module>
export type GlossaryEntry = z.infer<typeof GlossaryEntry>
export type Table = z.infer<typeof Table>
