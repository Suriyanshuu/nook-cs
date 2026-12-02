import { expect, test } from 'vitest'
import { explainError, parseTraceback } from './explainError'
import { sameOutput } from './runner'

const pyodideTb = (tail: string) =>
  `Traceback (most recent call last):\n  File "/lib/python313.zip/_pyodide/_base.py", line 597, in eval_code_async\n    await CodeRunner(\n${tail}`

test('missing bracket names the line and the bracket', () => {
  const e = parseTraceback(pyodideTb(`  File "<code>", line 2\n    print("hello"\n         ^\nSyntaxError: '(' was never closed`))
  expect(e).toMatchObject({ type: 'SyntaxError', line: 2 })
  expect(e.traceback.startsWith('Traceback')).toBe(true)
  expect(e.traceback).not.toContain('_pyodide')
  const x = explainError(e, 'x = 1\nprint("hello"')
  expect(x.summary).toBe('Line 2: the closing bracket ) is missing.')
  expect(x.lineText).toBe('print("hello"')
})

test('NameError names the missing name', () => {
  const e = parseTraceback(pyodideTb(`  File "<code>", line 1, in <module>\nNameError: name 'totl' is not defined`))
  expect(explainError(e, 'print(totl)').summary).toBe('Line 1: the name totl has no value yet.')
})

test('unknown errors still give a line and a next step', () => {
  const e = parseTraceback(pyodideTb(`  File "<code>", line 3, in <module>\nValueError: invalid literal`))
  expect(explainError(e, 'a\nb\nc').summary).toBe('Line 3: the code stopped with an error called ValueError.')
})

test('output comparison ignores case and line-end spaces only', () => {
  expect(sameOutput('Hello  \n5\n', 'hello\n5')).toBe(true)
  expect(sameOutput('hello\n5', 'hello\n6')).toBe(false)
})
