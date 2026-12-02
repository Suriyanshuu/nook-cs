// Fails when the JavaScript a lesson page loads is over 200 KB gzipped (README §3). Run after `vite build`.
// The Pyodide worker is excluded: it loads only when the learner presses Run the code.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const LIMIT = 200 * 1024
const dir = join(import.meta.dirname, '..', 'dist', 'assets')
const files = readdirSync(dir).filter((f) => f.endsWith('.js') && !f.includes('worker'))
const total = files.reduce((sum, f) => sum + gzipSync(readFileSync(join(dir, f))).length, 0)
console.log(`Lesson page JavaScript: ${(total / 1024).toFixed(1)} KB gzipped (limit ${LIMIT / 1024} KB).`)
if (total > LIMIT) process.exit(1)
