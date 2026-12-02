import { useState } from 'react'
import { accountStore } from '../account/sync'
import { trackSettingChange } from '../lib/metrics'
import { ConfirmButton, ReturnLink, useTitle } from '../lib/ui'
import { groups, SettingFieldset, SettingsPreview } from '../settings/SettingControls'
import { defaultSettings, settingsStore, type Settings } from '../settings/settings'
import { t } from '../strings/t'


// Fixes.md 12: settings that come in a later version (README §15 v1.1) are not shown until they work.

/** Settings panel (README §10): a preview before applying, Reset to default, and nothing changes until Apply. */
export default function SettingsPage() {
  useTitle(t('settings.title'))
  const saved = settingsStore.use()
  const [draft, setDraft] = useState(saved)
  const [message, setMessage] = useState<'applied' | 'reset' | null>(null)
  const [undo, setUndo] = useState<Settings | null>(null)
  const changed = JSON.stringify(draft) !== JSON.stringify(saved)

  const apply = () => {
    // Anonymous counts of which settings change (README §10). Only for signed-in accounts, which are 18+ only (§13).
    if (accountStore.get().email)
      for (const key of Object.keys(draft) as (keyof Settings)[])
        if (draft[key] !== saved[key]) trackSettingChange(key, draft[key])
    settingsStore.set(draft)
    setMessage('applied')
    setUndo(null)
  }

  return (
    <main id="main">
      <ReturnLink />
      <h1>{t('settings.title')}</h1>
      <p>{t('settings.intro')}</p>
      <ol className="steps"><li>{t('settings.step.1')}</li><li>{t('settings.step.2')}</li><li>{t('settings.step.3')}</li></ol>
      <form onSubmit={(e) => { e.preventDefault(); apply() }}>
        {groups.map((g) => (
          <section key={g.title} aria-labelledby={g.title}>
            <h2 id={g.title}>{t(g.title)}</h2>
            {g.rows.map((row) => <SettingFieldset key={row.key} row={row} draft={draft} onChange={(d) => { setDraft(d); setMessage(null) }} />)}
            {g.preview && <SettingsPreview draft={draft} />}
          </section>
        ))}

        {changed && <p role="status">{t('settings.unapplied')}</p>}
        {message === 'applied' && !changed && <p role="status">{t('settings.applied')}</p>}
        <div className="actions">
          <button type="submit" className="primary">{t('settings.apply')}</button>
          <ConfirmButton label={t('settings.reset')} question={t('settings.resetConfirm')} yes={t('settings.resetYes')} no={t('settings.resetNo')}
            onConfirm={() => { setUndo(saved); settingsStore.set(defaultSettings); setDraft(defaultSettings); setMessage('reset') }} />
        </div>
        {message === 'reset' && undo && (
          <div className="box" role="status">
            <p>{t('settings.resetDone')}</p>
            <button type="button" onClick={() => { settingsStore.set(undo); setDraft(undo); setUndo(null); setMessage(null) }}>{t('settings.undo')}</button>
          </div>
        )}
      </form>
    </main>
  )
}
