// Looks at the Alpine League once a day for the coming matches of our team, for all of us together. spec: IMP-008, IMP-009, ADR-0016
import type { LeagueStatus } from '../core/leagueMatch'
import { CLOCK_SLACK } from '../core/refresh'
import { dayOf } from '../core/team'
import type { Store } from '../data/store'
import { teamPath, type AlpineLeague } from '../sources/alpineLeague'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { untilReady, type Ready } from './exchange'
import type { Leagues } from './leagues'
import { logError, logStep } from './log'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** spec: A-466 */
const AGAIN = 10 * MINUTE
/** After a fault that can be over soon. Nobody else of us asks in the meantime because of that, so it is not too often. */
const AFTER_FAULT = 60 * MINUTE
/** More coming matches than any league plans at once. */
const MOST = 12

interface Parts {
  store: Store
  alpine: AlpineLeague
  leagues: Pick<Leagues, 'take' | 'sideOf'>
  /** What the others know already comes first. spec: IMP-009.S1 */
  ready?: Ready
  /** There is something for the others. */
  loaded?(): void
  clock: Clock
  changed(): void
}

/** The league said no, or its rules do. spec: IMP-009.S3 */
const isRefusal = (error: unknown) => error instanceof SourceError && (error.problem === 'rejected' || error.problem === 'limit')

export function createLeagueLook({ store, alpine, leagues, ready, loaded, clock, changed }: Parts) {
  const stop = new AbortController()
  let round: Promise<void> | undefined
  /** The pages are being read, and not only the others asked. */
  let isLooking = false

  const linkOf = async () => (await store.teams.list()).find(({ kind }) => kind === 'own')?.pages?.alpine ?? null
  async function lastLook(team: string) {
    const look = await store.leagues.look()
    // One from the future comes from a PC with a wrong clock, and would hold back every further look.
    return look && look.team === team && look.at - clock.now() <= CLOCK_SLACK ? look : null
  }
  async function fault() {
    const { lastError, lastErrorAt, lastSuccessAt } = (await store.sources()).find(({ source }) => source === 'alpineLeague')!
    return lastError !== null && lastErrorAt! >= (lastSuccessAt ?? 0) ? { problem: lastError, at: lastErrorAt! } : null
  }

  async function isDue(team: string, asked: boolean): Promise<boolean> {
    const look = await lastLook(team)
    const since = look ? clock.now() - look.at : Infinity
    if (since < (look?.off || !asked ? DAY : AGAIN)) return false
    const last = await fault()
    if (!last || (asked && last.problem === 'offline')) return true
    // An unknown form of the page does not go away within the hour.
    const wait = asked ? AGAIN : last.problem === 'unexpected' ? DAY : AFTER_FAULT
    return clock.now() - last.at >= wait
  }

  /** spec: IMP-008, IMP-009 */
  async function read(team: string): Promise<void> {
    const signal = stop.signal
    const mayRead = await alpine.rules({ signal })
    if (!mayRead(teamPath(team))) throw new SourceError('rejected')
    const today = dayOf(clock.now())
    // spec: A-467
    const coming = (await alpine.team(team, { signal })).filter(({ startsAt }) => dayOf(startsAt) >= today).sort((a, b) => a.startsAt - b.startsAt)
    let unknown: unknown
    let isNew = 0
    for (const listed of coming.slice(0, MOST)) {
      if (!mayRead(listed.path)) throw new SourceError('rejected')
      try {
        const match = await alpine.match(listed, { signal })
        // spec: IMP-008.S7
        if (!match) continue
        const ours = await leagues.sideOf('alpine', match, null)
        // The link was taken away or changed while it looked.
        if (ours === null || (await linkOf()) !== team) continue
        const taken = await leagues.take({ league: 'alpine', match: { ...match, startsAt: match.startsAt ?? listed.startsAt }, ours })
        if (taken.ok && taken.isNew) isNew++
      } catch (error) {
        if (!(error instanceof SourceError) || (error.problem !== 'unexpected' && error.problem !== 'notFound')) throw error
        if (error.problem === 'unexpected') unknown = error
      }
    }
    logStep('leagues', 'done', { matches: coming.length, new: isNew })
    if (unknown) throw unknown
  }

  async function look(asked: boolean): Promise<void> {
    const team = await linkOf()
    // spec: IMP-009.S5
    if (team === null || !(await isDue(team, asked))) return
    await untilReady(ready, stop.signal)
    // One of the others may have looked.
    if ((await linkOf()) !== team || !(await isDue(team, asked))) return
    isLooking = true
    changed()
    logStep('leagues', 'begin')
    try {
      await read(team)
      await store.recordSuccess('alpineLeague', clock.now())
      await store.leagues.saveLook({ off: false, at: clock.now(), team })
    } catch (error) {
      stop.signal.throwIfAborted()
      if (!(error instanceof SourceError)) throw error
      logStep('leagues', 'gaveUp')
      await store.recordError('alpineLeague', clock.now(), error.problem)
      if (isRefusal(error)) await store.leagues.saveLook({ off: true, at: clock.now(), team })
    } finally {
      isLooking = false
    }
    loaded?.()
    changed()
  }

  function start(asked: boolean): Promise<void> {
    if (stop.signal.aborted) return Promise.resolve()
    round ??= look(asked)
      .catch((error: unknown) => {
        if (!stop.signal.aborted) logError('app', error)
      })
      .finally(() => (round = undefined))
    return round
  }

  return {
    isRunning: () => round !== undefined,
    isFetching: () => isLooking,
    /** Every minute, and when the link was entered. Most of the time nothing is due. */
    tick: () => void start(false),
    /** "Update". Nobody waits for it. */
    async update(): Promise<void> {
      void start(true)
    },

    /** Null without a link of our team. */
    async getLeagueStatus(): Promise<LeagueStatus | null> {
      const team = await linkOf()
      if (team === null) return null
      const look = await lastLook(team)
      const last = await fault()
      const isOff = look?.off === true && clock.now() - look.at < DAY
      return { team, lookedAt: look?.at ?? null, isLooking, off: isOff, problem: last && !isOff && last.at >= (look?.at ?? 0) ? last.problem : null }
    },

    async stop(): Promise<void> {
      stop.abort()
      await round
    },
  }
}

export type LeagueLooker = ReturnType<typeof createLeagueLook>
