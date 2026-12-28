import { useRef, useState } from 'react'
import type { Champion, Mark, MatchupRow } from '../core/types'

export interface Pair {
  champion: Champion
  opponent: Champion
}
type Change = { mark: Mark | null } | { note: string }

/** A mark or a note as it was entered last. */
interface Entry extends Pair {
  change: Change
  state: 'storing' | 'stored' | 'failed'
  /** The number of the step that stored it. */
  storedAt: number
  /** The number of the step that began to store it. Only the last one for the same thing decides. */
  begun: number
}

const keyOf = ({ champion, opponent }: Pair, change: Change) => `${'mark' in change ? 'mark' : 'note'} ${champion.id} ${opponent.id}`

/**
 * What the player enters for matchups. It shows at once and on every page, and stays when it could not be stored.
 * spec: CNTR-009, CNTR-010
 */
export function useEntries() {
  const [all, setAll] = useState<ReadonlyMap<string, Entry>>(new Map())
  /** Counts what is begun and stored, so that an answer from before is known as such. */
  const step = useRef(0)

  function enter({ champion, opponent }: Pair, change: Change) {
    const key = keyOf({ champion, opponent }, change)
    const begun = ++step.current
    const put = (state: Entry['state'], storedAt = 0) =>
      setAll((now) =>
        (now.get(key)?.begun ?? 0) > begun ? now : new Map(now).set(key, { champion, opponent, change, state, storedAt, begun }),
      )
    put('storing')
    const stored =
      'mark' in change
        ? window.api.setMark(champion.id, opponent.id, change.mark)
        : window.api.saveMatchupNote(champion.id, opponent.id, change.note)
    stored.then(
      () => put('stored', ++step.current),
      () => put('failed'),
    )
  }

  return {
    enter,
    /** Asks the app, and remembers what the answer can know about. */
    async ask<T>(question: () => Promise<T>) {
      const asked = step.current
      return { ...(await question()), asked }
    },
    /** The rows of an answer with everything it does not know yet. */
    over(rows: MatchupRow[], asked: number): MatchupRow[] {
      const newer = [...all.values()].filter(({ state, storedAt }) => state !== 'stored' || storedAt > asked)
      if (newer.length === 0) return rows
      return rows.map((row) =>
        newer
          .filter(({ champion, opponent }) => champion.id === row.champion.id && opponent.id === row.opponent.id)
          .reduce((changed, { change }) => ({ ...changed, ...change }), row),
      )
    },
    failed: [...all.values()].filter(({ state }) => state === 'failed'),
  }
}

export type Entries = ReturnType<typeof useEntries>
