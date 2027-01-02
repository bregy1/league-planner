// A match of the team in a league, with its games and drafts. In code it is a "fixture", because a "match" is one game from Riot.
// spec: MATCH, DRAFT-009, DRAFT-011
import type { DraftAdvice, Place, Step } from './advice'
import type { FixturePage } from './leagueMatch'
import { ROLES, type Role } from './match'
import type { ComparisonPage } from './team'
import type { PlansOfTen } from './tenPicks'
import type { DraftLabels, LaneSum } from './laning'
import type { WinCondition } from './winCondition'
import type { Champion, OwnLabel } from './types'

/** Seen from the own team. */
export type Side = 'us' | 'them'
export type Result = 'won' | 'lost'

/** The leagues a match can be in. */
export const FIXTURE_LEAGUES = ['alpine', 'prime'] as const
export type FixtureLeague = (typeof FIXTURE_LEAGUES)[number]

/** One ban or pick. Without a champion it is a ban that was not used. */
export interface Entry {
  kind: 'ban' | 'pick'
  side: Side
  champion: number | null
}

export interface FixtureGame {
  /** Begins at 1. */
  number: number
  /** Who picks first. */
  first: Side
  result: Result | null
  /** In the order in which they were entered. */
  log: Entry[]
  /** Roles set by hand, by champion (DRAFT-010.S2). */
  roles: Record<number, Role>
  /** The role of ours that the player chose to pick blind (DRAFT-020.S4). Without it the app proposes one. */
  blind?: Role
  /** The game at Riot it was filled from (MATCH-009). */
  riotGame?: string
}

export interface Fixture {
  id: string
  /** Without an id when the team was deleted (MATCH-005.S3). */
  team: { id: string | null; name: string }
  /** YYYY-MM-DD */
  date: string
  /** When it begins. Missing when nobody entered it. The moment and not the time of day, for a PC in another time zone. spec: IMP-003, A-463 */
  startsAt?: number
  league: FixtureLeague
  withDraft: boolean
  fearless: boolean
  /** Players chosen for this match, by player id: five of a team are its line-up, fewer take the place of the starters. spec: SCOUT-020.S3, IMP-005 */
  lineup: string[]
  /** What its league says about it. Missing without a page. spec: IMP-010 */
  page?: FixturePage
  /** At least one. */
  games: FixtureGame[]
}

export interface FixtureInput {
  /** Null for a new one. */
  id: string | null
  teamId: string
  date: string
  /** Null: none. Missing: the time of day stays as it is. spec: IMP-003.S2, IMP-003.S4 */
  startsAt?: number | null
  league: FixtureLeague
  withDraft: boolean
  fearless: boolean
}
export type FixtureProblem = 'team' | 'date' | 'gone'
export type SaveFixtureResult = { ok: true; id: string } | { ok: false; reason: FixtureProblem }

/** What SCR-matches shows. */
export interface FixturesPage {
  /** The newest date first. */
  fixtures: Fixture[]
  own: { id: string; name: string } | null
  /** Enemy teams to choose from, the archived ones last. */
  teams: { id: string; name: string }[]
  /** By match, who writes it somewhere else right now, so that it can only be looked at here. spec: TEAM-008.S2 */
  writtenBy: Record<string, string>
  /** Those the app found at a league and nobody has opened on this PC yet. spec: IMP-008.S10 */
  fresh: string[]
  /** All champions that stand in a draft. */
  champions: Champion[]
  /** spec: MATCH-007 */
  together: { won: number; games: number; picked: { champion: Champion; games: number; won: number }[] }
}

/** What SCR-match shows for one game. */
export interface DraftPage {
  fixture: Fixture
  number: number
  /** The patch of the public numbers behind the strong champions (DRAFT-019). Null: none are stored. */
  strongPatch: string | null
  /** The names of the own labels, which a rule of the team can use. spec: SYN-005 */
  ownLabels: OwnLabel[]
  /** Also there without teams: then it knows the places, but nothing about players. */
  advice: DraftAdvice
  /** Both teams without the champions that are gone, banned or picked, for the questions. Null: the team was deleted, or there is no own team. */
  comparison: ComparisonPage | null
  /** Null as long as not all ten champions are picked (SCOUT-026). */
  plans: PlansOfTen | null
  /** spec: SCOUT-042 — what the map is worked out from, so that it follows every pick at once: `laningOf(sums, labels)`. */
  lanes: { sums: LaneSum[]; labels: DraftLabels; counting: boolean }
  /** spec: SCOUT-043, SCOUT-044 — null as long as not all ten champions are picked. */
  win: WinCondition | null
  own: { id: string; name: string } | null
}

/** Bans, and picks, of one side in a game. */
const PER_SIDE = 5

const SIDES: readonly Side[] = ['us', 'them']
export const otherSide = (side: Side): Side => (side === 'us' ? 'them' : 'us')

/** spec: DRAFT-009.S1 — the twenty steps of a tournament draft. */
export function orderOf(first: Side): Step[] {
  const second = otherSide(first)
  const turns: [Step['kind'], Side[]][] = [
    ['ban', [first, second, first, second, first, second]],
    ['pick', [first, second, second, first, first, second]],
    ['ban', [second, first, second, first]],
    ['pick', [second, first, first, second]],
  ]
  const count: Record<string, number> = {}
  return turns.flatMap(([kind, sides]) => sides.map((side): Step => ({ kind, side, number: (count[kind + side] = (count[kind + side] ?? 0) + 1) })))
}

/**
 * The next open place in the order, or the one `skip` places after it. Only how many of each kind and side are entered
 * counts, so that what was entered out of order is skipped (DRAFT-009.S3). A game that was played has none, also when its
 * bans are not known (MATCH-009.S7).
 */
export function nextStep({ first, log, riotGame }: FixtureGame, skip = 0): Step | null {
  if (riotGame && pickedIn({ log }).length === 2 * PER_SIDE) return null
  const entered = (step: Step) => log.filter(({ kind, side }) => kind === step.kind && side === step.side).length
  return orderOf(first).filter((step) => step.number > entered(step))[skip] ?? null
}

/** How far the draft of a game is, by what is entered. Null: all ten are picked. spec: MATCH-013.S1 */
export function draftProgress(game: FixtureGame): { kind: 'ban' | 'pick'; entered: number } | null {
  if (pickedIn(game).length === 2 * PER_SIDE) return null
  const kind = nextStep(game)?.kind ?? 'pick'
  return { kind, entered: game.log.filter((entry) => entry.kind === kind).length }
}

export const pickedIn = ({ log }: Pick<FixtureGame, 'log'>): number[] => log.flatMap(({ kind, champion }) => (kind === 'pick' && champion !== null ? [champion] : []))

/** Riot does not tell in which order was picked: a game filled from it has all of ours, then all of theirs. spec: DRAFT-009.S9 */
export function knowsPickOrder({ riotGame, log }: Pick<FixtureGame, 'riotGame' | 'log'>): boolean {
  const sides = log.flatMap(({ kind, side }) => (kind === 'pick' ? [side] : []))
  return !riotGame || sides.lastIndexOf('us') > sides.indexOf('them')
}

/** spec: DRAFT-011 — picked in an earlier game, by either side. Bans count for one game only. */
export function goneBefore({ fearless, games }: Pick<Fixture, 'fearless' | 'games'>, number: number): number[] {
  return fearless ? [...new Set(games.filter((game) => game.number < number).flatMap(pickedIn))] : []
}

/** Nobody can take these any more in this game (DRAFT-009.S4). */
export function takenIn(fixture: Pick<Fixture, 'fearless' | 'games'>, number: number): Set<number> {
  const log = fixture.games.find((game) => game.number === number)?.log ?? []
  return new Set([...goneBefore(fixture, number), ...log.flatMap(({ champion }) => champion ?? [])])
}

/** spec: MATCH-003 */
export function scoreOf({ games }: Pick<Fixture, 'games'>): { won: number; lost: number } {
  const count = (wanted: Result) => games.filter(({ result }) => result === wanted).length
  return { won: count('won'), lost: count('lost') }
}

/** Null while the match is running: a game has no result, or it stands even. */
export function outcomeOf(fixture: Pick<Fixture, 'games'>): Result | null {
  const { won, lost } = scoreOf(fixture)
  if (won === lost || won + lost < fixture.games.length) return null
  return won > lost ? 'won' : 'lost'
}

/** The result after one of the two buttons is pressed (MATCH-003.S2). */
export const resultAfter = (current: Result | null, pressed: Result): Result | null => (current === pressed ? null : pressed)

/** spec: MATCH-002 — the games with one more at the end, in which the other side picks first. */
export function withGame(games: FixtureGame[]): FixtureGame[] {
  const last = games.at(-1)
  const next: FixtureGame = { number: games.length + 1, first: last ? otherSide(last.first) : 'us', result: null, log: [], roles: {} }
  return [...games, next]
}

/** spec: MATCH-002.S2 — the later ones move up. The only one stays. */
export function withoutGame(games: FixtureGame[], number: number): FixtureGame[] {
  if (games.length < 2) return games
  return games.filter((game) => game.number !== number).map((game, i) => ({ ...game, number: i + 1 }))
}

/** spec: MATCH-007 — only games with a result count. The most picked first. */
export function togetherOf(fixtures: Pick<Fixture, 'games'>[]): { won: number; games: number; picked: { champion: number; games: number; won: number }[] } {
  const played = fixtures.flatMap(({ games }) => games).filter(({ result }) => result !== null)
  const picked = new Map<number, { champion: number; games: number; won: number }>()
  for (const { log, result } of played) {
    for (const champion of pickedIn({ log: log.filter(({ side }) => side === 'us') })) {
      const sum = picked.get(champion) ?? { champion, games: 0, won: 0 }
      picked.set(champion, { champion, games: sum.games + 1, won: sum.won + Number(result === 'won') })
    }
  }
  return {
    won: played.filter(({ result }) => result === 'won').length,
    games: played.length,
    picked: [...picked.values()].sort((a, b) => b.games - a.games || b.won - a.won || a.champion - b.champion),
  }
}

/** A day that exists, as YYYY-MM-DD. */
const isDay = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toJSON()?.startsWith(date) === true

/** `teams`: the enemy teams there are. `fixtures`: the matches there are. */
export function fixtureProblem({ id, teamId, date }: FixtureInput, { teams, fixtures }: { teams: ReadonlySet<string>; fixtures: ReadonlySet<string> }): FixtureProblem | null {
  if (id !== null && !fixtures.has(id)) return 'gone'
  if (!teams.has(teamId)) return 'team'
  return isDay(date) ? null : 'date'
}

/**
 * Whether a game can be stored. `gone`: champions picked in earlier games. `stored`: the game as it is stored; what stands
 * in it already stays allowed, so that a result can still be entered after fearless was switched on.
 */
export function isSaneGame(game: FixtureGame, gone: Iterable<number>, stored?: FixtureGame): boolean {
  const { number, first, result, log, roles, blind } = game
  const before = new Set(stored?.log.map(({ champion }) => champion))
  const champions = log.flatMap(({ champion }) => champion ?? [])
  const taken = new Set(gone)
  const isEntry = ({ kind, side, champion }: Entry) =>
    (kind === 'ban' || kind === 'pick') && SIDES.includes(side) && (champion === null ? kind === 'ban' : Number.isInteger(champion) && champion > 0)
  return (
    Number.isInteger(number) &&
    number > 0 &&
    SIDES.includes(first) &&
    (result === null || result === 'won' || result === 'lost') &&
    log.length <= 4 * PER_SIDE &&
    log.every(isEntry) &&
    SIDES.every((side) => (['ban', 'pick'] as const).every((kind) => log.filter((entry) => entry.side === side && entry.kind === kind).length <= PER_SIDE)) &&
    new Set(champions).size === champions.length &&
    (blind === undefined || ROLES.includes(blind)) &&
    champions.every((champion) => !taken.has(champion) || before.has(champion)) &&
    Object.entries(roles).every(([champion, role]) => Number.isInteger(Number(champion)) && ROLES.includes(role))
  )
}

/** Nobody enters so many bans and picks before the page shows that the game was filled. */
const OWN_DRAFT = 3

/**
 * What the player enters before the page knows that the game was filled from Riot would empty it again. A draft of the
 * player stays, a beginning gives way to the whole draft. spec: MATCH-010.S6
 */
export function withFilled(game: FixtureGame, stored: FixtureGame): FixtureGame {
  if (!stored.riotGame || game.riotGame === stored.riotGame) return game
  const isDraft = game.log.length >= OWN_DRAFT || game.log.length >= stored.log.length
  const { log, roles } = isDraft ? game : stored
  return { ...game, result: game.result ?? stored.result, log, roles }
}

/** Without roles of champions that are not picked any more. */
export function cleanGame(game: FixtureGame): FixtureGame {
  const picked = new Set(pickedIn(game))
  return {
    ...game,
    roles: Object.fromEntries(Object.entries(game.roles).filter(([champion]) => picked.has(Number(champion)))),
  }
}

/**
 * spec: DRAFT-010.S2 — a role chosen by hand. A champion of the same side that stands there takes the other one.
 * `places`: those of the side of the champion, as the advice gives them.
 */
export function withRole(game: FixtureGame, places: Place[], champion: number, role: Role): FixtureGame {
  const from = places.find((place) => place.champion?.id === champion)?.role
  const there = places.find((place) => place.role === role)?.champion?.id
  const roles: Record<number, Role> = { ...game.roles, [champion]: role }
  if (from && there !== undefined && there !== champion) roles[there] = from
  return { ...game, roles }
}
