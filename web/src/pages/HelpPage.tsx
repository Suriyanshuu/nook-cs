import { useEffect, useId, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { glossary } from '../content'
import { api } from '../lib/api'
import { ReturnLink, useTitle } from '../lib/ui'
import { validEmail } from './AccountPage'
import { t, type StringKey } from '../strings/t'

const faq = [1, 2, 3, 4, 5] as const

export default function HelpPage() {
  useTitle(t('help.title'))
  const { hash } = useLocation()
  // Opening /help#glossary from a lesson goes to that section.
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])
  return (
    <main id="main">
      <ReturnLink />
      <h1>{t('help.title')}</h1>
      <nav aria-labelledby="help-contents" className="box">
        <h2 id="help-contents">{t('help.contents')}</h2>
        <ul>
          <li><a href="#stuck">{t('help.stuck.title')}</a></li>
          <li><a href="#glossary">{t('help.glossary.title')}</a></li>
          <li><a href="#faq">{t('help.faq.title')}</a></li>
          <li><a href="#contact">{t('help.contact.title')}</a></li>
          <li><Link to="/how-this-works">{t('help.howItWorks')}</Link></li>
        </ul>
      </nav>

      <section aria-labelledby="stuck">
        <h2 id="stuck">{t('help.stuck.title')}</h2>
        <p>{t('help.stuck.intro')}</p>
        <ol>{([1, 2, 3, 4] as const).map((i) => <li key={i}>{t(`help.stuck.${i}`)}</li>)}</ol>
      </section>

      <section aria-labelledby="glossary">
        <h2 id="glossary">{t('help.glossary.title')}</h2>
        <dl className="terms">
          {[...glossary].sort((a, b) => a.term.localeCompare(b.term)).map((g) => (
            <div key={g.term}>
              <dt>{g.term}</dt>
              <dd>
                {g.everyday && <><strong>{t('terms.everyday')}</strong> {g.everyday}<br /></>}
                <strong>{t('terms.cs')}</strong> {g.cs}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq">{t('help.faq.title')}</h2>
        {faq.map((i) => (
          <div key={i}>
            <h3>{t(`help.faq.${i}.q` as StringKey)}</h3>
            <p>{t(`help.faq.${i}.a` as StringKey)}</p>
          </div>
        ))}
      </section>

      <ContactForm />
    </main>
  )
}

function ContactForm() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [result, setResult] = useState<'sent' | 'failed' | 'empty' | 'badEmail' | null>(null)
  const id = useId()
  return (
    <section aria-labelledby="contact">
      <h2 id="contact">{t('help.contact.title')}</h2>
      <p>{t('help.contact.intro')}</p>
      {result === 'sent' ? <p role="status">{t('help.contact.sent')}</p> : (
        <form noValidate onSubmit={(e) => {
          e.preventDefault()
          if (!message.trim()) return setResult('empty')
          if (email.trim() && !validEmail(email)) return setResult('badEmail')
          api('/contact', { method: 'POST', body: { email, message } }).then(() => setResult('sent'), () => setResult('failed'))
        }}>
          <label className="field" htmlFor={`${id}-email`}>{t('help.contact.email')}</label>
          <input id={`${id}-email`} name="email" type="email" autoComplete="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)}
            {...(result === 'badEmail' && !validEmail(email) ? { 'aria-invalid': true, 'aria-describedby': `${id}-err` } : {})} />
          <label className="field" htmlFor={`${id}-msg`} style={{ marginTop: '1rem' }}>{t('help.contact.message')}</label>
          <textarea id={`${id}-msg`} name="message" rows={6} value={message} onChange={(e) => setMessage(e.target.value)}
            {...(result === 'empty' && !message.trim() ? { 'aria-invalid': true, 'aria-describedby': `${id}-err` } : {})} />
          <div className="actions" style={{ marginTop: '0.75rem' }}><button type="submit" className="primary">{t('help.contact.send')}</button></div>
          {result === 'failed' && <p role="status">{t('help.contact.failed')}</p>}
          {result === 'empty' && <p id={`${id}-err`} role="status">{t('help.contact.empty')}</p>}
          {result === 'badEmail' && <p id={`${id}-err`} role="status">{t('account.error.email')}</p>}
        </form>
      )}
    </section>
  )
}
