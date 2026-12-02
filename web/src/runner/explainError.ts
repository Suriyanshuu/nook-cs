import { t } from '../strings/t'

// Turns raw Python errors into calm, literal messages: what happened, where, why, how to fix it (README §9).
export type PyError = { type: string; message: string; line: number | null; traceback: string }
export type Explained = { summary: string; fix: string; line: number | null; lineText?: string }

export function parseTraceback(tb: string): PyError {
  const start = tb.indexOf('File "<code>"')
  const learnerPart = start >= 0 ? 'Traceback (most recent call last):\n  ' + tb.slice(start) : tb
  const lines = tb.trim().split('\n')
  const last = lines[lines.length - 1] ?? ''
  const m = last.match(/^(\w+(?:Error|Exception|Warning)?):\s*(.*)$/)
  const lineNums = [...tb.matchAll(/File "<code>", line (\d+)/g)]
  return {
    type: m?.[1] ?? 'Error',
    message: m?.[2] ?? last,
    line: lineNums.length ? Number(lineNums[lineNums.length - 1][1]) : null,
    traceback: learnerPart.trim(),
  }
}

export function explainError(e: PyError, code: string): Explained {
  const at = e.line ? t('err.line', { n: e.line }) : ''
  const base = { line: e.line, lineText: e.line ? code.split('\n')[e.line - 1] : undefined }
  const msg = e.message
  const say = (key: 'bracket' | 'quote' | 'indent' | 'syntax' | 'name' | 'zero' | 'type' | 'other', vars: Record<string, string> = {}) => {
    const summary = t(`err.${key}`, { at, ...vars })
    // The line prefix ends the "Line 4: " part, so the sentence after it starts in lower case; without a line, capitalise it.
    return { ...base, summary: at ? summary : summary[0].toUpperCase() + summary.slice(1), fix: t(`err.${key}.fix`, vars) }
  }

  const bracket = msg.match(/'([([{])' was never closed/)
  if (bracket) return say('bracket', { close: { '(': ')', '[': ']', '{': '}' }[bracket[1]]! })
  if (/unterminated string literal|EOL while scanning/.test(msg)) return say('quote')
  if (e.type === 'IndentationError' || e.type === 'TabError') return say('indent')
  if (e.type === 'SyntaxError') return say('syntax')
  const name = msg.match(/name '(\w+)' is not defined/)
  if (e.type === 'NameError' && name) return say('name', { name: name[1] })
  if (e.type === 'ZeroDivisionError') return say('zero')
  if (e.type === 'TypeError') return say('type')
  return say('other', { type: e.type })
}
