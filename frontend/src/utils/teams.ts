/** Team identification colours, keyed by Jolpica constructor id. */
const TEAM_COLORS: Record<string, string> = {
  red_bull: '#3671C6',
  ferrari: '#E8002D',
  mercedes: '#27F4D2',
  mclaren: '#FF8000',
  aston_martin: '#229971',
  alpine: '#0093CC',
  williams: '#64C4FF',
  rb: '#6692FF',
  sauber: '#52E252',
  audi: '#F50537',
  cadillac: '#C9CED6',
  haas: '#B6BABD',
  alphatauri: '#5E8FAA',
  toro_rosso: '#469BFF',
  alfa: '#C92D4B',
  racing_point: '#F596C8',
  force_india: '#F596C8',
  renault: '#FFF500',
}

const FALLBACK = '#8B8B98'

export function teamColor(ref: string | null | undefined): string {
  return (ref && TEAM_COLORS[ref]) || FALLBACK
}
