import { describe, expect, test } from 'vitest'
import type { GlossaryEntry, Lesson } from '../content/schema.ts'
import { loadContent } from './content.ts'
import { lintLesson, lintText } from './lint-content.ts'

const { banned, glossary } = loadContent()
const gloss = glossary.data as GlossaryEntry[]
const messages = (text: string, kind: 'prose' | 'comparison' | 'question' = 'prose') =>
  lintText(text, kind, banned, gloss).map((i) => `${i.level}: ${i.message}`)

describe('content linter (README §7)', () => {
  test('idioms and judging words', () => {
    expect(messages("Let's dive into loops.").join()).toMatch(/let's.*dive into|dive into.*let's/)
    expect(messages('This is simply a list.')).toEqual(['error: judging word "simply"'])
    expect(messages('It is easy, right?')).toHaveLength(2)
    expect(messages('Count from the right.')).toEqual([])
  })
  test('anthropomorphism after computer or program', () => {
    expect(messages('The computer thinks about the answer.')[0]).toMatch(/anthropomorphism/)
    expect(messages('The computer checks the answer.')).toEqual([])
  })
  test('sentence length: warning over 25 words, error over 35', () => {
    const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ') + '.'
    expect(messages(words(25))).toEqual([])
    expect(messages(words(26))[0]).toMatch(/^warning: sentence has 26 words/)
    expect(messages(words(36))[0]).toMatch(/^error: sentence has 36 words/)
  })
  test('synonyms marked "do not use" in the glossary', () => {
    expect(messages('Type the command.')).toEqual(['error: "command": use the chosen term "instruction"'])
  })
  test('quiz wording', () => {
    expect(messages('All of the above', 'question')[0]).toMatch(/all\/none of the above/)
    expect(messages('Which is NOT an input?', 'question')[0]).toMatch(/NOT\/EXCEPT/)
  })
  test('analogies only inside comparison boxes', () => {
    expect(messages('A variable is like a box.')[0]).toMatch(/analogy "is like"/)
    expect(messages('Think of it as a box.')[0]).toMatch(/analogy/)
    expect(messages('A bit is similar to a switch.', 'comparison')).toEqual([])
    expect(messages('A bit is similar to a switch.')[0]).toMatch(/analogy/)
  })
  test('text inside `code` is not checked', () => {
    expect(messages('Type `print("simply!")`.')).toEqual([])
  })
  test('glossary terms used before they are defined', () => {
    const lesson = JSON.parse(JSON.stringify(loadContent().lessons.find((l) => l.file.endsWith('wcd-01.json'))!.data)) as Lesson
    expect(lintLesson(lesson, 'x', banned, gloss, new Set())).toEqual([])
    lesson.concept[0].text[4] = 'Then the computer saves a file in storage.'
    const issues = lintLesson(lesson, 'x', banned, gloss, new Set()).map((i) => i.message)
    expect(issues.join('\n')).toMatch(/"file"/)
    expect(issues.join('\n')).toMatch(/"storage"/)
    expect(lintLesson(lesson, 'x', banned, gloss, new Set(['file', 'storage', 'save']))).toEqual([])
  })
})

test('code lines longer than 60 characters', async () => {
  const { lintLesson } = await import('./lint-content.ts')
  const lesson = JSON.parse(JSON.stringify(loadContent().lessons.find((l) => l.file.endsWith('wcd-04.json'))!.data)) as Lesson
  lesson.predictRun!.code = `print("${'x'.repeat(60)}")`
  expect(lintLesson(lesson, 'x', banned, gloss, new Set(['input', 'output', 'device', 'process', 'instruction', 'program', 'memory', 'storage', 'file', 'save'])).map((i) => i.message))
    .toEqual(['code line 1 has 69 characters (maximum 60)'])
})

test('concept screens need 3–5 sentences, counted as sentences, not array items', async () => {
  const { conceptSentenceIssues } = await import('./lint-content.ts')
  const lesson = JSON.parse(JSON.stringify(loadContent().lessons.find((l) => l.file.endsWith('wcd-01.json'))!.data)) as Lesson
  expect(conceptSentenceIssues(lesson, 'x')).toEqual([])
  lesson.concept[0].text = ['One. Two. Three. Four. Five. Six.']
  expect(conceptSentenceIssues(lesson, 'x').map((i) => i.message)).toEqual(['concept screen has 6 sentences (3–5 required)'])
  lesson.concept[0].text = ['One sentence only.']
  expect(conceptSentenceIssues(lesson, 'x')).toHaveLength(1)
})

test('anthropomorphism also covers expects, reads and telling the machine', () => {
  expect(messages('The spaces are not what Python expects.')[0]).toMatch(/anthropomorphism "Python expects"/)
  expect(messages('Python cannot read this line.')[0]).toMatch(/anthropomorphism/)
  expect(messages('To tell Python that a number is binary, write 0b.')[0]).toMatch(/anthropomorphism "tell Python"/)
  expect(messages('The computer changes information in memory quickly.')).toEqual([])
})

test('abbreviations count as uses of a glossary term', () => {
  const lesson = JSON.parse(JSON.stringify(loadContent().lessons.find((l) => l.file.endsWith('wcd-03.json'))!.data)) as Lesson
  lesson.extra!.body = 'A laptop can have 16 GB of memory.'
  const defined = new Set(['input', 'output', 'device', 'process', 'instruction', 'program'])
  expect(lintLesson(lesson, 'x', banned, gloss, defined).map((i) => i.message).join('\n')).toMatch(/"gigabyte" \("GB"\)/)
})

test('figures need real alt text and a valid SVG file', () => {
  const lesson = JSON.parse(JSON.stringify(loadContent().lessons.find((l) => l.file.endsWith('bin-03.json'))!.data)) as Lesson
  const figureErrors = () => lintLesson(lesson, 'x', banned, gloss, new Set(['bit', 'binary', 'place value', 'decimal'])).filter((i) => i.path.includes('figure')).map((i) => i.message)
  expect(figureErrors()).toEqual([])
  lesson.concept[0].figure!.alt = ''
  expect(figureErrors().join('\n')).toMatch(/alt is missing or too short/)
  lesson.concept[0].figure!.alt = 'Picture of a table with four columns and four rows.'
  expect(figureErrors().join('\n')).toMatch(/"image of" or "picture of"/)
  lesson.concept[0].figure!.src = 'figures/no-such-file.svg'
  expect(figureErrors().join('\n')).toMatch(/does not exist/)
})

test('worked-example step figures are checked too', () => {
  const lesson = JSON.parse(JSON.stringify(loadContent().lessons.find((l) => l.file.endsWith('bin-03.json'))!.data)) as Lesson
  lesson.workedExample[0].figure = { src: lesson.concept[0].figure!.src, alt: '', caption: 'A caption.' }
  const msgs = lintLesson(lesson, 'x', banned, gloss, new Set(['bit', 'binary', 'place value', 'decimal'])).filter((i) => i.path === 'workedExample.0.figure')
  expect(msgs.map((i) => i.message).join('\n')).toMatch(/alt is missing or too short/)
})
