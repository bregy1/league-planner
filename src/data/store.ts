import Database from 'better-sqlite3'
import { and, count, countDistinct, desc, eq, gte, inArray, like, lt, lte, max, ne, or, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { alias } from 'drizzle-orm/sqlite-core'
import { randomUUID } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { COUNTED_QUEUES, goldAt15, MINUTE_15, seasonOf, type Course, type Match } from '../core/match'
import type { RegionId } from '../core/regions'
import type { Game } from '../core/stats'
import { SOURCES, type Champion, type DataProblem, type Enemy, type Problem, type Progress, type SourceId, type SourceRecord } from '../core/types'
import { account, champion, match, matchCourse, matchPlayer, matchRaw, sourceState, syncJob } from './schema'

/** spec: ACC-012.S2, ACC-014.S6 — after so many failed updates a match or its course is given up. */
const MAX_TRIES = 3

export type AccountRow = typeof account.$inferSelect
export type AccountChange = Partial<Omit<AccountRow, 'id' | 'updatedAt' | 'position'>>

export interface Link {
  accountId: string
  /** Number of the player in the match. */
  number: number
}

export interface ChampionRow extends Champion {
  key: string
}

export interface CourseRow {
  matchId: string
  accountId: string
  tries: number
  state: 'stored' | 'open' | 'unavailable'
}

/** Everything is asynchronous, so that another database can take over later. */
export interface Store {
  countMatches(): Promise<number>
  /** All accounts in their order, also removed ones. */
  accounts(): Promise<AccountRow[]>
  addAccount(values: { name: string; tag: string; region: RegionId; puuid: string }, at: number): Promise<string>
  changeAccount(id: string, change: AccountChange, at: number): Promise<void>
  /** Puts an account at a position among those that are not removed. */
  moveAccount(id: string, position: number, at: number): Promise<void>
  selectAccounts(ids: string[], at: number): Promise<void>
  forgetPlayerIds(at: number): Promise<void>
  /** Matches of an account that are stored or already on the list to be fetched. */
  knownMatches(accountId: string): Promise<Set<string>>
  addJobs(accountId: string, matchIds: string[], at: number): Promise<void>
  /** Matches still to be fetched for these accounts. */
  openMatches(accountIds: string[]): Promise<{ matchId: string; accountId: string; tries: number }[]>
  progress(accountIds: string[]): Promise<Progress>
  /** Riot's answer for a stored match. */
  rawMatch(matchId: string): Promise<string | null>
  /** Stores a match completely or not at all, and takes it off the list of the linked accounts. */
  saveMatch(record: Match, raw: string, links: Link[], at: number): Promise<void>
  linkMatch(matchId: string, links: Link[], at: number): Promise<void>
  /** Counts a failed try, but not when the last one was less than `pause` ago. */
  countTry(matchId: string, at: number, pause?: number): Promise<void>
  /** Matches of these accounts whose gold at 15 minutes is needed, newest first (ACC-014). */
  courses(accountIds: string[]): Promise<CourseRow[]>
  saveCourse(matchId: string, course: Course, at: number): Promise<void>
  /** Like `countTry`, for the course of a match. */
  countCourseTry(matchId: string, at: number, pause?: number): Promise<void>
  /** Null before anything is known about patches. */
  currentSeason(): Promise<number | null>
  /** Counted games of these accounts, newest first. */
  games(accountIds: string[]): Promise<Game[]>
  /** The enemies in the counted games of these accounts, by the ID of the game. Without a champion: in all of them. */
  enemies(accountIds: string[], championId?: number): Promise<Map<string, Enemy[]>>
  championVersion(): Promise<string | null>
  champion(id: number): Promise<ChampionRow | null>
  saveChampions(version: string, champions: ChampionRow[], at: number): Promise<void>
  sources(): Promise<SourceRecord[]>
  recordSuccess(source: SourceId, at: number, version?: string): Promise<void>
  recordError(source: SourceId, at: number, problem: Problem): Promise<void>
  close(): void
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

/** Without `mayCreate`, a missing file is a problem and not a first start (SET-011). */
export function openStore(file: string, migrationsFolder: string, mayCreate = true): OpenResult {
  const version = readMigrationFiles({ migrationsFolder }).length
  const problem = inspect(file, version, mayCreate)
  if (problem) return { ok: false, problem }

  let sqlite: Database.Database | undefined
  try {
    sqlite = new Database(file)
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')
    migrate(drizzle(sqlite), { migrationsFolder })
    sqlite.pragma(`user_version = ${version}`)
    return { ok: true, store: createStore(sqlite) }
  } catch (error) {
    sqlite?.close()
    return { ok: false, problem: problemOf(error) }
  }
}

function createStore(sqlite: Database.Database): Store {
  const db = drizzle(sqlite)

  async function record(source: SourceId, values: Partial<typeof sourceState.$inferInsert>, at: number) {
    const set = { ...values, updatedAt: at }
    db.insert(sourceState)
      .values({ id: randomUUID(), source, ...set })
      .onConflictDoUpdate({ target: sourceState.source, set })
      .run()
  }

  type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

  const counted = and(
    inArray(match.queueId, Object.keys(COUNTED_QUEUES).map(Number)),
    eq(match.outcome, 'finished'),
  )
  /** The lane opponent. Without a role there is none, because null equals nothing. */
  const other = alias(matchPlayer, 'other')
  const isOpponent = and(
    eq(other.matchId, matchPlayer.matchId),
    ne(other.side, matchPlayer.side),
    eq(other.role, matchPlayer.role),
  )

  /** Champions get their name as Data Dragon writes it, and until that is known, as Riot writes it in the match. */
  function championNames() {
    const names = new Map(db.select({ id: champion.riotId, name: champion.name }).from(champion).all().map((c) => [c.id, c.name]))
    return (id: number, name: string): Champion => ({ id, name: names.get(id) ?? name })
  }

  /** spec: STAT-008.S3 */
  async function currentSeason() {
    const newest = db.select({ patch: match.patch }).from(match).orderBy(desc(match.startedAt)).limit(1).get()
    const source = db
      .select({ version: sourceState.version })
      .from(sourceState)
      .where(eq(sourceState.source, 'dataDragon'))
      .get()
    return seasonOf(newest?.patch, source?.version)
  }

  function link(tx: Tx, matchId: string, riotMatchId: string, links: Link[], at: number) {
    lastCourses = undefined
    for (const { accountId, number } of links) {
      tx.update(matchPlayer)
        .set({ accountId, updatedAt: at })
        .where(and(eq(matchPlayer.matchId, matchId), eq(matchPlayer.number, number)))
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

  return {
    async countMatches() {
      return db.select({ n: count() }).from(match).get()?.n ?? 0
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
    recordSuccess: (source, at, sourceVersion) =>
      record(source, { lastSuccessAt: at, ...(sourceVersion === undefined ? {} : { version: sourceVersion, versionAt: at }) }, at),
    recordError: (source, at, lastError) => record(source, { lastErrorAt: at, lastError }, at),
    async accounts() {
      return db.select().from(account).orderBy(account.position).all()
    },
    async addAccount(values, at) {
      const id = randomUUID()
      const last = db.select({ position: max(account.position) }).from(account).get()?.position ?? -1
      db.insert(account)
        .values({ id, ...values, position: last + 1, selected: true, notFound: false, nameCheckedAt: at, updatedAt: at })
        .run()
      return id
    },
    async changeAccount(id, change, at) {
      db.update(account).set({ ...change, updatedAt: at }).where(eq(account.id, id)).run()
    },
    async moveAccount(id, position, at) {
      db.transaction((tx) => {
        const rows = tx.select({ id: account.id, removedAt: account.removedAt }).from(account).orderBy(account.position).all()
        const shown = rows.filter((row) => row.removedAt === null && row.id !== id).map((row) => row.id)
        shown.splice(position, 0, id)
        const removed = rows.filter((row) => row.removedAt !== null && row.id !== id).map((row) => row.id)
        for (const [index, each] of [...shown, ...removed].entries()) {
          tx.update(account).set({ position: index, updatedAt: at }).where(eq(account.id, each)).run()
        }
      })
    },
    async selectAccounts(ids, at) {
      db.update(account).set({ selected: sql`${inArray(account.id, ids)}`, updatedAt: at }).run()
    },
    async forgetPlayerIds(at) {
      db.update(account).set({ puuid: null, updatedAt: at }).run()
    },
    async knownMatches(accountId) {
      const stored = db
        .select({ id: match.riotId })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(eq(matchPlayer.accountId, accountId))
        .all()
      const jobs = db.select({ id: syncJob.riotMatchId }).from(syncJob).where(eq(syncJob.accountId, accountId)).all()
      return new Set([...stored, ...jobs].map((row) => row.id))
    },
    /** spec: ACC-010 — the list survives a restart, and a match leaves it only when it is stored. */
    async addJobs(accountId, matchIds, at) {
      db.transaction((tx) => {
        for (const riotMatchId of matchIds) {
          tx.insert(syncJob)
            .values({ id: randomUUID(), riotMatchId, accountId, tries: 0, updatedAt: at })
            .onConflictDoNothing()
            .run()
        }
      })
    },
    async openMatches(accountIds) {
      return db
        .select({ matchId: syncJob.riotMatchId, accountId: syncJob.accountId, tries: syncJob.tries })
        .from(syncJob)
        .where(and(inArray(syncJob.accountId, accountIds), lt(syncJob.tries, MAX_TRIES)))
        .all()
    },
    async progress(accountIds) {
      const jobs = (condition: ReturnType<typeof lt>) =>
        db
          .select({ n: countDistinct(syncJob.riotMatchId) })
          .from(syncJob)
          .where(and(inArray(syncJob.accountId, accountIds), condition))
          .get()?.n ?? 0
      const stored = db
        .select({ n: countDistinct(matchPlayer.matchId) })
        .from(matchPlayer)
        .where(inArray(matchPlayer.accountId, accountIds))
        .get()
      return {
        stored: stored?.n ?? 0,
        open: jobs(lt(syncJob.tries, MAX_TRIES)),
        unavailable: jobs(gte(syncJob.tries, MAX_TRIES)),
      }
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
    async saveMatch(record, raw, links, at) {
      const body = gzipSync(raw)
      db.transaction((tx) => {
        const { id: riotId, players, ...values } = record
        const stored = tx.select({ id: match.id }).from(match).where(eq(match.riotId, riotId)).get()
        const matchId = stored?.id ?? randomUUID()
        if (!stored) {
          tx.insert(match).values({ ...values, id: matchId, riotId, updatedAt: at }).run()
          tx.insert(matchRaw).values({ id: randomUUID(), matchId, body, updatedAt: at }).run()
          tx.insert(matchPlayer)
            .values(
              players.map(({ puuid: _puuid, riotId: _riotId, ...player }) => ({
                ...player,
                id: randomUUID(),
                matchId,
                updatedAt: at,
              })),
            )
            .run()
        }
        link(tx, matchId, riotId, links, at)
      })
    },
    async linkMatch(riotMatchId, links, at) {
      db.transaction((tx) => {
        const stored = tx.select({ id: match.id }).from(match).where(eq(match.riotId, riotMatchId)).get()
        if (stored) link(tx, stored.id, riotMatchId, links, at)
      })
    },
    async countTry(matchId, at, pause = 0) {
      db.update(syncJob)
        .set({ tries: sql`${syncJob.tries} + 1`, updatedAt: at })
        .where(and(eq(syncJob.riotMatchId, matchId), or(eq(syncJob.tries, 0), lte(syncJob.updatedAt, at - pause))))
        .run()
    },
    currentSeason,
    async courses(accountIds) {
      const season = await currentSeason()
      const key = [season, ...accountIds].join()
      if (lastCourses?.key !== key) lastCourses = { key, accountIds, season, rows: readCourses(season, accountIds) }
      return lastCourses.rows
    },
    async saveCourse(riotMatchId, course, at) {
      const body = gzipSync(JSON.stringify(course))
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
      })
      renewCourse(riotMatchId)
    },
    async countCourseTry(riotMatchId, at, pause = 0) {
      const stored = db.select({ id: match.id }).from(match).where(eq(match.riotId, riotMatchId)).get()
      if (!stored) return
      db.insert(matchCourse)
        .values({ id: randomUUID(), matchId: stored.id, tries: 1, updatedAt: at })
        .onConflictDoUpdate({
          target: matchCourse.matchId,
          set: { tries: sql`${matchCourse.tries} + 1`, updatedAt: at },
          setWhere: lte(matchCourse.updatedAt, at - pause),
        })
        .run()
      renewCourse(riotMatchId)
    },
    async games(accountIds) {
      const named = championNames()
      const rows = db
        .select({
          id: matchPlayer.id,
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
          ownGold: matchPlayer.gold,
          opponentId: other.championId,
          opponentName: other.championName,
          otherGold: other.gold,
        })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .leftJoin(other, isOpponent)
        .where(and(inArray(matchPlayer.accountId, accountIds), counted))
        .orderBy(desc(match.startedAt), desc(match.riotId), matchPlayer.number)
        .all()
      return rows
        // One game counts once, even if Riot gave two opponents the same role.
        .filter(({ id }, index) => id !== rows[index - 1]?.id)
        .map(({ accountId, queueId, championId, championName, opponentId, opponentName, ownGold, otherGold, ...row }) => ({
          ...row,
          accountId: accountId!,
          queue: COUNTED_QUEUES[queueId as keyof typeof COUNTED_QUEUES],
          champion: named(championId, championName),
          opponent: opponentId === null ? null : named(opponentId, opponentName!),
          // spec: STAT-009
          gold: ownGold === null || otherGold === null ? null : ownGold - otherGold,
        }))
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
    close: () => sqlite.close(),
  }
}
