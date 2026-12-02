// Reads every content file from disk, for the CI scripts.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const contentDir = join(import.meta.dirname, '..', 'content')
const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'))
const readDir = (dir: string) =>
  readdirSync(join(contentDir, dir)).filter((f) => f.endsWith('.json')).map((f) => ({ file: `content/${dir}/${f}`, data: read(join(contentDir, dir, f)) }))

export const loadContent = () => ({
  modules: readDir('modules'),
  lessons: readDir('lessons'),
  glossary: { file: 'content/glossary.json', data: read(join(contentDir, 'glossary.json')) },
  banned: read(join(contentDir, 'banned-phrases.json')) as BannedPhrases,
  strings: { file: 'src/strings/en.json', data: read(join(contentDir, '..', 'src', 'strings', 'en.json')) as Record<string, string> },
})

export type BannedPhrases = {
  idioms: string[]
  judging: string[]
  anthropomorphicVerbs: string[]
  anthropomorphicSubjects: string[]
  anthropomorphicTargets: string[] // "tell Python ...": a person talking to the machine
  analogyMarkers: string[]
}
