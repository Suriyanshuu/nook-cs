import { Link } from 'react-router'
import { t } from '../strings/t'
import { useTitle } from './ui'

/** Same layout as every other page: one h1, one short literal sentence, one main action (Fixes.md 8). */
export function NotFound() {
  useTitle(t('notFound.title'))
  return (
    <main id="main">
      <h1>{t('notFound.title')}</h1>
      <p>{t('notFound.body')}</p>
      <div className="actions"><Link className="button primary" to="/">{t('notFound.link')}</Link></div>
    </main>
  )
}
