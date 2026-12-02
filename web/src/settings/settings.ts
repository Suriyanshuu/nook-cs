import { themes, type Mode, type ThemeName } from './themes'
import { persisted } from '../lib/store'

// README §10. Settings are UI preferences only. They change only when the learner changes them.
export type Settings = {
  theme: ThemeName
  mode: 'os' | Mode
  textSize: 'small' | 'medium' | 'large' | 'xl'
  spacing: 'normal' | 'wide'
  lineSpacing: '1.6' | '1.8' | '2.0'
  lessonView: 'step' | 'whole'
  motion: 'minimal' | 'off'
  sound: 'off' | 'effects' | 'narration'
  focusMode: 'off' | 'on'
  decorativeImages: 'hide' | 'show'
  feedbackDetail: 'brief' | 'explained'
  hints: 'onRequest' | 'afterWrong'
  progressDisplay: 'show' | 'badges' | 'hide'
}

export const defaultSettings: Settings = {
  theme: 'standard',
  mode: 'os',
  textSize: 'medium',
  spacing: 'normal',
  lineSpacing: '1.6',
  lessonView: 'step',
  motion: 'minimal',
  sound: 'off',
  focusMode: 'off',
  decorativeImages: 'hide',
  feedbackDetail: 'explained',
  hints: 'onRequest',
  progressDisplay: 'show',
}

export const settingsStore = persisted<Settings>('calmcs.settings', defaultSettings)

const textSizes = { small: '0.9375rem', medium: '1.0625rem', large: '1.25rem', xl: '1.5rem' }
const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : undefined

/** Writes the tokens and data attributes for `s` onto `el`. Used for the page and for the settings preview. */
export function applySettings(el: HTMLElement, s: Settings) {
  const mode: Mode = s.mode === 'os' ? (darkQuery?.matches ? 'dark' : 'light') : s.mode
  for (const [k, v] of Object.entries(themes[s.theme][mode])) el.style.setProperty(`--${k}`, v)
  el.style.setProperty('--size-body', textSizes[s.textSize])
  el.style.setProperty('--line-height', s.lineSpacing)
  el.dataset.theme = s.theme
  el.style.colorScheme = mode
  el.dataset.spacing = s.spacing
  el.dataset.motion = s.motion
  el.dataset.focus = s.focusMode
}

/** Keeps <html> in step with the stored settings and with the OS colour scheme when mode is "os". */
export function startApplyingSettings() {
  const apply = () => applySettings(document.documentElement, settingsStore.get())
  apply()
  settingsStore.subscribe(apply)
  darkQuery?.addEventListener('change', apply)
}
