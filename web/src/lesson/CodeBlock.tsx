import type { ReactNode } from 'react'

// A calm Python highlighter (README §5): comments, text, numbers and a few keywords, in muted theme colours.
// ponytail: line-by-line regex, no multi-line strings; enough for short lesson examples.
const TOKEN = /(#.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(\b0b[01]+\b|\b\d+(?:\.\d+)?\b)|(\b(?:print|bin|len|range|if|elif|else|for|while|in|def|return|and|or|not|True|False|None|import|from)\b)/g
const KIND = ['tk-comment', 'tk-string', 'tk-number', 'tk-keyword']

export function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > last) out.push(line.slice(last, m.index))
    const kind = m.slice(1).findIndex((g) => g !== undefined)
    out.push(<span key={m.index} className={KIND[kind]}>{m[0]}</span>)
    last = m.index + m[0].length
  }
  if (last < line.length) out.push(line.slice(last))
  return out
}

/**
 * Code with line numbers. Long lines wrap instead of scrolling sideways (README §5); a wrapped line continues
 * on the next row without a new number, so the learner can see that it is still the same line.
 * `startLine` shows a single line with its real number, for error messages.
 */
export function CodeBlock({ code, startLine = 1, highlight: errorLine }: { code: string; startLine?: number; highlight?: number }) {
  return (
    <pre className="code-block" translate="no">
      <code>
        {code.split('\n').map((line, i) => {
          const n = startLine + i
          return (
            <span key={i} className={n === errorLine ? 'code-line code-line-error' : 'code-line'}>
              <span className="ln" aria-hidden="true">{n}</span>
              <span className="lc">{line ? highlight(line) : ' '}</span>
            </span>
          )
        })}
      </code>
    </pre>
  )
}
