import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { seenStore } from '../lib/seen'
import { useTitle } from '../lib/ui'
import { rowFor, SettingFieldset, SettingsPreview } from '../settings/SettingControls'
import { settingsStore } from '../settings/settings'
import { t } from '../strings/t'

// The first-visit page (README §12): how the website works, then an optional preferences step.
const prefKeys = ['theme', 'mode', 'textSize', 'sound'] as const

export default function HowItWorks() {
  useTitle(t('how.title'))
  useEffect(() => { seenStore.set({ ...seenStore.get(), howItWorks: true }) }, [])
  const saved = settingsStore.use()
  const [draft, setDraft] = useState(saved)
  const [applied, setApplied] = useState(false)
  return (
    <main id="main">
      <h1>{t('how.title')}</h1>
      <ul>{(['1', '2', '3', 'time', '4', '5', '6', '7'] as const).map((i) => <li key={i}>{t(`how.${i}`)}</li>)}</ul>
      <div className="actions">
        <Link className="button primary" to="/">{t('how.toModules')}</Link>
      </div>

      <section aria-labelledby="prefs" style={{ marginTop: '2.5rem' }}>
        <h2 id="prefs">{t('how.prefs.title')}</h2>
        <p>{t('how.prefs')}</p>
        <form onSubmit={(e) => { e.preventDefault(); settingsStore.set(draft); setApplied(true) }}>
          {prefKeys.map((k) => <SettingFieldset key={k} row={rowFor(k)} draft={draft} onChange={(d) => { setDraft(d); setApplied(false) }} />)}
          <SettingsPreview draft={draft} />
          <div className="actions"><button type="submit">{t('how.prefs.apply')}</button></div>
          {applied && <p role="status">{t('how.prefs.applied')}</p>}
        </form>
        <p className="muted">{t('how.prefs.more')}</p>
      </section>
    </main>
  )
}
