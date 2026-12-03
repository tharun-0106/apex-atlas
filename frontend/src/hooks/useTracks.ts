import { api } from '../services/api'
import type { TrackSummary } from '../types/api'
import { useAsync } from './useAsync'

let cache: Promise<TrackSummary[]> | null = null

/** All circuit outlines, fetched once per page load and shared by every page. */
export function loadTracks(): Promise<TrackSummary[]> {
  if (!cache) {
    cache = api.tracks().catch((err) => {
      cache = null
      throw err
    })
  }
  return cache
}

export function useTracks() {
  return useAsync(loadTracks, [])
}

export function useTrackIndex() {
  const state = useTracks()
  const index = new Map((state.data ?? []).map((t) => [t.circuit_ref, t]))
  return { ...state, index }
}
