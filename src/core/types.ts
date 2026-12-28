// The only types the screens and the app core share.
import type { QueueName, Role } from './match'
import type { RegionId } from './regions'

export const SOURCES = ['riot', 'dataDragon'] as const
export type SourceId = (typeof SOURCES)[number]

export type Problem = 'offline' | 'timeout' | 'limit' | 'server' | 'rejected' | 'notFound' | 'unexpected'

export interface SourceRecord {
  source: SourceId
  lastSuccessAt: number | null
  lastErrorAt: number | null
  lastError: Problem | null
  /** What the source calls its current version, such as the game patch. */
  version: string | null
  versionAt: number | null
}

export interface SourceStatus extends SourceRecord {
  state: 'never' | 'working' | 'failing'
}

export interface Status {
  patch: string | null
  storedMatches: number
  sources: SourceStatus[]
}

export interface Rank {
  tier: string
  /** I to IV. Riot also sends one for the tiers above Diamond, where it means nothing. */
  division: string
  points: number
}

export interface Account {
  id: string
  name: string
  tag: string
  region: RegionId
  selected: boolean
  /** Riot does not know this Riot ID any more (SET-004). */
  notFound: boolean
  rank: Rank | null
}

export interface Progress {
  /** Matches of the accounts in the sidebar, stored and still to be loaded. */
  stored: number
  open: number
  /** Given up after three tries. */
  unavailable: number
}

export interface SyncState extends Progress {
  /** Looking for matches or loading them. */
  running: boolean
  /** spec: ACC-014 — matches of the current season with and without gold at 15 minutes, while it is being loaded. */
  gold: { stored: number; open: number } | null
  /** Expected end of the running load. */
  doneAt: number | null
  /** Riot asked for a break until then. */
  waitingUntil: number | null
  lastAt: number | null
  /** The update ended because of a fault in the app or on this PC, not at Riot. */
  failed: boolean
}

/** spec: A-30 */
export const PERIODS = ['days30', 'days60', 'season', 'all'] as const
export type Period = (typeof PERIODS)[number]

/** spec: STAT-007 — null means all. */
export interface Filters {
  period: Period
  queue: QueueName | null
  role: Role | null
}

export const MEASURE_NAMES = ['winRate', 'kda', 'cs', 'gold', 'vision'] as const
export type Measure = (typeof MEASURE_NAMES)[number]

export interface KeyNumber {
  measure: Measure
  digits: number
  /** In how many games the value is known. */
  games: number
  /** Null when it is known in no game. */
  all: number | null
  /** Over the last 20 games, or null when there are fewer. */
  last: number | null
  /** Null when there are too few games to compare. */
  difference: number | null
}

export interface Champion {
  id: number
  name: string
}

export interface RecentGame {
  id: string
  win: boolean
  champion: Champion
  opponent: Champion | null
  role: Role | null
  kills: number
  deaths: number
  assists: number
  kda: number
  cs: number
  /** Difference to the lane opponent at 15 minutes. */
  gold: number | null
  vision: number
  queue: QueueName
  accountId: string
  startedAt: number
}

/** spec: STAT-016 — a key number of one champion next to the one over all champions. */
export interface ComparedNumber {
  measure: Measure
  digits: number
  /** In how many games with this champion the value is known. */
  games: number
  value: number | null
  average: number | null
  difference: number | null
}

export interface Enemy {
  champion: Champion
  role: Role | null
}

/** spec: STAT-017 */
export const OPPONENTS = ['lane', 'jungler', 'any', 'duo'] as const
export type OpponentKind = (typeof OPPONENTS)[number]

export interface Matchup {
  key: string
  /** Two for a duo, else one. */
  champions: Champion[]
  /** The roles they played, the most frequent first. */
  roles: Role[]
  games: number
  wins: number
  losses: number
  winRate: number
  gold: number | null
}

/** Games of one kind. Without a game there is no win rate. Both rates are in percent and not rounded. */
export interface Situation<Key extends string = string> {
  key: Key
  games: number
  wins: number
  losses: number
  winRate: number | null
  /** spec: A-39 */
  range: [low: number, high: number] | null
}

export const LANES = ['ahead', 'even', 'behind'] as const
export const LENGTHS = ['under25', 'from25', 'from30', 'from35'] as const

export const GROUPINGS = ['champion', 'role', 'opponent', 'account', 'queue'] as const
export type Grouping = (typeof GROUPINGS)[number]

/** A row of the breakdown (STAT-012). */
export interface Group {
  /** Number of the champion, role, queue or account. Empty when there is no role or opponent. */
  key: string
  champion: Champion | null
  games: number
  wins: number
  losses: number
  winRate: number
  kda: number
  cs: number
  gold: number | null
  vision: number
  /** The last results, the newest at the end. */
  last: boolean[]
}

export type SortColumn = 'name' | Exclude<keyof Group, 'key' | 'champion'>

/** `filtered`: there are games, but none matches the filters. `champion`: none with this champion does. */
export type EmptyReason = 'noAccount' | 'noneTicked' | 'loading' | 'noGames' | 'notLoaded' | 'filtered' | 'champion'
export interface Empty {
  kind: 'empty'
  reason: EmptyReason
}

/** Where the numbers of a page come from (STAT-001.S3). */
export interface Scope {
  accounts: number
  games: number
  since: number
}

export type Overview =
  | Empty
  | (Scope & {
      kind: 'numbers'
      wins: number
      losses: number
      numbers: KeyNumber[]
      /** All that were played, the most played first (STAT-011). */
      mostPlayed: Group[]
      /** spec: STAT-020 — only what was played. */
      queues: Group[]
      roles: Group[]
      recent: RecentGame[]
    })

export type Statistics = Empty | (Scope & { kind: 'numbers'; matchups: Matchup[]; groups: Group[] })

export type ChampionPage =
  | Empty
  | (Scope & {
      kind: 'numbers'
      wins: number
      losses: number
      numbers: ComparedNumber[]
      matchups: Matchup[]
      /** `games`: in how many the gold difference is known. */
      lane: { games: number; rows: Situation<(typeof LANES)[number]>[] }
      length: Situation<(typeof LENGTHS)[number]>[]
      recent: RecentGame[]
    })

export type AddResult =
  | { ok: true; id: string; existed: boolean }
  /** `seconds`: when to try again, for the reason `wait`. */
  | { ok: false; reason: 'format' | 'notFound' | 'offline' | 'fault' | 'rejected' | 'existed' | 'wait'; seconds?: number }

export type DataProblem = 'unreadable' | 'newer' | 'blocked' | 'missing'

/** What the app finds in a folder the player chose (SET-009, SET-010). */
export type FolderChoice =
  | { kind: 'same' | 'network' | 'notAllowed' | 'notWritable' }
  /** `canMove` is false when the data in use could not be opened. */
  | { kind: 'free'; folder: string; canMove: boolean }
  /** It already holds data of this app. */
  | { kind: 'used'; folder: string; changedAt: number }

export const FOLDER_ACTIONS = ['move', 'empty', 'use'] as const
export type FolderAction = (typeof FOLDER_ACTIONS)[number]

export type FolderResult =
  /** `leftOver` is the old folder when something in it could not be deleted. */
  | { ok: true; leftOver: string | null }
  | { ok: false; reason: 'full' | 'notWritable' | 'different' | 'failed' | DataProblem }

export type AppState =
  /** `standard` as in `storage` below. */
  | { kind: 'dataProblem'; problem: DataProblem; file: string; standard: boolean; locale: string }
  /** `locale` is the regional format of Windows, for dates and numbers. It is not the language. */
  | {
      kind: 'ready'
      keyEnd: string | null
      /** Riot no longer accepts the stored key (SET-003). */
      keyRejected: boolean
      locale: string
      status: Status
      accounts: Account[]
      sync: SyncState
      /** The folder with the data. `standard` is the one in the Windows profile (SET-009). */
      storage: { folder: string; standard: boolean }
    }

export type KeyResult = { ok: true } | { ok: false; reason: 'rejected' | 'notChecked' | 'notStored' }

/** The fixed list of calls between the screens and the core. */
export interface Api {
  getState(): Promise<AppState>
  submitKey(input: string): Promise<KeyResult>
  openRiotPage(): Promise<void>
  /** The role is not used: this page does not show it (STAT-007.S5). */
  getOverview(filters: Filters, recentGames: number): Promise<Overview>
  getStatistics(filters: Filters, grouping: Grouping, opponents: OpponentKind): Promise<Statistics>
  getChampion(filters: Filters, championId: number, opponents: OpponentKind, recentGames: number): Promise<ChampionPage>
  addAccount(riotId: string, region: RegionId): Promise<AddResult>
  /** Gives an account that Riot no longer finds its current Riot ID. */
  reconnectAccount(id: string, riotId: string): Promise<AddResult>
  removeAccount(id: string): Promise<void>
  moveAccount(id: string, position: number): Promise<void>
  selectAccounts(ids: string[]): Promise<void>
  update(): Promise<void>
  /** Lets the player choose a folder, or takes the standard one. Null when they cancel. Changes nothing yet. */
  chooseFolder(standard: boolean): Promise<FolderChoice | null>
  /** Goes on with the folder that was chosen last. */
  changeFolder(action: FolderAction): Promise<FolderResult>
  /** Looks for the data again after a problem (SET-011.S2). */
  tryAgain(): Promise<void>
  onChange(listener: () => void): () => void
}
