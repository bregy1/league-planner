// What is written about one enemy: it shows at once, is stored shortly after typing stops, and what could not be stored is
// kept while the app is open and goes with the next try. What somebody else writes meanwhile comes in beside it. spec: DRAFT-017,
// DRAFT-024.S2, DRAFT-024.S3, TEAM-007.S10
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { NotesChange, PreparationNotes } from '../../core/preparation'
import { useShowing } from '../useShowing'

/** Stores by itself, this long after the last letter. */
const PAUSE = 600

export type Kept = 'saved' | 'saving' | 'failed'

interface Waiting {
  /** Typed and not yet stored. */
  change: NotesChange
  /** What stood in the same fields before. */
  seen: NotesChange
  /** On its way to the app core. */
  sent?: NotesChange
  /** To be sent once the answer to that is here. */
  isDue?: boolean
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

/** What is stored, as the page shows it: spaces at the end of an answer are not stored, and stay while somebody types. */
function asShown(stored: PreparationNotes, shown: PreparationNotes | undefined): PreparationNotes {
  const typed = Object.entries(shown?.answers ?? {}).filter(([question, answer]) => answer.trim() === (stored.answers[question as keyof typeof stored.answers] ?? ''))
  return { ...stored, answers: { ...stored.answers, ...Object.fromEntries(typed) } }
}

/** Of these notes the fields that `change` names. */
const under = (notes: NotesChange, change: NotesChange): NotesChange => ({
  ...(change.text !== undefined && { text: notes.text ?? '' }),
  ...(change.answers && { answers: Object.fromEntries(Object.keys(change.answers).map((question) => [question, notes.answers?.[question as keyof typeof change.answers] ?? ''])) }),
})

/** What is left of `change` when `stored` is stored. What was typed since then stays. */
function without({ text, answers = {} }: NotesChange, stored: NotesChange): NotesChange {
  const left = Object.entries(answers).filter(([question, answer]) => answer !== stored.answers?.[question as keyof typeof answers])
  return { ...(text !== undefined && text !== stored.text && { text }), ...(left.length > 0 && { answers: Object.fromEntries(left) }) }
}

/**
 * One after the other, because only the answer says on what the next one stands. `isLast`: the window closes, and no answer can be
 * waited for.
 */
function store(team: string, isLast = false) {
  const entry = waiting.get(team)
  if (!entry) return
  clearTimeout(entry.timer)
  if (entry.sent && !isLast) {
    entry.isDue = true
    return
  }
  const seen = merged(entry.seen, entry.sent ?? {})
  const sent = entry.change
  entry.sent = sent
  const answered = (isStored: boolean) => {
    const { isDue } = entry
    Object.assign(entry, { sent: undefined, isDue: false, failed: !isStored })
    if (isStored) Object.assign(entry, { change: without(entry.change, sent), seen: merged(entry.seen, sent) })
    if (Object.keys(entry.change).length === 0) waiting.delete(team)
    else if (isDue) store(team)
    tell()
  }
  void window.api.savePreparationNotes(team, sent, seen).then(
    () => answered(true),
    () => answered(false),
  )
}

/** `shown`: what stood there before this letter. */
function type(team: string, change: NotesChange, shown: NotesChange) {
  const entry = waiting.get(team) ?? { change: {}, seen: {}, failed: false }
  clearTimeout(entry.timer)
  // What waits already stands on what was there before it.
  const seen = merged(under(shown, change), under(entry.seen, entry.change))
  waiting.set(team, Object.assign(entry, { change: merged(entry.change, change), seen, timer: setTimeout(() => store(team), PAUSE) }))
  tell()
}

/** One more try for all that waits, also for what could not be stored when its page was left. spec: DRAFT-024.S3 */
const storeAll = (isLast = false) => [...waiting.keys()].forEach((team) => store(team, isLast))
// Tests read the pages without a window.
globalThis.addEventListener?.('pagehide', () => storeAll(true))
globalThis.document?.addEventListener('visibilitychange', () => document.hidden && storeAll())

const statusOf = (team: string): Kept => {
  const entry = waiting.get(team)
  return entry ? (entry.failed ? 'failed' : 'saving') : 'saved'
}

export function useNotes(team: string) {
  const [notes, setNotes] = useState<{ team: string; notes: PreparationNotes }>()
  const status = useSyncExternalStore(subscribe, () => statusOf(team))
  const isStored = status === 'saved'
  // spec: TEAM-008.S7, TEAM-011.S3
  useShowing([], [], { kind: 'notes', team })
  useEffect(() => {
    // Asked only after what is left was sent, so the answer knows it.
    store(team)
    return () => store(team)
  }, [team])
  // Again once something was stored, and when something came from the others.
  useEffect(() => {
    let isThere = true
    const ask = () =>
      void window.api.getPreparationNotes(team).then((stored) => {
        if (isThere) setNotes((now) => ({ team, notes: merged(asShown(stored, now?.team === team ? now.notes : undefined), waiting.get(team)?.change ?? {}) }))
      })
    ask()
    const stop = window.api.onChange(ask)
    return () => {
      isThere = false
      stop()
    }
  }, [team, isStored])
  return {
    /** Undefined until the first answer. What is typed and not stored yet always stands over an answer of the app core. */
    notes: notes?.team === team ? notes.notes : undefined,
    status,
    type(change: NotesChange) {
      if (notes?.team !== team) return
      setNotes((now) => now && { team, notes: merged(now.notes, change) })
      type(team, change, notes.notes)
    },
    store: () => store(team),
  }
}

export type Notes = ReturnType<typeof useNotes>
