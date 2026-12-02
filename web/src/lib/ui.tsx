import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { t } from '../strings/t'

/** Sets the browser tab title (WCAG 2.4.2) and the learner's location (2.4.8). */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | ${t('site.name')}`
  }, [title])
}

/**
 * Moves keyboard focus to an element after the learner's action has re-rendered the screen.
 * Used when the button they pressed disappears (for example Check my answer), so focus is never lost.
 */
export function useFocusAfter<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [request, setRequest] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!request || !el) return
    // Focus, then bring it fully into view above the fixed lesson bar (scroll-margin in index.css). Instant, no motion.
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest' })
  }, [request])
  return [ref, () => setRequest((n) => n + 1)] as const
}

/** "Return to where I was" for pages opened from the header. */
export function ReturnLink() {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  if (!from || from === location.pathname) return null
  return <p><Link className="standalone" to={from}>{t('nav.returnTo')}</Link></p>
}

/**
 * A button that asks for confirmation inline (never a pop-up) before a destructive action.
 * README §6: every delete or reset asks first.
 */
export function ConfirmButton(props: { label: string; question: string; yes: string; no: string; onConfirm: () => void; quiet?: boolean }) {
  const [asking, setAsking] = useState(false)
  if (!asking)
    return <button type="button" className={props.quiet ? 'text-button' : undefined} onClick={() => setAsking(true)}>{props.label}</button>
  return (
    <div className="box" role="group" aria-label={props.label}>
      <p>{props.question}</p>
      <div className="actions">
        <button type="button" onClick={() => { setAsking(false); props.onConfirm() }}>{props.yes}</button>
        <button type="button" onClick={() => setAsking(false)}>{props.no}</button>
      </div>
    </div>
  )
}

/** A status line that is always text plus an icon, never colour alone. */
export function StatusText({ icon, children }: { icon: string; children: ReactNode }) {
  return <span className="status"><span aria-hidden="true">{icon}</span>{children}</span>
}

// Squares follow the bit motif (filled = done). ✓ and ○ are kept only for feedback (Correct / Not this one).
export const statusIcon = { notStarted: '□', inProgress: '◧', completed: '■', skipped: '→' } as const
