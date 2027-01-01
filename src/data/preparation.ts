// What the team wrote down about each enemy. spec: DRAFT-017, DRAFT-024
import { eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { QUESTIONS } from '../core/draft'
import { ANSWER_LENGTH, mergeText, NOTES_LENGTH, TOGETHER, type NotesChange, type PreparationNotes } from '../core/preparation'
import type { Renamed } from './renamed'
import { team, teamPreparation } from './schema'

type Db = ReturnType<typeof drizzle>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export interface PreparationStore {
  /** Empty when nothing was written. */
  notes(teamId: string): Promise<PreparationNotes>
  /**
   * Only what is named changes. An empty answer is taken away (DRAFT-017.S2). Nothing happens for a team that is no enemy.
   * `seen`: what stood there when the typing began. What somebody else wrote since then stays (TEAM-007.S10). Throws when that
   * becomes longer than the others would take.
   */
  save(teamId: string, change: NotesChange, at: number, seen?: NotesChange): Promise<void>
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
export function createPreparationStore(db: Db, write: (change: () => void) => void, renamed: Renamed): PreparationStore {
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

    async save(openTeam, change, at, seen) {
      write(() =>
        db.transaction((tx) => {
          const kindOf = (id: string) => tx.select({ kind: team.kind }).from(team).where(eq(team.id, id)).get()
          const teamId = renamed.current(openTeam, (id) => kindOf(id) !== undefined)
          const found = kindOf(teamId)
          if (found?.kind !== 'enemy') return
          const before = notesOf(teamId)
          const answers = { ...before.answers }
          for (const [name, typed] of Object.entries(change.answers ?? {})) {
            const question = name as keyof typeof answers
            const was = seen?.answers?.[question]
            // An answer is one line.
            const answer = was === undefined ? typed.trim() : mergeText(was.trim(), typed.trim(), before.answers[question] ?? '').split('\n').filter(Boolean).join(' / ')
            if (answer.length > TOGETHER * ANSWER_LENGTH) throw new Error('Too long')
            if (answer === '') delete answers[question]
            else answers[question] = answer
          }
          const text = change.text === undefined ? before.text : seen?.text === undefined ? change.text : mergeText(seen.text, change.text, before.text)
          if (text.length > TOGETHER * NOTES_LENGTH) throw new Error('Too long')
          const values = { text, answers: JSON.stringify(answers), updatedAt: at }
          tx.insert(teamPreparation)
            .values({ id: randomUUID(), teamId, createdAt: at, ...values })
            .onConflictDoUpdate({ target: teamPreparation.teamId, set: values })
            .run()
        }),
      )
    },
  }
}
