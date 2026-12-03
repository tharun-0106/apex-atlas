import type { CornerKind, DriverRef } from '../types/api'

/** Neon pairs for track linings; each circuit gets a stable one. */
const LININGS: [string, string][] = [
  ['#2EE6FF', '#8B5CFF'],
  ['#FF2E88', '#FF9F1C'],
  ['#C6FF3D', '#2EE6FF'],
  ['#FFD23F', '#FF3D2E'],
  ['#B892FF', '#FF2E88'],
  ['#2EFFC7', '#2F7BFF'],
  ['#FF4D4D', '#FFC83D'],
  ['#5CF2FF', '#C6FF3D'],
]

export function trackLining(ref: string): [string, string] {
  let h = 0
  for (const ch of ref) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return LININGS[h % LININGS.length]
}

export const km = (m: number | null | undefined, digits = 3) => (m ? (m / 1000).toFixed(digits) : '—')

export const metres = (m: number) => `${m.toLocaleString('en-GB')} m`

export const pts = (p: number) => (Number.isInteger(p) ? String(p) : p.toFixed(1))

export const fullName = (d: Pick<DriverRef, 'forename' | 'surname'>) => `${d.forename} ${d.surname}`

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export const cornerLabel = (c: { number: number; letter: string | null }) => `${c.number}${c.letter ?? ''}`

export const KIND_LABEL: Record<CornerKind, string> = {
  hairpin: 'Hairpin',
  tight: 'Tight',
  medium: 'Medium',
  fast: 'Fast',
  kink: 'Kink',
}

/** Race start as a Date. The API gives the UTC date and a naive UTC time. */
export function raceStart(date: string, time: string | null): Date {
  return new Date(`${date}T${time ?? '12:00:00'}Z`)
}

export function shortDate(date: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts })
}

/** "4–6 Dec" for a Sunday race; the weekend starts two days earlier. */
export function weekendRange(date: string) {
  const end = new Date(`${date}T12:00:00Z`)
  const start = new Date(end.getTime() - 2 * 86400000)
  const m = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
  return start.getUTCMonth() === end.getUTCMonth()
    ? `${start.getUTCDate()}–${end.getUTCDate()} ${m(end)}`
    : `${start.getUTCDate()} ${m(start)} – ${end.getUTCDate()} ${m(end)}`
}
