// The notes of the draft preparation. The questions themselves come with `getPreparation` of comparison.ts. spec: DRAFT-024
import type { NotesChange, PreparationNotes } from '../core/preparation'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'

export function createPreparation({ store, clock }: { store: Store; clock: Clock }) {
  return {
    async getPreparationNotes(teamId: string): Promise<PreparationNotes> {
      return store.preparation.notes(teamId)
    },

    /** spec: DRAFT-017, DRAFT-024.S2 — no page is asked again for it, so that typing starts no work. */
    async savePreparationNotes(teamId: string, change: NotesChange, seen?: NotesChange): Promise<void> {
      await store.preparation.save(teamId, change, clock.now(), seen)
    },
  }
}

export type PreparationService = ReturnType<typeof createPreparation>
