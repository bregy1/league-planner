// Looks at the ranks of the own accounts that are played these days, between the updates. So most games lie alone between
// two looks and get LP of their own. spec: ACC-019
import { RANK_QUEUES, type QueueName } from '../core/match'
import { CLOCK_SLACK } from '../core/refresh'
import type { Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import type { Riot } from '../sources/riot'
import { logError } from './log'
import { isOwnShown } from './roster'
import type { Sync } from './sync'

const MINUTE = 60_000
/** Shorter than a game with the time before it. spec: A-407 */
export const RANK_EVERY = 15 * MINUTE
/** Who has not played for this long is only looked at by the updates. */
export const PLAYED_WITHIN = 7 * 24 * 60 * MINUTE

interface Parts {
  store: Store
  riot: Pick<Riot, 'canAsk' | 'ranks'>
  sync: Pick<Sync, 'isRunning'>
  clock: Clock
  changed(): void
}

const hasRank = (queue: QueueName) => (RANK_QUEUES as readonly QueueName[]).includes(queue)

export function createRankLook({ store, riot, sync, clock, changed }: Parts) {
  const stop = new AbortController()
  /** When an account had its turn, whatever came of it. */
  const turns = new Map<string, number>()
  /** Since when an own update is running, as far as the rounds saw it. */
  let updating: number | null = null
  let round: Promise<void> | undefined

  /** A time from the future would otherwise hold back every further look. */
  const isRecent = (at: number | null | undefined) => at != null && clock.now() - at < RANK_EVERY && at - clock.now() <= CLOCK_SLACK

  async function look(): Promise<void> {
    if (!sync.isRunning()) updating = null
    else updating ??= clock.now()
    // An update asks for the ranks itself, at its start. A long one loads matches for hours after that. spec: ACC-019.S2
    if (!riot.canAsk() || isRecent(updating)) return
    const due = (await store.allAccounts()).filter(
      (account) => isOwnShown(account) && !account.notFound && !isRecent(account.checkedAt) && !isRecent(turns.get(account.id)),
    )
    if (due.length === 0) return
    const now = clock.now()
    for (const { id } of due) turns.set(id, now)
    const played = new Set(
      (await store.games(due.map(({ id }) => id))).filter(({ queue, startedAt }) => hasRank(queue) && now - startedAt < PLAYED_WITHIN).map(({ accountId }) => accountId),
    )
    let isNew = false
    let failed = 0
    for (const { id, region, puuid } of due) {
      if (!puuid || !played.has(id)) continue
      try {
        const ranks = await riot.ranks(region, puuid, { priority: 'now', once: true, signal: stop.signal })
        failed = 0
        if (await store.saveRanks(id, ranks, clock.now())) isNew = true
      } catch (error) {
        if (!(error instanceof SourceError)) throw error
        if (error.problem === 'notFound') continue
        // It may be only this account. Twice in a row it is the key, which the update tells about. spec: ACC-019.S4
        if (error.problem !== 'unexpected' || ++failed === 2) break
      }
    }
    if (isNew) changed()
  }

  return {
    isRunning: () => round !== undefined,

    /** Nobody waits for it. */
    tick(): void {
      if (stop.signal.aborted) return
      round ??= look()
        .catch((error: unknown) => {
          if (!stop.signal.aborted) logError('app', error)
        })
        .finally(() => (round = undefined))
    },

    async stop(): Promise<void> {
      stop.abort()
      await round
    },
  }
}

export type RankLook = ReturnType<typeof createRankLook>
