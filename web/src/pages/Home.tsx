import { useState } from 'react'
import { Link } from 'react-router'
import type { Module } from '../../content/schema'
import { allLessonIds, lessons, moduleById, modules } from '../content'
import { partName, partsOf } from '../lesson/parts'
import { BitRow, ModuleIcon } from '../lib/bits'
import { latestChange, seenStore } from '../lib/seen'
import { ConfirmButton, StatusText, statusIcon, useTitle } from '../lib/ui'
import { completedCount, lessonStatus, moduleStatus, progressStore, type Progress, type LessonProgress } from '../progress/progress'
import { settingsStore } from '../settings/settings'
import { t } from '../strings/t'

const LONG_GAP_MS = 14 * 24 * 60 * 60 * 1000

export default function Home() {
  useTitle(t('home.title'))
  const progress = progressStore.use()
  const settings = settingsStore.use()
  const seen = seenStore.use()
  const done = completedCount(progress)
  // One main action per screen (README §5): Resume when there is something to resume, otherwise the first unfinished module.
  const hasResume = !!progress.last && lessonStatus(progress, progress.last.lessonId) !== 'completed'
  const mainModule = modules.find((m) => moduleStatus(progress, m) !== 'completed')
  return (
    <main id="main">
      <h1>{t('home.title')}</h1>
      <p className="intro">{t('home.intro')}</p>

      {seen.changes !== latestChange.version && (
        <section className="box" aria-labelledby="changes">
          <h2 id="changes">{t('changes.title')}</h2>
          <ul>{latestChange.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          <button type="button" onClick={() => seenStore.set({ ...seen, changes: latestChange.version })}>{t('changes.dismiss')}</button>
        </section>
      )}

      {!seen.howItWorks && (
        <section className="box" aria-labelledby="first-visit">
          <h2 id="first-visit">{t('home.firstVisit.title')}</h2>
          <p>{t('home.firstVisit.body')}</p>
          <div className="actions">
            <Link className="button" to="/how-this-works">{t('home.firstVisit.open')}</Link>
            <button type="button" onClick={() => seenStore.set({ ...seen, howItWorks: true })}>{t('home.firstVisit.hide')}</button>
          </div>
        </section>
      )}

      <Resume progress={progress} />

      {settings.progressDisplay !== 'hide' && progress.days.length > 0 && (
        // A titled section in the page flow, one row per module, each with words under its squares (Fixes.md 11).
        <section className="box" aria-labelledby="progress-title">
          <h2 id="progress-title">{t('home.progress.title')}</h2>
          <ul className="progress-list">
            {modules.map((m) => {
              const on = m.lessons.map((id) => lessonStatus(progress, id) === 'completed')
              return (
                <li key={m.id}>
                  <BitRow on={on} />
                  <span>{t('home.progress.module', { n: m.number, done: on.filter(Boolean).length, total: on.length })}</span>
                </li>
              )
            })}
          </ul>
          <p>
            {t('home.progress.lessons', { done, total: allLessonIds.length })}{' '}
            {progress.days.length === 1 ? t('home.progress.day') : t('home.progress.days', { days: progress.days.length })}
          </p>
        </section>
      )}

      <ul className="card-list">
        {modules.map((m) => <li key={m.id}><ModuleCard module={m} progress={progress} primary={!hasResume && m.id === mainModule?.id} /></li>)}
      </ul>
    </main>
  )
}

/** The six fields, always in this order (README §6). */
function ModuleCard({ module: m, progress, primary }: { module: Module; progress: Progress; primary: boolean }) {
  const showProgress = settingsStore.use().progressDisplay !== 'hide'
  const status = moduleStatus(progress, m)
  const current = m.lessons.find((id) => !progress.lessons[id]?.completed) ?? m.lessons[0]
  const cur = lessons[current]
  const button =
    status === 'notStarted'
      ? { to: `/m/${m.id}/${m.lessons[0]}/1`, label: t('card.start', { n: m.number, title: m.title }) }
      : status === 'inProgress'
        ? { to: `/m/${m.id}/${current}/${progress.lessons[current]?.part ?? 1}`, label: t('card.continue', { n: cur.number, title: cur.title }) }
        : { to: `/m/${m.id}`, label: t('card.review', { n: m.number, title: m.title }) }
  return (
    <article className="box module-card" aria-labelledby={`card-${m.id}`}>
      <ModuleIcon rows={m.icon} />
      <h2 id={`card-${m.id}`} className="card-title"><Link to={`/m/${m.id}`}>{t('module.title', { n: m.number, title: m.title })}</Link></h2>
      <p>{m.description}</p>
      <ul className="facts">
        <li>{m.lessons.length === 1 ? t('card.lesson') : t('card.lessons', { n: m.lessons.length })}</li>
        <li>{t('card.time', { low: m.timeRangeMinutes[0], high: m.timeRangeMinutes[1] })}</li>
        <li>
          <StatusText icon={statusIcon[status]}>{t('card.status', { status: t(`status.${status}`) })}</StatusText>{' '}
          {showProgress && <><BitRow on={m.lessons.map((id) => lessonStatus(progress, id) === 'completed')} /> {t('bits.summary', { done: m.lessons.filter((id) => lessonStatus(progress, id) === 'completed').length, total: m.lessons.length })}</>}
        </li>
      </ul>
      <div><Link className={primary ? 'button primary' : 'button'} to={button.to}>{button.label}</Link></div>
    </article>
  )
}

function Resume({ progress }: { progress: Progress }) {
  const [undo, setUndo] = useState<{ id: string; lp: LessonProgress } | null>(null)
  const [openedAt] = useState(Date.now)
  const last = progress.last
  const lesson = last && lessons[last.lessonId]
  if (undo) {
    return (
      <section className="box" aria-live="polite">
        <p>{t('restart.done', { lesson: lessons[undo.id].number })}</p>
        <button type="button" onClick={() => {
          progressStore.set({ ...progressStore.get(), lessons: { ...progressStore.get().lessons, [undo.id]: undo.lp } })
          setUndo(null)
        }}>{t('restart.undo')}</button>
      </section>
    )
  }
  if (!last || !lesson || lessonStatus(progress, lesson.id) === 'completed') return null
  const module = moduleById(lesson.moduleId)!
  const parts = partsOf(lesson)
  const part = Math.min(last.part, parts.length)
  const longGap = openedAt - last.at > LONG_GAP_MS
  return (
    <section className="box" aria-labelledby="resume">
      <h2 id="resume">{longGap ? t('home.resume.welcomeBack') : t('home.resume.title')}</h2>
      <p>{t('home.resume.recap', { module: t('module.title', { n: module.number, title: module.title }), lesson: lesson.number, title: lesson.title, part, parts: parts.length, section: partName(parts[part - 1], lesson) })}</p>
      <div className="actions">
        {/* After a long gap the README's exact choices: Resume, Restart lesson (the 2-minute refresher is v1.1). */}
        <Link className="button primary" to={`/m/${module.id}/${lesson.id}/${part}`}>{longGap ? t('home.resume.resumeShort') : t('home.resume.button')}</Link>
        {longGap && (
          <ConfirmButton
            label={t('home.resume.restartShort')}
            question={t('restart.confirm', { lesson: lesson.number })}
            yes={t('restart.yes')}
            no={t('restart.no')}
            onConfirm={() => {
              const p = progressStore.get()
              setUndo({ id: lesson.id, lp: p.lessons[lesson.id] })
              // A blank copy with a new time, not a deletion, so the restart also wins when merged with the server.
              const blank = { part: 1, answers: {}, completed: false, skipped: false, updatedAt: Date.now() }
              progressStore.set({ ...p, lessons: { ...p.lessons, [lesson.id]: blank }, last: { ...last, part: 1 } })
            }}
          />
        )}
      </div>
    </section>
  )
}
