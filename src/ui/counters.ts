import type { Role } from '../core/match'
import type { PageProps } from './PageBar'
import type { Entries } from './useEntries'

/** What the player has chosen on SCR-counter. It stays while the app is open, only the enemy is asked for again. spec: CNTR-005.S4, CNTR-006.S3, CNTR-013.S4 */
export interface CounterView {
  /** The own results count, or only the public numbers. */
  ownResults: boolean
  /** Null: the one played most. */
  role: Role | null
  /** Null: still to be chosen. */
  enemy: number | null
  /** The own champion of the chosen row. Null: the first row. */
  answer: number | null
}
export const FIRST_COUNTER_VIEW: CounterView = { ownResults: true, role: null, enemy: null, answer: null }

export interface CounterProps extends PageProps {
  view: CounterView
  onView(view: CounterView): void
  entries: Entries
  onPool(): void
}

/** Rounded as it is shown, so that 0.0 has no colour and a limit is the one that can be read. */
export const oneDecimal = (value: number) => Math.round(value * 10) / 10
