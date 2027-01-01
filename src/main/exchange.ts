// When this app and the shared database give and take everything. What they exchange is in the parts, and what was entered by hand
// goes sooner, with the short look (shortLook.ts). spec: TEAM-004, TEAM-011
import type { Clock } from '../sources/limiter'
import { logError } from './log'
import type { ShortLook } from './shortLook'
import type { SharedSession, SharingService } from './sharing'

/** Something that is exchanged, such as the matches, or what was entered by hand. */
export interface ExchangePart {
  /**
   * Gives what is new here and takes what is new there, in small steps, so that the app can be used meanwhile. Ends between two
   * steps when `goOn` is false. Throws what the database answers; the next exchange goes on where this one ended.
   * True when something changed here. Calls `taken` as soon as all that is there was taken.
   */
  exchange(session: SharedSession, goOn: () => boolean, taken: () => void): Promise<boolean>
}

const MINUTE = 60_000
/** spec: TEAM-011 */
const EVERY = 10 * MINUTE
/** While this app loads something that the others wait for, and says so. */
const WHILE_HOLDING = 5 * MINUTE
/** After each fault in a row the next try waits longer. spec: TEAM-011.S4 */
const AFTER_FAULT = [1, 2, 5, 10].map((minutes) => minutes * MINUTE)

interface Parts {
  sharing: Pick<SharingService, 'check' | 'isOn'>
  /** In this order: who is in the teams comes before the matches of these players. */
  parts: ExchangePart[]
  clock: Clock
  /** The app is in front, and somebody is there. spec: TEAM-011.S1 */
  isUsed(): boolean
  /** Whether an account is known here of which nothing was taken yet. */
  isAnybodyNew(): Promise<boolean>
  agreed?: Agreed
  /** The short look, which never runs at the same time. */
  shortLook: Pick<ShortLook, 'giveWay' | 'begin'>
  changed(): void
}

/**
 * Waits until what the others have is here. Undefined: there is nothing to wait for. `onlyNew`: Riot is not asked afterwards, so
 * only an account that was added is a reason.
 */
export type Ready = (onlyNew?: boolean) => Promise<void> | undefined

/** What the apps have agreed on about who loads what. spec: TEAM-005, TEAM-006 */
interface Agreed {
  /** Something is wanted here that the shared database does not know of. */
  isUnsettled(): Promise<boolean>
  /** This app has said that it loads something. */
  isHolding(): boolean
}

/** The same, but it ends with the load that waits. */
export async function untilReady(ready: Ready | undefined, signal: AbortSignal, onlyNew = false): Promise<void> {
  const wait = ready?.(onlyNew)
  if (!wait) return
  const over = new AbortController()
  const stopped = new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true, signal: over.signal }))
  await Promise.race([wait, stopped]).finally(() => over.abort())
  signal.throwIfAborted()
}

export function createExchange({ sharing, parts, clock, isUsed, isAnybodyNew, agreed, shortLook, changed }: Parts) {
  /** When the last one began, whatever came of it. */
  let triedAt: number | null = null
  let faults = 0
  let running: { done: Promise<void>; taken: Promise<void> } | undefined
  /** Something came up while one was running. */
  let again = false
  /** The one that the player asked for while another was running. */
  let next: Promise<void> | undefined
  /** Nothing further is begun. spec: SET-024.S2 */
  let held = false

  /** One at a time. `asked`: by the player, or because something has changed, so also with a code that was blocked. */
  function run(asked = false): Promise<void> {
    if (held || !sharing.isOn()) return Promise.resolve()
    // The running one may have sent already what there was. spec: TEAM-011.S4
    if (running && asked) {
      return (next ??= running.done.then(() => {
        next = undefined
        return run(true)
      }))
    }
    if (running) return running.done
    triedAt = clock.now()
    const way = shortLook.giveWay()
    let isTaken = () => {}
    const taken = new Promise<void>((resolve) => (isTaken = resolve))
    const waiting = new Set(parts)
    const done = (async () => {
      let finished = false
      const giveBack = await way
      await sharing.check(asked, async (session, isOpen) => {
        const goOn = () => isOpen() && !held
        for (const part of parts) {
          const has = () => {
            waiting.delete(part)
            if (waiting.size === 0) isTaken()
          }
          if (goOn() && (await part.exchange(session, goOn, has))) changed()
          has()
        }
        finished = true
      }).finally(() => {
        faults = finished ? 0 : faults + 1
        giveBack(finished)
      })
    })().finally(() => {
      running = undefined
      isTaken()
      const isDue = again && !next
      again = false
      if (isDue) hasNews()
    })
    running = { done, taken }
    return done
  }

  const pause = () => (faults === 0 ? (agreed?.isHolding() ? WHILE_HOLDING : EVERY) : AFTER_FAULT[Math.min(faults, AFTER_FAULT.length) - 1]!)

  const isRecent = () => triedAt !== null && clock.now() - triedAt < pause()

  /** Something was loaded here that the others do not have yet. After a fault it goes with the next try. spec: TEAM-011.S4 */
  function hasNews(): void {
    if (running) again = true
    else if (faults === 0 || !isRecent()) void run()
  }

  return {
    run,
    hasNews,

    /** Another code was entered. What failed with the one before says nothing about it. spec: TEAM-001.S1 */
    begin(): void {
      faults = 0
      shortLook.begin()
      hasNews()
    },

    /** The short look came through again, so this does not wait any longer either. */
    isBack(): void {
      if (faults === 0) return
      faults = 0
      hasNews()
    },

    /** Every minute, and when the app comes to the front. */
    tick(): void {
      if (held || running || !sharing.isOn()) return
      if (!isRecent()) {
        if (isUsed() || agreed?.isHolding()) void run()
        return
      }
      if (faults > 0) return
      // spec: TEAM-005.S1
      if (isUsed()) void agreed?.isUnsettled().then((isNew) => isNew && hasNews(), (error: unknown) => logError('shared', error))
    },

    /**
     * Before anything is asked of Riot: what the others have already is taken first. Only as long as that takes, and without
     * waiting when the database did not answer a short while ago. `forTeams`: nor is anything of a team loaded before the others
     * know. spec: TEAM-004.S2, TEAM-006.S3
     */
    ready(onlyNew = false, forTeams = false): Promise<void> | undefined {
      if (held || !sharing.isOn()) return undefined
      return (async () => {
        await running?.taken
        const isNew = async () => (await isAnybodyNew()) || (forTeams && ((await agreed?.isUnsettled()) ?? false))
        if ((isRecent() || onlyNew) && (faults > 0 || !(await isNew()))) return
        // The running one began before somebody was added.
        await running?.done
        void run()
        await running?.taken
      })()
    },

    /** spec: SET-024.S2 — resolves between two steps. Nothing starts until `resume`. */
    async finish(): Promise<void> {
      held = true
      await running?.done
    },

    resume(): void {
      held = false
    },

    /** Of the running one. */
    isRunning: () => running !== undefined,
  }
}

export type SharedExchange = ReturnType<typeof createExchange>
