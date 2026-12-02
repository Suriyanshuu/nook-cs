import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { accountStore, pull } from '../account/sync'
import { api, ApiError } from '../lib/api'
import { ConfirmButton, useTitle } from '../lib/ui'
import { t, type StringKey } from '../strings/t'

export const validEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim())

const errorKey = (e: unknown): StringKey => {
  if (!(e instanceof ApiError)) return 'account.error.other'
  if (e.status === 0) return 'account.error.network'
  const known: Record<string, StringKey> = {
    exists: 'account.error.exists', login: 'account.error.login', adult: 'account.error.adult',
    password: 'account.error.password', tooMany: 'account.error.tooMany', token: 'account.error.token', email: 'account.error.email',
  }
  return known[e.code] ?? 'account.error.other'
}

export default function AccountPage() {
  useTitle(t('account.title'))
  const { email } = accountStore.use()
  const [notice, setNotice] = useState<StringKey | null>(null)
  const [params] = useSearchParams()
  const resetToken = useLocation().pathname === '/account/reset' ? params.get('token') : null

  const signedIn = async (address: string) => {
    accountStore.set({ email: address })
    await pull({ takeRemoteSettings: true })
  }

  return (
    <main id="main">
      <h1>{t('account.title')}</h1>
      {notice && <p className="box" role="status">{t(notice)}</p>}
      {email ? (
        <>
          <p>{t('account.signedInAs', { email })}</p>
          <p>{t('account.offlineNote')}</p>
          <div className="actions">
            <button type="button" onClick={async () => {
              await api('/auth/logout', { method: 'POST' }).catch(() => {})
              accountStore.set({ email: null })
            }}>{t('account.logout')}</button>
            <ConfirmButton label={t('account.delete')} question={t('account.deleteConfirm')} yes={t('account.deleteYes')} no={t('account.deleteNo')}
              onConfirm={async () => {
                try {
                  await api('/me', { method: 'DELETE' })
                  accountStore.set({ email: null })
                  setNotice('account.deleted')
                } catch (e) { setNotice(errorKey(e)) }
              }} />
          </div>
        </>
      ) : resetToken ? (
        <ResetForm token={resetToken} onDone={signedIn} />
      ) : (
        <>
          <p>{t('account.intro')}</p>
          <ul className="notes"><li>{t('account.why.1')}</li><li>{t('account.why.2')}</li><li>{t('account.why.3')}</li></ul>
          <p><strong>{t('account.adultOnly')}</strong></p>
          <SignupForm onDone={signedIn} />
          <LoginForm onDone={signedIn} />
          <ForgotForm />
        </>
      )}
    </main>
  )
}

/** A form section with one shared error/notice line. */
function FormBox({ title, onSubmit, children, message, msgId }: { title: string; onSubmit: () => Promise<void>; children: ReactNode; message: StringKey | null; msgId: string }) {
  const id = useId()
  return (
    <section className="box" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {/* noValidate: the browser's own validation bubbles are pop-ups (README §2); messages appear inline instead. */}
      <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit() }}>
        {children}
        {message && <p id={msgId} role="status">{t(message)}</p>}
      </form>
    </section>
  )
}

/** aria props linking a field to the shared message when that message is about it and the field is still wrong. */
const bad = (wrong: boolean, msgId: string) => (wrong ? { 'aria-invalid': true as const, 'aria-describedby': msgId } : {})

function Field({ label, type, value, onChange, autoComplete, aria }: { label: string; type: string; value: string; onChange: (v: string) => void; autoComplete: string; aria?: object }) {
  const id = useId()
  return (
    <div style={{ marginBottom: '1rem' }}>
      <label className="field" htmlFor={id}>{label}</label>
      <input id={id} name={autoComplete} type={type} value={value} autoComplete={autoComplete} spellCheck={type === 'email' ? false : undefined} onChange={(e) => onChange(e.target.value)} {...aria} />
    </div>
  )
}

function SignupForm({ onDone }: { onDone: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [adult, setAdult] = useState(false)
  const [msg, setMsg] = useState<StringKey | null>(null)
  const id = useId()
  const mid = useId()
  return (
    <FormBox title={t('account.signup.title')} message={msg} msgId={mid} onSubmit={async () => {
      if (!validEmail(email)) return setMsg('account.error.email')
      // TODO(legal): "I am 18 or older" is a self-declaration. India DPDP rules (verifiable parental consent for
      // under-18s; no tracking or behavioural monitoring of children, from 14 May 2027) need review before public launch.
      if (!adult) return setMsg('account.error.adult')
      if (password.length < 10) return setMsg('account.error.password')
      try {
        await api('/auth/signup', { method: 'POST', body: { email, password, isAdult: adult } })
        await onDone(email)
      } catch (e) { setMsg(errorKey(e)) }
    }}>
      <Field label={t('account.email')} type="email" value={email} onChange={setEmail} autoComplete="email" aria={bad(msg === 'account.error.email' && !validEmail(email), mid)} />
      <Field label={t('account.password')} type="password" value={password} onChange={setPassword} autoComplete="new-password" aria={bad(msg === 'account.error.password' && password.length < 10, mid)} />
      <label className="check" htmlFor={id} style={{ marginBottom: '1rem' }}>
        <input id={id} type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} {...bad(msg === 'account.error.adult' && !adult, mid)} />
        <span>{t('account.adult')}</span>
      </label>
      <button type="submit" className="primary">{t('account.signup')}</button>
    </FormBox>
  )
}

function LoginForm({ onDone }: { onDone: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<StringKey | null>(null)
  const mid = useId()
  return (
    <FormBox title={t('account.login.title')} message={msg} msgId={mid} onSubmit={async () => {
      if (!validEmail(email)) return setMsg('account.error.email')
      try {
        await api('/auth/login', { method: 'POST', body: { email, password } })
        await onDone(email)
      } catch (e) { setMsg(errorKey(e)) }
    }}>
      <Field label={t('account.email')} type="email" value={email} onChange={setEmail} autoComplete="email" aria={bad(msg === 'account.error.email' && !validEmail(email), mid)} />
      <Field label={t('account.passwordLogin')} type="password" value={password} onChange={setPassword} autoComplete="current-password" />
      <button type="submit">{t('account.login')}</button>
    </FormBox>
  )
}

function ForgotForm() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<StringKey | null>(null)
  const mid = useId()
  return (
    <FormBox title={t('account.forgot.title')} message={msg} msgId={mid} onSubmit={async () => {
      if (!validEmail(email)) return setMsg('account.error.email')
      try {
        await api('/auth/forgot', { method: 'POST', body: { email } })
        setMsg('account.forgot.sent')
      } catch (e) { setMsg(errorKey(e)) }
    }}>
      <Field label={t('account.email')} type="email" value={email} onChange={setEmail} autoComplete="email" aria={bad(msg === 'account.error.email' && !validEmail(email), mid)} />
      <button type="submit">{t('account.forgot.send')}</button>
    </FormBox>
  )
}

function ResetForm({ token, onDone }: { token: string; onDone: (email: string) => Promise<void> }) {
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<StringKey | null>(null)
  const navigate = useNavigate()
  const mid = useId()
  return (
    <FormBox title={t('account.reset.title')} message={msg} msgId={mid} onSubmit={async () => {
      if (password.length < 10) return setMsg('account.error.password')
      try {
        const r = await api<{ email: string }>('/auth/reset', { method: 'POST', body: { token, password } })
        await onDone(r.email)
        navigate('/account', { replace: true })
      } catch (e) { setMsg(errorKey(e)) }
    }}>
      <Field label={t('account.password')} type="password" value={password} onChange={setPassword} autoComplete="new-password" aria={bad(msg === 'account.error.password' && password.length < 10, mid)} />
      <button type="submit" className="primary">{t('account.reset.save')}</button>
    </FormBox>
  )
}
