// What this app remembers of the shared database: what is known to be there already, and up to where it has taken everything.
// How it works: spec/tech/sharing.md. spec: TEAM-004
import { and, desc, eq, inArray, isNotNull, isNull, max, or, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { gunzipSync } from 'node:zlib'
import { RANK_QUEUES } from '../core/match'
import type { KnownPeak } from '../core/seen'
import { notAside } from './counted'
import { addPeaks, peaksOf } from './ranks'
import type { LaterRanks } from './shared/accounts'
import { account, accountRank, mastery, match, matchCourse, matchKills, matchPlayer, matchRaw, rankSeen, sharedAccount, sharedPart, sharedSeat, sharedState, type SharedPartName } from './schema'
import { OF_TEAMS } from './teams'
import type { ChampionPoints } from './store'

type Db = ReturnType<typeof drizzle>

/** An account that is exchanged: a shown one of the sidebar, or one of a team. */
export type ExchangedAccount = Pick<
  typeof account.$inferSelect,
  'id' | 'region' | 'name' | 'tag' | 'puuid' | 'checkedAt' | 'nameCheckedAt' | 'masteryAt' | 'notFound' | 'listedFrom' | 'level' | 'icon'
> & {
  /** In the sidebar. */
  own: boolean
  /** Its ID there. Null as long as it was not looked for. */
  sharedId: string | null
  place: string
  lookAt: number | null
}

/** What of a match is still to be given. `copy`: the lowest number that is free. */
export interface ToGive {
  matchId: string
  /** Riot's answer. Null when it is there already. */
  raw: string | null
  /** As stored, which is the form there too. */
  course: Buffer | null
  kills: Buffer | null
  copies: Partial<Record<SharedPartName, number>>
  seats: { accountId: string; player: number }[]
}

/** What of a match is stored here. */
export interface Stored {
  course: boolean
  kills: boolean
  accountIds: Set<string>
}

export interface ExchangeStore {
  /** Forgets everything when it is another database than the last time, and the accounts that are not exchanged any more. */
  begin(databaseId: string): Promise<void>
  accounts(): Promise<ExchangedAccount[]>
  /** With another ID than before, nothing of it was given or taken yet. */
  isThere(accountId: string, sharedId: string): Promise<void>
  /** It is looked for by its name again. */
  unlink(accountId: string): Promise<void>
  /** The matches of which something is not known to be there, the newest first. */
  ungiven(): Promise<string[]>
  toGive(matchIds: string[]): Promise<ToGive[]>
  /** `broken`: so many copies cannot be read, and there is no other one. */
  noteParts(parts: { matchId: string; part: SharedPartName; broken?: number }[]): Promise<void>
  /** What is there in some copy, readable or not. Changes nothing of what is known. */
  notePartsThere(parts: { matchId: string; part: SharedPartName }[]): Promise<void>
  noteSeats(seats: { matchId: string; accountId: string }[]): Promise<void>
  /** Without those that are not stored. */
  stored(matchIds: string[]): Promise<Map<string, Stored>>
  /** Everything of these accounts from before this place is stored here. */
  notePlace(accountIds: string[], place: string): Promise<void>
  /** As they are given to the others, with the look at this time. */
  ranks(accountId: string, at: number): Promise<LaterRanks>
  /** When the ranks that are stored were read. Null without one. */
  rankedAt(accountId: string): Promise<number | null>
  mastery(accountId: string): Promise<ChampionPoints[]>
  /** Both know this look, or a newer one. */
  noteLook(accountId: string, at: number): Promise<void>
  peaks(accountId: string): Promise<KnownPeak[]>
  /** False when nothing was new. */
  addPeaks(accountId: string, peaks: KnownPeak[], at: number): Promise<boolean>
}

/** So many IDs at once, whatever their number. */
const among = (ids: string[]) => sql`(select value from json_each(${JSON.stringify(ids)}))`

/** `write` runs a change that touches no games of Riot. `season`: the current one. */
export function createExchangeStore(db: Db, write: (change: () => unknown) => void, season: () => number | null): ExchangeStore {
  const isShown = and(eq(account.own, true), isNull(account.removedAt))
  // Never a guest. spec: LOOK-003.S4
  const isExchanged = or(isShown, sql`${account.id} in ${OF_TEAMS}`)
  const exchanged = db.select({ id: sharedAccount.accountId }).from(sharedAccount)
  const partThere = (part: SharedPartName) =>
    sql`exists (select 1 from ${sharedPart} where ${sharedPart.riotMatchId} = ${match.riotId} and ${sharedPart.part} = ${part} and ${sharedPart.broken} = 0)`

  return {
    async begin(databaseId) {
      const known = db.select().from(sharedState).get()
      const wanted = db.select({ id: account.id }).from(account).where(isExchanged)
      write(() =>
        db.transaction((tx) => {
          if (known?.databaseId !== databaseId) {
            for (const table of [sharedState, sharedAccount, sharedPart, sharedSeat]) tx.delete(table).run()
            tx.insert(sharedState).values({ id: 'shared', databaseId, updatedAt: 0 }).run()
          }
          tx.delete(sharedAccount).where(sql`${sharedAccount.accountId} not in ${wanted}`).run()
          tx.delete(sharedSeat).where(sql`${sharedSeat.accountId} not in ${exchanged}`).run()
        }),
      )
    },
    async accounts() {
      const { id, region, name, tag, puuid, checkedAt, nameCheckedAt, masteryAt, notFound, listedFrom, level, icon } = account
      return db
        .select({
          ...{ id, region, name, tag, puuid, checkedAt, nameCheckedAt, masteryAt, notFound, listedFrom, level, icon },
          own: sql<boolean>`${isShown}`.mapWith(Boolean),
          ...{ sharedId: sharedAccount.sharedId, place: sql<string>`coalesce(${sharedAccount.place}, '0')`, lookAt: sharedAccount.lookAt },
        })
        .from(account)
        .leftJoin(sharedAccount, eq(sharedAccount.accountId, account.id))
        .where(isExchanged)
        .orderBy(desc(account.own), account.position)
        .all()
    },
    async isThere(accountId, sharedId) {
      write(() =>
        db.transaction((tx) => {
          // Two rows here that turned out to be one person there: the one that asks has it.
          tx.delete(sharedAccount).where(or(eq(sharedAccount.accountId, accountId), eq(sharedAccount.sharedId, sharedId))).run()
          tx.delete(sharedSeat).where(eq(sharedSeat.accountId, accountId)).run()
          tx.insert(sharedAccount).values({ accountId, sharedId }).run()
        }),
      )
    },
    async unlink(accountId) {
      write(() =>
        db.transaction((tx) => {
          tx.delete(sharedAccount).where(eq(sharedAccount.accountId, accountId)).run()
          tx.delete(sharedSeat).where(eq(sharedSeat.accountId, accountId)).run()
        }),
      )
    },
    async ungiven() {
      const unknownSeat = sql`exists (select 1 from ${matchPlayer} where ${matchPlayer.matchId} = ${match.id} and ${matchPlayer.accountId} in ${exchanged}
        and not exists (select 1 from ${sharedSeat} where ${sharedSeat.riotMatchId} = ${match.riotId} and ${sharedSeat.accountId} = ${matchPlayer.accountId}))`
      return db
        .select({ id: match.riotId })
        .from(match)
        .innerJoin(matchRaw, eq(matchRaw.matchId, match.id))
        .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
        .leftJoin(matchKills, eq(matchKills.matchId, match.id))
        .where(
          and(
            notAside,
            inArray(match.id, db.select({ id: matchPlayer.matchId }).from(matchPlayer).where(inArray(matchPlayer.accountId, exchanged))),
            or(
              sql`not ${partThere('match')}`,
              and(isNotNull(matchCourse.body), sql`not ${partThere('course')}`),
              and(isNotNull(matchKills.body), sql`not ${partThere('kills')}`),
              unknownSeat,
            ),
          ),
        )
        .orderBy(desc(match.startedAt), desc(match.riotId))
        .all()
        .map(({ id }) => id)
    },
    async toGive(matchIds) {
      const rows = db
        .select({ id: match.id, matchId: match.riotId, raw: matchRaw.body, course: matchCourse.body, kills: matchKills.body })
        .from(match)
        .innerJoin(matchRaw, eq(matchRaw.matchId, match.id))
        .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
        .leftJoin(matchKills, eq(matchKills.matchId, match.id))
        .where(inArray(match.riotId, matchIds))
        .all()
      const parts = db.select().from(sharedPart).where(inArray(sharedPart.riotMatchId, matchIds)).all()
      const seats = db
        .select({ id: matchPlayer.matchId, accountId: matchPlayer.accountId, player: matchPlayer.number })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .leftJoin(sharedSeat, and(eq(sharedSeat.riotMatchId, match.riotId), eq(sharedSeat.accountId, matchPlayer.accountId)))
        .where(and(inArray(match.riotId, matchIds), inArray(matchPlayer.accountId, exchanged), isNull(sharedSeat.accountId)))
        .all()
      return rows.map(({ id, matchId, raw, course, kills }) => {
        const there = new Map(parts.filter((each) => each.riotMatchId === matchId).map(({ part, broken }) => [part, broken]))
        const isMissing = (part: SharedPartName) => there.get(part) !== 0
        return {
          matchId,
          raw: isMissing('match') ? gunzipSync(raw).toString('utf8') : null,
          course: isMissing('course') ? course : null,
          kills: isMissing('kills') ? kills : null,
          copies: Object.fromEntries([...there].map(([part, broken]) => [part, broken + 1])),
          seats: seats.flatMap((each) => (each.id === id && each.accountId !== null ? [{ accountId: each.accountId, player: each.player }] : [])),
        }
      })
    },
    async noteParts(parts) {
      write(() =>
        db.transaction((tx) => {
          for (const { matchId: riotMatchId, part, broken = 0 } of parts) {
            tx.insert(sharedPart).values({ riotMatchId, part, broken }).onConflictDoUpdate({ target: [sharedPart.riotMatchId, sharedPart.part], set: { broken } }).run()
          }
        }),
      )
    },
    async notePartsThere(parts) {
      write(() =>
        db.transaction((tx) => {
          for (const { matchId: riotMatchId, part } of parts) tx.insert(sharedPart).values({ riotMatchId, part }).onConflictDoNothing().run()
        }),
      )
    },
    async noteSeats(seats) {
      write(() =>
        db.transaction((tx) => {
          for (const { matchId: riotMatchId, accountId } of seats) tx.insert(sharedSeat).values({ riotMatchId, accountId }).onConflictDoNothing().run()
        }),
      )
    },
    async stored(matchIds) {
      const rows = db
        .select({
          ...{ id: match.id, matchId: match.riotId, course: sql<number>`${matchCourse.body} is not null` },
          // Those that came by themselves, or with the course.
          kills: sql<number>`coalesce(${matchKills.state} = 'known', 0)`,
        })
        .from(match)
        .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
        .leftJoin(matchKills, eq(matchKills.matchId, match.id))
        .where(inArray(match.riotId, among(matchIds)))
        .all()
      const found = new Map(rows.map(({ id, course, kills }) => [id, { course: Boolean(course), kills: Boolean(kills), accountIds: new Set<string>() }]))
      const players = db
        .select({ id: matchPlayer.matchId, accountId: matchPlayer.accountId })
        .from(matchPlayer)
        .where(and(inArray(matchPlayer.matchId, among([...found.keys()])), isNotNull(matchPlayer.accountId)))
        .all()
      for (const { id, accountId } of players) found.get(id)!.accountIds.add(accountId!)
      return new Map(rows.map(({ id, matchId }) => [matchId, found.get(id)!]))
    },
    async notePlace(accountIds, place) {
      write(() => db.update(sharedAccount).set({ place }).where(inArray(sharedAccount.accountId, accountIds)).run())
    },
    async ranks(accountId, at) {
      const rows = db.select().from(accountRank).where(eq(accountRank.accountId, accountId)).all()
      const seen = db.select().from(rankSeen).where(eq(rankSeen.accountId, accountId)).orderBy(desc(rankSeen.season)).all()
      const ranks: LaterRanks = {}
      for (const queue of RANK_QUEUES) {
        const row = rows.find((each) => each.queue === queue)
        if (!row) continue
        const games = seen.find((each) => each.queue === queue)?.games
        ranks[queue] = { tier: row.tier, division: row.division, points: row.points, ...(games != null && { games }), ...(row.updatedAt > at && { later: row.updatedAt - at }) }
      }
      return ranks
    },
    async rankedAt(accountId) {
      return db.select({ at: max(accountRank.updatedAt) }).from(accountRank).where(eq(accountRank.accountId, accountId)).get()?.at ?? null
    },
    async mastery(accountId) {
      return db.select({ championId: mastery.championId, points: mastery.points }).from(mastery).where(eq(mastery.accountId, accountId)).orderBy(mastery.championId).all()
    },
    async noteLook(accountId, at) {
      write(() => db.update(sharedAccount).set({ lookAt: at }).where(eq(sharedAccount.accountId, accountId)).run())
    },
    async peaks(accountId) {
      return peaksOf(db, accountId, season())
    },
    async addPeaks(accountId, peaks, at) {
      let some = false
      write(() => (some = addPeaks(db, accountId, peaks, at)))
      return some
    },
  }
}
