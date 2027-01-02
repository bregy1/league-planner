// The tournament games of the teams on SCR-facts. spec: SCOUT-054 to SCOUT-061
import { OWN_TEAM } from '../core/analysis'
import { KIT_NAMES, type DatedKit } from '../core/kits'
import type { Role } from '../core/match'
import { adviceFor, entryOf, linesOf, statsOf, summaryOf, type GameLine, type MatchGames, type Opener, type Seat, type TournamentGame, type TournamentPage, type TournamentStats } from '../core/tournament'
import type { AccountRow, Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { StoredGame } from '../data/tournament'
import type { Clock } from '../sources/limiter'
import type { Riot } from '../sources/riot'
import { COURSES_KEPT } from './courseLoad'
import { championLabels } from './labels'
import { logError } from './log'
import type { MinuteLoad } from './minuteLoad'
import { isOwnShown } from './roster'

interface Parts {
  store: Store
  riot: Pick<Riot, 'canAsk'>
  minuteLoad: Pick<MinuteLoad, 'load' | 'cancel' | 'left' | 'timeFor' | 'state'>
  clock: Clock
  /** What the champions can do, as it came with the app. */
  shipped: DatedKit[]
}

export function createTournament({ store, riot, minuteLoad, clock, shipped }: Parts) {
  /** Those that are still there, in the order in which they were asked for. */
  async function teamsOf(teamIds: string[]): Promise<StoredTeam[]> {
    const stored = await store.teams.list()
    const found = teamIds.flatMap((id) => stored.find((team) => team.id === id || (id === OWN_TEAM && team.kind === 'own')) ?? [])
    return [...new Set(found)]
  }

  /** With all accounts of everybody, substitutes as well. spec: SCOUT-054.S2 */
  async function accountsOf({ players }: StoredTeam): Promise<AccountRow[][]> {
    // spec: SCOUT-003 — the player of the app stands for the accounts in the sidebar.
    const sidebar = players.some(({ me }) => me) ? (await store.accounts()).filter(isOwnShown) : []
    return players.map(({ me, accounts }) => (me ? sidebar : accounts))
  }
  async function gamesOf(team: StoredTeam): Promise<StoredGame[]> {
    const players = await accountsOf(team)
    return store.tournament.games(players.map((accounts) => accounts.map(({ id }) => id)), (error) => logError('data', error))
  }

  /** By whom the games of a team can be opened. */
  async function openersOf(team: StoredTeam): Promise<Opener[]> {
    const accounts = await accountsOf(team)
    return team.players.map(({ id, name, me }, i) => ({ id, name, me, accountIds: accounts[i]!.map((account) => account.id) }))
  }
  /** What the player of the app plays: as entered in the own team, or the most often. Null: nobody knows. */
  async function myRole(teams: StoredTeam[]): Promise<Role | null> {
    const entered = teams.flatMap(({ players }) => players).find(({ me }) => me)?.role
    if (entered) return entered
    const counts = new Map<Role, number>()
    for (const { role } of await store.games((await store.accounts()).filter(isOwnShown).map(({ id }) => id))) if (role) counts.set(role, (counts.get(role) ?? 0) + 1)
    return [...counts].reduce<[Role | null, number]>((most, each) => (each[1] > most[1] ? each : most), [null, 0])[0]
  }
  const named = (champions: { id: number; name: string }[], wanted: Iterable<number>) => {
    const names = new Map(champions.map(({ id, name }) => [id, name]))
    return [...new Set(wanted)].map((id) => ({ id, name: names.get(id) ?? KIT_NAMES.get(id) ?? `${id}` }))
  }

  /** Games that both teams played against each other are only there once. `open`: Riot may still have their minutes. */
  function openIn(games: TournamentGame[]): string[] {
    const since = clock.now() - COURSES_KEPT
    return [...new Set(games.flatMap(({ riotId, minutes, startedAt }) => (minutes === 'open' && startedAt >= since ? [riotId] : [])))]
  }

  const inLine = ({ us, them }: GameLine) => [...us, ...them]
  const listedIn = ({ picked, bans, against, split, carry }: TournamentStats) =>
    [...picked, ...bans.champions, ...against.champions, ...split.rows.flatMap(({ champions }) => champions), ...carry.rows.flatMap(({ champions }) => champions)].map(({ championId }) => championId)

  return {
    /** spec: SCOUT-054 to SCOUT-061 */
    async getTournamentStats(teamIds: string[]): Promise<TournamentPage> {
      const shown = await teamsOf(teamIds)
      const labels = await championLabels(store, shipped)
      const games: StoredGame[][] = []
      for (const team of shown) games.push(await gamesOf(team))
      const role = await myRole(await store.teams.list())
      const openers = await Promise.all(shown.map(openersOf))
      const teams = shown.map(({ id }, i) => {
        const stats = statsOf(games[i]!, (championId) => labels(championId).has('late'))
        return { id, stats, summary: summaryOf(stats), games: linesOf(games[i]!, openers[i]!, role) }
      })
      const [us, them] = [shown.findIndex(({ kind }) => kind === 'own'), shown.findIndex(({ kind }) => kind !== 'own')]

      const open = openIn(games.flat())
      const left = minuteLoad.left(open)
      return {
        teams,
        advice: us >= 0 && them >= 0 ? adviceFor(teams[us]!.stats, teams[them]!.stats) : null,
        champions: named(await store.champions(), teams.flatMap(({ stats, games }) => [...listedIn(stats), ...games.flatMap(inLine)])),
        offer: open.length > 0 ? { games: open.length, ms: minuteLoad.timeFor(open) } : null,
        loading: left > 0 ? { left, ...(await minuteLoad.state()) } : null,
        hasKey: riot.canAsk(),
      }
    },

    /** spec: MATCH-014 */
    async getMatchGames(fixtureId: string): Promise<MatchGames> {
      const fixture = (await store.fixtures.list()).find(({ id }) => id === fixtureId)
      const filled = fixture?.games.filter(({ riotGame }) => riotGame !== undefined) ?? []
      const stored = await store.teams.list()
      const own = stored.find(({ kind }) => kind === 'own')
      if (filled.length === 0 || !own) return { games: [], champions: [] }
      const openers = await openersOf(own)
      const enemy = stored.find(({ id }) => id === fixture!.team?.id)
      const isOneOf = (people: Opener[]) => {
        const accountIds = new Set(people.flatMap(({ accountIds }) => accountIds))
        return ({ accountId }: Seat) => accountId !== null && accountIds.has(accountId)
      }
      const [isOurs, isTheirs] = [isOneOf(openers), isOneOf(enemy ? await openersOf(enemy) : [])]
      const seats = await store.tournament.seats(filled.map(({ riotGame }) => riotGame!))
      const role = await myRole(stored)
      const games = filled.toReversed().flatMap(({ number, riotGame }) => {
        const all = seats.get(riotGame!) ?? []
        // Somebody of ours can have helped out on the other side, or have played for them back then.
        const count = (side: number) => all.filter((seat) => (seat.side === side ? isOurs(seat) : isTheirs(seat))).length
        const side = [...new Set(all.map((seat) => seat.side))].reduce((most, each) => (count(each) > count(most) ? each : most), 0)
        const from = entryOf(all.filter((seat) => seat.side === side), all.filter((seat) => seat.side !== side), openers, role)
        return from ? [{ number, from }] : []
      })
      return { games, champions: named(await store.champions(), games.flatMap(({ from: { championId, enemyId } }) => (enemyId === null ? [championId] : [championId, enemyId]))) }
    },

    /** Asks Riot for the minutes of the games of these teams, one request for each. spec: SCOUT-056.S6 */
    async loadTournamentMinutes(teamIds: string[]): Promise<void> {
      for (const team of await teamsOf(teamIds)) {
        const [account] = (await accountsOf(team)).flat()
        if (!account) continue
        minuteLoad.load(openIn(await gamesOf(team)).map((riotId) => ({ riotId, region: account.region, accountId: account.id })))
      }
    },

    async stopTournamentMinutes(teamIds: string[]): Promise<void> {
      for (const team of await teamsOf(teamIds)) minuteLoad.cancel(openIn(await gamesOf(team)))
    },
  }
}

export type TournamentService = ReturnType<typeof createTournament>
