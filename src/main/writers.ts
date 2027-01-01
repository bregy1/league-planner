// Who writes which match, as far as this app knows, and what it asks the shared database about that.
// How it works: spec/tech/sharing.md, "Who writes a match". spec: TEAM-008
import type { MatchWriter } from '../core/entry'
import type { Sql } from '../data/shared/sql'
import { askToWrite, type Wish, type Writer } from '../data/shared/writers'
import type { Clock } from '../sources/limiter'

/** Whoever writes says so again after this. The database waits for a minute. */
const AGAIN = 10_000
const SILENT = 60_000

interface Parts {
  clock: Clock
  /** There is a code. Without one nobody else is there. spec: TEAM-008.S8 */
  isOn(): boolean
}

export function createWriters({ clock, isOn }: Parts) {
  /** By match, as it was with the last look. */
  let known = new Map<string, Writer>()
  /** The match that is open on the page. */
  let open: string | null = null
  /** This app writes it, and said so at this time. */
  let held: { match: string; at: number } | null = null
  /** To be asked with the next look. */
  let wish: { match: string; kind: 'take' | 'over' } | null = null
  /** No longer open here, and the others do not know yet. */
  let left: { match: string; at: number } | null = null
  /** The player writes without a connection, and who counts is settled once it is back. spec: A-378 */
  let alone: string | null = null

  const otherOf = (match: string): Writer | null => {
    const found = known.get(match)
    return found && !found.mine ? found : null
  }

  async function ask(db: Sql, match: string, kind: Wish): Promise<void> {
    const writer = await askToWrite(db, match, kind)
    if (writer) known.set(match, writer)
    else known.delete(match)
    if (kind !== 'leave') held = writer?.mine ? { match, at: clock.now() } : null
  }

  return {
    /** The match on the page, or null when another page is open. Opening one takes nothing. */
    opens(match: string | null): void {
      if (match === open) return
      open = match
      if (held) left = { match: held.match, at: clock.now() }
      held = wish = alone = null
    },

    /** Something is about to be entered in this match by hand. Whoever does that first writes it. spec: TEAM-008.S3 */
    enters(match: string): void {
      // From the list of the matches it is only this one change.
      if (!isOn() || match !== open || held || otherOf(match)) return
      wish ??= { match, kind: 'take' }
    },

    /** "Write myself". spec: TEAM-008.S2 */
    wants(match: string): void {
      if (match === open) wish = { match, kind: 'over' }
    },

    /** The database was not reached for that, so the player writes here alone. spec: A-378 */
    writesAlone(match: string): void {
      if (wish?.match !== match || wish.kind !== 'over') return
      wish = null
      alone = match
    },

    /** Something has to be asked without waiting for the next look. */
    waiting(): 'leave' | 'take' | null {
      // By then it is free without a word.
      if (left && clock.now() - left.at > SILENT) left = null
      return left ? 'leave' : wish ? 'take' : null
    },

    /** What the database says. */
    learn(writers: Writer[]): void {
      known = new Map(writers.map((each) => [each.match, each]))
      if (held && otherOf(held.match)) held = null
      if (alone !== null && !otherOf(alone)) wish ??= { match: alone, kind: 'take' }
      alone = null
    },

    /** Before anything is given: the database takes a match only from whoever writes it. */
    async before(db: Sql): Promise<void> {
      if (wish?.kind === 'over') {
        const { match } = wish
        wish = null
        await ask(db, match, 'over')
      } else if (held && clock.now() - held.at >= AGAIN) await ask(db, held.match, 'keep')
    },

    /** After it, so that what was entered while somebody else took over does not count as entered since. spec: TEAM-008.S6 */
    async after(db: Sql): Promise<void> {
      if (wish?.kind === 'take') {
        const { match } = wish
        wish = null
        await ask(db, match, 'take')
      }
      if (left) {
        const { match } = left
        left = null
        await ask(db, match, 'leave')
      }
    },

    /** Changes when a page has to say something else. */
    mark: () => JSON.stringify([...known.values()]),
    isMine: (match: string) => known.get(match)?.mine === true,
    /** Somebody else writes it: their name. */
    otherOn: (match: string) => (isOn() ? (otherOf(match)?.by ?? null) : null),
    /** By match, the names of those who write it somewhere else. */
    others: (): Record<string, string> => (isOn() ? Object.fromEntries([...known.values()].filter(({ mine }) => !mine).map(({ match, by }) => [match, by])) : {}),

    /** Null without a code. `cutOffAt`: since when nothing is heard of the others. */
    page(match: string, cutOffAt: number | null): MatchWriter | null {
      if (!isOn()) return null
      const other = alone === match ? null : otherOf(match)
      const isMine = alone === match || known.get(match)?.mine === true
      return { who: other ? 'other' : isMine ? 'me' : null, name: other?.by ?? null, cutOffAt }
    },
  }
}

export type Writers = ReturnType<typeof createWriters>
