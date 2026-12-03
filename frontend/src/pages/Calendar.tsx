import { motion } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import TrackMap from '../components/TrackMap'
import { Countdown, ErrorPanel, PageIntro, SeasonSelect, Skeleton } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useTrackIndex } from '../hooks/useTracks'
import { api } from '../services/api'
import type { CalendarRace, TrackSummary } from '../types/api'
import { raceStart, weekendRange } from '../utils/format'
import { teamColor } from '../utils/teams'

export default function Calendar() {
  const [params, setParams] = useSearchParams()
  const year = params.get('year') ? Number(params.get('year')) : null
  const { data, error, reload } = useAsync(() => api.calendar(year), [year])
  const { index } = useTrackIndex()
  const season = data?.[0]?.season_year ?? year
  const done = data?.filter((r) => r.status === 'completed').length ?? 0

  return (
    <>
      <PageIntro
        eyebrow={season ? `${season} season` : 'Season'}
        title="Calendar"
        aside={<SeasonSelect value={season} onChange={(y) => setParams({ year: String(y) }, { replace: true })} />}
      >
        {data ? `${data.length} rounds, ${done} run so far.` : 'Every round of the season.'} Pick one to open its circuit.
      </PageIntro>

      <section className="shell">
        {error && <ErrorPanel message={error} onRetry={reload} />}

        {data && data.length > 0 && (
          <div className="mb-10 flex gap-1" aria-hidden>
            {data.map((r) => (
              <motion.div
                key={r.race_id}
                className={`h-1.5 flex-1 rounded-full ${
                  r.status === 'completed' ? 'bg-white/70' : r.status === 'next' ? 'bg-volt' : 'bg-white/10'
                }`}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: r.round * 0.02 }}
                title={`R${r.round} ${r.name}`}
              />
            ))}
          </div>
        )}

        {!data && !error && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.map((race, i) => (
            <RaceCard key={race.race_id} race={race} track={index.get(race.circuit_ref)} index={i} />
          ))}
        </div>
      </section>
    </>
  )
}

function RaceCard({ race, track, index }: { race: CalendarRace; track?: TrackSummary; index: number }) {
  const next = race.status === 'next'
  const done = race.status === 'completed'
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 15) * 0.03 }}
      className={next ? 'sm:col-span-2' : ''}
    >
      <Link
        to={`/tracks/${race.circuit_ref}`}
        className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-ink p-5 transition hover:border-white/25 ${
          next ? 'border-volt/50 shadow-[0_0_60px_-20px_rgba(198,255,61,0.5)]' : 'border-line'
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-dim">
              Round {String(race.round).padStart(2, '0')} · {weekendRange(race.date)}
            </div>
            <h3 className={`mt-2 font-display font-semibold uppercase leading-tight ${next ? 'text-2xl sm:text-3xl' : 'text-base'}`}>
              {race.name.replace(' Grand Prix', ' GP')}
            </h3>
            <p className="mt-1 text-xs text-muted">
              {race.locality}, {race.country}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {next && <span className="chip border-volt/40 text-volt">Next</span>}
            {race.has_sprint && <span className="chip !py-0.5">Sprint</span>}
          </div>
        </div>

        <div className={`flex flex-1 items-center gap-6 ${next ? 'mt-4 flex-col sm:flex-row' : 'mt-2'}`}>
          <div className={`relative ${next ? 'aspect-[4/3] w-full sm:w-1/2' : 'aspect-[16/9] w-full'} ${done ? 'opacity-60 transition group-hover:opacity-100' : ''}`}>
            {track && <TrackMap track={track} variant="thumb" runner={next} lit={next} className="absolute inset-0 h-full w-full" />}
          </div>
          {next && (
            <div className="w-full sm:w-1/2">
              <div className="eyebrow mb-4">Lights out in</div>
              <Countdown to={raceStart(race.date, race.time)} size="sm" />
            </div>
          )}
        </div>

        <div className="mt-4 border-t border-line pt-3">
          {done && race.podium.length > 0 ? (
            <div className="flex items-center gap-4">
              {race.podium.map((p) => (
                <span key={p.position} className="flex items-center gap-1.5 font-mono text-xs">
                  <span className="text-dim">{p.position}</span>
                  <span className="h-3 w-0.5 rounded-full" style={{ background: teamColor(p.team.constructor_ref) }} />
                  <span className={p.position === 1 ? 'font-semibold text-fg' : 'text-muted'}>
                    {p.driver.code ?? p.driver.surname.slice(0, 3).toUpperCase()}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <span className="font-mono text-xs text-dim">
              {done ? 'Results pending sync' : next ? 'Race weekend ahead' : daysUntil(race.date)}
            </span>
          )}
        </div>
      </Link>
    </motion.div>
  )
}

function daysUntil(date: string) {
  const days = Math.ceil((new Date(`${date}T12:00:00Z`).getTime() - Date.now()) / 86400000)
  return days > 0 ? `In ${days} days` : 'Upcoming'
}
