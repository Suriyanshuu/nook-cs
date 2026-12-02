import { Link, Route, Routes, useLocation } from 'react-router'
import { BrandMark } from './lib/bits'
import { NotFound } from './lib/NotFound'
import { settingsStore } from './settings/settings'
import { t } from './strings/t'
import Home from './pages/Home'
import ModulePage from './pages/ModulePage'
import LessonPage from './lesson/LessonPage'
import SettingsPage from './pages/SettingsPage'
import HelpPage from './pages/HelpPage'
import HowItWorks from './pages/HowItWorks'
import AccountPage from './pages/AccountPage'

export default function App() {
  const location = useLocation()
  const decorative = settingsStore.use().decorativeImages === 'show'
  // Help and Settings remember the page they were opened from, so the learner can return to the same place.
  const from = { from: location.pathname }
  return (
    <>
      <a className="skip-link" href="#main">{t('site.skip')}</a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="site-name nav-link" to="/">{decorative && <BrandMark />}<span className="wordmark">{t('site.name')}: {t('nav.modules')}</span></Link>
          <nav aria-label={t('nav.label')} className="site-nav">
            <Link className="nav-link" to="/help" state={from}>{t('nav.help')}</Link>
            <Link className="nav-link" to="/settings" state={from}>{t('nav.settings')}</Link>
            <Link className="nav-link" to="/account">{t('nav.account')}</Link>
          </nav>
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/m/:moduleId" element={<ModulePage />} />
        <Route path="/m/:moduleId/:lessonId/:part" element={<LessonPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/how-this-works" element={<HowItWorks />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/account/reset" element={<AccountPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}
