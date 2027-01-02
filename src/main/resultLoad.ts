// Looks for the games of a match at Riot. spec: MATCH-009, MATCH-011, MATCH-012
import type { Fixture } from '../core/fixture'
import { numberOf, regionOfMatch, type Match } from '../core/match'
import { dayWindow, NEEDED, playedOf, withPlayed, type Ban, type Played, type RiotResults } from '../core/results'
import type { AccountRow, Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { readBans, readMatch, type Riot } from '../sources/riot'
import { createLoadLog, logError, logWord } from './log'
import { isOwnShown } from './roster'
import { linksTo } from './sync'

/** spec: MATCH-011 */
const EVERY = 10 * 60_000
/** How often it checks whether something is due. Most of the time nothing is. */
const CHECK = 60_000
/** spec: MATCH-011.S2, MATCH-011.S6 */
const TRIES = 3

type Trouble = NonNullable<RiotResults['problem']>
/** How many tries in a row did not work, and when the last one was counted. Clicks in between do not count. */
interface Tries {
  tries: number
  countedAt: number
}
interface Failure extends Tries {
  problem: Trouble
  /** When it is tried again by itself. */
  next: number
}
/** `asked`: whether Riot was asked for something. If not, it goes on as soon as it can. */
interface End {
  problem: Trouble | null
  asked: boolean
  /** Games that were found. */
  found?: number
}

interface Parts {
  store: Store
  riot: Pick<Riot, 'tournamentGames' | 'match' | 'isRejected'>
  clock: Clock
  /** Somebody else writes this match right now, so that nothing can be filled in here. It waits until nobody does. spec: TEAM-008, A-379 */
  isWrittenElsewhere?(match: string): boolean
  changed(): void
}

/** `start` can be called at any time, and as often as wanted: it only asks when something is due. */
export function createResultLoad({ store, riot, clock, isWrittenElsewhere, changed }: Parts) {
  let run: AbortController | undefined
  let again = false
  let done: Promise<void> = Promise.resolve()
  let timer: NodeJS.Timeout | undefined
  /** spec: SET-024.S2 — no further match is looked for. */
  let held = false
  /** Matches the player wants to be looked for now. */
  const wanted = new Set<string>()
  /** Read since the app was started, also those of other matches (MATCH-011.S5). */
  const read = new Map<string, { match: Match; bans: Ban[] }>()
  /** Games that a match does not wait for any more, each behind the key of the match. */
  const dropped = new Set<string>()
  /** What held up the last look for a match, by `keyOf`. */
  const failed = new Map<string, Failure>()
  let looking: string | null = null
  /** The enemy of the match that is being looked for. spec: SET-028 */
  let enemyName = ''
  // spec: SET-015
  const loadLog = createLoadLog('results', 'matches')

  /** A match with another day or another team is looked for as if it was new. spec: MATCH-011.S4 */
  const keyOf = ({ id, date, team }: Fixture) => [id, date, team.id].join(' ')
  const hasBegun = ({ date, team }: Fixture) => team.id !== null && clock.now() >= dayWindow(date).from

  /** spec: MATCH-011 */
  function isDue(fixture: Fixture, lookedAt: number | null): boolean {
    if (!hasBegun(fixture)) return false
    if (wanted.has(fixture.id)) return true
    const failure = failed.get(keyOf(fixture))
    if (failure) return clock.now() >= failure.next
    if (lookedAt === null) return true
    return lookedAt < dayWindow(fixture.date).to && clock.now() - lookedAt >= EVERY
  }

  const triesBefore = (fixture: Fixture): Tries => failed.get(keyOf(fixture)) ?? { tries: 0, countedAt: 0 }
  /** With the one that begins now. After the day it counts from the beginning again. spec: MATCH-011.S2 */
  function triesNow(fixture: Fixture): Tries {
    const now = clock.now()
    const { to } = dayWindow(fixture.date)
    const { tries, countedAt } = triesBefore(fixture)
    if (tries === 0 || countedAt >= to !== now >= to) return { tries: 1, countedAt: now }
    return now - countedAt >= EVERY ? { tries: tries + 1, countedAt: now } : { tries, countedAt }
  }

  function failureOf(fixture: Fixture, { tries, countedAt }: Tries, problem: Trouble): Failure {
    const isGivenUp = tries >= TRIES && countedAt >= dayWindow(fixture.date).to
    return { problem, next: isGivenUp ? Infinity : clock.now() + EVERY, tries, countedAt }
  }

  /** All accounts of each player, for those that have any. */
  async function playersOf(team: StoredTeam): Promise<AccountRow[][]> {
    const sidebar = (await store.accounts()).filter(isOwnShown)
    return team.players.map(({ me, accounts }) => (me ? sidebar : accounts)).filter((accounts) => accounts.length > 0)
  }

  /** An error that says nothing about the other requests, so that the look goes on without this answer. */
  const isOnlyThis = (error: unknown): error is SourceError =>
    error instanceof SourceError && ['notFound', 'unexpected', 'server', 'timeout'].includes(error.problem)

  /** The games of one player. With a problem when an account is missing, because then some can be missing as well. */
  async function listOf(accounts: AccountRow[], date: string, signal: AbortSignal) {
    const ids: string[] = []
    let problem: Trouble | null = null
    for (const { region, puuid, notFound } of accounts) {
      if (puuid === null) {
        // Nobody plays with a Riot ID that does not exist.
        if (!notFound) problem ??= 'players'
        continue
      }
      try {
        ids.push(...(await riot.tournamentGames(region, puuid, dayWindow(date), { priority: 'match', signal })))
      } catch (error) {
        if (!isOnlyThis(error)) throw error
        if (error.problem !== 'notFound') logWord('riot', error.problem)
        problem = error.problem === 'notFound' ? 'players' : 'riot'
      }
    }
    return { ids, problem }
  }

  /** It is a game of the players as well, and can be opened at once. Without that the result is there all the same. spec: MATCH-014.S3 */
  async function keep(id: string, match: Match, unknown: string | null) {
    try {
      const links = linksTo(match, await store.allAccounts())
      if (unknown === null) await store.linkMatch(id, links, clock.now())
      else await store.saveMatch(match, unknown, links, clock.now())
    } catch (error) {
      logError('data', error)
    }
  }

  /** Null when Riot does not deliver it. */
  async function gameOf(id: string, account: AccountRow, signal: AbortSignal) {
    const known = read.get(id)
    if (known) return known
    try {
      // One that was loaded for a player already is not asked for again. A refusal of a single game says nothing about the key.
      const stored = await store.rawMatch(id)
      const text = stored ?? (await riot.match(regionOfMatch(id, account.region), id, { signal, once: true }))
      const game = { match: readMatch(text), bans: readBans(text) }
      await keep(id, game.match, stored === null ? text : null)
      read.set(id, game)
      return game
    } catch (error) {
      if (!isOnlyThis(error)) throw error
      if (error.problem !== 'notFound') logWord('riot', error.problem)
      return null
    }
  }

  /**
   * Stores what it finds, and returns what held it up. What comes after something that is missing waits for it, so that
   * every game gets its right number, until the last try. spec: MATCH-011.S6
   */
  async function look(fixture: Fixture, own: StoredTeam, enemy: StoredTeam, isLast: boolean, signal: AbortSignal): Promise<End> {
    const [ours, theirs] = [await playersOf(own), await playersOf(enemy)]
    const known = ours.filter((accounts) => accounts.some(({ puuid }) => puuid !== null)).sort((a, b) => a.length - b.length)
    const [first] = known.flat()
    if (!first || theirs.length === 0) return { problem: 'players', asked: false }

    // spec: MATCH-011.S5 — a game that counts has so many of us that it is in one of these lists.
    let lists = ours.length - Math.min(NEEDED.ours, ours.length) + 1
    let problem: Trouble | null = null
    const ids = new Set<string>()
    for (const accounts of known) {
      if (lists === 0) break
      const list = await listOf(accounts, fixture.date, signal)
      for (const id of list.ids) ids.add(id)
      if (list.problem) problem = list.problem
      else lists--
    }
    problem = lists === 0 ? null : (problem ?? 'players')

    // Read only now, because another match may have taken some of them.
    const taken = new Set([...(await store.fixtures.looks()).values()].flatMap((each) => each.taken))
    const played: Played[] = []
    // Without all lists nobody knows what is missing.
    let waits = lists > 0 && !isLast
    for (const id of [...ids].sort((a, b) => numberOf(a) - numberOf(b))) {
      if (taken.has(id)) continue
      const game = await gameOf(id, first, signal)
      const place = `${keyOf(fixture)} ${id}`
      if (!game && isLast) dropped.add(place)
      // It could be an earlier game of this match.
      if (!game && !dropped.has(place)) waits = true
      const found = game && playedOf(game.match, game.bans, ours, theirs)
      if (found && !waits) played.push(found)
    }
    if (waits) problem ??= 'riot'
    const found = played.map(({ id }) => id)
    await store.fixtures.finishLook(fixture, found, problem === null, (games) => withPlayed(games, played), clock.now())
    return { problem, asked: true, found: found.length }
  }

  async function work(signal: AbortSignal): Promise<void> {
    do {
      again = false
      const teams = await store.teams.list()
      const own = teams.find(({ kind }) => kind === 'own')
      if (!own) return
      const looks = await store.fixtures.looks()
      let isOffline = false
      for (const fixture of await store.fixtures.list()) {
        signal.throwIfAborted()
        if (held) return
        const enemy = teams.find(({ id }) => id === fixture.team.id)
        if (isWrittenElsewhere?.(fixture.id)) {
          if (wanted.delete(fixture.id)) changed()
          continue
        }
        if (!enemy || !isDue(fixture, looks.get(fixture.id)?.at ?? null)) continue
        const isWanted = wanted.delete(fixture.id)
        looking = fixture.id
        const counted = triesNow(fixture)
        let end: End = { problem: 'offline', asked: false }
        // Not for the tries every minute that cannot ask anything.
        enemyName = enemy.name
        const isBegun = (isWanted || failed.get(keyOf(fixture))?.next !== 0) && loadLog.begin({ team: await store.numberOf('team', enemy.id) })
        if (isBegun) changed()
        try {
          // Without a connection one try is enough for all of them.
          if (!isOffline) end = await look(fixture, own, enemy, counted.tries >= TRIES, signal)
        } catch (error) {
          if (!(error instanceof SourceError)) throw error
          logWord('riot', error.problem)
          isOffline = error.problem === 'offline'
          end = error.problem === 'rejected' ? { problem: 'key', asked: false } : { problem: isOffline ? 'offline' : 'riot', asked: !isOffline }
        } finally {
          looking = null
        }
        loadLog.count(end.found ?? 0)
        loadLog.end(end.problem === null ? 'done' : 'gaveUp')
        // Every minute the same problem is no news.
        const isNews = isWanted || end.problem === null || end.problem !== failed.get(keyOf(fixture))?.problem
        if (end.problem === null) failed.delete(keyOf(fixture))
        else if (end.asked) failed.set(keyOf(fixture), failureOf(fixture, counted, end.problem))
        else failed.set(keyOf(fixture), { ...triesBefore(fixture), problem: end.problem, next: 0 })
        if (isNews || end.asked || isBegun) changed()
      }
    } while (again && !held)
  }

  function start(): void {
    if (held) return
    if (run) {
      again = true
      return
    }
    const current = new AbortController()
    run = current
    done = work(current.signal)
      .catch((error: unknown) => {
        if (!current.signal.aborted) logError('results', error)
      })
      .finally(() => {
        loadLog.end(current.signal.aborted ? 'stopped' : 'gaveUp')
        run = undefined
      })
  }

  return {
    start,

    /** Now, and from then on whenever something is due, until `stop`. spec: MATCH-011 */
    watch(): void {
      start()
      timer ??= setInterval(start, CHECK)
    },

    /** spec: MATCH-012.S4 */
    async lookNow(fixtureId: string): Promise<void> {
      wanted.add(fixtureId)
      changed()
      start()
    },

    async stop(): Promise<void> {
      clearInterval(timer)
      again = false
      run?.abort()
      await done
    },

    /** spec: SET-024.S2 — resolves when what is being looked for is stored. Nothing starts until `resume`. */
    async finish(): Promise<void> {
      held = true
      await done
    },

    resume(): void {
      held = false
      start()
    },

    isRunning: () => run !== undefined,
    /** The enemy whose games are being looked for at Riot. spec: SET-028 */
    fetching: () => (loadLog.isOpen() ? enemyName : null),

    /** spec: MATCH-012 — null before the match day, and for a match of which nothing can be looked for. */
    async getResults(fixtureId: string): Promise<RiotResults | null> {
      const fixture = (await store.fixtures.list()).find(({ id }) => id === fixtureId)
      const hasOwn = (await store.teams.list()).some(({ kind }) => kind === 'own')
      if (!fixture || !hasBegun(fixture) || !hasOwn) return null
      return {
        found: fixture.games.filter(({ riotGame }) => riotGame).length,
        lookedAt: (await store.fixtures.looks()).get(fixtureId)?.at ?? null,
        looking: looking === fixtureId || wanted.has(fixtureId),
        problem: failed.get(keyOf(fixture))?.problem ?? null,
      }
    },
  }
}

export type ResultLoad = ReturnType<typeof createResultLoad>
