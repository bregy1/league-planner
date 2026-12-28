import type { Role } from '../core/match'
import type { PageProps } from './PageBar'
import type { Entries } from './useEntries'

/** What the player has chosen on SCR-counter and SCR-matchups. It stays while the app is open. spec: CNTR-005.S4, CNTR-013.S4 */
export interface CounterView {
  /** For both pages: the own results count, or only the public numbers. */
  ownResults: boolean
  /** Of SCR-counter. Null: the one played most. */
  role: Role | null
  /** The pick on SCR-counter. Null: the opponent met most in the role. */
  enemy: number | null
  /** The own champion of the chosen row there. Null: the first row. */
  answer: number | null
  /** The own champion of SCR-matchups. Null: the most played one. */
  own: number | null
  /** The opponent of the chosen row there. Null: the first row. */
  opponent: number | null
}
export const FIRST_COUNTER_VIEW: CounterView = { ownResults: true, role: null, enemy: null, answer: null, own: null, opponent: null }

/** What both pages get. */
export interface CounterProps extends PageProps {
  view: CounterView
  onView(view: CounterView): void
  entries: Entries
  onPool(): void
}

/** Rounded as it is shown, so that 0.0 has no colour and a limit is the one that can be read. */
export const oneDecimal = (value: number) => Math.round(value * 10) / 10
