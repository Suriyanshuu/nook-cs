import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import type { Lesson, Module, Table } from '../../content/schema'
import { lessons, moduleById } from '../content'
import { diagrams } from '../diagrams'
import { track } from '../lib/metrics'
import { NotFound } from '../lib/NotFound'
import { useTitle } from '../lib/ui'
import { firstOpenCheck, isUnlocked, lessonProgress, nearestUnlocked, progressStore, saveLesson } from '../progress/progress'
import { settingsStore } from '../settings/settings'
import { t } from '../strings/t'
import { PredictRun, YourTurn } from './CodeTasks'
import { partLabel, partName, partsOf, type Part } from './parts'
import { CodeBlock } from './CodeBlock'
import { H, HeadingBase } from './Heading'
import { Prose, WordsOnScreen } from './Prose'
import { QuestionCard } from './QuestionCard'
import { Survey } from './Survey'
import { useAnswer } from './useAnswer'

/**
 * The one layout every lesson goes through (README §3, §6, §8). Two views render the same parts from the same data
 * and share saved answers: Step by step (one part per screen) and Whole lesson on one page (all parts, same order).
 */
export default function LessonPage() {
  const params = useParams()
  const location = useLocation()
  const m = moduleById(params.moduleId)
  const lesson = params.lessonId ? lessons[params.lessonId] : undefined
  const parts = lesson ? partsOf(lesson) : []
  const n = Number(params.part)
  const valid = !!m && !!lesson && lesson.moduleId === m.id && Number.isInteger(n) && n >= 1 && n <= parts.length
  const progress = progressStore.use()
  const settings = settingsStore.use()
  const whole = settings.lessonView === 'whole'
  const part = valid ? parts[n - 1] : undefined
  const lessonTitle = valid ? t('lesson.title', { n: lesson!.number, title: lesson!.title }) : ''
  useTitle(!valid ? t('notFound.title') : whole ? lessonTitle : `${partName(part!, lesson!)} · ${lessonTitle}`)

  // One lock rule for the whole app (the same function the home and module pages use). A completed lesson stays open.
  const open = valid && (isUnlocked(progress, lesson!.id) || lessonProgress(progress, lesson!.id).completed)

  // Autosave: opening a part saves it as the place to resume. Opening a part never completes a lesson (Fixes.md 1).
  useEffect(() => {
    if (!open) return
    saveLesson(lesson!.id, { part: n })
    track(lesson!.id, n, 'view')
    if (whole && n > 1) document.getElementById(`part-${n}`)?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [open, whole, lesson?.id, n]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!valid) return <NotFound />
  if (!open) {
    // Route guard (Fixes.md 2): a locked lesson address goes to the nearest open lesson, which then says why.
    const target = nearestUnlocked(progress, lesson.id)
    const tl = lessons[target]
    return <Navigate replace to={`/m/${tl.moduleId}/${target}/${lessonProgress(progress, target).part}`} state={{ lockedFrom: lesson.id }} />
  }

  const ref = (l: Lesson) => t('lesson.ref', { m: moduleById(l.moduleId)!.number, n: l.number })
  const lockedFrom = (location.state as { lockedFrom?: string } | null)?.lockedFrom
  const lockedLesson = lockedFrom ? lessons[lockedFrom] : undefined

  const href = (p: number) => `/m/${m.id}/${lesson.id}/${p}`
  const nextLesson = lessons[m.lessons[m.lessons.indexOf(lesson.id) + 1]]
  const afterLesson = nextLesson
    ? { to: `/m/${m.id}/${nextLesson.id}/1`, where: t('lesson.nextLessonShort', { n: nextLesson.number }) }
    : { to: '/', where: t('lesson.toModules') }
  const name = (i: number) => partName(parts[i - 1], lesson)
  const back = whole || n === 1 ? { to: `/m/${m.id}`, where: t('lesson.toModule') } : { to: href(n - 1), where: name(n - 1) }
  // Whole lesson view (Fixes.md 14): the bar never jumps past unread content. It offers "Skip to the end" (quiet);
  // the main action, Start next lesson, is at the end of the lesson.
  const next = whole
    ? { to: `#part-${parts.length}`, label: t('lesson.skipToEnd'), where: name(parts.length) }
    : n === parts.length ? { ...afterLesson, label: t('lesson.next') } : { to: href(n + 1), label: t('lesson.next'), where: name(n + 1) }
  const ctxFor = (i: number): Ctx => ({
    lesson, module: m, n: i, nextLesson, whole,
    nextHref: whole ? (i < parts.length ? `#part-${i + 1}` : afterLesson.to) : i < parts.length ? href(i + 1) : afterLesson.to,
    nextIsCheck: parts[i]?.kind === 'check',
    nextName: i < parts.length ? name(i + 1) : afterLesson.where,
    partHref: (k: number) => (whole ? `#part-${k}` : href(k)),
  })

  return (
    <>
      <main id="main" className={whole ? 'lesson whole' : 'lesson'}>
        {settings.focusMode === 'on' && (
          // Focus mode hides the header, but the way out and Help stay one step away (Fixes.md 3, README §12).
          <div className="focus-controls" role="group" aria-label={t('focus.controls')}>
            <button type="button" className="text-button" onClick={() => settingsStore.set({ ...settingsStore.get(), focusMode: 'off' })}>{t('focus.exit')}</button>
            <Link className="text-link" to="/help" state={{ from: location.pathname }}>{t('nav.help')}</Link>
            <Link className="text-link" to="/settings" state={{ from: location.pathname }}>{t('nav.settings')}</Link>
          </div>
        )}
        <nav aria-label={t('lesson.breadcrumb')} className="breadcrumb">
          <ol>
            <li><Link to="/">{t('nav.modules')}</Link></li>
            <li><Link to={`/m/${m.id}`}>{m.title}</Link></li>
            <li><span aria-current="page">{t('lesson.crumb', { n: lesson.number })}</span></li>
          </ol>
        </nav>
        {lockedLesson && (
          <div className="box" role="status">
            <p>{t('lesson.redirected', { locked: ref(lockedLesson), here: ref(lesson) })}</p>
            <p>{t('lesson.redirectedHere', { here: ref(lesson) })}</p>
          </div>
        )}
        {whole ? (
          <>
            <p className="position">
              {t('module.title', { n: m.number, title: m.title })} · {t('lesson.positionWhole', { lesson: lesson.number, lessons: m.lessons.length, parts: parts.length, low: lesson.timeRangeMinutes[0], high: lesson.timeRangeMinutes[1] })}
            </p>
            <h1>{lessonTitle}</h1>
            <nav aria-labelledby="contents" className="box hide-in-focus">
              <h2 id="contents">{t('lesson.contents')}</h2>
              <ol>{parts.map((p, i) => <li key={i}><a href={`#part-${i + 1}`}>{partLabel(p, lesson)}</a></li>)}</ol>
            </nav>
            <HeadingBase.Provider value={3}>
              {parts.map((p, i) => (
                <section key={i} id={`part-${i + 1}`} className="whole-part" aria-labelledby={`part-${i + 1}-title`}>
                  <h2 id={`part-${i + 1}-title`}>{name(i + 1)}</h2>
                  <p className="purpose">{t(`purpose.${p.kind}`)}</p>
                  <PartBody part={p} ctx={ctxFor(i + 1)} />
                </section>
              ))}
            </HeadingBase.Provider>
          </>
        ) : (
          <>
            <p className="position">
              {t('module.title', { n: m.number, title: m.title })} · {t('lesson.position', { lesson: lesson.number, lessons: m.lessons.length, part: n, parts: parts.length, low: lesson.timeRangeMinutes[0], high: lesson.timeRangeMinutes[1] })}
            </p>
            <ol className="step-bar" aria-label={t('lesson.stepBar')}>
              {parts.map((_, i) => {
                const state = i + 1 < n ? 'done' : i + 1 === n ? 'current' : 'todo'
                const label = state === 'done' ? 'lesson.stepDone' : state === 'current' ? 'lesson.stepCurrent' : 'lesson.stepTodo'
                return <li key={i} data-state={state} aria-current={state === 'current' ? 'step' : undefined}><span className="visually-hidden">{t(label, { n: i + 1, name: name(i + 1) })}</span></li>
              })}
            </ol>
            <h1>{name(n)}</h1>
            <p className="purpose">{t(`purpose.${part!.kind}`)}</p>
            <PartBody key={`${lesson.id}-${n}`} part={part!} ctx={ctxFor(n)} />
          </>
        )}
      </main>
      <nav className="lesson-bar" aria-label={t('lesson.bar')}>
        <div className="lesson-bar-inner">
          <Link className="button back" to={back.to} data-testid="nav-back">
            <span>{t('lesson.back')}<span className="visually-hidden">:</span></span>
            <span className="where">{back.where}</span>
          </Link>
          {whole ? (
            <a className="button next skip-to-end" href={next.to} data-testid="nav-next">
              <span>{next.label}<span className="visually-hidden">:</span></span>
              <span className="where">{next.where}</span>
            </a>
          ) : (
            <Link className="button next" to={next.to} data-testid="nav-next">
              <span>{next.label}<span className="visually-hidden">:</span></span>
              <span className="where">{next.where}</span>
            </Link>
          )}
        </div>
      </nav>
    </>
  )
}

export type Ctx = {
  lesson: Lesson
  module: Module
  n: number
  nextHref: string
  nextIsCheck: boolean
  /** Name of the next part, so buttons can say where they go. */
  nextName: string
  nextLesson?: Lesson
  whole: boolean
  /** The address of part k (1-based) in the current view. */
  partHref: (k: number) => string
}

/** A link to the next part: a same-page jump in Whole lesson view, a route change in Step by step view. */
export function NextLink({ ctx, className, children }: { ctx: Ctx; className: string; children: ReactNode }) {
  return ctx.nextHref.startsWith('#') ? <a className={className} href={ctx.nextHref}>{children}</a> : <Link className={className} to={ctx.nextHref}>{children}</Link>
}

function PartBody({ part, ctx }: { part: Part; ctx: Ctx }) {
  const { lesson } = ctx
  switch (part.kind) {
    case 'objectives':
      return (
        <>
          <ul>{lesson.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
          <p>{t('objectives.after')}</p>
        </>
      )
    case 'recap':
      return (
        <>
          <p>{t('recap.intro')}</p>
          <ul className="notes"><li>{t('recap.notScored')}</li><li>{t('recap.optional')}</li></ul>
          {lesson.recap!.map((q, i) => <QuestionCard key={i} q={q} answerKey={`recap-${i}`} mode="recap" ctx={ctx} />)}
        </>
      )
    case 'terms':
      return (
        <>
          <p>{t('terms.intro')}</p>
          <dl className="terms">
            {lesson.terms.map((term) => (
              <div key={term.term}>
                <dt>{term.term}</dt>
                <dd>
                  {term.everyday && <><strong>{t('terms.everyday')}</strong> {term.everyday}<br /></>}
                  <strong>{t('terms.cs')}</strong> {term.cs}
                </dd>
              </div>
            ))}
          </dl>
          <p><Link className="standalone" to="/help#glossary" state={{ from: location.pathname }}>{t('terms.glossary')}</Link></p>
        </>
      )
    case 'concept': {
      const c = lesson.concept[part.index]
      return (
        <>
          <H>{t('concept.screen', { n: part.index + 1, total: lesson.concept.length, heading: c.heading })}</H>
          {/*
            README §5/§8: the diagram sits next to the sentences it explains. The text column is about 70 characters
            (31em), too narrow to share with a diagram, so the diagram comes directly after the concept sentences.
          */}
          <div className="concept-text"><Prose paragraphs={c.text} /></div>
          {c.diagram && <Diagram {...c.diagram} />}
          {c.figure && <Figure {...c.figure} />}
          <WordsOnScreen texts={c.text} terms={lesson.terms} />
          {c.table && <DataTable table={c.table} />}
          {c.comparison && (
            <aside className="box comparison" aria-labelledby={`cmp-${ctx.n}`}>
              <H level={1} id={`cmp-${ctx.n}`}>{t('concept.comparison')}</H>
              <p><strong>{t('concept.like')}</strong> <Prose inline paragraphs={[c.comparison.like]} /></p>
              <p><strong>{t('concept.difference')}</strong> <Prose inline paragraphs={[c.comparison.difference]} /></p>
            </aside>
          )}
          {c.unplugged && (
            <aside className="box" aria-labelledby={`unplugged-${ctx.n}`}>
              <H level={1} id={`unplugged-${ctx.n}`}>{t('concept.unplugged')}</H>
              <Prose paragraphs={[c.unplugged]} />
            </aside>
          )}
        </>
      )
    }
    case 'worked':
      return <WorkedExample ctx={ctx} />
    case 'predict':
      return <PredictRun ctx={ctx} />
    case 'yourTurn':
      return <YourTurn ctx={ctx} />
    case 'check':
      return <QuestionCard q={lesson.check[part.index]} answerKey={`check-${part.index}`} mode="check" index={part.index} total={lesson.check.length} ctx={ctx} />
    case 'extra':
      return (
        <>
          <H>{lesson.extra!.title}</H>
          <Prose paragraphs={lesson.extra!.body.split(/\n\s*\n/)} />
        </>
      )
    case 'finished':
      return <Finished ctx={ctx} />
  }
}

function Diagram({ src, alt, caption, labels = [] }: { src: string; alt: string; caption: string; labels?: string[] }) {
  const Svg = diagrams[src]
  return (
    <figure className="diagram" data-diagram={src}>
      <Svg labels={labels} title={alt} />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

// A file figure (public/figures). Inlined, not <img>, so its classes and var(--token) colours follow the theme.
// The lesson's alt is the accessible name; role="img" makes the SVG's own text presentational.
const svgCache = new Map<string, Promise<string>>()
function Figure({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    if (!svgCache.has(src)) svgCache.set(src, fetch(import.meta.env.BASE_URL + src).then((r) => (r.ok ? r.text() : '')).catch(() => ''))
    let live = true
    svgCache.get(src)!.then((s) => live && setSvg(s))
    return () => { live = false }
  }, [src])
  return (
    <figure className="diagram" data-figure={src}>
      <div role="img" aria-label={alt} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

export function DataTable({ table }: { table: Table }) {
  return (
    <table>
      <caption>{table.caption}</caption>
      <thead><tr>{table.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
      <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

function WorkedExample({ ctx }: { ctx: Ctx }) {
  const steps = ctx.lesson.workedExample
  const [shown, setShown] = useAnswer<number>(ctx.lesson.id, 'worked', 1)
  return (
    <>
      <ol className="card-list" aria-live="polite">
        {steps.slice(0, shown).map((s, i) => (
          <li key={i} className="box">
            <H>{t('worked.stepOf', { n: i + 1, total: steps.length, label: s.label })}</H>
            <Prose paragraphs={[s.text]} />
            <WordsOnScreen texts={[s.text]} terms={ctx.lesson.terms} />
            {s.code && <CodeBlock code={s.code} />}
            {s.table && <DataTable table={s.table} />}
            {s.figure && <Figure {...s.figure} />}
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" disabled={shown <= 1} onClick={() => setShown(shown - 1)}>{t('worked.previous')}</button>
        <button type="button" className={shown < steps.length ? 'primary' : undefined} disabled={shown >= steps.length} onClick={() => setShown(shown + 1)}>{t('worked.next')}</button>
      </div>
      {shown >= steps.length && <p>{t('worked.done')}</p>}
    </>
  )
}

function Finished({ ctx }: { ctx: Ctx }) {
  const { lesson, module: m, nextLesson } = ctx
  const progress = progressStore.use()
  // Fixes.md 1: reaching this screen does not finish the lesson. Say what is still needed, and link to it.
  const open = firstOpenCheck(progress, lesson.id)
  if (!lessonProgress(progress, lesson.id).completed && open >= 0) {
    const parts = partsOf(lesson)
    const k = parts.findIndex((p) => p.kind === 'check' && p.index === open) + 1
    const href = ctx.partHref(k)
    const label = t('finished.goToCheck', { name: partName(parts[k - 1], lesson) })
    return (
      <>
        <p>{t('finished.notYet', { n: lesson.number })}</p>
        <p>{t('finished.saved')}</p>
        <div className="actions">
          {href.startsWith('#') ? <a className="button primary finish-main" href={href}>{label}</a> : <Link className="button primary finish-main" to={href}>{label}</Link>}
          <Link className="button" to="/">{t('finished.toModules')}</Link>
        </div>
      </>
    )
  }
  return (
    <>
      <p>{t('finished.done', { n: lesson.number })}</p>
      <p>{t('finished.learned')}</p>
      <ul>{lesson.finished.learned.map((l) => <li key={l}>{l}</li>)}</ul>
      <p>
        {nextLesson
          ? t('finished.next', { n: nextLesson.number, title: nextLesson.title, low: nextLesson.timeRangeMinutes[0], high: nextLesson.timeRangeMinutes[1] })
          : t('finished.moduleDone', { n: m.number })}
      </p>
      <p>{t('finished.saved')}</p>
      <div className="actions">
        {nextLesson && <Link className="button primary finish-main" to={`/m/${m.id}/${nextLesson.id}/1`}>{t('finished.startNext')}</Link>}
        <Link className={nextLesson ? 'button' : 'button primary finish-main'} to="/">{t('finished.toModules')}</Link>
      </div>
      {!nextLesson && <Survey lessonId={lesson.id} moduleId={m.id} />}
    </>
  )
}
