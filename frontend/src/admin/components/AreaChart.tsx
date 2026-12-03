import { useId } from 'react'
import { fmtNum, niceAxis } from '../utils'

export interface AreaPoint {
  /** YYYY-MM-DD */
  date: string
  count: number
}

const W = 640
const H = 220
const PAD = { top: 12, right: 14, bottom: 30, left: 40 }

/** "2026-11-27" -> "Nov 27" (parsed as a calendar day, not as UTC midnight) */
function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Smooth line through the points (Catmull-Rom converted to cubic Béziers), never overshooting below the axis. */
function smoothPath(pts: { x: number; y: number }[], floor: number): string {
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`
  let d = `M${pts[0].x},${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1y = Math.min(p1.y + (p2.y - p0.y) / 6, floor)
    const c2y = Math.min(p2.y - (p3.y - p1.y) / 6, floor)
    d += ` C${p1.x + (p2.x - p0.x) / 6},${c1y} ${p2.x - (p3.x - p1.x) / 6},${c2y} ${p2.x},${p2.y}`
  }
  return d
}

/** Area chart of daily counts with a highlighted last point. Plain SVG, scales with its container. */
export function AreaChart({ data, label }: { data: AreaPoint[]; label: string }) {
  const gid = useId()
  if (data.length === 0) return null
  const { step, top } = niceAxis(Math.max(...data.map((d) => d.count)))
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW)
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH
  const floor = y(0)
  const pts = data.map((d, i) => ({ x: x(i), y: y(d.count) }))
  const line = smoothPath(pts, floor)
  const area = `${line} L${pts[pts.length - 1].x},${floor} L${pts[0].x},${floor} Z`
  const last = pts[pts.length - 1]
  // at most ~8 date labels: every day for a week, every 5th day (and the last one) for a month
  const every = data.length <= 8 ? 1 : Math.ceil(data.length / 7)
  const showLabel = (i: number) => i === data.length - 1 || (i % every === 0 && data.length - 1 - i >= every / 2)

  return (
    <figure className="adm-area">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5b57f5" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#5b57f5" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(k * step)} y2={y(k * step)} className="adm-area-grid" />
            <text x={PAD.left - 10} y={y(k * step)} className="adm-area-tick" textAnchor="end" dominantBaseline="middle">{fmtNum(k * step)}</text>
          </g>
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} className="adm-area-line" />
        {data.map((d, i) => (
          <g key={d.date}>
            {showLabel(i) && <text x={x(i)} y={H - 8} className="adm-area-tick" textAnchor="middle">{dayLabel(d.date)}</text>}
            {/* invisible hover target with a native tooltip */}
            <rect x={x(i) - innerW / data.length / 2} y={PAD.top} width={innerW / data.length} height={innerH} fill="transparent">
              <title>{`${dayLabel(d.date)}: ${fmtNum(d.count)}`}</title>
            </rect>
          </g>
        ))}
        <circle cx={last.x} cy={last.y} r="5" className="adm-area-dot" />
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map((d) => <tr key={d.date}><th scope="row">{dayLabel(d.date)}</th><td>{d.count}</td></tr>)}</tbody>
      </table>
    </figure>
  )
}
