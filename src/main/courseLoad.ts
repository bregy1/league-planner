// Loads the course of matches that the player asked for with a click, after everything else that Riot is asked for.
// What is taken out of a course, and what is still to come, says whoever uses it. spec: STAT-044.S6, SCOUT-056.S6
import { regionOfMatch } from '../core/match'
import { regionOf, type Cluster, type RegionId } from '../core/regions'
import type { Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { readCourse, type Riot } from '../sources/riot'
import { createLoadLog, logError } from './log'
import type { NormalLoad } from './normalLoad'
import type { Sync } from './sync'
import type { TeamLoad } from './teamLoad'

/** Riot keeps the course of a match for so long. spec: STAT-044.S6 */
export const COURSES_KEPT = 365 * 24 * 60 * 60 * 1000
/** Like in the own update: so many faults in a row mean that Riot as a whole is not working. */
const MAX_FAULTS = 4

/** What is asked for. */
export interface Work {
  /** In the log. */
  name: 'kills' | 'minutes'
  /** Before the first request of a run. */
  before?(): Promise<void>
  /** What is still to come, in the order in which it is asked for. `region`: of one of the accounts in it. */
  wanted(): Promise<{ riotId: string; region: RegionId; accountId: string }[]>
  save(riotId: string, course: Omit<ReturnType<typeof readCourse>, 'matchId'>): Promise<void>
  /** Riot has none, and is never asked again. */
  gone(riotId: string): Promise<void>
  /** Riot did answer, but with something else. */
  strange(riotId: string): Promise<void>
}

export interface CourseParts {
  store: Store
  riot: Riot
  sync: Pick<Sync, 'isRunning' | 'isLoadingGold' | 'settled'>
  teamLoad: Pick<TeamLoad, 'isRunning' | 'idle'>
  normalLoad: Pick<NormalLoad, 'isRunning' | 'idle'>
  clock: Clock
  changed(): void
  /** Something came from Riot that the others do not have. spec: TEAM-011 */
  loaded?(): void
}

interface Run {
  stop: AbortController
  /** Ends a wait early, because something else may be wanted now. */
  wake: AbortController
  /** Matches that are not asked for again in this run. */
  tried: Set<string>
  faults: number
  answered: boolean
}

export function createCourseLoad({ store, riot, sync, teamLoad, normalLoad, clock, changed, loaded }: CourseParts, work: Work) {
  let run: Run | undefined
  let done: Promise<void> = Promise.resolve()
  /** An account with the match that is being asked for. spec: SET-028 */
  let inTurn: string[] = []
  /** The last run ended although something was left. */
  let failed = false
  /** spec: SET-024.S2 — no further match is begun. */
  let held = false
  // spec: SET-015
  const loadLog = createLoadLog(work.name, 'courses')

  const isWaiting = () => sync.isRunning() || sync.isLoadingGold() || teamLoad.isRunning() || normalLoad.isRunning()

  async function othersFirst(signal: AbortSignal): Promise<void> {
    const aborted = new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
    while (isWaiting()) {
      changed()
      await Promise.race([Promise.all([sync.settled(), teamLoad.idle(), normalLoad.idle()]), aborted])
      signal.throwIfAborted()
    }
  }

  /** Runs one step. False when it makes no sense to go on. */
  async function attempt(current: Run, riotId: string, action: () => Promise<void>): Promise<boolean> {
    current.tried.add(riotId)
    try {
      await action()
      loadLog.count()
      current.faults = 0
      current.answered = true
      await store.recordSuccess('riot', clock.now())
      return true
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      const { problem } = error
      // Something else was quicker, or Riot wants a break. All waiting happens before a request.
      if (problem === 'limit') {
        current.tried.delete(riotId)
        return true
      }
      loadLog.fail()
      // spec: STAT-044.S7
      if (problem === 'notFound') {
        await work.gone(riotId)
        return true
      }
      await store.recordError('riot', clock.now(), problem)
      // Riot did answer: only this match is wrong.
      if (problem === 'unexpected') {
        await work.strange(riotId)
        return true
      }
      return problem !== 'offline' && problem !== 'rejected' && ++current.faults < MAX_FAULTS
    } finally {
      changed()
    }
  }

  async function goThrough(current: Run): Promise<'done' | 'gaveUp'> {
    const { signal } = current.stop
    await work.before?.()
    for (;;) {
      signal.throwIfAborted()
      const wanted = await work.wanted()
      const next = wanted.find(({ riotId }) => !current.tried.has(riotId))
      if (!next) return wanted.length > 0 ? 'gaveUp' : 'done'
      if (isWaiting()) {
        // Afterwards it is looked at again: the gold of this season brings the kills along.
        await othersFirst(signal)
        continue
      }
      if (!riot.canAsk()) return 'gaveUp'
      const region = regionOfMatch(next.riotId, next.region)
      const wait = riot.turnIn(regionOf(region).cluster, 'kills')
      if (wait > 0) {
        current.wake = new AbortController()
        await clock.wait(wait, AbortSignal.any([signal, current.wake.signal])).catch(() => {})
        continue
      }
      inTurn = [next.accountId]
      if (loadLog.begin({ courses: wanted.length })) changed()
      const goOn = await attempt(current, next.riotId, async () => {
        const { matchId, ...course } = readCourse(await riot.course(region, next.riotId, { priority: 'kills', patience: 0, signal }))
        if (matchId !== next.riotId) throw new SourceError('unexpected')
        await work.save(matchId, course)
      })
      if (!goOn) return 'gaveUp'
    }
  }

  function start(): void {
    if (held) return
    if (run) {
      run.tried.clear()
      run.wake.abort()
      return
    }
    const current: Run = { stop: new AbortController(), wake: new AbortController(), tried: new Set(), faults: 0, answered: false }
    run = current
    failed = false
    done = goThrough(current)
      .catch((error: unknown) => {
        if (current.stop.signal.aborted) return 'stopped' as const
        logError(work.name, error)
        return 'gaveUp' as const
      })
      .then((how) => {
        loadLog.end(how)
        run = undefined
        failed = how === 'gaveUp'
        if (how === 'stopped') return
        changed()
        if (current.answered) loaded?.()
      })
  }

  /** How long these matches take. Each part of the world has limits of its own. */
  function timeFor(riotIds: string[]): number {
    const amounts = new Map<Cluster, number>()
    for (const riotId of riotIds) {
      // The server stands in front of the number.
      const { cluster } = regionOf(regionOfMatch(riotId, 'euw1'))
      amounts.set(cluster, (amounts.get(cluster) ?? 0) + 1)
    }
    return Math.max(0, ...[...amounts].map(([cluster, n]) => riot.timeFor(cluster, n, 'kills')))
  }
  async function stop(): Promise<void> {
    run?.stop.abort()
    await done
  }

  return {
    /** Goes on with what the player asked for, if anything is left. */
    start,
    /** Less is wanted than before. */
    lookAgain(): void {
      run?.wake.abort()
      changed()
    },

    timeFor,

    /** How it goes for everything that was asked for. */
    async state(): Promise<{ state: 'loading' | 'waiting' | 'failed'; doneAt: number | null }> {
      if (!riot.canAsk()) return { state: 'failed', doneAt: null }
      // Nobody knows when the others are finished. After a start it begins only when they are. spec: STAT-044.S10
      if (isWaiting()) return { state: 'waiting', doneAt: null }
      if (!run) return { state: failed ? 'failed' : 'waiting', doneAt: null }
      const wanted = await work.wanted()
      return { state: 'loading', doneAt: clock.now() + timeFor(wanted.map(({ riotId }) => riotId)) }
    },

    isRunning: () => run !== undefined,
    /** Whose matches are being loaded. None while it waits for everything else. spec: SET-028 */
    fetching: () => (loadLog.isOpen() && !isWaiting() ? inTurn : []),
    stop,
    /** spec: SET-024.S2 — what is asked for at this moment is asked for again after `resume`. */
    finish(): Promise<void> {
      held = true
      return stop()
    },
    resume(): void {
      held = false
      start()
    },
  }
}

export type CourseLoad = ReturnType<typeof createCourseLoad>
