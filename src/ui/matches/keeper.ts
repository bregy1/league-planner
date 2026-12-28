// Stores what is entered in a match, and keeps what could not be stored. spec: MATCH-005
import type { Fixture } from '../../core/fixture'

/** Stores one kind of entry, as it stands in the match by then. */
export type Store = (fixture: Fixture) => Promise<unknown>

let last: Promise<unknown> = Promise.resolve()
/** One after the other, so that an older entry never overwrites a newer one. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = last.then(work)
  last = next.catch(() => {})
  return next
}
/** When everything that was entered until now is stored, or could not be. */
export const settled = (): Promise<unknown> => last

interface Kept {
  /** With everything that was entered. */
  fixture: Fixture
  /** What could not be stored, by kind. A later entry of the same kind stores this one as well. */
  works: Map<string, Store>
}
/** By match. It outlives the page of the match, so that leaving it loses nothing while the app is open. */
const kept = new Map<string, Kept>()
let ids: readonly string[] = []
const listeners = new Set<() => void>()

function tell() {
  const now = [...kept].flatMap(([id, { works }]) => (works.size > 0 ? [id] : []))
  if (now.join() === ids.join()) return
  ids = now
  for (const listener of listeners) listener()
}

/** The matches of which something is not stored. spec: MATCH-005.S4 */
export const unsaved = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
  ids: () => ids,
  of: (id: string): Fixture | null => (ids.includes(id) ? kept.get(id)!.fixture : null),
}

function store(id: string, kind: string, work: Store) {
  void inTurn(async () => {
    const match = kept.get(id)
    if (!match) return
    try {
      await work(match.fixture)
      match.works.delete(kind)
    } catch {
      match.works.set(kind, work)
    }
    tell()
  })
}

/** `fixture`: with the new entry. `kind`: what `work` stores, such as one game. */
export function enter(fixture: Fixture, kind: string, work: Store) {
  kept.set(fixture.id, { fixture, works: kept.get(fixture.id)?.works ?? new Map() })
  store(fixture.id, kind, work)
}

/** Tries once more to store what is left. */
export function again(id: string) {
  for (const [kind, work] of kept.get(id)?.works ?? []) store(id, kind, work)
}

/** The match is deleted. */
export function forget(id: string) {
  kept.delete(id)
  tell()
}

/**
 * Adds or removes a game. The numbers of the games change with it, so it is not done while an entry waits, which could
 * get into another game. False: it was not done.
 */
export const move = (id: string, work: () => Promise<unknown>): Promise<boolean> =>
  inTurn(async () => {
    if (unsaved.of(id)) return false
    await work()
    return true
  }).catch(() => false)
