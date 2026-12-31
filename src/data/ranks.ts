// The ranks of the accounts, one row for each queue. spec: ACC-007, STAT-024
import { eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { RANK_QUEUES } from '../core/match'
import type { Ranks } from '../core/types'
import { account, accountRank } from './schema'

type Db = ReturnType<typeof drizzle>

export type AccountRow = typeof account.$inferSelect & { ranks: Ranks }

export function withRanks(db: Db, rows: (typeof account.$inferSelect)[]): AccountRow[] {
  const found = new Map<string, Ranks>()
  for (const { accountId, queue, tier, division, points } of db.select().from(accountRank).all()) {
    found.set(accountId, { ...found.get(accountId), [queue]: { tier, division, points } })
  }
  return rows.map((row) => ({ ...row, ranks: found.get(row.id) ?? {} }))
}

/** In place of those stored before. Nothing for an account that was deleted in the meantime. */
export function replaceRanks(db: Db, accountId: string, ranks: Ranks, at: number): void {
  db.transaction((tx) => {
    if (!tx.select({ id: account.id }).from(account).where(eq(account.id, accountId)).get()) return
    tx.delete(accountRank).where(eq(accountRank.accountId, accountId)).run()
    for (const queue of RANK_QUEUES) {
      const rank = ranks[queue]
      if (rank) tx.insert(accountRank).values({ id: randomUUID(), accountId, queue, ...rank, updatedAt: at }).run()
    }
  })
}
