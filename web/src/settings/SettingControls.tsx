import { useEffect, useRef } from 'react'
import { t, type StringKey } from '../strings/t'
import { applySettings, defaultSettings, type Settings } from './settings'

export type Row = { key: keyof Settings; options: string[]; note?: StringKey }

// Grouped, most-used first (README §5, §10). Every group is visible: nothing is hidden in a menu.
export const groups: { title: StringKey; rows: Row[]; preview?: boolean }[] = [
  {
    title: 'settings.group.reading',
    preview: true,
    rows: [
      { key: 'theme', options: ['standard', 'soft', 'high'] },
      { key: 'mode', options: ['os', 'light', 'dark'] },
      { key: 'textSize', options: ['small', 'medium', 'large', 'xl'] },
      { key: 'lineSpacing', options: ['1.6', '1.8', '2.0'] },
      { key: 'spacing', options: ['normal', 'wide'], note: 'setting.spacing.note' },
    ],
  },
  {
    title: 'settings.group.lessons',
    rows: [
      { key: 'lessonView', options: ['step', 'whole'], note: 'setting.lessonView.note' },
      { key: 'focusMode', options: ['off', 'on'], note: 'setting.focusMode.note' },
      { key: 'feedbackDetail', options: ['brief', 'explained'], note: 'setting.feedbackDetail.note' },
      { key: 'hints', options: ['onRequest', 'afterWrong'], note: 'setting.hints.note' },
      // "Show badges and collection" comes back with badges (README §15 v1.1); until then it would do nothing different.
      { key: 'progressDisplay', options: ['show', 'hide'] },
    ],
  },
  {
    title: 'settings.group.motion',
    rows: [
      { key: 'motion', options: ['minimal', 'off'] },
      { key: 'sound', options: ['off', 'effects', 'narration'], note: 'setting.sound.note' },
      { key: 'decorativeImages', options: ['hide', 'show'] },
    ],
  },
]

/** One setting's row, by key. */
export const rowFor = (key: keyof Settings) => groups.flatMap((g) => g.rows).find((r) => r.key === key)!

/** One setting as a group of radio buttons. Changing it changes only the draft, never the page (README §10). */
export function SettingFieldset({ row, draft, onChange }: { row: Row; draft: Settings; onChange: (s: Settings) => void }) {
  const { key, options, note } = row
  return (
    <fieldset className="box">
      <legend>{t(`setting.${key}` as StringKey)}</legend>
      {options.map((o) => (
        <label className="option" key={o}>
          <input type="radio" name={key} checked={draft[key] === o} onChange={() => onChange({ ...draft, [key]: o })} />
          <span>{t(`setting.${key}.${o}` as StringKey)} {defaultSettings[key] === o && <span className="muted">{t('settings.default')}</span>}</span>
        </label>
      ))}
      {note && <p className="muted" style={{ marginTop: '0.5rem' }}>{t(note)}</p>}
    </fieldset>
  )
}

/** Shows the draft settings before they are applied. */
export function SettingsPreview({ draft }: { draft: Settings }) {
  const preview = useRef<HTMLDivElement>(null)
  useEffect(() => { if (preview.current) applySettings(preview.current, draft) }, [draft])
  return (
    <section aria-labelledby="preview-title">
      <h3 id="preview-title">{t('settings.preview')}</h3>
      {/* The preview gets the draft's tokens, so it looks like the page will after Apply. */}
      <div ref={preview} className="box" style={{ background: 'var(--bg)', color: 'var(--text)', fontSize: 'var(--size-body)', lineHeight: 'var(--line-height)' }}>
        <p><strong>{t('settings.preview.heading')}</strong></p>
        <p>{t('settings.preview.text')}</p>
        <div className="feedback" data-verdict="correct"><p className="verdict"><span aria-hidden="true">✓</span>{t('question.correct')}</p></div>
        <span className="button primary" aria-hidden="true">{t('settings.preview.button')}</span>
      </div>
    </section>
  )
}
