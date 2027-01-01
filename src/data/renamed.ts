// Teams and players get the shared ID once an app joins or two people entered the same enemy. What was opened before that still
// says the former one. Only in memory, because nothing stands open after a restart. spec: TEAM-007.S10
export interface Renamed {
  note(ids: Map<string, string>): void
  /** The ID that something has now. `isThere`: whether an ID is in use here. */
  current(id: string, isThere: (id: string) => boolean): string
}

export function createRenamed(): Renamed {
  const former = new Map<string, string>()
  return {
    note: (ids) => ids.forEach((to, from) => from !== to && former.set(from, to)),
    current(id, isThere) {
      const tried = new Set<string>()
      let next: string | undefined = id
      while (next !== undefined && !tried.has(next)) {
        if (isThere(next)) return next
        tried.add(next)
        next = former.get(next)
      }
      return id
    },
  }
}
