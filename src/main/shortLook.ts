// The short look: what the others entered by hand, who writes a match, and what was entered here. It follows every two seconds
// while a match is open, and every fifteen otherwise. Everything else is in the whole exchange. How it works: spec/tech/sharing.md,
// "The short look". spec: TEAM-008, TEAM-011
import type { Clock } from '../sources/limiter'
import type { OpenPage } from '../core/entry'
import type { ExchangePart } from './exchange'
import type { SharedSession, SharingService } from './sharing'
import type { Writers } from './writers'

const SECOND = 1_000
const MINUTE = 60 * SECOND
/** spec: TEAM-011, TEAM-011.S3 */
const EVERY = 15 * SECOND
const WHILE_OPEN = 2 * SECOND
/** So long after the last change by hand it is sent, and at the latest so long after the first one. spec: TEAM-011.S5 */
const AFTER_CHANGE = 5 * SECOND
const AFTER_CHANGE_OPEN = SECOND
const AT_THE_LATEST = 10 * SECOND
/** Longer without mouse and keyboard means that nobody is there. spec: TEAM-011.S1, TEAM-011.S3 */
export const AWAY = 15 * MINUTE
const AWAY_WHILE_LIVE = 180 * MINUTE
/** After each fault in a row the next try waits longer. The first ones are short, because a draft is running. spec: TEAM-011.S4 */
const AFTER_FAULT = [5 * SECOND, 15 * SECOND, MINUTE, 2 * MINUTE, 5 * MINUTE, 10 * MINUTE]
/** How often it checks whether something is due. Most of the time nothing is. */
const CHECK = 250

export interface LookPart extends ExchangePart {
  /**
   * The same, without what only the whole exchange needs. `give`: also what was entered here, which takes longer to find out.
   * `isLeft`: something is still to be given.
   */
  look(session: SharedSession, goOn: () => boolean, give: boolean): Promise<{ isNew: boolean; isLeft: boolean }>
}

interface Parts {
  sharing: Pick<SharingService, 'glance' | 'isOn'>
  part: Pick<LookPart, 'look'>
  writers: Pick<Writers, 'opens' | 'waiting' | 'wants' | 'writesAlone'>
  clock: Clock
  /** How long ago somebody used mouse or keyboard, in milliseconds. Null: the app is not in front. */
  idle(): number | null
  /** How long ago it was in front, while its window stands beside another program. Null: it does not. spec: TEAM-011.S3 */
  beside(): number | null
  /** This match is the live one. */
  isLive(match: string): Promise<boolean>
  /** The others are heard of again after they were not. */
  isBack(): void
  changed(): void
}

export function createShortLook({ sharing, part, writers, clock, idle, beside, isLive, isBack, changed }: Parts) {
  let timer: NodeJS.Timeout | undefined
  let looking: Promise<void> | undefined
  /** As long as a whole exchange runs. */
  let whole: Promise<void> | undefined
  /** The app is about to close. */
  let held = false
  let page: OpenPage = null
  let lookedAt = -Infinity
  /** What was entered by hand and not given yet: when it began, and the last change. */
  let unsent: { first: number; last: number } | null = null
  let faults = 0
  let restsUntil = -Infinity
  /** When something was heard of the others for the last time. */
  let reachedAt: number | null = null
  /** Since when nothing is heard of them, and what is here is from then. */
  let cutOffAt: number | null = null

  const unite = (before: typeof unsent, after: typeof unsent) => (before && after ? { first: before.first, last: after.last } : (before ?? after))

  function reached(): void {
    const wasCutOff = cutOffAt !== null
    faults = 0
    restsUntil = -Infinity
    cutOffAt = null
    reachedAt = clock.now()
    if (!wasCutOff) return
    isBack()
    changed()
  }
  function missed(): void {
    restsUntil = clock.now() + AFTER_FAULT[Math.min(faults++, AFTER_FAULT.length - 1)]!
    if (cutOffAt !== null) return
    cutOffAt = reachedAt ?? clock.now()
    changed()
  }

  function look(give: boolean): Promise<void> {
    if (looking) return looking
    lookedAt = clock.now()
    const giving = give ? unsent : null
    if (give) unsent = null
    let isNews = false
    looking = (async () => {
      const end = await sharing.glance(async (session, isOpen) => {
        const { isNew, isLeft } = await part.look(session, () => isOpen() && !held, give)
        isNews = isNew
        if (isLeft) unsent = unite({ first: clock.now(), last: clock.now() }, unsent)
      })
      if (end === 'done') reached()
      else {
        unsent = unite(giving, unsent)
        if (end === 'fault') missed()
      }
      if (isNews) changed()
    })().finally(() => (looking = undefined))
    return looking
  }

  /** What is due now, if anything. */
  function beat(): void {
    if (held || whole || looking) return
    const now = clock.now()
    if (now < restsUntil) return
    const since = idle()
    const isDue = unsent !== null && now >= Math.min(unsent.last + (page ? AFTER_CHANGE_OPEN : AFTER_CHANGE), unsent.first + AT_THE_LATEST)
    const waiting = writers.waiting()
    const isThere = since !== null && since < AWAY
    // spec: TEAM-011.S3
    const mayBeLive = page?.kind === 'match' && (since ?? beside() ?? Infinity) < AWAY_WHILE_LIVE
    if (!isDue && waiting === null && !((isThere || mayBeLive) && now - lookedAt >= (page ? WHILE_OPEN : EVERY))) return
    if (!sharing.isOn()) return
    // What was entered without a connection goes before this app asks to write, and what was entered here before it says that it
    // does not write any more. spec: TEAM-008.S6
    const give = isDue || waiting === 'leave' || faults > 0 || reachedAt === null
    if (isDue || waiting !== null || isThere) return void look(give)
    // Nobody used the app for long, or another program is in front, so only a live match goes on. Asked once for each look.
    lookedAt = now
    if (page?.kind !== 'match') return
    void isLive(page.id).then((isWatched) => {
      if (isWatched && !held && !whole) void look(give)
    })
  }

  return {
    beat,

    /** Until `stop`. */
    watch(): void {
      timer ??= setInterval(beat, CHECK)
      timer.unref()
    },
    stop: () => clearInterval(timer),

    /** What is open in front. spec: TEAM-011.S3 */
    opens(next: OpenPage): void {
      // At once, so that nobody waits for what was entered elsewhere.
      if (next && JSON.stringify(next) !== JSON.stringify(page)) lookedAt = -Infinity
      page = next
      writers.opens(next?.kind === 'match' ? next.id : null)
    },

    /** Something was changed by hand. spec: TEAM-011.S5 */
    entered(): void {
      unsent = { first: unsent?.first ?? clock.now(), last: clock.now() }
    },

    /** The app comes to the front. spec: TEAM-011.S1 */
    comesToFront(): void {
      lookedAt = -Infinity
    },

    /** "Write myself", also when the last try did not come through a moment ago. spec: TEAM-008.S2 */
    async write(match: string): Promise<void> {
      writers.wants(match)
      await looking
      // It asks for it as well, if it has only just begun.
      await whole
      if (!held && writers.waiting() !== null) await look(unsent !== null)
      writers.writesAlone(match)
      changed()
    },

    /** Nothing is heard of the others since then. Null: all is well. spec: TEAM-008.S4 */
    cutOffAt: () => cutOffAt,

    /**
     * For a whole exchange, which does all of this as well: resolves once no look runs, and none begins until what it returns is
     * called. `isDone`: it came through.
     */
    async giveWay(): Promise<(isDone: boolean) => void> {
      let end = () => {}
      whole = new Promise((resolve) => (end = resolve))
      await looking
      const giving = unsent
      unsent = null
      return (isDone) => {
        whole = undefined
        end()
        if (isDone) {
          reached()
          lookedAt = clock.now()
        } else unsent = unite(giving, unsent)
      }
    },

    /** Another code was entered. What was with the one before says nothing about it. */
    begin(): void {
      faults = 0
      restsUntil = lookedAt = -Infinity
      reachedAt = cutOffAt = null
    },

    /** spec: SET-024.S2 */
    async finish(): Promise<void> {
      held = true
      await looking
    },
    resume(): void {
      held = false
    },
    isLooking: () => looking !== undefined,
  }
}

export type ShortLook = ReturnType<typeof createShortLook>
