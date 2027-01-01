// The ranks of the accounts, one row for each queue: what Riot says today, and what was seen in every season.
// Beside them what OP.GG knows of earlier years. spec: ACC-007, STAT-024, STAT-030, STAT-033
import { and, desc, eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { RANK_QUEUES, sameRiotId, seasonAt } from '../core/match'
import { rankValue } from '../core/rank'
import { countingRank, seasonOfRank, type KnownPeak, type PastRank, type Seen, type SeenRank } from '../core/seen'
import type { FetchedRanks, Rank, Ranks } from '../core/types'
import { account, accountRank, pastRank, rankSeen } from './schema'

type Db = ReturnType<typeof drizzle>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Row = typeof rankSeen.$inferSelect

export type AccountRow = typeof account.$inferSelect & { ranks: Ranks }

const toSeen = (row: Row): SeenRank => ({
  accountId: row.accountId,
  queue: row.queue,
  season: row.season,
  peak: { tier: row.peakTier, division: row.peakDivision, points: row.peakPoints, at: row.peakAt },
  last: { tier: row.lastTier, division: row.lastDivision, points: row.lastPoints, at: row.lastAt },
  games: row.games,
  since: row.firstAt,
})
const peakOf = ({ tier, division, points, at }: Seen) => ({ peakTier: tier, peakDivision: division, peakPoints: points, peakAt: at })
const lastOf = ({ tier, division, points, at }: Seen) => ({ lastTier: tier, lastDivision: division, lastPoints: points, lastAt: at })

export const seenRanks = (db: Db): SeenRank[] => db.select().from(rankSeen).all().map(toSeen)

/** `season`: the current one, null as long as none is known. */
export function withRanks(db: Db, rows: (typeof account.$inferSelect)[], season: number | null): AccountRow[] {
  const today = db.select().from(accountRank).all()
  const seen = db.select().from(rankSeen).orderBy(desc(rankSeen.season)).all()
  return rows.map((row) => {
    const ranks: Ranks = {}
    for (const queue of RANK_QUEUES) {
      const found = today.find((each) => each.accountId === row.id && each.queue === queue)
      const newest = seen.find((each) => each.accountId === row.id && each.queue === queue)
      const current = found && { tier: found.tier, division: found.division, points: found.points }
      const rank = countingRank(current, newest && toSeen(newest), season)
      if (rank) ranks[queue] = rank
    }
    return { ...row, ranks }
  })
}

/**
 * In place of those stored before as today's, and into what was seen of the season. A queue without a rank changes
 * nothing there. Nothing for an account that was deleted in the meantime.
 */
export function replaceRanks(db: Db, accountId: string, ranks: FetchedRanks, at: number, season: number | null): void {
  db.transaction((tx) => {
    if (!tx.select({ id: account.id }).from(account).where(eq(account.id, accountId)).get()) return
    tx.delete(accountRank).where(eq(accountRank.accountId, accountId)).run()
    for (const queue of RANK_QUEUES) {
      const fetched = ranks[queue]
      if (!fetched) continue
      const { tier, division, points, games = null } = fetched
      tx.insert(accountRank).values({ id: randomUUID(), accountId, queue, tier, division, points, updatedAt: at }).run()
      see(tx, { accountId, queue, rank: { tier, division, points, at }, games }, season ?? seasonAt(at))
    }
  })
}

type Look = Pick<SeenRank, 'accountId' | 'queue' | 'games'> & { rank: Seen }

function see(tx: Tx, { accountId, queue, rank, games }: Look, current: number): void {
  const last = tx
    .select()
    .from(rankSeen)
    .where(and(eq(rankSeen.accountId, accountId), eq(rankSeen.queue, queue)))
    .orderBy(desc(rankSeen.season))
    .limit(1)
    .get()
  const season = seasonOfRank(current, last, games, rank.at)
  const values = { ...lastOf(rank), games, updatedAt: rank.at }
  if (!last || last.season !== season) {
    tx.insert(rankSeen).values({ id: randomUUID(), accountId, queue, season, firstAt: rank.at, ...peakOf(rank), ...values }).run()
    return
  }
  const higher = rankValue(rank) > rankValue(toSeen(last).peak)
  tx.update(rankSeen).set({ ...values, ...(higher && peakOf(rank)) }).where(eq(rankSeen.id, last.id)).run()
}

/** What this app has seen of an account, in the form that is exchanged. `season`: the current one. */
export const peaksOf = (db: Db, accountId: string, season: number | null): KnownPeak[] =>
  db
    .select()
    .from(rankSeen)
    .where(eq(rankSeen.accountId, accountId))
    .orderBy(rankSeen.queue, rankSeen.season)
    .all()
    .map(toSeen)
    .map(({ queue, season: of, peak, last }) => ({ queue, season: of, peak, ...(season !== null && of < season && { last }) }))

/** Adds what somebody else has seen. What is as good here stays. False when nothing was new. spec: TEAM-004.S6 */
export function addPeaks(db: Db, accountId: string, peaks: KnownPeak[], at: number): boolean {
  let some = false
  db.transaction((tx) => {
    if (!tx.select({ id: account.id }).from(account).where(eq(account.id, accountId)).get()) return
    for (const { queue, season, peak, last } of peaks) {
      const row = tx.select().from(rankSeen).where(and(eq(rankSeen.accountId, accountId), eq(rankSeen.queue, queue), eq(rankSeen.season, season))).get()
      if (!row) {
        const values = { ...peakOf(peak), ...lastOf(last ?? peak), firstAt: peak.at, games: null, updatedAt: at }
        tx.insert(rankSeen).values({ id: randomUUID(), accountId, queue, season, ...values }).run()
        some = true
        continue
      }
      const ours = toSeen(row)
      const better = rankValue(peak) > rankValue(ours.peak)
      const later = last !== undefined && last.at > ours.last.at
      if (!better && !later) continue
      tx.update(rankSeen).set({ ...(better && peakOf(peak)), ...(later && { ...lastOf(last), games: null }), updatedAt: at }).where(eq(rankSeen.id, row.id)).run()
      some = true
    }
  })
  return some
}

/** Two rows were the same person: what was seen of the one that goes belongs to the one that stays. */
export function moveSeen(tx: Tx, fromId: string, toId: string): void {
  for (const row of tx.select().from(rankSeen).where(eq(rankSeen.accountId, fromId)).all()) {
    const same = and(eq(rankSeen.accountId, toId), eq(rankSeen.queue, row.queue), eq(rankSeen.season, row.season))
    const kept = tx.select().from(rankSeen).where(same).get()
    if (!kept) {
      tx.update(rankSeen).set({ accountId: toId }).where(eq(rankSeen.id, row.id)).run()
      continue
    }
    const [old, now] = [toSeen(row), toSeen(kept)]
    tx.update(rankSeen)
      .set({
        ...(rankValue(old.peak) > rankValue(now.peak) && peakOf(old.peak)),
        ...(old.last.at > now.last.at && { ...lastOf(old.last), games: old.games }),
        firstAt: Math.min(old.since, now.since),
      })
      .where(same)
      .run()
    tx.delete(rankSeen).where(eq(rankSeen.id, row.id)).run()
  }
}

/** An account that gets another name is asked for again: under the old one OP.GG may know nobody, or somebody else. spec: STAT-030.S10 */
export function askAnew(tx: Tx, accountId: string, change: { name?: string; tag?: string }): { pastAskedAt?: null } {
  if (change.name === undefined && change.tag === undefined) return {}
  const row = tx.select({ name: account.name, tag: account.tag }).from(account).where(eq(account.id, accountId)).get()
  if (!row || sameRiotId(`${row.name}#${row.tag}`, `${change.name ?? row.name}#${change.tag ?? row.tag}`)) return {}
  return { pastAskedAt: null }
}

/** What OP.GG said about this account, the newest year first. spec: STAT-030 */
export function pastRanks(db: Db, accountId: string): PastRank[] {
  const rows = db.select().from(pastRank).where(eq(pastRank.accountId, accountId)).orderBy(desc(pastRank.year)).all()
  const toRank = (tier: string | null, division: string | null, points: number | null): Rank | null =>
    tier === null ? null : { tier, division: division ?? '', points: points ?? 0 }
  return rows.map((row) => {
    const peak = toRank(row.peakTier, row.peakDivision, row.peakPoints)
    return { year: row.year, end: toRank(row.tier, row.division, row.points), peak: peak && { ...peak, at: row.peakAt } }
  })
}

/** In place of what it said before. Nothing for an account that was deleted in the meantime. */
export function replacePast(db: Db, accountId: string, ranks: PastRank[], at: number): void {
  db.transaction((tx) => {
    const change = { pastLoadedAt: at, updatedAt: at }
    if (tx.update(account).set(change).where(eq(account.id, accountId)).run().changes === 0) return
    tx.delete(pastRank).where(eq(pastRank.accountId, accountId)).run()
    for (const { year, end, peak } of ranks) {
      const values = { tier: end?.tier, division: end?.division, points: end?.points }
      const highest = { peakTier: peak?.tier, peakDivision: peak?.division, peakPoints: peak?.points, peakAt: peak?.at }
      tx.insert(pastRank).values({ id: randomUUID(), accountId, year, ...values, ...highest, updatedAt: at }).run()
    }
  })
}

/** Two rows were the same person: what OP.GG said about the one that goes helps the one that stays, if that has nothing. */
export function movePast(tx: Tx, fromId: string, toId: string): void {
  const [from, to] = [fromId, toId].map((id) => tx.select().from(account).where(eq(account.id, id)).get())
  if (from?.pastLoadedAt && !to?.pastLoadedAt) {
    tx.update(pastRank).set({ accountId: toId }).where(eq(pastRank.accountId, fromId)).run()
    tx.update(account).set({ pastAskedAt: from.pastAskedAt, pastLoadedAt: from.pastLoadedAt }).where(eq(account.id, toId)).run()
  }
  tx.delete(pastRank).where(eq(pastRank.accountId, fromId)).run()
}
