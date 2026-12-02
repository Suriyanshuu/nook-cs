import { isValidElement, type ReactElement } from 'react'
import { expect, test } from 'vitest'
import { highlight } from './CodeBlock'

test('highlighter marks keywords, text, numbers and comments, and keeps every character', () => {
  const parts = highlight('print("Hi", 0b101, 7)  # note')
  const kinds = parts.filter(isValidElement).map((p) => [(p as ReactElement<{ className: string; children: string }>).props.className, (p as ReactElement<{ children: string }>).props.children])
  expect(kinds).toEqual([['tk-keyword', 'print'], ['tk-string', '"Hi"'], ['tk-number', '0b101'], ['tk-number', '7'], ['tk-comment', '# note']])
  const text = parts.map((p) => (isValidElement(p) ? (p as ReactElement<{ children: string }>).props.children : p)).join('')
  expect(text).toBe('print("Hi", 0b101, 7)  # note')
})
