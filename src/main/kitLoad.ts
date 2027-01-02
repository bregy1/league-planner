import { newestKits, type DatedKit } from '../core/kits'
import { patchName } from '../core/rules'
import type { Problem } from '../core/types'
import type { Store } from '../data/store'
import type { CommunityDragon } from '../sources/communityDragon'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import type { CounterLoad } from './counterLoad'
import { createLoadLog, logError } from './log'
import type { Sync } from './sync'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const PAUSE = 1_000
/** After so many failures in a row, it is the source and not one champion. */
const MAX_FAULTS = 3
/** For how long the source is left alone after it said no, or something else than expected. */
const REST: Partial<Record<Problem, number>> = { rejected: DAY, limit: DAY, unexpected: HOUR }

interface Parts {
  store: Store
  communityDragon: CommunityDragon
  sync: Pick<Sync, 'isRunning' | 'idle'>
  counterLoad: Pick<CounterLoad, 'isRunning' | 'idle'>
  clock: Clock
  /** What comes with the app, and need not be asked for. */
  shipped: DatedKit[]
  changed(): void
}

/**
 * spec: SCOUT-062.S3 — asks once for each patch what every champion can do. It gives way to the own matches and to the
 * matchups, but not to the teams, which can load for hours and only from Riot.
 */
export function createKitLoad({ store, communityDragon, sync, counterLoad, clock, shipped, changed }: Parts) {
  let stop: AbortController | undefined
  let done: Promise<void> = Promise.resolve()
  let lastSentAt = -PAUSE
  /** When the source had nothing to say about a champion, such as one that is quite new. */
  const missedAt = new Map<number, number>()
  /** Those at which a look broke off. The next one asks for them last: when all others are there, it was about them after all. */
  const doubtful = new Set<number>()
  // spec: SET-015
  const loadLog = createLoadLog('kits', 'champions')
  let gaveUp = false

  async function turn(signal: AbortSignal): Promise<void> {
    while (sync.isRunning() || counterLoad.isRunning()) {
      await sync.idle()
      await counterLoad.idle()
      signal.throwIfAborted()
    }
    const pause = lastSentAt + PAUSE - clock.now()
    if (pause > 0) await clock.wait(Math.min(pause, PAUSE), signal)
    lastSentAt = clock.now()
  }

  async function work(signal: AbortSignal): Promise<void> {
    const sources = await store.sources()
    const version = sources.find(({ source }) => source === 'dataDragon')?.version
    const { lastError, lastErrorAt, version: complete } = sources.find(({ source }) => source === 'communityDragon')!
    if (!version || (lastError !== null && clock.now() - lastErrorAt! < (REST[lastError] ?? 0))) return
    const patch = patchName(version)
    const answered = await store.kits()
    const stored = new Map(newestKits(answered, shipped).map((kit) => [kit.championId, kit.patch]))
    // Stored by a version that did not ask for the kind of damage, and newer than the list of the app.
    const unasked = new Set(newestKits(answered, shipped).filter((kit) => kit.damageKind === null).map((kit) => kit.championId))
    const isDue = (id: number) => (stored.get(id) !== patch || unasked.has(id)) && clock.now() - (missedAt.get(id) ?? -DAY) >= DAY
    const listed = await store.championList()
    const due = listed.filter(({ id }) => isDue(id)).toSorted((a, b) => Number(doubtful.has(a.id)) - Number(doubtful.has(b.id)))
    // Nothing was asked for as long as the list of the app is enough.
    if (listed.length === 0 || (due.length === 0 && (complete === patch || !answered.some((kit) => kit.patch === patch)))) return
    if (due.length > 0 && loadLog.begin({ champions: due.length })) changed()
    const failed: number[] = []
    let isAnswering = false
    // Only doubtful ones are left: whether the source answers at all shows one that is known. An answer from before says nothing about now.
    const proof = due.length > 0 && due.every(({ id }) => doubtful.has(id)) ? listed.find(({ id }) => stored.get(id) === patch) : undefined
    for (const { id } of proof ? [proof, ...due] : due) {
      await turn(signal)
      try {
        const kit = await communityDragon.kit(id, { signal })
        await store.saveKit(kit, patch, clock.now())
        loadLog.count()
        failed.length = 0
        doubtful.delete(id)
        // The status bar says at once that the source works. Without the patch: that stands for a complete look.
        if (!isAnswering) {
          isAnswering = true
          await store.recordSuccess('communityDragon', clock.now())
          changed()
        }
      } catch (error) {
        signal.throwIfAborted()
        if (!(error instanceof SourceError)) throw error
        const { problem } = error
        loadLog.fail()
        failed.push(id)
        // One answer that is missing or cannot be read says nothing about the others.
        const isOne = problem === 'notFound' || problem === 'unexpected'
        if (isOne) missedAt.set(id, clock.now())
        if (isOne && id !== proof?.id && (failed.length < MAX_FAULTS || (doubtful.has(id) && isAnswering))) continue
        // So these answers were not about their champions.
        missedAt.clear()
        if (isOne) for (const each of failed) if (each !== proof?.id) doubtful.add(each)
        await store.recordError('communityDragon', clock.now(), isOne ? 'unexpected' : problem)
        gaveUp = true
        return changed()
      }
    }
    // The patch only now, because with half of the champions too much would seem to be missing in a team.
    await store.recordSuccess('communityDragon', clock.now(), patch)
    changed()
  }

  return {
    /** Looks for what is due. */
    start(): void {
      if (stop) return
      const current = (stop = new AbortController())
      gaveUp = false
      done = work(current.signal)
        .catch((error: unknown) => {
          gaveUp = true
          if (!current.signal.aborted) logError('communityDragon', error)
        })
        .finally(() => {
          loadLog.end(current.signal.aborted ? 'stopped' : gaveUp ? 'gaveUp' : 'done')
          stop = undefined
        })
    },
    isRunning: () => stop !== undefined,
    /** spec: SET-028.S3 */
    isFetching: () => loadLog.isOpen(),
    async stop(): Promise<void> {
      stop?.abort()
      await done
    },
  }
}

export type KitLoad = ReturnType<typeof createKitLoad>
