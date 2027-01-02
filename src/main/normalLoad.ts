import { nextMatch, regionOfMatch, serverOf } from '../core/match'
import { regionOf, type Cluster } from '../core/regions'
import type { NormalsState } from '../core/types'
import type { AccountRow, Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { LIST_SIZE, type Riot } from '../sources/riot'
import { createLoadLog, logError, logStep } from './log'
import { loadMatch, type Sync } from './sync'
import type { TeamLoad } from './teamLoad'

const DAY = 24 * 60 * 60 * 1000
/** spec: ACC-017 — so many games of each account with one click. */
const NORMALS = 100
/** More than Riot has of anybody. spec: ACC-017.S7 */
const ALL = 100_000
/** Like in the own update: so many faults in a row mean that Riot as a whole is not working. */
const MAX_FAULTS = 4

interface Parts {
  store: Store
  riot: Riot
  sync: Pick<Sync, 'isRunning' | 'isLoadingGold' | 'idle'>
  teamLoad: Pick<TeamLoad, 'isRunning' | 'idle'>
  clock: Clock
  changed(): void
}

interface Run {
  stop: AbortController
  /** Ends a wait early, because something else may be wanted now. */
  wake: AbortController
  /** Accounts and matches that are not tried again in this run. */
  skipped: Set<string>
  faults: number
}

type Amount = { stored: number; open: number }
/** Fewer than were asked for, and Riot has more. */
const isShort = ({ normalsWanted, normalsEnd }: AccountRow, { stored, open }: Amount) => !normalsEnd && stored + open < normalsWanted
const isLeft = (account: AccountRow, amount: Amount) => amount.open > 0 || isShort(account, amount)
/** Its newest normals can be asked for: nobody did so far, or Riot has more. */
const hasMore = ({ normalsWanted, normalsEnd }: AccountRow) => normalsWanted === 0 || !normalsEnd

/** spec: ACC-017 — normal, ARAM and Arena games, for the accounts for which the player asked for them, after everything that counts. */
export function createNormalLoad({ store, riot, sync, teamLoad, clock, changed }: Parts) {
  let run: Run | undefined
  let done: Promise<void> = Promise.resolve()
  /** The accounts that are being asked for. spec: SET-028 */
  let inTurn: string[] = []
  /** The last run left something out. */
  let failed = false
  /** When the list of an account was read since the app was opened. */
  const listedAt = new Map<string, number>()
  // spec: SET-015
  const loadLog = createLoadLog('normals', 'matches')

  const isWaiting = () => sync.isRunning() || teamLoad.isRunning()
  /** With a name that Riot knows, and shown in the sidebar or in a team. */
  const loadable = (accounts: AccountRow[]) => accounts.filter(({ own, removedAt, notFound }) => !notFound && (!own || removedAt === null))
  const wanted = async () => loadable(await store.allAccounts()).filter(({ normalsWanted }) => normalsWanted > 0)
  const amountsOf = (accounts: AccountRow[]) => store.normals(accounts.map(({ id }) => id))

  /** spec: ACC-017.S3 */
  async function countedFirst(signal: AbortSignal): Promise<void> {
    const aborted = new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
    while (isWaiting()) {
      changed()
      await Promise.race([sync.isRunning() ? sync.idle() : teamLoad.idle(), aborted])
      signal.throwIfAborted()
    }
  }

  /** All waiting happens outside of the Riot client, so that nothing is sent while something that counts is loaded. */
  async function send<T>(signal: AbortSignal, request: (options: { priority: 'team'; patience: number; signal: AbortSignal }) => Promise<T>): Promise<T> {
    for (;;) {
      await countedFirst(signal)
      try {
        return await request({ priority: 'team', patience: 0, signal })
      } catch (error) {
        if (!(error instanceof SourceError) || error.problem !== 'limit') throw error
        await clock.wait((error.waitSeconds ?? 1) * 1_000, signal)
      }
    }
  }

  /** Puts those of its newest normals on the list that are missing. The queue of a match is only known when it is loaded. */
  async function list({ id, region, puuid, normalsWanted, normalsEnd }: AccountRow, signal: AbortSignal): Promise<void> {
    const { normals, others } = await store.normalIds(id)
    const ranked = new Set<string>()
    const fresh: string[] = []
    let missing = normalsWanted
    let end = false
    for (let start = 0, moreRanked = true; missing > 0 && !end; start += LIST_SIZE) {
      const page = await send(signal, (options) => riot.everyMatch(region, puuid!, start, options))
      // The same part of the ranked list has every ranked match of this page: of a team not all of them are known.
      if (moreRanked) {
        const counted = await send(signal, (options) => riot.rankedMatches(region, puuid!, start, options))
        for (const matchId of counted) ranked.add(matchId)
        moreRanked = counted.length === LIST_SIZE
      }
      const found = page.filter((matchId) => normals.has(matchId) || (!others.has(matchId) && !ranked.has(matchId)))
      fresh.push(...found.slice(0, missing).filter((matchId) => !normals.has(matchId)))
      // Listed to the end before: whatever is older than a page without anything new is known as well. spec: ACC-017.S8
      const isKnown = normalsEnd && page.every((matchId) => normals.has(matchId) || others.has(matchId) || ranked.has(matchId))
      end = (page.length < LIST_SIZE && found.length <= missing) || isKnown
      missing -= found.length
    }
    // Stopped or deleted in the meantime.
    const now = (await store.allAccounts()).find((account) => account.id === id)
    if (now?.normalsWanted !== normalsWanted) return
    await store.addJobs(id, fresh, clock.now(), 'normal')
    await store.changeAccount(id, { normalsEnd: end }, clock.now())
    listedAt.set(id, clock.now())
    logStep('normals', 'listed', { account: await store.numberOf('account', id), new: fresh.length })
  }

  /** Runs one step. False when it makes no sense to go on. */
  async function attempt(current: Run, key: string, action: () => Promise<unknown>, job?: { matchId: string; accountIds: string[] }): Promise<boolean> {
    const countTry = async (pause = 0) => {
      if (job) await store.countTry(job.matchId, job.accountIds, clock.now(), pause)
      else failed = true
    }
    try {
      await action()
      current.faults = 0
      await store.recordSuccess('riot', clock.now())
      return true
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      loadLog.fail()
      current.skipped.add(key)
      const { problem } = error
      if (problem !== 'notFound') await store.recordError('riot', clock.now(), problem)
      // Riot did answer: only this one thing is wrong.
      if (problem === 'notFound' || problem === 'unexpected') {
        await countTry()
        return true
      }
      failed = true
      if (problem === 'offline' || problem === 'rejected') return false
      // spec: A-24 — it may be Riot's fault, so a try counts only once a day.
      await countTry(DAY)
      return ++current.faults < MAX_FAULTS
    } finally {
      changed()
    }
  }

  async function work(current: Run): Promise<void> {
    const { signal } = current.stop
    const lastLoaded = new Map<string, number>()
    for (;;) {
      await countedFirst(signal)
      if (!riot.canAsk()) return
      const accounts = (await wanted()).filter(({ id, puuid }) => puuid !== null && !current.skipped.has(id))
      const amounts = await amountsOf(accounts)
      // spec: ACC-017.S5 — after each update of the account. Also when some of the listed matches were no normals.
      const isDue = (account: AccountRow) => (account.checkedAt ?? 0) > (listedAt.get(account.id) ?? 0) || isShort(account, amounts.get(account.id)!)
      const account = accounts.find(isDue)
      if (account) {
        inTurn = [account.id]
        if (loadLog.begin({ accounts: accounts.length })) changed()
        if (!(await attempt(current, account.id, () => list(account, signal)))) return
        continue
      }
      const open = (await store.openNormals(accounts.map(({ id }) => id))).filter(({ matchId }) => !current.skipped.has(matchId))
      const matchId = nextMatch([...new Set(open.map((job) => job.matchId))], lastLoaded)
      if (matchId === undefined) return
      const wantedBy = accounts.filter(({ id }) => open.some((job) => job.matchId === matchId && job.accountId === id))
      const { cluster } = regionOf(regionOfMatch(matchId, wantedBy[0]!.region))
      const wait = riot.turnIn(cluster, 'team')
      if (wait > 0) {
        // Afterwards everything is looked at again: it may have been stopped, or there is a newer one.
        current.wake = new AbortController()
        await clock.wait(wait, AbortSignal.any([signal, current.wake.signal])).catch(() => {})
        signal.throwIfAborted()
        continue
      }
      inTurn = wantedBy.map(({ id }) => id)
      if (loadLog.begin({ accounts: accounts.length })) changed()
      const job = { matchId, accountIds: wantedBy.map(({ id }) => id) }
      const goOn = await attempt(
        current,
        matchId,
        async () => {
          const ask = (region: AccountRow['region']) => send(signal, (options) => riot.match(region, matchId, options))
          lastLoaded.set(serverOf(matchId), await loadMatch(store, matchId, wantedBy, ask, clock))
          loadLog.count()
        },
        job,
      )
      if (!goOn) return
    }
  }

  function start(): void {
    if (run) {
      run.skipped.clear()
      run.wake.abort()
      return
    }
    failed = false
    const current: Run = { stop: new AbortController(), wake: new AbortController(), skipped: new Set(), faults: 0 }
    run = current
    done = work(current)
      .catch((error: unknown) => {
        if (current.stop.signal.aborted) return
        failed = true
        logError('normals', error)
      })
      .finally(() => {
        const { aborted } = current.stop.signal
        loadLog.end(aborted ? 'stopped' : failed ? 'gaveUp' : 'done')
        run = undefined
        if (!aborted) changed()
      })
  }

  return {
    /** Goes on with what is left, and looks for new normals of the accounts that were updated. */
    start,

    /** The player asks for the newest normals of these accounts, for more or all of them, or tries again. spec: ACC-017.S1, ACC-017.S4, ACC-017.S7 */
    async load(accounts: AccountRow[], all = false): Promise<void> {
      const amounts = await amountsOf(accounts)
      for (const account of loadable(accounts)) {
        const amount = amounts.get(account.id)!
        if (all ? account.normalsWanted === ALL || !hasMore(account) : isLeft(account, amount) || !hasMore(account)) continue
        const normalsWanted = all ? ALL : account.normalsWanted === 0 ? NORMALS : Math.max(account.normalsWanted, amount.stored) + NORMALS
        await store.changeAccount(account.id, { normalsWanted, normalsEnd: false }, clock.now())
      }
      start()
      changed()
    },

    /** spec: ACC-017.S2 — what is stored stays, and nothing more is loaded for these accounts. */
    async cancel(accounts: AccountRow[]): Promise<void> {
      const amounts = await amountsOf(accounts)
      for (const account of accounts) if (isLeft(account, amounts.get(account.id)!)) await store.stopNormals(account.id, clock.now())
      run?.wake.abort()
      changed()
    },

    async state(all: AccountRow[]): Promise<NormalsState> {
      const accounts = loadable(all)
      const amounts = await amountsOf(accounts)
      const asked = accounts.some(({ normalsWanted }) => normalsWanted > 0)
      const left = accounts.some((account) => isLeft(account, amounts.get(account.id)!))
      const hasKey = riot.canAsk()
      const listing = accounts.some((account) => account.normalsWanted === ALL && !account.normalsEnd)
      const expectedOf = (account: AccountRow) => {
        const { stored, open } = amounts.get(account.id)!
        return isShort(account, { stored, open }) && account.normalsWanted < ALL ? account.normalsWanted : stored + open
      }
      const sum = (of: (account: AccountRow) => number) => accounts.reduce((all, account) => all + of(account), 0)
      /** How long so many games of each account take. Servers of different parts of the world are asked at the same time. */
      const time = (of: (account: AccountRow) => number) => {
        const games = new Map<Cluster, number>()
        for (const account of accounts) {
          const { cluster } = regionOf(account.region)
          games.set(cluster, (games.get(cluster) ?? 0) + of(account))
        }
        return Math.max(0, ...[...games].map(([cluster, n]) => riot.timeFor(cluster, n, 'team')))
      }
      const loading = left && hasKey && (run !== undefined || (isWaiting() && !failed))
      // The gold of the ranked games may use more of Riot's limits (A-25), so nobody knows how long it takes beside it.
      const waiting = loading && (isWaiting() || sync.isLoadingGold())
      const next = (account: AccountRow) => (hasMore(account) ? NORMALS : 0)
      return {
        state: !asked ? 'offer' : loading ? 'loading' : left ? 'failed' : 'done',
        waiting,
        hasKey,
        loaded: sum(({ id }) => amounts.get(id)!.stored),
        expected: sum(expectedOf),
        listing: loading && listing,
        doneAt: loading && !waiting && !listing ? clock.now() + time((account) => expectedOf(account) - amounts.get(account.id)!.stored) : null,
        next: sum(next) > 0 ? { games: sum(next), ms: time(next) } : null,
      }
    },

    isRunning: () => run !== undefined,
    /** Whose games are being loaded. None while it waits for what counts. spec: SET-028 */
    fetching: () => (loadLog.isOpen() && !isWaiting() ? inTurn : []),
    /** Resolves when none are being loaded. */
    idle: () => done,
    async stop(): Promise<void> {
      run?.stop.abort()
      await done
    },
  }
}

export type NormalLoad = ReturnType<typeof createNormalLoad>
