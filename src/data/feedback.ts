// What players say about the answers of an AI, and how it is told to answer, as they lie on this PC. spec: ASK-016, ASK-017
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import type { Feedback } from '../core/feedback'
import type { KnownPrompt, PromptKind } from '../core/prompts'
import { aiFeedback, aiPrompt, sharedAiPlace } from './schema'

type Db = ReturnType<typeof drizzle>

export type FeedbackRow = typeof aiFeedback.$inferSelect
export interface TakenPrompt {
  kind: PromptKind
  version: number
  text: string
}

export interface FeedbackStore {
  /** What was said here about these answers, by their IDs. */
  of(answerIds: string[]): Promise<Map<string, Feedback>>
  /** Of one answer, or nothing. Also one that was taken back. */
  get(answerId: string): Promise<FeedbackRow | null>
  /** Adds one of this PC, or changes it. */
  save(row: FeedbackRow): Promise<void>
  /** Without those that were taken back, the newest first. */
  all(): Promise<FeedbackRow[]>
  /** Own ones that the shared database does not have as they are here. */
  unsent(): Promise<FeedbackRow[]>
  /** One that was changed meanwhile goes again. */
  sent(rows: Pick<FeedbackRow, 'id' | 'updatedAt'>[]): Promise<void>

  prompt(kind: PromptKind): Promise<KnownPrompt>
  saveDraft(kind: PromptKind, draft: string | null, at: number): Promise<void>
  takePrompts(prompts: TakenPrompt[], at: number): Promise<void>

  /** From which place on nothing was taken yet. With another database everything begins again. */
  begin(databaseId: string, at: number): Promise<string>
  /** Those of others. What was taken back there goes here as well. Returns how many changed something. */
  takeRatings(rows: FeedbackRow[]): Promise<number>
  reached(place: string, at: number): Promise<void>
}

/** `write` runs a change that touches no games of Riot. */
export function createFeedbackStore(db: Db, write: (change: () => void) => void): FeedbackStore {
  const isOwn = isNotNull(aiFeedback.answerId)

  return {
    async of(answerIds) {
      const rows = answerIds.length === 0 ? [] : db.select().from(aiFeedback).where(sql`${aiFeedback.answerId} in (select value from json_each(${JSON.stringify(answerIds)}))`).all()
      return new Map(rows.flatMap(({ answerId, rating, missing, wanted }) => (answerId && rating ? [[answerId, { rating, missing, wanted }] as const] : [])))
    },

    async get(answerId) {
      return db.select().from(aiFeedback).where(eq(aiFeedback.answerId, answerId)).get() ?? null
    },

    async save(row) {
      write(() => void db.insert(aiFeedback).values(row).onConflictDoUpdate({ target: aiFeedback.id, set: row }).run())
    },

    async all() {
      return db.select().from(aiFeedback).where(isNotNull(aiFeedback.rating)).orderBy(desc(aiFeedback.at), desc(sql`rowid`)).all()
    },

    async unsent() {
      return db.select().from(aiFeedback).where(and(isOwn, eq(aiFeedback.isSent, false))).all()
    },

    async sent(rows) {
      write(() =>
        db.transaction((tx) => {
          for (const { id, updatedAt } of rows) tx.update(aiFeedback).set({ isSent: true }).where(and(eq(aiFeedback.id, id), eq(aiFeedback.updatedAt, updatedAt))).run()
        }),
      )
    },

    async prompt(kind) {
      const row = db.select().from(aiPrompt).where(eq(aiPrompt.id, kind)).get()
      const { version, text, takenAt, draft = null } = row ?? {}
      return { shared: version != null && text != null ? { version, text, at: takenAt ?? 0 } : null, draft }
    },

    async saveDraft(kind, draft, at) {
      const values = { draft, updatedAt: at }
      write(() => void db.insert(aiPrompt).values({ id: kind, ...values }).onConflictDoUpdate({ target: aiPrompt.id, set: values }).run())
    },

    async takePrompts(prompts, at) {
      write(() =>
        db.transaction((tx) => {
          for (const { kind, version, text } of prompts) {
            const values = { version, text, takenAt: at, updatedAt: at }
            tx.insert(aiPrompt).values({ id: kind, ...values }).onConflictDoUpdate({ target: aiPrompt.id, set: values }).run()
          }
        }),
      )
    },

    async begin(databaseId, at) {
      const known = db.select().from(sharedAiPlace).get()
      if (known?.databaseId === databaseId) return known.place
      write(() =>
        db.transaction((tx) => {
          tx.delete(sharedAiPlace).run()
          tx.delete(aiFeedback).where(isNull(aiFeedback.answerId)).run()
          tx.update(aiFeedback).set({ isSent: false }).run()
          tx.update(aiPrompt).set({ version: null, text: null, takenAt: null }).run()
          tx.insert(sharedAiPlace).values({ id: 'ai', databaseId, place: '0', updatedAt: at }).run()
        }),
      )
      return '0'
    },

    async takeRatings(rows) {
      if (rows.length === 0) return 0
      // What was said on this PC is newer here than there.
      const own = new Set(db.select({ id: aiFeedback.id }).from(aiFeedback).where(and(isOwn, inArray(aiFeedback.id, rows.map(({ id }) => id)))).all().map(({ id }) => id))
      let changes = 0
      write(() =>
        db.transaction((tx) => {
          for (const row of rows) {
            if (own.has(row.id)) continue
            if (row.rating === null) changes += tx.delete(aiFeedback).where(eq(aiFeedback.id, row.id)).run().changes
            else changes += tx.insert(aiFeedback).values(row).onConflictDoUpdate({ target: aiFeedback.id, set: row }).run().changes
          }
        }),
      )
      return changes
    },

    async reached(place, at) {
      write(() => void db.update(sharedAiPlace).set({ place, updatedAt: at }).run())
    },
  }
}
