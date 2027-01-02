import Database from 'better-sqlite3'
import { and, count, countDistinct, desc, eq, gte, inArray, isNotNull, isNull, like, lt, lte, max, ne, not, or, sql, type SQL } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { alias } from 'drizzle-orm/sqlite-core'
import { randomUUID } from 'node:crypto'
import { closeSync, existsSync, openSync, readSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { z } from 'zod'
import { goldAt15, MINUTE_15, modeName, queueName, seasonOf, type Course, type QueueName, type Match, type MatchPlayer, type Role } from '../core/match'
import type { RegionId } from '../core/regions'
import type { ChampionStat, MatchupNote, PublicValue, StoredValue } from '../core/counters'
import type { GameAgainst } from '../core/draft'
import { LANE_QUEUES, laneSumsOf, type LaneSum } from '../core/laning'
import type { ModeGame } from '../core/modes'
import type { PastRank, SeenRank } from '../core/seen'
import type { Game, OtherGame } from '../core/stats'
import type { Kit, LabelChange } from '../core/traits'
import type { OwnLabel } from '../core/types'
import type { ChampionTier, PatchPair } from '../core/strong'
import type { StoredRule, SynergyStat } from '../core/synergy'
import type { TeamCheck } from '../core/teamCheck'
import {
  SOURCES,
  type Champion,
  type DataProblem,
  type Enemy,
  type Mark,
  type AddedStatus,
  type PoolEntry,
  type PoolStatus,
  type Problem,
  type Progress,
  type FetchedRanks,
  type Ranks,
  type SoloRecord,
  type PublicSource,
  type SourceId,
  type SourceRecord,
} from '../core/types'
import {
  account,
  answerRule,
  champion,
  championKit,
  championLabel,
  ownLabel,
  championStat,
  championTier,
  damageStat,
  guest,
  laneStat,
  mastery,
  match,
  matchCourse,
  matchPlayer,
  matchRaw,
  matchupNote,
  matchupStat,
  pastRank,
  rankLook,
  patchPair,
  poolEntry,
  publicLoad,
  sourceState,
  syncJob,
  synergyLoad,
  synergyStat,
  team,
  teamCheckState,
  teamPlayer,
} from './schema'
import { counted, hasTournamentCode, isAside, listedAside, notAside, ofGuests, onlyOfGuests } from './counted'
import { askAnew, pastRanks, rankLooks, replacePast, replaceRanks, seenRanks, withRanks, type AccountRow, type StoredLook } from './ranks'
import { bringTeamBack, createEntryStore, type EntryStore } from './entries'
import { createFixtureStore, type FixtureStore } from './fixtures'
import { createLeagueStore, type LeagueStore } from './leagues'
import { createStrengthStore, type StrengthStore } from './strengths'
import { createTournamentStore, type TournamentStore } from './tournament'
import { createAskStore, type AskStore } from './ask'
import { createChatStore, type ChatStore } from './chats'
import { createFeedbackStore, type FeedbackStore } from './feedback'
import { createPreparationStore, type PreparationStore } from './preparation'
import { createRenamed } from './renamed'
import { createLaneStore, type LaneStore } from './laneCounters'
import { createExchangeStore, type ExchangeStore } from './exchange'
import { createGameStore, type GameStore } from './games'
import { createRealityStore, type RealityStore } from './reality'
import { createGuestStore, type GuestStore } from './guests'
import { leaveGuests } from './guestAccounts'
import { createTeamStore, type TeamStore } from './teams'

/** spec: ACC-012.S2, ACC-014.S6 — after so many failed updates a match or its course is given up. */
export const MAX_TRIES = 3

export type { AccountRow }
export type AccountChange = Partial<Omit<typeof account.$inferSelect, 'id' | 'updatedAt' | 'position'>>

/** What the stored games say about an account. */
export interface AccountRecord {
  /** The finished solo games, over all seasons. spec: ACC-015.S7 */
  solo: SoloRecord
  /** The queues with a counted game. spec: STAT-002.S4 */
  queues: QueueName[]
}
/** So many sets of accounts keep their games in memory. */
const KEPT_GAMES = 200

export interface Link {
  accountId: string
  /** Number of the player in the match. */
  number: number
}

export interface ChampionRow extends Champion {
  key: string
}

export interface ChampionPoints {
  championId: number
  points: number
}

export interface CourseRow {
  matchId: string
  accountId: string
  tries: number
  state: 'stored' | 'open' | 'unavailable'
}

/** Everything is asynchronous, so that another database can take over later. */
/** spec: SYN-003 — the champion is asked for its partners in one other role. */
export interface SynergyLoad {
  championId: number
  role: Role
  partnerRole: Role
  askedAt: number
  loadedAt: number | null
  patch: string | null
  newerSince: number | null
}

export interface Store {
  /** Teams and the accounts only they need. */
  teams: TeamStore
  guests: GuestStore
  exchange: ExchangeStore
  fixtures: FixtureStore
  leagues: LeagueStore
  ask: AskStore
  chats: ChatStore
  feedback: FeedbackStore
  preparation: PreparationStore
  entries: EntryStore
  laneLeads: LaneStore
  reality: RealityStore
  /** One game in detail. spec: GAME */
  details: GameStore
  strengths: StrengthStore
  tournament: TournamentStore
  /**
   * spec: DRAFT-016, SCOUT-042, STAT-039 — adds the damage, the lanes and the measures of so many stored matches that are not
   * counted yet, and then looks for kills in so many stored courses. Returns how many it went through.
   */
  countDamage(limit: number, at: number, failed?: (error: unknown) => void): Promise<number>
  /** spec: ACC-015.S6, STAT-031.S4 — the level and the icon of every account that has matches from before the app kept them. */
  fillLevels(at: number): Promise<boolean>
  /** Damage to champions of each champion over the stored matches, and in how many games. */
  damage(): Promise<Map<number, DamageSum>>
  /** spec: SCOUT-042 — the lanes of every champion and role over the stored ranked matches. */
  lanes(): Promise<LaneSum[]>
  /** Matches from before are still to be counted for the lanes. */
  lanesCounting(): Promise<boolean>
  /** The counting failed twice: until the next start nothing says that it is counting. */
  lanesGivenUp(): void
  /** What the public sources say about these champions against the enemies of every role. spec: DRAFT-012 */
  matchupValues(championIds: number[]): Promise<StoredValue[]>
  /** Matches an own account played in, without normals. spec: SCOUT-010, STAT-034.S2 */
  countMatches(): Promise<number>
  /** The number by which the log names an account, a player, a team or a guest instead of its name. spec: SET-015.S3 */
  numberOf(kind: 'account' | 'player' | 'team' | 'guest', id: string): Promise<number>
  /** The own accounts in their order, also removed ones. */
  accounts(): Promise<AccountRow[]>
  /** Own accounts and those of teams, for who played a match. Never for an own page. */
  allAccounts(): Promise<AccountRow[]>
  /** `puuid`: null when Riot was not asked yet. */
  addAccount(values: { name: string; tag: string; region: RegionId; puuid: string | null }, at: number): Promise<string>
  changeAccount(id: string, change: AccountChange, at: number): Promise<void>
  /**
   * spec: SCOUT-051 — which days a page with this account was open. Leaves `updatedAt` as it is: that says when what is
   * exchanged between PCs changed, and this is only about this one.
   */
  noteOpened(id: string, opened: { openedOn: string | null; followedUntil: string | null }): Promise<void>
  /** Puts an account at a position among those that are not removed. */
  moveAccount(id: string, position: number, at: number): Promise<void>
  selectAccounts(ids: string[], at: number): Promise<void>
  forgetPlayerIds(at: number): Promise<void>
  /** Matches of an account that are stored or already on the list to be fetched, without normals. */
  knownMatches(accountId: string): Promise<Set<string>>
  addJobs(accountId: string, matchIds: string[], at: number, kind?: 'tournament' | 'normal'): Promise<void>
  /** spec: ACC-017 — what is known of the matches of an account, normals or not: `normals` are listed or still to be fetched. */
  normalIds(accountId: string): Promise<{ normals: Set<string>; others: Set<string> }>
  /** How many normals of each of these accounts are stored and still to be fetched. None is left out. */
  normals(accountIds: string[]): Promise<Map<string, { stored: number; open: number }>>
  openNormals(accountIds: string[]): Promise<{ matchId: string; accountId: string; tries: number }[]>
  /** What is still to be fetched is not wanted any more. */
  stopNormals(accountId: string, at: number): Promise<void>
  /** The games of these accounts with a tournament code, stored or still to be fetched. */
  tournamentIds(accountIds: string[]): Promise<Set<string>>
  /** Matches still to be fetched for these accounts, without normals. */
  openMatches(accountIds: string[]): Promise<{ matchId: string; accountId: string; tries: number; tournament: boolean | null }[]>
  progress(accountIds: string[]): Promise<Progress>
  /** The record of each of these accounts. None is left out. */
  records(accountIds: string[]): Promise<Map<string, AccountRecord>>
  /** All ranks of an account, in place of those stored before. True when the LP of a game can follow from it. spec: ACC-019 */
  saveRanks(accountId: string, ranks: FetchedRanks, at: number): Promise<boolean>
  /** Every look at a rank of these accounts that said something new, the oldest first. spec: STAT-045 */
  rankLooks(accountIds: string[]): Promise<StoredLook[]>
  /** What was seen of every account, by queue and season. spec: STAT-033 */
  seenRanks(): Promise<SeenRank[]>
  /** What OP.GG said about an account, the newest year first. spec: STAT-030 */
  pastRanks(accountId: string): Promise<PastRank[]>
  savePastRanks(accountId: string, ranks: PastRank[], at: number): Promise<void>
  /** How many matches are stored for each of these accounts, without normals. None is left out. */
  storedMatches(accountIds: string[]): Promise<Map<string, number>>
  /** Riot's answer for a stored match. */
  rawMatch(matchId: string): Promise<string | null>
  /** Stores a match completely or not at all, and takes it off the list of the linked accounts. */
  /** `from`: nobody who is in a match already gives up their place for what the others say. spec: TEAM-013.S2 */
  saveMatch(record: Match, raw: string, links: Link[], at: number, from?: 'others'): Promise<void>
  linkMatch(matchId: string, links: Link[], at: number, from?: 'others'): Promise<void>
  /** Counts a failed try for these accounts, but not when the last one was less than `pause` ago. */
  countTry(matchId: string, accountIds: string[], at: number, pause?: number): Promise<void>
  /** Matches of these accounts whose gold at 15 minutes is needed, newest first (ACC-014). */
  courses(accountIds: string[]): Promise<CourseRow[]>
  /** `fromRiot`: kills that it does not have are gone. Somebody else's may be from before they were kept. */
  saveCourse(matchId: string, course: Course, at: number, options?: { fromRiot?: boolean }): Promise<void>
  /** Like `countTry`, for the course of a match. */
  countCourseTry(matchId: string, at: number, pause?: number): Promise<void>
  /** Riot has the course no longer, so it is never asked for again. spec: GAME-006.S4 */
  giveUpCourse(matchId: string, at: number): Promise<void>
  /** Null before anything is known about patches. */
  currentSeason(): Promise<number | null>
  /** Counted games of these accounts, newest first. */
  games(accountIds: string[]): Promise<Game[]>
  /** The normal, ARAM and Arena games of these accounts, newest first. spec: STAT-034 */
  otherGames(accountIds: string[]): Promise<OtherGame[]>
  /** The same, with the teams of an Arena game. spec: MODE-005 */
  modeGames(accountIds: string[]): Promise<ModeGame[]>
  /** The enemies in the counted games of these accounts, by the ID of the game. Without a champion: in all of them. */
  enemies(accountIds: string[], championId?: number): Promise<Map<string, Enemy[]>>
  /** The counted games of these accounts in which one of these champions was on the other side. */
  gamesAgainst(accountIds: string[], championIds: number[]): Promise<GameAgainst[]>
  championVersion(): Promise<string | null>
  champion(id: number): Promise<ChampionRow | null>
  saveChampions(version: string, champions: ChampionRow[], at: number): Promise<void>
  /** Every champion by name: of the list, and any other one a stored match knows. */
  champions(): Promise<Champion[]>
  /** Replaces all points of the account. */
  saveMastery(accountId: string, points: ChampionPoints[], at: number): Promise<void>
  /** Of an account that now is another player: mastery, level, icon, the looks at the rank and what OP.GG said. */
  forgetPlayer(accountId: string, at: number): Promise<void>
  /** The points of these accounts added up, by champion. */
  mastery(accountIds: string[]): Promise<Map<number, number>>
  poolEntries(): Promise<PoolEntry[]>
  setRating(championId: number, rating: number | null, at: number): Promise<void>
  /** Takes the champion out of the learning plan. Null also forgets the role it was added with. */
  setPoolStatus(championId: number, status: PoolStatus | null, at: number): Promise<void>
  /** spec: POOL-011 — like a chosen status, with a chosen role. */
  addToPool(championId: number, status: AddedStatus, role: Role, at: number): Promise<void>
  /** A champion that is in the plan already keeps the date it was added. */
  savePlan(championId: number, goal: number, note: string, at: number): Promise<void>
  matchupNotes(): Promise<MatchupNote[]>
  setMark(championId: number, opponentId: number, mark: Mark | null, at: number): Promise<void>
  setMatchupNote(championId: number, opponentId: number, note: string, at: number): Promise<void>
  /** The champions of the current patch, with their names in the addresses. */
  championList(): Promise<ChampionRow[]>
  /** What the champions can do, each with the patch for which it was asked. */
  kits(): Promise<(Kit & { patch: string })[]>
  /** Takes the place of what was known about the champion. */
  saveKit(kit: Kit, patch: string, at: number): Promise<void>
  /** spec: SCOUT-039 — what was changed by hand, the latest last. */
  labelChanges(): Promise<LabelChange[]>
  /** Of one champion. Null takes the change back. */
  setLabels(championId: number, changes: (readonly [label: string, value: LabelChange['value'] | null])[], at: number): Promise<void>
  resetLabels(at: number): Promise<void>
  /** spec: SCOUT-041 */
  ownLabels(): Promise<OwnLabel[]>
  saveOwnLabel(label: Omit<OwnLabel, 'id'> & { id: string | null }, at: number): Promise<string>
  /** Every champion that has it loses it. */
  deleteOwnLabel(id: string, at: number): Promise<void>
  /** What the public sources say about these champions, each in one role, against the lane opponent. */
  publicValues(championIds: number[]): Promise<StoredValue[]>
  /** What the sources say about this champion in this role against its lane opponents, and about them against it. */
  valuesAround(championId: number, role: Role): Promise<StoredValue[]>
  /** What they say about every pair of this lane. */
  valuesIn(role: Role): Promise<StoredValue[]>
  championStats(): Promise<ChampionStat[]>
  /** spec: SYN-012, SYN-013 — of every patch that was loaded. */
  championTiers(): Promise<ChampionTier[]>
  /** The strongest pairs of the patches that are over. */
  patchPairs(): Promise<PatchPair[]>
  /** Adds them. A pair that is there already stays as it is. */
  savePatchPairs(pairs: PatchPair[], at: number): Promise<void>
  /** spec: SYN-003 */
  synergyStats(): Promise<SynergyStat[]>
  synergyLoads(): Promise<SynergyLoad[]>
  /** With `stats` they replace what the champion had with this role of partners. */
  saveSynergy(load: SynergyLoad, stats: SynergyStat[] | null, at: number): Promise<void>
  /** spec: SYN-005 */
  answerRules(): Promise<StoredRule[]>
  saveAnswerRules(rules: StoredRule[], at: number): Promise<void>
  restoreAnswerRules(ids: string[], at: number): Promise<void>
  checksOff(): Promise<TeamCheck[]>
  setCheck(check: TeamCheck, on: boolean, at: number): Promise<void>
  publicLoads(): Promise<PublicLoad[]>
  /**
   * Remembers a question, and with `values` or `stats` its answer in place of the earlier one. `tiers` are those of the
   * patch of the load and take the place of what was there for this patch.
   */
  savePublic(load: PublicLoad, answer: { values?: PublicValue[]; stats?: ChampionStat[]; tiers?: ChampionTier[] }, at: number): Promise<void>
  sources(): Promise<SourceRecord[]>
  recordSuccess(source: SourceId, at: number, version?: string): Promise<void>
  recordError(source: SourceId, at: number, problem: Problem): Promise<void>
  /** Writes everything into a new file, while the app goes on. spec: SET-026 */
  saveCopy(file: string): Promise<void>
  close(): void
}

export interface DamageSum {
  games: number
  physical: number
  magic: number
  pure: number
}


/** What is read of a stored answer of Riot for the damage. */
const damageAnswer = z.object({
  info: z.object({
    participants: z.array(
      z.object({
        championId: z.number().int().positive(),
        physicalDamageDealtToChampions: z.number().int().nonnegative(),
        magicDamageDealtToChampions: z.number().int().nonnegative(),
        trueDamageDealtToChampions: z.number().int().nonnegative(),
      }),
    ),
  }),
})

/** What is read of it for the lanes. Without `challenges` the match counts for nothing. */
const laneAnswer = z.object({
  info: z.object({
    queueId: z.number().int(),
    participants: z.array(
      z.object({
        teamId: z.number().int(),
        teamPosition: z.string(),
        championId: z.number().int().positive(),
        challenges: z
          .object({
            laningPhaseGoldExpAdvantage: z.number().optional(),
            laneMinionsFirst10Minutes: z.number().nonnegative().optional(),
            jungleCsBefore10Minutes: z.number().nonnegative().optional(),
          })
          .optional()
          .catch(undefined),
      }),
    ),
  }),
})

const levelAnswer = z.object({
  info: z.object({ participants: z.array(z.object({ participantId: z.number().int(), summonerLevel: z.number().int().optional(), profileIcon: z.number().int().optional() })) }),
})

export interface PublicLoad {
  source: PublicSource
  championId: number
  role: Role
  askedAt: number
  loadedAt: number | null
  patch: string | null
  games: number
  missing: boolean
  newerSince: number | null
}

export type OpenResult = { ok: true; store: Store } | { ok: false; problem: DataProblem }

/** Damaged content, or something outside the file such as a lock, missing rights or a full disk. */
function problemOf(error: unknown): DataProblem {
  const code = (error as { code?: string }).code ?? ''
  return /^SQLITE_(CORRUPT|NOTADB)/.test(code) ? 'unreadable' : 'blocked'
}

/** spec: SET-008 — looks at an existing file without changing it. */
function inspect(file: string, knownVersion: number, mayCreate: boolean): DataProblem | null {
  // A write-ahead log without its data file means that the data file was lost, not that this is a first start.
  if (!existsSync(file)) return existsSync(`${file}-wal`) ? 'unreadable' : mayCreate ? null : 'missing'
  // SQLite would treat an empty file as a new database and hide that data was lost.
  if (statSync(file).size === 0) return 'unreadable'
  let db: Database.Database | undefined
  try {
    db = new Database(file, { readonly: true, fileMustExist: true })
    if (db.pragma('quick_check', { simple: true }) !== 'ok') return 'unreadable'
    return Number(db.pragma('user_version', { simple: true })) > knownVersion ? 'newer' : null
  } catch (error) {
    return problemOf(error)
  } finally {
    db?.close()
  }
}

/** False when the beginning of a file says that it is longer than the file, or is no whole number of pages. */
function isWhole(header: Buffer, size: number): boolean {
  if (header.length < 100) return false
  const page = header.readUInt16BE(16) === 1 ? 65_536 : header.readUInt16BE(16)
  if (page < 512 || size % page !== 0) return false
  // The number of pages holds only while these two counters agree.
  return header.readUInt32BE(24) !== header.readUInt32BE(92) || size >= page * header.readUInt32BE(28)
}

/**
 * What stands against bringing a file back. It is to be a copy, because SQLite may write beside what it opens. spec: SET-027.S4
 */
export function examine(file: string, migrationsFolder: string): 'damaged' | 'foreign' | 'newer' | null {
  const size = statSync(file).size
  if (size === 0) return 'damaged'
  const header = Buffer.alloc(100)
  const handle = openSync(file, 'r')
  const read = readSync(handle, header)
  closeSync(handle)
  if (header.toString('latin1', 0, 16) !== 'SQLite format 3\0') return 'foreign'
  if (!isWhole(header.subarray(0, read), size)) return 'damaged'
  const migrations = readMigrationFiles({ migrationsFolder })
  let db: Database.Database | undefined
  try {
    db = new Database(file, { fileMustExist: true })
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') return 'damaged'
    // Each file of this app names the first migration by its time, whatever version wrote it.
    const table = db.prepare("select 1 from sqlite_master where type = 'table' and name = '__drizzle_migrations'").get()
    const first = table && db.prepare('select min(created_at) from __drizzle_migrations').pluck().get()
    if (first !== migrations[0]!.folderMillis) return 'foreign'
    return Number(db.pragma('user_version', { simple: true })) > migrations.length ? 'newer' : null
  } catch (error) {
    if (problemOf(error) === 'unreadable') return 'damaged'
    throw error
  } finally {
    db?.close()
  }
}

/** spec: ACC-013.S4, A-85 */
export const copyBeforeUpdate = (file: string) => join(dirname(file), `${basename(file, extname(file))}-before-update${extname(file)}`)

/** Complete under its name or not there at all, so a copy that was cut off never replaces a good one. */
function keepCopy(sqlite: Database.Database, file: string): void {
  const copy = copyBeforeUpdate(file)
  rmSync(`${copy}.new`, { force: true })
  // Unlike copying the file, this includes what is still in the log.
  sqlite.prepare('VACUUM INTO ?').run(`${copy}.new`)
  renameSync(`${copy}.new`, copy)
}

/**
 * Without `mayCreate`, a missing file is a problem and not a first start (SET-011). Without `copyFirst`, a file of an older
 * version is converted without a copy of it beside it: for a file that is a copy already. `failed` hears what went wrong.
 */
export function openStore(file: string, migrationsFolder: string, mayCreate = true, copyFirst = true, failed?: (error: unknown) => void): OpenResult {
  const version = readMigrationFiles({ migrationsFolder }).length
  const problem = inspect(file, version, mayCreate)
  if (problem) return { ok: false, problem }

  let sqlite: Database.Database | undefined
  try {
    sqlite = new Database(file)
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')
    // In KB. With the 2 MB of SQLite the players of 5,000 matches are read from the disk again for every page. spec: NFR-PERF-001
    sqlite.pragma('cache_size = -32000')
    const before = Number(sqlite.pragma('user_version', { simple: true }))
    // 0 is a file that was just created.
    if (copyFirst && before > 0 && before < version) keepCopy(sqlite, file)
    sqlite.function('has_tournament_code', hasTournamentCode)
    migrate(drizzle(sqlite), { migrationsFolder })
    sqlite.pragma(`user_version = ${version}`)
    return { ok: true, store: createStore(sqlite) }
  } catch (error) {
    sqlite?.close()
    failed?.(error)
    return { ok: false, problem: problemOf(error) }
  }
}

function createStore(sqlite: Database.Database): Store {
  const db = drizzle(sqlite)

  async function record(source: SourceId, values: Partial<typeof sourceState.$inferInsert>, at: number) {
    const set = { ...values, updatedAt: at }
    // The season follows the patch of Data Dragon as well.
    writeFor([], () => db.insert(sourceState).values({ id: randomUUID(), source, ...set }).onConflictDoUpdate({ target: sourceState.source, set }).run(), {
      matches: values.version !== undefined,
    })
  }

  type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

  /** Riot's number of the ranked solo queue. */
  const SOLO_QUEUE = 420
  /** The lane opponent. Without a role there is none, because null equals nothing. */
  const other = alias(matchPlayer, 'other')
  const isOpponent = and(
    eq(other.matchId, matchPlayer.matchId),
    ne(other.side, matchPlayer.side),
    eq(other.role, matchPlayer.role),
  )

  /** spec: SCOUT-010 — the matches an own account played in, also a removed one. */
  const ownMatches = db
    .select({ id: matchPlayer.matchId })
    .from(matchPlayer)
    .innerJoin(account, eq(account.id, matchPlayer.accountId))
    .innerJoin(match, eq(match.id, matchPlayer.matchId))
    .where(and(eq(account.own, true), notAside))

  /** spec: ACC-017 — on the list of what is still to be fetched, and not given up. */
  const openNormal = and(eq(syncJob.normal, true), lt(syncJob.tries, MAX_TRIES))
  function storedNormals(accountIds: string[]): Map<string, number> {
    const rows = db
      .select({ id: matchPlayer.accountId, n: count() })
      .from(matchPlayer)
      .innerJoin(match, eq(match.id, matchPlayer.matchId))
      .where(and(inArray(matchPlayer.accountId, accountIds), listedAside))
      .groupBy(matchPlayer.accountId)
      .all()
    return new Map(rows.map(({ id, n }) => [id!, n]))
  }

  /** Champions get their name as Data Dragon writes it, and until that is known, as Riot writes it in the match. */
  function championNames() {
    const names = new Map(db.select({ id: champion.riotId, name: champion.name }).from(champion).all().map((c) => [c.id, c.name]))
    return (id: number, name: string): Champion => ({ id, name: names.get(id) ?? name })
  }

  /** Names of champions that are only known from stored matches. */
  function matchNames(championIds?: number[]): Map<number, string> {
    const rows = db
      .selectDistinct({ id: matchPlayer.championId, name: matchPlayer.championName })
      .from(matchPlayer)
      .where(and(inArray(matchPlayer.matchId, ownMatches), championIds && inArray(matchPlayer.championId, championIds)))
      .all()
    return new Map(rows.map(({ id, name }) => [id, name]))
  }

  /** The pages of the teams ask for one set of accounts after the other, so more than one answer is kept. */
  const lastGames = new Map<string, { accountIds: string[]; games: Game[] }>()
  /** The results against the champions of an enemy: the same on every page about both teams, and at every step of a draft. */
  const lastMet = new Map<string, { accountIds: string[]; met: GameAgainst[] }>()
  /** Asked for with every state of the app, for one account after the other. */
  const lastRecords = new Map<string, AccountRecord>()
  let lastSeason: number | null | undefined
  let lastCount: number | undefined
  let lastChampions: Champion[] | undefined
  let answersAsOf = 0

  const changesSoFar = () => db.get<{ n: number }>(sql`select total_changes() as n`).n
  /** Every page asks for the same games and the season. SQLite counts all changes, so no kept answer can be out of date. */
  function forgetOldAnswers(): void {
    const changes = changesSoFar()
    if (changes === answersAsOf) return
    answersAsOf = changes
    lastGames.clear()
    lastMet.clear()
    lastRecords.clear()
    lastSeason = lastCount = lastChampions = undefined
  }

  /**
   * Writes something that changes the games of these accounts only, or of none, such as what the player enters. The answers for
   * all others stay, so that a page is there at once, also while matches are being loaded for hours: everything written for each
   * request goes through here. `matches`: the season and the number of matches may be others afterwards.
   */
  function writeFor(accountIds: string[], write: () => void, { matches = false } = {}): void {
    forgetOldAnswers()
    write()
    answersAsOf = changesSoFar()
    if (matches) lastSeason = lastCount = lastChampions = undefined
    for (const id of accountIds) lastRecords.delete(id)
    for (const kept of [lastGames, lastMet]) {
      for (const [key, last] of kept) if (accountIds.some((id) => last.accountIds.includes(id))) kept.delete(key)
    }
  }
  /** The games of these accounts that `which` allows, the latest first. */
  function readRows(accountIds: string[], which: SQL | undefined) {
    const named = championNames()
    const rows = db
      .select({
        id: matchPlayer.id,
        matchId: matchPlayer.matchId,
        accountId: matchPlayer.accountId,
        queueId: match.queueId,
        patch: match.patch,
        startedAt: match.startedAt,
        seconds: match.seconds,
        role: matchPlayer.role,
        championId: matchPlayer.championId,
        championName: matchPlayer.championName,
        win: matchPlayer.win,
        kills: matchPlayer.kills,
        deaths: matchPlayer.deaths,
        assists: matchPlayer.assists,
        cs: matchPlayer.cs,
        vision: matchPlayer.vision,
        place: matchPlayer.place,
        ownGold: matchPlayer.gold,
        opponentId: other.championId,
        opponentName: other.championName,
        otherGold: other.gold,
      })
      .from(matchPlayer)
      .innerJoin(match, eq(match.id, matchPlayer.matchId))
      .leftJoin(other, isOpponent)
      .where(and(inArray(matchPlayer.accountId, accountIds), which))
      .orderBy(desc(match.startedAt), desc(match.riotId), matchPlayer.number)
      .all()
    return rows
      // One game counts once, even if Riot gave two opponents the same role.
      .filter(({ id }, index) => id !== rows[index - 1]?.id)
      .map(({ accountId, championId, championName, opponentId, opponentName, ownGold, otherGold, ...row }) => ({
        ...row,
        accountId: accountId!,
        champion: named(championId, championName),
        opponent: opponentId === null ? null : named(opponentId, opponentName!),
        // spec: STAT-009
        gold: ownGold === null || otherGold === null ? null : ownGold - otherGold,
      }))
  }
  const readOthers = (accountIds: string[]): OtherGame[] => readRows(accountIds, listedAside).map(({ queueId, ...row }) => ({ ...row, queue: modeName(queueId, row.place) }))
  /** The counted games of these accounts, or only the one of this match. */
  const readGames = (accountIds: string[], riotMatchId?: string): Game[] =>
    readRows(accountIds, and(counted, riotMatchId === undefined ? undefined : eq(match.riotId, riotMatchId))).map(({ queueId, place: _place, ...row }) => ({
      ...row,
      queue: queueName(queueId),
    }))
  /** Gold changes one game only, and comes thousands of times in a row. So the others are not read again. spec: NFR-PERF-001 */
  function renewGame(accountIds: string[], riotMatchId: string): void {
    for (const kept of lastGames.values()) {
      if (!accountIds.some((id) => kept.accountIds.includes(id))) continue
      const renewed = new Map(readGames(kept.accountIds, riotMatchId).map((game) => [game.id, game]))
      kept.games = kept.games.map((game) => renewed.get(game.id) ?? game)
    }
  }
  const accountsIn = (matchId: string) =>
    db
      .select({ id: matchPlayer.accountId })
      .from(matchPlayer)
      .innerJoin(match, eq(match.id, matchPlayer.matchId))
      .where(eq(match.riotId, matchId))
      .all()
      .flatMap(({ id }) => id ?? [])

  /** Changes a part of what the player entered about a matchup. */
  function saveNote(championId: number, opponentId: number, values: { mark?: Mark | null; note?: string }, at: number) {
    const set = { ...values, updatedAt: at }
    writeFor([], () =>
      db.insert(matchupNote)
        .values({ id: randomUUID(), championId, opponentId, note: '', ...set })
        .onConflictDoUpdate({ target: [matchupNote.championId, matchupNote.opponentId], set })
        .run(),
    )
  }

  /** spec: POOL-010 — writes what the player entered and leaves the rest of the row. */
  function saveEntry(championId: number, set: Partial<typeof poolEntry.$inferInsert>, at: number): void {
    writeFor([], () =>
      db.insert(poolEntry)
        .values({ id: randomUUID(), championId, note: '', ...set, updatedAt: at })
        .onConflictDoUpdate({ target: poolEntry.championId, set: { ...set, updatedAt: at } })
        .run(),
    )
  }

  /** spec: STAT-008.S3 */
  async function currentSeason() {
    return seasonNow()
  }
  function seasonNow() {
    forgetOldAnswers()
    if (lastSeason !== undefined) return lastSeason
    // spec: SCOUT-010.S2
    const newest = db
      .select({ patch: match.patch })
      .from(match)
      .where(inArray(match.id, ownMatches))
      .orderBy(desc(match.startedAt))
      .limit(1)
      .get()
    const source = db
      .select({ version: sourceState.version })
      .from(sourceState)
      .where(eq(sourceState.source, 'dataDragon'))
      .get()
    return (lastSeason = seasonOf(newest?.patch, source?.version))
  }

  function link(tx: Tx, matchId: string, riotMatchId: string, links: Link[], at: number, from?: 'others') {
    lastCourses = undefined
    for (const { accountId, number } of links) {
      const row = tx.select({ own: account.own, removedAt: account.removedAt }).from(account).where(eq(account.id, accountId)).get()
      // Deleted in the meantime.
      if (!row) continue
      const isIn = () => tx.select({ id: matchPlayer.id }).from(matchPlayer).where(and(eq(matchPlayer.matchId, matchId), eq(matchPlayer.accountId, accountId))).get()
      if (from === 'others' && isIn()) continue
      // spec: SCOUT-010 — a shown account may take any place. A removed one only a free one or one of a team, and an
      // account of a team only a free one, so that no game disappears from the own pages.
      const ofTeams = tx.select({ id: account.id }).from(account).where(eq(account.own, false))
      const free = or(
        isNull(matchPlayer.accountId),
        eq(matchPlayer.accountId, accountId),
        row.own && !from ? inArray(matchPlayer.accountId, ofTeams) : undefined,
      )
      const shown = row.own && row.removedAt === null && !from
      tx.update(matchPlayer)
        .set({ accountId, updatedAt: at })
        .where(and(eq(matchPlayer.matchId, matchId), eq(matchPlayer.number, number), shown ? undefined : free))
        .run()
      tx.delete(syncJob)
        .where(and(eq(syncJob.riotMatchId, riotMatchId), eq(syncJob.accountId, accountId)))
        .run()
    }
  }

  /**
   * The last answer about the courses. While the gold is loaded it is needed for every request and for every look at
   * the progress, and with thousands of matches reading it takes long.
   */
  let lastCourses: { key: string; accountIds: string[]; season: number | null; rows: CourseRow[] } | undefined

  /** spec: ACC-014.S2, ACC-014.S3 — of all matches, or of a single one. Newest first. */
  /** spec: ACC-015.S6 — the level is the one of the newest match. `read` is only called when this match is newer. */
  function noteLevels(tx: Tx, startedAt: number, links: Link[], read: () => Pick<MatchPlayer, 'number' | 'level' | 'icon'>[], at: number): boolean {
    let changed = false
    for (const { accountId, number } of links) {
      const known = tx.select({ levelAt: account.levelAt, icon: account.icon }).from(account).where(eq(account.id, accountId)).get()
      if (!known) continue
      // The same match is read again for an account from before icons were kept (STAT-031.S4).
      if (known.levelAt !== null && (known.levelAt > startedAt || (known.levelAt === startedAt && known.icon !== null))) continue
      const { level, icon } = read().find((player) => player.number === number) ?? {}
      // Nothing new in the same match.
      if (!level || (known.levelAt === startedAt && (icon ?? null) === null)) continue
      tx.update(account).set({ level, icon: icon ?? known.icon, levelAt: startedAt, updatedAt: at }).where(eq(account.id, accountId)).run()
      changed = true
    }
    return changed
  }

  /** The levels in a stored answer. One that cannot be read has none. */
  function levelsOf(tx: Tx, matchId: string): Pick<MatchPlayer, 'number' | 'level' | 'icon'>[] {
    try {
      const { body } = tx.select({ body: matchRaw.body }).from(matchRaw).where(eq(matchRaw.matchId, matchId)).get()!
      const { info } = levelAnswer.parse(JSON.parse(gunzipSync(body).toString('utf8')))
      return info.participants.map(({ participantId, summonerLevel, profileIcon }) => ({ number: participantId, level: summonerLevel ?? null, icon: profileIcon ?? null }))
    } catch {
      return []
    }
  }

  const isUncounted = or(eq(match.damageCounted, false), eq(match.laneCounted, false))

  /** A match that only guests had is in no sum about all players. Now somebody else has it as well. spec: LOOK-003.S2, A-489 */
  function countLate(tx: Tx, matchId: string, at: number): void {
    const late = tx
      .select({ outcome: match.outcome, damage: match.damageCounted, lanes: match.laneCounted, body: matchRaw.body })
      .from(match)
      .innerJoin(matchRaw, eq(matchRaw.matchId, match.id))
      .where(and(eq(match.id, matchId), isUncounted, not(ofGuests)))
      .get()
    if (!late) return
    if (late.outcome === 'finished') addUp(tx, matchId, gunzipSync(late.body).toString('utf8'), { damage: !late.damage, lanes: !late.lanes, measures: false }, at)
    tx.update(match).set({ damageCounted: true, laneCounted: true }).where(eq(match.id, matchId)).run()
  }

  /** A stored answer is read once, for all that is added up from it. */
  function addUp(tx: Tx, matchId: string, raw: string, what: { damage: boolean; lanes: boolean; measures: boolean }, at: number): void {
    let answer: unknown
    try {
      answer = JSON.parse(raw)
    } catch {
      return
    }
    if (what.damage) addDamage(tx, answer, at)
    if (what.lanes) addLanes(tx, answer, at)
    if (what.measures) strengths.measure(tx, matchId, answer, at)
  }

  /** spec: SCOUT-042 */
  function addLanes(tx: Tx, raw: unknown, at: number): void {
    const answer = laneAnswer.safeParse(raw)
    if (!answer.success || !LANE_QUEUES.includes(answer.data.info.queueId)) return
    for (const sum of laneSumsOf(answer.data.info.participants) ?? []) {
      tx.insert(laneStat)
        .values({ id: randomUUID(), games: 1, ...sum, updatedAt: at })
        .onConflictDoUpdate({
          target: [laneStat.championId, laneStat.role],
          set: {
            games: sql`${laneStat.games} + 1`,
            won: sql`${laneStat.won} + ${sum.won}`,
            lost: sql`${laneStat.lost} + ${sum.lost}`,
            ahead: sql`${laneStat.ahead} + ${sum.ahead}`,
            updatedAt: at,
          },
        })
        .run()
    }
  }

  function addDamage(tx: Tx, raw: unknown, at: number): void {
    const answer = damageAnswer.safeParse(raw)
    // An answer without these numbers says nothing about damage.
    if (!answer.success) return
    for (const player of answer.data.info.participants) {
      const sum = {
        physical: player.physicalDamageDealtToChampions,
        magic: player.magicDamageDealtToChampions,
        pure: player.trueDamageDealtToChampions,
      }
      if (sum.physical + sum.magic + sum.pure === 0) continue
      tx.insert(damageStat)
        .values({ id: randomUUID(), championId: player.championId, games: 1, ...sum, updatedAt: at })
        .onConflictDoUpdate({
          target: damageStat.championId,
          set: {
            games: sql`${damageStat.games} + 1`,
            physical: sql`${damageStat.physical} + ${sum.physical}`,
            magic: sql`${damageStat.magic} + ${sum.magic}`,
            pure: sql`${damageStat.pure} + ${sum.pure}`,
            updatedAt: at,
          },
        })
        .run()
    }
  }

  /**
   * The answers about all roles, by champion. The draft asks for them after every entry, and there are tens of thousands of
   * rows. Two teams that are compared mostly play what the ones before them play. Only `savePublic` writes them.
   */
  const lastValues = new Map<number, StoredValue[]>()
  let givenUp = false
  const strengths = createStrengthStore(db, (change) => writeFor([], change), () => givenUp)

  function matchupValues(wanted: SQL | undefined): StoredValue[] {
    const { source, championId, role, opponentId, opponentRole, games, edge } = matchupStat
    const values = { source, championId, role, opponentId, opponentRole, games, edge, patch: publicLoad.patch }
    const load = and(eq(publicLoad.source, source), eq(publicLoad.championId, championId), eq(publicLoad.role, role))
    return db.select(values).from(matchupStat).leftJoin(publicLoad, load).where(wanted).all()
  }
  const inLaneOnly = eq(matchupStat.opponentRole, matchupStat.role)

  function readCourses(season: number | null, accountIds: string[], riotMatchId?: string): CourseRow[] {
    const rows = db
      .select({
        matchId: match.riotId,
        accountId: matchPlayer.accountId,
        tries: sql<number>`coalesce(${matchCourse.tries}, 0)`,
        stored: sql<number>`${matchCourse.body} is not null`,
      })
      .from(matchPlayer)
      .innerJoin(match, eq(match.id, matchPlayer.matchId))
      .innerJoin(other, isOpponent)
      .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
      .where(
        and(
          inArray(matchPlayer.accountId, accountIds),
          counted,
          gte(match.seconds, MINUTE_15),
          like(match.patch, `${season}.%`),
          riotMatchId === undefined ? undefined : eq(match.riotId, riotMatchId),
        ),
      )
      .orderBy(desc(match.startedAt), desc(match.riotId))
      .all()
    return rows.map(({ stored, accountId, ...row }) => ({
      ...row,
      accountId: accountId!,
      state: stored ? 'stored' : row.tries < MAX_TRIES ? 'open' : 'unavailable',
    }))
  }

  /** Brings a single match in the last answer up to date. */
  function renewCourse(riotMatchId: string): void {
    if (!lastCourses) return
    const [{ tries, state } = {}] = readCourses(lastCourses.season, lastCourses.accountIds, riotMatchId)
    for (const row of lastCourses.rows) if (row.matchId === riotMatchId) Object.assign(row, { tries, state })
  }

  const renamed = createRenamed()
  return {
    teams: createTeamStore(db, () => (lastCourses = undefined), () => seasonNow(), renamed, bringTeamBack),
    fixtures: createFixtureStore(db, (change) => writeFor([], change), renamed),
    leagues: createLeagueStore(db, (change) => writeFor([], change)),
    ask: createAskStore(db, (change) => writeFor([], change)),
    chats: createChatStore(db, (change) => writeFor([], change)),
    feedback: createFeedbackStore(db, (change) => writeFor([], change)),
    preparation: createPreparationStore(db, (change) => writeFor([], change), renamed),
    entries: createEntryStore(db, (change) => writeFor([], change), () => (lastCourses = undefined), renamed),
    laneLeads: createLaneStore(db, (change) => writeFor([], change)),
    reality: createRealityStore(db, (change) => writeFor([], change), championNames),
    details: createGameStore(db, MAX_TRIES),
    strengths,
    tournament: createTournamentStore(db, MAX_TRIES),
    guests: createGuestStore(db, (change) => writeFor([], change), () => (lastCourses = undefined), () => seasonNow(), MAX_TRIES),
    exchange: createExchangeStore(db, (change) => writeFor([], change), seasonNow),
    async countDamage(limit, at, failed) {
      const waiting = db
        .select({ id: match.id, outcome: match.outcome, body: matchRaw.body, damage: match.damageCounted, lanes: match.laneCounted, measured: match.measured, apart: sql<number>`${ofGuests}` })
        .from(match)
        .leftJoin(matchRaw, eq(matchRaw.matchId, match.id))
        // What nobody but guests played waits until somebody else has it too. spec: A-489
        .where(or(eq(match.measured, false), and(isUncounted, not(ofGuests))))
        .limit(limit)
        .all()
      if (waiting.length === 0) return strengths.readCourses(limit, at)
      writeFor([], () =>
        db.transaction((tx) => {
          for (const { id, outcome, body, damage, lanes, measured, apart } of waiting) {
            const isCounting = !apart
            // A stored answer that cannot be unpacked is passed over, so that it never holds up the others.
            try {
              if (outcome === 'finished' && body) addUp(tx, id, gunzipSync(body).toString('utf8'), { damage: !damage && isCounting, lanes: !lanes && isCounting, measures: !measured }, at)
            } catch (error) {
              failed?.(error)
            }
            tx.update(match).set({ measured: true, ...(isCounting && { damageCounted: true, laneCounted: true }) }).where(eq(match.id, id)).run()
          }
        }),
      )
      return waiting.length
    },
    async fillLevels(at) {
      const waiting = db.select({ id: account.id }).from(account).where(or(isNull(account.levelAt), isNull(account.icon))).all()
      let changed = false
      for (const { id: accountId } of waiting) {
        const newest = db
          .select({ id: match.id, startedAt: match.startedAt, number: matchPlayer.number })
          .from(matchPlayer)
          .innerJoin(match, eq(match.id, matchPlayer.matchId))
          .where(and(eq(matchPlayer.accountId, accountId), notAside))
          .orderBy(desc(match.startedAt))
          .limit(1)
          .get()
        if (!newest) continue
        const { id, startedAt, number } = newest
        writeFor([], () =>
          db.transaction((tx) => {
            if (noteLevels(tx, startedAt, [{ accountId, number }], () => levelsOf(tx, id), at)) changed = true
          }),
        )
      }
      return changed
    },
    async damage() {
      const { championId, games, physical, magic, pure } = damageStat
      const rows = db.select({ championId, games, physical, magic, pure }).from(damageStat).all()
      return new Map(rows.map(({ championId, ...sum }) => [championId, sum]))
    },
    async lanes() {
      const { championId, role, games, won, lost, ahead } = laneStat
      return db.select({ championId, role, games, won, lost, ahead }).from(laneStat).all()
    },
    lanesGivenUp() {
      givenUp = true
    },
    async lanesCounting() {
      return !givenUp && db.select({ id: match.id }).from(match).where(and(eq(match.laneCounted, false), not(ofGuests))).limit(1).all().length > 0
    },
    async matchupValues(championIds) {
      const missing = championIds.filter((id) => !lastValues.has(id))
      const found = missing.length > 0 ? matchupValues(inArray(matchupStat.championId, missing)) : []
      for (const id of missing) lastValues.set(id, [])
      for (const value of found) lastValues.get(value.championId)!.push(value)
      return championIds.flatMap((id) => lastValues.get(id)!)
    },
    async countMatches() {
      forgetOldAnswers()
      if (lastCount !== undefined) return lastCount
      const rows = db.select({ n: countDistinct(matchPlayer.matchId) }).from(matchPlayer)
      const own = rows.innerJoin(account, eq(account.id, matchPlayer.accountId)).innerJoin(match, eq(match.id, matchPlayer.matchId))
      return (lastCount = own.where(and(eq(account.own, true), notAside)).get()?.n ?? 0)
    },
    async sources() {
      const rows = db.select().from(sourceState).all()
      return SOURCES.map((source) => {
        const row = rows.find((r) => r.source === source)
        return {
          source,
          lastSuccessAt: row?.lastSuccessAt ?? null,
          lastErrorAt: row?.lastErrorAt ?? null,
          lastError: (row?.lastError ?? null) as Problem | null,
          version: row?.version ?? null,
          versionAt: row?.versionAt ?? null,
        }
      })
    },
    // spec: SET-005.S4
    recordSuccess: (source, at, sourceVersion) =>
      record(source, { lastSuccessAt: at, lastErrorAt: null, lastError: null, ...(sourceVersion === undefined ? {} : { version: sourceVersion, versionAt: at }) }, at),
    recordError: (source, at, lastError) => record(source, { lastErrorAt: at, lastError }, at),
    async numberOf(kind, id) {
      const table = { account, player: teamPlayer, team, guest }[kind]
      return db.select({ number: sql<number>`rowid` }).from(table).where(eq(table.id, id)).get()?.number ?? 0
    },
    async accounts() {
      return withRanks(db, db.select().from(account).where(eq(account.own, true)).orderBy(account.position).all(), seasonNow())
    },
    async allAccounts() {
      return withRanks(db, db.select().from(account).orderBy(desc(account.own), account.position).all(), seasonNow())
    },
    async addAccount(values, at) {
      const id = randomUUID()
      const own = db.select({ position: max(account.position) }).from(account).where(eq(account.own, true))
      const last = own.get()?.position ?? -1
      db.insert(account)
        .values({ id, ...values, position: last + 1, selected: true, notFound: false, nameCheckedAt: values.puuid === null ? null : at, updatedAt: at })
        .run()
      return id
    },
    async noteOpened(id, { openedOn, followedUntil }) {
      writeFor([], () => db.update(account).set({ openedOn, followedUntil }).where(eq(account.id, id)).run())
    },
    async changeAccount(id, change, at) {
      const write = () => db.transaction((tx) => {
        // spec: SCOUT-006.S7 — an account that becomes an own one or comes back may have tries that were counted for a team.
        if (change.own) {
          const row = tx.select({ own: account.own, removedAt: account.removedAt }).from(account).where(eq(account.id, id)).get()
          if (row && (!row.own || row.removedAt !== null)) {
            tx.update(syncJob).set({ tries: 0, updatedAt: at }).where(eq(syncJob.accountId, id)).run()
          }
        }
        tx.update(account).set({ ...change, ...askAnew(tx, id, change), updatedAt: at }).where(eq(account.id, id)).run()
        // spec: LOOK-003.S3
        if (change.own || change.removedAt === null) leaveGuests(tx, id)
        if (change.removedAt) strengths.forgetKills(tx, at)
      })
      // Whose account it is decides which matches are own ones.
      if ('own' in change || 'removedAt' in change) write()
      else writeFor([], write)
    },
    async moveAccount(id, position, at) {
      db.transaction((tx) => {
        const columns = { id: account.id, removedAt: account.removedAt }
        const rows = tx.select(columns).from(account).where(eq(account.own, true)).orderBy(account.position).all()
        if (!rows.some((row) => row.id === id)) return
        const shown = rows.filter((row) => row.removedAt === null && row.id !== id).map((row) => row.id)
        shown.splice(position, 0, id)
        const removed = rows.filter((row) => row.removedAt !== null && row.id !== id).map((row) => row.id)
        for (const [index, each] of [...shown, ...removed].entries()) {
          tx.update(account).set({ position: index, updatedAt: at }).where(eq(account.id, each)).run()
        }
      })
    },
    async selectAccounts(ids, at) {
      writeFor([], () => db.update(account).set({ selected: sql`${inArray(account.id, ids)}`, updatedAt: at }).where(eq(account.own, true)).run())
    },
    async forgetPlayerIds(at) {
      db.update(account).set({ puuid: null, updatedAt: at }).run()
    },
    async knownMatches(accountId) {
      const stored = db
        .select({ id: match.riotId })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(and(eq(matchPlayer.accountId, accountId), notAside))
        .all()
      const jobs = db.select({ id: syncJob.riotMatchId }).from(syncJob).where(and(eq(syncJob.accountId, accountId), eq(syncJob.normal, false))).all()
      return new Set([...stored, ...jobs].map((row) => row.id))
    },
    /** spec: ACC-010 — the list survives a restart, and a match leaves it only when it is stored. */
    async addJobs(accountId, matchIds, at, kind) {
      const [tournament, normal] = [kind === 'tournament', kind === 'normal']
      writeFor([], () =>
        db.transaction((tx) => {
          for (const riotMatchId of matchIds) {
            const insert = tx.insert(syncJob).values({ id: randomUUID(), riotMatchId, accountId, tries: 0, tournament, normal, updatedAt: at })
            // One that was taken for a normal, and counts.
            if (!normal) insert.onConflictDoUpdate({ target: [syncJob.riotMatchId, syncJob.accountId], set: { normal, tournament }, setWhere: eq(syncJob.normal, true) }).run()
            else insert.onConflictDoNothing().run()
          }
        }),
      )
    },
    async normalIds(accountId) {
      const played = db
        .select({ id: match.riotId, listed: sql<number>`${listedAside}` })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(eq(matchPlayer.accountId, accountId))
        .all()
      const jobs = db.select({ id: syncJob.riotMatchId, normal: syncJob.normal, tries: syncJob.tries }).from(syncJob).where(eq(syncJob.accountId, accountId)).all()
      const all = [...played, ...jobs.map(({ id, normal, tries }) => ({ id, listed: normal && tries < MAX_TRIES }))]
      const ids = (listed: boolean) => new Set(all.filter((each) => Boolean(each.listed) === listed).map(({ id }) => id))
      return { normals: ids(true), others: ids(false) }
    },
    async normals(accountIds) {
      const stored = storedNormals(accountIds)
      const jobs = db
        .select({ id: syncJob.accountId, n: count() })
        .from(syncJob)
        .where(and(inArray(syncJob.accountId, accountIds), openNormal))
        .groupBy(syncJob.accountId)
        .all()
      const open = new Map(jobs.map(({ id, n }) => [id, n]))
      return new Map(accountIds.map((id) => [id, { stored: stored.get(id) ?? 0, open: open.get(id) ?? 0 }]))
    },
    async openNormals(accountIds) {
      return db
        .select({ matchId: syncJob.riotMatchId, accountId: syncJob.accountId, tries: syncJob.tries })
        .from(syncJob)
        .where(and(inArray(syncJob.accountId, accountIds), openNormal))
        .all()
    },
    async stopNormals(accountId, at) {
      const stored = storedNormals([accountId]).get(accountId) ?? 0
      writeFor([], () =>
        db.transaction((tx) => {
          tx.delete(syncJob).where(and(eq(syncJob.accountId, accountId), eq(syncJob.normal, true))).run()
          tx.update(account).set({ normalsWanted: stored, normalsEnd: false, updatedAt: at }).where(eq(account.id, accountId)).run()
        }),
      )
    },
    async tournamentIds(accountIds) {
      const stored = db
        .select({ id: match.riotId })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(and(inArray(matchPlayer.accountId, accountIds), eq(match.tournament, true)))
        .all()
      const jobs = db
        .select({ id: syncJob.riotMatchId })
        .from(syncJob)
        .where(and(inArray(syncJob.accountId, accountIds), eq(syncJob.tournament, true)))
        .all()
      return new Set([...stored, ...jobs].map((row) => row.id))
    },
    async openMatches(accountIds) {
      return db
        .select({ matchId: syncJob.riotMatchId, accountId: syncJob.accountId, tries: syncJob.tries, tournament: syncJob.tournament })
        .from(syncJob)
        .where(and(inArray(syncJob.accountId, accountIds), eq(syncJob.normal, false), lt(syncJob.tries, MAX_TRIES)))
        .all()
    },
    async records(accountIds) {
      forgetOldAnswers()
      const unknown = accountIds.filter((id) => !lastRecords.has(id))
      const rows = db
        .select({ accountId: matchPlayer.accountId, queueId: match.queueId, games: count(), wins: sql<number>`sum(${matchPlayer.win})` })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(and(inArray(matchPlayer.accountId, unknown), counted))
        .groupBy(matchPlayer.accountId, match.queueId)
        .all()
      for (const id of unknown) {
        const own = rows.filter(({ accountId }) => accountId === id)
        // spec: ACC-015.S8 — only solo counts here.
        const { games = 0, wins = 0 } = own.find(({ queueId }) => queueId === SOLO_QUEUE) ?? {}
        lastRecords.set(id, { solo: { games, wins }, queues: [...new Set(own.map(({ queueId }) => queueName(queueId)))] })
      }
      return new Map(accountIds.map((id) => [id, lastRecords.get(id)!]))
    },
    async saveRanks(accountId, ranks, at) {
      const season = seasonNow()
      let isNew = false
      writeFor([], () => void (isNew = replaceRanks(db, accountId, ranks, at, season)))
      return isNew
    },
    async rankLooks(accountIds) {
      return rankLooks(db, accountIds)
    },
    async seenRanks() {
      return seenRanks(db)
    },
    async pastRanks(accountId) {
      return pastRanks(db, accountId)
    },
    async savePastRanks(accountId, ranks, at) {
      writeFor([], () => replacePast(db, accountId, ranks, at))
    },
    async progress(accountIds) {
      const jobs = (condition: ReturnType<typeof lt>) =>
        db
          .select({ n: countDistinct(syncJob.riotMatchId) })
          .from(syncJob)
          .where(and(inArray(syncJob.accountId, accountIds), eq(syncJob.normal, false), condition))
          .get()?.n ?? 0
      const stored = db
        .select({ n: countDistinct(matchPlayer.matchId) })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(and(inArray(matchPlayer.accountId, accountIds), notAside))
        .get()
      return {
        stored: stored?.n ?? 0,
        open: jobs(lt(syncJob.tries, MAX_TRIES)),
        unavailable: jobs(gte(syncJob.tries, MAX_TRIES)),
      }
    },
    async storedMatches(accountIds) {
      const rows = db
        .select({ id: matchPlayer.accountId, n: count() })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(and(inArray(matchPlayer.accountId, accountIds), notAside))
        .groupBy(matchPlayer.accountId)
        .all()
      const found = new Map(rows.map(({ id, n }) => [id, n]))
      return new Map(accountIds.map((id) => [id, found.get(id) ?? 0]))
    },
    async rawMatch(matchId) {
      const row = db
        .select({ body: matchRaw.body })
        .from(matchRaw)
        .innerJoin(match, eq(match.id, matchRaw.matchId))
        .where(eq(match.riotId, matchId))
        .get()
      return row ? gunzipSync(row.body).toString('utf8') : null
    },
    async saveMatch(record, raw, links, at, from) {
      const body = gzipSync(raw)
      const counts = !isAside(record)
      writeFor(counts ? [...accountsIn(record.id), ...links.map(({ accountId }) => accountId)] : [], () =>
        db.transaction((tx) => {
          const { id: riotId, players, ...values } = record
          const stored = tx.select({ id: match.id }).from(match).where(eq(match.riotId, riotId)).get()
          const matchId = stored?.id ?? randomUUID()
          if (!stored) {
            const ids = links.map(({ accountId }) => accountId)
            const counting = !counts || tx.select({ id: account.id }).from(account).where(and(inArray(account.id, ids), onlyOfGuests)).all().length < Math.max(1, ids.length)
            tx.insert(match).values({ ...values, id: matchId, riotId, damageCounted: counting, laneCounted: counting, measured: true, updatedAt: at }).run()
            tx.insert(matchRaw).values({ id: randomUUID(), matchId, body, updatedAt: at }).run()
            tx.insert(matchPlayer)
              .values(
                players.map(({ puuid: _puuid, riotId: _riotId, level: _level, ...player }) => ({
                  ...player,
                  id: randomUUID(),
                  matchId,
                  updatedAt: at,
                })),
              )
              .run()
            if (counts && values.outcome === 'finished') addUp(tx, matchId, raw, { damage: counting, lanes: counting, measures: true }, at)
          }
          link(tx, matchId, riotId, links, at, from)
          if (stored) countLate(tx, matchId, at)
          if (counts) noteLevels(tx, record.startedAt, links, () => players, at)
        }),
        { matches: counts },
      )
    },
    async linkMatch(riotMatchId, links, at, from) {
      writeFor([...accountsIn(riotMatchId), ...links.map(({ accountId }) => accountId)], () =>
        db.transaction((tx) => {
          const stored = tx.select({ id: match.id, startedAt: match.startedAt, queueId: match.queueId, tournament: match.tournament }).from(match).where(eq(match.riotId, riotMatchId)).get()
          if (!stored) return
          link(tx, stored.id, riotMatchId, links, at, from)
          countLate(tx, stored.id, at)
          if (!isAside(stored)) noteLevels(tx, stored.startedAt, links, () => levelsOf(tx, stored.id), at)
        }),
        { matches: true },
      )
    },
    async countTry(matchId, accountIds, at, pause = 0) {
      const due = or(eq(syncJob.tries, 0), lte(syncJob.updatedAt, at - pause))
      writeFor([], () =>
        db.update(syncJob)
          .set({ tries: sql`${syncJob.tries} + 1`, updatedAt: at })
          .where(and(eq(syncJob.riotMatchId, matchId), inArray(syncJob.accountId, accountIds), due))
          .run(),
      )
    },
    currentSeason,
    async courses(accountIds) {
      const season = await currentSeason()
      const key = [season, ...accountIds].join()
      if (lastCourses?.key !== key) lastCourses = { key, accountIds, season, rows: readCourses(season, accountIds) }
      return lastCourses.rows
    },
    async saveCourse(riotMatchId, course, at, { fromRiot = true } = {}) {
      const body = gzipSync(JSON.stringify(course))
      writeFor([], () =>
        db.transaction((tx) => {
          const stored = tx.select({ id: match.id }).from(match).where(eq(match.riotId, riotMatchId)).get()
          if (!stored) return
          const matchId = stored.id
          tx.insert(matchCourse)
            .values({ id: randomUUID(), matchId, body, tries: 0, updatedAt: at })
            .onConflictDoUpdate({ target: matchCourse.matchId, set: { body, updatedAt: at } })
            .run()
          for (const [number, gold] of goldAt15(course)) {
            tx.update(matchPlayer)
              .set({ gold, updatedAt: at })
              .where(and(eq(matchPlayer.matchId, matchId), eq(matchPlayer.number, number)))
              .run()
          }
          if (course.kills || fromRiot) strengths.noteCourse(tx, matchId, course.kills, at)
        }),
      )
      renewGame(accountsIn(riotMatchId), riotMatchId)
      renewCourse(riotMatchId)
    },
    async countCourseTry(riotMatchId, at, pause = 0) {
      const stored = db.select({ id: match.id }).from(match).where(eq(match.riotId, riotMatchId)).get()
      if (!stored) return
      writeFor([], () =>
        db.insert(matchCourse)
          .values({ id: randomUUID(), matchId: stored.id, tries: 1, updatedAt: at })
          .onConflictDoUpdate({
            target: matchCourse.matchId,
            set: { tries: sql`${matchCourse.tries} + 1`, updatedAt: at },
            setWhere: lte(matchCourse.updatedAt, at - pause),
          })
          .run(),
      )
      renewCourse(riotMatchId)
    },
    async giveUpCourse(riotMatchId, at) {
      const stored = db.select({ id: match.id }).from(match).where(eq(match.riotId, riotMatchId)).get()
      if (!stored) return
      writeFor([], () =>
        db.insert(matchCourse)
          .values({ id: randomUUID(), matchId: stored.id, tries: MAX_TRIES, updatedAt: at })
          .onConflictDoUpdate({ target: matchCourse.matchId, set: { tries: MAX_TRIES, updatedAt: at } })
          .run(),
      )
      renewCourse(riotMatchId)
    },
    async games(accountIds) {
      forgetOldAnswers()
      const key = accountIds.toSorted().join()
      const last = lastGames.get(key)
      if (last) return last.games
      const games = readGames(accountIds)
      if (lastGames.size >= KEPT_GAMES) lastGames.delete(lastGames.keys().next().value!)
      lastGames.set(key, { accountIds, games })
      return games
    },
    async otherGames(accountIds) {
      return readOthers(accountIds)
    },
    async modeGames(accountIds) {
      const named = championNames()
      const partners = new Map<string, Champion[]>()
      const teams = new Map<string, Set<number>>()
      const rows = db
        .select({ id: matchPlayer.id, place: other.place, own: eq(other.place, matchPlayer.place), championId: other.championId, championName: other.championName })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .innerJoin(other, and(eq(other.matchId, matchPlayer.matchId), ne(other.id, matchPlayer.id)))
        .where(and(inArray(matchPlayer.accountId, accountIds), listedAside, isNotNull(matchPlayer.place)))
        .orderBy(other.number)
        .all()
      for (const { id, place, own, championId, championName } of rows) {
        // Whoever has the same place was in the same team.
        if (own) partners.set(id, [...(partners.get(id) ?? []), named(championId, championName)])
        if (place !== null) teams.set(id, (teams.get(id) ?? new Set()).add(place))
      }
      return readOthers(accountIds).map((game) => {
        const places = teams.get(game.id) ?? new Set()
        return { ...game, partners: partners.get(game.id) ?? [], teams: game.place === null ? 0 : new Set([...places, game.place]).size }
      })
    },
    async enemies(accountIds, championId) {
      const named = championNames()
      const enemies = new Map<string, Enemy[]>()
      const rows = db
        .select({ id: matchPlayer.id, championId: other.championId, championName: other.championName, role: other.role })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .innerJoin(other, and(eq(other.matchId, matchPlayer.matchId), ne(other.side, matchPlayer.side)))
        .where(
          and(
            inArray(matchPlayer.accountId, accountIds),
            counted,
            championId === undefined ? undefined : eq(matchPlayer.championId, championId),
          ),
        )
        .all()
      for (const { id, championId, championName, role } of rows) {
        const enemy = { champion: named(championId, championName), role }
        const same = enemies.get(id)
        if (same) same.push(enemy)
        else enemies.set(id, [enemy])
      }
      return enemies
    },
    async gamesAgainst(accountIds, championIds) {
      forgetOldAnswers()
      const key = [accountIds, championIds].map((ids) => ids.toSorted().join()).join(' ')
      const last = lastMet.get(key)
      if (last) return last.met
      const met = db
        .select({ gameId: matchPlayer.id, championId: other.championId })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .innerJoin(other, and(eq(other.matchId, matchPlayer.matchId), ne(other.side, matchPlayer.side)))
        // With the plus the index of the champions is not used: they are in most of all stored matches, and these accounts are not.
        .where(and(inArray(matchPlayer.accountId, accountIds), counted, inArray(sql`+${other.championId}`, championIds)))
        .all()
      if (lastMet.size >= KEPT_GAMES) lastMet.delete(lastMet.keys().next().value!)
      lastMet.set(key, { accountIds, met })
      return met
    },
    async championVersion() {
      return db.select({ version: champion.version }).from(champion).limit(1).get()?.version ?? null
    },
    async champion(id) {
      const row = db.select().from(champion).where(eq(champion.riotId, id)).get()
      return row ? { id: row.riotId, key: row.key, name: row.name } : null
    },
    async saveChampions(version, champions, at) {
      db.transaction((tx) => {
        tx.delete(champion).run()
        for (const { id: riotId, key, name } of champions) {
          tx.insert(champion).values({ id: randomUUID(), riotId, key, name, version, updatedAt: at }).run()
        }
      })
    },
    async champions() {
      forgetOldAnswers()
      if (lastChampions) return lastChampions
      const listed = db.select({ id: champion.riotId, name: champion.name }).from(champion).all()
      // From one champion to the next through the index, because there are many more rows than champions.
      const known = db.all<{ id: number }>(sql`
        with recursive played(id) as (
          select min(champion_id) from match_player
          union all
          select (select min(champion_id) from match_player where champion_id > played.id) from played where played.id is not null
        ) select id from played where id is not null`)
      const unlisted = known.map(({ id }) => id).filter((id) => !listed.some((champion) => champion.id === id))
      const others = unlisted.length > 0 ? matchNames(unlisted) : new Map<number, string>()
      return (lastChampions = [...listed, ...[...others].map(([id, name]) => ({ id, name }))].sort((a, b) => a.name.localeCompare(b.name)))
    },
    async saveMastery(accountId, points, at) {
      writeFor([], () =>
        db.transaction((tx) => {
          tx.delete(mastery).where(eq(mastery.accountId, accountId)).run()
          for (const row of points) {
            tx.insert(mastery).values({ id: randomUUID(), accountId, ...row, updatedAt: at }).onConflictDoNothing().run()
          }
        }),
      )
    },
    async forgetPlayer(accountId, at) {
      writeFor([], () =>
        db.transaction((tx) => {
          tx.delete(mastery).where(eq(mastery.accountId, accountId)).run()
          tx.delete(pastRank).where(eq(pastRank.accountId, accountId)).run()
          tx.delete(rankLook).where(eq(rankLook.accountId, accountId)).run()
          tx.update(account).set({ masteryAt: null, pastAskedAt: null, pastLoadedAt: null, level: null, levelAt: null, icon: null, updatedAt: at }).where(eq(account.id, accountId)).run()
        }),
      )
    },
    async mastery(accountIds) {
      const rows = db
        .select({ id: mastery.championId, points: sql<number>`sum(${mastery.points})` })
        .from(mastery)
        .where(inArray(mastery.accountId, accountIds))
        .groupBy(mastery.championId)
        .all()
      return new Map(rows.map(({ id, points }) => [id, points]))
    },
    async poolEntries() {
      const rows = db.select().from(poolEntry).all()
      const named = championNames()
      const unlisted = rows.filter(({ championId }) => named(championId, '').name === '').map(({ championId }) => championId)
      const other = unlisted.length > 0 ? matchNames(unlisted) : new Map<number, string>()
      return rows.map(({ championId, status, role, rating, goal, note, plannedAt }) => ({
        champion: named(championId, other.get(championId) ?? `#${championId}`),
        status,
        role,
        rating,
        plan: plannedAt === null || goal === null ? null : { goal, note, since: plannedAt },
      }))
    },
    async setRating(championId, rating, at) {
      saveEntry(championId, { rating }, at)
    },
    async setPoolStatus(championId, status, at) {
      // spec: POOL-011.S7 — "Automatic" or "Remove": it is not an added one any more.
      saveEntry(championId, { status, ...(status === null && { role: null }), goal: null, note: '', plannedAt: null }, at)
    },
    async addToPool(championId, status, role, at) {
      saveEntry(championId, { status, role, goal: null, note: '', plannedAt: null }, at)
    },
    async savePlan(championId, goal, note, at) {
      const planned = db.select({ at: poolEntry.plannedAt }).from(poolEntry).where(eq(poolEntry.championId, championId)).get()
      saveEntry(championId, { goal, note, plannedAt: planned?.at ?? at }, at)
    },
    async matchupNotes() {
      const { championId, opponentId, mark, note } = matchupNote
      return db.select({ championId, opponentId, mark, note }).from(matchupNote).all()
    },
    async setMark(championId, opponentId, mark, at) {
      saveNote(championId, opponentId, { mark }, at)
    },
    async setMatchupNote(championId, opponentId, note, at) {
      saveNote(championId, opponentId, { note }, at)
    },
    async championList() {
      return db.select({ id: champion.riotId, key: champion.key, name: champion.name }).from(champion).all()
    },
    async kits() {
      const { championId, tags, damage, durability, crowdControl, ranged, damageKind, patch } = championKit
      return db.select({ championId, tags, damage, durability, crowdControl, ranged, damageKind, patch }).from(championKit).all()
    },
    async saveKit({ championId, ...kit }, patch, at) {
      const set = { ...kit, patch, updatedAt: at }
      const target = championKit.championId
      writeFor([], () => db.insert(championKit).values({ id: randomUUID(), championId, ...set }).onConflictDoUpdate({ target, set }).run())
    },
    async labelChanges() {
      const { championId, label, value, updatedAt } = championLabel
      const stored = db.select({ championId, label, value }).from(championLabel).where(ne(championLabel.value, 'none')).orderBy(updatedAt, sql`rowid`).all()
      return stored as LabelChange[]
    },
    async setLabels(championId, changes, at) {
      const target = [championLabel.championId, championLabel.label]
      writeFor([], () =>
        db.transaction((tx) => {
          for (const [label, value] of changes) {
            const set = { value: value ?? ('none' as const), updatedAt: at }
            tx.insert(championLabel).values({ championId, label, ...set }).onConflictDoUpdate({ target, set }).run()
          }
        }),
      )
    },
    async resetLabels(at) {
      writeFor([], () => db.update(championLabel).set({ value: 'none', updatedAt: at }).where(ne(championLabel.value, 'none')).run())
    },
    async ownLabels() {
      const { id, name, meaning } = ownLabel
      return db.select({ id, name, meaning }).from(ownLabel).where(eq(ownLabel.deleted, false)).all()
    },
    async saveOwnLabel({ id = null, name, meaning }, at) {
      const known = id ?? randomUUID()
      const set = { name, meaning, deleted: false, updatedAt: at }
      writeFor([], () => db.insert(ownLabel).values({ id: known, ...set }).onConflictDoUpdate({ target: ownLabel.id, set }).run())
      return known
    },
    async deleteOwnLabel(id, at) {
      writeFor([], () =>
        db.transaction((tx) => {
          tx.update(championLabel)
            .set({ value: 'none', updatedAt: at })
            .where(and(eq(championLabel.label, id), ne(championLabel.value, 'none')))
            .run()
          tx.update(ownLabel).set({ deleted: true, updatedAt: at }).where(eq(ownLabel.id, id)).run()
        }),
      )
    },
    // spec: CNTR-005 — the pages about counters see the lane only.
    publicValues: async (championIds) => matchupValues(and(inArray(matchupStat.championId, championIds), inLaneOnly)),
    valuesAround: async (championId, role) =>
      matchupValues(and(eq(matchupStat.role, role), inLaneOnly, or(eq(matchupStat.championId, championId), eq(matchupStat.opponentId, championId)))),
    valuesIn: async (role) => matchupValues(and(eq(matchupStat.role, role), inLaneOnly)),
    async championStats() {
      const { role, championId, games, wins } = championStat
      return db.select({ role, championId, games, wins }).from(championStat).all()
    },
    async championTiers() {
      const { patch, role, championId, tier, rank, rankBefore, games, wins, pickRate, banRate } = championTier
      return db.select({ patch, role, championId, tier, rank, rankBefore, games, wins, pickRate, banRate }).from(championTier).all()
    },
    async patchPairs() {
      const { patch, championId, role, partnerId, partnerRole, games, wins, together } = patchPair
      return db.select({ patch, championId, role, partnerId, partnerRole, games, wins, together }).from(patchPair).all()
    },
    async savePatchPairs(pairs, at) {
      writeFor([], () =>
        db.transaction((tx) => {
          for (const pair of pairs) tx.insert(patchPair).values({ id: randomUUID(), ...pair, updatedAt: at }).onConflictDoNothing().run()
        }),
      )
    },
    async synergyStats() {
      const { championId, role, partnerId, partnerRole, games, wins, patch } = synergyStat
      return db.select({ championId, role, partnerId, partnerRole, games, wins, patch }).from(synergyStat).all()
    },
    async synergyLoads() {
      const { championId, role, partnerRole, askedAt, loadedAt, patch, newerSince } = synergyLoad
      return db.select({ championId, role, partnerRole, askedAt, loadedAt, patch, newerSince }).from(synergyLoad).all()
    },
    async saveSynergy({ championId, role, partnerRole, ...rest }, stats, at) {
      writeFor([], () =>
        db.transaction((tx) => {
          const set = { ...rest, updatedAt: at }
          const target = [synergyLoad.championId, synergyLoad.role, synergyLoad.partnerRole]
          tx.insert(synergyLoad).values({ id: randomUUID(), championId, role, partnerRole, ...set }).onConflictDoUpdate({ target, set }).run()
          if (!stats) return
          tx.delete(synergyStat)
            .where(and(eq(synergyStat.championId, championId), eq(synergyStat.role, role), eq(synergyStat.partnerRole, partnerRole)))
            .run()
          for (const stat of stats) tx.insert(synergyStat).values({ id: randomUUID(), source: 'opgg', ...stat, updatedAt: at }).onConflictDoNothing().run()
        }),
      )
    },
    async answerRules() {
      const { id, they, we, deleted } = answerRule
      return db.select({ id, they, we, deleted }).from(answerRule).orderBy(sql`rowid`).all()
    },
    async saveAnswerRules(rules, at) {
      writeFor([], () =>
        db.transaction((tx) => {
          for (const { id, ...rule } of rules) {
            const set = { ...rule, updatedAt: at }
            tx.insert(answerRule).values({ id, ...set }).onConflictDoUpdate({ target: answerRule.id, set }).run()
          }
        }),
      )
    },
    async restoreAnswerRules(ids, at) {
      writeFor([], () => db.update(answerRule).set({ deleted: false, updatedAt: at }).where(inArray(answerRule.id, ids)).run())
    },
    async checksOff() {
      const rows = db.select({ id: teamCheckState.id }).from(teamCheckState).where(eq(teamCheckState.off, true)).all()
      return rows.map(({ id }) => id as TeamCheck)
    },
    async setCheck(check, on, at) {
      const set = { off: !on, updatedAt: at }
      writeFor([], () => db.insert(teamCheckState).values({ id: check, ...set }).onConflictDoUpdate({ target: teamCheckState.id, set }).run())
    },
    async publicLoads() {
      const { source, championId, role, askedAt, loadedAt, patch, games, missing, newerSince } = publicLoad
      return db.select({ source, championId, role, askedAt, loadedAt, patch, games, missing, newerSince }).from(publicLoad).all()
    },
    async savePublic({ source, championId, role, ...rest }, { values, stats, tiers }, at) {
      lastValues.delete(championId)
      writeFor([], () =>
        db.transaction((tx) => {
          const set = { ...rest, updatedAt: at }
          const target = [publicLoad.source, publicLoad.championId, publicLoad.role]
          tx.insert(publicLoad).values({ id: randomUUID(), source, championId, role, ...set }).onConflictDoUpdate({ target, set }).run()
          if (values) {
            const old = and(eq(matchupStat.source, source), eq(matchupStat.championId, championId), eq(matchupStat.role, role))
            tx.delete(matchupStat).where(old).run()
            for (const value of values) tx.insert(matchupStat).values({ id: randomUUID(), ...value, updatedAt: at }).onConflictDoNothing().run()
          }
          if (stats) {
            tx.delete(championStat).run()
            for (const stat of stats) tx.insert(championStat).values({ id: randomUUID(), ...stat, updatedAt: at }).onConflictDoNothing().run()
          }
          if (tiers && tiers.length > 0 && rest.patch !== null) {
            tx.delete(championTier).where(eq(championTier.patch, rest.patch)).run()
            for (const tier of tiers) tx.insert(championTier).values({ id: randomUUID(), ...tier, updatedAt: at }).onConflictDoNothing().run()
          }
        }),
      )
    },
    // spec: SET-026.S3 — SQLite copies in small steps between which the app goes on, and what it stores meanwhile goes into
    // the copy as well, so the file holds one moment.
    async saveCopy(file) {
      await sqlite.backup(file)
      // A single file, which gets no log beside it when somebody looks at it.
      const copy = new Database(file, { fileMustExist: true })
      try {
        copy.pragma('journal_mode = DELETE')
      } finally {
        copy.close()
      }
    },
    close: () => sqlite.close(),
  }
}
