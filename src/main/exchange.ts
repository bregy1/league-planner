// When this app and the shared database give and take. What they exchange is in the parts. spec: TEAM-004, TEAM-011
import type { Clock } from '../sources/limiter'
import type { SharedSession, SharingService } from './sharing'

/** Something that is exchanged, such as the matches, or what was entered by hand. */
export interface ExchangePart {
  /**
   * Gives what is new here and takes what is new there, in small steps, so that the app can be used meanwhile. Ends between two
   * steps when `goOn` is false. Throws what the database answers; the next exchange goes on where this one ended.
   * True when something changed here.
   */
  exchange(session: SharedSession, goOn: () => boolean): Promise<boolean>
}

interface Parts {
  sharing: Pick<SharingService, 'check'>
  /** In this order: who is in the teams comes before the matches of these players. */
  parts: ExchangePart[]
  clock: Clock
  changed(): void
}

export function createExchange({ sharing, parts, changed }: Parts) {
  return {
    run: (again = false): Promise<void> =>
      sharing.check(again, async (session, goOn) => {
        for (const part of parts) if (goOn() && (await part.exchange(session, goOn))) changed()
      }),
  }
}

export type SharedExchange = ReturnType<typeof createExchange>
