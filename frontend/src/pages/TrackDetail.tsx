import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import BackToTop from '../components/BackToTop'
import TrackMap from '../components/TrackMap'
import { ErrorPanel, Skeleton, TeamStripe } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useTrackIndex } from '../hooks/useTracks'
import { api } from '../services/api'
import type { CornerKind, TrackCorner, TrackDetail as Detail } from '../types/api'
import { cornerLabel, fullName, KIND_LABEL, km, metres, trackLining } from '../utils/format'
import { teamColor } from '../utils/teams'

interface Props {
  circuitRef: string
  order: string[]
  onClose: () => void
  onGo: (ref: string) => void
}

export default function TrackDetail({ circuitRef, order, onClose, onGo }: Props) {
  const { index } = useTrackIndex()
  const summary = index.get(circuitRef)
  const { data, error, reload } = useAsync(() => api.track(circuitRef), [circuitRef])
  // Grow out of the card that was clicked; a direct link just fades in
  const location = useLocation()
  const origin = useRef(clipFrom((location.state as { from?: Box } | null)?.from)).current
  const detail = data?.circuit_ref === circuitRef ? data : null
  const [pinned, setPinned] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const active = hovered ?? pinned
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setPinned(null)
    setHovered(null)
  }, [circuitRef])

  // Lock page scroll behind the overlay
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const corners = useMemo(
    () => [...(detail?.corners ?? [])].sort((x, y) => x.distance_m - y.distance_m),
    [detail],
  )

  const step = useCallback(
    (dir: 1 | -1) => {
      if (!corners.length) return
      const i = corners.findIndex((c) => cornerLabel(c) === pinned)
      const next = corners[(i + dir + corners.length) % corners.length]
      setPinned(cornerLabel(next))
    },
    [corners, pinned],
  )

  const pos = order.indexOf(circuitRef)
  const prevRef = pos > 0 ? order[pos - 1] : null
  const nextRef = pos >= 0 && pos < order.length - 1 ? order[pos + 1] : null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, step])

  const track = detail ?? summary
  const [a, b] = trackLining(circuitRef)
  const activeCorner = corners.find((c) => cornerLabel(c) === active) ?? null

  return (
    <motion.div
      ref={scroller}
      className="fixed inset-0 z-[70] overflow-y-auto bg-black"
      initial={origin ? { clipPath: origin, opacity: 1 } : { opacity: 0 }}
      animate={{ clipPath: FULL_CLIP, opacity: 1 }}
      exit={origin ? { clipPath: origin, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } } : { opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label={track?.name ?? 'Circuit'}
    >
      {/* Ambient colour from the circuit's lining */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.16]"
        style={{ background: `radial-gradient(60% 50% at 30% 45%, ${a}, transparent 70%), radial-gradient(40% 40% at 85% 80%, ${b}, transparent 70%)` }}
      />
      <div className="grid-bg pointer-events-none fixed inset-0" />

      <div className="relative mx-auto max-w-[1600px] px-5 pb-20 sm:px-8 lg:px-12">
        {/* Top bar */}
        <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-4 bg-gradient-to-b from-black via-black/80 to-transparent px-5 py-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
          <button type="button" onClick={onClose} className="btn-outline !px-4 !py-2" aria-label="Close circuit">
            <span aria-hidden>←</span> All tracks
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!prevRef}
              onClick={() => prevRef && onGo(prevRef)}
              className="btn-outline !px-3 !py-2 disabled:opacity-30"
              aria-label="Previous circuit"
            >
              ‹
            </button>
            <span className="num hidden w-16 text-center text-xs text-muted sm:block">
              {pos >= 0 ? `${pos + 1} / ${order.length}` : ''}
            </span>
            <button
              type="button"
              disabled={!nextRef}
              onClick={() => nextRef && onGo(nextRef)}
              className="btn-outline !px-3 !py-2 disabled:opacity-30"
              aria-label="Next circuit"
            >
              ›
            </button>
          </div>
        </div>

        {/* Title */}
        <motion.div
          key={`title-${circuitRef}`}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="pt-4"
        >
          <p className="eyebrow">
            {track?.locality} · {track?.country}
            {track?.first_grand_prix ? ` · First Grand Prix ${track.first_grand_prix}` : ''}
          </p>
          <h1 className="display mt-3 max-w-5xl text-[clamp(2.2rem,5.5vw,5rem)]">{track?.name ?? ' '}</h1>
        </motion.div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Map */}
          <div className="lg:col-span-8">
            <motion.div
              className="relative aspect-[4/3] w-full rounded-3xl"
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {track && (
                <TrackMap
                  key={circuitRef}
                  track={detail ?? { ...track, corners: [] }}
                  variant="detail"
                  draw
                  runner
                  lit
                  activeCorner={active}
                  onCornerEnter={(c) => setHovered(cornerLabel(c))}
                  onCornerLeave={() => setHovered(null)}
                  onCornerClick={(c) => setPinned((p) => (p === cornerLabel(c) ? null : cornerLabel(c)))}
                  className="absolute inset-0 h-full w-full p-2 sm:p-6"
                />
              )}
            </motion.div>
            <p className="mt-3 font-mono text-[11px] text-dim">
              {detail?.source === 'MultiViewer'
                ? `Lap trace ${detail.layout_year ?? ''} · start/finish marked in white · ${detail.corners.length ? 'hover or tap a corner, ← → to step through' : 'corner data not published for this layout'}`
                : detail?.source
                  ? 'Outline only: corner positions for this circuit have not been published yet'
                  : ''}
            </p>
          </div>

          {/* Side panel */}
          <aside className="flex flex-col gap-5 lg:col-span-4">
            {error && <ErrorPanel message={error} onRetry={reload} />}
            <FactGrid detail={detail} />
            {detail && detail.corners.length > 0 && (
              <>
                <CornerInspector corner={activeCorner} detail={detail} corners={corners} accent={a} />
                <CornerList
                  corners={corners}
                  active={active}
                  onHover={setHovered}
                  onPick={(l) => setPinned((p) => (p === l ? null : l))}
                />
              </>
            )}
            {!detail && !error && <Skeleton className="h-72" />}
          </aside>
        </div>

        {detail && <History detail={detail} />}
      </div>

      <BackToTop container={scroller} />
    </motion.div>
  )
}

const FULL_CLIP = 'inset(0px 0px 0px 0px round 0px)'

type Box = { top: number; left: number; right: number; bottom: number }

function clipFrom(rect?: Box | null): string | null {
  if (!rect) return null
  const right = Math.max(0, window.innerWidth - rect.right)
  const bottom = Math.max(0, window.innerHeight - rect.bottom)
  return `inset(${rect.top}px ${right}px ${bottom}px ${rect.left}px round 16px)`
}

function FactGrid({ detail }: { detail: Detail | null }) {
  const facts: [string, string, string?][] = detail
    ? [
        ['Length', `${km(detail.official_length_m ?? detail.traced_length_m)} km`, detail.official_length_m ? 'official' : 'traced'],
        ['Turns', detail.corner_count ? String(detail.corner_count) : '—'],
        ['Direction', detail.direction ? (detail.direction === 'clockwise' ? 'Clockwise' : 'Anti-clockwise') : '—'],
        [
          'Longest run',
          detail.longest_run ? metres(detail.longest_run.length_m) : '—',
          detail.longest_run ? `T${detail.longest_run.from_corner} → T${detail.longest_run.to_corner}` : undefined,
        ],
        ['Seasons here', String(detail.seasons.length), detail.seasons.length ? `${detail.seasons[0]}–${detail.seasons[detail.seasons.length - 1]}` : undefined],
        ['Grands Prix', detail.database === 'up' ? String(detail.races.length) : '—', detail.database === 'up' ? 'in synced data' : 'needs database'],
      ]
    : []
  return (
    <div className="card grid grid-cols-2 gap-px overflow-hidden bg-line p-0 sm:grid-cols-3 lg:grid-cols-2">
      {facts.map(([label, value, hint]) => (
        <div key={label} className="bg-ink p-4">
          <div className="eyebrow !text-[10px]">{label}</div>
          <div className="num mt-2 text-xl font-semibold">{value}</div>
          {hint && <div className="mt-1 font-mono text-[10px] text-dim">{hint}</div>}
        </div>
      ))}
    </div>
  )
}

const KIND_ORDER: CornerKind[] = ['hairpin', 'tight', 'medium', 'fast', 'kink']

function CornerInspector({
  corner,
  detail,
  corners,
  accent,
}: {
  corner: TrackCorner | null
  detail: Detail
  corners: TrackCorner[]
  accent: string
}) {
  if (!corner) {
    const counts = KIND_ORDER.map((k) => [k, corners.filter((c) => c.kind === k).length] as const)
    const max = Math.max(...counts.map(([, n]) => n), 1)
    const lefts = corners.filter((c) => c.turn === 'left').length
    return (
      <div className="card p-5">
        <div className="eyebrow">Corner mix</div>
        <div className="mt-4 flex items-baseline gap-3">
          <span className="num text-3xl font-semibold">{corners.length - lefts}</span>
          <span className="text-sm text-muted">right</span>
          <span className="num ml-3 text-3xl font-semibold">{lefts}</span>
          <span className="text-sm text-muted">left</span>
        </div>
        <div className="mt-5 space-y-2">
          {counts.map(([kind, n]) => (
            <div key={kind} className="flex items-center gap-3 text-xs">
              <span className="w-16 text-muted">{KIND_LABEL[kind]}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: accent }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(n / max) * 100}%` }}
                  transition={{ duration: 0.8, delay: 0.3 }}
                />
              </div>
              <span className="num w-5 text-right text-fg">{n}</span>
            </div>
          ))}
        </div>
        <p className="mt-5 text-xs leading-relaxed text-dim">
          Classified by how far the track changes direction through each corner, measured on the lap trace.
        </p>
      </div>
    )
  }

  const i = corners.indexOf(corner)
  const next = corners[(i + 1) % corners.length]
  const prev = corners[(i - 1 + corners.length) % corners.length]
  const linkedNext = corner.gap_to_next_m <= 110 && next.turn !== corner.turn
  const linkedPrev = prev.gap_to_next_m <= 110 && prev.turn !== corner.turn
  const lapShare = detail.traced_length_m ? Math.round((corner.distance_m / detail.traced_length_m) * 100) : null

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={cornerLabel(corner)}
        className="card relative overflow-hidden p-5"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="pointer-events-none absolute -right-6 -top-10 font-display text-[10rem] font-black leading-none text-white/[0.04]">
          {cornerLabel(corner)}
        </div>
        <div className="eyebrow">Turn</div>
        <div className="mt-1 flex items-end gap-4">
          <span className="display text-6xl">{cornerLabel(corner)}</span>
          <span className="mb-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] uppercase text-black" style={{ background: accent }}>
            {corner.turn === 'left' ? '↰ Left' : '↱ Right'} · {KIND_LABEL[corner.kind]}
          </span>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-dim">Direction change</dt>
            <dd className="num mt-1 text-xl">≈ {corner.angle_deg}°</dd>
          </div>
          <div>
            <dt className="text-xs text-dim">From the line</dt>
            <dd className="num mt-1 text-xl">
              {metres(corner.distance_m)}
              {lapShare !== null && <span className="ml-1.5 text-xs text-dim">{lapShare}%</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-dim">To T{cornerLabel(next)}</dt>
            <dd className="num mt-1 text-xl">{metres(corner.gap_to_next_m)}</dd>
          </div>
          <div>
            <dt className="text-xs text-dim">From T{cornerLabel(prev)}</dt>
            <dd className="num mt-1 text-xl">{metres(prev.gap_to_next_m)}</dd>
          </div>
        </dl>
        {(linkedNext || linkedPrev) && (
          <p className="mt-4 rounded-xl bg-white/5 px-3 py-2 text-xs text-muted">
            Part of a {linkedPrev ? `T${cornerLabel(prev)}–T${cornerLabel(corner)}` : `T${cornerLabel(corner)}–T${cornerLabel(next)}`}{' '}
            direction switch: a chicane or esses.
          </p>
        )}
        {detail.longest_run && cornerLabel(corner) === detail.longest_run.from_corner && (
          <p className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-xs text-muted">
            Exit onto the longest run of the lap: {metres(detail.longest_run.length_m)} to T{detail.longest_run.to_corner}.
          </p>
        )}
      </motion.div>
    </AnimatePresence>
  )
}

function CornerList({
  corners,
  active,
  onHover,
  onPick,
}: {
  corners: TrackCorner[]
  active: string | null
  onHover: (label: string | null) => void
  onPick: (label: string) => void
}) {
  return (
    <div className="card p-2">
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 lg:grid-cols-3">
        {corners.map((c) => {
          const label = cornerLabel(c)
          const on = label === active
          return (
            <button
              key={label}
              type="button"
              onMouseEnter={() => onHover(label)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(label)}
              onBlur={() => onHover(null)}
              onClick={() => onPick(label)}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                on ? 'bg-white text-black' : 'hover:bg-white/5'
              }`}
            >
              <span className="num text-sm font-semibold">T{label}</span>
              <span className={`font-mono text-[10px] uppercase ${on ? 'text-black/60' : 'text-dim'}`}>
                {c.turn === 'left' ? 'L' : 'R'} · {KIND_LABEL[c.kind].slice(0, 4)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function History({ detail }: { detail: Detail }) {
  if (detail.database === 'down') {
    return (
      <section className="mt-14">
        <div className="card p-6 text-sm text-muted">
          Race winners and records for this circuit appear once the database is running and synced.
        </div>
        <Credits detail={detail} />
      </section>
    )
  }
  const winners = detail.races.filter((r) => r.winner)
  return (
    <section className="mt-16 space-y-12">
      {detail.records.length > 0 && (
        <div>
          <h2 className="eyebrow">Circuit records · synced seasons</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {detail.records.map((r) => (
              <div key={r.label} className="card relative overflow-hidden p-5">
                <div
                  className="absolute inset-x-0 top-0 h-px"
                  style={{ background: `linear-gradient(90deg, ${teamColor(r.team?.constructor_ref)}, transparent)` }}
                />
                <div className="text-xs text-muted">{r.label}</div>
                <div className="num mt-2 text-3xl font-semibold">{r.value}</div>
                <div className="mt-3 text-sm">
                  {r.driver ? (
                    <Link to={`/drivers/${r.driver.driver_ref}`} className="hover:text-cyan">
                      {fullName(r.driver)}
                    </Link>
                  ) : (
                    r.team?.name
                  )}
                </div>
                <div className="mt-0.5 text-xs text-dim">
                  {[r.driver ? r.team?.name : null, r.season_year].filter(Boolean).join(' · ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {winners.length > 0 && (
        <div>
          <h2 className="eyebrow">Winners here</h2>
          <div className="mt-4 flex gap-3 overflow-x-auto pb-3 no-scrollbar">
            {winners.map((r) => (
              <div key={r.race_id} className="card w-56 shrink-0 p-4">
                <div className="flex items-center justify-between font-mono text-xs text-muted">
                  <span>{r.season_year}</span>
                  <span>R{r.round}</span>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <TeamStripe team={r.winner!.team.constructor_ref} className="h-10" />
                  <div className="min-w-0">
                    <Link
                      to={`/drivers/${r.winner!.driver.driver_ref}`}
                      className="display block truncate text-lg hover:text-cyan"
                    >
                      {r.winner!.driver.code ?? r.winner!.driver.surname}
                    </Link>
                    <div className="truncate text-xs text-muted">{r.winner!.team.name}</div>
                  </div>
                </div>
                {r.fastest_lap_time && (
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 font-mono text-[11px] text-dim">
                    <span>Fastest lap</span>
                    <span className="text-fg">
                      {r.fastest_lap_time} {r.fastest_lap_driver?.code}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <Credits detail={detail} />
    </section>
  )
}

function Credits({ detail }: { detail: Detail }) {
  return <p className="mt-10 font-mono text-[10px] leading-relaxed text-dim">{detail.attribution.join(' · ')}</p>
}
