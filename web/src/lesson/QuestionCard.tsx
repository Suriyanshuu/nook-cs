import { useId, useState, type ReactNode } from 'react'
import type { Question } from '../../content/schema'
import { api } from '../lib/api'
import { track } from '../lib/metrics'
import { settingsStore } from '../settings/settings'
import { t } from '../strings/t'
import { NextLink, type Ctx } from './LessonPage'
import { useFocusAfter } from '../lib/ui'
import { completeIfChecksDone } from '../progress/progress'
import { useAnswer } from './useAnswer'

const NOT_SURE = -1
type State = { selected: number | null; checked: boolean; hint: boolean; revealed: boolean }
const initial: State = { selected: null, checked: false, hint: false, revealed: false }

/**
 * One multiple-choice question. Choosing an option never grades it; only "Check my answer" does (README §9, WCAG 3.2.2).
 * Unlimited retries, a hint, and Show the answer are always available.
 */
export function QuestionCard(props: { q: Question; answerKey: string; mode: 'check' | 'recap'; index?: number; total?: number; ctx: Ctx }) {
  const { q, ctx } = props
  const [s, set] = useAnswer<State>(ctx.lesson.id, props.answerKey, initial)
  const [chooseFirst, setChooseFirst] = useState(false)
  const settings = settingsStore.use()
  const name = useId()
  const correct = s.selected === q.correctIndex
  const [resultRef, focusResult] = useFocusAfter<HTMLDivElement>()
  const [optionsRef, focusOptions] = useFocusAfter<HTMLInputElement>()
  const [hintRef, focusHint] = useFocusAfter<HTMLParagraphElement>()
  // A Check question is answered: if it was the last one, the lesson is completed (Fixes.md 1).
  const afterAnswer = () => { if (props.mode === 'check' && completeIfChecksDone(ctx.lesson.id)) track(ctx.lesson.id, ctx.n, 'complete') }
  const showHint = () => { set({ ...s, hint: true }); focusHint(); track(ctx.lesson.id, ctx.n, 'hint') }
  const reveal = () => { set({ ...s, revealed: true }); afterAnswer(); focusResult(); track(ctx.lesson.id, ctx.n, 'reveal') }
  // After the answer is shown (or the learner chose "I'm not sure" or was correct), mark the answer and their choice.
  const answerShown = s.revealed || (s.checked && (correct || s.selected === NOT_SURE))

  const check = () => {
    if (s.selected === null) return setChooseFirst(true)
    setChooseFirst(false)
    set({ ...s, checked: true })
    afterAnswer()
    focusResult()
  }
  const nextAction = props.mode === 'check' && (
    <NextLink ctx={ctx} className="button primary">{ctx.nextIsCheck ? t('question.nextQuestion') : t('question.nextPart', { name: ctx.nextName })}</NextLink>
  )

  return (
    <div className="box">
      {/* How the check works (README §9), as a short list rather than a paragraph. */}
      {/* Fixes.md 5: the full explanation once, before the first Check question; after that one line and a way to reopen it. */}
      {props.mode === 'check' ? (
        (props.index ?? 0) === 0 ? <><p className="muted">{t('question.how.position', { n: 1, total: props.total ?? 1 })}</p><CheckHowTo /></> : (
          <>
            <p className="muted">{t('question.how.position', { n: (props.index ?? 0) + 1, total: props.total ?? 1 })} {t('question.how.same')}</p>
            <details className="how-details"><summary>{t('question.how.show')}</summary><CheckHowTo /></details>
          </>
        )
      ) : <p className="muted">{t('question.howRecap')}</p>}
      <fieldset disabled={s.checked || s.revealed}>
        <legend>{q.stem}</legend>
        {[...q.options, t('question.notSure')].map((o, i) => {
          const value = i === q.options.length ? NOT_SURE : i
          // Fixes.md 10: once the answer is shown, the correct option says so in words (not colour alone),
          // and the learner's own choice stays visible but neutral.
          const isAnswer = answerShown && value === q.correctIndex
          const isChoice = answerShown && s.selected === value && !isAnswer
          return (
            <label className={`option${isAnswer ? ' correct-answer' : ''}${answerShown ? ' answer-shown' : ''}`} key={i}>
              <input ref={i === 0 ? optionsRef : undefined} type="radio" name={name} checked={s.selected === value} onChange={() => set({ ...s, selected: value })} />
              <span>
                {o}
                {isAnswer && <span className="option-mark"><span aria-hidden="true">✓ </span>{t('question.correctAnswer')}{s.selected === value ? ` · ${t('question.yourChoice')}` : ''}</span>}
                {isChoice && <span className="option-mark">{t('question.yourChoice')}</span>}
              </span>
            </label>
          )
        })}
      </fieldset>

      {!s.checked && !s.revealed && (
        <>
          <p>{t('question.whatNext')}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={check}>{t('question.check')}</button>
          </div>
          {chooseFirst && <p role="status">{t('question.chooseFirst')}</p>}
        </>
      )}

      <div aria-live="polite" ref={resultRef} tabIndex={-1}>
        {s.revealed || (s.checked && s.selected === NOT_SURE) ? (
          <Feedback verdict="info" title={t('question.answerIs', { answer: q.options[q.correctIndex] })} why={q.whyCorrect}>
            {nextAction}
          </Feedback>
        ) : s.checked && correct ? (
          <Feedback verdict="correct" title={t('question.correct')} why={q.whyCorrect}>
            {nextAction}
          </Feedback>
        ) : s.checked ? (
          // Hints setting "Offer after a wrong attempt" (README §10): say a hint is available; show it only when asked.
          <Feedback verdict="not-yet" title={t('question.notThis')} why={<><p>{q.whyWrong[String(s.selected)]}</p>{settings.hints === 'afterWrong' && !s.hint && <p>{t('question.hintOffered')}</p>}</>}>
            <button type="button" className="primary" onClick={() => { set({ ...s, checked: false }); focusOptions(); track(ctx.lesson.id, ctx.n, 'retry') }}>{t('question.tryAgain')}</button>
            {!s.hint && <button type="button" className="text-button" onClick={showHint}>{t('question.seeHint')}</button>}
            <button type="button" className="text-button" onClick={reveal}>{t('question.showAnswer')}</button>
          </Feedback>
        ) : null}
      </div>

      {!s.checked && !s.revealed && (
        <div className="actions quiet-actions">
          {!s.hint && <button type="button" className="text-button" onClick={showHint}>{t('question.seeHint')}</button>}
          <button type="button" className="text-button" onClick={reveal}>{t('question.showAnswer')}</button>
        </div>
      )}
      {/* Fixes.md 4: the hint gets focus and is scrolled clear of the lesson bar; the live region announces it. */}
      <div aria-live="polite">
        {s.hint && !s.revealed && <p className="revealed" ref={hintRef} tabIndex={-1}><strong>{t('question.hint')}</strong> {q.hint}</p>}
      </div>

      <ReportForm lessonId={ctx.lesson.id} part={ctx.n} />
    </div>
  )
}

function CheckHowTo() {
  return (
    <ul className="notes">
      <li>{t('question.how.untimed')}</li>
      <li>{t('question.how.retry')}</li>
      <li>{t('question.how.saved')}</li>
      <li>{t('question.how.noScore')}</li>
      <li>{t('question.how.recorded')}</li>
    </ul>
  )
}

/** One feedback structure everywhere: Verdict → Why → Next action (README §9). Stays until the learner acts. */
export function Feedback(props: { verdict: 'correct' | 'not-yet' | 'info'; title: string; why?: ReactNode; children?: ReactNode }) {
  const brief = settingsStore.use().feedbackDetail === 'brief'
  const icon = props.verdict === 'correct' ? '✓' : props.verdict === 'not-yet' ? '○' : 'ℹ'
  return (
    <div className="feedback" data-verdict={props.verdict}>
      <p className="verdict"><span aria-hidden="true">{icon}</span>{props.title}</p>
      {props.why && (brief ? <details><summary>{t('question.showWhy')}</summary>{typeof props.why === 'string' ? <p>{props.why}</p> : props.why}</details> : <div>{typeof props.why === 'string' ? <p>{props.why}</p> : props.why}</div>)}
      {props.children && <div className="actions">{props.children}</div>}
    </div>
  )
}

/** "Report a confusing question": a small inline form, never a pop-up. */
export function ReportForm({ lessonId, part }: { lessonId: string; part: number }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [result, setResult] = useState<'sent' | 'failed' | null>(null)
  const id = useId()
  if (!open)
    return <p className="hide-in-focus"><button type="button" className="text-button" onClick={() => setOpen(true)}>{t('report.open')}</button></p>
  if (result === 'sent') return <p role="status">{t('report.sent')}</p>
  return (
    <form
      noValidate
      className="box"
      onSubmit={(e) => {
        e.preventDefault()
        api('/reports', { method: 'POST', body: { lessonId, part, text } }).then(() => setResult('sent'), () => setResult('failed'))
      }}
    >
      <label className="field" htmlFor={id}>{t('report.label')}</label>
      <textarea id={id} value={text} onChange={(e) => setText(e.target.value)} rows={3} />
      <div className="actions" style={{ marginTop: '0.75rem' }}>
        <button type="submit">{t('report.send')}</button>
        <button type="button" onClick={() => setOpen(false)}>{t('report.cancel')}</button>
      </div>
      {result === 'failed' && <p role="status">{t('report.failed')}</p>}
    </form>
  )
}
