import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { lessons, moduleById } from '../content'
import { partsOf } from '../lesson/parts'
import { ModuleIcon } from '../lib/bits'
import { NotFound } from '../lib/NotFound'
import { ConfirmButton, StatusText, statusIcon, useTitle } from '../lib/ui'
import { isUnlocked, lessonProgress, lessonStatus, progressStore, saveLesson, type LessonProgress } from '../progress/progress'
import { settingsStore } from '../settings/settings'
import { t } from '../strings/t'

export default function ModulePage() {
  const m = moduleById(useParams().moduleId)
  const progress = progressStore.use()
  const settings = settingsStore.use()
  // Undo for Skip all lessons: the lessons as they were before, kept until the learner leaves this page (README §6).
  const [undo, setUndo] = useState<Record<string, LessonProgress | undefined> | null>(null)
  const title = m ? t('module.title', { n: m.number, title: m.title }) : t('home.title')
  useTitle(title)
  if (!m) return <NotFound />

  return (
    <main id="main">
      <nav aria-label={t('lesson.breadcrumb')} className="breadcrumb">
        <ol>
          <li><Link to="/">{t('nav.modules')}</Link></li>
          <li><span aria-current="page">{m.title}</span></li>
        </ol>
      </nav>
      <div className="page-heading">
        <ModuleIcon rows={m.icon} size={48} />
        <h1>{title}</h1>
      </div>
      <p className="intro">{m.description}</p>
      {/* How much is there (README §8): lessons, time range and, unless progress is hidden, how many are completed. */}
      <p className="summary">
        {settings.progressDisplay === 'hide'
          ? t('module.summaryNoProgress', { lessons: m.lessons.length, low: m.timeRangeMinutes[0], high: m.timeRangeMinutes[1] })
          : t('module.summary', { lessons: m.lessons.length, low: m.timeRangeMinutes[0], high: m.timeRangeMinutes[1], done: m.lessons.filter((id) => lessonStatus(progress, id) === 'completed').length })}
      </p>
      {/* Every module is open; one that uses words from other modules says which, with links (the words are also in the Glossary). */}
      {m.buildsOn && (
        <p className="box">
          {t('module.buildsOn')}{' '}
          {m.buildsOn.map((id, i) => { const b = moduleById(id)!; return <span key={id}>{i > 0 && ', '}<Link to={`/m/${b.id}`}>{t('module.title', { n: b.number, title: b.title })}</Link></span> })}.
        </p>
      )}
      <h2>{t('module.lessonsHeading')}</h2>
      <ul className="card-list">
        {m.lessons.map((id, i) => {
          // The one main action: the first lesson that is open and not completed.
          const isMain = id === m.lessons.find((x) => isUnlocked(progress, x) && lessonStatus(progress, x) !== 'completed')
          const l = lessons[id]
          const lp = lessonProgress(progress, id)
          const status = lessonStatus(progress, id)
          const open = isUnlocked(progress, id)
          const label =
            status === 'notStarted' ? t('module.start', { n: l.number, title: l.title })
            : status === 'inProgress' ? t('module.continue', { n: l.number, title: l.title })
            : t('module.review', { n: l.number, title: l.title })
          return (
            <li key={id}>
              <article className="box" aria-labelledby={`lesson-${id}`}>
                <h3 id={`lesson-${id}`}>{t('module.lessonTitle', { n: l.number, title: l.title })}</h3>
                <ul className="facts">
                  <li>{t('module.lessonTime', { low: l.timeRangeMinutes[0], high: l.timeRangeMinutes[1] })}</li>
                  <li>
                    {lp.skipped && status !== 'completed'
                      ? <StatusText icon={statusIcon.skipped}>{t('card.status', { status: t('status.skipped') })}</StatusText>
                      : <StatusText icon={statusIcon[status]}>{t('card.status', { status: t(`status.${status}`) })}</StatusText>}
                  </li>
                </ul>
                {open ? (
                  <>
                    <div className="actions">
                      <Link className={isMain ? 'button primary' : 'button'} to={`/m/${m.id}/${id}/${status === 'inProgress' ? lp.part : 1}`}>{label}</Link>
                    </div>
                    {status !== 'completed' && (
                      <div className="actions quiet-actions">
                        <button type="button" className="text-button" onClick={() => saveLesson(id, { skipped: !lp.skipped }, { touchLast: false, practice: false })}>
                          {lp.skipped ? t('module.unskip', { n: l.number }) : t('module.skip', { n: l.number })}
                        </button>
                        <Link className="text-link" to={`/m/${m.id}/${id}/${partsOf(l).findIndex((p) => p.kind === 'check') + 1}`}>{t('module.testOut', { n: l.number })}</Link>
                      </div>
                    )}
                  </>
                ) : (
                  <p>{t('module.locked', { n: lessons[m.lessons[i - 1]].number })}</p>
                )}
              </article>
            </li>
          )
        })}
      </ul>
      <h2>{t('module.otherChoices')}</h2>
      <ul className="notes"><li>{t('module.skipWhat')}</li><li>{t('module.testOutWhat')}</li></ul>
      {/* Learner control (README §8), below the list so it does not compete with the main action (README §5): skip a whole module, with a confirmation that says what happens, and an Undo. */}
      {undo ? (
        <div className="box" role="status">
          <p>{t('module.skipAllDone', { n: m.number })}</p>
          <button type="button" onClick={() => {
            for (const [id, before] of Object.entries(undo))
              saveLesson(id, before ?? { part: 1, answers: {}, completed: false, skipped: false }, { touchLast: false, practice: false })
            setUndo(null)
          }}>{t('module.skipAllUndo')}</button>
        </div>
      ) : m.lessons.some((id) => !lessonProgress(progress, id).completed && !lessonProgress(progress, id).skipped) && (
        <div className="actions">
          <ConfirmButton quiet label={t('module.skipAll', { n: m.number })} question={t('module.skipAllConfirm', { n: m.number })} yes={t('module.skipAllYes')} no={t('module.skipAllNo')}
            onConfirm={() => {
              const open = m.lessons.filter((id) => !lessonProgress(progressStore.get(), id).completed)
              setUndo(Object.fromEntries(open.map((id) => [id, progressStore.get().lessons[id]])))
              for (const id of open) saveLesson(id, { skipped: true }, { touchLast: false, practice: false })
            }} />
        </div>
      )}
    </main>
  )
}
