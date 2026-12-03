import { motion } from 'framer-motion'
import { ReactNode, useEffect, useState } from 'react'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import { teamColor } from '../utils/teams'

export function PageIntro({
  eyebrow,
  title,
  children,
  aside,
}: {
  eyebrow: string
  title: ReactNode
  children?: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="shell relative pb-10 pt-32 sm:pt-36">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="animate-fade-up">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display mt-4 text-[clamp(2.6rem,7vw,6rem)]">{title}</h1>
          {children && <div className="mt-5 max-w-2xl text-base text-muted sm:text-lg">{children}</div>}
        </div>
        {aside && <div className="animate-fade-up [animation-delay:120ms]">{aside}</div>}
      </div>
    </header>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-2xl ${className}`} />
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const dbDown = /database/i.test(message)
  const apiDown = /reach/i.test(message)
  return (
    <div className="card flex flex-col items-start gap-4 p-8">
      <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-apex">
        <span className="h-2 w-2 animate-pulse2 rounded-full bg-apex" />
        {dbDown || apiDown ? 'Pit lane closed' : 'Something went wrong'}
      </span>
      <p className="text-lg">{message}</p>
      {apiDown && (
        <p className="max-w-xl text-sm text-muted">
          Start the backend with{' '}
          <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-fg">uv run uvicorn app.main:app</code>.
        </p>
      )}
      {dbDown && (
        <p className="max-w-xl text-sm text-muted">
          Season data lives in PostgreSQL. Start it, then run{' '}
          <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-fg">uv run python -m app.cli sync</code>.
          Circuit maps work without it.
        </p>
      )}
      {onRetry && (
        <button type="button" className="btn-outline" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function SeasonSelect({ value, onChange }: { value: number | null; onChange: (year: number) => void }) {
  const { data } = useAsync(() => api.seasons(), [])
  if (!data || data.length < 2) return null
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-line p-1 no-scrollbar">
      {data.map((year) => {
        const on = year === value
        return (
          <button
            key={year}
            type="button"
            onClick={() => onChange(year)}
            className={`relative shrink-0 rounded-full px-3.5 py-1.5 font-mono text-xs transition ${
              on ? 'text-black' : 'text-muted hover:text-fg'
            }`}
            aria-pressed={on}
          >
            {on && <motion.span layoutId="season-pill" className="absolute inset-0 rounded-full bg-white" />}
            <span className="relative">{year}</span>
          </button>
        )
      })}
    </div>
  )
}

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 }
}

export function Countdown({ to, size = 'lg' }: { to: Date; size?: 'lg' | 'sm' }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const diff = to.getTime() - now
  if (diff <= 0) {
    return (
      <span className="inline-flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-volt">
        <span className="h-2 w-2 animate-pulse2 rounded-full bg-volt" /> Lights out
      </span>
    )
  }
  const p = parts(diff)
  const cells: [string, number][] = [
    ['days', p.d],
    ['hrs', p.h],
    ['min', p.m],
    ['sec', p.s],
  ]
  return (
    <div className="flex items-end gap-3 sm:gap-5" aria-label={`${p.d} days ${p.h} hours ${p.m} minutes to go`}>
      {cells.map(([label, v], i) => (
        <div key={label} className="flex items-end gap-3 sm:gap-5">
          <div>
            <div className={`num font-semibold leading-none ${size === 'lg' ? 'text-4xl sm:text-6xl' : 'text-2xl'}`}>
              {String(v).padStart(2, '0')}
            </div>
            <div className="mt-2 font-mono text-[10px] uppercase tracking-widest2 text-dim">{label}</div>
          </div>
          {i < cells.length - 1 && (
            <span className={`num pb-5 text-dim ${size === 'lg' ? 'text-3xl sm:text-5xl' : 'text-xl'}`}>:</span>
          )}
        </div>
      ))}
    </div>
  )
}

export function TeamStripe({ team, className = 'h-8' }: { team: string; className?: string }) {
  return <span className={`inline-block w-1 shrink-0 rounded-full ${className}`} style={{ background: teamColor(team) }} />
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="eyebrow">{label}</span>
      <span className="num text-2xl font-semibold leading-none text-fg sm:text-3xl">{value}</span>
      {hint && <span className="text-xs text-dim">{hint}</span>}
    </div>
  )
}

export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  )
}
