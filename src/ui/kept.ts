import { useSyncExternalStore } from 'react'

/** A choice on a page that stays for every page of its kind, until the app is closed. */
export function createKept<T>(first: T) {
  let chosen = first
  const listeners = new Set<() => void>()
  function listen(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
  return {
    use: () => useSyncExternalStore(listen, () => chosen),
    choose(next: T) {
      chosen = next
      for (const listener of listeners) listener()
    },
  }
}
