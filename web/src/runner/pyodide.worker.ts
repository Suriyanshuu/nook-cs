// Runs learner Python in a Web Worker. Pyodide is downloaded only when the learner first presses Run.
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/'

type Pyodide = {
  setStdout(o: { batched: (s: string) => void }): void
  setStderr(o: { batched: (s: string) => void }): void
  runPythonAsync(code: string): Promise<unknown>
}
let loading: Promise<Pyodide> | null = null

async function load(): Promise<Pyodide> {
  const { loadPyodide } = await import(/* @vite-ignore */ `${PYODIDE}pyodide.mjs`)
  return loadPyodide({ indexURL: PYODIDE })
}

self.onmessage = async (e: MessageEvent<{ code: string }>) => {
  let py: Pyodide
  try {
    py = await (loading ??= load())
  } catch {
    loading = null
    postMessage({ kind: 'loadFailed' })
    return
  }
  postMessage({ kind: 'loaded' })
  const lines: string[] = []
  py.setStdout({ batched: (s) => lines.push(s) })
  py.setStderr({ batched: (s) => lines.push(s) })
  try {
    // A fresh namespace each run, so names from an earlier run do not leak into this one.
    await py.runPythonAsync(`__calmcs_ns = {}\nexec(compile(${JSON.stringify(e.data.code)}, "<code>", "exec"), __calmcs_ns)`)
    postMessage({ kind: 'done', stdout: lines.join('\n') })
  } catch (err) {
    postMessage({ kind: 'error', stdout: lines.join('\n'), traceback: String((err as Error).message ?? err) })
  }
}
