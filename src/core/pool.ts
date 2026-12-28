import type { Learning, PoolColumn, PoolEntry, PoolNumbers, PoolRow } from './types'
import type { Game } from './stats'

export interface PoolInput {
  /** All counted games of the ticked accounts, the newest first. At least one. */
  games: Game[]
  entries: PoolEntry[]
  /** Points of the ticked accounts together, by champion. */
  mastery: ReadonlyMap<number, number>
  now: number
}

/** spec: POOL-001 to POOL-006, POOL-008 */
export function poolNumbers(_input: PoolInput): PoolNumbers {
  throw new Error('Not built yet')
}

/** spec: POOL-007 — in the order in which the champions were added. */
export function learningPlan(_games: Game[], _entries: PoolEntry[]): Learning[] {
  throw new Error('Not built yet')
}

/** spec: POOL-001.S5 — unknown values last in both directions, equal ones by games and then by name. */
export function sortPool(_rows: PoolRow[], _column: PoolColumn, _descending: boolean): PoolRow[] {
  throw new Error('Not built yet')
}
