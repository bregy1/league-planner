import type { Role } from '../core/match'

/** A place for one of their picks. */
export interface BlindSlot {
  role: Role
  /** Null: not picked yet. */
  champion: number | null
}

/** What was entered on SCR-blind. It stays while the app is open. spec: CNTR-017 */
export interface BlindView {
  /** Null: the one played most. */
  role: Role | null
  slots: BlindSlot[]
  /** "From my pool" or "In general". */
  tab: 'mine' | 'general'
  /** "In general": only those of my pool. */
  onlyPool: boolean
}
export const FIRST_BLIND_VIEW: BlindView = { role: null, slots: [], tab: 'mine', onlyPool: false }

/** spec: CNTR-017.S1 — the order in which their picks are offered: the jungler first. */
export const OFFERED: Role[] = ['JUNGLE', 'BOTTOM', 'UTILITY', 'TOP', 'MIDDLE']
