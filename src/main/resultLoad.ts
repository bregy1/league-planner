// Looks for the games of a match at Riot. spec: MATCH-009, MATCH-011, MATCH-012
import type { Fixture } from '../core/fixture'
import { regionOfMatch, type Match } from '../core/match'
import { dayWindow, NEEDED, playedOf, withPlayed, type Ban, type Played, type RiotResults } from '../core/results'
import { dayOf } from '../core/team'
import type { AccountRow, Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { readBans, readMatch, type Riot } from '../sources/riot'
import { isOwnShown } from './roster'

/** spec: MATCH-011 */
const EVERY = 10 * 60_000

interface Parts {
  store: Store
  riot: Pick<Riot, 'tournamentGames' | 'match' | 'isRejected'>
  clock: Clock
  changed(): void
}

/** `start` can be called at any time, and as often as wanted: it only asks when something is due. */
export function createResultLoad({ store, riot, clock, changed }: Parts) {
  let run: AbortController | undefined
  let again = false
  let done: Promise<void> = Promise.resolve()
  /** Matches the player wants to be looked for now. */
  const wanted = new Set<string>()
  /** Read since the app was started, also those of other matches (MATCH-011.S5). */
  const read = new Map<string, { match: Match; bans: Ban[] }>()
  /** Why the last look for a match did not work, and when that was. */
  const failed = new Map<string, { problem: NonNullable<RiotResults['problem']>; at: number }>()
  let looking: string | null = null

  const hasBegun = ({ date, team }: Fixture) => team.id !== null && date <= dayOf(clock.now())

  /** spec: MATCH-011 */
  function isDue(fixture: Fixture, lookedAt: number | null): boolean {
    if (!hasBegun(fixture)) return false
    if (wanted.has(fixture.id)) return true
    const failure = failed.get(fixture.id)
    // In the other cases nothing is sent, so it goes on as soon as it can.
    if (failure) return failure.problem !== 'riot' || clock.now() - failure.at >= EVERY
    if (lookedAt === null) return true
    return lookedAt < dayWindow(fixture.date).to && clock.now() - lookedAt >= EVERY
  }

  /** All accounts of each player, for those that have any. */
  async function playersOf(team: StoredTeam): Promise<AccountRow[][]> {
    const sidebar = (await store.accounts()).filter(isOwnShown)
    return team.players.map(({ me, accounts }) => (me ? sidebar : accounts)).filter((accounts) => accounts.length > 0)
  }

  async function listed(accounts: AccountRow[], date: string, signal: AbortSignal): Promise<string[]> {
    const ids: string[] = []
    for (const { region, puuid } of accounts) {
      if (puuid === null) continue
      try {
        ids.push(...(await riot.tournamentGames(region, puuid, dayWindow(date), { priority: 'match', signal })))
      } catch (error) {
        // Riot does not know this account any more. The others may be enough.
        if (!(error instanceof SourceError) || error.problem !== 'notFound') throw error
      }
    }
    return ids
  }

  async function gameOf(id: string, account: AccountRow, signal: AbortSignal) {
    const known = read.get(id)
    if (known) return known
    try {
      // A refusal of a single game says nothing about the key.
      const text = await riot.match(regionOfMatch(id, account.region), id, { signal, once: true })
      const game = { match: readMatch(text), bans: readBans(text) }
      read.set(id, game)
      return game
    } catch (error) {
      if (error instanceof SourceError && (error.problem === 'notFound' || error.problem === 'unexpected')) return null
      throw error
    }
  }

  /** False when nobody could be asked for yet. */
  async function look(fixture: Fixture, signal: AbortSignal): Promise<boolean> {
    const teams = await store.teams.list()
    const own = teams.find(({ kind }) => kind === 'own')
    const enemy = teams.find(({ id }) => id === fixture.team.id)
    if (!own || !enemy) return true
    const [ours, theirs] = [await playersOf(own), await playersOf(enemy)]
    if (theirs.length === 0) return false
    // spec: MATCH-011.S5 — a game that counts has so many of us that it is in one of these lists.
    const known = ours.filter((accounts) => accounts.some(({ puuid }) => puuid !== null)).sort((a, b) => a.length - b.length)
    const asked = known.slice(0, ours.length - Math.min(NEEDED.ours, ours.length) + 1).flat()
    if (asked.length === 0) return false

    const ids = new Set(await listed(asked, fixture.date, signal))
    // Read only now, because another match may have taken some of them.
    const taken = new Set([...(await store.fixtures.looks()).values()].flatMap((each) => each.taken))
    const played: Played[] = []
    for (const id of ids) {
      if (taken.has(id)) continue
      const game = await gameOf(id, asked[0]!, signal)
      const found = game && playedOf(game.match, game.bans, ours, theirs)
      if (found) played.push(found)
    }
    const found = played.map(({ id }) => id)
    await store.fixtures.finishLook(fixture, found, (games) => withPlayed(games, played), clock.now())
    return true
  }

  async function work(signal: AbortSignal): Promise<void> {
    do {
      again = false
      const looks = await store.fixtures.looks()
      for (const fixture of await store.fixtures.list()) {
        signal.throwIfAborted()
        const { id } = fixture
        if (!isDue(fixture, looks.get(id)?.at ?? null)) continue
        const isWanted = wanted.delete(id)
        looking = id
        if (isWanted) changed()
        let problem: RiotResults['problem'] = null
        try {
          if (!(await look(fixture, signal))) problem = 'players'
        } catch (error) {
          if (!(error instanceof SourceError)) throw error
          problem = error.problem === 'rejected' ? 'key' : error.problem === 'offline' ? 'offline' : 'riot'
        } finally {
          looking = null
        }
        // Every minute the same problem is no news.
        const isNews = isWanted || problem === null || problem !== failed.get(id)?.problem
        if (problem === null) failed.delete(id)
        else failed.set(id, { problem, at: clock.now() })
        if (isNews) changed()
      }
    } while (again)
  }

  function start(): void {
    if (run) {
      again = true
      return
    }
    const current = new AbortController()
    run = current
    done = work(current.signal)
      .catch((error: unknown) => {
        if (!current.signal.aborted) console.error(error)
      })
      .finally(() => (run = undefined))
  }

  return {
    start,

    /** spec: MATCH-012.S4 */
    async lookNow(fixtureId: string): Promise<void> {
      wanted.add(fixtureId)
      start()
    },

    async stop(): Promise<void> {
      again = false
      run?.abort()
      await done
    },

    isRunning: () => run !== undefined,

    /** spec: MATCH-012 — null before the match day, and for a match of which nothing can be looked for. */
    async getResults(fixtureId: string): Promise<RiotResults | null> {
      const fixture = (await store.fixtures.list()).find(({ id }) => id === fixtureId)
      const hasOwn = (await store.teams.list()).some(({ kind }) => kind === 'own')
      if (!fixture || !hasBegun(fixture) || !hasOwn) return null
      return {
        found: fixture.games.filter(({ riotGame }) => riotGame).length,
        lookedAt: (await store.fixtures.looks()).get(fixtureId)?.at ?? null,
        looking: looking === fixtureId || wanted.has(fixtureId),
        problem: failed.get(fixtureId)?.problem ?? null,
      }
    },
  }
}

export type ResultLoad = ReturnType<typeof createResultLoad>
