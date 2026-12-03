import { motion } from 'framer-motion'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ErrorPanel, Reveal, Skeleton, Stat } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { DriverProfile as Profile, DriverRaceLine } from '../types/api'
import { ordinal, pts } from '../utils/format'
import { teamColor } from '../utils/teams'

export default function DriverProfile() {
  const { ref = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const year = params.get('year') ? Number(params.get('year')) : null
  const { data, error, reload } = useAsync(() => api.driver(ref, year), [ref, year])
  const p = data?.driver.driver_ref === ref ? data : null

  if (error) {
    return (
      <div className="shell pt-32">
        <ErrorPanel message={error} onRetry={reload} />
      </div>
    )
  }
  if (!p) {
    return (
      <div className="shell space-y-6 pt-32">
        <Skeleton className="h-64" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  const latest = p.seasons[0]
  const color = teamColor((p.races[p.races.length - 1]?.team ?? latest?.team)?.constructor_ref)
  const age = p.date_of_birth
    ? Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / (365.25 * 86400000))
    : null

  return (
    <>
      <header className="noise relative overflow-hidden pb-14 pt-32">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{ background: `radial-gradient(50% 70% at 85% 30%, ${color}66, transparent 70%)` }}
        />
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <motion.span
          className="display pointer-events-none absolute -right-4 top-16 text-[clamp(12rem,30vw,26rem)] leading-none text-transparent"
          style={{ WebkitTextStroke: `2px ${color}` }}
          initial={{ opacity: 0, x: 60 }}
          animate={{ opacity: 0.5, x: 0 }}
          transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {p.driver.permanent_number ?? ''}
        </motion.span>

        <div className="shell relative">
          <Link to="/drivers" className="eyebrow hover:text-fg">
            ← Drivers
          </Link>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <p className="mt-8 text-xl text-muted sm:text-2xl">{p.driver.forename}</p>
            <h1 className="display text-[clamp(3rem,10vw,8.5rem)]">{p.driver.surname}</h1>
            <div className="mt-6 flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-wider text-muted">
              {latest && (
                <span className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                  {latest.team.name}
                </span>
              )}
              {p.driver.code && <span className="rounded-full border border-line px-3 py-1.5">{p.driver.code}</span>}
              {p.driver.nationality && <span className="rounded-full border border-line px-3 py-1.5">{p.driver.nationality}</span>}
              {age !== null && <span className="rounded-full border border-line px-3 py-1.5">Age {age}</span>}
            </div>
          </motion.div>
        </div>
      </header>

      <section className="shell">
        <div className="card grid grid-cols-2 gap-6 p-6 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Seasons" value={p.totals.seasons} />
          <Stat label="Starts" value={p.totals.starts} />
          <Stat label="Wins" value={p.totals.wins} />
          <Stat label="Podiums" value={p.totals.podiums} />
          <Stat label="Points" value={pts(p.totals.points)} />
          <Stat label="Titles" value={p.totals.titles} />
        </div>
        <p className="mt-3 font-mono text-[11px] text-dim">Totals cover the seasons synced into Apex Atlas.</p>
      </section>

      <SeasonBars profile={p} selected={p.season_year} onSelect={(y) => setParams({ year: String(y) }, { replace: true })} />
      {p.season_year && <RaceChart races={p.races} season={p.season_year} />}
    </>
  )
}

function SeasonBars({ profile, selected, onSelect }: { profile: Profile; selected: number | null; onSelect: (y: number) => void }) {
  const max = Math.max(...profile.seasons.map((s) => s.points), 1)
  return (
    <section className="shell mt-16">
      <Reveal>
        <h2 className="eyebrow">Season by season</h2>
      </Reveal>
      <div className="mt-5 space-y-2">
        {profile.seasons.map((s, i) => {
          const color = teamColor(s.team.constructor_ref)
          const on = s.season_year === selected
          return (
            <button
              key={s.season_year}
              type="button"
              onClick={() => onSelect(s.season_year)}
              className={`grid w-full grid-cols-[3.5rem_1fr_auto] items-center gap-4 rounded-xl px-3 py-2.5 text-left transition sm:grid-cols-[3.5rem_10rem_1fr_auto] ${
                on ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
              }`}
            >
              <span className={`num text-sm ${on ? 'text-fg' : 'text-muted'}`}>{s.season_year}</span>
              <span className="hidden truncate text-sm text-muted sm:block">{s.team.name}</span>
              <div className="h-2 overflow-hidden rounded-full bg-white/5">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: color, boxShadow: on ? `0 0 14px ${color}` : undefined }}
                  initial={{ width: 0 }}
                  whileInView={{ width: `${(s.points / max) * 100}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.9, delay: i * 0.04 }}
                />
              </div>
              <span className="num w-36 text-right text-xs text-muted">
                <span className="text-sm text-fg">{pts(s.points)}</span> pts · {s.position ? ordinal(s.position) : '—'}
                {s.wins ? ` · ${s.wins}W` : ''}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** Grid slot to finishing position for every round: green when places were gained. */
function RaceChart({ races, season }: { races: DriverRaceLine[]; season: number }) {
  const W = 1000
  const H = 300
  const P = { l: 34, r: 12, t: 16, b: 30 }
  const maxPos = Math.max(20, ...races.map((r) => r.position ?? 0), ...races.map((r) => r.grid ?? 0))
  const x = (i: number) => P.l + (races.length <= 1 ? (W - P.l - P.r) / 2 : (i / (races.length - 1)) * (W - P.l - P.r))
  const y = (pos: number) => P.t + ((pos - 1) / (maxPos - 1)) * (H - P.t - P.b)
  const finished = (r: DriverRaceLine) => (r.position_text ?? '').match(/^\d+$/) !== null

  return (
    <section className="shell mt-16">
      <Reveal className="flex items-end justify-between">
        <div>
          <h2 className="eyebrow">{season} · race by race</h2>
          <p className="mt-2 text-sm text-muted">
            Grid slot <span className="text-dim">○</span> to finish <span className="text-fg">●</span>. Hollow red: did not finish.
          </p>
        </div>
      </Reveal>
      <div className="card mt-5 overflow-x-auto p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px]" role="img" aria-label={`${season} results`}>
          {[1, 5, 10, 15, 20].filter((p) => p <= maxPos).map((p) => (
            <g key={p}>
              <line x1={P.l} x2={W - P.r} y1={y(p)} y2={y(p)} stroke="rgba(255,255,255,0.06)" />
              <text x={P.l - 10} y={y(p)} textAnchor="end" dominantBaseline="central" className="fill-dim font-mono text-[11px]">
                P{p}
              </text>
            </g>
          ))}
          {races.map((r, i) => {
            const fin = finished(r)
            const end = r.position ?? maxPos
            const gained = r.grid && r.grid > 0 && fin ? r.grid - end : 0
            const color = gained > 0 ? '#C6FF3D' : gained < 0 ? '#FF2E3B' : 'rgba(255,255,255,0.35)'
            return (
              <g key={r.round}>
                <title>
                  {`R${r.round} ${r.race_name}: ${fin ? `P${r.position}` : r.status ?? r.position_text}${r.grid ? ` from P${r.grid}` : ''}, ${pts(r.points + r.sprint_points)} pts`}
                </title>
                {r.grid && r.grid > 0 ? (
                  <>
                    <line x1={x(i)} x2={x(i)} y1={y(r.grid)} y2={y(end)} stroke={color} strokeWidth={2} opacity={0.6} />
                    <circle cx={x(i)} cy={y(r.grid)} r={4} fill="#000" stroke="rgba(255,255,255,0.45)" strokeWidth={1.5} />
                  </>
                ) : null}
                <motion.circle
                  cx={x(i)}
                  cy={y(end)}
                  r={r.position === 1 ? 8 : 6}
                  fill={fin ? (r.position === 1 ? '#C6FF3D' : '#fff') : '#000'}
                  stroke={fin ? 'none' : '#FF2E3B'}
                  strokeWidth={2}
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.03 }}
                />
                <text x={x(i)} y={H - 8} textAnchor="middle" className="fill-dim font-mono text-[11px]">
                  {r.round}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <div className="card mt-4 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-wider text-dim">
              <th className="w-12 py-3 pl-5 font-normal">Rd</th>
              <th className="py-3 font-normal">Grand Prix</th>
              <th className="hidden py-3 font-normal sm:table-cell">Team</th>
              <th className="py-3 text-right font-normal">Grid</th>
              <th className="py-3 text-right font-normal">Result</th>
              <th className="py-3 pr-5 text-right font-normal">Pts</th>
            </tr>
          </thead>
          <tbody>
            {races.map((r) => (
              <tr key={r.round} className="border-b border-line/60 last:border-0 hover:bg-white/[0.03]">
                <td className="num py-3 pl-5 text-dim">{r.round}</td>
                <td className="py-3">
                  <Link to={`/tracks/${r.circuit_ref}`} className="hover:text-cyan">
                    {r.race_name.replace(' Grand Prix', ' GP')}
                  </Link>
                </td>
                <td className="hidden py-3 text-muted sm:table-cell">{r.team.name}</td>
                <td className="num py-3 text-right text-muted">{r.grid || 'PL'}</td>
                <td className="num py-3 text-right">
                  {finished(r) ? (
                    <span className={r.position === 1 ? 'text-volt' : ''}>P{r.position}</span>
                  ) : (
                    <span className="text-apex" title={r.status ?? ''}>
                      {r.position_text === 'R' ? 'DNF' : r.position_text}
                    </span>
                  )}
                </td>
                <td className="num py-3 pr-5 text-right">
                  {pts(r.points + r.sprint_points)}
                  {r.sprint_points > 0 && <span className="ml-1 text-[10px] text-dim">({pts(r.sprint_points)}S)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
