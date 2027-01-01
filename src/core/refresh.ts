// When Riot is asked for new games by itself. Sharing will use the same rule. spec: ACC-008, SCOUT-008, SCOUT-051
import { addDays, dayOf } from './team'

const MINUTE = 60_000
/** How old the last look may be for an account that is kept fresh. spec: A-342, A-345 */
export const FRESH_FOR = 2 * 60 * MINUTE
/** A look that failed for lack of a connection is tried again after this. spec: ACC-008.S8 */
export const RETRY_AFTER = 5 * MINUTE
/** A server error is tried again after `RETRY_AFTER` once; what fails for another reason of the app waits this long. */
export const ERROR_PAUSE = 30 * MINUTE
/** An automatic update takes the own accounts along that were looked at longer ago than this. spec: ACC-008.S2 */
export const WITH_THE_OTHERS = 60 * MINUTE
/** A time this far ahead is not a small difference of clocks: the clock was set back. */
export const CLOCK_SLACK = 5 * MINUTE

/** Something that waits: until when, and how long that was when it began. */
export interface Pause {
  until: number
  span: number
}
export const pauseFor = (now: number, span: number): Pause => ({ until: now + span, span })
/** Over as well when it ends further ahead than it was long, because then the clock was set back. */
export const isPaused = (pause: Pause | null | undefined, now: number) => !!pause && now < pause.until && pause.until - now <= pause.span

/** So many days an account is looked at by itself after it was opened on two days in a row. spec: A-343 */
export const FOLLOWED_DAYS = 3

export interface Interest {
  /** An own account, one of the own team, or one whose page is open. */
  regularly: boolean
  /** The last day on which it is looked at without being opened. Null: none. */
  followedUntil: string | null
}

export const isFollowed = (followedUntil: string | null, now: number) => followedUntil !== null && dayOf(now) <= followedUntil

/** Whether an account is to be looked at by itself. `lookedAt` null: it never was. */
export function isLookDue(lookedAt: number | null, { regularly, followedUntil }: Interest, now: number): boolean {
  if (!regularly && !isFollowed(followedUntil, now)) return false
  // A look from the future would otherwise hold back every further one.
  if (lookedAt === null || lookedAt - now > CLOCK_SLACK) return true
  // spec: SCOUT-051.S4 — what is kept fresh anyway does not go by the days.
  return regularly ? now - lookedAt >= FRESH_FOR : dayOf(lookedAt) < dayOf(now)
}

/** On which day an account was opened last, and until when it is followed. Days as `YYYY-MM-DD`. */
export interface Opened {
  openedOn: string | null
  followedUntil: string | null
}

/** The account is opened today. spec: SCOUT-051.S1, SCOUT-051.S2, SCOUT-051.S3 */
export function openedOn({ openedOn: before, followedUntil }: Opened, today: string): Opened {
  const again = before === addDays(today, -1) || (followedUntil !== null && today <= followedUntil)
  return { openedOn: today, followedUntil: again ? addDays(today, FOLLOWED_DAYS) : followedUntil }
}
