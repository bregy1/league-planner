import { settledAt, type PastState } from '../core/seen'
import type { Problem } from '../core/types'
import type { AccountRow, Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import type { Opgg } from '../sources/opgg'
import { silentSources } from './counterLoad'
import { logError } from './log'

const DAY = 24 * 60 * 60 * 1000
/** spec: STAT-030.S2 */
const OLD = 30 * DAY

interface Parts {
  store: Store
  opgg: Opgg
  clock: Clock
  changed(): void
}

/** The last question got no answer that could be used. */
const hasFailed = ({ pastAskedAt, pastLoadedAt }: AccountRow) => pastAskedAt !== null && (pastLoadedAt === null || pastLoadedAt < pastAskedAt)

/** spec: STAT-030 — the past ranks of the accounts whose profile was opened, one after the other in the background. */
export function createPastLoad({ store, opgg, clock, changed }: Parts) {
  const stop = new AbortController()
  /** The first one is being asked for. */
  const waiting: { id: string; again: boolean }[] = []
  /** What went wrong since the app was opened, by account. */
  const problems = new Map<string, Problem>()
  let done: Promise<void> = Promise.resolve()

  const accountOf = async (id: string) => (await store.allAccounts()).find((account) => account.id === id)

  /** spec: STAT-030.S8 */
  const isResting = async () => (await silentSources(store, clock)).has('opgg')

  /** After a failure not before the next day, and never while OP.GG refuses, whoever asks. */
  async function isDue(account: AccountRow, again = false): Promise<boolean> {
    if (await isResting()) return false
    const { pastAskedAt } = account
    if (again || pastAskedAt === null) return true
    const now = clock.now()
    // spec: STAT-030.S9
    if (pastAskedAt < settledAt(now) && now >= settledAt(now)) return true
    return now - pastAskedAt >= (hasFailed(account) ? DAY : OLD)
  }

  async function ask({ id, again }: { id: string; again: boolean }): Promise<void> {
    const account = await accountOf(id)
    // Riot does not know this name any more, so it may be that of somebody else.
    if (!account || account.notFound) return
    if (!(await isDue(account, again))) return
    const askedAt = clock.now()
    // Counts from now on, even if the app is closed before the answer is there.
    await store.changeAccount(id, { pastAskedAt: askedAt }, askedAt)
    try {
      const ranks = await opgg.pastRanks(account, { signal: stop.signal })
      await store.savePastRanks(id, ranks, clock.now())
      problems.delete(id)
      await store.recordSuccess('opgg', clock.now())
    } catch (error) {
      stop.signal.throwIfAborted()
      if (!(error instanceof SourceError)) throw error
      const { problem, sent } = error
      if (problem === 'notFound') {
        // An answer too: OP.GG does not know this player. What it said before stays.
        if (account.pastLoadedAt === null) {
          await store.savePastRanks(id, [], clock.now())
          problems.delete(id)
        } else problems.set(id, problem)
        await store.recordSuccess('opgg', clock.now())
        return
      }
      problems.set(id, problem)
      // Nothing left this PC, so this was no question.
      if (!sent) await store.changeAccount(id, { pastAskedAt: account.pastAskedAt }, clock.now())
      await store.recordError('opgg', clock.now(), problem)
    }
  }

  async function work(): Promise<void> {
    for (let next = waiting[0]; next && !stop.signal.aborted; next = waiting[0]) {
      await ask(next).catch((error: unknown) => {
        if (stop.signal.aborted) return
        problems.set(next.id, 'unexpected')
        logError('pastRanks', error)
      })
      waiting.shift()
      if (!stop.signal.aborted) changed()
    }
  }

  return {
    /** A profile shows this account. `again`: the player asks for it after a failure. */
    async open(id: string, again: boolean): Promise<void> {
      const account = await accountOf(id)
      if (!account || account.notFound || stop.signal.aborted || waiting.some((each) => each.id === id)) return
      if (!(await isDue(account, again))) return
      // Somebody may have asked for the same one during these looks.
      if (waiting.some((each) => each.id === id)) return
      waiting.push({ id, again })
      if (waiting.length === 1) done = work()
      // So that the status bar says it at once. spec: SET-028.S3
      if (again || waiting.length === 1) changed()
    },

    async stateOf(account: AccountRow): Promise<PastState> {
      const { id, pastLoadedAt: loadedAt } = account
      const state = (): PastState['state'] => {
        if (waiting.some((each) => each.id === id)) return 'asking'
        if (problems.get(id) === 'unexpected') return 'unreadable'
        return problems.has(id) || hasFailed(account) ? 'failed' : 'known'
      }
      const now = state()
      const isOpen = now === 'failed' || (now === 'known' && loadedAt === null)
      if (isOpen && (await isResting())) return { state: 'resting', loadedAt }
      // Never asked: the page is just about to do it.
      if (now === 'known' && loadedAt === null) return { state: (await isDue(account)) ? 'asking' : 'failed', loadedAt }
      return { state: now, loadedAt }
    },

    isRunning: () => waiting.length > 0,
    async stop(): Promise<void> {
      stop.abort()
      await done
    },
  }
}

export type PastLoad = ReturnType<typeof createPastLoad>
