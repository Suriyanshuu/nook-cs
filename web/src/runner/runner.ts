import { parseTraceback, type PyError } from './explainError'

export type RunResult =
  | { kind: 'done'; stdout: string }
  | { kind: 'error'; stdout: string; error: PyError }
  | { kind: 'loadFailed' }
  | { kind: 'stopped' }

let worker: Worker | null = null
let loaded = false
let pending: ((r: RunResult) => void) | null = null

export const isPythonLoaded = () => loaded

/** Runs `code` and resolves with its output. `onLoaded` fires once Python is ready (the first run downloads it). */
export function runPython(code: string, onLoaded?: () => void): Promise<RunResult> {
  worker ??= new Worker(new URL('./pyodide.worker.ts', import.meta.url), { type: 'module' })
  return new Promise((resolve) => {
    pending = resolve
    worker!.onmessage = (e) => {
      const m = e.data
      if (m.kind === 'loaded') {
        loaded = true
        onLoaded?.()
        return
      }
      pending = null
      if (m.kind === 'error') resolve({ kind: 'error', stdout: m.stdout, error: parseTraceback(m.traceback) })
      else resolve(m)
    }
    worker!.postMessage({ code })
  })
}

/** The learner pressed Stop: end the worker. Python loads again on the next run. */
export function stopPython() {
  worker?.terminate()
  worker = null
  loaded = false
  pending?.({ kind: 'stopped' })
  pending = null
}

/** Compares output while ignoring case and whitespace at line ends (README §9). */
export const sameOutput = (a: string, b: string) => normalise(a) === normalise(b)
const normalise = (s: string) =>
  s.replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trim().toLowerCase()
