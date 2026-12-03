import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import TrackMap from '../components/TrackMap'
import { Countdown, Reveal, Skeleton, TeamStripe } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useTrackIndex } from '../hooks/useTracks'
import { api } from '../services/api'
import type { CalendarRace, Overview, StandingRow, TrackSummary } from '../types/api'
import { fullName, km, pts, raceStart, trackLining, weekendRange } from '../utils/format'
import { teamColor } from '../utils/teams'

const FEATURED = 'monaco'

export default function Home() {
  const overview = useAsync(() => api.overview(), [])
  const tracks = useTrackIndex()
  const ov = overview.data
  const next = ov?.next_race ?? null
  const heroTrack = tracks.index.get(next?.circuit_ref ?? '') ?? tracks.index.get(FEATURED) ?? null

  return (
    <>
      <Hero overview={ov} race={next} track={heroTrack} loading={overview.loading && tracks.loading} />
      {ov?.last_race && <LastRaceTicker race={ov.last_race} />}
      <Destinations overview={ov} tracks={tracks.data ?? []} />
      {ov && ov.drivers.length > 0 && <Championship overview={ov} />}
      {ov?.last_race && ov.last_race.podium.length === 3 && <Podium race={ov.last_race} />}
    </>
  )
}

function Hero({
  overview,
  race,
  track,
  loading,
}: {
  overview: Overview | null
  race: CalendarRace | null
  track: TrackSummary | null
  loading: boolean
}) {
  const [a, b] = trackLining(track?.circuit_ref ?? FEATURED)
  const words = (race?.name ?? 'Every circuit, every corner').split(' ')
  const finale = race && overview && race.round === overview.total_races

  return (
    <section className="noise relative flex min-h-[100svh] items-center overflow-hidden pb-16 pt-28">
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          background: `radial-gradient(45% 55% at 72% 50%, ${a}55, transparent 70%), radial-gradient(35% 45% at 90% 85%, ${b}44, transparent 70%)`,
        }}
      />
      <div className="grid-bg pointer-events-none absolute inset-0" />

      <div className="shell relative grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6 xl:col-span-5">
          <motion.p
            className="eyebrow flex items-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            {race ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse2 rounded-full bg-volt" />
                {finale ? 'Season finale' : 'Next race'} · Round {race.round}
                {overview ? ` of ${overview.total_races}` : ''} · {weekendRange(race.date)}
              </>
            ) : (
              'Apex Atlas · Formula 1, mapped'
            )}
          </motion.p>

          <h1 className="display mt-6 text-[clamp(2.8rem,7.4vw,6.6rem)]">
            {words.map((w, i) => (
              <span key={i} className="block overflow-hidden">
                <motion.span
                  className="block"
                  initial={{ y: '105%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.9, delay: 0.15 + i * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  {w}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
            {race ? (
              <>
                <p className="mt-6 text-lg text-muted">
                  {race.circuit_name} · {race.locality}, {race.country}
                  {race.has_sprint && <span className="chip ml-3 !py-0.5 text-volt">Sprint</span>}
                </p>
                <div className="mt-10">
                  <Countdown to={raceStart(race.date, race.time)} />
                </div>
              </>
            ) : (
              <p className="mt-6 max-w-md text-lg text-muted">
                Real lap traces of every Grand Prix circuit since 2017, with each corner analysed. Plus the
                championship, calendar and drivers.
              </p>
            )}
            <div className="mt-10 flex flex-wrap gap-3">
              {track && (
                <Link to={`/tracks/${track.circuit_ref}`} className="btn-light">
                  {race ? 'Open the circuit' : `Open ${track.locality ?? 'a circuit'}`} <span aria-hidden>→</span>
                </Link>
              )}
              <Link to={race ? '/calendar' : '/tracks'} className="btn-outline">
                {race ? 'Season calendar' : 'All circuits'}
              </Link>
            </div>
          </motion.div>
        </div>

        <div className="relative lg:col-span-6 xl:col-span-7">
          {track ? (
            <Link to={`/tracks/${track.circuit_ref}`} aria-label={`Open ${track.name}`} className="block">
              <div className="relative mx-auto aspect-[4/3] w-full max-w-[820px]">
                <TrackMap track={track} variant="hero" draw runner lit className="absolute inset-0 h-full w-full" />
              </div>
              <div className="mt-2 flex justify-center gap-6 font-mono text-[11px] uppercase tracking-wider text-dim">
                <span>{km(track.official_length_m ?? track.traced_length_m)} km</span>
                <span>{track.corner_count || '—'} turns</span>
                <span>{track.direction ?? ''}</span>
              </div>
            </Link>
          ) : (
            loading && <Skeleton className="mx-auto aspect-[4/3] w-full max-w-[820px] !rounded-[40px] opacity-40" />
          )}
        </div>
      </div>

      <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-dim sm:flex">
        <span className="font-mono text-[10px] uppercase tracking-widest2">Scroll</span>
        <motion.span
          className="block h-8 w-px bg-gradient-to-b from-white/50 to-transparent"
          animate={{ scaleY: [0.3, 1, 0.3], originY: 0 }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </div>
    </section>
  )
}

function LastRaceTicker({ race }: { race: CalendarRace }) {
  const item = (
    <span className="flex shrink-0 items-center gap-8 pr-8">
      <span className="text-dim">LAST RACE</span>
      <span>{race.name.toUpperCase()}</span>
      {race.podium.map((p) => (
        <span key={p.position} className="flex items-center gap-2">
          <span className="text-dim">P{p.position}</span>
          <span className="h-3 w-1 rounded-full" style={{ background: teamColor(p.team.constructor_ref) }} />
          {p.driver.code ?? p.driver.surname.toUpperCase()}
        </span>
      ))}
      <span className="text-dim">✦</span>
    </span>
  )
  return (
    <div className="overflow-hidden border-y border-line bg-ink py-3 font-mono text-xs tracking-wider">
      <motion.div
        className="flex w-max"
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 40, ease: 'linear', repeat: Infinity }}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <span key={i}>{item}</span>
        ))}
      </motion.div>
    </div>
  )
}

function Destinations({ overview, tracks }: { overview: Overview | null; tracks: TrackSummary[] }) {
  const leader = overview?.drivers[0]
  const second = overview?.drivers[1]
  const collage = ['monaco', 'spa', 'suzuka', 'silverstone']
    .map((r) => tracks.find((t) => t.circuit_ref === r))
    .filter((t): t is TrackSummary => Boolean(t))

  return (
    <section className="shell mt-24">
      <Reveal>
        <p className="eyebrow">Where to</p>
      </Reveal>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Reveal className="lg:col-span-2">
          <Link
            to="/tracks"
            className="group relative flex h-full min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl border border-line bg-ink p-7 transition hover:border-white/20"
          >
            <div className="grid grid-cols-4 gap-4 opacity-80 transition duration-500 group-hover:opacity-100">
              {collage.map((t) => (
                <div key={t.circuit_ref} className="aspect-square">
                  <TrackMap track={t} variant="thumb" runner className="h-full w-full" />
                </div>
              ))}
            </div>
            <div className="mt-8 flex items-end justify-between gap-6">
              <div>
                <h2 className="display text-4xl sm:text-5xl">Tracks</h2>
                <p className="mt-3 max-w-md text-muted">
                  {tracks.length || 'Every'} circuits from real lap traces. Every corner numbered, measured and
                  classified.
                </p>
              </div>
              <Arrow />
            </div>
          </Link>
        </Reveal>

        <Reveal delay={0.08}>
          <Link
            to="/standings"
            className="group relative flex h-full min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl border border-line bg-ink p-7 transition hover:border-white/20"
          >
            {leader ? (
              <div>
                <p className="eyebrow">Championship leader</p>
                <div className="mt-5 flex items-center gap-3">
                  <TeamStripe team={leader.team.constructor_ref} className="h-12" />
                  <div>
                    <div className="display text-3xl">{leader.driver?.surname}</div>
                    <div className="text-sm text-muted">{leader.team.name}</div>
                  </div>
                </div>
                <div className="mt-6 flex items-baseline gap-3">
                  <span className="num text-5xl font-semibold">{pts(leader.points)}</span>
                  <span className="text-sm text-muted">pts</span>
                  {second && (
                    <span className="num ml-auto text-sm text-volt">+{pts(leader.points - second.points)}</span>
                  )}
                </div>
              </div>
            ) : (
              <p className="eyebrow">Drivers · Constructors</p>
            )}
            <div className="mt-8 flex items-end justify-between">
              <h2 className="display text-[clamp(2rem,3.2vw,3rem)]">Standings</h2>
              <Arrow />
            </div>
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full opacity-20 blur-3xl transition group-hover:opacity-40"
              style={{ background: teamColor(leader?.team.constructor_ref) }}
            />
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

function Arrow() {
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line text-lg transition duration-300 group-hover:translate-x-1 group-hover:border-white group-hover:bg-white group-hover:text-black">
      →
    </span>
  )
}

function Championship({ overview }: { overview: Overview }) {
  return (
    <section className="shell mt-24">
      <Reveal className="flex items-end justify-between">
        <div>
          <p className="eyebrow">{overview.season_year} championship</p>
          <h2 className="display mt-3 text-4xl sm:text-5xl">The order</h2>
        </div>
        <Link to="/standings" className="btn-outline hidden sm:inline-flex">
          Full standings →
        </Link>
      </Reveal>
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Reveal>
          <BarTable title="Drivers" rows={overview.drivers.slice(0, 6)} />
        </Reveal>
        <Reveal delay={0.08}>
          <BarTable title="Constructors" rows={overview.constructors.slice(0, 6)} />
        </Reveal>
      </div>
    </section>
  )
}

function BarTable({ title, rows }: { title: string; rows: StandingRow[] }) {
  const max = Math.max(...rows.map((r) => r.points), 1)
  return (
    <div className="card p-6">
      <div className="eyebrow">{title}</div>
      <ol className="mt-5 space-y-3">
        {rows.map((r, i) => {
          const color = teamColor(r.team.constructor_ref)
          const name = r.driver ? fullName(r.driver) : r.team.name
          return (
            <li key={r.driver?.driver_ref ?? r.team.constructor_ref} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-3">
              <span className="num text-sm text-dim">{r.position}</span>
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-sm">
                  {r.driver ? (
                    <Link to={`/drivers/${r.driver.driver_ref}`} className="truncate hover:text-cyan">
                      {name}
                    </Link>
                  ) : (
                    <span className="truncate">{name}</span>
                  )}
                  {r.driver && <span className="truncate text-xs text-dim">{r.team.name}</span>}
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: color, boxShadow: `0 0 12px ${color}` }}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${(r.points / max) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1, delay: i * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                </div>
              </div>
              <span className="num w-14 text-right text-sm font-semibold">{pts(r.points)}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Podium({ race }: { race: CalendarRace }) {
  const order = [race.podium[1], race.podium[0], race.podium[2]]
  const heights = ['h-40', 'h-56', 'h-32']
  return (
    <section className="shell mt-24">
      <Reveal>
        <p className="eyebrow">
          Last race · Round {race.round} · {race.name}
        </p>
        <h2 className="display mt-3 text-4xl sm:text-5xl">The podium</h2>
      </Reveal>
      <div className="mt-10 grid grid-cols-3 items-end gap-3 sm:gap-5">
        {order.map((p, i) => {
          const color = teamColor(p.team.constructor_ref)
          return (
            <Reveal key={p.position} delay={[0.15, 0, 0.3][i]}>
              <Link to={`/drivers/${p.driver.driver_ref}`} className="group block">
                <div className="mb-4 text-center">
                  <div className="display text-2xl transition group-hover:text-cyan sm:text-4xl">
                    {p.driver.code ?? p.driver.surname}
                  </div>
                  <div className="mt-1 truncate text-xs text-muted sm:text-sm">{fullName(p.driver)}</div>
                  <div className="num mt-1 text-[11px] text-dim">{p.time_text ?? ''}</div>
                </div>
                <div
                  className={`relative ${heights[i]} overflow-hidden rounded-t-2xl border border-b-0 border-line`}
                  style={{ background: `linear-gradient(180deg, ${color}33, transparent 80%)` }}
                >
                  <div className="absolute inset-x-0 top-0 h-0.5" style={{ background: color, boxShadow: `0 0 20px ${color}` }} />
                  <div className="display absolute inset-x-0 top-4 text-center text-5xl text-white/80 sm:text-7xl">
                    {p.position}
                  </div>
                  <div className="absolute inset-x-0 bottom-3 truncate px-2 text-center text-[11px] text-muted">{p.team.name}</div>
                </div>
              </Link>
            </Reveal>
          )
        })}
      </div>
      <div className="hairline" />
    </section>
  )
}
