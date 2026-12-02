import { useId, useState, type ReactNode } from 'react'
import { track } from '../lib/metrics'
import { ConfirmButton, useFocusAfter } from '../lib/ui'
import { explainError, type PyError } from '../runner/explainError'
import { isPythonLoaded, runPython, sameOutput, stopPython } from '../runner/runner'
import { settingsStore } from '../settings/settings'
import { t } from '../strings/t'
import type { Ctx } from './LessonPage'
import { CodeBlock } from './CodeBlock'
import { Prose } from './Prose'
import { Feedback, ReportForm } from './QuestionCard'
import { useAnswer } from './useAnswer'

type RunState = 'idle' | 'loading' | 'running' | 'stopped' | 'loadFailed'
type Outcome = { stdout: string; error?: PyError; saved?: boolean } | null

/** Runs code when the learner presses a button. Shows plain-text status and a Stop button while it works. */
function useRunner() {
  const [state, setState] = useState<RunState>('idle')
  const run = async (code: string): Promise<Outcome | 'loadFailed'> => {
    setState(isPythonLoaded() ? 'running' : 'loading')
    const r = await runPython(code, () => setState('running'))
    if (r.kind === 'stopped') return setState('stopped'), null
    if (r.kind === 'loadFailed') return setState('loadFailed'), 'loadFailed'
    setState('idle')
    return r.kind === 'error' ? { stdout: r.stdout, error: r.error } : { stdout: r.stdout }
  }
  const status =
    state === 'loading' || state === 'running' ? (
      <div className="box" role="status">
        <p>{state === 'loading' ? t('run.loading') : t('run.running')}</p>
        <button type="button" onClick={stopPython}>{t('run.stop')}</button>
      </div>
    ) : state === 'stopped' ? <p role="status">{t('run.stopped')}</p>
    : state === 'loadFailed' ? <p role="status">{t('run.loadFailed')}</p>
    : null
  return { run, busy: state === 'loading' || state === 'running', status }
}

export function PredictRun({ ctx }: { ctx: Ctx }) {
  const pr = ctx.lesson.predictRun!
  const [s, set] = useAnswer<{ selected: number | null; outcome: Outcome }>(ctx.lesson.id, 'predict', { selected: null, outcome: null })
  const [chooseFirst, setChooseFirst] = useState(false)
  const { run, busy, status } = useRunner()
  const name = useId()
  const [resultRef, focusResult] = useFocusAfter<HTMLDivElement>()

  const press = async () => {
    if (s.selected === null) return setChooseFirst(true)
    setChooseFirst(false)
    const r = await run(pr.code)
    focusResult()
    // Without Python (for example offline), show the output saved in the lesson, labelled as such.
    if (r === 'loadFailed') set({ ...s, outcome: { stdout: pr.expectedOutput, saved: true } })
    else if (r) set({ ...s, outcome: r })
  }

  return (
    <div className="box">
      <p>{t('predict.question')}</p>
      <CodeBlock code={pr.code} />
      <fieldset disabled={!!s.outcome || busy}>
        <legend className="visually-hidden">{t('predict.question')}</legend>
        {pr.options.map((o, i) => (
          <label className="option" key={i}>
            <input type="radio" name={name} checked={s.selected === i} onChange={() => set({ ...s, selected: i })} />
            <code translate="no" style={{ whiteSpace: 'pre-wrap' }}>{o}</code>
          </label>
        ))}
      </fieldset>
      {!s.outcome && (
        <>
          <p>{t('predict.whatNext')}</p>
          <div className="actions"><button type="button" className="primary" onClick={press} disabled={busy}>{t('run.button')}</button></div>
          {chooseFirst && <p role="status">{t('predict.chooseFirst')}</p>}
        </>
      )}
      {status}
      {s.outcome && s.selected !== null && (
        <div aria-live="polite" ref={resultRef} tabIndex={-1}>
          <div className="side-by-side" style={{ marginBottom: '1rem' }}>
            <div><p><strong>{t('predict.yourChoice')}</strong></p><pre translate="no">{pr.options[s.selected]}</pre></div>
            <div><p><strong>{s.outcome.saved ? t('predict.savedOutput') : t('predict.realOutput')}</strong></p><pre translate="no">{s.outcome.stdout || t('run.noOutput')}</pre></div>
          </div>
          <Feedback verdict={s.selected === pr.correctIndex ? 'correct' : 'not-yet'} title={s.selected === pr.correctIndex ? t('question.correct') : t('question.notThis')} why={<Prose inline paragraphs={[pr.explanation]} />}>
            <button type="button" onClick={() => set({ selected: null, outcome: null })}>{t('predict.chooseAgain')}</button>
          </Feedback>
        </div>
      )}
      <ReportForm lessonId={ctx.lesson.id} part={ctx.n} />
    </div>
  )
}

type TurnState = { code?: string; value?: string; outcome: Outcome; checked: boolean; hints: number; solution: boolean }

export function YourTurn({ ctx }: { ctx: Ctx }) {
  const task = ctx.lesson.yourTurn
  const isCode = task.starterCode !== undefined
  const [s, set] = useAnswer<TurnState>(ctx.lesson.id, 'yourTurn', { code: task.starterCode, value: '', outcome: null, checked: false, hints: 0, solution: false })
  const { run, busy, status } = useRunner()
  const hintsAfterWrong = settingsStore.use().hints === 'afterWrong'
  const fieldId = useId()
  const [resultRef, focusResult] = useFocusAfter<HTMLDivElement>()
  // Fixes.md 4: each hint or the solution gets focus and is scrolled clear of the lesson bar when it appears.
  const [revealRef, focusReveal] = useFocusAfter<HTMLDivElement>()

  const code = s.code ?? task.starterCode ?? ''
  const codeOk = !!s.outcome && !s.outcome.error && !s.outcome.saved && sameOutput(s.outcome.stdout, task.expectedOutput ?? '')
  const accepted = (v: string) => (task.answers ?? []).some((a) => normalise(a) === normalise(v))
  const textOk = s.checked && accepted(s.value ?? '')
  const wrongNow = isCode ? !!s.outcome && !s.outcome.saved && !codeOk : s.checked && !textOk
  // Undo for "Put back the starting code" (README §6); it lasts until the learner leaves this screen.
  const [undoCode, setUndoCode] = useState<string | null>(null)

  // Hint ladder: hint 1 → hint 2 → full solution (README §9). No penalty.
  const ladderButton = s.solution ? null : s.hints < 2
    ? <button type="button" className="text-button" onClick={() => { set({ ...s, hints: s.hints + 1 }); focusReveal(); track(ctx.lesson.id, ctx.n, 'hint') }}>{s.hints === 0 ? t('yourTurn.hint1') : t('yourTurn.hint2')}</button>
    : <button type="button" className="text-button" onClick={() => { set({ ...s, solution: true }); focusReveal(); track(ctx.lesson.id, ctx.n, 'reveal') }}>{t('yourTurn.showSolution')}</button>
  // "Offer after a wrong attempt" (README §10) offers a hint; it never shows the hint by itself.
  const offerLine = hintsAfterWrong && s.hints === 0 && !s.solution ? <p>{t('question.hintOffered')}</p> : null

  const press = async () => {
    const r = await run(code)
    if (r && r !== 'loadFailed') {
      const ok = !r.error && sameOutput(r.stdout, task.expectedOutput ?? '')
      if (!ok) track(ctx.lesson.id, ctx.n, 'retry')
      set({ ...s, code, outcome: r })
      focusResult()
    }
  }

  return (
    <div className="box">
      {/* Steps, not a block of text: one action per numbered line. */}
      <Prose paragraphs={[task.instructions]} />
      {task.steps && <ol className="steps">{task.steps.map((s, i) => <li key={i}><span><Prose inline paragraphs={[s]} /></span></li>)}</ol>}
      <p><strong>{t('yourTurn.successCriterion')}</strong> <Prose inline paragraphs={[task.successCriterion]} /></p>

      {isCode ? (
        <>
          <label className="field" htmlFor={fieldId}>{t('yourTurn.codeLabel')}</label>
          <textarea
            id={fieldId}
            className="code"
            value={code}
            rows={Math.max(4, code.split('\n').length + 1)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            onChange={(e) => set({ ...s, code: e.target.value })}
          />
          <p style={{ marginTop: '0.75rem' }}>{t('yourTurn.whatNextCode')}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={press} disabled={busy}>{t('run.button')}</button>
            <ConfirmButton label={t('yourTurn.reset')} question={t('yourTurn.resetConfirm')} yes={t('yourTurn.resetYes')} no={t('yourTurn.resetNo')}
              onConfirm={() => { setUndoCode(code); set({ ...s, code: task.starterCode, outcome: null }) }} />
          </div>
          {undoCode !== null && (
            <p role="status">
              {t('yourTurn.resetDone')}{' '}
              <button type="button" onClick={() => { set({ ...s, code: undoCode }); setUndoCode(null) }}>{t('yourTurn.undoReset')}</button>
            </p>
          )}
          {status}
          <div aria-live="polite" ref={resultRef} tabIndex={-1}>{s.outcome && <CodeResult outcome={s.outcome} code={code} expected={task.expectedOutput ?? ''} ok={codeOk} criterion={task.successCriterion} offer={offerLine} next={ladderButton} />}</div>
        </>
      ) : (
        <>
          <label className="field" htmlFor={fieldId}>{t('yourTurn.answerLabel')}</label>
          <input id={fieldId} type="text" value={s.value ?? ''} disabled={s.checked} autoComplete="off" onChange={(e) => set({ ...s, value: e.target.value })} />
          {!s.checked && <p style={{ marginTop: '0.75rem' }}>{t('yourTurn.whatNextText')}</p>}
          {!s.checked && <div className="actions"><button type="button" className="primary" onClick={() => { set({ ...s, checked: true }); focusResult() }}>{t('question.check')}</button></div>}
          <div aria-live="polite" ref={resultRef} tabIndex={-1} style={{ marginTop: '0.75rem' }}>
            {s.checked && (textOk
              ? <Feedback verdict="correct" title={t('question.correct')} why={<Prose inline paragraphs={[task.successCriterion]} />} />
              : <Feedback verdict="not-yet" title={t('question.notThis')} why={
                  <>
                    <p>{t('yourTurn.whyText', { value: s.value ?? '' })}</p>
                    <p><strong>{t('yourTurn.successCriterion')}</strong> <Prose inline paragraphs={[task.successCriterion]} /></p>
                    {offerLine}
                  </>
                }>
                  <button type="button" className="primary" onClick={() => { set({ ...s, checked: false }); track(ctx.lesson.id, ctx.n, 'retry') }}>{t('question.tryAgain')}</button>
                  {ladderButton}
                </Feedback>)}
          </div>
        </>
      )}

      <div aria-live="polite">
        {s.hints >= 1 && <div className="revealed" ref={s.hints === 1 && !s.solution ? revealRef : undefined} tabIndex={-1}><p><strong>{t('question.hint')}</strong> <Prose inline paragraphs={[task.hints[0]]} /></p></div>}
        {s.hints >= 2 && <div className="revealed" ref={s.hints === 2 && !s.solution ? revealRef : undefined} tabIndex={-1}><p><strong>{t('question.hint')}</strong> <Prose inline paragraphs={[task.hints[1]]} /></p></div>}
        {s.solution && <div className="revealed" ref={revealRef} tabIndex={-1}><p><strong>{t('yourTurn.solution')}</strong></p><CodeBlock code={task.solution} /></div>}
      </div>
      {/* After a wrong attempt the hint button sits in the feedback (Verdict → Why → Next action). */}
      {ladderButton && !wrongNow && <div className="actions quiet-actions">{ladderButton}</div>}
      <ReportForm lessonId={ctx.lesson.id} part={ctx.n} />
    </div>
  )
}

const normalise = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

function CodeResult({ outcome, code, expected, ok, criterion, offer, next }: { outcome: NonNullable<Outcome>; code: string; expected: string; ok: boolean; criterion: string; offer: ReactNode; next: ReactNode }) {
  if (outcome.error) {
    const x = explainError(outcome.error, code)
    return (
      <Feedback verdict="not-yet" title={t('run.didNotRun')} why={
        <>
          <p>{x.summary}</p>
          {x.lineText !== undefined && x.line !== null && <CodeBlock code={`${x.lineText}    ${t('run.here')}`} startLine={x.line} highlight={x.line} />}
          <p>{x.fix}</p>
          <details><summary>{t('run.technical')}</summary><pre translate="no">{outcome.error.traceback}</pre></details>
          <p>{t('run.changeAndRun')}</p>
          {offer}
        </>
      }>{next}</Feedback>
    )
  }
  if (ok) return <Feedback verdict="correct" title={t('run.ranCorrect')} why={<Prose inline paragraphs={[criterion]} />} />
  return (
    <Feedback verdict="not-yet" title={t('run.ranDifferent')} why={
      <>
        <div className="side-by-side" style={{ marginBottom: '1rem' }}>
          <div><p><strong>{t('run.expected')}</strong></p><pre translate="no">{expected || t('run.noOutput')}</pre></div>
          <div><p><strong>{t('run.actual')}</strong></p><pre translate="no">{outcome.stdout || t('run.noOutput')}</pre></div>
        </div>
        <p>{t('run.changeAndRun')}</p>
        {offer}
      </>
    }>{next}</Feedback>
  )
}
