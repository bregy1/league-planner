// The analyses an AI wrote about two teams, and what is asked next. spec: ASK-002, ASK-005
import { and, desc, eq, or, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { aiAnalysis, aiAsk } from './schema'

type Db = ReturnType<typeof drizzle>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** A row as it lies there. `asked` and `answer` are JSON. */
export type AnalysisRow = typeof aiAnalysis.$inferSelect

export interface AskStore {
  /** What was ticked and typed last. Null before the first time. */
  wish(): Promise<{ asked: string; question: string } | null>
  saveWish(asked: string, question: string, at: number): Promise<void>
  /** Of these two teams, the newest first. */
  analyses(ownTeamId: string, teamId: string): Promise<AnalysisRow[]>
  get(id: string): Promise<AnalysisRow | null>
  /** In one step with the oldest ones that are more than `most` going. */
  keep(row: AnalysisRow, most: number): Promise<void>
  /** Returns what it was, to bring it back. Null: there is none. */
  remove(id: string): Promise<AnalysisRow | null>
}

/** spec: ASK-005.S2 — in the step that deletes the team. */
export function removeAnalysesOf(tx: Tx, teamId: string): void {
  tx.delete(aiAnalysis)
    .where(or(eq(aiAnalysis.teamId, teamId), eq(aiAnalysis.ownTeamId, teamId)))
    .run()
}

/** `write` runs a change that touches no games of Riot. */
export function createAskStore(db: Db, write: (change: () => void) => void): AskStore {
  const pair = (ownTeamId: string, teamId: string) => and(eq(aiAnalysis.ownTeamId, ownTeamId), eq(aiAnalysis.teamId, teamId))
  const newestFirst = [desc(aiAnalysis.createdAt), desc(sql`rowid`)] as const

  return {
    async wish() {
      return db.select({ asked: aiAsk.asked, question: aiAsk.question }).from(aiAsk).get() ?? null
    },

    async saveWish(asked, question, at) {
      const values = { asked, question, updatedAt: at }
      write(() => void db.insert(aiAsk).values({ id: 'ask', ...values }).onConflictDoUpdate({ target: aiAsk.id, set: values }).run())
    },

    async analyses(ownTeamId, teamId) {
      return db.select().from(aiAnalysis).where(pair(ownTeamId, teamId)).orderBy(...newestFirst).all()
    },

    async get(id) {
      return db.select().from(aiAnalysis).where(eq(aiAnalysis.id, id)).get() ?? null
    },

    async keep(row, most) {
      write(() =>
        db.transaction((tx) => {
          tx.insert(aiAnalysis).values(row).run()
          const found = tx.select({ id: aiAnalysis.id }).from(aiAnalysis).where(pair(row.ownTeamId, row.teamId)).orderBy(...newestFirst).all()
          for (const { id } of found.slice(most)) tx.delete(aiAnalysis).where(eq(aiAnalysis.id, id)).run()
        }),
      )
    },

    async remove(id) {
      const row = db.select().from(aiAnalysis).where(eq(aiAnalysis.id, id)).get()
      if (!row) return null
      write(() => void db.delete(aiAnalysis).where(eq(aiAnalysis.id, id)).run())
      return row
    },
  }
}
