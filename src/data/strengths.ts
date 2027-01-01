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
import { account, match, matchCourse, matchKills, matchMeasure, matchPlayer, teamAccount } from './schema'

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
   * By the ID of the game. Null: it does not count here, because Riot names no lane opponent. A game that is missing is still
   * to be gone through.
   */
  measured(gameIds: string[]): Promise<Map<string, MeasuredPair | null>>
  /** By the ID of the match in this database. None is left out. */
  kills(matchIds: string[]): Promise<Map<string, KillsOfMatch>>
  /** spec: STAT-044.S6 — the player asks for the kills of these matches. */
  wantKills(matchIds: string[], at: number): Promise<void>
  /** What is still to come is not wanted any more: of matches that began earlier, or of these. */
  dropKills(at: number, which: { before: number } | { matchIds: string[] }): Promise<void>
  /** What the player asked for and is not there yet, the newest first. `region`: of one of the accounts in it. */
  wantedKills(): Promise<{ riotId: string; region: RegionId }[]>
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
const answer = z.object({
  info: z.object({
    participants: z.array(
      z.object({
        participantId: z.number().int(),
        ...{ totalMinionsKilled: amount, neutralMinionsKilled: amount, visionScore: amount, deaths: amount },
        challenges: z
          .object({
            ...{ laningPhaseGoldExpAdvantage: amount, takedownsFirstXMinutes: amount, laneMinionsFirst10Minutes: amount, jungleCsBefore10Minutes: amount },
            ...{ soloKills: amount, controlWardsPlaced: amount, wardTakedowns: amount, killParticipation: amount },
          })
          .optional()
          .catch(undefined),
      }),
    ),
  }),
})
type Participant = z.infer<typeof answer>['info']['participants'][number]

/** spec: STAT-040.S1 */
function numbersOf({ challenges = {}, ...player }: Participant): Measured {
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
  }
}

/** So many IDs at once, whatever their number. */
const among = (ids: string[]) => sql`(select value from json_each(${JSON.stringify(ids)}))`

/** `write` runs a change that touches no games of Riot. `givenUp`: what is not measured by now will not be. */
export function createStrengthStore(db: Db, write: (change: () => void) => void, givenUp: () => boolean): StrengthStore & StrengthWriter {
  /** A game never changes once it is measured, so it is read once. */
  const measuredGames = new Map<string, MeasuredPair | null>()
  /** By the ID of the match. What is known never changes either. */
  const knownKills = new Map<string, KillsOfMatch>()
  const theirs = alias(matchMeasure, 'theirs')
  const opponent = alias(matchPlayer, 'opponent')
  // The ID comes first: Drizzle takes a joined row whose first column is empty for no row at all.
  const { updatedAt: _updatedAt, opponentId: _opponentId, ...numbers } = getTableColumns(matchMeasure)
  const { updatedAt: _theirUpdatedAt, opponentId: _theirOpponentId, ...theirNumbers } = getTableColumns(theirs)
  const withoutId = ({ id: _, ...measured }: Measured & { id: string }): Measured => measured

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
      .select({
        ...{ id: match.id, riotId: match.riotId, state: matchKills.state, early: matchKills.early },
        course: sql<number>`${matchCourse.body} is not null`,
        tries: matchCourse.tries,
      })
      .from(match)
      .leftJoin(matchKills, eq(matchKills.matchId, match.id))
      .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
      .where(inArray(match.id, among(matchIds)))
      .all()
  }
  const noteCourse: StrengthWriter['noteCourse'] = (tx, matchId, kills, at) => keep(tx, matchId, kills ? earlyOf(tx, matchId, kills) : null, null, at)

  return {
    async measured(gameIds) {
      const missing = gameIds.filter((id) => !measuredGames.has(id))
      if (missing.length > 0) {
        const rows = db
          .select({
            ...{ id: matchPlayer.id, number: matchPlayer.number, side: matchPlayer.side, opponentNumber: opponent.number },
            mine: numbers,
            theirs: theirNumbers,
          })
          .from(matchPlayer)
          .innerJoin(match, eq(match.id, matchPlayer.matchId))
          .leftJoin(matchMeasure, eq(matchMeasure.id, matchPlayer.id))
          .leftJoin(theirs, eq(theirs.id, matchMeasure.opponentId))
          .leftJoin(opponent, eq(opponent.id, matchMeasure.opponentId))
          .where(and(inArray(matchPlayer.id, among(missing)), eq(match.measured, true)))
          .all()
        for (const { id, mine, theirs, opponentNumber, ...row } of rows) {
          measuredGames.set(id, mine && theirs && opponentNumber !== null ? { ...row, opponentNumber, mine: withoutId(mine), theirs: withoutId(theirs) } : null)
        }
      }
      return new Map(
        gameIds.flatMap((id) => {
          const pair = measuredGames.get(id)
          return pair !== undefined ? [[id, pair] as const] : givenUp() ? [[id, null] as const] : []
        }),
      )
    },
    async kills(matchIds) {
      const found = new Map<string, KillsOfMatch>()
      for (const row of killRows(matchIds.filter((id) => !knownKills.has(id)))) {
        const { id, riotId, state, early, course, tries } = row
        if (state === 'known') knownKills.set(id, { state, early: early ?? [] })
        else if (state === 'wanted' || state === 'open') found.set(id, { state, riotId })
        // When the app gave up on the stored ones, Riot can still be asked.
        else if (state === null && course) found.set(id, givenUp() ? { state: 'open', riotId } : { state: 'unread' })
        // spec: STAT-044.S7 — Riot was asked for its course often enough.
        else found.set(id, state === 'gone' || (tries ?? 0) >= MAX_TRIES ? { state: 'gone' } : { state: 'open', riotId })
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
      const rows = db
        .select({ riotId: match.riotId, region: sql<RegionId | null>`${owner}` })
        .from(matchKills)
        .innerJoin(match, eq(match.id, matchKills.matchId))
        .where(eq(matchKills.state, 'wanted'))
        .orderBy(desc(match.startedAt), desc(match.riotId))
        .all()
      // Without an account there is nobody left who could look at it.
      return rows.flatMap(({ riotId, region }) => (region === null ? [] : [{ riotId, region }]))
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
        .where(and(eq(matchPlayer.matchId, matchKills.matchId), or(and(eq(account.own, true), isNull(account.removedAt)), isNotNull(teamAccount.id))))
      tx.update(matchKills)
        .set({ state: 'open', updatedAt: at })
        .where(and(eq(matchKills.state, 'wanted'), notExists(ofSomebody)))
        .run()
    },
    measure(tx, matchId, raw, at) {
      const read = answer.safeParse(raw)
      if (!read.success) return
      const sent = new Map(read.data.info.participants.map((player) => [player.participantId, player]))
      const players = tx
        .select({ id: matchPlayer.id, number: matchPlayer.number, side: matchPlayer.side, role: matchPlayer.role })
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
          { id: one.id, opponentId: two.id, ...numbersOf(first), updatedAt: at },
          { id: two.id, opponentId: one.id, ...numbersOf(second), updatedAt: at },
        ]
      })
      if (rows.length > 0) tx.insert(matchMeasure).values(rows).onConflictDoNothing().run()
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
