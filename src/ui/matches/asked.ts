// What the questions are asked about: both teams as the draft has left them. spec: DRAFT-001 to DRAFT-007
import type { DraftAdvice } from '../../core/advice'
import { knownOurs, leftOfThem, PAIRS, type PairId } from '../../core/draft'
import type { Side } from '../../core/fixture'
import { ROLES, type Role } from '../../core/match'
import { heldLast } from '../../core/pool'
import type { ComparisonPage, Lane } from '../../core/team'
import type { Champion, Held } from '../../core/types'

export const laneOf = ({ lanes }: Pick<ComparisonPage, 'lanes'>, role: Role): Lane => lanes.find((lane) => lane.role === role)!
export const placeOf = ({ places }: Pick<DraftAdvice, 'places'>, side: Side, role: Role) => places[side].find((place) => place.role === role)!

/** A champion of theirs to counter. */
export interface Foe {
  role: Role
  champion: Champion
}

/** What they take most likely first. spec: DRAFT-001.S5 */
export const foesOf = ({ places }: Pick<DraftAdvice, 'places'>): Foe[] =>
  places.them
    .flatMap(({ role, likely }) => likely.map((each) => ({ role, ...each })))
    .toSorted((a, b) => b.chance - a.chance)
    .map(({ role, champion }) => ({ role, champion }))

export const foeKey = ({ role, champion }: Foe) => `${role} ${champion.id}`

/** The chosen one, else the first. spec: DRAFT-001.S5 */
export const foeToCounter = (foes: Foe[], chosen: string | null): Foe | null => foes.find((foe) => foeKey(foe) === chosen) ?? foes[0] ?? null

/** One of our known champions against a champion of theirs. */
export interface Counter {
  champion: Champion
  games: number
  /** In percent. */
  own: number
  /** Null: nothing is known. It counts as 0. */
  matchup: number | null
  total: number
  /** spec: DRAFT-022 */
  held?: Held
}

/** The best first. While only their mastery is known, the numbers are those of the advice. spec: SCOUT-016, DRAFT-001.S5, DRAFT-022.S1 */
export function countersOf(page: ComparisonPage, advice: DraftAdvice, { role, champion }: Foe): Counter[] {
  const lane = laneOf(page, role)
  const use = leftOfThem(lane).find((each) => each.champion.id === champion.id)
  if (use) {
    const sure = use.answers.filter(({ few }) => !few)
    return heldLast(sure.map(({ champion, games, own, matchup, known, total, held }) => ({ champion, games, own, matchup: known ? matchup : null, total, held })))
  }
  const options = advice.picks.find((row) => row.role === role)?.options ?? []
  const found = knownOurs(lane)
    .flatMap(({ champion, games, estimate, held }): Counter[] => {
      const enemy = options.find((option) => option.champion.id === champion.id)?.against.find((each) => each.role === role)
      return enemy ? [{ champion, games, own: estimate, matchup: enemy.value, total: estimate + (enemy.value ?? 0), held }] : []
    })
    .toSorted((a, b) => b.total - a.total)
  return heldLast(found)
}

export type Missing = 'wait' | 'them' | 'few' | 'pair'

/** Why there is no answer about these roles, which needs the champions of these sides. spec: DRAFT-001.S4 */
export function missingIn({ lanes, loading }: Pick<ComparisonPage, 'lanes' | 'loading'>, sides: Side[], roles: readonly Role[] = ROLES): Missing {
  const among = lanes.filter(({ role }) => roles.includes(role))
  if (among.some((lane) => sides.some((side) => lane[side]?.stage === 'mastery'))) return 'wait'
  // Before their mastery is known they stand in no role.
  if (loading && sides.includes('them') && among.some(({ them }) => !them || them.stage === 'nothing')) return 'wait'
  const able = sides.includes('us') ? among.filter((lane) => knownOurs(lane).length > 0) : among
  // Ours are known, but not the champions they would stand against.
  return sides.includes('them') && able.length > 0 && able.every((lane) => leftOfThem(lane).length === 0) ? 'them' : 'few'
}

/** A pair can also be missing because the only champions are the same, or theirs. spec: DRAFT-002.S5 */
export function missingPair(page: ComparisonPage, pair: PairId): Missing {
  const reason = missingIn(page, ['us'], PAIRS[pair])
  return reason === 'few' ? 'pair' : reason
}
