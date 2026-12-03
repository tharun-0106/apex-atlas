import { motion } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorPanel, PageIntro, SeasonSelect, Skeleton } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { SeasonDriver } from '../types/api'
import { ordinal, pts } from '../utils/format'
import { teamColor } from '../utils/teams'

export default function Drivers() {
  const [params, setParams] = useSearchParams()
  const year = params.get('year') ? Number(params.get('year')) : null
  const { data, error, reload } = useAsync(() => api.seasonDrivers(year), [year])
  const seasons = useAsync(() => api.seasons(), [])
  const season = year ?? seasons.data?.[0] ?? null

  return (
    <>
      <PageIntro
        eyebrow={season ? `${season} grid` : 'The grid'}
        title="Drivers"
        aside={<SeasonSelect value={season} onChange={(y) => setParams({ year: String(y) }, { replace: true })} />}
      >
        Everyone who started a Grand Prix that season, in championship order.
      </PageIntro>

      <section className="shell">
        {error && <ErrorPanel message={error} onRetry={reload} />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {!data && !error && Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-64" />)}
          {data?.map((d, i) => <DriverCard key={d.driver.driver_ref} d={d} index={i} season={season} />)}
        </div>
      </section>
    </>
  )
}

function DriverCard({ d, index, season }: { d: SeasonDriver; index: number; season: number | null }) {
  const color = teamColor(d.team.constructor_ref)
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 16) * 0.03 }}
    >
      <Link
        to={`/drivers/${d.driver.driver_ref}${season ? `?year=${season}` : ''}`}
        className="group relative flex h-64 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-ink p-5 transition duration-300 hover:-translate-y-1 hover:border-white/25"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30 transition duration-500 group-hover:opacity-60"
          style={{ background: `radial-gradient(90% 70% at 100% 0%, ${color}55, transparent 60%)` }}
        />
        <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} />
        <span
          className="display pointer-events-none absolute -right-2 top-2 text-[7.5rem] leading-none text-transparent transition duration-500 group-hover:scale-105"
          style={{ WebkitTextStroke: `1.5px ${color}88` }}
        >
          {d.driver.permanent_number ?? ''}
        </span>

        <div className="relative flex items-center gap-2 font-mono text-[11px] text-muted">
          <span className="text-fg">{d.position ? ordinal(d.position) : '—'}</span>
          <span className="text-dim">·</span>
          <span className="truncate">{d.team.name}</span>
        </div>

        <div className="relative">
          <div className="text-sm text-muted">{d.driver.forename}</div>
          <div className="display mt-1 truncate text-3xl">{d.driver.surname}</div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 font-mono text-[11px]">
            <span>
              <span className="block text-base text-fg">{pts(d.points)}</span>
              <span className="text-dim">PTS</span>
            </span>
            <span>
              <span className="block text-base text-fg">{d.wins}</span>
              <span className="text-dim">WINS</span>
            </span>
            <span>
              <span className="block text-base text-fg">{d.podiums}</span>
              <span className="text-dim">PODIUMS</span>
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}
