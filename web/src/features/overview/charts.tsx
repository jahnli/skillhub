import { Fragment } from 'react'

export type ChartRow = { key: string; label: string; value: number }
const palette = ['#4e83ed', '#61c4bd', '#799de5', '#a58ad7', '#ecc16d', '#79bb90', '#a7b1c1']

export function Bars({ rows, title }: { rows: ChartRow[]; title: string }) {
  const unit = Math.max(1, Math.ceil(rows.reduce((max, row) => Math.max(max, row.value), 0) / 4))
  const height = Math.max(160, rows.length * 27 + 28)
  return (
    <svg
      className="ov-plot"
      style={{ minHeight: height }}
      viewBox={`0 0 486 ${height}`}
      role="img"
      aria-label={title}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <path d={`M${108 + i * 83} 4v${height - 28}`} className="ov-gridline" />
          <text x={108 + i * 83} y={height - 4} textAnchor="middle">
            {(i * unit).toLocaleString()}
          </text>
        </g>
      ))}
      {rows.map((r, i) => {
        const y = ((height - 28) * (i + 0.5)) / rows.length
        const width = (r.value / unit) * 83
        return (
          <g key={r.key}>
            <title>
              {r.label} · {r.value.toLocaleString()}
            </title>
            <text x="99" y={y + 5} textAnchor="end">
              {r.label.length > 12 ? `${r.label.slice(0, 11)}…` : r.label}
            </text>
            <rect x="108" y={y - 7} rx="3" width={width} height="15" fill="#5387e9" />
            <text x={114 + width} y={y + 5}>
              {r.value.toLocaleString()}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function Donut({ rows, title }: { rows: ChartRow[]; title: string }) {
  const total = rows.reduce((sum, r) => sum + r.value, 0)
  let offset = 0
  return (
    <div className="ov-donut" role="group" aria-label={title}>
      <svg viewBox="0 0 200 200" role="img" aria-label={title}>
        {rows.map((r, i) => {
          const part = (100 * r.value) / total
          const start = offset
          offset += part
          return (
            r.value > 0 && (
              <circle
                key={r.key}
                cx="100"
                cy="100"
                r="64"
                fill="none"
                strokeWidth="34"
                stroke={palette[i % palette.length]}
                pathLength="100"
                strokeDasharray={`${part} ${100 - part}`}
                strokeDashoffset={-start}
                transform="rotate(-90 100 100)"
              >
                <title>
                  {r.label} · {r.value}
                </title>
              </circle>
            )
          )
        })}
      </svg>
      <ul>
        {rows.map((r, i) => (
          <li key={r.key}>
            <i style={{ background: palette[i % palette.length] }} />
            <span>{r.label}</span>
            <b>{((100 * r.value) / total).toFixed(1)}%</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Trend({ days, title }: { days: { day: string; value: number }[]; title: string }) {
  const max = Math.max(1, ...days.map((r) => r.value))
  const x = (i: number) => 48 + (387 * i) / Math.max(1, days.length - 1)
  const y = (v: number) => 155 - (125 * v) / max
  const labelCount = Math.min(days.length, 6)
  const labelIndices = new Set(Array.from({ length: labelCount }, (_, i) =>
    Math.round(i * (days.length - 1) / Math.max(1, labelCount - 1)),
  ))
  const ticks = [...new Set([0, Math.round(max / 2), max])]
  return (
    <svg className="ov-plot" viewBox="0 0 475 185" role="img" aria-label={title}>
      {ticks.map((v) => (
        <g key={v}>
          <path d={`M45 ${y(v)}h399`} className="ov-gridline" />
          <text x="36" y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <polyline
        points={days.map((r, i) => `${x(i)},${y(r.value)}`).join(' ')}
        fill="none"
        stroke="#4e83ed"
        strokeWidth="2.5"
      />
      {days.map((r, i) => (
        <Fragment key={r.day}>
          <circle cx={x(i)} cy={y(r.value)} r={days.length > 60 ? 1.5 : 3} fill="#4e83ed">
            <title>
              {r.day} · {r.value}
            </title>
          </circle>
          {labelIndices.has(i) && (
            <text x={x(i)} y="177" textAnchor="middle">
              {r.day.slice(5)}
            </text>
          )}
        </Fragment>
      ))}
    </svg>
  )
}
