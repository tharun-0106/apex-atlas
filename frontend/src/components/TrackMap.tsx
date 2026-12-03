import { motion } from 'framer-motion'
import { useId, useMemo } from 'react'
import type { TrackCorner, TrackDetail, TrackSummary } from '../types/api'
import { cornerLabel, trackLining } from '../utils/format'

type Track = Pick<TrackSummary, 'circuit_ref' | 'path' | 'width' | 'height' | 'traced_length_m'> &
  Partial<Pick<TrackDetail, 'corners' | 'start'>>

interface TrackMapProps {
  track: Track
  /** thumb: grid cards; hero: large, no labels; detail: corners + interaction */
  variant?: 'thumb' | 'hero' | 'detail'
  /** Draw the outline in on mount */
  draw?: boolean
  /** A light lapping the circuit */
  runner?: boolean
  /** Brighter glow (hover state on cards) */
  lit?: boolean
  activeCorner?: string | null
  onCornerEnter?: (corner: TrackCorner) => void
  onCornerLeave?: () => void
  onCornerClick?: (corner: TrackCorner) => void
  className?: string
}

const WIDTHS = {
  thumb: { glow: 30, lining: 15, core: 8 },
  hero: { glow: 26, lining: 17, core: 9 },
  detail: { glow: 22, lining: 16, core: 9 },
}

/**
 * A circuit drawn as a black ribbon edged in neon: the coloured "lining"
 * stroke sits under a slightly narrower black core, so only its edges show.
 * Path coordinates come from real lap traces (see backend track_layouts).
 */
export default function TrackMap({
  track,
  variant = 'thumb',
  draw = false,
  runner = false,
  lit = false,
  activeCorner = null,
  onCornerEnter,
  onCornerLeave,
  onCornerClick,
  className = '',
}: TrackMapProps) {
  const uid = useId().replace(/:/g, '')
  const [a, b] = trackLining(track.circuit_ref)
  const w = WIDTHS[variant]
  const width = track.width ?? 1000
  const height = track.height ?? 1000

  // Corners as fractions of the lap, for highlighting a stretch of track
  const active = useMemo(() => {
    if (!activeCorner || !track.corners || !track.traced_length_m) return null
    const c = track.corners.find((k) => cornerLabel(k) === activeCorner)
    if (!c) return null
    const f = (c.distance_m / track.traced_length_m) * 1000
    return { corner: c, from: f - 14, len: 28 }
  }, [activeCorner, track.corners, track.traced_length_m])

  if (!track.path) {
    return (
      <div className={`flex items-center justify-center text-xs text-dim ${className}`}>Layout not published</div>
    )
  }

  const drawProps = draw
    ? {
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
        transition: { duration: variant === 'thumb' ? 1.1 : 2.2, ease: [0.65, 0, 0.35, 1] },
      }
    : {}

  const start = track.start
  const startLine = start
    ? (() => {
        const rad = ((start.heading + 90) * Math.PI) / 180
        const r = w.lining * 0.85
        return {
          x1: start.x - Math.cos(rad) * r,
          y1: start.y - Math.sin(rad) * r,
          x2: start.x + Math.cos(rad) * r,
          y2: start.y + Math.sin(rad) * r,
        }
      })()
    : null

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible ${className}`}
      role="img"
      aria-label="Circuit map"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={`lin-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={a} />
          <stop offset="100%" stopColor={b} />
        </linearGradient>
        <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={variant === 'thumb' ? 10 : 12} />
        </filter>
        <filter id={`soft-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      {/* Halo */}
      <motion.path
        d={track.path}
        fill="none"
        stroke={`url(#lin-${uid})`}
        strokeWidth={w.glow}
        strokeLinejoin="round"
        filter={`url(#glow-${uid})`}
        animate={{ opacity: lit ? (variant === 'thumb' ? 0.75 : 0.55) : variant === 'thumb' ? 0.32 : 0.45 }}
        transition={{ duration: 0.4 }}
      />
      {/* Neon lining */}
      <motion.path
        d={track.path}
        fill="none"
        stroke={`url(#lin-${uid})`}
        strokeWidth={w.lining}
        strokeLinejoin="round"
        strokeLinecap="round"
        {...drawProps}
      />
      {/* Black tarmac */}
      <motion.path
        d={track.path}
        fill="none"
        stroke="#000"
        strokeWidth={w.core}
        strokeLinejoin="round"
        strokeLinecap="round"
        {...drawProps}
      />

      {/* Highlighted stretch around the active corner */}
      {active && (
        <>
          <path
            d={track.path}
            pathLength={1000}
            fill="none"
            stroke="#fff"
            strokeWidth={w.glow * 0.9}
            strokeDasharray={`${active.len} 2000`}
            strokeDashoffset={-active.from}
            filter={`url(#soft-${uid})`}
            opacity={0.55}
          />
          <path
            d={track.path}
            pathLength={1000}
            fill="none"
            stroke="#fff"
            strokeWidth={w.core * 0.55}
            strokeLinecap="round"
            strokeDasharray={`${active.len} 2000`}
            strokeDashoffset={-active.from}
          />
        </>
      )}

      {/* Lap runner: a short bright dash chasing round the lap */}
      {runner && (
        <g style={{ ['--lap-time' as string]: variant === 'thumb' ? '4.5s' : '9s' }}>
          <path
            d={track.path}
            pathLength={1000}
            fill="none"
            stroke="#fff"
            strokeWidth={w.lining * 1.3}
            strokeLinecap="round"
            strokeDasharray="10 990"
            className="lap-runner"
            filter={`url(#soft-${uid})`}
          />
          <path
            d={track.path}
            pathLength={1000}
            fill="none"
            stroke="#fff"
            strokeWidth={w.core * 0.5}
            strokeLinecap="round"
            strokeDasharray="6 994"
            className="lap-runner"
          />
        </g>
      )}

      {/* Start / finish */}
      {startLine && variant !== 'thumb' && (
        <g>
          <line {...startLine} stroke="#fff" strokeWidth={4} strokeLinecap="round" />
          <circle cx={start!.x} cy={start!.y} r={3} fill="#000" />
        </g>
      )}

      {/* Corners */}
      {variant === 'detail' &&
        track.corners?.map((c) => {
          const label = cornerLabel(c)
          const isActive = label === activeCorner
          return (
            <g
              key={label}
              className="cursor-pointer"
              onMouseEnter={() => onCornerEnter?.(c)}
              onMouseLeave={() => onCornerLeave?.()}
              onClick={() => onCornerClick?.(c)}
            >
              <line
                x1={c.x}
                y1={c.y}
                x2={c.lx}
                y2={c.ly}
                stroke={isActive ? '#fff' : 'rgba(255,255,255,0.25)'}
                strokeWidth={1.5}
              />
              <circle cx={c.x} cy={c.y} r={isActive ? 5 : 3} fill={isActive ? '#fff' : a} />
              <circle
                cx={c.lx}
                cy={c.ly}
                r={isActive ? 17 : 13}
                fill={isActive ? '#fff' : '#000'}
                stroke={isActive ? '#fff' : 'rgba(255,255,255,0.35)'}
                strokeWidth={1.5}
                style={{ transition: 'r 0.2s, fill 0.2s' }}
              />
              <text
                x={c.lx}
                y={c.ly}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={label.length > 2 ? 10 : 12}
                fontWeight={700}
                fontFamily="JetBrains Mono Variable, monospace"
                fill={isActive ? '#000' : '#fff'}
                style={{ pointerEvents: 'none' }}
              >
                {label}
              </text>
              {/* Generous invisible hit area */}
              <circle cx={c.lx} cy={c.ly} r={22} fill="transparent" />
            </g>
          )
        })}
    </svg>
  )
}
