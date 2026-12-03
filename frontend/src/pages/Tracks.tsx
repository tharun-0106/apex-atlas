import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import TrackMap from '../components/TrackMap'
import { ErrorPanel, PageIntro, Skeleton } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useTracks } from '../hooks/useTracks'
import { api } from '../services/api'
import type { TrackSummary } from '../types/api'
import { km } from '../utils/format'
import TrackDetail from './TrackDetail'

type Filter = 'season' | 'all'

export default function Tracks() {
  const { ref } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useTracks()
  const overview = useAsync(() => api.overview().catch(() => null), [])
  const [filter, setFilter] = useState<Filter>('season')
  const [query, setQuery] = useState('')

  const latestSeason = useMemo(() => Math.max(0, ...(data ?? []).flatMap((t) => t.seasons)), [data])
  const nextRef = overview.data?.next_race?.circuit_ref

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data ?? []).filter((t) => {
      if (filter === 'season' && !t.seasons.includes(latestSeason)) return false
      if (!q) return true
      return [t.name, t.locality, t.country].some((v) => v?.toLowerCase().includes(q))
    }).sort((x, y) => (x.locality ?? x.name).localeCompare(y.locality ?? y.name))
  }, [data, filter, query, latestSeason])

  const seasonCount = (data ?? []).filter((t) => t.seasons.includes(latestSeason)).length

  return (
    <>
      <PageIntro
        eyebrow="Circuit atlas"
        title={
          <>
            Every corner,
            <br />
            <span className="bg-gradient-to-r from-cyan via-[#8B5CFF] to-[#FF2E88] bg-clip-text text-transparent">
              mapped.
            </span>
          </>
        }
        aside={
          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex gap-1 rounded-full border border-line p-1">
              {(
                [
                  ['season', `${latestSeason || 'This'} season · ${seasonCount}`],
                  ['all', `All · ${data?.length ?? 0}`],
                ] as [Filter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  aria-pressed={filter === key}
                  className={`relative rounded-full px-4 py-1.5 font-mono text-xs uppercase tracking-wider ${
                    filter === key ? 'text-black' : 'text-muted hover:text-fg'
                  }`}
                >
                  {filter === key && <motion.span layoutId="track-filter" className="absolute inset-0 rounded-full bg-white" />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            <label className="relative block w-full lg:w-72">
              <span className="sr-only">Search circuits</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search circuit, city or country"
                className="w-full rounded-full border border-line bg-transparent px-4 py-2 text-sm placeholder:text-dim focus:border-white/30 focus:outline-none"
              />
            </label>
          </div>
        }
      >
        Real lap traces, rotated and analysed. Open a circuit to see each corner, which way it turns, and how much.
      </PageIntro>

      <section className="shell">
        {error && <ErrorPanel message={error} onRetry={reload} />}
        {loading && !data && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/3.6]" />
            ))}
          </div>
        )}
        {data && visible.length === 0 && <p className="py-16 text-center text-muted">No circuit matches “{query}”.</p>}
        <motion.ul layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence initial={false}>
            {visible.map((track, i) => (
              <TrackCard
                key={track.circuit_ref}
                track={track}
                index={i}
                isNext={track.circuit_ref === nextRef}
                onOpen={(from) => navigate(`/tracks/${track.circuit_ref}`, { state: { from } })}
              />
            ))}
          </AnimatePresence>
        </motion.ul>
      </section>

      <AnimatePresence>
        {ref && (
          <TrackDetail
            key="detail"
            circuitRef={ref}
            order={visible.map((t) => t.circuit_ref)}
            onClose={() => navigate('/tracks')}
            onGo={(r) => navigate(`/tracks/${r}`, { replace: true })}
          />
        )}
      </AnimatePresence>
    </>
  )
}

function TrackCard({
  track,
  index,
  isNext,
  onOpen,
}: {
  track: TrackSummary
  index: number
  isNext: boolean
  onOpen: (from: { top: number; left: number; right: number; bottom: number }) => void
}) {
  const [hover, setHover] = useState(false)
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45, delay: Math.min(index, 12) * 0.035 }}
    >
      <button
        type="button"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          onOpen({ top: r.top, left: r.left, right: r.right, bottom: r.bottom })
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        className="group relative flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-ink text-left transition duration-300 hover:border-white/20"
      >
        <div className="flex items-center justify-between px-5 pt-4 font-mono text-[11px] text-dim">
          <span>{String(index + 1).padStart(2, '0')}</span>
          {isNext ? (
            <span className="flex items-center gap-1.5 text-volt">
              <span className="h-1.5 w-1.5 animate-pulse2 rounded-full bg-volt" />
              NEXT RACE
            </span>
          ) : (
            <span>{track.direction === 'anticlockwise' ? '↺' : track.direction === 'clockwise' ? '↻' : ''}</span>
          )}
        </div>
        <div className="relative aspect-[4/3]">
          <div className="absolute inset-x-6 inset-y-4">
            <TrackMap
                track={track}
                variant="thumb"
                lit={hover}
                runner={hover}
                draw
                className="absolute inset-0 h-full w-full"
              />
          </div>
        </div>
        <div className="flex items-end justify-between gap-3 border-t border-line px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate font-display text-[15px] font-semibold uppercase tracking-wide">{track.locality}</h3>
            <p className="mt-1 truncate text-xs text-muted" title={track.name}>
              {track.name} · {track.country}
            </p>
          </div>
          <div className="shrink-0 text-right font-mono text-[11px] leading-5 text-muted">
            <div>{km(track.official_length_m ?? track.traced_length_m)} km</div>
            <div>{track.corner_count ? `${track.corner_count} turns` : '—'}</div>
          </div>
        </div>
      </button>
    </motion.li>
  )
}
