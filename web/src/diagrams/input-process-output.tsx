// A vertical flow: Input → Process → Output, each with one example. Labels come from the lesson:
// [input, input example, process, process example, output, output example].
export default function InputProcessOutput({ labels, title }: { labels: string[]; title: string }) {
  const boxes = [0, 1, 2].map((i) => ({ y: 10 + i * 115, name: labels[i * 2], example: labels[i * 2 + 1] }))
  return (
    <svg viewBox="0 0 300 330" role="img" aria-label={title}>
      {boxes.map((b, i) => (
        <g key={i}>
          <rect className={i === 1 ? 'dg-box-accent' : 'dg-box'} x="20" y={b.y} width="260" height="80" rx="8" />
          <text className="dg-text" x="150" y={b.y + 35} textAnchor="middle" fontWeight="650">{b.name}</text>
          <text className="dg-text-muted" x="150" y={b.y + 60} textAnchor="middle">{b.example}</text>
          {i < 2 && (
            <>
              <line className="dg-line" x1="150" y1={b.y + 82} x2="150" y2={b.y + 105} />
              <path className="dg-arrow" d={`M142 ${b.y + 103} L158 ${b.y + 103} L150 ${b.y + 113} Z`} />
            </>
          )}
        </g>
      ))}
    </svg>
  )
}
