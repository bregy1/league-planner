// Works out the reality check when the player asks for it. spec: REAL-001
import { createSums, resultOf, type RealityCheck } from '../core/reality'
import type { NormalsState } from '../core/types'
import type { AccountRow, Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import { createLoadLog, logError } from './log'

/** So many stored games are unpacked at once, with a pause after each part, so that every page still answers at once. */
const PART = 5
const PAUSE = 10

interface Parts {
  store: Store
  clock: Clock
  /** What else Riot may have of these accounts. spec: REAL-012 */
  more(accounts: AccountRow[]): Promise<NormalsState>
  changed(): void
  /** For the progress. It may skip some calls. */
  changedOften(): void
}

export function createReality({ store, clock, more, changed, changedOften }: Parts) {
  let working: RealityCheck['working'] = null
  let failed = false
  let run: Promise<void> | undefined
  const end = new AbortController()
  // spec: SET-015
  const loadLog = createLoadLog('reality', 'games')

  async function work(): Promise<void> {
    const at = clock.now()
    const ids = await store.reality.games()
    const sums = createSums()
    loadLog.begin({ games: ids.length })
    for (let done = 0; done < ids.length; done += PART) {
      working = { done, all: ids.length }
      // The first time at once, as the answer to the click.
      if (done === 0) changed()
      else changedOften()
      await clock.wait(PAUSE, end.signal)
      const games = await store.reality.read(ids.slice(done, done + PART), (error) => logError('data', error))
      games.forEach(sums.add)
      loadLog.count(games.length)
    }
    end.signal.throwIfAborted()
    const result = sums.result(at, await store.reality.mastery())
    failed = result === null
    if (result) await store.reality.save({ result, found: ids.length })
  }

  return {
    async getReality(): Promise<RealityCheck> {
      const last = await store.reality.last()
      const { all, fresh } = await store.reality.countGames(last?.result.at ?? 0)
      const own = (await store.accounts()).filter(({ removedAt }) => removedAt === null)
      // spec: REAL-001.S9 — the ticks are looked at with every question, so they need no new click.
      const ticked = own.filter(({ selected }) => selected)
      const twice = (name: string) => own.filter((each) => each.name === name).length > 1
      return {
        games: all,
        // An account may have left the sidebar since, and a game that a team had loaded may be an own one by now.
        fresh: last ? Math.max(fresh, all - last.found) : 0,
        worked: last !== null,
        own: own.length,
        ticked: ticked.map(({ name, tag }) => (twice(name) ? `${name}#${tag}` : name)),
        result: last && resultOf(last.result, ticked.map(({ id }) => id)),
        working,
        failed,
        more: ticked.length > 0 ? await more(ticked) : null,
      }
    },
    /** Returns as soon as it has begun. A second click while it runs changes nothing. */
    async workOutReality(): Promise<void> {
      if (end.signal.aborted) return
      run ??= work()
        .catch((error: unknown) => {
          if (end.signal.aborted) return
          failed = true
          logError('data', error)
        })
        .finally(() => {
          loadLog.end(end.signal.aborted ? 'stopped' : failed ? 'gaveUp' : 'done')
          run = undefined
          working = null
          changed()
        })
    },
    /** For good, because the data is closed. What was not finished is not kept. */
    async stop(): Promise<void> {
      end.abort()
      await run
    },
  }
}

export type RealityService = Omit<ReturnType<typeof createReality>, 'stop'>
