// What the team wrote down about each enemy. spec: DRAFT-017, DRAFT-024
import { eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { QUESTIONS } from '../core/draft'
import type { NotesChange, PreparationNotes } from '../core/preparation'
import { team, teamPreparation } from './schema'

type Db = ReturnType<typeof drizzle>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export interface PreparationStore {
  /** Empty when nothing was written. */
  notes(teamId: string): Promise<PreparationNotes>
  /** Only what is named changes. An empty answer is taken away (DRAFT-017.S2). Nothing happens for a team that is no enemy. */
  save(teamId: string, change: NotesChange, at: number): Promise<void>
  /** Something is written about this team. */
  has(teamId: string): Promise<boolean>
}

/** A part of a row that cannot be read counts as empty. */
const answersOf = z.partialRecord(z.enum(QUESTIONS), z.string()).catch({})
export function readAnswers(text: string): PreparationNotes['answers'] {
  try {
    return answersOf.parse(JSON.parse(text))
  } catch {
    return {}
  }
}

/** spec: DRAFT-024.S5 — in the step that deletes the team. */
export function removeNotesOf(tx: Tx, teamId: string): void {
  tx.delete(teamPreparation).where(eq(teamPreparation.teamId, teamId)).run()
}

/** `write` runs a change that touches no games of Riot. */
export function createPreparationStore(db: Db, write: (change: () => void) => void): PreparationStore {
  const rowOf = (teamId: string) => db.select().from(teamPreparation).where(eq(teamPreparation.teamId, teamId)).get()
  const notesOf = (teamId: string): PreparationNotes => {
    const row = rowOf(teamId)
    return { text: row?.text ?? '', answers: row ? readAnswers(row.answers) : {} }
  }

  return {
    async notes(teamId) {
      return notesOf(teamId)
    },

    async has(teamId) {
      const { text, answers } = notesOf(teamId)
      return text.trim() !== '' || Object.keys(answers).length > 0
    },

    async save(teamId, change, at) {
      write(() =>
        db.transaction((tx) => {
          const found = tx.select({ kind: team.kind }).from(team).where(eq(team.id, teamId)).get()
          if (found?.kind !== 'enemy') return
          const before = notesOf(teamId)
          const answers = Object.fromEntries(
            Object.entries({ ...before.answers, ...change.answers }).flatMap(([question, text]) => (text.trim() === '' ? [] : [[question, text.trim()]])),
          )
          const values = { text: change.text ?? before.text, answers: JSON.stringify(answers), updatedAt: at }
          tx.insert(teamPreparation)
            .values({ id: randomUUID(), teamId, createdAt: at, ...values })
            .onConflictDoUpdate({ target: teamPreparation.teamId, set: values })
            .run()
        }),
      )
    },
  }
}
