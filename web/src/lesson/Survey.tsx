import { useId, useState } from 'react'
import { api } from '../lib/api'
import { t, type StringKey } from '../strings/t'
import { H } from './Heading'
import { useAnswer } from './useAnswer'

// A picture scale: bars that grow, always with a text label. 0 means "Not sure".
const clearScale: [number, string, StringKey][] = [[1, '▁', 'survey.clear.1'], [2, '▃', 'survey.clear.2'], [3, '▅', 'survey.clear.3'], [4, '▇', 'survey.clear.4'], [0, '?', 'survey.notSure']]
const nextScale: [number, StringKey][] = [[1, 'survey.nextStep.1'], [2, 'survey.nextStep.2'], [3, 'survey.nextStep.3'], [0, 'survey.notSure']]

/** End-of-module survey (README §15 item 8). Optional and anonymous. */
export function Survey({ lessonId, moduleId }: { lessonId: string; moduleId: string }) {
  const [sent, setSent] = useAnswer<boolean>(lessonId, 'survey-sent', false)
  const [clear, setClear] = useState<number | null>(null)
  const [next, setNext] = useState<number | null>(null)
  const [hardest, setHardest] = useState('')
  const [failed, setFailed] = useState(false)
  const id = useId()
  if (sent) return <section className="box"><p>{t('survey.sent')}</p></section>
  return (
    <form
      noValidate
      className="box"
      aria-labelledby={`${id}-title`}
      onSubmit={(e) => {
        e.preventDefault()
        api('/survey', { method: 'POST', body: { moduleId, clear, nextStep: next, hardest } }).then(() => setSent(true), () => setFailed(true))
      }}
    >
      <H id={`${id}-title`}>{t('survey.title')}</H>
      <p>{t('survey.intro')}</p>
      <fieldset>
        <legend>1. {t('survey.clear')}</legend>
        {clearScale.map(([v, pic, key]) => (
          <label className="option" key={v}>
            <input type="radio" name={`${id}-clear`} checked={clear === v} onChange={() => setClear(v)} />
            <span aria-hidden="true" style={{ width: '1.5em' }}>{pic}</span>
            <span>{t(key)}</span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>2. {t('survey.nextStep')}</legend>
        {nextScale.map(([v, key]) => (
          <label className="option" key={v}>
            <input type="radio" name={`${id}-next`} checked={next === v} onChange={() => setNext(v)} />
            <span>{t(key)}</span>
          </label>
        ))}
      </fieldset>
      <label className="field" htmlFor={`${id}-hardest`}>3. {t('survey.hardest')}</label>
      <textarea id={`${id}-hardest`} rows={3} value={hardest} onChange={(e) => setHardest(e.target.value)} />
      <div className="actions" style={{ marginTop: '0.75rem' }}><button type="submit">{t('survey.send')}</button></div>
      {failed && <p role="status">{t('survey.failed')}</p>}
    </form>
  )
}
