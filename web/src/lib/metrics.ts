import { api } from './api'

export type EventKind = 'view' | 'retry' | 'hint' | 'reveal' | 'complete'

/** Anonymous, aggregate-only usage counts (README §13). No user or session id is sent. Failures are ignored. */
export function track(lessonId: string, part: number, kind: EventKind) {
  api('/events', { method: 'POST', body: { lessonId, part, kind } }).catch(() => {})
}

/** Anonymous count of a settings change (README §10), so wrong defaults can be found. No user id is sent. */
export function trackSettingChange(key: string, value: string) {
  api('/settings-usage', { method: 'POST', body: { key, value } }).catch(() => {})
}
