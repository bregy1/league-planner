// The only types the screens and the app core share.
import type { NotesChange, PreparationNotes, PreparationPage } from './preparation'
import type { Site } from './links'
import type { StrengthsPage, TeamStrengths } from './strengths'
import type { StrongPage, StrongQuery } from './strong'
import type { AnswersPage, AnswersQuery, DuoQueue, DuosPage, LaneId, PairsPage, PairsQuery, RulesPage } from './synergy'
import type { TeamCheck } from './teamCheck'
import type { GapsAnswer } from './gaps'
import type { Labelled, NameProblem } from './labels'
import type { LeagueStatus, PageEntry, PageNews, PagePart, PagePreview, PageResult } from './leagueMatch'
import type { PageMatch, PageOfTeam } from './leaguePage'
import type { LpOfGame } from './lp'
import type { Mode, QueueName, RankQueue, Role } from './match'
import type { RegionId } from './regions'
import type { PastPeak, PastSeasons, PastState, RankHistory } from './seen'
import type { AnalysisPage, TeamChoices } from './analysis'
import type { MatchGames, TournamentPage } from './tournament'
import type { Asked, AskPage, ReadResult } from './ask'
import type { ChatAbout, ChatChoices, ChatList, ChatPage, ChatText } from './chat'
import type { DeveloperPage, PublishResult, Rated } from './feedback'
import type { PromptKind } from './prompts'
import type { OwnAi, OwnAiInput, OwnAiResult } from './ownAi'
import type { BlindRow } from './blind'
import type { LaneCounters } from './laneCounters'
import type { BackKind, DeletedEntry, EntryNews, EntryPage, MatchWriter, OpenPage, SharedPoolRow } from './entry'
import type { DraftPage, Fixture, FixtureGame, FixtureInput, FixturesPage, SaveFixtureResult } from './fixture'
import type { RiotResults } from './results'
import type { GameDetail } from './game'
import type { GuestInfo, GuestResult, GuestsPage } from './guest'
import type { LiveGamePage, LiveSite, LiveWhom } from './live'
import type { Minutes } from './minutes'
import type { Modes } from './modes'
import type { RealityCheck } from './reality'
import type { CodeFor, CodeResult, MadeCode, ForOthersAnswer, OwnerResult, Sharing, SharingProgress } from './sharing'
import type { SaveTeamResult, Squad, Team, TeamInput, TeamsPage } from './team'

export const SOURCES = ['riot', 'dataDragon', 'opgg', 'lolalytics', 'communityDragon', 'metabot', 'alpineLeague', 'shared'] as const
/** Where the numbers over everybody come from (ADR-0003). */
export const PUBLIC_SOURCES = ['opgg', 'lolalytics'] as const
export type PublicSource = (typeof PUBLIC_SOURCES)[number]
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

/** What is being fetched right now, one thing at a time: own accounts, then a team, then the shared database, then public numbers. spec: SET-028 */
export type Fetching =
  | { kind: 'own' }
  /** `name` is empty for the own team. `progress` is null where nothing counts the matches. */
  | { kind: 'team'; name: string; progress: Progress | null }
  /** An account that somebody without a Riot key waits for. spec: TEAM-006 */
  | { kind: 'others'; progress: Progress | null }
  /** spec: LOOK-005, SET-028.S8 */
  | { kind: 'guest'; name: string; progress: Progress | null }
  /** Giving and taking with the shared database. spec: TEAM-011.S2 */
  | { kind: 'shared'; progress: SharingProgress | null }
  | { kind: 'public'; sources: SourceId[] }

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
  /** Set on an old one that counts while this season has none: the year of its season. spec: STAT-033.S5 */
  year?: number
}

/** The ranks of an account, by queue. A queue without a rank is left out. */
export type Ranks = Partial<Record<RankQueue, Rank>>

/** As Riot gives them. `games`: won and lost ones of this rank, left out when it does not say. */
export type FetchedRanks = Partial<Record<RankQueue, Rank & { games?: number }>>

/** The stored solo games of an account, over all seasons. spec: ACC-015, A-147 */
export interface SoloRecord {
  games: number
  wins: number
}

export interface Account {
  id: string
  name: string
  tag: string
  region: RegionId
  selected: boolean
  /** Riot does not know this Riot ID any more (SET-004). */
  notFound: boolean
  /** In solo queue. */
  rank: Rank | null
  /** spec: ACC-007, STAT-024 */
  ranks: Ranks
  /** The queues of which a counted game is stored. spec: STAT-002.S4 */
  queues: QueueName[]
  /** From the newest stored match. Null without one. spec: ACC-015 */
  level: number | null
  /** spec: STAT-031 — from the same match as the level. */
  icon: number | null
  solo: SoloRecord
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
/** One of the single choices, or the seasons ticked by hand. spec: STAT-032 */
export type Period = (typeof PERIODS)[number] | number[]

export interface SeasonGames {
  season: number
  games: number
}

/** The seasons with stored games of the ticked accounts, the newest first, and the one that is current. */
export interface Seasons {
  current: number | null
  seasons: SeasonGames[]
}

/** spec: STAT-007 — null means all. */
export interface Filters {
  period: Period
  queue: QueueName | null
  role: Role | null
}

/** spec: STAT-007.S1 */
export const FIRST_FILTERS: Filters = { period: 'season', queue: null, role: null }

export const MEASURE_NAMES = ['winRate', 'kda', 'cs', 'gold', 'vision'] as const
export type Measure = (typeof MEASURE_NAMES)[number]

/** What a KDA is made of, on average for one game. spec: STAT-025 */
export interface Score {
  kills: number
  deaths: number
  assists: number
}

export interface Champion {
  id: number
  name: string
}

/** spec: SCOUT-041 */
export interface OwnLabel {
  id: string
  name: string
  meaning: string
}

/** spec: SCOUT-038 to SCOUT-041 — what SCR-labels is built from. */
export interface LabelsPage {
  /** By name. `source`: what the source says, null when nothing. */
  champions: (Champion & Labelled)[]
  own: OwnLabel[]
  /** What was given by hand, the latest last. */
  given: { championId: number; label: string }[]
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
  /** These two are null where they say nothing: STAT-034.S3 */
  cs: number | null
  vision: number | null
  /** Difference to the lane opponent at 15 minutes. */
  gold: number | null
  /** Null when it is not known, and on the page of a champion, which does not list it. spec: STAT-045 */
  lp: LpOfGame | null
  /** One of the modes only when they were asked for. They do not count. spec: STAT-034 */
  queue: QueueName | Mode
  /** In an Arena game, in place of a win or a loss. */
  place: number | null
  accountId: string
  startedAt: number
}

/** spec: STAT-016 — a key number of one champion next to the one over all champions. */
export interface ComparedNumber {
  measure: Measure
  digits: number
  score: Score | null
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

export type Grouping = 'champion' | 'role' | 'account'

/** What the games with one champion, in one role or of one account add up to. spec: STAT-011, STAT-035.S4, STAT-038 */
export interface Group {
  /** Number of the champion, role or account. Empty when there is no role. */
  key: string
  champion: Champion | null
  games: number
  winRate: number
  kda: number
  score: Score
  gold: number | null
}

/** `filtered`: there are games, but none matches the filters. `champion`: none with this champion does. */
/** `waits`: this app has no Riot key, so the games come from the others. spec: TEAM-005 */
export type EmptyReason = 'noAccount' | 'noneTicked' | 'loading' | 'noGames' | 'notLoaded' | 'waits' | 'filtered' | 'champion'
export interface Empty {
  kind: 'empty'
  reason: EmptyReason
}

/** Whose profile a page shows, and the accounts that are not ticked there. spec: SCOUT-037 */
export interface ProfileChoice {
  player: string
  off: string[]
}

/** A player of a team or a guest, as their profile needs them. spec: SCOUT-037, LOOK-002 */
export interface Profile {
  name: string
  /** The person using the app, who has all own accounts. */
  me: boolean
  /** In the own team. */
  ours: boolean
  /** Null: a player of a team. */
  guest: GuestInfo | null
  accounts: Account[]
  /** When the account that is longest ago was looked at. Null: not every one yet. spec: SCOUT-008.S6 */
  lookedAt: number | null
}

/** Where the numbers of a page come from (STAT-001.S3). */
export interface Scope {
  accounts: number
  games: number
  since: number
}

/** What a profile has whatever its filters leave. */
interface OfTicked {
  /** Counted games of the period, whatever queue is chosen. spec: STAT-036 */
  byQueue: Record<'all' | QueueName, number>
  /** Of the one ticked account. Left out with several of them, and when no rank of it was ever seen. spec: STAT-030, STAT-033.S4 */
  history?: RankHistory
  /** Of all ticked accounts. `asked`: how the question to OP.GG went, by account, only while Riot knows it. spec: STAT-030 */
  past: PastSeasons & { asked: Record<string, PastState> }
  /** The match history. Without a counted game it can still have normals. spec: STAT-034.S6 */
  recent: RecentGame[]
  /** How many games it has. More than are counted with the normals. */
  listed: number
  /** How far the normals are, when they were asked for. spec: ACC-017 */
  normals?: NormalsState
}

export type Overview = OfTicked &
  (
    | Empty
    | (Scope & {
        kind: 'numbers'
        wins: number
        losses: number
        /** All that were played, the most played first (STAT-011). */
        mostPlayed: Group[]
        /** Points of the ticked accounts together, by champion, whatever the filters are. */
        mastery: Record<number, number>
        /** Champions with points and without one of these games. Empty while one queue is chosen. spec: STAT-011.S6 */
        unplayed: Champion[]
        /** Only what was played, the most played first. spec: STAT-035.S4 */
        roles: Group[]
      })
  )

/** The normal, ARAM and Arena games of the ticked accounts together. spec: ACC-017 */
export interface NormalsState {
  /**
   * `offer`: nobody asked for them. `loading`: also while they wait. `failed`: some are missing. `done`: as many as were
   * asked for, or all there are.
   */
  state: 'offer' | 'loading' | 'failed' | 'done'
  /** Games that count are still to come, and these are loaded first. */
  waiting: boolean
  /** False: without a key that Riot accepts nothing can be loaded. */
  hasKey: boolean
  loaded: number
  /** With those still to come. */
  expected: number
  doneAt: number | null
  /** All were asked for, and how many there are is not known yet. spec: ACC-017.S7 */
  listing: boolean
  /** What can be loaded next: how many games at most, and how long that takes, in milliseconds. Null when Riot has no more. */
  next: { games: number; ms: number } | null
}

/** spec: MODE-001 to MODE-006 */
export interface ModesPage {
  accounts: number
  modes: Modes | null
  /** Why there is nothing. `nothing`: none was loaded. `filtered`: none in the period. */
  reason: 'noAccount' | 'noneTicked' | 'nothing' | 'filtered' | null
  /** How far the loading is. Null without a ticked account. */
  normals: NormalsState | null
  /** The names of the labels that the player made. */
  names: Record<string, string>
}

/** What the games of an account add up to, or those of several together. spec: STAT-038.S2, STAT-038.S4 */
export interface AccountNumbers {
  games: number
  wins: number
  losses: number
  winRate: number
  kda: number
  /** The one played most, and its share of the games in percent. Null when no game has one. */
  role: { role: Role; share: number } | null
  /** The three played most. */
  champions: { champion: Champion; games: number }[]
  /** In the game. One that several of these accounts played counts once. spec: REAL-002.S3 */
  seconds: number
  lastAt: number
}

/** All accounts of a player, one below the other. spec: STAT-038 */
export interface SideBySide {
  /** In the order of the sidebar, also those that are not ticked. */
  rows: {
    id: string
    /** Of this season in Solo, and since when the app has been watching if nothing else is known. */
    peak: PastPeak | null
    since: number | null
    /** Null without a game. */
    numbers: AccountNumbers | null
  }[]
  /** The ticked ones together. */
  combined: AccountNumbers | null
  /** The ten that the ticked ones played most, and by the ID of an account what it did on them. spec: STAT-038.S5 */
  champions: { champion: Champion; all: Pick<Group, 'games' | 'winRate'>; by: Record<string, Pick<Group, 'games' | 'winRate'>> }[]
}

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

/** What the player can choose in place of the app (POOL-004). */
export const POOL_STATUSES = ['main', 'playing', 'bad', 'parked'] as const
export type PoolStatus = (typeof POOL_STATUSES)[number]
/** With one of these the player says: not for me. spec: POOL-012, DRAFT-022 */
export const HELD = ['bad', 'parked'] as const satisfies PoolStatus[]
export type Held = (typeof HELD)[number]

/** spec: POOL-007 */
export const GOAL = { least: 1, most: 200, standard: 20 } as const
export const NOTE_LENGTH = 200

/** spec: POOL-010 — what the player entered for a champion. A champion with a plan is in the learning plan, not in the pool. */
export interface PoolEntry {
  champion: Champion
  /** Null: the app sorts it by itself. */
  status: PoolStatus | null
  /** spec: POOL-011 — set when the player added the champion by hand. */
  role: Role | null
  /** 1 to 5 */
  rating: number | null
  plan: { goal: number; note: string; since: number } | null
}

/** spec: POOL-006 — the own rating is above, below or like the results; there is none; or there are too few games to say. */
export type RatingCheck = 'above' | 'below' | 'matches' | 'none' | 'few'
/** spec: POOL-006, CNTR-008.S4 — fewer own games say too little. */
export const FEW = 10
/** spec: POOL-005, POOL-006 — up to so many points from the average are about the same, or a bit apart. */
export const RATING_STEPS = { even: 0.7, bit: 2 }

/** spec: POOL-011 — what a champion can be added as. */
export const ADDED_STATUSES = ['main', 'playing'] as const
export type AddedStatus = (typeof ADDED_STATUSES)[number]

/** spec: POOL-001, POOL-002 — all rates are in percent and not rounded. */
export interface PoolRow {
  champion: Champion
  /** The role it was played in most. For an added champion with few games the chosen one (POOL-011.S6). */
  role: Role | null
  /** 0 for an added champion without a game (POOL-011.S2). */
  games: number
  wins: number
  losses: number
  /** Null without a game, like the next but one and the last play. */
  winRate: number | null
  /** Also there without a game, for the counters; the pool does not show it then. */
  estimate: number
  /** The estimate next to the average, in points. */
  difference: number | null
  range: [low: number, high: number]
  lastPlayedAt: number | null
  mastery: number | null
  rating: number | null
  check: RatingCheck
  status: PoolStatus
  /** The status is the player's choice, not the app's. */
  chosen: boolean
}

export type PoolColumn = 'name' | 'role' | 'games' | 'winRate' | 'estimate' | 'difference' | 'lastPlayedAt' | 'mastery' | 'rating' | 'check' | 'status'

/** spec: POOL-007 — games since the champion was added to the plan. */
export interface Learning {
  champion: Champion
  goal: number
  note: string
  games: number
  wins: number
  losses: number
  /** The last results, at most 10, the newest at the end. */
  last: boolean[]
  /** There is a game with it, also from before it was added. Only then does it have a page. */
  played: boolean
}

/** spec: POOL-008 — a hard lane opponent, a good start, or one not played for long. The record belongs to the reason. */
export interface Suggestion {
  champion: Champion
  reason: 'opponent' | 'start' | 'again'
  wins: number
  losses: number
  /** When it was last played, or last met as an opponent. */
  lastAt: number
}

export interface PoolNumbers {
  /** Weighted by age, in percent (POOL-002). */
  average: number
  /** The most played first. Without the champions of the learning plan. */
  rows: PoolRow[]
  /** spec: POOL-003 — one entry per role in the order of ROLES, the highest estimate first. */
  reliable: { role: Role; champions: Champion[] }[]
  /** Whose picture leads into the page (POOL-003.S4). */
  picture: Champion
  suggestions: Suggestion[]
}

/** spec: POOL-011 — what the dialog that adds a champion offers. */
export interface PoolOffer {
  /** Up to six champions with the most points that are neither Main, Playing nor in the learning plan. */
  mastered: { champion: Champion; points: number }[]
  /** The role offered first, by champion: where the player plays it most, else where everybody does. */
  roles: Partial<Record<number, Role>>
}

/** The plan is there even without any numbers (POOL-001.S7). */
export interface ChampionPool {
  plan: Learning[]
  numbers: Empty | (Scope & PoolNumbers & { kind: 'numbers'; offer: PoolOffer })
}

export type AddResult =
  | { ok: true; id: string; existed: boolean }
  /** `seconds`: when to try again, for the reason `wait`. */
  | { ok: false; reason: 'format' | 'notFound' | 'offline' | 'fault' | 'rejected' | 'existed' | 'wait'; seconds?: number }

export type DataProblem = 'unreadable' | 'newer' | 'blocked' | 'missing'

/** What the app finds in a folder the player chose (SET-009, SET-010). */
export type FolderChoice =
  | { kind: 'same' | 'network' | 'notAllowed' | 'inProgram' | 'notWritable' }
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

/** What a saved file or the present data holds. spec: SET-027.S1 */
export interface BackupNumbers {
  accounts: number
  matches: number
  teams: number
}
export type BackupSide = BackupNumbers & { changedAt: number }

export type SaveResult =
  | { ok: true; file: string; size: number; savedAt: number }
  /** `inUse`: the data file of the app, or a file that a program has open. */
  | { ok: false; reason: 'full' | 'notWritable' | 'inUse' | 'failed' }

export type RestoreProblem = 'damaged' | 'foreign' | 'newer' | 'inUse' | 'full' | 'notWritable' | 'failed'

/** What the chosen file holds, beside what is there now. Nothing has changed yet. */
export type SavedFile =
  /** `token` names this look: only the newest one can be brought back. */
  | { ok: true; token: number; file: string; saved: BackupSide; present: BackupSide }
  | { ok: false; file: string; reason: RestoreProblem }

export type RestoreResult =
  /**
   * The app now uses the data of the file. `kept`: the name, at this moment, of the file with the data of before. It ends in
   * ".held" when that could be neither named nor put back.
   */
  | { ok: true; kept: string }
  /** `stuck`: neither the new data could be opened nor the old one put back. */
  | { ok: false; reason: 'full' | 'notWritable' | 'failed' | 'stuck' | DataProblem }

export type AppState =
  /** `standard` as in `storage` below. */
  /** `previous`: a complete copy of the previous data, offered beside damaged data (SET-027.S6). */
  | { kind: 'dataProblem'; problem: DataProblem; file: string; previous?: { file: string; changedAt: number }; standard: boolean; locale: string }
  /** `locale` is the regional format of Windows, for dates and numbers. It is not the language. */
  | {
      kind: 'ready'
      /** The app or its page crashed in an earlier run, and the player has not been told. spec: SET-016.S2 */
      crashed: boolean
      keyEnd: string | null
      /** Riot no longer accepts the stored key (SET-003). */
      keyRejected: boolean
      /** An ended key is asked for on every page. spec: SET-030 */
      alwaysAskKey: boolean
      locale: string
      status: Status
      fetching: Fetching | null
      /** The activation code of this PC. spec: TEAM-001 */
      sharing: Sharing | null
      accounts: Account[]
      sync: SyncState
      /** The folder with the data. `standard` is the one in the Windows profile (SET-009). */
      storage: { folder: string; standard: boolean }
      update: UpdateState
      /** The own AI is writing. Its answer is lost when the folder changes or the app restarts now. spec: ASK-008.S7 */
      aiWriting: boolean
      /** A file of all data is being written, and what came of the last one since the start. spec: SET-026 */
      backup: { saving: boolean; saved: SaveResult | null }
    }

/** spec: SET-024 */
export interface UpdateState {
  /** The version that runs. */
  version: string
  /** False when the app was started from the source: then it never looks. */
  looks: boolean
  /** When a look was last answered. */
  checkedAt: number | null
  busy: 'checking' | 'loading' | 'restarting' | null
  /** The version that is being loaded. */
  loading: string | null
  /** How much of it has arrived, in whole percents. Null until the first part is there: a version that was loaded before needs no download. */
  progress: number | null
  /** The version that has arrived and waits to be installed. */
  ready: string | null
  /** The loaded file was taken away, so "Restart" did not close the app. */
  gone: boolean
  /** The last answer named nothing newer. */
  newest: boolean
  /** The look the player asked for, or their restart, did not work. */
  failed: boolean
  /** It did not work because the files of the published version are not there yet. */
  unfinished: boolean
}

export type KeyResult = { ok: true } | { ok: false; reason: 'rejected' | 'notChecked' | 'notStored' }

/** The fixed list of calls between the screens and the core. */
export const MARKS = ['hard', 'easy'] as const
/** spec: CNTR-009 */
export type Mark = (typeof MARKS)[number]

/** Whose results count in a matchup: only those of everybody, the own ones as well, or nothing else. spec: CNTR-013 */
export const RESULTS = ['all', 'with', 'mine'] as const
export type Results = (typeof RESULTS)[number]

/** One own champion against one lane opponent. All parts are points with one decimal, and they add up to `total`. */
export interface MatchupRow {
  champion: Champion
  opponent: Champion
  /** Win rate to expect, in percent (CNTR-004). Null when only own results count and there is no game (CNTR-013.S6). */
  total: number | null
  parts: {
    /** The player's average, in percent. Without own results 50. */
    average: number
    /** How far the estimate for the own champion is from the average. Without own results the champion in general, null when unknown. */
    champion: number | null
    /** The opponent in general. Null when unknown, like the next one. */
    opponent: number | null
    /** The merged matchup (CNTR-003). */
    matchup: number | null
    /** What the own games in it change. Null without a game, or when they do not count. */
    own: number | null
  }
  /** Opponent in general and merged matchup together. Null without public numbers for this pair. */
  lane: number | null
  /** What each source says about the pair, before the reduction. Only sources that know it. */
  sources: { source: PublicSource; games: number; edge: number; patch: string | null }[]
  /** Own games in it. */
  wins: number
  losses: number
  /** For how many percent of the result they count, if they do. Few and old games count little. */
  share: number
  /** Average gold difference at 15 minutes in own games. */
  gold: number | null
  mark: Mark | null
  note: string
  /** The player is bad at it: below all others, and never among the best. spec: POOL-012.S2 */
  held?: Held
}

/** What a page of this area says about its public numbers (CNTR-001.S1, CNTR-008, CNTR-012). */
export interface PublicState {
  /** Whether numbers are being fetched at the moment. */
  loading: boolean
  /** Champions of the pool that have numbers, and all that should have some. */
  loaded: number
  wanted: number
  /** Always both sources. `loadedAt` and `patch` are those of the oldest numbers in use on the page, null without any. */
  sources: { source: PublicSource; patch: string | null; loadedAt: number | null; failing: boolean }[]
}

/** A champion of the role against the enemy, with everybody's numbers. spec: CNTR-016 */
export interface GeneralRow extends MatchupRow {
  /** The player's games on it in this role. Null without one. */
  played: number | null
}

export interface CounterPick {
  kind: 'counter'
  results: Results
  role: Role
  /** Null when none was chosen and none was met in this role. */
  enemy: Champion | null
  /** The lane opponents met most in this role, nine at most. */
  often: Champion[]
  /** The pool in this role, the highest win rate to expect first. Empty without an enemy. */
  rows: MatchupRow[]
  /** The pool in this role, picked before the enemy is known. spec: CNTR-015 */
  blind: BlindRow[]
  /** Whether the pool has a champion with this main role. */
  hasPool: boolean
  public: PublicState
  /** Null without an enemy. `public` here is about the numbers of the enemy itself. spec: CNTR-016 */
  general: { rows: GeneralRow[]; public: PublicState } | null
}

/** An enemy pick of another lane than mine. spec: CNTR-017.S2 */
export interface BlindEnemy {
  role: Role
  champion: Champion
}

/** `few`: too few public games. `none`: its numbers are not loaded. spec: CNTR-017.S3, CNTR-017.S7 */
export type BlindVerdict = 'blind' | 'ok' | 'wait' | 'few' | 'none'

/** A champion of my lane, picked before the lane opponent is known. Win rates in percent, the rest in points. */
export interface BlindPickRow {
  champion: Champion
  /** In my pool for this lane. */
  pool: boolean
  /** My games on it in this lane. */
  record: { games: number; wins: number } | null
  verdict: BlindVerdict
  /** 0 to 1: how likely it is countered. */
  chance: number | null
  /** Win rate when the lane opponent answers with the best of seven. */
  blind: number | null
  /** Into each enemy pick. Null: no public number, which counts 0. */
  into: (number | null)[]
  /** All of `into` together. */
  sum: number
  /** My own results on it. Null where they do not count. */
  own: number | null
  /** blind + own + sum */
  total: number | null
  /** Public games behind the numbers. */
  games: number
  /** The player is bad at it: at the end, and never recommended. spec: POOL-012.S3 */
  held?: Held
}

export interface BlindPick {
  kind: 'blind'
  role: Role
  /** The role I play most. */
  mainRole: Role
  /** The enemy picks that count. */
  picks: BlindEnemy[]
  /** Whether my pool has a champion with this main role. */
  hasPool: boolean
  /** My pool with my own results, the best blind pick first. */
  mine: BlindPickRow[]
  /** Every champion of the lane, without them. */
  general: BlindPickRow[]
  average: number
  /** Of my pool in this lane, the first one whose numbers are not loaded. */
  ask: number | null
  /** Of the most played champions of the lane: how many have numbers. spec: CNTR-018.S1 */
  most: { loaded: number; wanted: number }
  /** Champions whose numbers are on their way. spec: CNTR-018.S3 */
  asked: number[]
  public: PublicState
}

/** spec: CNTR-016.S4, A-152 — with fewer public games against the enemy, a champion is none of the three at the top. */
export const ENOUGH = 1_000
/** spec: CNTR-005.S2 — closer together is a tie. */
export const TIE = 2
export const MATCHUP_NOTE_LENGTH = 500

/** spec: SET-025 */
export const LANGUAGES = ['en', 'de'] as const
export type Language = (typeof LANGUAGES)[number]

/** The pages, as the log names them. spec: SET-015 */
export const SCREENS = [
  'setup', 'dataProblem', 'overview', 'strengths', 'champion', 'game', 'pool', 'counter', 'blind', 'live', 'modes', 'reality', 'guests',
  'teams', 'facts', 'matches', 'match', 'player', 'profile', 'labels', 'docs', 'about', 'synergies', 'ai', 'settings',
] as const
export type Screen = (typeof SCREENS)[number]

/** What the page in front wants loaded until it is left: the most played champions of a role, or those without an answer. spec: CNTR-018, SYN-012.S6, POOL-016 */
export type PageWish = { kind: 'lane'; role: Role } | { kind: 'pairs'; lane: LaneId } | { kind: 'gaps'; role: Role }

export interface Api {
  getState(): Promise<AppState>
  /** The language of all texts, which is known before any data is open. spec: SET-025 */
  getLanguage(): Promise<Language>
  setLanguage(language: Language): Promise<void>
  /** spec: SET-030 */
  setAlwaysAskKey(always: boolean): Promise<void>
  submitKey(input: string): Promise<KeyResult>
  /** The code comes in here and never goes out again. spec: TEAM-001 */
  /** `isMe`: the player has said that they are the one the code was made for. */
  enterCode(input: string, isMe?: boolean): Promise<CodeResult>
  /** Looks again whether the code works. spec: TEAM-001.S5 */
  checkCode(): Promise<void>
  /** What to do with the accounts that somebody without a Riot key waits for. spec: TEAM-006 */
  answerForOthers(answer: ForOthersAnswer): Promise<void>
  /** False: it is still there. */
  removeCode(): Promise<boolean>
  /** The part for the owner of the database, until `closeOwner`. spec: TEAM-012 */
  openOwner(login: string): Promise<OwnerResult>
  closeOwner(): Promise<void>
  setUpTables(): Promise<OwnerResult>
  makeCodeFor(whom: CodeFor): Promise<MadeCode>
  newCodeFor(login: string): Promise<MadeCode>
  blockPerson(login: string): Promise<OwnerResult>
  /** Puts a code that was just made into the clipboard. */
  copyCode(code: string): Promise<void>
  openRiotPage(): Promise<void>
  /** The role is not used: this page does not show it (STAT-007.S5). `of`: the profile of this player instead of the own accounts. */
  /** `normals`: the match history lists them as well. spec: STAT-034 */
  getOverview(filters: Filters, recentGames: number, of?: ProfileChoice, normals?: boolean): Promise<Overview>
  /** Like `getOverview`, also for the accounts that are not ticked. spec: STAT-038 */
  getSideBySide(filters: Filters, of?: ProfileChoice): Promise<SideBySide>
  /** Normals, ARAM and Arena of the ticked accounts. They count nowhere else. spec: MODE-001 */
  getModes(period: Filters['period']): Promise<ModesPage>
  /** The page of the running game is in front, or not any more. Only while it is, Riot is asked. spec: LIVE-001 */
  watchLive(open: boolean): Promise<void>
  getLiveGame(): Promise<LiveGamePage>
  /** Searches anew, and leaves the game that was shown. */
  lookForGame(): Promise<void>
  /** By the numbers of two players of one team. spec: LIVE-003.S3 */
  swapLanes(gameId: string, first: number, second: number): Promise<void>
  /** spec: LIVE-006 */
  openLivePage(site: LiveSite, whom: LiveWhom): Promise<void>
  /** The newest of each ticked account, or more of them. spec: ACC-017 */
  loadNormals(of?: ProfileChoice, all?: boolean): Promise<void>
  /** What is loaded stays. spec: ACC-017.S2 */
  stopNormals(of?: ProfileChoice): Promise<void>
  /** Asks OP.GG for the past ranks of an account when it is due, or at once when the player tries again. spec: STAT-030 */
  loadPastRanks(accountId: string, again: boolean): Promise<void>
  /** Without a role in the filters: the one with the most games. spec: STAT-039 */
  getStrengths(filters: Filters, of?: ProfileChoice): Promise<StrengthsPage>
  /** Asks Riot for the kills of the games of that page, as far as it may still have them. Goes on where it stopped. spec: STAT-044 */
  loadKills(filters: Filters, of?: ProfileChoice): Promise<void>
  /** What is loaded stays. spec: STAT-044.S6 */
  stopKills(filters: Filters, of?: ProfileChoice): Promise<void>
  /** `OWN_TEAM` stands for the ID of the own team. `lineup`: as in `getAnalysis`. Null: the team does not exist any more. spec: SCOUT-050 */
  getTeamStrengths(teamId: string, lineup: string[]): Promise<TeamStrengths | null>
  /** spec: STAT-032 — of the ticked accounts, or of this player. */
  getSeasons(of?: ProfileChoice | null): Promise<Seasons>
  getChampion(filters: Filters, championId: number, opponents: OpponentKind, recentGames: number, of?: ProfileChoice): Promise<ChampionPage>
  /** spec: LOOK */
  getGuests(): Promise<GuestsPage>
  /** Adds them, and loads their newest games. `kept`: false deletes them by themselves later. spec: LOOK-001, LOOK-004 */
  lookUpGuest(riotId: string, region: RegionId, kept: boolean): Promise<GuestResult>
  /** A further account of the same person. spec: LOOK-006 */
  addGuestAccount(id: string, riotId: string, region: RegionId): Promise<GuestResult>
  removeGuestAccount(id: string, accountId: string): Promise<void>
  keepGuest(id: string, kept: boolean): Promise<void>
  removeGuest(id: string): Promise<void>
  /** Looks for new games of every guest now. spec: LOOK-005.S3 */
  updateGuests(): Promise<void>
  /** Loads the gold at 15 minutes of their games, or stops that. spec: LOOK-002.S4 */
  loadGuestGold(id: string, wanted: boolean): Promise<void>
  /** The lines about who is gone were read. spec: LOOK-004.S3 */
  closeGone(): Promise<void>
  /** Null: the player, their team or the guest does not exist any more. */
  getProfile(playerId: string): Promise<Profile | null>
  /** All games of the ticked accounts; the filters of other pages do not count (POOL-001.S4). */
  getPool(): Promise<ChampionPool>
  /** Null: the lane played most lately. spec: POOL-014, POOL-015 */
  getGaps(role: Role | null): Promise<GapsAnswer>
  /** Every champion of the game by name, for the learning plan. */
  getChampions(): Promise<Champion[]>
  /** The champions played in each role by everybody, the most played first. Empty while nothing was loaded. */
  getPlayedIn(): Promise<Partial<Record<Role, number[]>>>
  /** Null takes the rating away. */
  rateChampion(championId: number, rating: number | null): Promise<void>
  /** Null: the app sorts it by itself. Either way the champion leaves the learning plan. */
  setPoolStatus(championId: number, status: PoolStatus | null): Promise<void>
  /** spec: POOL-011 — puts a champion into the pool, also without a game. It leaves the learning plan. */
  addToPool(championId: number, status: AddedStatus, role: Role): Promise<void>
  /** Adds a champion to the learning plan, or changes goal and note of one that is in it. */
  savePlan(championId: number, goal: number, note: string): Promise<void>
  /** Null: the role played most, and the opponent met most in it. */
  getCounterPick(role: Role | null, enemyId: number | null, results: Results): Promise<Empty | CounterPick>
  /** `role` null: the one I play most. spec: CNTR-017 */
  getBlindPick(role: Role | null, picks: { role: Role; champion: number }[]): Promise<Empty | BlindPick>
  /** Loads the numbers of an enemy before all others, if they are due. spec: CNTR-001.S6 */
  loadEnemy(championId: number, role: Role): Promise<void>
  /** Null once the page is left. */
  wantOnPage(wish: PageWish | null): Promise<void>
  /** Loads the numbers of this champion for "In general" of SCR-blind, if they are due. spec: CNTR-018.S3 */
  loadChampion(championId: number): Promise<void>
  /** Asks for the page about the lane opponents of this enemy before all others, if it is due. spec: CNTR-019.S4 */
  loadLane(enemyId: number, role: Role): Promise<void>
  /** spec: CNTR-019 */
  getLane(enemyId: number, role: Role): Promise<Empty | LaneCounters>
  /** Opens the page of the source about this champion in the browser. spec: CNTR-019.S6 */
  openLanePage(championId: number): Promise<void>
  setMark(championId: number, opponentId: number, mark: Mark | null): Promise<void>
  /** An empty text takes the note away. */
  saveMatchupNote(championId: number, opponentId: number, note: string): Promise<void>
  /** `archived`: the team of the archive that is open, if one is. */
  getTeams(archived: string | null): Promise<TeamsPage>
  /** Stores a new team or changes one, and loads what is missing. */
  /** `before`: as it was when the form was opened. */
  saveTeam(team: TeamInput, before?: TeamInput): Promise<SaveTeamResult>
  removeTeam(id: string): Promise<void>
  /**
   * The teams and players whose pages are open now, so that their new games are looked for. Reading their data does not
   * say this. `open`: what several can work on at the same time, which is then looked for every two seconds.
   * spec: SCOUT-008, SCOUT-051, TEAM-011.S3
   */
  showing(teamIds: string[], playerIds: string[], open: OpenPage): Promise<void>
  /** Looks for new games of every player now. */
  renewTeam(id: string): Promise<void>
  /** Loads every game of the season for every player, not only the newest. */
  loadSeason(teamId: string): Promise<void>
  /** Null: from their games. */
  setPlayerRole(playerId: string, role: Role | null): Promise<void>
  /** Gives an account of a team that Riot does not find its correct Riot ID. `existed`: refused, because it is in this team already (SCOUT-005.S3). */
  correctRiotId(accountId: string, riotId: string): Promise<AddResult>
  /** The teams that can be analysed. spec: SCOUT-025 */
  getTeamChoices(): Promise<TeamChoices>
  /** One team or two; the own one always comes first, and `OWN_TEAM` stands for its ID. `lineup`: players who take the place of those in the first line-up. Null: none of the teams exists. */
  getAnalysis(teamIds: string[], lineup: string[], ownResults: boolean): Promise<AnalysisPage | null>
  /** The tournament games of one team or two, in this order. `OWN_TEAM` stands for the ID of the own team. spec: SCOUT-054 */
  getTournamentStats(teamIds: string[]): Promise<TournamentPage>
  /** The games of a match that can be opened in detail. spec: MATCH-014 */
  getMatchGames(fixtureId: string): Promise<MatchGames>
  /** Asks Riot for the minutes of these games that are still missing. spec: SCOUT-056.S6 */
  loadTournamentMinutes(teamIds: string[]): Promise<void>
  /** What is loaded stays. */
  stopTournamentMinutes(teamIds: string[]): Promise<void>
  /** The part "AI analysis" about the own team and this enemy. Null: one of them is not there. spec: ASK */
  getAsk(teamId: string, lineup: string[]): Promise<AskPage | null>
  setAsk(asked: Asked, question: string): Promise<void>
  /** The text of the prompt, to be read before it is copied. Null: there is nothing to ask. */
  getPrompt(teamId: string, lineup: string[], german: boolean): Promise<string | null>
  /** Puts it on the clipboard and says how long it is. */
  copyPrompt(teamId: string, lineup: string[], german: boolean): Promise<number | null>
  readAnswer(teamId: string, lineup: string[], pasted: string): Promise<ReadResult>
  /** Sends a text of `getPrompt` to the own AI. How it goes stands in `getAsk`. spec: ASK-008 */
  askOwnAi(text: string): Promise<void>
  cancelOwnAi(teamId: string): Promise<void>
  /** The chats with the own AI. spec: ASK-009 to ASK-013 */
  getChats(): Promise<ChatList>
  /** Null: it is not there any more. */
  getChat(id: string): Promise<ChatPage | null>
  getChatChoices(): Promise<ChatChoices>
  /** What stands before the first question, to be read before it is sent. */
  getChatText(about: ChatAbout, german: boolean): Promise<ChatText>
  /** Puts a text of `getChatText` with the question on the clipboard and says how long it is. */
  copyChatText(text: string, question: string): Promise<number | null>
  /** Sends it. The ID of the new chat, or null when nothing was sent. */
  startChat(text: string, question: string): Promise<string | null>
  askInChat(id: string, question: string): Promise<boolean>
  tryChatAgain(id: string): Promise<void>
  /** The last question, which has no answer. `isGone`: the chat had no other one. */
  takeBack(id: string): Promise<{ question: string; isGone: boolean } | null>
  removeChat(id: string): Promise<void>
  /** As long as the app runs. */
  restoreChat(id: string): Promise<void>

  /** What the player says about an answer in a chat or an analysis. False: it is not there any more. spec: ASK-016 */
  rateAnswer(id: string, rated: Rated, german: boolean): Promise<boolean>
  /** The part "Developer" of the settings. spec: SET-035 */
  getDeveloper(): Promise<DeveloperPage>
  /** Null: the place for the file was not chosen. */
  saveFeedback(): Promise<'saved' | 'failed' | null>
  copyFeedback(): Promise<void>
  /** For this PC only. Null drops it. */
  savePromptDraft(kind: PromptKind, draft: string | null): Promise<void>
  /** For everybody, with the login of the owner of the shared database, which is not kept. */
  publishPrompt(kind: PromptKind, text: string, login: string): Promise<PublishResult>
  /** Null: none is connected. The key is never given back. spec: ASK-007 */
  getOwnAi(): Promise<OwnAi | null>
  /** Asks the address with this key, and stores both only when it takes the key. */
  saveOwnAi(input: OwnAiInput): Promise<OwnAiResult>
  /** False: it was not stored. */
  chooseModel(model: string): Promise<boolean>
  /** False: something of it is still there. */
  removeOwnAi(): Promise<boolean>
  removeAnalysis(id: string): Promise<void>
  /** As long as the app runs. */
  restoreAnalysis(id: string): Promise<void>
  /** All matches of the team in its leagues. spec: MATCH */
  /** Who changed it last. Null without sharing. spec: TEAM-007.S1 */
  getEntryNews(kind: BackKind, id: string): Promise<EntryNews | null>
  /** Who overtook the player is not said again. */
  readEntryNews(kind: BackKind, id: string): Promise<void>
  /** The same for labels and rules, which have no page of their own: who overtook the player on one of them. */
  getOvertaken(page: EntryPage): Promise<string | null>
  readOvertaken(page: EntryPage): Promise<void>
  /** What can be brought back, the latest first. spec: TEAM-007.S4 */
  getDeleted(kind: BackKind): Promise<DeletedEntry[]>
  bringBackEntry(kind: BackKind, id: string): Promise<void>
  /** The champion pool of another player of the own team. spec: TEAM-007.S3 */
  getSharedPool(player: string): Promise<SharedPoolRow[]>
  getFixtures(): Promise<FixturesPage>
  /** A new one gets its first game. */
  saveFixture(input: FixtureInput): Promise<SaveFixtureResult>
  /** The team of a pasted page, as it is in the app. Null: it is not there. spec: IMP-001.S2 */
  getTeamOfPage(page: PageOfTeam): Promise<Team | null>
  /** What the app knows about a pasted page of a match. `ours`: which team is ours, as the player answered. spec: IMP-002 */
  previewMatchPage(match: PageMatch, ours: 0 | 1 | null): Promise<PagePreview>
  saveMatchPage(entry: PageEntry): Promise<PageResult>
  /** The page of this match, which is in the app already. spec: IMP-004.S6 */
  followMatchPage(fixtureId: string, match: PageMatch, ours: 0 | 1 | null): Promise<PageResult>
  /** What its league says about a match. Null without a page. spec: IMP-010 */
  getPageNews(fixtureId: string): Promise<PageNews | null>
  answerPage(fixtureId: string, part: PagePart, take: boolean): Promise<void>
  /** Null without a link of our team at the Alpine League. spec: IMP-009 */
  getLeagueStatus(): Promise<LeagueStatus | null>
  /** Asks it at once, unless that was done a moment ago. The answer comes with `onChange`. */
  lookAtLeague(): Promise<void>
  /** Who of a team plays. Null for a team of five or fewer: there is nothing to choose. spec: IMP-005 */
  getSquad(teamId: string, lineup: string[]): Promise<Squad | null>
  /** Who writes this match right now. Null without a code. spec: TEAM-008 */
  getWriter(fixtureId: string): Promise<MatchWriter | null>
  /** "Write myself", also when somebody else does. Resolves once the database has said so, or could not be reached. spec: TEAM-008.S2 */
  writeMatch(fixtureId: string): Promise<void>
  /** The match that is set live. spec: MATCH-013 */
  getLive(): Promise<Fixture | null>
  /** Takes the place of the one before. Null closes it: for all, or only here when somebody else set it live. spec: TEAM-008.S5 */
  setLive(fixtureId: string | null): Promise<void>
  removeFixture(id: string): Promise<void>
  setFixtureLineup(id: string, playerIds: string[]): Promise<void>
  /** At the end. The other side than in the game before picks first (MATCH-002.S1). */
  addGame(fixtureId: string): Promise<void>
  /** The later ones move up. The only one cannot be removed. */
  removeGame(fixtureId: string, number: number): Promise<void>
  saveGame(fixtureId: string, game: FixtureGame): Promise<void>
  /** Where the results of a match come from. Null before its day, and when nothing can be looked for. */
  getResults(fixtureId: string): Promise<RiotResults | null>
  /** Looks for its games at Riot at once. The answer comes with `onChange`. */
  lookNow(fixtureId: string): Promise<void>
  /** Null: this match or game does not exist any more. */
  getDraft(fixtureId: string, number: number, ownResults: boolean): Promise<DraftPage | null>
  /** The questions about an enemy before the draft. Null: there is no own team, or no such enemy. spec: DRAFT-023 */
  getPreparation(teamId: string, lineupIds: string[], ownResults: boolean): Promise<PreparationPage | null>
  getPreparationNotes(teamId: string): Promise<PreparationNotes>
  /** spec: DRAFT-024 */
  /** `seen`: the text that stood there when the typing began. */
  savePreparationNotes(teamId: string, change: NotesChange, seen?: NotesChange): Promise<void>
  /** `id`: of a game in a list of games. Null when it cannot be read. spec: GAME */
  getGame(id: string, of?: ProfileChoice): Promise<GameDetail | null>
  /** Of the same game. Null when it is not there any more. spec: GAME-005 */
  getMinutes(id: string): Promise<Minutes | null>
  /** Asks Riot when they are not stored. spec: GAME-006 */
  loadMinutes(id: string): Promise<Minutes | null>
  getReality(): Promise<RealityCheck>
  /** spec: SYN-002, SYN-004, SYN-005, SYN-007, SYN-008 */
  getSynergyPairs(query: PairsQuery): Promise<PairsPage>
  /** spec: SYN-012, SYN-013 */
  getStrong(query: StrongQuery): Promise<StrongPage>
  getSynergyAnswers(query: AnswersQuery): Promise<AnswersPage>
  getSynergyRules(): Promise<RulesPage>
  /** Null makes a new rule. */
  saveRule(id: string | null, they: string[], we: string[]): Promise<void>
  removeRule(id: string): Promise<void>
  /** Brings back the rules that came with the app. */
  restoreRules(): Promise<void>
  setCheck(check: TeamCheck, on: boolean): Promise<void>
  /** Null without a team of one's own. */
  getDuos(queue: DuoQueue): Promise<DuosPage | null>
  getLabels(): Promise<LabelsPage>
  /** spec: SCOUT-039 — gives a champion a label, or takes it away. */
  setLabel(championId: number, label: string, has: boolean): Promise<void>
  resetLabels(): Promise<void>
  /** spec: SCOUT-041 — null as ID makes a new one. */
  saveOwnLabel(id: string | null, name: string, meaning: string): Promise<{ id: string } | { problem: NameProblem }>
  deleteOwnLabel(id: string): Promise<void>
  /** Begins to work it out from the stored games. The progress and the result come with `onChange`. */
  workOutReality(): Promise<void>
  /** Opens the website of a source in the browser. */
  openSource(source: PublicSource): Promise<void>
  /** The guide for a champion in a role, to the browser or into the clipboard. The app core builds its address (CNTR-014). */
  openGuide(championId: number, role: Role): Promise<void>
  /** spec: ACC-016 — the page of this account at another site, in the browser. */
  openLink(accountId: string, site: Site): Promise<void>
  copyLinks(accountId: string): Promise<void>
  /** OP.GG's page with all players of the lineup of a team. */
  openTeamLinks(teamId: string): Promise<void>
  copyGuide(championId: number, role: Role): Promise<void>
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
  /** Lets the player choose a place and saves all data there. Null when they cancel. spec: SET-026 */
  saveData(): Promise<SaveResult | null>
  /** Lets the player choose a saved file and looks at it. Null when they cancel. Changes nothing yet. spec: SET-027 */
  chooseSavedFile(): Promise<SavedFile | null>
  /** Puts the data of the file that was chosen last in the place of the present data. */
  bringBack(token: number): Promise<RestoreResult>
  /** The chosen file is not wanted. */
  discardSavedFile(token: number): Promise<void>
  /** Only where the page about damaged data offers it. The screens cannot name a file. */
  usePreviousData(): Promise<void>
  /** Looks for the data again after a problem (SET-011.S2). */
  tryAgain(): Promise<void>
  /** Shows the log file in the file manager (SET-014.S2). */
  /** spec: SET-029 */
  isFriend(): Promise<boolean>
  openLog(): Promise<void>
  /** Shows the data file in the file manager (SET-022.S1). */
  openData(): Promise<void>
  /** Puts the report for an AI into the clipboard (SET-017). */
  copyLog(): Promise<void>
  /** The message about a crash is not shown any more (SET-016.S2). */
  dismissCrash(): Promise<void>
  /** A page is shown, for the log (SET-015). */
  openedScreen(screen: Screen): Promise<void>
  /** An error of the pages, for the log. The core keeps only what is safe (SET-014.S1). `fatal`: nothing of the page is left. */
  reportError(name: string, stack: string, fatal?: boolean): Promise<void>
  /** spec: SET-024.S4 — looks for a newer version now. What comes of it shows in the state. */
  checkForUpdate(): Promise<void>
  /** spec: SET-024.S2 — installs the version that has arrived, after the match that is being loaded. */
  restartForUpdate(): Promise<void>
  onChange(listener: () => void): () => void
}
