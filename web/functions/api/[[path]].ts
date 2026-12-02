// Calm CS API on Cloudflare Pages Functions + D1. Same contract as the old FastAPI app (api/app/main.py).
// Data minimisation (README §13): an email, a password hash, the 18+ declaration, UI settings and lesson progress.
// No diagnosis, no age, no demographics. Metrics and survey answers carry no user or session id.
import { mergeProgress, type Progress } from '../../src/progress/merge.ts'

interface Stmt {
  bind(...values: unknown[]): Stmt
  first<T = Record<string, unknown>>(): Promise<T | null>
  run(): Promise<{ meta: { changes: number } }>
}
interface D1 { prepare(sql: string): Stmt; batch(statements: Stmt[]): Promise<unknown[]> }
interface Env { DB: D1; APP_URL?: string; EMAIL_FROM?: string; RESEND_API_KEY?: string; PBKDF2_ITERATIONS?: string }
interface Ctx { request: Request; env: Env; waitUntil(p: Promise<unknown>): void }
type Call = Ctx & { db: D1; url: URL; cookie?: string } // `cookie`: the session cookie to set on a successful response
type User = { id: number; email: string }

const COOKIE = 'calmcs_session'
const YEAR = 365 * 24 * 3600 // sessions never time out for the learner (README §2): renewed on every request
const RESET_MS = 3600_000
const WINDOW_MS = 15 * 60_000
const MAX_PROGRESS_BYTES = 256_000
const MAX_BODY_BYTES = 16_000 // every other JSON body: the largest valid one (a 5000-character message) fits
const MAX_ITERATIONS = 100_000 // the Workers PBKDF2 cap
const ID = /^[a-z0-9-]{1,64}$/
const KINDS = new Set(['view', 'retry', 'hint', 'reveal', 'complete'])
const SETTING_KEYS = new Set([
  'theme', 'mode', 'textSize', 'spacing', 'motion', 'sound', 'focusMode',
  'decorativeImages', 'feedbackDetail', 'hints', 'progressDisplay', 'lineSpacing', 'lessonView',
])

// ---------- Errors and validation ----------

class HttpError {
  status: number
  detail: unknown
  constructor(status: number, detail: unknown) { this.status = status; this.detail = detail }
}
/** Errors carry a short code; the web app turns each code into a plain-language message. */
function fail(status: number, code: string): never { throw new HttpError(status, code) }
/** 422 shaped like FastAPI's, so the client still sees a non-string detail. */
function invalid(field: string): never { throw new HttpError(422, [{ loc: ['body', field], msg: 'invalid', type: 'value_error' }]) }

type Body = Record<string, unknown>
const isObj = (v: unknown): v is Body => typeof v === 'object' && v !== null && !Array.isArray(v)
const len = (s: string) => [...s].length // code points, like Python len()

async function body(req: Request): Promise<Body> {
  const raw = await req.arrayBuffer()
  if (raw.byteLength > MAX_BODY_BYTES) fail(413, 'tooLarge')
  let b: unknown
  try { b = JSON.parse(new TextDecoder().decode(raw)) } catch { /* invalid below */ }
  return isObj(b) ? b : invalid('body')
}
function str(b: Body, k: string, max: number, o: { def?: string; min?: number; re?: RegExp } = {}): string {
  const v = k in b ? b[k] : o.def
  if (typeof v !== 'string' || len(v) > max || len(v) < (o.min ?? 0) || (o.re && !o.re.test(v))) invalid(k)
  return v
}
function int(b: Body, k: string, min: number, max: number, nullable = false): number | null {
  const v = k in b ? b[k] : nullable ? null : undefined
  if (v === null && nullable) return null
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) invalid(k)
  return v
}

function normaliseEmail(email: string): string {
  email = email.trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, 'email')
  return email
}

// ---------- Crypto ----------

const enc = new TextEncoder()
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const newToken = () => b64(random(32)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
/** Only hashes of session, reset and rate-limit keys are stored, so a database leak does not leak sessions. */
const sha256 = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('')

const iterations = (env: Env) => Math.min(MAX_ITERATIONS, Math.max(1, parseInt(env.PBKDF2_ITERATIONS ?? '', 10) || MAX_ITERATIONS))

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iter: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256))
}
async function hashPassword(password: string, iter: number) {
  const salt = random(16)
  return `pbkdf2_sha256$${iter}$${b64(salt)}$${b64(await pbkdf2(password, salt, iter))}`
}
/** Constant-time check. Returns the stored iteration count so login can re-hash weaker hashes. */
async function verifyPassword(password: string, stored: string): Promise<{ ok: boolean; iter: number }> {
  const [alg, it, salt, hash] = stored.split('$')
  const iter = Number(it)
  if (alg !== 'pbkdf2_sha256' || !Number.isInteger(iter) || iter < 1 || iter > MAX_ITERATIONS) return { ok: false, iter: 0 }
  let s: Uint8Array<ArrayBuffer>, expected: Uint8Array
  try { s = unb64(salt); expected = unb64(hash) } catch { return { ok: false, iter: 0 } }
  const got = await pbkdf2(password, s, iter)
  let diff = got.length ^ expected.length
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ (expected[i] ?? 0)
  return { ok: diff === 0, iter }
}
let dummy: Promise<string> | undefined
/** Verified against when there is no user, so the response time does not reveal which emails exist. */
const dummyHash = (env: Env) => (dummy ??= hashPassword('not-a-real-password', iterations(env)))

// ---------- Sessions, rate limit, email ----------

function setCookie(c: Call, value: string, maxAge: number) {
  const secure = c.url.protocol === 'https:' ? '; Secure' : ''
  return `${COOKIE}=${value}; Max-Age=${maxAge}; Path=/api; HttpOnly; SameSite=Lax${secure}`
}
function readCookie(req: Request): string | null {
  for (const part of (req.headers.get('Cookie') ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === COOKIE) return v.join('=') || null
  }
  return null
}
async function sessionStmt(c: Call, userId: number) {
  const token = newToken()
  c.cookie = token
  return c.db.prepare('INSERT INTO usersession (token_hash, user_id) VALUES (?, ?)').bind(await sha256(token), userId)
}

async function currentUser(c: Call): Promise<User> {
  const token = readCookie(c.request)
  const hash = token ? await sha256(token) : ''
  const user = token
    ? await c.db.prepare('SELECT u.id, u.email FROM usersession s JOIN user u ON u.id = s.user_id WHERE s.token_hash = ?').bind(hash).first<User>()
    : null
  if (!user) fail(401, 'signedOut')
  await c.db.prepare("UPDATE usersession SET last_seen = datetime('now') WHERE token_hash = ?").bind(hash).run()
  c.cookie = token! // rolling renewal
  return user
}

/** At most `limit` attempts per IP and email in 15 minutes. Only a SHA-256 of the pair is stored. */
async function rateLimit(c: Call, who: string, limit = 10) {
  const now = Date.now()
  const key = await sha256(`${c.request.headers.get('CF-Connecting-IP') ?? '?'}|${who}`)
  await c.db.prepare('DELETE FROM authattempt WHERE at <= ?').bind(now - WINDOW_MS).run()
  // One statement: count and insert together, so parallel requests cannot slip past the limit.
  const r = await c.db.prepare('INSERT INTO authattempt (key, at) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM authattempt WHERE key = ?1) < ?3')
    .bind(key, now, limit).run()
  if (r.meta.changes === 0) fail(429, 'tooMany')
}

async function sendResetEmail(env: Env, to: string, link: string) {
  if (!env.RESEND_API_KEY) {
    console.log(`RESEND_API_KEY is not set. Password reset link for ${to}: ${link}`)
    return
  }
  const text = 'You asked for a link to choose a new password for Calm CS.\n\n'
    + `Open this link to choose a new password:\n${link}\n\n`
    + 'The link works for 1 hour. If you did not ask for this link, you do not need to do anything. Your password stays the same.\n'
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: 'Choose a new password for Calm CS', text }),
    })
    if (!res.ok) console.error('Resend failed', res.status)
  } catch (e) {
    console.error('Resend failed', e)
  }
}

// ---------- Progress ----------

/** Keeps only the known shape: lessons that are objects, a days list, and `last` when it is an object. */
const cleanProgress = (p: Body): Progress => ({
  lessons: Object.fromEntries(Object.entries(isObj(p.lessons) ? p.lessons : {}).filter(([, v]) => isObj(v))) as Progress['lessons'],
  days: Array.isArray(p.days) ? p.days.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) : [],
  ...(isObj(p.last) ? { last: p.last as Progress['last'] } : {}),
})

// ---------- Routes ----------

const ok = (data: unknown) => Response.json(data)
const none = () => new Response(null, { status: 204 })
const today = () => new Date().toISOString().slice(0, 10) // UTC day

const routes: Record<string, (c: Call) => Promise<Response>> = {
  'POST /auth/signup': async (c) => {
    // TODO(legal): the 18+ check is a self-declaration. India DPDP rules (verifiable parental consent for under-18s;
    // no tracking or behavioural monitoring of children, from 14 May 2027) need review before any public launch.
    const b = await body(c.request)
    const rawEmail = str(b, 'email', 254), password = str(b, 'password', 1000)
    if (typeof b.isAdult !== 'boolean') invalid('isAdult')
    if (b.isAdult !== true) fail(400, 'adult')
    if (len(password) < 10) fail(400, 'password')
    const email = normaliseEmail(rawEmail)
    await rateLimit(c, email)
    if (await c.db.prepare('SELECT 1 FROM user WHERE email = ?').bind(email).first()) fail(409, 'exists')
    const user = await c.db.prepare('INSERT INTO user (email, password_hash, is_adult) VALUES (?, ?, 1) ON CONFLICT(email) DO NOTHING RETURNING id')
      .bind(email, await hashPassword(password, iterations(c.env))).first<{ id: number }>()
    if (!user) fail(409, 'exists')
    await c.db.batch([c.db.prepare('INSERT INTO userdata (user_id) VALUES (?)').bind(user.id), await sessionStmt(c, user.id)])
    return ok({ email })
  },

  'POST /auth/login': async (c) => {
    const b = await body(c.request)
    const email = str(b, 'email', 254).trim().toLowerCase(), password = str(b, 'password', 1000)
    await rateLimit(c, email)
    const user = await c.db.prepare('SELECT id, email, password_hash FROM user WHERE email = ?').bind(email)
      .first<User & { password_hash: string }>()
    const { ok: match, iter } = await verifyPassword(password, user?.password_hash ?? await dummyHash(c.env))
    if (!match || !user) fail(401, 'login')
    const stmts = [await sessionStmt(c, user.id)]
    const current = iterations(c.env)
    if (iter < current) {
      stmts.push(c.db.prepare('UPDATE user SET password_hash = ? WHERE id = ?').bind(await hashPassword(password, current), user.id))
    }
    await c.db.batch(stmts)
    return ok({ email: user.email })
  },

  'POST /auth/logout': async (c) => {
    const token = readCookie(c.request)
    if (token) await c.db.prepare('DELETE FROM usersession WHERE token_hash = ?').bind(await sha256(token)).run()
    c.cookie = ''
    return none()
  },

  'POST /auth/forgot': async (c) => {
    const email = str(await body(c.request), 'email', 254).trim().toLowerCase()
    await rateLimit(c, email, 5)
    const user = await c.db.prepare('SELECT id, email FROM user WHERE email = ?').bind(email).first<User>()
    if (user) { // Same response either way, so this does not reveal which emails have accounts.
      const token = newToken()
      await c.db.prepare('INSERT INTO resettoken (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
        .bind(await sha256(token), user.id, new Date(Date.now() + RESET_MS).toISOString()).run()
      const app = (c.env.APP_URL || c.url.origin).replace(/\/+$/, '')
      c.waitUntil(sendResetEmail(c.env, user.email, `${app}/account/reset?token=${token}`))
    }
    return none()
  },

  'POST /auth/reset': async (c) => {
    const b = await body(c.request)
    const token = str(b, 'token', 200), password = str(b, 'password', 1000)
    await rateLimit(c, 'reset')
    const row = await c.db.prepare('SELECT r.user_id, r.expires_at, u.email FROM resettoken r JOIN user u ON u.id = r.user_id WHERE r.token_hash = ?')
      .bind(await sha256(token)).first<{ user_id: number; expires_at: string; email: string }>()
    if (!row || row.expires_at < new Date().toISOString()) fail(400, 'token')
    if (len(password) < 10) fail(400, 'password')
    // A new password signs out every other device and uses up every reset link.
    await c.db.batch([
      c.db.prepare('UPDATE user SET password_hash = ? WHERE id = ?').bind(await hashPassword(password, iterations(c.env)), row.user_id),
      c.db.prepare('DELETE FROM usersession WHERE user_id = ?').bind(row.user_id),
      c.db.prepare('DELETE FROM resettoken WHERE user_id = ?').bind(row.user_id),
      await sessionStmt(c, row.user_id),
    ])
    return ok({ email: row.email })
  },

  'GET /me': async (c) => ok({ email: (await currentUser(c)).email }),

  'GET /me/data': async (c) => {
    const user = await currentUser(c)
    const d = await c.db.prepare('SELECT settings, progress FROM userdata WHERE user_id = ?').bind(user.id).first<{ settings: string; progress: string }>()
    const progress = JSON.parse(d?.progress ?? '{}'), settings = JSON.parse(d?.settings ?? '{}')
    return ok({ progress: progress.lessons != null ? progress : null, settings: Object.keys(settings).length ? settings : null })
  },

  'PUT /me/progress': async (c) => {
    const user = await currentUser(c)
    const raw = await c.request.arrayBuffer()
    if (raw.byteLength > MAX_PROGRESS_BYTES) fail(413, 'tooLarge')
    let incoming: unknown
    try { incoming = raw.byteLength ? JSON.parse(new TextDecoder().decode(raw)) : {} } catch { fail(400, 'shape') }
    if (!isObj(incoming) || ('lessons' in incoming && !isObj(incoming.lessons)) || ('days' in incoming && !Array.isArray(incoming.days))) fail(400, 'shape')
    const d = await c.db.prepare('SELECT progress FROM userdata WHERE user_id = ?').bind(user.id).first<{ progress: string }>()
    const merged = JSON.stringify(mergeProgress(cleanProgress(JSON.parse(d?.progress ?? '{}')), cleanProgress(incoming)))
    // The merge is a union, so without this cap repeated PUTs of new lesson ids would grow the row without limit.
    if (enc.encode(merged).byteLength > MAX_PROGRESS_BYTES) fail(413, 'tooLarge')
    await c.db.prepare('INSERT INTO userdata (user_id, progress) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET progress = excluded.progress')
      .bind(user.id, merged).run()
    return none()
  },

  'PUT /me/settings': async (c) => {
    const user = await currentUser(c)
    const b = await body(c.request)
    for (const [k, v] of Object.entries(b)) if (typeof v !== 'string') invalid(k)
    // Only known UI preferences are stored (README §10: preferences, never disability data).
    const settings = Object.fromEntries(Object.entries(b as Record<string, string>)
      .filter(([k]) => SETTING_KEYS.has(k)).map(([k, v]) => [k, [...v].slice(0, 32).join('')]))
    await c.db.prepare('INSERT INTO userdata (user_id, settings) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET settings = excluded.settings')
      .bind(user.id, JSON.stringify(settings)).run()
    return none()
  },

  'DELETE /me': async (c) => {
    const user = await currentUser(c)
    await c.db.prepare('DELETE FROM user WHERE id = ?').bind(user.id).run() // ON DELETE CASCADE removes the rest
    c.cookie = ''
    return none()
  },

  'POST /reports': async (c) => {
    const b = await body(c.request)
    const lessonId = str(b, 'lessonId', 64, { re: ID }), part = int(b, 'part', 1, 100), text = str(b, 'text', 2000, { def: '' })
    await c.db.prepare('INSERT INTO report (lesson_id, part, text) VALUES (?, ?, ?)').bind(lessonId, part, text).run()
    return none()
  },

  'POST /contact': async (c) => {
    const b = await body(c.request)
    const email = str(b, 'email', 254, { def: '' }), message = str(b, 'message', 5000, { min: 1 })
    if (!message.trim()) fail(400, 'empty')
    await c.db.prepare('INSERT INTO contactmessage (email, message) VALUES (?, ?)').bind(email.trim(), message).run()
    return none()
  },

  'POST /events': async (c) => {
    const b = await body(c.request)
    const lessonId = str(b, 'lessonId', 64, { re: ID }), part = int(b, 'part', 1, 100), kind = str(b, 'kind', 16)
    if (!KINDS.has(kind)) invalid('kind')
    // One atomic upsert, so two identical events arriving at the same time cannot both insert a row.
    await c.db.prepare('INSERT INTO eventcount (day, lesson_id, part, kind, count) VALUES (?, ?, ?, ?, 1) ON CONFLICT (day, lesson_id, part, kind) DO UPDATE SET count = count + 1')
      .bind(today(), lessonId, part, kind).run()
    return none()
  },

  'POST /settings-usage': async (c) => {
    // Requires a signed-in (18+) account so no counts are collected about children (README §10, §13).
    // The count itself stores no user id.
    await currentUser(c)
    const b = await body(c.request)
    const key = str(b, 'key', 32), value = str(b, 'value', 16, { re: /^[A-Za-z0-9.]{1,16}$/ })
    if (!SETTING_KEYS.has(key)) fail(400, 'key')
    await c.db.prepare('INSERT INTO settingcount (day, key, value, count) VALUES (?, ?, ?, 1) ON CONFLICT (day, key, value) DO UPDATE SET count = count + 1')
      .bind(today(), key, value).run()
    return none()
  },

  'POST /survey': async (c) => {
    const b = await body(c.request)
    const moduleId = str(b, 'moduleId', 64, { re: ID }), clear = int(b, 'clear', 0, 4, true), nextStep = int(b, 'nextStep', 0, 3, true)
    const hardest = str(b, 'hardest', 2000, { def: '' })
    await c.db.prepare('INSERT INTO surveyresponse (module_id, clear, next_step, hardest) VALUES (?, ?, ?, ?)').bind(moduleId, clear, nextStep, hardest).run()
    return none()
  },
}

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request, env } = ctx
  const url = new URL(request.url)
  // CSRF: browsers send Origin on writes; refuse writes from other sites. Cookies are also SameSite=Lax.
  const origin = request.headers.get('Origin')
  if (request.method !== 'GET' && request.method !== 'HEAD' && origin && origin !== url.origin) {
    return Response.json({ detail: 'origin' }, { status: 403 })
  }
  const path = url.pathname.replace(/^\/api/, '') || '/'
  const handler = routes[`${request.method} ${path}`]
  if (!handler) {
    const known = Object.keys(routes).some((r) => r.endsWith(` ${path}`))
    return Response.json({ detail: known ? 'Method Not Allowed' : 'Not Found' }, { status: known ? 405 : 404 })
  }
  const c: Call = { request, env, waitUntil: (p) => ctx.waitUntil(p), db: env.DB, url }
  try {
    const res = await handler(c)
    if (c.cookie !== undefined) res.headers.append('Set-Cookie', setCookie(c, c.cookie, c.cookie ? YEAR : 0))
    return res
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ detail: e.detail }, { status: e.status })
    console.error(e)
    return new Response('Internal Server Error', { status: 500 })
  }
}
