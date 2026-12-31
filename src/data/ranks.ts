// The ranks of the accounts, one row for each queue: what Riot says today, and what was seen in every season.
// spec: ACC-007, STAT-024, STAT-033
import { and, desc, eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { RANK_QUEUES, seasonAt } from '../core/match'
import { rankValue } from '../core/rank'
import { countingRank, seasonOfRank, type Seen, type SeenRank } from '../core/seen'
import type { FetchedRanks, Ranks } from '../core/types'
import { account, accountRank, rankSeen } from './schema'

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
