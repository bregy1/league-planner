import type { StoredLead } from '../core/laneCounters'
import { patchName } from '../core/rules'
import type { LaneLoad as Load } from '../data/laneCounters'
import type { Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import type { LanePage, Metabot } from '../sources/metabot'
import type { CounterLoad, Wanted } from './counterLoad'
import { createLoadLog, logError } from './log'
import type { Sync } from './sync'

const DAY = 24 * 60 * 60 * 1000
/** The pages are large, and nobody waits for more than one. spec: ADR-0011 */
const PAUSE = 3_000
/** After so many failures in a row, it is the source and not one champion. */
const MAX_FAULTS = 3
/** So long thin numbers of a new patch do not replace the stored ones. */
const LONGEST_WAIT = 28 * DAY

interface Parts {
  store: Store
  metabot: Metabot
  sync: Pick<Sync, 'isRunning' | 'idle'>
  counterLoad: Pick<CounterLoad, 'isRunning' | 'idle'>
  clock: Clock
  /** My pool. */
  wanted(): Promise<Wanted[]>
  changed(): void
}

/**
 * spec: CNTR-019.S4, ADR-0003, ADR-0011 — the page of the enemy somebody has opened, at once, and those of the own pool
 * in the background, after the own matches and the matchups. Each page once for each patch, one after the other.
 */
export function createLaneLoad({ store, metabot, sync, counterLoad, clock, wanted, changed }: Parts) {
  let stop: AbortController | undefined
  let again = false
  /** The enemy somebody is waiting for. */
  let opened: Wanted | undefined
  /** Ends the wait of the pool, because an enemy was opened. */
  let wake = () => {}
  let done: Promise<void> = Promise.resolve()
  let lastSentAt = -PAUSE
  // spec: SET-015
  const loadLog = createLoadLog('lanes', 'requests')

  /** spec: CNTR-002.S3 — a source that said no is left alone for a day. */
  async function isSilent(): Promise<boolean> {
    const { lastError, lastErrorAt, lastSuccessAt } = (await store.sources()).find(({ source }) => source === 'metabot')!
    const refused = lastError === 'rejected' || lastError === 'limit'
    return refused && lastErrorAt! > (lastSuccessAt ?? 0) && clock.now() - lastErrorAt! < DAY
  }

  function isDue(load: Load | undefined, patch: string): boolean {
    if (!load) return true
    if (clock.now() - load.askedAt < DAY) return false
    const isAnswered = load.missing || (load.loadedAt !== null && load.loadedAt >= load.askedAt)
    return !isAnswered || load.patch !== patch
  }

  async function work(signal: AbortSignal): Promise<void> {
    let faults = 0
    let isResting = await isSilent()

    /** Asks for the page of one champion if it is due, and stores the answer. Nothing here ends the run except `signal`. */
    async function load({ championId, role }: Wanted): Promise<void> {
      const version = (await store.sources()).find(({ source }) => source === 'dataDragon')?.version
      const champions = new Map((await store.championList()).map((champion) => [champion.id, champion]))
      const champion = champions.get(championId)
      const before = (await store.laneLeads.loads()).find((each) => each.championId === championId)
      if (isResting || !version || !champion || !role || !isDue(before, patchName(version))) return
      const pause = lastSentAt + PAUSE - clock.now()
      if (pause > 0) await clock.wait(Math.min(pause, PAUSE), signal)
      lastSentAt = clock.now()
      const last: Load = { loadedAt: null, patch: null, elo: null, page: null, missing: false, role, ...before, championId, askedAt: lastSentAt }
      // Counts from now on, even if the app is closed before the answer is there.
      await store.laneLeads.save(last, null, clock.now())
      if (loadLog.begin()) changed()
      loadLog.count()
      try {
        const answer = await metabot.lanes(champion.key, { signal })
        const ids = new Map([...champions.values()].map(({ id, key }) => [key, id]))
        const pairs = pairsOf(championId, answer, ids)
        // Hardly a name that the game knows: then the names mean something else.
        if (pairs.length * 2 < answer.records.length) throw new SourceError('unexpected')
        const now = clock.now()
        const total = pairs.reduce((sum, { games }) => sum + games, 0)
        const isNewer = last.loadedAt !== null && last.role === answer.role && last.patch !== answer.patch
        const isThin = isNewer && total * 2 < (await store.laneLeads.gamesOf(championId)) && now - last.loadedAt! < LONGEST_WAIT
        const { patch, elo, page } = answer
        if (!isThin) await store.laneLeads.save({ ...last, role: answer.role, loadedAt: now, patch, elo, page, missing: false }, pairs, now)
        faults = 0
        await store.recordSuccess('metabot', now)
      } catch (error) {
        signal.throwIfAborted()
        if (!(error instanceof SourceError)) throw error
        const { problem, sent } = error
        loadLog.fail()
        faults++
        if (!sent || problem === 'rejected' || problem === 'limit' || faults >= MAX_FAULTS) isResting = true
        // The source has no page for this champion. If it had one before, or says so again and again, it has changed.
        const isUnknown = problem === 'notFound' && last.loadedAt === null
        if (!isUnknown || faults >= MAX_FAULTS) await store.recordError('metabot', clock.now(), problem === 'notFound' ? 'unexpected' : problem)
        // Nothing left this PC, so this was no question.
        if (!sent) await store.laneLeads.save({ ...last, askedAt: before?.askedAt ?? 0 }, null, clock.now())
        if (isUnknown) await store.laneLeads.save({ ...last, missing: true, patch: patchName(version) }, null, clock.now())
      }
      changed()
    }

    /** The pool gives way to the own matches and to the matchups, but never for longer than nobody has opened an enemy. */
    async function turnOfPool(): Promise<void> {
      while (!opened && (sync.isRunning() || counterLoad.isRunning())) {
        const woken = new Promise<void>((resolve) => (wake = resolve))
        await Promise.race([sync.idle().then(() => counterLoad.idle()), woken])
        signal.throwIfAborted()
      }
    }

    do {
      again = false
      let queue: Wanted[] | undefined
      for (;;) {
        const first = opened
        if (first) {
          await load(first)
          // Somebody else may be waited for by now.
          if (opened === first) {
            opened = undefined
            changed()
          }
          continue
        }
        await turnOfPool()
        if (opened) continue
        queue ??= await wanted()
        const next = queue.shift()
        if (!next) break
        await load(next)
      }
    } while (again)
  }

  /** Looks for what is due. While it is running, it looks once more afterwards. */
  function start(): void {
    if (stop) {
      again = true
      return
    }
    const current = (stop = new AbortController())
    // Whoever stops it must not wait for the loads that the pool gives way to.
    current.signal.addEventListener('abort', () => wake())
    done = work(current.signal)
      .catch((error: unknown) => {
        // Whoever waits for an enemy would otherwise start it again and again.
        opened = undefined
        again = false
        if (!current.signal.aborted) logError('lanes', error)
      })
      .finally((): Promise<void> | undefined => {
        loadLog.end(current.signal.aborted ? 'stopped' : 'done')
        stop = undefined
        const isLate = (again || opened) && !current.signal.aborted
        // Somebody asked after the last look, just before this.
        if (isLate) {
          start()
          return done
        }
        opened = undefined
        return undefined
      })
  }

  return {
    start,
    /** Asks for the page of this champion before all others, if it is due. spec: CNTR-019.S4 */
    open(enemy: Wanted): void {
      opened = enemy
      start()
      wake()
    },
    isAsking: (championId: number) => opened?.championId === championId,
    isRunning: () => stop !== undefined,
    /** spec: SET-028.S3 */
    isFetching: () => loadLog.isOpen(),
    async stop(): Promise<void> {
      stop?.abort()
      await done
    },
  }
}

/** The page says how far the opponents are ahead; stored is how far the champion of the page is. A name nobody knows is left out. */
function pairsOf(championId: number, { records }: LanePage, ids: ReadonlyMap<string, number>): StoredLead[] {
  const turned = (value: number | null) => (value === null ? null : 0 - value)
  return records.flatMap(({ key, games, gold, cs, xp }) => {
    const opponentId = ids.get(key)
    return opponentId === undefined ? [] : [{ championId, opponentId, games, gold: turned(gold), cs: turned(cs), xp: turned(xp) }]
  })
}

export type LaneLoad = ReturnType<typeof createLaneLoad>
