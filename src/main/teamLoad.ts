import { findPlayer, regionOfMatch, sameRiotId } from '../core/match'
import { regionOf, type Cluster } from '../core/regions'
import { dayOf, daysBetween, TEAM_GAMES, TEAM_KEPT, type TeamWait } from '../core/team'
import type { Problem } from '../core/types'
import type { AccountRow, Link, Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import { SourceError } from '../sources/http'
import type { Clock, Priority } from '../sources/limiter'
import { readMatch, type Riot } from '../sources/riot'
import type { Sync } from './sync'

const DAY = 24 * 60 * 60 * 1000
/** Like in the own update: so many faults in a row mean that Riot as a whole is not working. */
const MAX_FAULTS = 4

export interface AccountLoad {
  /** Matches that are still to be loaded. 0 when its teams are not loaded any more. */
  open: number
  /** Stored matches of this account. */
  loaded: number
  notFound: boolean
  /** Its list of matches was fetched at least once, or Riot does not know it. */
  looked: boolean
  /** A team that is loaded at the moment needs this account. False for one of a past team that nobody asked for. */
  planned: boolean
  /** Still to be looked at, by the day or by a click: name, rank, mastery or the list of matches. Also while that has to wait. */
  looking: boolean
  /** When everything of this account is expected to be there. Null when nothing is left, or while the loader cannot work. */
  doneAt: number | null
}

export interface TeamLoadState {
  /** Something is left to load and the loader is at it, also while it waits. */
  running: boolean
  waiting: TeamWait | null
  /** By account ID, every account of a team that the own update does not load. */
  accounts: Map<string, AccountLoad>
}

interface Parts {
  store: Store
  riot: Riot
  sync: Pick<Sync, 'isRunning' | 'idle' | 'onStart'>
  clock: Clock
  changed(): void
}

interface Player {
  accounts: AccountRow[]
  /** Those that the own update does not load. */
  followed: AccountRow[]
}

/** When to look again. */
interface Look {
  /** Once a day, until the match day. */
  daily: boolean
  /** When a new look was asked for that has not been completed. Otherwise null. */
  renewedAt: number | null
}

interface Planned extends Look {
  team: StoredTeam
  players: Player[]
}

interface Job {
  matchId: string
  accountId: string
  tries: number
}

interface Run {
  stop: AbortController
  /** Ends a wait early, because something may have changed. */
  wake: AbortController
  /** Steps and matches that are not tried again in this run. */
  skipped: Set<string>
  tried: Set<string>
  /** The lists of matches that were fetched and not put on the list of jobs yet. */
  lists: Map<string, string[]>
  /** Matches that failed while it was not clear whether it was Riot's fault. */
  doubted: string[]
  faults: number
  delivered: boolean
}

/** A wait was ended early: everything is looked at again. */
const WOKEN = Symbol('woken')
class Halt {
  constructor(readonly reason: TeamWait) {}
}

const isOwnShown = (account: AccountRow) => account.own && account.removedAt === null
const numberOf = (matchId: string) => Number(matchId.split('_')[1])
const newestFirst = (a: string, b: string) => numberOf(b) - numberOf(a)
/** spec: SCOUT-006.S4 — the newest of a player, over all accounts together. */
const newest = (ids: Iterable<string>) => new Set([...new Set(ids)].sort(newestFirst).slice(0, TEAM_GAMES))

/** spec: SCOUT-005 to SCOUT-009 — loads the players of the teams, one request at a time, after the own update. */
export function createTeamLoad({ store, riot, sync, clock, changed }: Parts) {
  let run: Run | undefined
  let again = false
  let done: Promise<void> = Promise.resolve()
  /** Why the last run could not finish. */
  let stopped: TeamWait | null = null

  const today = () => dayOf(clock.now())
  /** spec: SCOUT-008 — from before a click, or from another day. After the match day only the click counts. */
  const isStale = (at: number | null, { daily, renewedAt }: Look) =>
    (daily && (at === null || dayOf(at) < today())) || (renewedAt !== null && (at === null || at < renewedAt))
  const needsLookup = (account: AccountRow, look: Look) =>
    account.notFound ? isStale(account.nameCheckedAt, look) : account.puuid === null && (look.daily || look.renewedAt !== null)
  const isDue = (account: AccountRow, look: Look) => !account.notFound && isStale(account.checkedAt, look)
  /** Rank and mastery are still to be asked for: of a new account, and of one with new matches. */
  const isUnranked = (account: AccountRow) => !account.notFound && account.puuid !== null && account.masteryAt === null
  const isLooking = ({ account, ...look }: Look & { account: AccountRow }) =>
    needsLookup(account, look) || isDue(account, look) || isUnranked(account)

  /** spec: SCOUT-009.S1, SCOUT-009.S2 */
  async function expire(): Promise<void> {
    for (const { id, kind, kept, matchDay } of await store.teams.list()) {
      if (kind !== 'enemy' || kept || matchDay === null || daysBetween(matchDay, today()) <= TEAM_KEPT) continue
      await store.teams.remove(id, clock.now())
      changed()
    }
  }

  /** spec: SCOUT-006.S3, SCOUT-008.S2 — the teams to load, the most urgent first. */
  async function plan(): Promise<{ teams: Planned[]; followed: AccountRow[]; open: Job[] }> {
    const teams = await store.teams.list()
    const followed = await store.teams.followed()
    const open = await store.openMatches(followed.map(({ id }) => id))
    const day = today()

    const isPast = ({ matchDay }: StoredTeam) => matchDay !== null && matchDay < day
    const pending = ({ renewedAt, lookedAt }: StoredTeam) => renewedAt !== null && renewedAt > (lookedAt ?? 0)
    /** A click from after the match day. */
    const clickedSince = ({ renewedAt, matchDay }: StoredTeam) => renewedAt !== null && dayOf(renewedAt) > matchDay!
    const planned = (team: StoredTeam): Planned => {
      const daily = !isPast(team)
      const renewedAt = pending(team) && (daily || clickedSince(team)) ? team.renewedAt : null
      const players = team.players.map(({ accounts }) => ({ accounts, followed: accounts.filter((each) => !isOwnShown(each)) }))
      return { team, daily, renewedAt, players }
    }
    /** A past team only after a click, and then until its matches are there. */
    const askedFor = (team: StoredTeam) =>
      clickedSince(team) &&
      (pending(team) || team.players.some(({ accounts }) => accounts.some(({ id }) => open.some((job) => job.accountId === id))))

    const enemies = teams.filter(({ kind }) => kind === 'enemy').sort((a, b) => a.matchDay!.localeCompare(b.matchDay!))
    const ahead = enemies.filter((team) => !isPast(team))
    const past = enemies.filter((team) => isPast(team) && askedFor(team)).reverse()
    const own = teams.filter(({ kind }) => kind === 'own')
    return { teams: [...ahead.slice(0, 1), ...own, ...ahead.slice(1), ...past].map(planned), followed, open }
  }

  /** The followed accounts of the planned teams, each once, with everything their teams ask for. */
  function accountsOf(teams: Planned[]): (Look & { account: AccountRow })[] {
    const found = new Map<string, Look & { account: AccountRow }>()
    for (const { daily, renewedAt, players } of teams) {
      for (const account of players.flatMap(({ followed }) => followed)) {
        const before = found.get(account.id) ?? { daily: false, renewedAt: null }
        const latest = renewedAt === null ? before.renewedAt : Math.max(renewedAt, before.renewedAt ?? 0)
        found.set(account.id, { account, daily: daily || before.daily, renewedAt: latest })
      }
    }
    return [...found.values()]
  }

  /** The open matches of a player that are among the newest of all their accounts. */
  async function wantedOf({ accounts, followed }: Player, open: Job[]): Promise<Job[]> {
    const jobs = open.filter(({ accountId }) => followed.some(({ id }) => id === accountId))
    if (jobs.length === 0) return []
    const known: string[] = []
    for (const { id } of accounts) known.push(...(await store.knownMatches(id)))
    const among = newest(known)
    return jobs.filter(({ matchId }) => among.has(matchId))
  }

  /** spec: SCOUT-006.S3 — the player with the fewest loaded games of the first team that has something open. */
  async function nextJob(teams: Planned[], tried: Set<string>): Promise<{ matchId: string; wantedBy: AccountRow[] } | null> {
    const followed = await store.teams.followed()
    const open = await store.openMatches(followed.map(({ id }) => id))
    for (const { players } of teams) {
      let best: { loaded: number; job: Job } | undefined
      for (const player of players) {
        const jobs = (await wantedOf(player, open)).filter(({ matchId }) => !tried.has(matchId))
        // What failed before comes last, so that it cannot keep the others from being loaded.
        const [job] = jobs.sort((a, b) => a.tries - b.tries || newestFirst(a.matchId, b.matchId))
        if (!job) continue
        const loaded = Math.min((await store.progress(player.accounts.map(({ id }) => id))).stored, TEAM_GAMES)
        if (!best || loaded < best.loaded) best = { loaded, job }
      }
      if (best) {
        const { matchId } = best.job
        const wantedBy = followed.filter(({ id }) => open.some((job) => job.matchId === matchId && job.accountId === id))
        return { matchId, wantedBy }
      }
    }
    return null
  }

  /** Sleeps until the time is over, or the run is stopped or woken. */
  async function sleep(current: Run, sleeping: (signal: AbortSignal) => Promise<unknown>): Promise<void> {
    const signal = AbortSignal.any([current.stop.signal, current.wake.signal])
    // A signal that was aborted before, such as by an own update that started during a request, never tells so again.
    if (!signal.aborted) {
      await sleeping(signal).catch((error: unknown) => {
        if (!signal.aborted) throw error
      })
    }
    current.stop.signal.throwIfAborted()
    if (current.wake.signal.aborted) throw WOKEN
  }

  /**
   * Every request of a team goes through here. All waiting happens outside of the Riot client, so that nothing is sent
   * after an own update has started. spec: SCOUT-006.S1, ACC-011
   */
  async function send<T>(
    current: Run,
    priority: Priority,
    request: (options: { priority: Priority; patience: number; signal: AbortSignal }) => Promise<T>,
  ): Promise<T> {
    const { signal } = current.stop
    for (;;) {
      signal.throwIfAborted()
      if (priority !== 'now' && sync.isRunning()) {
        changed()
        await sleep(current, (woken) =>
          Promise.race([sync.idle(), new Promise((resolve) => woken.addEventListener('abort', resolve, { once: true }))]),
        )
        continue
      }
      try {
        return await request({ priority, patience: 0, signal })
      } catch (error) {
        if (!(error instanceof SourceError) || error.problem !== 'limit') throw error
        if (riot.waitingUntil() !== null) changed()
        const ms = (error.waitSeconds ?? 1) * 1_000
        await sleep(current, (woken) => clock.wait(ms, woken))
      }
    }
  }

  const recordError = (problem: Problem) => store.recordError('riot', clock.now(), problem)

  /** spec: SCOUT-006.S7 — a try of a team counts for the accounts of teams only. */
  async function countTry(matchId: string, pause = 0): Promise<void> {
    const ids = (await store.teams.followed()).map(({ id }) => id)
    await store.countTry(matchId, ids, clock.now(), pause)
  }

  /** If Riot delivered no match, it may be Riot's fault. Then a try counts only once a day. spec: A-24 */
  async function countDoubted(current: Run): Promise<void> {
    for (const matchId of current.doubted.splice(0)) await countTry(matchId, current.delivered ? 0 : DAY)
  }

  /** spec: SCOUT-005.S2, SCOUT-006.S7 — runs one step. `aside` is something the app can do without. */
  async function attempt(current: Run, key: string, action: () => Promise<unknown>, { matchId = '', aside = false } = {}): Promise<void> {
    try {
      // Nothing was asked for.
      if ((await action()) === false) return
      current.faults = 0
      await countDoubted(current)
      await store.recordSuccess('riot', clock.now())
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      const { problem } = error
      current.skipped.add(key)
      // Riot did answer: only this one thing is wrong.
      if (problem === 'notFound' || problem === 'unexpected') {
        if (problem === 'unexpected') await recordError(problem)
        if (matchId) await countTry(matchId)
        else stopped = 'riot'
        return
      }
      await recordError(problem)
      if (aside) {
        stopped = problem === 'offline' ? 'offline' : 'riot'
        return
      }
      if (problem === 'offline') throw new Halt('offline')
      if (problem === 'rejected') throw new Halt('key')
      stopped = 'riot'
      if (matchId) current.doubted.push(matchId)
      if (++current.faults >= MAX_FAULTS) throw new Halt('riot')
    } finally {
      changed()
    }
  }

  /** spec: SCOUT-005, SCOUT-006.S8 */
  async function lookUp(current: Run, account: AccountRow): Promise<void> {
    // The player is waiting for what they have just entered.
    const priority = account.nameCheckedAt === null ? 'now' : 'team'
    let found
    try {
      found = await send(current, priority, (options) => riot.findAccount(account.region, account.name, account.tag, options))
    } catch (error) {
      if (!(error instanceof SourceError) || error.problem !== 'notFound') throw error
      // Nothing was listed, so a corrected ID is loaded at once.
      const unknown = { puuid: null, notFound: true, nameCheckedAt: clock.now(), checkedAt: null, masteryAt: null }
      return store.changeAccount(account.id, unknown, clock.now())
    }
    const id = await merge(account, found)
    if (id === null) return
    await store.changeAccount(id, { ...found, nameCheckedAt: clock.now(), notFound: false }, clock.now())
  }

  /** Puts rows of one person together. Returns the row to be filled in, or null when it is an own account in the sidebar. */
  async function merge(account: AccountRow, found: { puuid: string; name: string; tag: string }): Promise<string | null> {
    const riotId = `${found.name}#${found.tag}`
    const same = (await store.allAccounts()).filter(
      (row) =>
        row.id !== account.id &&
        (row.puuid === found.puuid || (row.puuid === null && row.region === account.region && sameRiotId(`${row.name}#${row.tag}`, riotId))),
    )
    const own = same.find(isOwnShown) ?? same.find((row) => row.own)
    if (own && !account.own) {
      await store.teams.replaceAccount(account.id, own.id, clock.now())
      return isOwnShown(own) ? null : own.id
    }
    // An own row is never replaced, so it is filled in itself. Of others, the one that has been loaded already stays.
    const kept = (!account.own && same.find((row) => account.checkedAt === null && row.checkedAt !== null)) || account
    for (const row of [account, ...same]) {
      const target = own && isOwnShown(own) ? own : kept
      if (row.id !== target.id && !row.own) await store.teams.replaceAccount(row.id, target.id, clock.now())
    }
    return kept.id
  }

  /** For a player ID that Riot does not know any more: the name is looked up again in the next run. */
  async function forgetId(current: Run, account: AccountRow, error: unknown): Promise<never> {
    if (error instanceof SourceError && error.problem === 'notFound') {
      current.skipped.add(`lookup ${account.id}`)
      await store.changeAccount(account.id, { puuid: null }, clock.now())
    }
    throw error
  }

  const markRanked = (accountId: string) => store.changeAccount(accountId, { masteryAt: clock.now() }, clock.now())

  /** spec: SCOUT-006.S2 — one answer each, so they are there long before the matches. */
  async function loadRank(current: Run, account: AccountRow): Promise<void> {
    const { id, region, puuid } = account
    try {
      const rank = await send(current, 'team', (options) => riot.rank(region, puuid!, options))
      const { tier = null, division = null, points = null } = rank ?? {}
      await store.changeAccount(id, { tier, division, points }, clock.now())
    } catch (error) {
      // An answer that cannot be read is no reason to ask for ever. The stored rank stays.
      if (!(error instanceof SourceError) || error.problem !== 'unexpected') return forgetId(current, account, error)
      await recordError(error.problem)
    }
  }

  async function loadMastery(current: Run, { id, region, puuid }: AccountRow): Promise<void> {
    const points = await send(current, 'team', (options) => riot.mastery(region, puuid!, { ...options, once: true })).catch(
      async (error: unknown) => {
        // Riot did answer, so asking again would change nothing.
        if (error instanceof SourceError && (error.problem === 'unexpected' || error.problem === 'notFound')) await markRanked(id)
        throw error
      },
    )
    await store.saveMastery(id, points, clock.now())
    // Also the mark that rank and mastery are there.
    await markRanked(id)
  }

  /** spec: SCOUT-006.S4 — one list each, and of all accounts of a player together the newest become jobs. */
  async function list(current: Run, player: Player, due: AccountRow[]): Promise<void> {
    for (const account of due) {
      if (current.lists.has(account.id)) continue
      const action = async () => {
        const ids = await send(current, 'team', (options) => riot.rankedMatches(account.region, account.puuid!, 0, options)).catch(
          (error: unknown) => forgetId(current, account, error),
        )
        current.lists.set(account.id, ids)
      }
      await attempt(current, `list ${account.id}`, action)
    }
    const known = new Map<string, Set<string>>()
    for (const { id } of player.accounts) known.set(id, await store.knownMatches(id))
    const listed = due.flatMap(({ id }) => current.lists.get(id) ?? [])
    const among = newest([...listed, ...[...known.values()].flatMap((ids) => [...ids])])
    for (const { id, checkedAt } of due) {
      const ids = current.lists.get(id)
      if (!ids) continue
      const fresh = ids.filter((matchId) => among.has(matchId) && !known.get(id)!.has(matchId))
      // spec: SCOUT-008.S4 — rank and mastery change only with new games. A new account has just been asked.
      if (checkedAt !== null && fresh.length > 0) await store.changeAccount(id, { masteryAt: null }, clock.now())
      await store.addJobs(id, fresh, clock.now())
      await store.teams.accountChecked(id, clock.now())
      current.lists.delete(id)
    }
    changed()
  }

  function linksTo(match: ReturnType<typeof readMatch>, accounts: AccountRow[]): Link[] {
    return accounts.flatMap((account) => {
      const player = findPlayer(match, account)
      return player ? [{ accountId: account.id, number: player.number }] : []
    })
  }

  /** spec: SCOUT-006.S5 — a stored match is only linked. False when nothing was asked for. */
  async function loadMatch(current: Run, matchId: string, wantedBy: AccountRow[]): Promise<boolean> {
    // spec: SCOUT-010.S1 — never an account in the sidebar: the own update links it later, without a request.
    const linksIn = async (match: ReturnType<typeof readMatch>) => {
      const links = linksTo(match, await store.teams.followed())
      return wantedBy.every(({ id }) => links.some((link) => link.accountId === id)) ? links : null
    }
    const stored = await store.rawMatch(matchId)
    if (stored !== null) {
      const links = await linksIn(readMatch(stored))
      if (links) {
        await store.linkMatch(matchId, links, clock.now())
        return false
      }
    }
    const region = regionOfMatch(matchId, wantedBy[0]!.region)
    const answer = await send(current, 'team', (options) => riot.match(region, matchId, options))
    const match = readMatch(answer)
    const links = await linksIn(match)
    if (match.id !== matchId || !links) throw new SourceError('unexpected')
    await store.saveMatch(match, answer, links, clock.now())
    current.delivered = true
    return true
  }

  /** spec: SCOUT-006.S2 — does the most urgent thing. False when there is nothing left. */
  async function step(current: Run): Promise<boolean> {
    await expire()
    const { teams } = await plan()
    const accounts = accountsOf(teams)

    for (const each of teams) {
      const { team, players } = each
      const open = players.flatMap(({ followed }) => followed).some((account) => isDue(account, each) || needsLookup(account, each))
      if (!open && isStale(team.lookedAt, each)) {
        await store.teams.looked(team.id, clock.now())
        changed()
      }
    }

    // Nothing is asked for while Riot refuses the key, but old teams are still deleted.
    if (riot.isRejected()) {
      if (await hasWork(teams)) stopped = 'key'
      return false
    }

    const waiting = accounts.filter((each) => needsLookup(each.account, each) && !current.skipped.has(`lookup ${each.account.id}`))
    const lookup = waiting.find(({ account }) => account.nameCheckedAt === null) ?? waiting[0]
    if (lookup) {
      await attempt(current, `lookup ${lookup.account.id}`, () => lookUp(current, lookup.account))
      // Once in a run, whatever came of it.
      current.skipped.add(`lookup ${lookup.account.id}`)
      return true
    }

    const ranked = accounts.find(
      ({ account }) =>
        isUnranked(account) &&
        !current.skipped.has(`rank ${account.id}`) &&
        !current.skipped.has(`mastery ${account.id}`),
    )
    if (ranked) {
      const { account } = ranked
      await attempt(current, `rank ${account.id}`, () => loadRank(current, account))
      if (!current.skipped.has(`rank ${account.id}`)) {
        await attempt(current, `mastery ${account.id}`, () => loadMastery(current, account), { aside: true })
      }
      return true
    }

    for (const team of teams) {
      for (const player of team.players) {
        const due = player.followed.filter(
          (each) => each.puuid !== null && isDue(each, team) && !current.skipped.has(`list ${each.id}`),
        )
        if (due.length === 0) continue
        await list(current, player, due)
        return true
      }
    }

    const job = await nextJob(teams, current.tried)
    if (!job) return false
    const { matchId, wantedBy } = job
    await attempt(current, `match ${matchId}`, () => loadMatch(current, matchId, wantedBy), { matchId })
    // Only now, so that a wait that was ended early does not count.
    current.tried.add(matchId)
    return true
  }

  /** What is open for each player of each team, and how far they are. */
  async function queuesOf(teams: Planned[], open: Job[]) {
    const queues = []
    for (const team of teams) {
      const players = []
      for (const player of team.players) {
        const jobs = (await wantedOf(player, open)).sort((a, b) => a.tries - b.tries || newestFirst(a.matchId, b.matchId))
        const byAccount = player.followed.map((account) => ({ account, jobs: jobs.filter(({ accountId }) => accountId === account.id) }))
        players.push({ player, jobs, byAccount })
      }
      queues.push(players)
    }
    return queues
  }

  /**
   * spec: SCOUT-007 — goes through what is left in the order of `step`: names, lists, then the matches team by team. The
   * place of the last request of an account tells when it is complete. Rank and mastery use the limit of another server.
   */
  async function estimate(teams: Planned[], queues: Awaited<ReturnType<typeof queuesOf>>): Promise<Map<string, number>> {
    const sent = new Map<Cluster, number>()
    const last = new Map<string, { cluster: Cluster; place: number }>()
    const ask = ({ id, region }: AccountRow, place?: number): number => {
      const { cluster } = regionOf(region)
      if (place === undefined) sent.set(cluster, (place = (sent.get(cluster) ?? 0) + 1))
      last.set(id, { cluster, place: Math.max(place, last.get(id)?.place ?? 0) })
      return place
    }
    const accounts = accountsOf(teams)
    for (const each of accounts) if (needsLookup(each.account, each)) ask(each.account)
    // Those with only a name, rank or mastery to come are done early.
    for (const each of accounts) if (isLooking(each)) ask(each.account, sent.get(regionOf(each.account.region).cluster) ?? 0)
    for (const each of accounts) if (isDue(each.account, each)) ask(each.account)

    const places = new Map<string, number>()
    for (const [index, players] of queues.entries()) {
      const team = teams[index]!
      const left: { loaded: number; next: { account: AccountRow; matchId: string | null }[] }[] = []
      for (const { player, jobs } of players) {
        const loaded = Math.min((await store.progress(player.accounts.map(({ id }) => id))).stored, TEAM_GAMES)
        const next: { account: AccountRow; matchId: string | null }[] = jobs.map(({ matchId, accountId }) => ({
          account: player.followed.find(({ id }) => id === accountId)!,
          matchId,
        }))
        // How many matches a new account brings is not known before its list: at most all that are missing.
        const fresh = player.followed.filter((each) => each.checkedAt === null && isDue(each, team))
        for (let i = 0; fresh.length > 0 && i < TEAM_GAMES - loaded - jobs.length; i++) {
          next.push({ account: fresh[i % fresh.length]!, matchId: null })
        }
        left.push({ loaded, next })
      }
      for (;;) {
        const [player] = left.filter(({ next }) => next.length > 0).sort((a, b) => a.loaded - b.loaded)
        if (!player) break
        const { account, matchId } = player.next.shift()!
        const place = ask(account, matchId === null ? undefined : places.get(matchId))
        if (matchId !== null) places.set(matchId, place)
        player.loaded++
      }
    }
    return new Map([...last].map(([id, { cluster, place }]) => [id, clock.now() + riot.timeFor(cluster, place, 'team')]))
  }

  async function hasWork(teams: Planned[]): Promise<boolean> {
    return accountsOf(teams).some(isLooking) || (await nextJob(teams, new Set())) !== null
  }

  async function work(current: Run): Promise<void> {
    do {
      again = false
      stopped = null
      Object.assign(current, { skipped: new Set(), tried: new Set(), lists: new Map(), faults: 0 })
      try {
        for (let more = true; more; ) {
          current.stop.signal.throwIfAborted()
          current.wake = new AbortController()
          try {
            more = await step(current)
          } catch (error) {
            if (error !== WOKEN) throw error
          }
        }
      } catch (error) {
        if (!(error instanceof Halt)) throw error
        stopped = error.reason
      }
      await countDoubted(current)
    } while (again)
  }

  function start(): void {
    if (run) {
      again = true
      run.wake.abort()
      return
    }
    const current: Run = {
      stop: new AbortController(),
      wake: new AbortController(),
      skipped: new Set(),
      tried: new Set(),
      lists: new Map(),
      doubted: [],
      faults: 0,
      delivered: false,
    }
    run = current
    // So that a wait ends and the screen says what the team waits for.
    const stopListening = sync.onStart(() => current.wake.abort())
    done = work(current)
      .catch((error: unknown) => {
        if (!current.stop.signal.aborted) console.error(error)
      })
      .finally(() => {
        stopListening()
        run = undefined
        if (!current.stop.signal.aborted) changed()
      })
  }

  return {
    start,

    /** spec: SCOUT-008.S3 */
    async renew(teamId: string): Promise<void> {
      await store.teams.renew(teamId, clock.now())
      start()
    },

    /** Ends waits at once. `start` goes on where it was. */
    async stop(): Promise<void> {
      again = false
      run?.stop.abort()
      await done
    },

    isRunning: () => run !== undefined,

    /** spec: SCOUT-007 */
    async state(): Promise<TeamLoadState> {
      const { teams, followed, open } = await plan()
      const accounts = new Map<string, AccountLoad>()
      for (const account of followed) {
        const { stored } = await store.progress([account.id])
        const { notFound, checkedAt } = account
        const looked = notFound || checkedAt !== null
        accounts.set(account.id, { open: 0, loaded: stored, notFound, looked, planned: false, looking: false, doneAt: null })
      }
      for (const each of accountsOf(teams)) Object.assign(accounts.get(each.account.id)!, { planned: true, looking: isLooking(each) })

      const queues = await queuesOf(teams, open)
      for (const { account, jobs } of queues.flat().flatMap((player) => player.byAccount)) accounts.get(account.id)!.open = jobs.length

      const work = [...accounts.values()].some((each) => each.looking || each.open > 0)
      let waiting: TeamWait | null = null
      if (work) {
        if (riot.isRejected()) waiting = 'key'
        else if (sync.isRunning()) waiting = 'ownUpdate'
        else if (riot.waitingUntil() !== null) waiting = 'riot'
        // A run that goes on has not given up yet.
        else if (!run) waiting = stopped
      }
      const running = work && run !== undefined
      // A pause that Riot asked for has an end, so the estimate goes on through it.
      if (running && !riot.isRejected() && !sync.isRunning()) {
        for (const [accountId, time] of await estimate(teams, queues)) accounts.get(accountId)!.doneAt = time
      }
      return { running, waiting, accounts }
    },
  }
}

export type TeamLoad = ReturnType<typeof createTeamLoad>
