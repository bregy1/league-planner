import { findPlayer, nextMatch, oldestMatch, regionOfMatch, serverOf, type Match } from '../core/match'
import { ERROR_PAUSE, FRESH_FOR, isLookDue, isPaused, pauseFor, RETRY_AFTER, WITH_THE_OTHERS, type Pause } from '../core/refresh'
import { regionOf, type Cluster, type RegionId } from '../core/regions'
import type { Problem, SyncState } from '../core/types'
import type { AccountRow, CourseRow, Link, Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { LIST_SIZE, readCourse, readMatch, type Riot } from '../sources/riot'
import { untilReady, type Ready } from './exchange'
import { createLoadLog, logError, logStep } from './log'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
/** After so many requests in a row without an answer, the last ones for matches far apart, Riot as a whole is not working. */
const MAX_FAULTS = 4

/** Something to ask Riot for: a match, or afterwards its course for the gold at 15 minutes (ACC-014). */
interface Job {
  kind: 'match' | 'course'
  matchId: string
  accountId: string
  tries: number
}
const keyOf = ({ kind, matchId }: Job) => `${kind} ${matchId}`

interface Run {
  stop: AbortController
  /** Ends a wait early, because there is something more urgent to do. */
  wake: AbortController
  /** Accounts that need no further look in this update. */
  checked: Set<string>
  /** Those of them that were not due. The button looks at them all the same. */
  skipped: Set<string>
  /** Jobs that are not tried again in this update. */
  tried: Set<string>
  /** spec: ACC-009.S4 — the player asked for this update: the tournament games are listed whenever they were listed last. */
  asked: boolean
  /** Everybody was put on the list of those the player asked for. */
  noted: boolean
  /**
   * spec: ACC-008.S2 — an automatic update that an old look started takes the others along that are not quite due.
   * Not decided yet when undefined.
   */
  together: boolean | undefined
  /** Only courses are left. For the player the update is finished. */
  finished: boolean
  /** Riot did not answer, so the update ended early. */
  gaveUp: boolean
  /** Riot has answered something that nobody was told of yet. */
  answered: boolean
  done: Promise<void>
}

interface Parts {
  store: Store
  riot: Riot
  clock: Clock
  changed(): void
  /** Called when all matches are loaded, or as far as it is possible now. */
  finished?(): void
  /** Before Riot is asked: what the others have already is taken first. spec: TEAM-004.S2 */
  ready?: Ready
  /** Something came from Riot that the others do not have. spec: TEAM-011 */
  loaded?(): void
}

export function linksTo(match: Match, accounts: AccountRow[]): Link[] {
  return accounts.flatMap((account) => {
    const player = findPlayer(match, account)
    return player ? [{ accountId: account.id, number: player.number }] : []
  })
}

/**
 * Asks for a match unless it is stored already, and links it to the accounts in it. Returns when it was played.
 * `ask` gets the region where it is.
 */
export async function loadMatch(store: Store, matchId: string, wantedBy: AccountRow[], ask: (region: RegionId) => Promise<string>, clock: Clock): Promise<number> {
  /** Whether everybody who asked for it was found. */
  const complete = (links: Link[]) => wantedBy.every(({ id }) => links.some((link) => link.accountId === id))
  const stored = await store.rawMatch(matchId)
  if (stored !== null) {
    const match = readMatch(stored)
    // Everybody in it, as for a new one: a team may have stored it, and a removed own account may have played in it.
    const links = linksTo(match, await store.allAccounts())
    if (complete(links)) {
      await store.linkMatch(matchId, links, clock.now())
      return match.startedAt
    }
  }
  const answer = await ask(regionOfMatch(matchId, wantedBy[0]!.region))
  const match = readMatch(answer)
  // Accounts of teams as well, so that their matches are not asked for again.
  const links = linksTo(match, await store.allAccounts())
  if (match.id !== matchId || !complete(links)) throw new SourceError('unexpected')
  await store.saveMatch(match, answer, links, clock.now())
  return match.startedAt
}

/** When an account was looked at the last time. One that Riot does not find has only the time of the question. */
const lookedAt = ({ notFound, checkedAt, nameCheckedAt }: AccountRow) => (notFound ? nameCheckedAt : checkedAt)

/** spec: ACC-008 to ACC-014 — the update queue. One request at a time, so the newest match always comes first. */
export function createSync({ store, riot, clock, changed, finished, ready, loaded }: Parts) {
  let run: Run | undefined
  let failed = false
  /** spec: SET-024.S2 — no further match is begun. */
  let held = false
  /** Accounts that are to be looked at whatever their age: asked for, added, or a look that did not work. */
  const owed = new Set<string>()
  /** Accounts whose look did not work: how long it is not tried again by itself. */
  const rested = new Map<string, Pause>()
  /** spec: ACC-008.S8 — when an update that did not get through is tried again. */
  let retryAt: Pause | null = null
  /** What was already tried again soon after a server error, until it works. */
  const retried = new Set<string>()
  const isFirstTry = (key: string) => !retried.has(key) && !!retried.add(key)
  /** spec: ACC-008, A-342 — an own account without Riot's player ID was never looked at, as after a new key. */
  const isDue = (account: AccountRow) =>
    (account.puuid === null && !account.notFound) || isLookDue(lookedAt(account), { regularly: true, followedUntil: null }, clock.now())
  // spec: SET-015
  const matchesLog = createLoadLog('update', 'matches')
  const goldLog = createLoadLog('gold', 'courses')
  const numberOfAccount = (id: string) => store.numberOf('account', id)

  const shownAccounts = async () => (await store.accounts()).filter((account) => account.removedAt === null)
  const startListeners = new Set<() => void>()
  let waitingForIdle: (() => void)[] = []
  /** Whether matches of own accounts are being loaded. The gold afterwards does not count. */
  const isRunning = () => run !== undefined && !run.finished
  const nowRunning = () => startListeners.forEach((listener) => listener())
  const nowIdle = () => waitingForIdle.splice(0).forEach((resolve) => resolve())
  const recordError = (problem: Problem) => store.recordError('riot', clock.now(), problem)

  /** Makes sure that Riot's player ID and the name are current. Returns null when Riot does not know the account. */
  async function identify(account: AccountRow, signal: AbortSignal): Promise<string | null> {
    const { id, region, name, tag, puuid, nameCheckedAt } = account
    // spec: A-26
    if (puuid && nameCheckedAt !== null && clock.now() - nameCheckedAt < DAY) return puuid
    let found
    try {
      found = puuid ? await riot.accountOf(region, puuid, { signal }).catch(unknown) : undefined
      // spec: SET-004
      found ??= await riot.findAccount(region, name, tag, { signal })
    } catch (error) {
      if (!(error instanceof SourceError) || error.problem !== 'notFound') throw error
      await store.changeAccount(id, { puuid: null, notFound: true, nameCheckedAt: clock.now() }, clock.now())
      logStep('update', 'notFound', { account: await numberOfAccount(id) })
      return null
    }
    await store.changeAccount(id, { ...found, nameCheckedAt: clock.now(), notFound: false }, clock.now())
    return found.puuid
  }

  /** Riot does not know a player ID that belongs to another key. */
  function unknown(error: unknown): undefined {
    if (!(error instanceof SourceError) || error.problem !== 'notFound') throw error
  }

  /** Puts the matches that are not stored yet on the list, and fetches the ranks. */
  async function check(account: AccountRow, signal: AbortSignal): Promise<void> {
    const puuid = await identify(account, signal)
    if (puuid === null) return
    const options = { signal }

    const known = await store.knownMatches(account.id)
    const fresh = new Set<string>()
    for (let start = 0; ; start += LIST_SIZE) {
      const page = await riot.rankedMatches(account.region, puuid, start, options).catch(unknown)
      if (!page) {
        // Not even known a moment ago: only then is it an unknown answer.
        if (account.puuid === null) throw new SourceError('unexpected')
        await store.changeAccount(account.id, { puuid: null }, clock.now())
        return check({ ...account, puuid: null }, signal)
      }
      for (const id of page) if (!known.has(id)) fresh.add(id)
      // The list is stored in one step, so everything older than a listed match is known as well. A match further up
      // may be known only because another own account played in it.
      // What came from the others may begin later, and then the list goes on to its end.
      const isComplete = account.checkedAt !== null && account.listedFrom === null
      if (page.length < LIST_SIZE || (isComplete && known.has(page.at(-1)!))) break
    }
    await store.addJobs(account.id, [...fresh], clock.now())
    await store.changeAccount(account.id, { checkedAt: clock.now(), listedFrom: null }, clock.now())
    logStep('update', 'listed', { account: await numberOfAccount(account.id), new: fresh.size })
    changed()

    await store.saveRanks(account.id, await riot.ranks(account.region, puuid, options), clock.now())
  }

  /**
   * spec: ACC-009.S4 — the games with a tournament code, which the list of ranked matches does not have. They are rare, so
   * the list is asked once a day, whatever Riot answers, and when the player asks for an update.
   */
  async function listTournaments(accountId: string, asked: boolean, signal: AbortSignal): Promise<boolean> {
    const account = (await shownAccounts()).find(({ id }) => id === accountId)
    if (!account?.puuid || (!asked && account.sideListedAt !== null && clock.now() - account.sideListedAt < DAY)) return false
    await store.changeAccount(accountId, { sideListedAt: clock.now() }, clock.now())
    const known = await store.knownMatches(accountId)
    const fresh: string[] = []
    for (let start = 0; ; start += LIST_SIZE) {
      const page = await riot.tournamentList(account.region, account.puuid, start, { signal })
      fresh.push(...page.filter((id) => !known.has(id)))
      if (page.length < LIST_SIZE || (account.sideListedAt !== null && known.has(page.at(-1)!))) break
    }
    await store.addJobs(accountId, fresh, clock.now(), 'tournament')
    if (fresh.length > 0) logStep('update', 'listed', { account: await numberOfAccount(accountId), new: fresh.length })
    return true
  }

  /** spec: POOL-009 — at most once an hour, whatever Riot answers. */
  async function loadMastery(accountId: string, signal: AbortSignal): Promise<boolean> {
    const account = (await shownAccounts()).find(({ id }) => id === accountId)
    if (!account?.puuid || (account.masteryAt !== null && clock.now() - account.masteryAt < HOUR)) return false
    await store.changeAccount(accountId, { masteryAt: clock.now() }, clock.now())
    await store.saveMastery(accountId, await riot.mastery(account.region, account.puuid, { once: true, signal }), clock.now())
    return true
  }

  async function loadCourse(region: RegionId, matchId: string, signal: AbortSignal): Promise<void> {
    const { matchId: id, ...course } = readCourse(await riot.course(region, matchId, { signal }))
    if (id !== matchId) throw new SourceError('unexpected')
    await store.saveCourse(matchId, course, clock.now())
  }

  async function countTry({ kind, matchId }: Job, pause = 0): Promise<void> {
    if (kind === 'course') return store.countCourseTry(matchId, clock.now(), pause)
    // spec: SCOUT-006.S7 — tries of the own update count for own accounts only.
    await store.countTry(matchId, (await store.accounts()).map(({ id }) => id), clock.now(), pause)
  }

  /** spec: ACC-014 — what is still open: matches first, and only when there are none, their courses. */
  async function openJobs(accounts: AccountRow[], tried: Set<string>): Promise<Job[]> {
    // An account that Riot does not find now could not be recognised in its matches (SET-004.S2).
    const found = accounts.filter(({ puuid }) => puuid !== null)
    const open = (jobs: Omit<Job, 'kind'>[], kind: Job['kind']) =>
      jobs.map((job): Job => ({ ...job, kind })).filter((job) => !tried.has(keyOf(job)))
    const matches = open(await store.openMatches(found.map(({ id }) => id)), 'match')
    if (matches.length > 0) return matches
    const courses = await store.courses(accounts.map(({ id }) => id))
    return open(courses.filter(({ state }) => state === 'open'), 'course')
  }

  function tell(current: Run): void {
    if (!current.answered) return
    current.answered = false
    loaded?.()
  }

  async function work(current: Run): Promise<void> {
    const { checked, tried } = current
    const { signal } = current.stop
    const lastLoaded = new Map<string, number>()
    /** Requests in a row that Riot did not answer. For a job it is not clear yet whose fault it was. */
    let faults: (Job | undefined)[] = []
    /** What Riot has delivered in this update. */
    const delivered = new Set<Job['kind']>()

    /**
     * spec: ACC-012 — false when it makes no sense to go on. What is done `aside` never ends the update: if Riot
     * really is out of reach, the next request shows it (POOL-009.S3).
     */
    async function attempt(action: () => Promise<unknown>, job?: Job, aside = false, look?: string): Promise<boolean> {
      try {
        // Nothing was asked for, so there is nothing to record.
        if ((await action()) === false) return true
      } catch (error) {
        if (!(error instanceof SourceError)) throw error
        ;(job?.kind === 'course' ? goldLog : matchesLog).fail()
        if (error.problem === 'notFound' || error.problem === 'unexpected') {
          // Riot did answer: only this one thing is wrong.
          if (error.problem === 'unexpected') await recordError(error.problem)
          if (job) await countTry(job)
          if (look) rested.set(look, pauseFor(clock.now(), FRESH_FOR))
          changed()
          return true
        }
        await recordError(error.problem)
        changed()
        if (aside) return true
        // spec: ACC-008.S8 — without a connection it is tried again soon, after an error of Riot's server once.
        const soon = error.problem === 'offline' || (look !== undefined && error.problem !== 'rejected' && isFirstTry(look))
        if (soon) retryAt = pauseFor(clock.now(), RETRY_AFTER)
        if (look) rested.set(look, pauseFor(clock.now(), soon ? RETRY_AFTER : FRESH_FOR))
        if (error.problem === 'offline' || error.problem === 'rejected') {
          faults = []
          current.gaveUp = true
          return false
        }
        faults.push(job)
        current.gaveUp = faults.length >= MAX_FAULTS
        // Also those that it did not get to wait, or it would start again at once.
        if (current.gaveUp) retryAt = pauseFor(clock.now(), isFirstTry('riot') ? RETRY_AFTER : FRESH_FOR)
        return !current.gaveUp
      }
      current.answered = true
      // spec: A-24 — Riot works, so the jobs before this one failed by themselves.
      retried.delete('riot')
      if (look) retried.delete(look)
      if (job) delivered.add(job.kind)
      if (job) (job.kind === 'match' ? matchesLog : goldLog).count()
      await countFaults()
      await store.recordSuccess('riot', clock.now())
      changed()
      return true
    }

    /** spec: A-24 — if Riot delivered nothing of this kind, it may be Riot's fault. Then a try counts only once a day. */
    async function countFaults(): Promise<void> {
      for (const job of faults) if (job) await countTry(job, delivered.has(job.kind) ? 0 : DAY)
      faults = []
    }

    for (;;) {
      signal.throwIfAborted()
      // What is left stays on the list.
      if (held) return countFaults()
      await untilReady(ready, signal)
      const accounts = await shownAccounts()
      // Noted before the first one, so that those an update does not get to are looked at next time.
      if (current.asked && !current.noted) {
        for (const { id } of accounts) if (!checked.has(id)) owed.add(id)
        current.noted = true
      }
      const account = accounts.find(({ id }) => !checked.has(id))
      if (account) {
        checked.add(account.id)
        // spec: ACC-008.S5, ACC-008.S7 — what was looked at a short while ago is left alone.
        current.together ??= accounts.some(isDue)
        const at = lookedAt(account)
        const isAlong = current.together && !account.notFound && at !== null && clock.now() - at > WITH_THE_OTHERS
        if (!owed.has(account.id) && !isDue(account) && !isAlong) {
          current.skipped.add(account.id)
          continue
        }
        owed.add(account.id)
        if (matchesLog.begin({ accounts: accounts.length })) changed()
        let done = false
        if (!(await attempt(() => check(account, signal).then(() => void (done = true)), undefined, false, account.id))) return countFaults()
        if (done) {
          owed.delete(account.id)
          rested.delete(account.id)
          // Before the matches, so that the newest come first whatever their queue.
          await attempt(() => listTournaments(account.id, current.asked, signal), undefined, true)
          // Before the matches, so that it does not wait for a long load. It uses the limits of another server.
          await attempt(() => loadMastery(account.id, signal), undefined, true)
        }
        continue
      }
      const open = await openJobs(accounts, tried)
      const kind = open[0]?.kind
      if (kind !== undefined && current.finished !== (kind === 'course')) {
        current.finished = kind === 'course'
        changed()
        if (current.finished) {
          matchesLog.end()
          nowIdle()
          tell(current)
          finished?.()
        }
      }
      if (kind === 'match') matchesLog.begin({ accounts: accounts.length })
      if (kind === 'course') goldLog.begin({ courses: open.length })
      // What failed before comes last, so that it cannot keep the others from being loaded.
      const least = Math.min(...open.map(({ tries }) => tries))
      const ids = [...new Set(open.filter(({ tries }) => tries === least).map((job) => job.matchId))]
      const probing = faults.length >= MAX_FAULTS / 2
      // Courses are sorted already: their matches are stored, so it is known when they were played.
      const [newest, oldest] = kind === 'course' ? [ids[0], ids.at(-1)] : [nextMatch(ids, lastLoaded), oldestMatch(ids)]
      const matchId = probing ? oldest : newest
      const job = open.find((each) => each.matchId === matchId)
      if (!job || matchId === undefined) return countFaults()
      const wantedBy = accounts.filter(({ id }) => open.some((each) => each.matchId === matchId && each.accountId === id))
      const region = regionOfMatch(matchId, wantedBy[0]!.region)
      const wait = riot.turnIn(regionOf(region).cluster, job.kind)
      if (wait > 0) {
        // Afterwards everything is looked at again: a newer match or a new account may have come in.
        current.wake = new AbortController()
        await clock.wait(wait, AbortSignal.any([signal, current.wake.signal])).catch(() => {})
        continue
      }
      tried.add(keyOf(job))
      const goOn = await attempt(async () => {
        if (kind === 'course') return loadCourse(region, matchId, signal)
        const startedAt = await loadMatch(store, matchId, wantedBy, (server) => riot.match(server, matchId, { signal }), clock)
        if (!probing) lastLoaded.set(serverOf(matchId), startedAt)
      }, job)
      if (!goOn) return countFaults()
    }
  }

  return {
    /** spec: SCOUT-006.S1 */
    isRunning,
    /** Riot is being asked for matches or for their gold. spec: SET-028 */
    isFetching: () => matchesLog.isOpen() || goldLog.isOpen(),
    /** Only the gold of matches that are stored is left. */
    isLoadingGold: () => run !== undefined && run.finished,
    /** Resolves when no own matches are being loaded, at once if that is so now. */
    idle: (): Promise<void> => (isRunning() ? new Promise((resolve) => waitingForIdle.push(resolve)) : Promise.resolve()),
    /** Resolves when nothing at all is being loaded here, the gold included. */
    settled: (): Promise<void> => run?.done ?? Promise.resolve(),
    /** Calls the listener whenever an own update starts to load, before its first request. Returns how to stop that. */
    onStart(listener: () => void): () => void {
      startListeners.add(listener)
      return () => void startListeners.delete(listener)
    },

    /**
     * spec: ACC-008.S1, ACC-008.S8 — whether an update is to be started by itself now: an own account was looked at too
     * long ago, or the last update did not get through.
     */
    async wantsRun(): Promise<boolean> {
      if (held || !riot.canAsk() || isRunning()) return false
      if (retryAt !== null) return !isPaused(retryAt, clock.now())
      return (await shownAccounts()).some((account) => isDue(account) && !isPaused(rested.get(account.id), clock.now()))
    },

    /**
     * spec: ACC-008.S3, SET-003 — does nothing while the key is rejected. Looks at what is due and goes on with what is
     * left to load; with `asked` it looks at every account. A running update goes on; it only looks at `accountId` next,
     * which was added or changed, and at those it left alone when the player asks. While only courses are left, it looks
     * for new matches again (ACC-014.S5).
     */
    start(accountId?: string, { asked = false } = {}): void {
      if (held || !riot.canAsk()) return
      if (accountId !== undefined) owed.add(accountId)
      if (run) {
        if (accountId !== undefined) run.checked.delete(accountId)
        else if (!run.finished) {
          if (!asked || run.asked) return
          run.asked = true
          run.noted = false
          for (const id of run.skipped) run.checked.delete(id)
          run.skipped.clear()
        } else {
          run.checked.clear()
          run.skipped.clear()
          run.tried.clear()
          run.asked = asked
          run.noted = false
          run.together = accountId === undefined ? undefined : false
        }
        retryAt = null
        const resumed = run.finished
        run.gaveUp = false
        run.finished = false
        if (resumed) nowRunning()
        run.wake.abort()
        changed()
        return
      }
      failed = false
      retryAt = null
      const current: Run = {
        stop: new AbortController(),
        wake: new AbortController(),
        checked: new Set(),
        skipped: new Set(),
        tried: new Set(),
        asked,
        noted: false,
        together: accountId === undefined && !asked ? undefined : false,
        finished: false,
        gaveUp: false,
        answered: false,
        done: Promise.resolve(),
      }
      run = current
      nowRunning()
      current.done = work(current)
        .catch((error: unknown) => {
          if (current.stop.signal.aborted) return
          failed = true
          // A full disk, say: asking again every minute would repeat the same requests for nothing.
          retryAt = pauseFor(clock.now(), ERROR_PAUSE)
          logError('update', error)
        })
        .finally(() => {
          const how = current.stop.signal.aborted ? 'stopped' : failed || current.gaveUp ? 'gaveUp' : 'done'
          matchesLog.end(how)
          goldLog.end(how)
          run = undefined
          nowIdle()
          if (current.stop.signal.aborted) return
          changed()
          tell(current)
          if (!current.finished && !held) finished?.()
        })
      changed()
    },

    /** Looks again at what is left, because an account was removed. Otherwise a wait would go on for nothing. */
    lookAgain(): void {
      run?.wake.abort()
    },

    /** spec: SET-024.S2 — resolves when the match that is being loaded is stored. Nothing starts until `resume`. */
    async finish(): Promise<void> {
      held = true
      run?.wake.abort()
      await run?.done
    },

    resume(): void {
      held = false
      this.start()
    },

    async stop(): Promise<void> {
      run?.stop.abort()
      await run?.done
    },

    async state(): Promise<SyncState> {
      const accounts = await shownAccounts()
      const ids = accounts.map(({ id }) => id)
      const progress = await store.progress(ids)
      // The oldest, so that an account whose check failed does not hide behind the others.
      const checked = accounts.flatMap(({ checkedAt, notFound }) => (notFound ? [] : (checkedAt ?? [])))
      const courses = run?.finished ? await store.courses(ids) : null
      const left = new Map<Cluster, Set<string>>()
      const jobs = courses?.filter(({ state }) => state === 'open') ?? (run ? await store.openMatches(ids) : [])
      for (const { matchId, accountId } of jobs) {
        const { cluster } = regionOf(regionOfMatch(matchId, accounts.find(({ id }) => id === accountId)!.region))
        left.set(cluster, (left.get(cluster) ?? new Set()).add(matchId))
      }
      const times = [...left].map(([cluster, matches]) => riot.timeFor(cluster, matches.size, courses ? 'course' : 'match'))
      const amount = (state: CourseRow['state']) =>
        new Set(courses?.filter((course) => course.state === state).map(({ matchId }) => matchId)).size
      return {
        ...progress,
        running: isRunning(),
        // Nothing open: the update is about to end.
        gold: amount('open') > 0 ? { stored: amount('stored'), open: amount('open') } : null,
        doneAt: times.length > 0 ? clock.now() + Math.max(...times) : null,
        waitingUntil: riot.waitingUntil(),
        lastAt: checked.length > 0 ? Math.min(...checked) : null,
        failed,
      }
    },
  }
}

export type Sync = ReturnType<typeof createSync>
