import { api, ApiError } from '../lib/api'
import { persisted } from '../lib/store'
import { mergeProgress, progressStore, type Progress } from '../progress/progress'
import { defaultSettings, settingsStore, type Settings } from '../settings/settings'

// Progress is always written to this browser first. When signed in, it is also sent to the server.
export const accountStore = persisted<{ email: string | null }>('calmcs.account', { email: null })

let inFlight = false
let dirty = false

async function push() {
  if (!accountStore.get().email) return
  if (inFlight) {
    dirty = true
    return
  }
  inFlight = true
  dirty = false
  try {
    await api('/me/progress', { method: 'PUT', body: progressStore.get() })
    await api('/me/settings', { method: 'PUT', body: settingsStore.get() })
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) accountStore.set({ email: null })
    // Network errors: the data is safe in this browser; the 'online' event sends it again.
  } finally {
    inFlight = false
    if (dirty) push()
  }
}

/**
 * Combines server progress with this browser's progress, then sends the result back.
 * Server settings replace local ones only right after signing in; on app start this browser's settings win,
 * so settings never change unless the learner changed them.
 */
export async function pull({ takeRemoteSettings = false } = {}) {
  if (!accountStore.get().email) return
  try {
    const remote = await api<{ progress: Progress | null; settings: Partial<Settings> | null }>('/me/data')
    if (remote.progress) progressStore.set(mergeProgress(progressStore.get(), remote.progress))
    if (takeRemoteSettings && remote.settings) settingsStore.set({ ...defaultSettings, ...remote.settings })
    await push()
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) accountStore.set({ email: null })
  }
}

export function startSync() {
  progressStore.subscribe(push)
  settingsStore.subscribe(push)
  addEventListener('online', push)
  pull()
}
