// The tournament games of the teams on SCR-facts. spec: SCOUT-054 to SCOUT-061
import { OWN_TEAM } from '../core/analysis'
import { KIT_NAMES, type DatedKit } from '../core/kits'
import { adviceFor, statsOf, summaryOf, type TournamentGame, type TournamentPage, type TournamentStats } from '../core/tournament'
import type { AccountRow, Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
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
  async function gamesOf(team: StoredTeam): Promise<TournamentGame[]> {
    const players = await accountsOf(team)
    return store.tournament.games(players.map((accounts) => accounts.map(({ id }) => id)), (error) => logError('data', error))
  }

  /** Games that both teams played against each other are only there once. `open`: Riot may still have their minutes. */
  function openIn(games: TournamentGame[]): string[] {
    const since = clock.now() - COURSES_KEPT
    return [...new Set(games.flatMap(({ riotId, minutes, startedAt }) => (minutes === 'open' && startedAt >= since ? [riotId] : [])))]
  }

  const listedIn = ({ picked, bans, against, split, carry }: TournamentStats) =>
    [...picked, ...bans.champions, ...against.champions, ...split.rows.flatMap(({ champions }) => champions), ...carry.rows.flatMap(({ champions }) => champions)].map(({ championId }) => championId)

  return {
    /** spec: SCOUT-054 to SCOUT-061 */
    async getTournamentStats(teamIds: string[]): Promise<TournamentPage> {
      const shown = await teamsOf(teamIds)
      const labels = await championLabels(store, shipped)
      const games: TournamentGame[][] = []
      for (const team of shown) games.push(await gamesOf(team))
      const teams = shown.map(({ id }, i) => {
        const stats = statsOf(games[i]!, (championId) => labels(championId).has('late'))
        return { id, stats, summary: summaryOf(stats) }
      })
      const [us, them] = [shown.findIndex(({ kind }) => kind === 'own'), shown.findIndex(({ kind }) => kind !== 'own')]

      const open = openIn(games.flat())
      const left = minuteLoad.left(open)
      const listed = new Set(teams.flatMap(({ stats }) => listedIn(stats)))
      const names = new Map((await store.champions()).map(({ id, name }) => [id, name]))
      return {
        teams,
        advice: us >= 0 && them >= 0 ? adviceFor(teams[us]!.stats, teams[them]!.stats) : null,
        champions: [...listed].map((id) => ({ id, name: names.get(id) ?? KIT_NAMES.get(id) ?? `${id}` })),
        offer: open.length > 0 ? { games: open.length, ms: minuteLoad.timeFor(open) } : null,
        loading: left > 0 ? { left, ...(await minuteLoad.state()) } : null,
        hasKey: riot.canAsk(),
      }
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
