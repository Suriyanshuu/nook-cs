import { Fragment, type ReactNode } from 'react'
import type { Lesson } from '../../content/schema'
import { glossary } from '../content'
import { t } from '../strings/t'

type Term = Lesson['terms'][number]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Lesson text. Supports `code` and **bold**. */
export function Prose({ paragraphs, inline }: { paragraphs: string[]; inline?: boolean }) {
  if (inline) return <>{paragraphs.map((p, i) => <Fragment key={i}>{format(p)}</Fragment>)}</>
  return <>{paragraphs.map((p, i) => <p key={i}>{format(p)}</p>)}</>
}

/**
 * Inline term definitions (README §12) without small click targets (README §4): a box that is always visible and
 * lists each of the lesson's terms used in the text above it, with its meaning in computing.
 */
export function WordsOnScreen({ texts, terms }: { texts: string[]; terms: Term[] }) {
  const plain = texts.join(' ').replace(/`[^`]*`/g, ' ')
  const used = terms.filter((term) => {
    const forms = [term.term, ...(glossary.find((g) => g.term === term.term)?.forms ?? [])]
    return forms.some((f) => new RegExp(`(?<![\\w'])${escape(f)}(?![\\w'])`, 'i').test(plain))
  })
  if (!used.length) return null
  return (
    <aside className="box words" aria-label={t('words.title')}>
      <p><strong>{t('words.title')}</strong></p>
      <dl>
        {used.map((term) => (
          <div key={term.term}><dt>{term.term}</dt><dd>{term.cs}</dd></div>
        ))}
      </dl>
    </aside>
  )
}

function format(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((s, i) =>
    s.startsWith('`') && s.endsWith('`') && s.length > 1 ? <code key={i} translate="no">{s.slice(1, -1)}</code>
    : s.startsWith('**') && s.endsWith('**') ? <strong key={i}>{s.slice(2, -2)}</strong>
    : s,
  )
}
