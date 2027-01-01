// What is written about one enemy: it shows at once, is stored shortly after typing stops, and what could not be stored is
// kept while the app is open and goes with the next try. spec: DRAFT-017, DRAFT-024.S2, DRAFT-024.S3
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { NotesChange, PreparationNotes } from '../../core/preparation'

/** Stores by itself, this long after the last letter. */
const PAUSE = 600

export type Kept = 'saved' | 'saving' | 'failed'

interface Waiting {
  /** Typed and not yet stored. */
  change: NotesChange
  failed: boolean
  timer?: ReturnType<typeof setTimeout>
}
/** By team. It outlives the page, so that leaving it loses nothing. */
const waiting = new Map<string, Waiting>()
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

const merged = <T extends NotesChange>(notes: T, change: NotesChange): T => ({
  ...notes,
  ...change,
  ...((notes.answers || change.answers) && { answers: { ...notes.answers, ...change.answers } }),
})

/** What is left of `change` when `stored` is stored. What was typed since then stays. */
function without({ text, answers = {} }: NotesChange, stored: NotesChange): NotesChange {
  const left = Object.entries(answers).filter(([question, answer]) => answer !== stored.answers?.[question as keyof typeof answers])
  return { ...(text !== undefined && text !== stored.text && { text }), ...(left.length > 0 && { answers: Object.fromEntries(left) }) }
}

/** Each call carries all that waits, and the app core takes them in their order, so that an older one never wins. */
function store(team: string) {
  const entry = waiting.get(team)
  if (!entry) return
  clearTimeout(entry.timer)
  const sent = entry.change
  void window.api.savePreparationNotes(team, sent).then(
    () => {
      const now = waiting.get(team)
      if (!now) return
      now.change = without(now.change, sent)
      now.failed = false
      if (Object.keys(now.change).length === 0) waiting.delete(team)
      tell()
    },
    () => {
      const now = waiting.get(team)
      if (now) now.failed = true
      tell()
    },
  )
}

function type(team: string, change: NotesChange) {
  const before = waiting.get(team)
  clearTimeout(before?.timer)
  waiting.set(team, { change: merged(before?.change ?? {}, change), failed: before?.failed ?? false, timer: setTimeout(() => store(team), PAUSE) })
  tell()
}

/** One more try for all that waits, also for what could not be stored when its page was left. spec: DRAFT-024.S3 */
const storeAll = () => [...waiting.keys()].forEach(store)
// Tests read the pages without a window.
globalThis.addEventListener?.('pagehide', storeAll)
globalThis.document?.addEventListener('visibilitychange', () => document.hidden && storeAll())

const statusOf = (team: string): Kept => {
  const entry = waiting.get(team)
  return entry ? (entry.failed ? 'failed' : 'saving') : 'saved'
}

export function useNotes(team: string) {
  const [notes, setNotes] = useState<{ team: string; notes: PreparationNotes }>()
  const status = useSyncExternalStore(subscribe, () => statusOf(team))
  useEffect(() => {
    let isThere = true
    // Asked only after what is left was sent, so the answer knows it.
    store(team)
    void window.api.getPreparationNotes(team).then((stored) => {
      if (isThere) setNotes({ team, notes: merged(stored, waiting.get(team)?.change ?? {}) })
    })
    return () => {
      isThere = false
      store(team)
    }
  }, [team])
  return {
    /** Undefined until the first answer. From then on only typing changes it, never an answer of the app core. */
    notes: notes?.team === team ? notes.notes : undefined,
    status,
    type(change: NotesChange) {
      setNotes((now) => now && { team, notes: merged(now.notes, change) })
      type(team, change)
    },
    store: () => store(team),
  }
}

export type Notes = ReturnType<typeof useNotes>
