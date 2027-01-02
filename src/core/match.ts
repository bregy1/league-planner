import { REGION_IDS, type RegionId } from './regions'

/** spec: STAT-002 — the ranked queues: solo, flex and Ranked 5s. A queue that is not here never counts by itself. */
export const COUNTED_QUEUES = { 420: 'solo', 440: 'flex', 710: 'fives' } as const
/** The queues that have a rank. */
export type RankQueue = (typeof COUNTED_QUEUES)[keyof typeof COUNTED_QUEUES]
/** `tournament`: a game with a tournament code, whatever its queue. */
export type QueueName = RankQueue | 'tournament'
/** Clash is played with tournament codes as well, and does not count. */
export const CLASH_QUEUES = [700, 720]

export const RANK_QUEUES = ['solo', 'flex', 'fives'] as const satisfies readonly RankQueue[]
export const QUEUES = [...RANK_QUEUES, 'tournament'] as const satisfies readonly QueueName[]

/** spec: STAT-034 — games that are listed when the player asks for them, and never count. */
export const MODES = ['normal', 'aram', 'arena', 'urf', 'other'] as const
export type Mode = (typeof MODES)[number]
const MODE_QUEUES: Record<number, Mode> = {
  ...{ 400: 'normal', 430: 'normal', 480: 'normal', 490: 'normal' },
  ...{ 100: 'aram', 450: 'aram', 2400: 'aram' },
  ...{ 1700: 'arena', 1710: 'arena' },
  ...{ 76: 'urf', 900: 'urf', 1010: 'urf', 1900: 'urf' },
}
/** Riot adds queues now and then. One that is not known here is "Other mode", or Arena when it has places. */
export const modeName = (queueId: number, place: number | null = null): Mode => MODE_QUEUES[queueId] ?? (place === null ? 'other' : 'arena')
/** No normals either: custom games, Clash and the tutorials. */
export const UNLISTED_QUEUES = [0, ...CLASH_QUEUES, 2000, 2010, 2020]

/** The queue of a game that counts. */
export const queueName = (queueId: number): QueueName => COUNTED_QUEUES[queueId as keyof typeof COUNTED_QUEUES] ?? 'tournament'

export const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const
export type Role = (typeof ROLES)[number]

/** Only `finished` games count: not remakes, and not games Riot broke off. */
export type Outcome = 'finished' | 'remake' | 'aborted'

export interface MatchPlayer {
  /** Riot's number of the player in this match, from 1. */
  number: number
  puuid: string
  riotId: string | null
  side: number
  role: Role | null
  championId: number
  championName: string
  win: boolean
  kills: number
  deaths: number
  assists: number
  cs: number
  vision: number
  /** Level of the account at that time. Null when Riot does not say it. */
  level: number | null
  /** Number of the icon of the account at that time. spec: STAT-031 */
  icon: number | null
  /** The place in an Arena game. spec: STAT-034.S3 */
  place: number | null
}

export interface Match {
  id: string
  queueId: number
  /** It was played with a tournament code. */
  tournament: boolean
  startedAt: number
  seconds: number
  patch: string
  outcome: Outcome
  players: MatchPlayer[]
}

/** spec: A-34 — what is kept from the course of a match. One value per minute, for each player. */
export interface Course {
  /** Milliseconds since the start of the match. */
  times: number[]
  players: { number: number; gold: number[]; cs: number[]; xp: number[]; level: number[] }[]
  /** spec: ACC-018 — in the order they happened. Missing when they are not known, as in every course stored before this was read. */
  kills?: Kill[]
  /**
   * In the order they happened. Missing in every course stored before this was read, null when Riot's answer had none that can be
   * read. They are not checked yet: see `trueTaken`. spec: GAME-012
   */
  taken?: Taken[] | null
}

export const OBJECTIVES = ['baron', 'dragon', 'riftHerald', 'horde', 'tower', 'inhibitor'] as const
export type Objective = (typeof OBJECTIVES)[number]
export const DRAKES = ['AIR', 'EARTH', 'FIRE', 'WATER', 'HEXTECH', 'CHEMTECH', 'ELDER'] as const
export const LANES_OF_TOWERS = ['TOP', 'MID', 'BOT'] as const
/** An objective that fell. */
export interface Taken {
  /** Milliseconds since the start of the match. */
  at: number
  what: Objective
  /** That took it. */
  side: number
  /** Which drake, or the lane of a tower or an inhibitor, when Riot says it. */
  kind?: (typeof DRAKES)[number] | (typeof LANES_OF_TOWERS)[number]
}

/** Players are Riot's numbers in this match. */
export interface Kill {
  /** Milliseconds since the start of the match. */
  at: number
  /** On Riot's map, from the bottom left. */
  x: number
  y: number
  /** Null for a tower, minions or monsters. */
  killer: number | null
  victim: number
  helpers: number[]
}

/** In seconds. A shorter game has no gold at 15 minutes. */
export const MINUTE_15 = 15 * 60
/** Riot's minutes are never exact. */
const TOLERANCE = 30_000

/** What each player has at 15 minutes, by their number. Empty when the course has no such minute. */
export function at15({ times, players }: Course): Map<number, { gold: number; cs: number; xp: number }> {
  const distance = (time: number) => Math.abs(time - MINUTE_15 * 1_000)
  const minute = times.reduce((best, time, index) => (distance(time) < distance(times[best]!) ? index : best), 0)
  if (times.length === 0 || distance(times[minute]!) > TOLERANCE) return new Map()
  return new Map(players.map(({ number, gold, cs, xp }) => [number, { gold: gold[minute]!, cs: cs[minute]!, xp: xp[minute]! }]))
}

/** spec: STAT-009 — the gold of each player at 15 minutes. */
export const goldAt15 = (course: Course): Map<number, number> => new Map([...at15(course)].map(([number, { gold }]) => [number, gold]))

/** spec: STAT-008 — "16.24" and "16.24.1" belong to season 16. The newest of the given patches decides. */
export function seasonOf(...patches: (string | null | undefined)[]): number | null {
  const seasons = patches.flatMap((patch) => (patch ? [Number.parseInt(patch)] : []))
  return seasons.length > 0 ? Math.max(...seasons) : null
}
const FIRST_YEAR = 2010
/** spec: A-93 — from this moment on its matches are asked for. Season 16 was 2026. */
export const seasonStart = (season: number) => Date.UTC(FIRST_YEAR + season, 0, 1)
/** What a season is called: in Riot's words that of the patches 16.x is 2026 (A-93). spec: STAT-032, STAT-033 */
export const yearOf = (season: number) => FIRST_YEAR + season
/** Good enough as long as no patch is known. */
export const seasonAt = (time: number) => new Date(time).getUTCFullYear() - FIRST_YEAR

export interface Owner {
  puuid: string | null
  name: string
  tag: string
}

/**
 * spec: ACC-013.S2 — finds an account in a match. Riot's player IDs change with the key,
 * so a match stored with an earlier key is searched by the name the player had in it.
 */
export function findPlayer(match: Match, owner: Owner): MatchPlayer | undefined {
  return (
    match.players.find((player) => player.puuid === owner.puuid) ??
    match.players.find((player) => player.riotId !== null && sameRiotId(player.riotId, `${owner.name}#${owner.tag}`))
  )
}

export function sameRiotId(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

/** Of a match ID. */
export const numberOf = (id: string) => parts(id).number

/** "EUW1_7123456789": the numbers of one server grow with time. */
function parts(id: string): { server: string; number: number } {
  const [server = '', number = ''] = id.split('_')
  return { server, number: Number(number) }
}

/**
 * spec: ACC-009 — the newest match of all accounts together.
 * Numbers of different servers cannot be compared. There the server comes first whose last loaded match
 * is the most recent, or from which nothing has been loaded yet.
 */
export function nextMatch(ids: string[], lastLoaded: ReadonlyMap<string, number>): string | undefined {
  const newest = new Map<string, { id: string; number: number }>()
  for (const id of ids) {
    const { server, number } = parts(id)
    if (number > (newest.get(server)?.number ?? -1)) newest.set(server, { id, number })
  }
  let best: { id: string; time: number } | undefined
  for (const [server, { id }] of newest) {
    const time = lastLoaded.get(server) ?? Infinity
    if (!best || time > best.time) best = { id, time }
  }
  return best?.id
}

/** Far away from the newest one. When both fail, it is Riot and not the match. */
export function oldestMatch(ids: string[]): string | undefined {
  return ids.toSorted((a, b) => parts(a).number - parts(b).number)[0]
}

export const serverOf = (id: string) => parts(id).server

/** A match stays on the server it was played on, also when the account has moved since. */
export function regionOfMatch(id: string, ownerRegion: RegionId): RegionId {
  return REGION_IDS.find((region) => region === serverOf(id).toLowerCase()) ?? ownerRegion
}
