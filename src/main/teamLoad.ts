import { findPlayer, numberOf, regionOfMatch, sameRiotId, seasonAt, seasonOf, seasonStart } from '../core/match'
import { ERROR_PAUSE, FRESH_FOR, isFollowed, isLookDue, isPaused, pauseFor, RETRY_AFTER, type Pause } from '../core/refresh'
import { regionOf, type Cluster } from '../core/regions'
import { dayOf, matchOf, TEAM_GAMES, type TeamWait } from '../core/team'
import type { Problem } from '../core/types'
import type { AccountRow, Link, Store } from '../data/store'
import type { StoredGuest } from '../data/guests'
import type { AcceptedRequest, StoredTeam } from '../data/teams'
import { SourceError } from '../sources/http'
import type { Clock, Priority } from '../sources/limiter'
import { LIST_SIZE, readCourse, readMatch, type Riot } from '../sources/riot'
import { COURSES_KEPT } from './courseLoad'
import { untilReady, type Ready } from './exchange'
import { createLoadLog, logError, logStep } from './log'
import { enemiesInOrder } from './roster'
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
  /** Since when somebody with a key is asked for it. spec: TEAM-005.S5 */
  since: number | null
}

export interface TeamLoadState {
  /** Something of a team is left to load and the loader is at it, also while it waits. */
  running: boolean
  waiting: TeamWait | null
  /** The same for the guests, of whom the area Team knows nothing. spec: LOOK-003 */
  guests: { running: boolean; waiting: TeamWait | null }
  /** By account ID, every account of a team or a guest that the own update does not load. */
  accounts: Map<string, AccountLoad>
}

/** An account of a team that something is wanted from, whoever loads it. spec: TEAM-005, TEAM-006 */
export interface Wish {
  accountId: string
  /** Every match of the season. */
  whole: boolean
  /** The player here wants it: the own team, a click, or an open page. */
  mine: boolean
}

/** What this app and the others have agreed on. spec: TEAM-006 */
export interface ForOthers {
  /** What this app loads for the others now. */
  jobs(): Promise<(AcceptedRequest & { account: AccountRow })[]>
  /** False when another app has this account, or when the player was asked about it and has not answered. */
  mayLoad(accountId: string, mine: boolean): boolean
  isElsewhere(accountIds: string[]): boolean
  waitsSince(accountIds: string[]): number | null
}

interface Parts {
  store: Store
  riot: Riot
  sync: Pick<Sync, 'isRunning' | 'idle' | 'onStart'>
  clock: Clock
  changed(): void
  /** Before Riot is asked: what the others have already is taken first. spec: TEAM-004.S2 */
  ready?: Ready
  /** Something came from Riot that the others do not have. spec: TEAM-011 */
  loaded?(): void
  /** Somebody else may have a key, and what they load comes here. spec: TEAM-014 */
  hasOthers?(): boolean
  /** Asked for late, because both need each other. */
  forOthers?(): ForOthers
}

interface Player {
  id: string
  accounts: AccountRow[]
  /** Those that the own update does not load. */
  followed: AccountRow[]
  /** Those of them that are left to another app, or to the answer of the player. spec: TEAM-006 */
  left: AccountRow[]
}

/** What a team says about when its accounts are looked at. spec: SCOUT-006, SCOUT-008 */
interface Look {
  /** Its match has not passed, or it has none: a new account of it is loaded by itself. */
  current: boolean
  /** The own team: kept fresh like the own accounts. */
  own: boolean
  /** When a new look was asked for that has not been completed. Otherwise null. */
  renewedAt: number | null
  /** spec: SCOUT-022 — every match of the season, not only the newest. */
  wholeSeason: boolean
}

interface Planned extends Look {
  team: StoredTeam
  players: Player[]
  /** No team, but one account that somebody else waits for. `courses`: with the course of each match. spec: TEAM-006 */
  others: { courses: boolean } | null
  /** No team, but a guest. `courses`: as above. spec: LOOK */
  guest: { id: string; courses: boolean } | null
}

/** What all teams together say about one account. */
type Wanted = Look & {
  account: AccountRow
  /** Not only a guest has it. */
  ofTeam: boolean
}

interface Job {
  matchId: string
  accountId: string
  tries: number
  /** From the list of tournament games. */
  tournament: boolean | null
}

interface Run {
  stop: AbortController
  /** Ends a wait early, because something may have changed. */
  wake: AbortController
  /** Steps and matches that are not tried again in this run. */
  skipped: Set<string>
  tried: Set<string>
  /** By account: the matches that were listed and are no jobs yet, and since when they are complete. Null: only the newest. */
  lists: Map<string, { ids: string[]; from: number | null }>
  /** A page was opened and no step has looked since. */
  opened: boolean
  /** Matches that failed while it was not clear whether it was Riot's fault. */
  doubted: string[]
  faults: number
  delivered: boolean
  /** Riot has answered something about an account of a team or of a request. */
  answered: boolean
  /** What is asked for now is about such an account, and not only about a guest. */
  ofTeam: boolean
}

/** A wait was ended early: everything is looked at again. */
const WOKEN = Symbol('woken')
class Halt {
  constructor(readonly reason: TeamWait) {}
}

const isOwnShown = (account: AccountRow) => account.own && account.removedAt === null
const newestFirst = (a: string, b: string) => numberOf(b) - numberOf(a)
/** spec: SCOUT-006.S4 — the newest of a player, over all accounts together. */
const newest = (ids: Iterable<string>) => new Set([...new Set(ids)].sort(newestFirst).slice(0, TEAM_GAMES))
/** So many known matches in a row at the end of a page mean that everything below is known. One alone may come from another player of the team. */
const KNOWN_IN_A_ROW = 10
/** So many listed matches may turn out not to count, such as remakes, before a player has too few for the current season alone. */
const UNCOUNTED = 10

const isNothingKnown = ({ notFound, checkedAt }: AccountRow) => !notFound && checkedAt === null

/** spec: SCOUT-005 to SCOUT-009, LOOK-005 — loads the players of the teams and the guests, one request at a time, after the own update. */
export function createTeamLoad({ store, riot, sync, clock, changed, ready, loaded, hasOthers, forOthers }: Parts) {
  let run: Run | undefined
  let again = false
  let done: Promise<void> = Promise.resolve()
  /** spec: SET-024.S2 — no further step is begun. */
  let held = false
  /** The team that was asked for last. spec: SET-028 */
  let inTurn: Planned | undefined
  /** Accounts whose page is open. spec: SCOUT-008.S7 */
  let shown = new Set<string>()
  /** Accounts whose look did not work: how long it is not tried again by itself. */
  const rested = new Map<string, Pause>()
  /** spec: ACC-008.S8 — when a load that did not get through is tried again. */
  let retryAt: Pause | null = null
  /** What was already tried again soon after a server error, until it works. */
  const retried = new Set<string>()
  const isFirstTry = (key: string) => !retried.has(key) && !!retried.add(key)
  /** Why the last run could not finish. */
  let stopped: TeamWait | null = null
  // spec: SET-015
  const loadLog = createLoadLog('teams', 'matches')
  const numberOfAccount = (id: string) => store.numberOf('account', id)

  const today = () => dayOf(clock.now())
  const isOpened = ({ id, followedUntil }: AccountRow) => shown.has(id) || isFollowed(followedUntil, clock.now())
  /** Something is wanted from this account: by a team, by a click, or because somebody looks at it. */
  const isActive = (account: AccountRow, { current, renewedAt }: Look) => current || renewedAt !== null || isOpened(account)
  /**
   * spec: SCOUT-006, SCOUT-008, SCOUT-051 — a new account of a team, a look from before a click, or one that is too old
   * for what the account is to somebody.
   */
  const isStale = (at: number | null, { id, followedUntil }: AccountRow, { current, own, renewedAt }: Look) =>
    (current && at === null) ||
    (renewedAt !== null && (at === null || at < renewedAt)) ||
    isLookDue(at, { regularly: own || shown.has(id), followedUntil }, clock.now())
  const needsLookup = (account: AccountRow, look: Look) =>
    account.notFound ? isStale(account.nameCheckedAt, account, look) : account.puuid === null && isActive(account, look)
  /** spec: SCOUT-022.S4 — also when the whole season is wanted and only the newest matches were listed. */
  const isDue = (account: AccountRow, look: Look) =>
    !account.notFound && (isStale(account.checkedAt, account, look) || (look.wholeSeason && account.listedFrom === null && isActive(account, look)))
  /** Rank and mastery are still to be asked for: of a new account, and of one with new matches. */
  const isUnranked = (account: AccountRow) => !account.notFound && account.puuid !== null && account.masteryAt === null
  /** Without a key the last look counts, whoever had it: Riot's player ID is not known then, and not needed. spec: TEAM-005.S2 */
  const isWished = (account: AccountRow, look: Look) => (account.notFound ? isStale(account.nameCheckedAt, account, look) : isDue(account, look))
  /** A new look is to be had. */
  const isToAsk = (account: AccountRow, look: Look) => (riot.canAsk() ? needsLookup(account, look) || isDue(account, look) : isWished(account, look))
  const isLooking = ({ account, ...look }: Look & { account: AccountRow }) => isToAsk(account, look) || (riot.canAsk() && isUnranked(account))
  const isMine = (account: AccountRow, { own, renewedAt }: Look) => own || renewedAt !== null || isOpened(account)

  /** Like a team of one player. Who is kept is as fresh as the own team, the others only when somebody looks at them. spec: LOOK-005 */
  function ofGuest({ id, kept, courses, createdAt, renewedAt, accounts }: StoredGuest, open: Job[]): Planned {
    const followed = accounts.filter((each) => !isOwnShown(each))
    const isOlder = ({ notFound, nameCheckedAt, checkedAt }: AccountRow) => ((notFound ? nameCheckedAt : checkedAt) ?? 0) < renewedAt!
    return {
      current: kept || followed.some((account) => isNothingKnown(account) || open.some(({ accountId }) => accountId === account.id)),
      own: kept,
      renewedAt: renewedAt !== null && followed.some(isOlder) ? renewedAt : null,
      wholeSeason: false,
      team: { id, kind: 'enemy', name: accounts[0]!.name, createdAt, matches: [], lookedAt: null, renewedAt, wholeSeason: false, players: [] },
      players: [{ id, accounts, followed, left: [] }],
      others: null,
      guest: { id, courses },
    }
  }

  /** spec: SCOUT-006.S3, SCOUT-008.S2 — the teams to load, the most urgent first. */
  async function plan(): Promise<{ teams: Planned[]; followed: AccountRow[]; open: Job[] }> {
    const teams = await store.teams.list()
    const followed = await store.teams.followed()
    const open = await store.openMatches(followed.map(({ id }) => id))
    const day = today()

    /** The day of its last match, when that has passed. Null with a match ahead or without any. spec: A-101 */
    const passed = ({ matches }: StoredTeam) => {
      const found = matchOf(matches, day)
      return found && found.daysLeft < 0 ? found.date : null
    }
    const isPast = (team: StoredTeam) => passed(team) !== null
    const pending = ({ renewedAt, lookedAt }: StoredTeam) => renewedAt !== null && renewedAt > (lookedAt ?? 0)
    /** A click from after the last match, or an earlier one for the whole season, which takes longer. spec: SCOUT-022.S5 */
    const clickedSince = (team: StoredTeam) =>
      team.renewedAt !== null && (team.wholeSeason || dayOf(team.renewedAt) > passed(team)!)
    const planned = (team: StoredTeam): Planned => {
      const current = !isPast(team)
      const renewedAt = pending(team) && (current || clickedSince(team)) ? team.renewedAt : null
      const look = { current, own: team.kind === 'own', renewedAt, wholeSeason: team.wholeSeason }
      const mayLoad = (account: AccountRow) => forOthers?.().mayLoad(account.id, isMine(account, look)) ?? true
      const players = team.players.map(({ id, accounts }) => {
        const all = accounts.filter((each) => !isOwnShown(each))
        return { id, accounts, followed: all.filter(mayLoad), left: all.filter((each) => !mayLoad(each)) }
      })
      return { ...look, team, players, others: null, guest: null }
    }
    /** spec: TEAM-006 */
    const ofOthers = ({ account, askedAt, whole, courses }: AcceptedRequest & { account: AccountRow }): Planned => ({
      ...{ current: false, own: false, renewedAt: askedAt, wholeSeason: whole, others: { courses }, guest: null },
      team: { id: account.id, kind: 'enemy', name: account.name, createdAt: askedAt, matches: [], lookedAt: null, renewedAt: askedAt, wholeSeason: whole, players: [] },
      players: [{ id: account.id, accounts: [account], followed: [account], left: [] }],
    })
    /**
     * A past team only when somebody wants it: after a click, while it is open or followed, and then until its matches
     * are there. spec: SCOUT-008.S2, SCOUT-051.S1
     */
    const askedFor = (team: StoredTeam) => {
      const accounts = team.players.flatMap(({ accounts }) => accounts)
      const loading = accounts.filter(({ id }) => open.some((job) => job.accountId === id))
      return (
        accounts.some(isOpened) ||
        loading.some(({ openedOn }) => openedOn !== null && openedOn > passed(team)!) ||
        (clickedSince(team) && (pending(team) || loading.length > 0))
      )
    }

    const enemies = enemiesInOrder(teams, day)
    const ahead = enemies.filter((team) => !isPast(team))
    const past = enemies.filter((team) => isPast(team) && askedFor(team))
    const own = teams.filter(({ kind }) => kind === 'own')
    const asked = ((await forOthers?.().jobs()) ?? []).filter(({ account }) => !isOwnShown(account))
    const guests = (await store.guests.list()).map((each) => ofGuest(each, open))
    const isShown = ({ players }: Planned) => players.some(({ accounts }) => accounts.some(({ id }) => shown.has(id)))
    // spec: LOOK-005.S1 — the one that is open comes before the teams, the others after them.
    return {
      teams: [
        ...guests.filter(isShown),
        ...[...ahead.slice(0, 1), ...own, ...ahead.slice(1), ...past].map(planned),
        ...guests.filter((each) => !isShown(each)),
        ...asked.map(ofOthers),
      ],
      followed,
      open,
    }
  }

  /** The followed accounts of the planned teams, each once, with everything their teams ask for. `all`: also those left to others. */
  function accountsOf(teams: Planned[], all = false): Wanted[] {
    const found = new Map<string, Wanted>()
    for (const { current, own, renewedAt, wholeSeason, players, guest } of teams) {
      for (const account of players.flatMap(({ followed, left }) => (all ? [...followed, ...left] : followed))) {
        const before = found.get(account.id) ?? { current: false, own: false, renewedAt: null, wholeSeason: false, ofTeam: false }
        const latest = renewedAt === null ? before.renewedAt : Math.max(renewedAt, before.renewedAt ?? 0)
        found.set(account.id, {
          account,
          current: current || before.current,
          own: own || before.own,
          renewedAt: latest,
          wholeSeason: wholeSeason || before.wholeSeason,
          ofTeam: guest === null || before.ofTeam,
        })
      }
    }
    return [...found.values()]
  }

  /** The accounts of which every match is wanted. An account may be in several teams, and only one of them wants it. */
  const wholeOf = (teams: Planned[]) =>
    new Set(accountsOf(teams).flatMap(({ account, wholeSeason }) => (wholeSeason && account.listedFrom !== null ? [account.id] : [])))

  const loadedOf = async ({ accounts }: Player) => (await store.progress(accounts.map(({ id }) => id))).stored

  /**
   * The open matches of a player in the order in which they are loaded: first those among the newest of all accounts, then
   * the rest of the accounts whose whole season is wanted. spec: SCOUT-006.S4, SCOUT-022.S2
   */
  async function wantedOf({ accounts, followed }: Player, open: Job[], whole: Set<string>): Promise<{ first: Job[]; rest: Job[] }> {
    const jobs = open.filter(({ accountId }) => followed.some(({ id }) => id === accountId))
    if (jobs.length === 0) return { first: [], rest: [] }
    // What failed before comes last, so that it cannot keep the others from being loaded. Tournament games come first:
    // there are few, and they say the most (ACC-009.S4).
    jobs.sort((a, b) => a.tries - b.tries || Number(b.tournament) - Number(a.tournament) || newestFirst(a.matchId, b.matchId))
    const known: string[] = []
    for (const { id } of accounts) known.push(...(await store.knownMatches(id)))
    // Tournament games are loaded anyway, and take no place among the newest.
    const tournaments = await store.tournamentIds(accounts.map(({ id }) => id))
    const among = newest(known.filter((id) => !tournaments.has(id)))
    const isFirst = ({ matchId, tournament }: Job) => tournament || among.has(matchId)
    return {
      first: jobs.filter(isFirst),
      rest: jobs.filter((job) => !isFirst(job) && whole.has(job.accountId)),
    }
  }

  /** spec: SCOUT-006.S3, SCOUT-022.S2 — the player with the fewest loaded games of the first team that has something open. */
  async function nextJob(teams: Planned[], tried: Set<string>): Promise<{ matchId: string; wantedBy: AccountRow[] } | null> {
    const followed = await store.teams.followed()
    const open = (await store.openMatches(followed.map(({ id }) => id))).filter(({ matchId }) => !tried.has(matchId))
    if (open.length === 0) return null
    const whole = wholeOf(teams)
    const queues: { player: Player; first: Job[]; rest: Job[] }[][] = []
    for (const { players } of teams) {
      const team = []
      for (const player of players) team.push({ player, ...(await wantedOf(player, open, whole)) })
      queues.push(team)
    }
    for (const round of ['first', 'rest'] as const) {
      for (const team of queues) {
        let best: { loaded: number; job: Job } | undefined
        for (const { player, [round]: [job] } of team) {
          if (!job) continue
          const loaded = await loadedOf(player)
          if (!best || loaded < best.loaded) best = { loaded, job }
        }
        if (best) {
          const { matchId } = best.job
          const wantedBy = followed.filter(({ id }) => open.some((job) => job.matchId === matchId && job.accountId === id))
          return { matchId, wantedBy }
        }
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
      // What only a guest has is no news for the others. spec: LOOK-003.S4
      current.answered ||= current.ofTeam
      current.faults = 0
      retried.delete(key)
      retried.delete('riot')
      await countDoubted(current)
      await store.recordSuccess('riot', clock.now())
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      const { problem } = error
      loadLog.fail()
      current.skipped.add(key)
      // spec: ACC-008.S8 — a look that did not work is not tried again at once by itself.
      const isLook = key.startsWith('list ') || key.startsWith('lookup ')
      const passing = problem === 'server' || problem === 'timeout'
      const soon = problem === 'offline' || (isLook && passing && isFirstTry(key))
      if (soon) retryAt = pauseFor(clock.now(), RETRY_AFTER)
      if (isLook) rested.set(key.slice(key.indexOf(' ') + 1), pauseFor(clock.now(), soon ? RETRY_AFTER : FRESH_FOR))
      // Riot did answer: only this one thing is wrong.
      if (problem === 'notFound' || problem === 'unexpected') {
        if (problem === 'unexpected') await recordError(problem)
        if (matchId) await countTry(matchId)
        else if (!aside) stopped = 'riot'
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
      if (++current.faults >= MAX_FAULTS) {
        retryAt = pauseFor(clock.now(), isFirstTry('riot') ? RETRY_AFTER : FRESH_FOR)
        throw new Halt('riot')
      }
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
      const unknown = { puuid: null, notFound: true, nameCheckedAt: clock.now(), checkedAt: null, listedFrom: null, masteryAt: null }
      await store.changeAccount(account.id, unknown, clock.now())
      return logStep('teams', 'notFound', { account: await numberOfAccount(account.id) })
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
      const ranks = await send(current, 'team', (options) => riot.ranks(region, puuid!, options))
      await store.saveRanks(id, ranks, clock.now())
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

  /** Ranked matches of an account, the newest first. */
  const page = (current: Run, account: AccountRow, start: number, time?: { from: number; to?: number }): Promise<string[]> =>
    send(current, 'team', (options) => riot.rankedMatches(account.region, account.puuid!, start, options, time)).catch((error: unknown) =>
      forgetId(current, account, error),
    )

  /** All of them since `from`. With `known` only down to what is known already. */
  async function listed(current: Run, account: AccountRow, time: { from: number; to?: number }, known?: Set<string>): Promise<string[]> {
    const all: string[] = []
    for (let start = 0; ; start += LIST_SIZE) {
      const ids = await page(current, account, start, time)
      all.push(...ids)
      if (ids.length < LIST_SIZE || (known && ids.slice(-KNOWN_IN_A_ROW).every((id) => known.has(id)))) return all
    }
  }

  /**
   * spec: ACC-009.S4 — one page of the tournament games of an account, once a day, or when a new look was asked for. It is
   * nothing the load waits for: without it everything else goes on.
   */
  async function listTournaments(current: Run, account: AccountRow, { renewedAt }: Look, known: Set<string>): Promise<boolean> {
    const { id, region, puuid, sideListedAt } = account
    if (sideListedAt !== null && dayOf(sideListedAt) >= today() && !(renewedAt !== null && sideListedAt < renewedAt)) return false
    const mark = () => store.changeAccount(id, { sideListedAt: clock.now() }, clock.now())
    const ids = await send(current, 'team', (options) => riot.tournamentList(region, puuid!, 0, options)).catch(async (error: unknown) => {
      // Riot did answer, so asking again today would change nothing.
      if (error instanceof SourceError && (error.problem === 'unexpected' || error.problem === 'notFound')) await mark()
      throw error
    })
    const fresh = ids.filter((matchId) => !known.has(matchId))
    await store.addJobs(id, fresh, clock.now(), 'tournament')
    await mark()
    for (const matchId of fresh) known.add(matchId)
    if (fresh.length > 0) logStep('teams', 'listed', { account: await numberOfAccount(id), new: fresh.length })
    return true
  }

  /**
   * Puts the matches of a player on the list of jobs: the newest of all accounts together, or every one of the season, and of
   * the last season when there are few in this one. spec: SCOUT-006.S4, SCOUT-022
   */
  async function list(current: Run, { team, guest }: Planned, player: Player, due: AccountRow[], lookOf: (account: AccountRow) => Wanted): Promise<void> {
    const wholeSeason = due.some((account) => lookOf(account).wholeSeason)
    const season = (await store.currentSeason()) ?? seasonAt(clock.now())
    const from = seasonStart(season)
    const before = seasonStart(season - 1)
    const known = new Map<string, Set<string>>()
    for (const { id } of player.accounts) known.set(id, await store.knownMatches(id))
    for (const account of due) {
      if (current.lists.has(account.id)) continue
      const { id, listedFrom } = account
      // Of a guest they are not asked for, so that a look costs one request. spec: LOOK-005.S2, A-488
      if (lookOf(account).ofTeam && !current.skipped.has(`tournaments ${id}`)) {
        await attempt(current, `tournaments ${id}`, () => listTournaments(current, account, lookOf(account), known.get(id)!), { aside: true })
      }
      await attempt(current, `list ${id}`, async () => {
        // Once complete, a list stays complete, whichever team looks at it.
        if (listedFrom !== null) {
          current.lists.set(id, { ids: await listed(current, account, { from: listedFrom }, known.get(id)), from: listedFrom })
        } else if (lookOf(account).wholeSeason) current.lists.set(id, { ids: await listed(current, account, { from }), from })
        else current.lists.set(id, { ids: await page(current, account, 0), from: null })
      })
    }
    /** Matches in the current season. Rather too few than too many, because then only more is loaded than needed. */
    const playedBy = async (account: AccountRow) => {
      const found = current.lists.get(account.id)
      if (found && account.listedFrom === null) return found.ids.length
      if (account.listedFrom !== null && account.listedFrom > before) return new Set([...known.get(account.id)!, ...(found?.ids ?? [])]).size
      return (await store.games([account.id])).filter(({ patch }) => seasonOf(patch)! >= season).length
    }
    let played = 0
    if (wholeSeason) for (const account of player.accounts) played += await playedBy(account)
    if (wholeSeason && played < TEAM_GAMES + UNCOUNTED) {
      for (const account of due) {
        const found = current.lists.get(account.id)
        if (!found || found.from === null || found.from <= before) continue
        // Without this part the list is not complete, so it is taken again in the next run.
        current.lists.delete(account.id)
        await attempt(current, `list ${account.id}`, async () => {
          const older = await listed(current, account, { from: before, to: from })
          current.lists.set(account.id, { ids: [...found.ids, ...older], from: before })
        })
      }
    }
    const tournaments = await store.tournamentIds(player.accounts.map(({ id }) => id))
    const ranked = [...known.values()].flatMap((ids) => [...ids]).filter((id) => !tournaments.has(id))
    const among = newest([...due.flatMap(({ id }) => current.lists.get(id)?.ids ?? []), ...ranked])
    for (const { id, checkedAt } of due) {
      const found = current.lists.get(id)
      if (!found) continue
      const fresh = found.ids.filter((matchId) => !known.get(id)!.has(matchId) && (found.from !== null || among.has(matchId)))
      // spec: SCOUT-008.S4 — rank and mastery change only with new games, not with older ones. A new account has just been asked.
      const latest = Math.max(0, ...[...known.get(id)!].filter((matchId) => !tournaments.has(matchId)).map(numberOf))
      if (checkedAt !== null && fresh.some((matchId) => numberOf(matchId) > latest)) await store.changeAccount(id, { masteryAt: null }, clock.now())
      await store.addJobs(id, fresh, clock.now())
      await store.teams.accountChecked(id, clock.now(), found.from)
      logStep('teams', 'listed', {
        ...(guest
          ? { guest: await store.numberOf('guest', guest.id) }
          : { team: await store.numberOf('team', team.id), player: await store.numberOf('player', player.id) }),
        account: await numberOfAccount(id),
        new: fresh.length,
      })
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
      // spec: LOOK-003.S1 — loaded only for a guest, it is no news for a player of a team. Their own load links it later.
      const links = linksTo(match, current.ofTeam ? await store.teams.followed() : wantedBy)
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
    loadLog.count()
    current.delivered = true
    return true
  }

  /**
   * spec: TEAM-006 — somebody's own matches are only complete with their course. After the matches, as in the own update (ACC-014).
   * spec: LOOK-002.S4 — and those of a guest for whom they were asked for.
   */
  async function nextCourse(teams: Planned[], current: Run): Promise<{ key: string; matchId: string; account: AccountRow } | null> {
    for (const { guest, players } of teams) {
      if (!guest?.courses) continue
      const accounts = players.flatMap(({ followed }) => followed)
      const open = await store.guests.openCourses(accounts.map(({ id }) => id), clock.now() - COURSES_KEPT)
      // Later games need another click, so that a kept guest does not cost twice as much for ever.
      if (open.length === 0) await store.guests.wantCourses(guest.id, false, clock.now())
      const next = open.find(({ matchId }) => !current.skipped.has(`course ${matchId}`))
      if (next) return { key: `course ${next.matchId}`, matchId: next.matchId, account: accounts.find(({ id }) => id === next.accountId)! }
    }
    const accounts = teams.flatMap(({ others, players }) => (others?.courses ? players.flatMap(({ followed }) => followed) : []))
    if (accounts.length === 0) return null
    for (const { matchId, accountId, state } of await store.courses(accounts.map(({ id }) => id))) {
      const key = `course ${matchId}`
      if (state === 'open' && !current.skipped.has(key)) return { key, matchId, account: accounts.find(({ id }) => id === accountId)! }
    }
    return null
  }

  async function loadCourse(current: Run, matchId: string, account: AccountRow): Promise<void> {
    try {
      const { matchId: id, ...course } = readCourse(await send(current, 'team', (options) => riot.course(regionOfMatch(matchId, account.region), matchId, options)))
      if (id !== matchId) throw new SourceError('unexpected')
      await store.saveCourse(matchId, course, clock.now())
    } catch (error) {
      // Riot did answer: only this one is wrong, and nothing waits for it.
      if (!(error instanceof SourceError) || (error.problem !== 'notFound' && error.problem !== 'unexpected')) throw error
      if (error.problem === 'unexpected') await recordError(error.problem)
      await store.countCourseTry(matchId, clock.now())
    }
  }

  /** spec: SCOUT-006.S2 — does the most urgent thing. False when there is nothing left. */
  async function step(current: Run): Promise<boolean> {
    current.opened = false
    await untilReady(ready, current.stop.signal, !riot.canAsk())
    const { teams } = await plan()
    const accounts = accountsOf(teams)
    // An account in two teams is judged once, by what all of them ask for, like everywhere else.
    const looks = new Map(accountsOf(teams, true).map((each) => [each.account.id, each]))
    const lookOf = ({ id }: AccountRow) => looks.get(id)!

    // spec: SCOUT-008.S6 — a team is as old as the oldest look at one of its players.
    for (const each of teams) {
      const { team, players, renewedAt, others, guest } = each
      if (others || guest) continue
      const followed = players.flatMap(({ followed, left }) => [...followed, ...left])
      if (followed.some((account) => isToAsk(account, lookOf(account)))) continue
      const found = followed.filter(({ notFound }) => !notFound)
      if (found.some(({ checkedAt }) => checkedAt === null)) continue
      const at = found.length > 0 ? Math.min(...found.map(({ checkedAt }) => checkedAt!)) : clock.now()
      const isClicked = renewedAt !== null && renewedAt > (team.lookedAt ?? 0)
      if (team.lookedAt === null || isClicked || (found.length > 0 && at > team.lookedAt)) {
        await store.teams.looked(team.id, at)
        changed()
      }
    }

    if (!riot.canAsk()) {
      if (await hasWork(teams)) stopped = 'key'
      return false
    }

    /** Before the first thing that is asked for. */
    const begin = (team: Planned, accountIds: string[]) => {
      const isOther = inTurn?.team.id !== team.team.id
      inTurn = team
      current.ofTeam = accountIds.some((id) => looks.get(id)?.ofTeam)
      const guests = teams.filter(({ guest }) => guest)
      const rest = teams.filter(({ guest }) => !guest)
      loadLog.begin({
        teams: rest.length,
        players: rest.reduce((sum, { players }) => sum + players.length, 0),
        ...(guests.length > 0 && { guests: guests.length }),
        accounts: accounts.length,
      })
      // Before the first request, so that the status bar does not wait for its answer. spec: SET-028.S2
      if (isOther) changed()
    }
    /** The first team, by urgency, that the account belongs to. */
    const teamOf = (accountId: string) => teams.find(({ players }) => players.some(({ followed }) => followed.some(({ id }) => id === accountId)))!
    const waiting = accounts.filter((each) => needsLookup(each.account, each) && !current.skipped.has(`lookup ${each.account.id}`))
    const lookup = waiting.find(({ account }) => account.nameCheckedAt === null) ?? waiting[0]
    if (lookup) {
      begin(teamOf(lookup.account.id), [lookup.account.id])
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
      begin(teamOf(ranked.account.id), [ranked.account.id])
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
          (each) => each.puuid !== null && isDue(each, lookOf(each)) && !current.skipped.has(`list ${each.id}`),
        )
        if (due.length === 0) continue
        begin(team, due.map(({ id }) => id))
        await list(current, team, player, due, lookOf)
        return true
      }
    }

    const job = await nextJob(teams, current.tried)
    if (!job) {
      const course = await nextCourse(teams, current)
      if (!course) return false
      begin(teamOf(course.account.id), [course.account.id])
      await attempt(current, course.key, () => loadCourse(current, course.matchId, course.account))
      current.skipped.add(course.key)
      return true
    }
    const { matchId, wantedBy } = job
    begin(teamOf(wantedBy[0]!.id), wantedBy.map(({ id }) => id))
    await attempt(current, `match ${matchId}`, () => loadMatch(current, matchId, wantedBy), { matchId })
    // Only now, so that a wait that was ended early does not count.
    current.tried.add(matchId)
    return true
  }

  /** What is open for each player of each team, and how far they are. */
  async function queuesOf(teams: Planned[], open: Job[]) {
    const whole = wholeOf(teams)
    const queues = []
    for (const team of teams) {
      const players = []
      for (const player of team.players) {
        const { first, rest } = await wantedOf(player, open, whole)
        const openOf = (id: string) => [...first, ...rest].filter(({ accountId }) => accountId === id).length
        const byAccount = player.followed.map((account) => ({ account, open: openOf(account.id) }))
        players.push({ player, first, rest, byAccount })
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

    interface Next {
      account: AccountRow
      matchId: string | null
    }
    const places = new Map<string, number>()
    const left: { loaded: number; first: Next[]; rest: Next[] }[][] = []
    for (const players of queues) {
      const inTeam = []
      for (const { player, first, rest } of players) {
        const next = ({ matchId, accountId }: Job): Next => ({ account: player.followed.find(({ id }) => id === accountId)!, matchId })
        const loaded = await loadedOf(player)
        const queue = { loaded, first: first.map(next), rest: rest.map(next) }
        // How many matches a new account brings is not known before its list, which comes within seconds.
        const fresh = player.followed.filter((each) => each.checkedAt === null && accounts.some(({ account, ...look }) => account.id === each.id && isDue(each, look)))
        for (let i = 0; fresh.length > 0 && i < TEAM_GAMES - loaded - first.length; i++) {
          queue.first.push({ account: fresh[i % fresh.length]!, matchId: null })
        }
        inTeam.push(queue)
      }
      left.push(inTeam)
    }
    for (const round of ['first', 'rest'] as const) {
      for (const inTeam of left) {
        const at = new Map(inTeam.map((queue) => [queue, 0]))
        for (;;) {
          let player: (typeof inTeam)[number] | undefined
          for (const queue of inTeam) if (at.get(queue)! < queue[round].length && (!player || queue.loaded < player.loaded)) player = queue
          if (!player) break
          const { account, matchId } = player[round][at.get(player)!]!
          at.set(player, at.get(player)! + 1)
          const place = ask(account, matchId === null ? undefined : places.get(matchId))
          if (matchId !== null) places.set(matchId, place)
          player.loaded++
        }
      }
    }
    return new Map([...last].map(([id, { cluster, place }]) => [id, clock.now() + riot.timeFor(cluster, place, 'team')]))
  }

  async function hasWork(teams: Planned[]): Promise<boolean> {
    return accountsOf(teams, true).some(isLooking) || (await nextJob(teams, new Set())) !== null
  }

  async function work(current: Run): Promise<void> {
    do {
      again = false
      stopped = null
      retryAt = null
      Object.assign(current, { skipped: new Set(), tried: new Set(), lists: new Map(), faults: 0 })
      try {
        for (let more = true; more && !held; ) {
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
    if (held) return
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
      opened: false,
      doubted: [],
      faults: 0,
      delivered: false,
      answered: false,
      ofTeam: false,
    }
    run = current
    // So that a wait ends and the screen says what the team waits for.
    const stopListening = sync.onStart(() => current.wake.abort())
    done = work(current)
      .catch((error: unknown) => {
        if (current.stop.signal.aborted) return
        // A full disk, say: asking again every minute would repeat the same requests for nothing.
        retryAt = pauseFor(clock.now(), ERROR_PAUSE)
        logError('teams', error)
      })
      .finally(() => {
        loadLog.end(current.stop.signal.aborted ? 'stopped' : stopped ? 'gaveUp' : 'done')
        stopListening()
        run = undefined
        inTurn = undefined
        if (current.stop.signal.aborted) return
        changed()
        if (current.answered) loaded?.()
        // A page that was opened when this run had nearly ended.
        if (current.opened && retryAt === null) start()
      })
  }

  /** Whether somebody who is planned is to be looked at. */
  const anyDue = async (isMeant: (accountId: string) => boolean) =>
    accountsOf((await plan()).teams).some((each) => isMeant(each.account.id) && isToAsk(each.account, each))

  return {
    start,

    /** The team whose players are being loaded or the guest, and the accounts. spec: SET-028 */
    fetching: () =>
      run && inTurn && loadLog.isOpen()
        ? {
            kind: inTurn.guest ? ('guest' as const) : inTurn.others ? ('others' as const) : ('team' as const),
            name: inTurn.team.name,
            accountIds: inTurn.players.flatMap(({ followed }) => followed.map(({ id }) => id)),
          }
        : null,

    /**
     * spec: SCOUT-008.S5, SCOUT-051, ACC-008.S8 — whether a load is to be started by itself now: somebody is due, or the
     * last one did not get through.
     */
    async wantsRun(): Promise<boolean> {
      if (held || run !== undefined || !riot.canAsk()) return false
      if (retryAt !== null) return !isPaused(retryAt, clock.now())
      return anyDue((id) => !isPaused(rested.get(id), clock.now()))
    },

    /** The accounts whose page is open now, until the next call. spec: SCOUT-008.S1, SCOUT-008.S7 */
    async show(accountIds: string[]): Promise<void> {
      shown = new Set(accountIds)
      // Only when one of them is due, so that opening a page again and again does not try failed matches again.
      if (shown.size === 0 || !(await anyDue((id) => shown.has(id)))) return
      // A running load is not disturbed: it looks at who is shown before each step. `start` would throw away what it
      // has listed, and try again what failed.
      if (run) run.opened = true
      else start()
    },

    /** There is something more to load. A running load is not disturbed, as in `show`. spec: TEAM-006 */
    goOn(): void {
      if (run) run.opened = true
      else start()
    },

    /** The accounts of the own teams that something is still to come from, whoever loads it. spec: TEAM-005, TEAM-006 */
    async wishes(): Promise<Wish[]> {
      const { teams, open } = await plan()
      // Nor what only a guest wants. spec: LOOK-003.S4
      const own = teams.filter(({ others, guest }) => !others && !guest)
      const whole = wholeOf(own)
      const loading = new Set<string>()
      for (const player of own.flatMap(({ players }) => players)) {
        const { first, rest } = await wantedOf({ ...player, followed: [...player.followed, ...player.left] }, open, whole)
        for (const { accountId } of [...first, ...rest]) loading.add(accountId)
      }
      // Without a key what is left on a list does not count: it comes with the next look of somebody else.
      return accountsOf(own, true).flatMap(({ account, ...look }) =>
        isLooking({ account, ...look }) || (riot.canAsk() && loading.has(account.id)) ? [{ accountId: account.id, whole: look.wholeSeason, mine: isMine(account, look) }] : [],
      )
    },

    /** spec: SCOUT-008.S3, SCOUT-022 — with `wholeSeason` from now on every match of the season. */
    async renew(teamId: string, wholeSeason = false): Promise<void> {
      await store.teams.renew(teamId, clock.now(), wholeSeason)
      start()
    },

    /** Ends waits at once. `start` goes on where it was. */
    async stop(): Promise<void> {
      again = false
      run?.stop.abort()
      await done
    },

    /** spec: SET-024.S2 — resolves when what is being loaded is stored. Nothing starts until `resume`. */
    async finish(): Promise<void> {
      held = true
      run?.wake.abort()
      await done
    },

    resume(): void {
      held = false
      start()
    },

    isRunning: () => run !== undefined,
    /** Resolves when nothing of the teams is being loaded. */
    idle: () => done,

    /** spec: SCOUT-007 */
    async state(): Promise<TeamLoadState> {
      const { teams, followed, open } = await plan()
      const accounts = new Map<string, AccountLoad>()
      // One question for all of them, because the archive holds many.
      const stored = await store.storedMatches(followed.map(({ id }) => id))
      for (const { id, notFound, checkedAt } of followed) {
        const looked = notFound || checkedAt !== null
        accounts.set(id, { open: 0, loaded: stored.get(id)!, notFound, looked, planned: false, looking: false, doneAt: null, since: forOthers?.().waitsSince([id]) ?? null })
      }
      for (const each of accountsOf(teams, true)) Object.assign(accounts.get(each.account.id)!, { planned: true, looking: isLooking(each) })
      const isHere = new Set(accountsOf(teams).map(({ account }) => account.id))

      const queues = await queuesOf(teams, open)
      for (const { account, open } of queues.flat().flatMap((player) => player.byAccount)) {
        const each = accounts.get(account.id)!
        each.open = Math.max(each.open, open)
      }

      const isOpen = (each: AccountLoad) => each.looking || each.open > 0
      /** What is left of these accounts, and why it does not come at the moment. */
      const howIs = (ids: string[], ofGuests: boolean) => {
        const left = ids.filter((id) => isOpen(accounts.get(id)!))
        let waiting: TeamWait | null = null
        if (left.length > 0) {
          const ofOthers = forOthers?.().isElsewhere(left) ? 'elsewhere' : 'others'
          // Nobody else is asked for a guest. spec: LOOK-003.S4
          if (!riot.canAsk()) waiting = hasOthers?.() && !ofGuests ? ofOthers : 'key'
          // spec: TEAM-006.S3
          else if (left.every((id) => !isHere.has(id))) waiting = ofOthers
          else if (sync.isRunning()) waiting = 'ownUpdate'
          else if (riot.waitingUntil() !== null) waiting = 'riot'
          // A run that goes on has not given up yet.
          else if (!run) waiting = stopped
        }
        return { running: left.length > 0 && run !== undefined, waiting }
      }
      const idsOf = (planned: Planned[]) => accountsOf(planned, true).map(({ account }) => account.id)
      const ofTeams = howIs(idsOf(teams.filter(({ guest }) => !guest)), false)
      const guests = howIs(idsOf(teams.filter(({ guest }) => guest)), true)
      // A pause that Riot asked for has an end, so the estimate goes on through it.
      if ((ofTeams.running || guests.running) && riot.canAsk() && !sync.isRunning()) {
        for (const [accountId, time] of await estimate(teams, queues)) accounts.get(accountId)!.doneAt = time
      }
      return { ...ofTeams, guests, accounts }
    },
  }
}

export type TeamLoad = ReturnType<typeof createTeamLoad>
