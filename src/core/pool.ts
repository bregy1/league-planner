import { ROLES, type Role } from './match'
import { sortBy, type Value } from './sort'
import { likelyRange, matchups, OFTEN, sortMatchups, type Game } from './stats'
import {
  FEW,
  HELD,
  RATING_STEPS,
  type Champion,
  type Held,
  type Learning,
  type PoolColumn,
  type PoolEntry,
  type PoolNumbers,
  type PoolOffer,
  type PoolRow,
  type PoolStatus,
  type RatingCheck,
  type Suggestion,
} from './types'

export interface PoolInput {
  /** All counted games of the ticked accounts, the newest first. At least one. */
  games: Game[]
  entries: PoolEntry[]
  /** Points of the ticked accounts together, by champion. */
  mastery: ReadonlyMap<number, number>
  now: number
  /** Points of a champion above or below 50% over everybody. */
  strength?: (championId: number, role: Role | null) => number
}

const DAY = 24 * 60 * 60 * 1000
/** spec: POOL-002, POOL-004 */
export const HALF_LIFE = 90 * DAY
export const RECENT = 90 * DAY
/** How many games of the average are added to the ones with the champion. */
export const PULL = 200
/** ADR-0005: so many points are missing in the first game on a champion, and half of it is left after so many games. */
export const NEW_DEDUCTION = { points: 5, half: 5 }
/** spec: POOL-011.S6 — from so many games on, the games say the role of an added champion. */
const OWN_ROLE = 5
/** spec: POOL-011.S8 */
const OFFERED = 6
/** Far below any difference the rules mean, far above the noise of floating point. */
const NOISE = 1e-9

/** The games of one champion. */
interface Played {
  champion: Champion
  /** The newest first, as given. */
  games: Game[]
  wins: number
  lastAt: number
}

function byChampion(games: Game[]): Played[] {
  const found = new Map<number, Played>()
  for (const game of games) {
    let played = found.get(game.champion.id)
    if (!played) found.set(game.champion.id, (played = { champion: game.champion, games: [], wins: 0, lastAt: game.startedAt }))
    played.games.push(game)
    if (game.win) played.wins++
  }
  return [...found.values()]
}

/** spec: POOL-002 — half after 90 days. */
export function weigh(games: Game[], now: number): { wins: number; games: number } {
  const sum = { wins: 0, games: 0 }
  for (const game of games) {
    const weight = 0.5 ** ((now - game.startedAt) / HALF_LIFE)
    sum.games += weight
    if (game.win) sum.wins += weight
  }
  return sum
}

/** What is missing while a champion is new to somebody, in points. */
export const newDeduction = (ever: number) => NEW_DEDUCTION.points * 0.5 ** (ever / NEW_DEDUCTION.half)
/** The win rate in percent the own games are pulled to. At the edges, neither the deduction nor the strength may lead below no win or above all. */
export const startOf = (average: number, ever: number, strength = 0) => Math.min(100, Math.max(0, average + strength - newDeduction(ever)))

/**
 * spec: POOL-002 — `wins` and `games` are weighted by age, `ever` is the plain number of games with the champion.
 * `average` is in percent, `strength` the general one in points. ADR-0010: the champions of one player differ less than their
 * results, so these are pulled with the weight of 200 games.
 */
export function estimateOf(wins: number, games: number, average: number, ever: number, strength = 0) {
  const share = startOf(average, ever, strength)
  const [won, all] = [wins + (share * PULL) / 100, games + PULL]
  return { estimate: (100 * won) / all, range: likelyRange(won, all) }
}

/** spec: POOL-004, POOL-004.S5 — what the app sorts by itself, without the choices of the player. */
function automatic(all: Played[], now: number): Map<number, PoolStatus> {
  const counted = all.map(({ champion, games, lastAt }) => ({
    champion,
    lastAt,
    recent: games.filter(({ startedAt }) => startedAt >= now - RECENT).length,
  }))
  counted.sort((a, b) => b.recent - a.recent || b.lastAt - a.lastAt || a.champion.name.localeCompare(b.champion.name))
  return new Map(
    counted.map(({ champion, recent }, i): [number, PoolStatus] => [champion.id, recent < 5 ? 'parked' : i < 3 ? 'main' : 'playing']),
  )
}

/** spec: POOL-001.S2 — of equally played roles, the one played last. */
export function mainRole(games: Game[]): Role | null {
  const counts = new Map<Role, number>()
  for (const { role } of games) if (role) counts.set(role, (counts.get(role) ?? 0) + 1)
  return [...counts].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** spec: POOL-011.S6 — the role of a champion in the pool. */
function roleOf(games: Game[], chosen: Role | null = null): Role | null {
  return chosen && games.length < OWN_ROLE ? chosen : (mainRole(games) ?? chosen)
}

/** spec: POOL-006 */
function checkRating(rating: number | null, games: number, difference: number): RatingCheck {
  if (rating === null) return 'none'
  if (games < FEW) return 'few'
  const size = Math.abs(difference)
  const away = size <= RATING_STEPS.even + NOISE ? 0 : size <= RATING_STEPS.bit + NOISE ? 1 : 2
  const apart = rating - (3 + Math.sign(difference) * away)
  return apart >= 2 ? 'above' : apart <= -2 ? 'below' : 'matches'
}

/**
 * The champions the player does not want, by their own choice: one the app has parked is none of them (POOL-004.S5), and
 * neither is one in the learning plan. What names champions for the player asks here. spec: POOL-012, DRAFT-022
 */
export const heldBack = (entries: PoolEntry[], which: readonly Held[] = HELD): ReadonlyMap<number, Held> =>
  new Map(
    entries.flatMap(({ champion, status, plan }) => {
      const held = plan ? undefined : which.find((each) => each === status)
      return held ? [[champion.id, held] as const] : []
    }),
  )

/** They stand at the end of every list, whatever it is sorted by. spec: POOL-012, DRAFT-022.S1 */
export const heldLast = <Row extends { held?: Held }>(rows: Row[]): Row[] => rows.toSorted((a, b) => Number(Boolean(a.held)) - Number(Boolean(b.held)))

/** spec: POOL-003, POOL-012.S4 — `rows` are the most played first, which decides between equal estimates. */
function reliableIn(rows: PoolRow[], average: number) {
  return rows
    .filter(({ games, estimate, status }) => games >= 20 && estimate >= average - NOISE && status !== 'parked' && status !== 'bad')
    .toSorted((a, b) => b.estimate - a.estimate)
}

/** A row with at least one game. */
type PlayedRow = PoolRow & { winRate: number; lastPlayedAt: number }
const isPlayed = (row: PoolRow): row is PlayedRow => row.games > 0

const record = ({ champion, wins, losses, lastPlayedAt }: PlayedRow, reason: Suggestion['reason']): Suggestion => ({
  champion,
  reason,
  wins,
  losses,
  lastAt: lastPlayedAt,
})

/** spec: POOL-008, POOL-012.S4 — `taken` are Main, Playing, in the plan, and what the player parked or is bad at. Each reason adds to it. */
function suggest(
  { games, now }: PoolInput,
  rows: PoolRow[],
  taken: Set<number>,
  average: number,
  gaps: ReadonlySet<Role>,
): Suggestion[] {
  const found: Suggestion[] = []
  const add = (list: Suggestion[], limit: number) => {
    for (const suggestion of list.filter(({ champion }) => !taken.has(champion.id)).slice(0, limit)) {
      taken.add(suggestion.champion.id)
      found.push(suggestion)
    }
  }

  const hard = matchups(games, new Map(), 'lane').filter((met) => met.games >= OFTEN && met.losses > met.wins)
  add(
    sortMatchups(hard, 'hardest').map(({ champions, wins, losses }): Suggestion => {
      const champion = champions[0]!
      const lastAt = games.find(({ opponent }) => opponent?.id === champion.id)!.startedAt
      return { champion, reason: 'opponent', wins, losses, lastAt }
    }),
    2,
  )

  // Without dividing, so that equal win rates are exactly equal.
  const played = rows.filter(isPlayed)
  const byWinRate = (a: PoolRow, b: PoolRow) => b.wins * a.games - a.wins * b.games
  const starts = played.filter((row) => row.games >= 3 && row.games <= 9 && row.wins * 5 >= row.games * 3)
  add(starts.toSorted(byWinRate).map((row) => record(row, 'start')), 2)

  const fills = (row: PoolRow) => Number(row.role !== null && gaps.has(row.role))
  const again = played.filter((row) => row.games >= 10 && row.winRate > average + NOISE && row.lastPlayedAt < now - 60 * DAY)
  add(again.toSorted((a, b) => fills(b) - fills(a) || byWinRate(a, b)).map((row) => record(row, 'again')), 1)
  return found
}

/** spec: POOL-001 to POOL-006, POOL-008 */
export function poolNumbers(input: PoolInput): PoolNumbers {
  const { games, entries, mastery, now, strength = () => 0 } = input
  const all = weigh(games, now)
  const average = (100 * all.wins) / all.games
  const played = byChampion(games)
  const entryOf = new Map(entries.map((entry) => [entry.champion.id, entry]))
  const pool = played.filter(({ champion }) => !entryOf.get(champion.id)?.plan)
  const sorted = automatic(pool, now)
  // spec: POOL-001, POOL-011.S2 — the added ones are listed also without a game.
  const withGames = new Set(played.map(({ champion }) => champion.id))
  const added = entries
    .filter(({ champion, role, status, plan }) => role && status && !plan && !withGames.has(champion.id))
    .map(({ champion }) => ({ champion, games: [] as Game[], wins: 0, lastAt: null }))

  const rows = [...pool, ...added]
    .map(({ champion, games, wins, lastAt }): PoolRow => {
      const entry = entryOf.get(champion.id)
      const weighted = weigh(games, now)
      const role = roleOf(games, entry?.role)
      const { estimate, range } = estimateOf(weighted.wins, weighted.games, average, games.length, strength(champion.id, role))
      const difference = estimate - average
      const rating = entry?.rating ?? null
      return {
        champion,
        role,
        games: games.length,
        wins,
        losses: games.length - wins,
        winRate: games.length > 0 ? (100 * wins) / games.length : null,
        estimate,
        difference: games.length > 0 ? difference : null,
        range,
        lastPlayedAt: lastAt,
        mastery: mastery.get(champion.id) ?? null,
        rating,
        check: checkRating(rating, games.length, difference),
        status: entry?.status ?? sorted.get(champion.id)!,
        chosen: Boolean(entry?.status),
      }
    })
    .sort((a, b) => b.games - a.games || (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0) || a.champion.name.localeCompare(b.champion.name))

  const relied = reliableIn(rows, average)
  const reliable = ROLES.map((role) => ({ role, champions: relied.filter((row) => row.role === role).map((row) => row.champion) }))
  // A champion without a known role is in no box, so its picture does not lead either.
  const best = relied.find(({ role }) => role !== null)

  const taken = new Set(entries.filter((entry) => entry.plan || entry.status).map(({ champion }) => champion.id))
  for (const { champion, status } of rows) if (status !== 'parked') taken.add(champion.id)
  const gaps = new Set(reliable.filter(({ champions }) => champions.length === 0).map(({ role }) => role))

  return {
    average,
    rows,
    reliable,
    // Every champion played may be in the learning plan; then there is no row.
    picture: (best ?? rows.find(isPlayed))?.champion ?? played.toSorted((a, b) => b.games.length - a.games.length)[0]!.champion,
    suggestions: suggest(input, rows, taken, average, gaps),
  }
}

/** A champion the player plays or learns, for the counters. */
export interface PoolMember {
  champion: Champion
  /** Null when it was never played in a known role. */
  role: Role | null
  /** All games in this role. */
  games: number
  estimate: number
}

/** spec: CNTR-001, POOL-012 — Main, Playing, Learning and Bad at it, the most played first. `usualRole` is for a champion never played. */
export function poolMembers(input: PoolInput, numbers: PoolNumbers, usualRole: (championId: number) => Role | null): PoolMember[] {
  const { games, entries, now, strength = () => 0 } = input
  const played = new Map(byChampion(games).map((each) => [each.champion.id, each.games]))
  const member = (champion: Champion, role: Role | null, estimate: number): PoolMember => {
    const own = (played.get(champion.id) ?? []).filter((game) => game.role === role)
    return { champion, role, estimate, games: own.length }
  }
  const learning = entries.flatMap(({ champion, plan }) => {
    if (!plan) return []
    const own = played.get(champion.id) ?? []
    const role = mainRole(own) ?? usualRole(champion.id)
    const { wins, games } = weigh(own, now)
    return member(champion, role, estimateOf(wins, games, numbers.average, own.length, strength(champion.id, role)).estimate)
  })
  return numbers.rows
    .filter(({ status }) => status !== 'parked')
    .map(({ champion, role, estimate }) => member(champion, role, estimate))
    .concat(learning)
    .sort((a, b) => b.games - a.games || a.champion.name.localeCompare(b.champion.name))
}

/** spec: POOL-011.S1, POOL-011.S8 — `champions` are all of the game. */
export function poolOffer(input: PoolInput, numbers: PoolNumbers, champions: Champion[], usualRole: (championId: number) => Role | null): PoolOffer {
  const own = new Map(byChampion(input.games).map(({ champion, games }) => [champion.id, mainRole(games)]))
  const taken = new Set(input.entries.filter(({ plan }) => plan).map(({ champion }) => champion.id))
  for (const { champion, status } of numbers.rows) if (status !== 'parked') taken.add(champion.id)
  return {
    mastered: champions
      .flatMap((champion) => {
        const points = input.mastery.get(champion.id)
        return points && !taken.has(champion.id) ? [{ champion, points }] : []
      })
      .sort((a, b) => b.points - a.points || a.champion.name.localeCompare(b.champion.name))
      .slice(0, OFFERED),
    roles: Object.fromEntries(
      champions.flatMap(({ id }) => {
        const role = own.get(id) ?? usualRole(id)
        return role ? [[id, role] as const] : []
      }),
    ),
  }
}

/** spec: POOL-007 — in the order in which the champions were added. */
export function learningPlan(games: Game[], entries: PoolEntry[]): Learning[] {
  return entries
    .flatMap(({ champion, plan }) => (plan ? [{ champion, plan }] : []))
    .toSorted((a, b) => a.plan.since - b.plan.since)
    .map(({ champion, plan: { goal, note, since } }) => {
      const all = games.filter((game) => game.champion.id === champion.id)
      const counted = all.filter(({ startedAt }) => startedAt >= since)
      const wins = counted.filter(({ win }) => win).length
      return {
        champion,
        goal,
        note,
        games: counted.length,
        wins,
        losses: counted.length - wins,
        last: counted.slice(0, 10).map(({ win }) => win).reverse(),
        played: all.length > 0,
      }
    })
}

const CHECKS: Partial<Record<RatingCheck, number>> = { below: 0, matches: 1, above: 2 }

/** What a column of the pool sorts by. A rating that was not given, or cannot be compared yet, is missing. */
function valueIn(row: PoolRow, column: PoolColumn): Value {
  if (column === 'name') return row.champion.name
  if (column === 'role') return row.role && ROLES.indexOf(row.role)
  if (column === 'check') return CHECKS[row.check] ?? null
  // spec: POOL-011.S2 — without a game there is no estimate to compare.
  if (column === 'estimate') return row.games > 0 ? row.estimate : null
  // The group says what the status is, and the column whether the player chose it.
  if (column === 'status') return Number(row.chosen)
  return row[column]
}

/** spec: POOL-001.S5, SET-013 — equal ones by games and then by name. */
export function sortPool(rows: PoolRow[], column: PoolColumn, descending: boolean): PoolRow[] {
  const usual = sortBy(sortBy(rows, ({ champion }) => champion.name, false), ({ games }) => games, true)
  return sortBy(usual, (row) => valueIn(row, column), descending)
}
