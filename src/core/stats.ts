import { ROLES, seasonOf, type QueueName, type Role } from './match'
import { sortBy } from './sort'
import {
  LANES,
  LENGTHS,
  type Champion,
  type ComparedNumber,
  type Enemy,
  type Filters,
  type Group,
  type Grouping,
  type KeyNumber,
  type Matchup,
  type Measure,
  type Score,
  type OpponentKind,
  type Situation,
  type SortColumn,
} from './types'

/** A counted game from the view of one own account. */
export interface Game {
  /** Of this player in the match. */
  id: string
  /** The same for everybody who played it. */
  matchId: string
  accountId: string
  queue: QueueName
  patch: string
  startedAt: number
  seconds: number
  role: Role | null
  champion: Champion
  opponent: Champion | null
  win: boolean
  kills: number
  deaths: number
  assists: number
  cs: number
  vision: number
  /** Difference to the lane opponent at 15 minutes, or null when it is not known. */
  gold: number | null
}

const DAY = 24 * 60 * 60 * 1000
const LAST = 20
const ENOUGH = 40
/** Results shown per group. */
const RESULTS = 10
type Sum = ReturnType<typeof add>

export const MEASURES: Record<Measure, { digits: number; of(sum: Sum): number }> = {
  winRate: { digits: 1, of: (s) => (100 * s.wins) / s.games },
  kda: { digits: 2, of: (s) => kda(s.kills, s.deaths, s.assists) },
  cs: { digits: 1, of: (s) => perMinute(s.cs, s.seconds) },
  gold: { digits: 0, of: (s) => s.gold / s.games },
  vision: { digits: 2, of: (s) => perMinute(s.vision, s.seconds) },
}

/** spec: STAT-003.S2 — a game without a death counts as one with a single death. */
export function kda(kills: number, deaths: number, assists: number): number {
  return (kills + assists) / Math.max(1, deaths)
}

export function perMinute(amount: number, seconds: number): number {
  return seconds > 0 ? (amount * 60) / seconds : 0
}

/** spec: STAT-001, STAT-003 — sums first, so a long account weighs more than a short one. */
function add(games: Game[]) {
  const sum = { games: games.length, wins: 0, kills: 0, deaths: 0, assists: 0, cs: 0, vision: 0, seconds: 0, gold: 0 }
  for (const game of games) {
    if (game.win) sum.wins++
    sum.kills += game.kills
    sum.deaths += game.deaths
    sum.assists += game.assists
    sum.cs += game.cs
    sum.vision += game.vision
    sum.seconds += game.seconds
    sum.gold += game.gold ?? 0
  }
  return sum
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits
  // The same for a minus as for a plus. Adding 0 turns -0 into 0.
  return (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * factor)) / factor + 0
}

/** spec: STAT-009 — only games in which the value is known. That matters for gold alone. */
const known = (games: Game[], measure: Measure) => (measure === 'gold' ? games.filter(({ gold }) => gold !== null) : games)

/** The rounded value over these games, all of them with a known value. Null without a game. */
function valueOf(games: Game[], measure: Measure): number | null {
  const { digits, of } = MEASURES[measure]
  return games.length > 0 ? round(of(add(games)), digits) : null
}

/** spec: STAT-025 */
function scoreOf(games: Game[]): Score {
  const sum = add(games)
  const [kills, deaths, assists] = [sum.kills, sum.deaths, sum.assists].map((all) => round(all / games.length, 1)) as [number, number, number]
  return { kills, deaths, assists }
}

/** spec: STAT-007, STAT-008 — `season` is the current one. */
export function filterGames(games: Game[], { period, queue, role }: Filters, now: number, season: number | null): Game[] {
  const inPeriod = (game: Game) => {
    if (period === 'all') return true
    // spec: STAT-032.S2
    if (Array.isArray(period)) return period.includes(seasonOf(game.patch) ?? NaN)
    if (period === 'season') return seasonOf(game.patch) === season
    return game.startedAt >= now - (period === 'days30' ? 30 : 60) * DAY
  }
  return games.filter(
    (game) => inPeriod(game) && (queue === null || game.queue === queue) && (role === null || game.role === role),
  )
}

/** spec: STAT-001, STAT-003, STAT-004, STAT-009 — `games` is sorted, newest first, and not empty. */
export function keyNumbers(games: Game[]): { wins: number; losses: number; numbers: KeyNumber[] } {
  const numbers = (Object.keys(MEASURES) as Measure[]).map((measure): KeyNumber => {
    const { digits } = MEASURES[measure]
    const counted = known(games, measure)
    const [all, last] = [valueOf(counted, measure), valueOf(counted.slice(0, LAST), measure)]
    return {
      measure,
      digits,
      score: measure === 'kda' ? scoreOf(counted) : null,
      games: counted.length,
      all,
      last: counted.length >= LAST ? last : null,
      // From the rounded values, so that it matches what the player can calculate from the screen.
      difference: counted.length >= ENOUGH ? round(last! - all!, digits) : null,
    }
  })
  const { games: total, wins } = add(games)
  return { wins, losses: total - wins, numbers }
}

/** spec: STAT-016 — `own` are the games with the champion, `all` the ones with any. */
export function compareNumbers(own: Game[], all: Game[]): { wins: number; losses: number; numbers: ComparedNumber[] } {
  const numbers = (Object.keys(MEASURES) as Measure[]).map((measure): ComparedNumber => {
    const { digits } = MEASURES[measure]
    const counted = known(own, measure)
    const [value, average] = [valueOf(counted, measure), valueOf(known(all, measure), measure)]
    // From the rounded values, as in `keyNumbers`. Where the value is known, the average is too.
    const difference = value === null ? null : round(value - average!, digits)
    return { measure, digits, score: measure === 'kda' ? scoreOf(counted) : null, games: counted.length, value, average, difference }
  })
  const { games, wins } = add(own)
  return { wins, losses: games - wins, numbers }
}

const GROUP_OF: Record<Grouping, (game: Game) => { key: string; champion?: Champion | null }> = {
  champion: ({ champion }) => ({ key: String(champion.id), champion }),
  opponent: ({ opponent }) => ({ key: String(opponent?.id ?? ''), champion: opponent }),
  role: ({ role }) => ({ key: role ?? '' }),
  account: ({ accountId }) => ({ key: accountId }),
  queue: ({ queue }) => ({ key: queue }),
}

/** spec: STAT-012 — `games` is sorted, newest first. */
export function groupGames(games: Game[], grouping: Grouping): Group[] {
  const groups = new Map<string, { champion: Champion | null; games: Game[] }>()
  for (const game of games) {
    const { key, champion = null } = GROUP_OF[grouping](game)
    const group = groups.get(key)
    if (group) group.games.push(game)
    else groups.set(key, { champion, games: [game] })
  }
  return [...groups].map(([key, { champion, games }]): Group => {
    const { wins } = add(games)
    return {
      key,
      champion,
      games: games.length,
      wins,
      losses: games.length - wins,
      winRate: valueOf(games, 'winRate')!,
      kda: valueOf(games, 'kda')!,
      score: scoreOf(games),
      cs: valueOf(games, 'cs')!,
      gold: valueOf(known(games, 'gold'), 'gold'),
      vision: valueOf(games, 'vision')!,
      last: games.slice(0, RESULTS).map(({ win }) => win).reverse(),
    }
  })
}

/** spec: STAT-013 — equal rows: more games first, then by name. A missing value is last in both directions. */
export function sortGroups(groups: Group[], column: SortColumn, descending: boolean, nameOf: (group: Group) => string): Group[] {
  if (column === 'name') return sortBy(groups, nameOf, descending)
  const usual = sortBy(sortBy(groups, nameOf, false), ({ games }) => games, true)
  return sortBy(usual, (group) => (column === 'last' ? group.last.filter(Boolean).length : group[column]), descending)
}

/** spec: STAT-014 */
export const FEW = 10

/** From `from` games on, at most `most`; the own games of a champion count half at `half`. spec: STAT-027, A-158 */
const BEST = { most: 5, from: 10, half: 50 }

/** Those a player wins most with, where few games say little. Only champions above the average of all these games. spec: STAT-027 */
export function bestChampions(groups: Group[]): Group[] {
  const sum = (of: (group: Group) => number) => groups.reduce((all, group) => all + of(group), 0)
  const average = sum(({ wins }) => wins) / sum(({ games }) => games)
  const pulled = ({ wins, games }: Group) => (wins + BEST.half * average) / (games + BEST.half)
  return groups
    .filter(({ wins, games }) => games >= BEST.from && wins / games > average)
    .sort((a, b) => pulled(b) - pulled(a))
    .slice(0, BEST.most)
}

/** spec: A-36 — the two enemies who matter for a role. The same pair is the same for both sides of it. */
const DUO: Record<Role, [Role, Role]> = {
  TOP: ['TOP', 'JUNGLE'],
  JUNGLE: ['MIDDLE', 'JUNGLE'],
  MIDDLE: ['MIDDLE', 'JUNGLE'],
  BOTTOM: ['BOTTOM', 'UTILITY'],
  UTILITY: ['BOTTOM', 'UTILITY'],
}

/** spec: STAT-017.S4 to STAT-017.S6 — each opponent a game counts for: one champion, or two for a duo. */
function opponentsIn({ role, opponent }: Game, enemies: Enemy[], kind: OpponentKind): Enemy[][] {
  if (kind === 'any') return enemies.map((enemy) => [enemy])
  if (kind === 'lane') return opponent ? [[{ champion: opponent, role }]] : []
  const roles: Role[] = kind === 'jungler' ? ['JUNGLE'] : role ? DUO[role] : []
  const found = roles.flatMap((wanted) => enemies.find((enemy) => enemy.role === wanted) ?? [])
  return found.length > 0 && found.length === roles.length ? [found] : []
}

/** spec: STAT-017 — `enemiesOf` holds the enemies by the ID of the game. For the lane opponent it is not needed. */
export function matchups(games: Game[], enemiesOf: ReadonlyMap<string, Enemy[]>, kind: OpponentKind): Matchup[] {
  const found = new Map<string, { champions: Champion[]; games: Game[]; roles: Map<Role, number> }>()
  for (const game of games) {
    for (const enemies of opponentsIn(game, enemiesOf.get(game.id) ?? [], kind)) {
      const champions = enemies.map(({ champion }) => champion)
      // The same two are one pair, whichever of them had which role.
      const key = champions.map(({ id }) => id).toSorted((a, b) => a - b).join('+')
      let matchup = found.get(key)
      if (!matchup) found.set(key, (matchup = { champions, games: [], roles: new Map() }))
      matchup.games.push(game)
      for (const { role } of enemies) if (role) matchup.roles.set(role, (matchup.roles.get(role) ?? 0) + 1)
    }
  }
  return [...found].map(([key, { champions, games, roles }]): Matchup => {
    const { wins } = add(games)
    return {
      key,
      champions,
      roles: ROLES.filter((role) => roles.has(role)).toSorted((a, b) => roles.get(b)! - roles.get(a)!),
      games: games.length,
      wins,
      losses: games.length - wins,
      winRate: valueOf(games, 'winRate')!,
      gold: valueOf(known(games, 'gold'), 'gold'),
    }
  })
}

/** spec: A-43 — from so many games on, an opponent counts fully. */
export const OFTEN = 5

/** From -3, a hard opponent met often, to 3, a good one met often. One game says little, so it is close to 0. */
function weight({ games, wins, losses }: Matchup): number {
  return Math.sign(wins - losses) * (games >= OFTEN ? 3 : games > 1 ? 2 : 1)
}

/** spec: STAT-017.S1, STAT-017.S2, STAT-017.S10 — equal weight: by win rate, then more games first, then by name. */
export function sortMatchups(list: Matchup[], first: 'hardest' | 'best'): Matchup[] {
  const direction = first === 'hardest' ? 1 : -1
  const name = ({ champions }: Matchup) => champions.map((champion) => champion.name).join()
  return list.toSorted(
    (a, b) =>
      direction * (weight(a) - weight(b)) ||
      // Without dividing, so that 2 of 6 and 4 of 12 are exactly the same.
      direction * (a.wins * b.games - b.wins * a.games) ||
      b.games - a.games ||
      name(a).localeCompare(name(b)),
  )
}

/** For 80%: one in ten lies below and one in ten above. */
export const Z = 1.2816

/** spec: A-39 — Wilson's interval, in percent. */
export function likelyRange(wins: number, games: number): [number, number] {
  const share = wins / games
  const scale = 1 + Z ** 2 / games
  const middle = (share + Z ** 2 / (2 * games)) / scale
  const reach = (Z * Math.sqrt((share * (1 - share)) / games + Z ** 2 / (4 * games ** 2))) / scale
  return [100 * Math.max(0, middle - reach), 100 * Math.min(1, middle + reach)]
}

function situation<Key extends string>(key: Key, games: Game[]): Situation<Key> {
  const { wins } = add(games)
  const [winRate, range] = games.length > 0 ? [(100 * wins) / games.length, likelyRange(wins, games.length)] : [null, null]
  return { key, games: games.length, wins, losses: games.length - wins, winRate, range }
}

/** spec: A-148 — so many points from 50% the colour of a win rate is at its strongest, and from so many games it has half of that. */
const [STRONGEST, HALF] = [15, 10]

/** How strong the colour of a win rate in percent is, from 0 to 1. spec: STAT-026 */
export function colourStrength(winRate: number, games: number): number {
  return (Math.min(1, Math.abs(winRate - 50) / STRONGEST) * games) / (games + HALF)
}

/** spec: A-37 — up to so much gold in both directions is even. */
export const EVEN = 300

/** spec: STAT-018 */
export function afterLane(games: Game[]) {
  const counted = known(games, 'gold')
  const of = (gold: number) => (gold > EVEN ? 'ahead' : gold < -EVEN ? 'behind' : 'even')
  return { games: counted.length, rows: LANES.map((lane) => situation(lane, counted.filter(({ gold }) => of(gold!) === lane))) }
}

/** spec: A-38 — where the next group begins, in seconds. */
const LIMITS = [25, 30, 35].map((minutes) => minutes * 60)

/** spec: STAT-019 */
export function byLength(games: Game[]) {
  const of = (seconds: number) => LIMITS.filter((limit) => seconds >= limit).length
  return LENGTHS.map((length, index) => situation(length, games.filter(({ seconds }) => of(seconds) === index)))
}
