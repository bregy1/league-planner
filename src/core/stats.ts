import { seasonOf, type QueueName, type Role } from './match'
import type { Champion, Filters, Group, Grouping, KeyNumber, Measure, SortColumn, Trend } from './types'

/** A counted game from the view of one own account. */
export interface Game {
  id: string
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
/** spec: A-35 */
const MOST_POINTS = 200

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

/** spec: STAT-007, STAT-008 — `season` is the current one. */
export function filterGames(games: Game[], { period, queue, role }: Filters, now: number, season: number | null): Game[] {
  const inPeriod = (game: Game) => {
    if (period === 'all') return true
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

/** spec: STAT-010, A-35 — `games` is sorted, newest first. The points are in the order the games were played. */
export function trend(games: Game[], measure: Measure): Trend {
  const counted = known(games, measure)
  // How many points there would be, each one a game with the 19 before it.
  const possible = counted.length - LAST + 1
  const amount = possible > 1 ? Math.min(possible, MOST_POINTS) : 0
  const points = Array.from({ length: amount }, (_, point) => {
    // Evenly from the oldest to the newest, both included.
    const i = Math.round(((amount - 1 - point) * (possible - 1)) / (amount - 1))
    return { value: valueOf(counted.slice(i, i + LAST), measure)!, at: counted[i]!.startedAt }
  })
  return {
    measure,
    digits: MEASURES[measure].digits,
    games: counted.length,
    average: valueOf(counted, measure),
    points,
  }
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
      cs: valueOf(games, 'cs')!,
      gold: valueOf(known(games, 'gold'), 'gold'),
      vision: valueOf(games, 'vision')!,
      last: games.slice(0, RESULTS).map(({ win }) => win).reverse(),
    }
  })
}

/** spec: STAT-013 — equal rows: more games first, then by name. A missing value is last in both directions. */
export function sortGroups(groups: Group[], column: SortColumn, descending: boolean, nameOf: (group: Group) => string): Group[] {
  const names = new Map(groups.map((group) => [group, nameOf(group)]))
  const byName = (a: Group, b: Group) => names.get(a)!.localeCompare(names.get(b)!)
  const value = (group: Group) =>
    column === 'name' ? 0 : column === 'last' ? group.last.filter(Boolean).length : group[column]
  const direction = descending ? -1 : 1
  return groups.toSorted((a, b) => {
    if (column === 'name') return direction * byName(a, b)
    const [x, y] = [value(a), value(b)]
    if (x === null || y === null) return Number(x === null) - Number(y === null) || b.games - a.games || byName(a, b)
    return direction * (x - y) || b.games - a.games || byName(a, b)
  })
}

/** spec: STAT-014 */
export const FEW = 10
