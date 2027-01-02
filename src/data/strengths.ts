// What is stored for the comparison with the lane opponents: the measures of both, and the early deaths. spec: STAT-039 to STAT-044
import { and, desc, eq, getTableColumns, inArray, isNotNull, isNull, lt, notExists, or, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { alias } from 'drizzle-orm/sqlite-core'
import { randomUUID } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'
import { z } from 'zod'
import { ROLES, type Course, type Kill } from '../core/match'
import type { RegionId } from '../core/regions'
import { earlyDeaths, type EarlyDeath, type Measured } from '../core/strengths'
import { counted } from './counted'
import { account, guestAccount, match, matchCourse, matchKills, matchMeasure, matchPlayer, teamAccount } from './schema'

type Db = ReturnType<typeof drizzle>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** After so many failed tries nobody asks for the kills of a match any more, like for its course. */
const MAX_TRIES = 3

/** One game of a player with the lane opponent. */
export interface MeasuredPair {
  /** Riot's numbers in the match. */
  number: number
  opponentNumber: number
  side: number
  mine: Measured
  theirs: Measured
}

export type KillsOfMatch =
  | { state: 'known'; early: EarlyDeath[] }
  /** Riot can be asked for them, or was asked already. */
  | { state: 'open' | 'wanted'; riotId: string }
  /** `gone`: nobody has any that say something. `unread`: they may be in the stored course, which is still to be looked at. */
  | { state: 'gone' | 'unread' }

export interface StrengthStore {
  /**
   * By the ID of the game, whether it can be compared. False: it does not count here, because Riot names no lane opponent. A
   * game that is missing is still to be gone through.
   */
  comparable(gameIds: string[]): Promise<Map<string, boolean>>
  /** The numbers of those that can be compared. */
  pairs(gameIds: string[]): Promise<Map<string, MeasuredPair>>
  /** By the ID of the match in this database. None is left out. */
  kills(matchIds: string[]): Promise<Map<string, KillsOfMatch>>
  /** spec: STAT-044.S6 — the player asks for the kills of these matches. */
  wantKills(matchIds: string[], at: number): Promise<void>
  /** What is still to come is not wanted any more: of matches that began earlier, or of these. */
  dropKills(at: number, which: { before: number } | { matchIds: string[] }): Promise<void>
  /** What the player asked for and is not there yet, the newest first. `region`: of one of the accounts in it. */
  wantedKills(): Promise<{ riotId: string; region: RegionId; accountId: string }[]>
  /** Null: Riot has none for this match, and it is never asked again. spec: STAT-044.S7 */
  saveKills(riotId: string, kills: Kill[] | null, at: number): Promise<void>
  countKillsTry(riotId: string, at: number): Promise<void>
}

/** What the store itself writes along with a match or a course. */
export interface StrengthWriter {
  /** `raw`: Riot's answer for a match whose players are stored. Only a counted game is measured. */
  measure(tx: Tx, matchId: string, raw: unknown, at: number): void
  /** A course that was just loaded. */
  noteCourse(tx: Tx, matchId: string, kills: Kill[] | undefined, at: number): void
  /** An account was removed: what is still to come and nobody else has is not wanted any more. spec: STAT-044.S8 */
  forgetKills(tx: Tx, at: number): void
  /** Looks for kills in so many stored courses that nobody has looked at. Returns how many there were. */
  readCourses(limit: number, at: number): number
}

/** Missing or strange counts as not sent. */
const amount = z.number().nonnegative().optional().catch(undefined)
/** How many a team took of one kind. */
const taken = z.object({ kills: amount }).optional().catch(undefined)
const answer = z.object({
  info: z.object({
    participants: z.array(
      z.object({
        participantId: z.number().int(),
        ...{ teamId: z.number().optional().catch(undefined), totalMinionsKilled: amount, neutralMinionsKilled: amount, visionScore: amount, deaths: amount, wardsPlaced: amount },
        challenges: z
          .object({
            ...{ laningPhaseGoldExpAdvantage: amount, takedownsFirstXMinutes: amount, laneMinionsFirst10Minutes: amount, jungleCsBefore10Minutes: amount },
            ...{ soloKills: amount, controlWardsPlaced: amount, wardTakedowns: amount, killParticipation: amount },
            ...{ dragonTakedowns: amount, baronTakedowns: amount, voidMonsterKill: amount },
          })
          .optional()
          .catch(undefined),
      }),
    ),
    teams: z
      .array(z.object({ teamId: z.number(), objectives: z.object({ dragon: taken, horde: taken, riftHerald: taken, baron: taken }).optional().catch(undefined) }))
      .optional()
      .catch(undefined),
  }),
})
type Answer = z.infer<typeof answer>['info']
type Participant = Answer['participants'][number]
type Objectives = NonNullable<Answer['teams']>[number]['objectives']

/** `team`: what the own team took. spec: STAT-040.S1, STAT-047.S3 */
function numbersOf({ challenges = {}, ...player }: Participant, team: Objectives): Measured {
  const both = (a: number | undefined, b: number | undefined) => (a === undefined || b === undefined ? null : a + b)
  return {
    laneWon: challenges.laningPhaseGoldExpAdvantage ?? null,
    earlyTakedowns: challenges.takedownsFirstXMinutes ?? null,
    cs10: both(challenges.laneMinionsFirst10Minutes, challenges.jungleCsBefore10Minutes),
    soloKills: challenges.soloKills ?? null,
    cs: both(player.totalMinionsKilled, player.neutralMinionsKilled),
    vision: player.visionScore ?? null,
    controlWards: challenges.controlWardsPlaced ?? null,
    wardsCleared: challenges.wardTakedowns ?? null,
    deaths: player.deaths ?? null,
    killShare: challenges.killParticipation ?? null,
    dragons: challenges.dragonTakedowns ?? null,
    voidMonsters: challenges.voidMonsterKill ?? null,
    barons: challenges.baronTakedowns ?? null,
    teamDragons: team?.dragon?.kills ?? null,
    teamEarly: both(team?.horde?.kills, team?.riftHerald?.kills),
    teamBarons: team?.baron?.kills ?? null,
    wardsPlaced: player.wardsPlaced ?? null,
  }
}

/** So many IDs at once, whatever their number. */
const among = (ids: string[]) => sql`(select value from json_each(${JSON.stringify(ids)}))`

/** `write` runs a change that touches no games of Riot. `givenUp`: what is not measured by now will not be. */
export function createStrengthStore(db: Db, write: (change: () => void) => void, givenUp: () => boolean): StrengthStore & StrengthWriter {
  /** A game never changes once it is measured, so it is read once. */
  const knownComparable = new Map<string, boolean>()
  const knownPairs = new Map<string, MeasuredPair>()
  /** After an update the stored games are measured once more, and until then their old numbers stay on the pages. spec: STAT-047.S4 */
  let allMeasured = false
  function notMeasuredYet(): ReadonlySet<string> {
    if (allMeasured) return new Set()
    const left = db.select({ id: match.id }).from(match).where(eq(match.measured, false)).all()
    allMeasured = left.length === 0
    return new Set(left.map(({ id }) => id))
  }
  /** By the ID of the match. What is known never changes either. */
  const knownKills = new Map<string, KillsOfMatch>()
  const theirs = alias(matchMeasure, 'theirs')
  const numbersIn = (table: typeof matchMeasure | typeof theirs) => {
    const { matchId: _matchId, number: _number, updatedAt: _updatedAt, opponentNumber: _opponentNumber, ...numbers } = getTableColumns(table)
    return numbers
  }
  const { matchId: _matchId, number: _number, ...replaced } = getTableColumns(matchMeasure)
  const latest = Object.fromEntries(Object.entries(replaced).map(([name, column]) => [name, sql.raw(`excluded."${column.name}"`)]))
  const NUMBERS = Object.keys(numbersIn(matchMeasure)) as (keyof Measured)[]
  const measuredFrom = (row: (number | null)[], from: number) => Object.fromEntries(NUMBERS.map((name, i) => [name, row[from + i]!])) as unknown as Measured
  const ofPlayer = and(eq(matchMeasure.matchId, matchPlayer.matchId), eq(matchMeasure.number, matchPlayer.number))

  const idOf = (tx: Tx | Db, riotId: string) => tx.select({ id: match.id }).from(match).where(eq(match.riotId, riotId)).get()?.id

  /** Null: nothing can be said, and nothing will be. */
  function keep(tx: Tx, matchId: string, early: EarlyDeath[] | null, body: Buffer | null, at: number): void {
    const set = early ? { state: 'known' as const, early, body, updatedAt: at } : { state: 'gone' as const, updatedAt: at }
    tx.insert(matchKills)
      .values({ id: randomUUID(), matchId, ...set })
      // What is known stays when a later answer has nothing.
      .onConflictDoUpdate({ target: matchKills.matchId, set, setWhere: early ? undefined : sql`${matchKills.state} <> 'known'` })
      .run()
  }
  function earlyOf(tx: Tx, matchId: string, kills: Kill[]): EarlyDeath[] | null {
    const players = tx.select({ number: matchPlayer.number, side: matchPlayer.side, role: matchPlayer.role }).from(matchPlayer).where(eq(matchPlayer.matchId, matchId)).all()
    return earlyDeaths(kills, players)
  }
  function killRows(matchIds: string[]) {
    if (matchIds.length === 0) return []
    return db
      .select({ id: match.id, riotId: match.riotId, state: matchKills.state, early: matchKills.early })
      .from(match)
      .leftJoin(matchKills, eq(matchKills.matchId, match.id))
      .where(inArray(match.id, among(matchIds)))
      .all()
  }
  /** Courses are large and lie all over the data file, so only those that say something are looked at. */
  function courseRows(matchIds: string[]) {
    if (matchIds.length === 0) return new Map<string, { stored: number; tries: number }>()
    const rows = db
      .select({ id: matchCourse.matchId, stored: sql<number>`${matchCourse.body} is not null`, tries: matchCourse.tries })
      .from(matchCourse)
      .where(inArray(matchCourse.matchId, among(matchIds)))
      .all()
    return new Map(rows.map((row) => [row.id, row]))
  }
  const noteCourse: StrengthWriter['noteCourse'] = (tx, matchId, kills, at) => keep(tx, matchId, kills ? earlyOf(tx, matchId, kills) : null, null, at)

  return {
    async comparable(gameIds) {
      const missing = gameIds.filter((id) => !knownComparable.has(id))
      if (missing.length > 0) {
        const rows = db.select({ id: matchPlayer.id }).from(matchPlayer).innerJoin(matchMeasure, ofPlayer).where(inArray(matchPlayer.id, among(missing))).all()
        for (const { id } of rows) knownComparable.set(id, true)
        // Of nearly all games the numbers are there, so only the others are asked whether anybody has looked at them.
        const without = missing.filter((id) => !knownComparable.has(id))
        const looked = db
          .select({ id: matchPlayer.id })
          .from(matchPlayer)
          .innerJoin(match, eq(match.id, matchPlayer.matchId))
          .where(and(inArray(matchPlayer.id, among(without)), eq(match.measured, true)))
          .all()
        for (const { id } of looked) knownComparable.set(id, false)
      }
      return new Map(
        gameIds.flatMap((id) => {
          const known = knownComparable.get(id)
          return known !== undefined ? [[id, known] as const] : givenUp() ? [[id, false] as const] : []
        }),
      )
    },
    async pairs(gameIds) {
      const missing = gameIds.filter((id) => !knownPairs.has(id))
      if (missing.length > 0) {
        const old = notMeasuredYet()
        const found = new Map<string, MeasuredPair>()
        // Without the mapping of Drizzle, which takes as long as the reading with so many numbers.
        const rows = db
          .select({
            ...{ id: matchPlayer.id, matchId: matchPlayer.matchId, number: matchPlayer.number, side: matchPlayer.side, opponentNumber: matchMeasure.opponentNumber },
            mine: numbersIn(matchMeasure),
            theirs: numbersIn(theirs),
          })
          .from(matchPlayer)
          .innerJoin(matchMeasure, ofPlayer)
          .innerJoin(theirs, and(eq(theirs.matchId, matchMeasure.matchId), eq(theirs.number, matchMeasure.opponentNumber)))
          .where(inArray(matchPlayer.id, among(missing)))
          .values() as [id: string, matchId: string, number: number, side: number, opponentNumber: number, ...numbers: (number | null)[]][]
        for (const [id, matchId, number, side, opponentNumber, ...numbers] of rows) {
          const pair = { number, side, opponentNumber, mine: measuredFrom(numbers, 0), theirs: measuredFrom(numbers, NUMBERS.length) }
          ;(old.has(matchId) ? found : knownPairs).set(id, pair)
        }
        for (const id of gameIds) if (knownPairs.has(id)) found.set(id, knownPairs.get(id)!)
        return found
      }
      return new Map(gameIds.flatMap((id) => (knownPairs.has(id) ? [[id, knownPairs.get(id)!] as const] : [])))
    },
    async kills(matchIds) {
      const found = new Map<string, KillsOfMatch>()
      const rows = killRows(matchIds.filter((id) => !knownKills.has(id)))
      const courses = courseRows(rows.flatMap(({ id, state }) => (state === null ? [id] : [])))
      for (const { id, riotId, state, early } of rows) {
        const course = courses.get(id)
        if (state === 'known') knownKills.set(id, { state, early: early ?? [] })
        else if (state === 'wanted' || state === 'open') found.set(id, { state, riotId })
        // When the app gave up on the stored ones, Riot can still be asked.
        else if (course?.stored) found.set(id, givenUp() ? { state: 'open', riotId } : { state: 'unread' })
        // spec: STAT-044.S7 — Riot was asked for its course often enough.
        else found.set(id, state === 'gone' || (course?.tries ?? 0) >= MAX_TRIES ? { state: 'gone' } : { state: 'open', riotId })
      }
      for (const id of matchIds) if (knownKills.has(id)) found.set(id, knownKills.get(id)!)
      return found
    },
    async wantKills(matchIds, at) {
      const set = { state: 'wanted' as const, tries: 0, updatedAt: at }
      write(() =>
        db.transaction((tx) => {
          for (const matchId of matchIds) {
            tx.insert(matchKills)
              .values({ id: randomUUID(), matchId, ...set })
              .onConflictDoUpdate({ target: matchKills.matchId, set, setWhere: eq(matchKills.state, 'open') })
              .run()
          }
        }),
      )
    },
    async dropKills(at, which) {
      const these = 'matchIds' in which ? among(which.matchIds) : db.select({ id: match.id }).from(match).where(lt(match.startedAt, which.before))
      write(() =>
        db
          .update(matchKills)
          .set({ state: 'open', updatedAt: at })
          .where(and(eq(matchKills.state, 'wanted'), inArray(matchKills.matchId, these)))
          .run(),
      )
    },
    async wantedKills() {
      const owner = db.select({ region: account.region }).from(matchPlayer).innerJoin(account, eq(account.id, matchPlayer.accountId)).where(eq(matchPlayer.matchId, match.id)).limit(1)
      // An own account before one of a team. spec: SET-028.S4
      const holder = db.select({ id: account.id }).from(matchPlayer).innerJoin(account, eq(account.id, matchPlayer.accountId)).where(eq(matchPlayer.matchId, match.id)).orderBy(desc(account.own)).limit(1)
      const rows = db
        .select({ riotId: match.riotId, region: sql<RegionId | null>`${owner}`, accountId: sql<string>`${holder}` })
        .from(matchKills)
        .innerJoin(match, eq(match.id, matchKills.matchId))
        .where(eq(matchKills.state, 'wanted'))
        .orderBy(desc(match.startedAt), desc(match.riotId))
        .all()
      // Without an account there is nobody left who could look at it.
      return rows.flatMap(({ riotId, region, accountId }) => (region === null ? [] : [{ riotId, region, accountId }]))
    },
    async saveKills(riotId, kills, at) {
      const body = kills && gzipSync(JSON.stringify(kills))
      write(() =>
        db.transaction((tx) => {
          const matchId = idOf(tx, riotId)
          if (matchId !== undefined) keep(tx, matchId, kills && earlyOf(tx, matchId, kills), body, at)
        }),
      )
    },
    async countKillsTry(riotId, at) {
      const matchId = idOf(db, riotId)
      if (matchId === undefined) return
      const tries = sql`${matchKills.tries} + 1`
      const set = { tries, state: sql`case when ${tries} >= ${MAX_TRIES} then 'gone' else ${matchKills.state} end`, updatedAt: at }
      write(() => db.update(matchKills).set(set).where(and(eq(matchKills.matchId, matchId), eq(matchKills.state, 'wanted'))).run())
    },

    forgetKills(tx, at) {
      const ofSomebody = tx
        .select({ id: matchPlayer.matchId })
        .from(matchPlayer)
        .innerJoin(account, eq(account.id, matchPlayer.accountId))
        .leftJoin(teamAccount, eq(teamAccount.accountId, account.id))
        .leftJoin(guestAccount, eq(guestAccount.accountId, account.id))
        .where(and(eq(matchPlayer.matchId, matchKills.matchId), or(and(eq(account.own, true), isNull(account.removedAt)), isNotNull(teamAccount.id), isNotNull(guestAccount.id))))
      tx.update(matchKills)
        .set({ state: 'open', updatedAt: at })
        .where(and(eq(matchKills.state, 'wanted'), notExists(ofSomebody)))
        .run()
    },
    measure(tx, matchId, raw, at) {
      const read = answer.safeParse(raw)
      if (!read.success) return
      const { participants, teams = [] } = read.data.info
      const sent = new Map(participants.map((player) => [player.participantId, player]))
      const byTeam = new Map(teams.map(({ teamId, objectives }) => [teamId, objectives]))
      const numbers = (player: Participant) => numbersOf(player, player.teamId === undefined ? undefined : byTeam.get(player.teamId))
      const players = tx
        .select({ number: matchPlayer.number, side: matchPlayer.side, role: matchPlayer.role })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .where(and(eq(matchPlayer.matchId, matchId), counted))
        .all()
      // spec: STAT-039.S5 — exactly one player on each side, or nobody knows who met whom.
      const rows = ROLES.flatMap((role) => {
        const [one, two, ...more] = players.filter((player) => player.role === role)
        if (!one || !two || more.length > 0 || one.side === two.side) return []
        const [first, second] = [sent.get(one.number), sent.get(two.number)]
        if (!first || !second) return []
        return [
          { matchId, number: one.number, opponentNumber: two.number, ...numbers(first), updatedAt: at },
          { matchId, number: two.number, opponentNumber: one.number, ...numbers(second), updatedAt: at },
        ]
      })
      if (rows.length === 0) return
      // A later version of the app measures more, so the new numbers take the place of the old ones. spec: STAT-047.S4
      tx.insert(matchMeasure).values(rows).onConflictDoUpdate({ target: [matchMeasure.matchId, matchMeasure.number], set: latest }).run()
    },
    noteCourse,
    readCourses(limit, at) {
      const waiting = db
        .select({ matchId: matchCourse.matchId, body: matchCourse.body })
        .from(matchCourse)
        .leftJoin(matchKills, eq(matchKills.matchId, matchCourse.matchId))
        .where(and(isNotNull(matchCourse.body), isNull(matchKills.id)))
        .limit(limit)
        .all()
      if (waiting.length === 0) return 0
      write(() =>
        db.transaction((tx) => {
          for (const { matchId, body } of waiting) {
            let kills: Kill[] | undefined
            // One that cannot be read has none, like those from before they were kept.
            try {
              kills = (JSON.parse(gunzipSync(body!).toString('utf8')) as Course).kills
            } catch {}
            if (kills) noteCourse(tx, matchId, kills, at)
            else tx.insert(matchKills).values({ id: randomUUID(), matchId, state: 'open', updatedAt: at }).run()
          }
        }),
      )
      return waiting.length
    },
  }
}
