import { t } from '../strings/t'

// The bit motif: filled cells are 1, empty cells are 0. Purely visual; the text next to them carries the meaning.

/** A module's icon: its 5 × 5 bit grid. Always shown next to the module title (README §5). */
export function ModuleIcon({ rows, size = 56 }: { rows: string[]; size?: number }) {
  return (
    <svg className="module-icon" width={size} height={size} viewBox="0 0 50 50" aria-hidden="true">
      {rows.flatMap((row, y) =>
        [...row].map((bit, x) => <rect key={`${x}-${y}`} className={bit === '1' ? 'on' : 'off'} x={x * 10 + 1} y={y * 10 + 1} width="8" height="8" rx="1.5" />),
      )}
    </svg>
  )
}

/**
 * A row of bit cells, one per lesson: on for done, off for not done yet. It is labelled for screen readers
 * ("Lesson 2 of 4: done, …"); visible text next to it says the same (Fixes.md 11). Never colour or shape alone.
 */
export function BitRow({ on }: { on: boolean[] }) {
  const label = on.map((v, i) => t(v ? 'bits.done' : 'bits.notDone', { n: i + 1, total: on.length })).join(', ')
  return (
    <span className="bits bits-group" role="img" aria-label={label}>
      {on.map((v, i) => <span key={i} className="bit" data-on={v} />)}
    </span>
  )
}

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      {[true, false, false, true].map((v, i) => <span key={i} className="bit" data-on={v} />)}
    </span>
  )
}
