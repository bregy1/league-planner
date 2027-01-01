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
  sync: Pick<Sync, 'state'>
  clock: Clock
  changed(): void
}

const hasRank = (queue: QueueName) => (RANK_QUEUES as readonly QueueName[]).includes(queue)

export function createRankLook({ store, riot, sync, clock, changed }: Parts) {
  const stop = new AbortController()
  /** When an account had its turn, whatever came of it. */
  const turns = new Map<string, number>()
  let round: Promise<void> | undefined

  /** A time from the future would otherwise hold back every further look. */
  const isRecent = (at: number | null | undefined) => at != null && clock.now() - at < RANK_EVERY && at - clock.now() <= CLOCK_SLACK

  async function look(): Promise<void> {
    // An update asks for the ranks itself. spec: ACC-019.S2
    if (!riot.canAsk() || (await sync.state()).running) return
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
    for (const { id, region, puuid } of due) {
      if (!puuid || !played.has(id)) continue
      try {
        const ranks = await riot.ranks(region, puuid, { priority: 'team', once: true, signal: stop.signal })
        if (await store.saveRanks(id, ranks, clock.now())) isNew = true
      } catch (error) {
        if (!(error instanceof SourceError)) throw error
        // Only this account. Everything else would be the same for the next one: a refused key is "unexpected" here, and
        // the update is what says so. spec: ACC-019.S4
        if (error.problem !== 'notFound') break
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
