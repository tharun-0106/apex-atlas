import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Progression, ProgressionSeries } from '../types/api'
import { pts } from '../utils/format'
import { teamColor } from '../utils/teams'

const H = 440
const PAD = { top: 20, right: 64, bottom: 34, left: 44 }

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

function niceStep(max: number) {
  const raw = max / 5
  const mag = 10 ** Math.floor(Math.log10(raw || 1))
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
}

interface Props {
  data: Progression
  mode: 'drivers' | 'constructors'
  focus: string | null
  onFocus: (key: string | null) => void
  limit?: number
}

export default function ProgressionChart({ data, mode, focus, onFocus, limit = 10 }: Props) {
  const [wrapRef, width] = useWidth<HTMLDivElement>()
  const [hoverRound, setHoverRound] = useState<number | null>(null)
  const all = mode === 'drivers' ? data.drivers : data.constructors
  const series = all.slice(0, limit)
  const n = data.rounds.length

  // Second driver of a team gets a dashed line
  const dashed = useMemo(() => {
    const seen = new Set<string>()
    const out = new Set<string>()
    for (const s of series) {
      if (mode === 'drivers' && seen.has(s.team.constructor_ref)) out.add(s.key)
      seen.add(s.team.constructor_ref)
    }
    return out
  }, [series, mode])

  if (!n || !series.length) {
    return <div className="flex h-60 items-center justify-center text-sm text-muted">No completed rounds yet.</div>
  }

  const innerW = Math.max(0, width - PAD.left - PAD.right)
  const innerH = H - PAD.top - PAD.bottom
  const max = Math.max(...series.map((s) => s.points[n - 1] ?? 0), 1)
  const step = niceStep(max)
  const top = Math.ceil(max / step) * step
  const x = (i: number) => PAD.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW)
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)

  const line = (s: ProgressionSeries) => s.points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')

  // End labels, nudged apart so they never overlap
  const labels = series
    .map((s) => ({ s, y: y(s.points[n - 1] ?? 0) }))
    .sort((a, b) => a.y - b.y)
  for (let i = 1; i < labels.length; i++) {
    if (labels[i].y - labels[i - 1].y < 13) labels[i].y = labels[i - 1].y + 13
  }

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - rect.left - PAD.left
    const i = n === 1 ? 0 : Math.round((px / innerW) * (n - 1))
    setHoverRound(Math.max(0, Math.min(n - 1, i)))
  }

  const tooltip =
    hoverRound !== null
      ? [...series].sort((a, b) => (b.points[hoverRound] ?? 0) - (a.points[hoverRound] ?? 0))
      : []
  const tipLeft = hoverRound !== null && x(hoverRound) > width * 0.6

  return (
    <div ref={wrapRef} className="relative w-full select-none">
      {width > 0 && (
        <svg
          width={width}
          height={H}
          onMouseMove={onMove}
          onMouseLeave={() => setHoverRound(null)}
          role="img"
          aria-label={`Cumulative ${mode} points by round`}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" />
              <text x={PAD.left - 10} y={y(t)} textAnchor="end" dominantBaseline="central" className="fill-dim font-mono text-[10px]">
                {t}
              </text>
            </g>
          ))}
          {data.rounds.map((r, i) =>
            n <= 12 || i % 2 === 0 || i === n - 1 ? (
              <text key={r.round} x={x(i)} y={H - 12} textAnchor="middle" className="fill-dim font-mono text-[10px]">
                {r.round}
              </text>
            ) : null,
          )}

          {hoverRound !== null && (
            <line x1={x(hoverRound)} x2={x(hoverRound)} y1={PAD.top} y2={PAD.top + innerH} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 4" />
          )}

          {/* Lines sweep in left to right; a clip keeps the dash patterns intact */}
          <defs>
            <clipPath id={`reveal-${mode}-${data.season_year}`}>
              <motion.rect
                key={`${mode}-${data.season_year}`}
                x={0}
                y={0}
                height={H}
                initial={{ width: 0 }}
                animate={{ width }}
                transition={{ duration: 1.6, ease: [0.4, 0, 0.2, 1] }}
              />
            </clipPath>
          </defs>
          <g clipPath={`url(#reveal-${mode}-${data.season_year})`}>
            {series.map((s) => {
              const color = teamColor(s.team.constructor_ref)
              const dim = focus !== null && focus !== s.key
              return (
                <motion.path
                  key={`${mode}-${s.key}`}
                  d={line(s)}
                  fill="none"
                  stroke={color}
                  strokeWidth={focus === s.key ? 3.5 : 2}
                  strokeDasharray={dashed.has(s.key) ? '7 5' : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  animate={{ opacity: dim ? 0.12 : 1 }}
                  transition={{ duration: 0.2 }}
                  style={{ filter: focus === s.key ? `drop-shadow(0 0 6px ${color})` : undefined }}
                  onMouseEnter={() => onFocus(s.key)}
                  onMouseLeave={() => onFocus(null)}
                />
              )
            })}
          </g>

          {hoverRound !== null &&
            series.map((s) => (
              <circle
                key={s.key}
                cx={x(hoverRound)}
                cy={y(s.points[hoverRound] ?? 0)}
                r={focus === s.key ? 5 : 3}
                fill={teamColor(s.team.constructor_ref)}
                stroke="#000"
                strokeWidth={1.5}
                opacity={focus !== null && focus !== s.key ? 0.2 : 1}
              />
            ))}

          {labels.map(({ s, y: ly }) => (
            <text
              key={s.key}
              x={width - PAD.right + 8}
              y={ly}
              dominantBaseline="central"
              className="cursor-pointer font-mono text-[10px] font-semibold"
              fill={teamColor(s.team.constructor_ref)}
              opacity={focus !== null && focus !== s.key ? 0.25 : 1}
              onMouseEnter={() => onFocus(s.key)}
              onMouseLeave={() => onFocus(null)}
            >
              {mode === 'drivers' ? s.code ?? s.label.split(' ').pop() : s.label.slice(0, 10)}
            </text>
          ))}
        </svg>
      )}

      {hoverRound !== null && (
        <div
          className="pointer-events-none absolute top-4 z-10 w-56 rounded-xl border border-line bg-black/90 p-3 text-xs shadow-2xl backdrop-blur"
          style={tipLeft ? { right: width - x(hoverRound) + 12 } : { left: x(hoverRound) + 12 }}
        >
          <div className="mb-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
            <span>Round {data.rounds[hoverRound].round}</span>
            {data.rounds[hoverRound].has_sprint && <span className="text-volt">+ sprint</span>}
          </div>
          <div className="mb-2 truncate text-fg">{data.rounds[hoverRound].name}</div>
          {tooltip.map((s) => (
            <div key={s.key} className={`flex items-center justify-between py-0.5 ${focus === s.key ? 'text-fg' : 'text-muted'}`}>
              <span className="flex items-center gap-2 truncate">
                <span className="h-2 w-2 rounded-full" style={{ background: teamColor(s.team.constructor_ref) }} />
                {mode === 'drivers' ? s.code ?? s.label : s.label}
              </span>
              <span className="num text-fg">{pts(s.points[hoverRound] ?? 0)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
