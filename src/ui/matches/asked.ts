// What the questions are asked about: both teams as the draft has left them. spec: DRAFT-001 to DRAFT-007
import type { DraftAdvice } from '../../core/advice'
import { knownOurs, leftOfThem, PAIRS, type PairId } from '../../core/draft'
import { goneBefore, type Fixture, type Side } from '../../core/fixture'
import { ROLES, type Role } from '../../core/match'
import { heldLast } from '../../core/pool'
import type { ComparisonPage, Lane, TheirChampion } from '../../core/team'
import type { Champion, Held } from '../../core/types'

export const laneOf = ({ lanes }: Pick<ComparisonPage, 'lanes'>, role: Role): Lane => lanes.find((lane) => lane.role === role)!
export const placeOf = ({ places }: Pick<DraftAdvice, 'places'>, side: Side, role: Role) => places[side].find((place) => place.role === role)!

/** Then there is nothing left to ban from them, or to pick. */
export const hasFive = ({ places }: Pick<DraftAdvice, 'places'>, side: Side) => places[side].every(({ champion }) => champion !== null)

/** Somebody picked a champion that nobody has seen them play. */
const neverSeen = (champion: Champion): TheirChampion => ({
  ...{ champion, games: 0, wins: 0, winRate: null, lastPlayedAt: null, last14Days: 0, mastery: null, share: 0, few: true, isNew: false },
  ...{ both: false, oneTrick: false, plays: null, gone: false, ban: null, answers: [] },
})

/** Where somebody has picked, only this champion counts, and it is not gone for this question. spec: DRAFT-001.S3, DRAFT-002 */
export function withPicks(page: ComparisonPage, advice: DraftAdvice): ComparisonPage {
  const lanes = page.lanes.map((lane): Lane => {
    const [us, them] = (['us', 'them'] as const).map((side) => placeOf(advice, side, lane.role).champion)
    const options = advice.picks.find(({ role }) => role === lane.role)?.options ?? []
    const only = <T extends { champion: Champion; gone: boolean }>(uses: T[], champion: Champion) =>
      uses.filter((use) => use.champion.id === champion.id).map((use) => ({ ...use, gone: false }))
    // Once it is picked, it counts like any other. spec: DRAFT-022.S4
    const counted = <T extends { champion: Champion }>(uses: T[]) => uses.map((use) => (use.champion.id === us?.id ? { ...use, held: undefined } : use))
    const theirs = (them ? only(lane.theirs, them) : lane.theirs).map((use) => ({ ...use, answers: counted(use.answers) }))
    const ours = us ? counted(only(lane.ours, us)) : lane.ours
    return {
      ...lane,
      theirs: them && theirs.length === 0 ? [neverSeen(them)] : theirs,
      // The lane knows no matchup against a champion that is gone. The advice does.
      ours: ours.map((use) => {
        const matchup = them && options.find(({ champion }) => champion.id === use.champion.id)?.against.find(({ role }) => role === lane.role)?.value
        return them ? { ...use, against: typeof matchup === 'number' ? [{ champion: them, matchup, known: true, total: matchup }] : [] } : use
      }),
    }
  })
  return { ...page, lanes }
}

/** Only the roles they have not picked yet. spec: DRAFT-005 */
export const openLanes = (page: ComparisonPage, advice: DraftAdvice): ComparisonPage => ({
  ...page,
  lanes: page.lanes.filter(({ role }) => !placeOf(advice, 'them', role).champion),
})

/** Bans count for one game only, and picks are gone only while fearless is on. spec: DRAFT-007, DRAFT-011 */
export function forNextGame(page: ComparisonPage, fixture: Fixture, number: number): ComparisonPage {
  const gone = new Set(goneBefore(fixture, number + 1))
  const marked = <T extends { champion: Champion }>(uses: T[]) => uses.map((use) => ({ ...use, gone: gone.has(use.champion.id) }))
  return { ...page, lanes: page.lanes.map((lane) => ({ ...lane, ours: marked(lane.ours), theirs: marked(lane.theirs) })) }
}

/** A champion of theirs to counter. `chance`: null once it is picked. */
export interface Foe {
  role: Role
  champion: Champion
  chance: number | null
}

/** Their last pick first, then what they take most likely. spec: DRAFT-001.S5 */
export function foesOf({ places }: Pick<DraftAdvice, 'places'>): Foe[] {
  const picked = places.them.flatMap(({ role, champion, pick }) => (champion ? [{ role, champion, pick: pick ?? 0 }] : []))
  const likely = places.them.flatMap(({ role, likely }) => likely.map((each) => ({ role, ...each })))
  return [
    ...picked.toSorted((a, b) => b.pick - a.pick).map(({ role, champion }) => ({ role, champion, chance: null })),
    ...likely.toSorted((a, b) => b.chance - a.chance),
  ]
}

export const foeKey = ({ role, champion }: Foe) => `${role} ${champion.id}`

/** The champion that was chosen to counter, and what they had picked by then. */
export interface ChosenFoe {
  key: string
  picked: number[]
}
export const pickedBy = (foes: Foe[]): number[] => foes.flatMap(({ chance, champion }) => (chance === null ? [champion.id] : []))

/** The chosen one until their next pick, else the first. spec: DRAFT-001.S5 */
export function foeToCounter(foes: Foe[], chosen: ChosenFoe | null): Foe | null {
  const counts = chosen !== null && pickedBy(foes).every((id) => chosen.picked.includes(id))
  return (counts && foes.find((foe) => foeKey(foe) === chosen.key)) || (foes[0] ?? null)
}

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

/** The best first. The numbers of a champion they have picked are those of the advice. spec: SCOUT-016, DRAFT-001.S5, DRAFT-022.S1 */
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

export type Missing = 'noOwn' | 'noTeam' | 'wait' | 'them' | 'few' | 'pair'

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
