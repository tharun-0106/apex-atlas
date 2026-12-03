/** Shapes returned by the Apex Atlas API (backend/app/schemas). */

export interface HealthResponse {
  status: 'ok' | 'degraded'
  service: string
  version: string
  environment: string
  database: 'up' | 'down'
}

export interface DriverRef {
  driver_ref: string
  code: string | null
  forename: string
  surname: string
  permanent_number: number | null
  nationality: string | null
}

export interface TeamRef {
  constructor_ref: string
  name: string
}

export interface PodiumEntry {
  position: number
  driver: DriverRef
  team: TeamRef
  time_text: string | null
  points: number
}

// ---- tracks

export type CornerKind = 'hairpin' | 'tight' | 'medium' | 'fast' | 'kink'

export interface TrackCorner {
  number: number
  letter: string | null
  x: number
  y: number
  lx: number
  ly: number
  distance_m: number
  turn: 'left' | 'right'
  angle_deg: number
  kind: CornerKind
  gap_to_next_m: number
}

export interface TrackSummary {
  circuit_ref: string
  name: string
  locality: string | null
  country: string | null
  latitude: number | null
  longitude: number | null
  seasons: number[]
  first_grand_prix: number | null
  official_length_m: number | null
  traced_length_m: number | null
  corner_count: number
  direction: 'clockwise' | 'anticlockwise' | null
  width: number | null
  height: number | null
  path: string | null
  source: string | null
}

export interface TrackRace {
  race_id: number
  season_year: number
  round: number
  name: string
  date: string
  winner: PodiumEntry | null
  fastest_lap_time: string | null
  fastest_lap_driver: DriverRef | null
}

export interface TrackRecord {
  label: string
  value: string
  driver: DriverRef | null
  team: TeamRef | null
  season_year: number | null
}

export interface TrackDetail extends TrackSummary {
  start: { x: number; y: number; heading: number } | null
  corners: TrackCorner[]
  longest_run: { length_m: number; from_corner: string; to_corner: string } | null
  layout_year: number | null
  attribution: string[]
  database: 'up' | 'down'
  races: TrackRace[]
  records: TrackRecord[]
}

// ---- season

export interface CalendarRace {
  race_id: number
  season_year: number
  round: number
  name: string
  date: string
  time: string | null
  circuit_ref: string
  circuit_name: string
  locality: string | null
  country: string | null
  status: 'completed' | 'next' | 'upcoming'
  has_sprint: boolean
  podium: PodiumEntry[]
}

export interface StandingRow {
  position: number
  points: number
  wins: number
  driver: DriverRef | null
  team: TeamRef
}

export interface Overview {
  season_year: number
  total_races: number
  completed_races: number
  next_race: CalendarRace | null
  last_race: CalendarRace | null
  drivers: StandingRow[]
  constructors: StandingRow[]
}

export interface Standings {
  drivers: StandingRow[]
  constructors: StandingRow[]
}

export interface ProgressionSeries {
  key: string
  label: string
  code: string | null
  team: TeamRef
  points: number[]
}

export interface Progression {
  season_year: number
  rounds: { round: number; name: string; circuit_ref: string; has_sprint: boolean }[]
  drivers: ProgressionSeries[]
  constructors: ProgressionSeries[]
}

// ---- drivers

export interface SeasonDriver {
  driver: DriverRef
  team: TeamRef
  position: number | null
  points: number
  wins: number
  podiums: number
  starts: number
  best_finish: number | null
  dnfs: number
}

export interface DriverSeasonLine {
  season_year: number
  team: TeamRef
  position: number | null
  points: number
  wins: number
  podiums: number
  starts: number
}

export interface DriverRaceLine {
  round: number
  race_name: string
  circuit_ref: string
  date: string
  grid: number | null
  position: number | null
  position_text: string | null
  points: number
  sprint_points: number
  status: string | null
  team: TeamRef
}

export interface DriverProfile {
  driver: DriverRef
  date_of_birth: string | null
  url: string | null
  seasons: DriverSeasonLine[]
  totals: Record<string, number>
  season_year: number | null
  races: DriverRaceLine[]
}
