import type {
  CalendarRace,
  DriverProfile,
  Overview,
  Progression,
  SeasonDriver,
  Standings,
  TrackDetail,
  TrackSummary,
} from '../types/api'
import { http } from './http'

/**
 * Two data sources, same shapes:
 *  - live: the FastAPI backend (`/api/v1`), backed by PostgreSQL
 *  - static: JSON files written by `python -m app.cli export-static` into
 *    `public/data`, for hosting with no server or database (`npm run build:static`)
 */
export const STATIC_DATA = import.meta.env.VITE_DATA_MODE === 'static'

const yearParam = (year?: number | null) => (year ? { params: { year } } : undefined)

const liveApi = {
  overview: () => http.get<Overview>('/overview').then((r) => r.data),
  seasons: () => http.get<number[]>('/seasons').then((r) => r.data),
  tracks: () => http.get<TrackSummary[]>('/tracks').then((r) => r.data),
  track: (ref: string) => http.get<TrackDetail>(`/tracks/${ref}`).then((r) => r.data),
  calendar: (year?: number | null) => http.get<CalendarRace[]>('/races/calendar', yearParam(year)).then((r) => r.data),
  standings: (year?: number | null) => http.get<Standings>('/standings', yearParam(year)).then((r) => r.data),
  progression: (year?: number | null) =>
    http.get<Progression>('/standings/progression', yearParam(year)).then((r) => r.data),
  seasonDrivers: (year?: number | null) =>
    http.get<SeasonDriver[]>('/drivers/season', yearParam(year)).then((r) => r.data),
  driver: (ref: string, year?: number | null) =>
    http.get<DriverProfile>(`/drivers/${ref}/profile`, yearParam(year)).then((r) => r.data),
}

class NotFoundError extends Error {}

async function file<T>(path: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (res.status === 404) throw new NotFoundError('That page has no data.')
  if (!res.ok) throw new Error(`Could not load data (${res.status}).`)
  return res.json() as Promise<T>
}

let seasonsCache: Promise<number[]> | null = null
const seasonsFile = () => (seasonsCache ??= file<number[]>('seasons.json'))
const season = async (year?: number | null) => year ?? (await seasonsFile())[0]

const staticApi: typeof liveApi = {
  overview: () => file('overview.json'),
  seasons: seasonsFile,
  tracks: () => file('tracks.json'),
  track: (ref) => file(`tracks/${ref}.json`),
  calendar: async (year) => file(`seasons/${await season(year)}/calendar.json`),
  standings: async (year) => file(`seasons/${await season(year)}/standings.json`),
  progression: async (year) => file(`seasons/${await season(year)}/progression.json`),
  seasonDrivers: async (year) => file(`seasons/${await season(year)}/drivers.json`),
  driver: async (ref, year) => {
    if (!year) return file(`drivers/${ref}.json`)
    // A season the driver didn't race falls back to their latest
    return file<DriverProfile>(`drivers/${ref}/${year}.json`).catch((err) =>
      err instanceof NotFoundError ? file<DriverProfile>(`drivers/${ref}.json`) : Promise.reject(err),
    )
  },
}

export const api = STATIC_DATA ? staticApi : liveApi
