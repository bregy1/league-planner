import type { Role } from '../core/match'
import type { Results } from '../core/types'
import type { PageProps } from './PageBar'
import type { Entries } from './useEntries'

/** What the player has chosen on SCR-counter. It stays while the app is open. spec: CNTR-005.S4, CNTR-006.S5, CNTR-013.S4 */
export interface CounterView {
  /** "What I can play", "General counters" or "Lane". spec: CNTR-016.S1, CNTR-019 */
  tab: 'mine' | 'general' | 'lane'
  /** The tab "Lane" shows only my pool. spec: CNTR-019.S1 */
  onlyPool: boolean
  results: Results
  /** Null: the one played most. */
  role: Role | null
  /** Null: still to be chosen. */
  enemy: number | null
  /** The own champion of the chosen row. Null: the first row. */
  answer: number | null
}
export const FIRST_COUNTER_VIEW: CounterView = { tab: 'mine', onlyPool: false, results: 'with', role: null, enemy: null, answer: null }

export interface CounterProps extends PageProps {
  view: CounterView
  onView(view: CounterView): void
  /** To the page it was opened from. spec: SET-034.S3 */
  onBack?(): void
  entries: Entries
  onPool(): void
}

/** Rounded as it is shown, so that 0.0 has no colour and a limit is the one that can be read. */
export const oneDecimal = (value: number) => Math.round(value * 10) / 10
