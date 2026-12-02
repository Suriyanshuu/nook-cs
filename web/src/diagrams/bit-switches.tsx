// A row of switches, one per bit. Labels come from the lesson: [bit, bit, ..., word for off, word for on].
// Each bit label must be "0" or "1"; the switch is drawn off for 0 and on for 1.
export default function BitSwitches({ labels, title }: { labels: string[]; title: string }) {
  const bits = labels.slice(0, -2)
  const [offWord, onWord] = labels.slice(-2)
  const w = 300 / bits.length
  return (
    <svg viewBox="0 0 300 200" role="img" aria-label={title}>
      {bits.map((bit, i) => {
        const on = bit === '1'
        const cx = w * i + w / 2
        return (
          <g key={i}>
            <rect className="dg-box" x={cx - 28} y="10" width="56" height="100" rx="8" />
            <rect className={on ? 'dg-on' : 'dg-box-accent'} x={cx - 20} y={on ? 18 : 62} width="40" height="40" rx="6" />
            <text className="dg-text-muted" x={cx} y="138" textAnchor="middle">{on ? onWord : offWord}</text>
            <text className="dg-text" x={cx} y="180" textAnchor="middle" fontWeight="650" fontSize="28">{bit}</text>
          </g>
        )
      })}
    </svg>
  )
}
