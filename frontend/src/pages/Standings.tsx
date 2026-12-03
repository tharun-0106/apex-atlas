import { motion } from 'framer-motion'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ProgressionChart from '../components/ProgressionChart'
import { ErrorPanel, PageIntro, SeasonSelect, Skeleton } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { StandingRow } from '../types/api'
import { fullName, pts } from '../utils/format'
import { teamColor } from '../utils/teams'

type Mode = 'drivers' | 'constructors'

export default function Standings() {
  const [params, setParams] = useSearchParams()
  const year = params.get('year') ? Number(params.get('year')) : null
  const mode: Mode = params.get('view') === 'constructors' ? 'constructors' : 'drivers'
  const [focus, setFocus] = useState<string | null>(null)

  const standings = useAsync(() => api.standings(year), [year])
  const progression = useAsync(() => api.progression(year), [year])
  const season = progression.data?.season_year ?? year

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
  }

  const rows = standings.data?.[mode] ?? []
  const keyOf = (r: StandingRow) => (mode === 'drivers' ? r.driver?.driver_ref : r.team.constructor_ref) ?? ''

  return (
    <>
      <PageIntro
        eyebrow={season ? `${season} season` : 'Championship'}
        title="Standings"
        aside={<SeasonSelect value={season} onChange={(y) => set('year', String(y))} />}
      >
        Points after every round, Grand Prix and sprint combined. Hover a line or a name to follow one{' '}
        {mode === 'drivers' ? 'driver' : 'team'}.
      </PageIntro>

      <section className="shell space-y-6">
        <div className="flex gap-1 rounded-full border border-line p-1 sm:w-max">
          {(['drivers', 'constructors'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setFocus(null)
                set('view', m)
              }}
              aria-pressed={mode === m}
              className={`relative flex-1 rounded-full px-5 py-2 text-sm font-medium capitalize ${
                mode === m ? 'text-black' : 'text-muted hover:text-fg'
              }`}
            >
              {mode === m && <motion.span layoutId="standings-tab" className="absolute inset-0 rounded-full bg-white" />}
              <span className="relative">{m}</span>
            </button>
          ))}
        </div>

        {(standings.error || progression.error) && (
          <ErrorPanel
            message={(standings.error || progression.error)!}
            onRetry={() => {
              standings.reload()
              progression.reload()
            }}
          />
        )}

        <div className="card p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between">
            <span className="eyebrow">Points progression · top 10</span>
            {progression.data && (
              <span className="font-mono text-[11px] text-dim">
                {progression.data.rounds.length} rounds · dashed = second car
              </span>
            )}
          </div>
          {progression.data ? (
            <ProgressionChart data={progression.data} mode={mode} focus={focus} onFocus={setFocus} />
          ) : (
            !progression.error && <Skeleton className="h-[440px]" />
          )}
        </div>

        <div className="card overflow-hidden">
          {!standings.data && !standings.error && <Skeleton className="h-96 !rounded-none" />}
          {rows.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-wider text-dim">
                  <th className="w-14 py-3 pl-5 font-normal">Pos</th>
                  <th className="py-3 font-normal">{mode === 'drivers' ? 'Driver' : 'Team'}</th>
                  {mode === 'drivers' && <th className="hidden py-3 font-normal md:table-cell">Team</th>}
                  <th className="py-3 text-right font-normal">Wins</th>
                  <th className="hidden py-3 text-right font-normal sm:table-cell">Gap</th>
                  <th className="py-3 pr-5 text-right font-normal">Pts</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const k = keyOf(r)
                  const color = teamColor(r.team.constructor_ref)
                  const leader = rows[0].points
                  const share = leader ? r.points / leader : 0
                  return (
                    <motion.tr
                      key={`${mode}-${k}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: focus && focus !== k ? 0.35 : 1 }}
                      transition={{ delay: Math.min(i, 20) * 0.02 }}
                      onMouseEnter={() => setFocus(k)}
                      onMouseLeave={() => setFocus(null)}
                      className="relative border-b border-line/60 last:border-0 hover:bg-white/[0.03]"
                    >
                      <td className="num py-3.5 pl-5 text-muted">{r.position}</td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="h-6 w-1 rounded-full" style={{ background: color }} />
                          {r.driver ? (
                            <Link to={`/drivers/${r.driver.driver_ref}`} className="font-medium hover:text-cyan">
                              {fullName(r.driver)}
                              <span className="ml-2 font-mono text-xs text-dim">{r.driver.code}</span>
                            </Link>
                          ) : (
                            <span className="font-medium">{r.team.name}</span>
                          )}
                        </div>
                      </td>
                      {mode === 'drivers' && <td className="hidden py-3.5 text-muted md:table-cell">{r.team.name}</td>}
                      <td className="num py-3.5 text-right">{r.wins || <span className="text-dim">0</span>}</td>
                      <td className="num hidden py-3.5 text-right text-dim sm:table-cell">
                        {i === 0 ? '—' : `−${pts(leader - r.points)}`}
                      </td>
                      <td className="py-3.5 pr-5 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <div className="hidden h-1 w-24 overflow-hidden rounded-full bg-white/5 lg:block">
                            <div className="h-full rounded-full" style={{ width: `${share * 100}%`, background: color }} />
                          </div>
                          <span className="num w-12 font-semibold">{pts(r.points)}</span>
                        </div>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  )
}
