// Normals, ARAM and Arena: numbers of their own, which count nowhere else. spec: MODE-001 to MODE-005
import { ROLES, type Role } from './match'
import { sortBy } from './sort'
import { kda, perMinute, type Game, type OtherGame } from './stats'
import { rounded } from './strengths'
import type { Champion, Score } from './types'

export const SHOWN_MODES = ['normal', 'aram', 'arena'] as const
export type ShownMode = (typeof SHOWN_MODES)[number]

/** An Arena game has several teams, and those of the own team are its partners. */
export interface ModeGame extends OtherGame {
  /** How many teams the Arena game had. 0 in every other mode. */
  teams: number
  partners: Champion[]
}

/** What any number of games add up to. */
export interface ModeSum {
  games: number
  wins: number
  kda: number
  /** The time in the game. One in which two own accounts were counts once. spec: MODE-001.S4 */
  seconds: number
}

export interface ModeResult extends Score {
  id: string
  win: boolean
  place: number | null
  champion: Champion
  opponent: Champion | null
}

/** One row of the table of all modes. */
export interface ModeLine extends ModeSum {
  /** Of the time of all modes and of ranked on the same days, in percent. spec: MODE-001.S2 */
  share: number
  /** The newest first. */
  last: ModeResult[]
  lastAt: number | null
}

export interface ModeRow extends ModeLine {
  /** How often the first place was reached. Only in Arena. */
  firsts: number
  /** With the most games first. */
  champions: ModeChampion[]
}

export interface ModeChampion extends ModeSum {
  champion: Champion
  lastAt: number
}

/** spec: MODE-003 */
export interface NormalChampion extends ModeChampion {
  role: Role | null
  cs: number
  /** Null without a ranked game with it. */
  ranked: { games: number; winRate: number } | null
}

export interface NormalRole {
  role: Role
  games: number
  wins: number
  /** Of the games with a role, in percent. */
  share: number
  /** The same of the ranked games. Null without one. */
  ranked: number | null
}

/** spec: MODE-004 */
export interface LabelRow {
  label: string
  games: number
  wins: number
}

/** One Arena game, as the page needs it to count by champion. */
export interface ArenaGame extends Score {
  win: boolean
  place: number
  teams: number
  /** How many players a team had. */
  size: number
  champion: Champion
  partners: Champion[]
  startedAt: number
}

export interface Modes {
  since: number
  /** Of the three modes together. */
  games: number
  seconds: number
  rows: Record<ShownMode, ModeRow>
  /** Ranked on the same days. Null without such a game. spec: MODE-001.S2 */
  ranked: ModeLine | null
  /** Played most in the three modes together. */
  mostPlayed: Champion
  normals: { champions: NormalChampion[]; roles: NormalRole[] }
  labels: LabelRow[]
  /** The newest first. */
  arena: ArenaGame[]
}

/** So many results of each mode. */
export const LAST = 10
/** spec: MODE-004.S2 */
export const LABEL_GAMES = 5

const sumBy = <T>(list: readonly T[], of: (each: T) => number) => list.reduce((sum, each) => sum + of(each), 0)
const winsIn = (games: readonly { win: boolean }[]) => games.filter(({ win }) => win).length
export const percent = (part: number, all: number) => (all === 0 ? 0 : (100 * part) / all)
const kdaOf = (games: readonly Score[]) =>
  rounded(kda(sumBy(games, ({ kills }) => kills), sumBy(games, ({ deaths }) => deaths), sumBy(games, ({ assists }) => assists)), 2)

function groupBy<T, K>(list: readonly T[], keyOf: (each: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>()
  for (const each of list) {
    const group = groups.get(keyOf(each))
    if (group) group.push(each)
    else groups.set(keyOf(each), [each])
  }
  return groups
}

const secondsOf = (games: readonly Game[] | readonly ModeGame[]) => sumBy([...new Map(games.map(({ matchId, seconds }) => [matchId, seconds])).values()], (each) => each)
const sumOf = (games: readonly Game[] | readonly ModeGame[]): ModeSum => ({ games: games.length, wins: winsIn(games), kda: kdaOf(games), seconds: secondsOf(games) })

/** The one with the most games first, and of two with as many the first by name. */
const mostFirst = <T extends { games: number; champion: Champion }>(rows: T[]) =>
  sortBy(sortBy(rows, ({ champion }) => champion.name, false), ({ games }) => games, true)

const byChampion = (games: readonly ModeGame[]) => [...groupBy(games, ({ champion }) => champion.id).values()]
const championsOf = (games: readonly ModeGame[]): ModeChampion[] =>
  mostFirst(byChampion(games).map((own) => ({ ...sumOf(own), champion: own[0]!.champion, lastAt: own[0]!.startedAt })))

/** The role with the most games. */
function roleOf(games: readonly ModeGame[]): Role | null {
  const played = (role: Role) => games.filter((game) => game.role === role).length
  const [most] = ROLES.toSorted((a, b) => played(b) - played(a))
  return played(most!) > 0 ? most! : null
}

/** spec: MODE-003 */
function normalsOf(games: readonly ModeGame[], ranked: readonly Game[]): Modes['normals'] {
  const inRanked = groupBy(ranked, ({ champion }) => champion.id)
  const champions = byChampion(games).map((own): NormalChampion => {
    const { champion, startedAt } = own[0]!
    const counted = inRanked.get(champion.id)
    return {
      ...sumOf(own),
      champion,
      lastAt: startedAt,
      role: roleOf(own),
      cs: rounded(perMinute(sumBy(own, ({ cs }) => cs), sumBy(own, ({ seconds }) => seconds)), 1),
      ranked: counted ? { games: counted.length, winRate: percent(winsIn(counted), counted.length) } : null,
    }
  })
  const [withRole, rankedWithRole] = [games.filter(({ role }) => role !== null), ranked.filter(({ role }) => role !== null)]
  const roles = ROLES.map((role): NormalRole => {
    const own = withRole.filter((game) => game.role === role)
    return {
      role,
      games: own.length,
      wins: winsIn(own),
      share: percent(own.length, withRole.length),
      ranked: rankedWithRole.length > 0 ? percent(rankedWithRole.filter((game) => game.role === role).length, rankedWithRole.length) : null,
    }
  })
  return { champions: mostFirst(champions), roles: sortBy(roles.filter(({ games }) => games > 0), ({ games }) => games, true) }
}

/** spec: MODE-004 */
function labelsOf(games: readonly ModeGame[], labelsFor: (championId: number) => Iterable<string>): LabelRow[] {
  const found = new Map<string, LabelRow>()
  for (const { champion, win } of games) {
    for (const label of labelsFor(champion.id)) {
      const row = found.get(label) ?? { label, games: 0, wins: 0 }
      found.set(label, { label, games: row.games + 1, wins: row.wins + Number(win) })
    }
  }
  return sortBy([...found.values()].filter(({ games }) => games >= LABEL_GAMES), ({ games }) => games, true)
}

const dayOf = (at: number) => new Date(at).setHours(0, 0, 0, 0)

/**
 * `games`: those of every mode in the chosen period, `ranked`: the ranked ones, both newest first. Null without a game of the
 * three modes. spec: MODE-001
 */
export function modesOf(games: readonly ModeGame[], ranked: readonly Game[], labelsFor: (championId: number) => Iterable<string>): Modes | null {
  const shown = games.filter(({ queue }) => SHOWN_MODES.some((mode) => mode === queue))
  const oldest = shown.at(-1)
  if (!oldest) return null
  // spec: MODE-001.S2 — of an account without one of these games nobody knows since when they were loaded.
  const since = new Map(shown.map(({ accountId, startedAt }) => [accountId, dayOf(startedAt)]))
  const beside = ranked.filter(({ accountId, startedAt }) => startedAt >= (since.get(accountId) ?? Infinity))
  const ofMode = (mode: ShownMode) => shown.filter(({ queue }) => queue === mode)
  const [seconds, rankedSeconds] = [secondsOf(shown), secondsOf(beside)]
  const lineOf = (own: readonly Game[] | readonly ModeGame[]): ModeLine => {
    const sum = sumOf(own)
    return {
      ...sum,
      share: percent(sum.seconds, seconds + rankedSeconds),
      last: own.slice(0, LAST).map((game) => {
        const { id, win, champion, opponent, kills, deaths, assists } = game
        return { id, win, champion, opponent, kills, deaths, assists, place: 'place' in game ? game.place : null }
      }),
      lastAt: own[0]?.startedAt ?? null,
    }
  }
  const row = (mode: ShownMode): ModeRow => {
    const own = ofMode(mode)
    return { ...lineOf(own), firsts: own.filter(({ place }) => place === 1).length, champions: championsOf(own) }
  }
  return {
    since: oldest.startedAt,
    games: shown.length,
    seconds,
    rows: { normal: row('normal'), aram: row('aram'), arena: row('arena') },
    ranked: beside.length > 0 ? lineOf(beside) : null,
    mostPlayed: championsOf(shown)[0]!.champion,
    normals: normalsOf(ofMode('normal'), ranked),
    labels: labelsOf(ofMode('aram'), labelsFor),
    arena: ofMode('arena').flatMap(({ win, place, teams, champion, partners, kills, deaths, assists, startedAt }) =>
      place === null ? [] : [{ win, place, teams, size: partners.length + 1, champion, partners, kills, deaths, assists, startedAt }],
    ),
  }
}

/** What Arena games of one size add up to, with one champion or with any. */
export interface ArenaNumbers {
  games: number
  /** The average place. */
  place: number
  /** How often the upper half was reached: what Riot calls won. */
  upper: number
  firsts: number
  kda: number
}
export interface ArenaChampion extends ArenaNumbers {
  champion: Champion
  lastAt: number
}
export interface ArenaSize {
  size: number
  teams: number
  games: number
}

/** The size that was played last comes first. spec: MODE-005.S1 */
export const arenaSizes = (games: readonly ArenaGame[]): ArenaSize[] => [...groupBy(games, ({ size }) => size)].map(([size, own]) => ({ size, teams: Math.max(...own.map(({ teams }) => teams)), games: own.length }))

/** The place in the middle. spec: MODE-005.S2 */
export const evenPlace = (teams: number) => (teams + 1) / 2

const arenaNumbers = (games: readonly ArenaGame[]): ArenaNumbers => ({
  games: games.length,
  place: rounded(sumBy(games, ({ place }) => place) / games.length, 1),
  upper: winsIn(games),
  firsts: games.filter(({ place }) => place === 1).length,
  kda: kdaOf(games),
})

export type ArenaPlaces = { place: number; games: number }[]

/** The games of one size. `championId`: what stands beside the champions counts only the games with this one. spec: MODE-005 */
export function arenaOf(games: readonly ArenaGame[], { size, teams }: ArenaSize, championId: number | null) {
  const all = games.filter((game) => game.size === size)
  const chosen = championId === null ? all : all.filter(({ champion }) => champion.id === championId)
  const rowsOf = (entries: readonly { champion: Champion; game: ArenaGame }[]): ArenaChampion[] =>
    mostFirst(
      [...groupBy(entries, ({ champion }) => champion.id).values()].map((own) => ({
        ...arenaNumbers(own.map(({ game }) => game)),
        champion: own[0]!.champion,
        lastAt: own[0]!.game.startedAt,
      })),
    )
  return {
    all: arenaNumbers(all),
    champions: rowsOf(all.map((game) => ({ champion: game.champion, game }))),
    /** Of the chosen champion, or of all. */
    games: chosen.length,
    places: Array.from({ length: teams }, (_, i) => ({ place: i + 1, games: chosen.filter(({ place }) => place === i + 1).length })),
    upper: winsIn(chosen),
    // spec: MODE-005.S4
    partners: rowsOf(chosen.flatMap((game) => game.partners.map((champion) => ({ champion, game })))),
  }
}
