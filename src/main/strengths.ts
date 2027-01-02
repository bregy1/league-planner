// The page Strengths: the games of a player against those of the lane opponents. spec: STAT-039 to STAT-044, SCOUT-050
import { OWN_TEAM } from '../core/analysis'
import { ROLES, type Role } from '../core/match'
import { championsPlayed, countQueues, type Game } from '../core/stats'
import {
  championsCompared,
  compareWithOpponents,
  deathsCompared,
  opponentsMet,
  sharedWeaknesses,
  STRENGTH_RULE,
  teamRowOf,
  workOnFirst,
  type DeathGame,
  type KillsState,
  type LaneGame,
  type RoleGames,
  type StrengthsPage,
  type TeamStrengths,
} from '../core/strengths'
import { statementsOf } from '../core/statements'
import type { Filters, ProfileChoice } from '../core/types'
import type { Store } from '../data/store'
import type { KillsOfMatch, MeasuredPair } from '../data/strengths'
import type { Clock } from '../sources/limiter'
import type { Riot } from '../sources/riot'
import { COURSES_KEPT } from './courseLoad'
import type { KillLoad } from './killLoad'
import { inRole, membersOfTeam, playerOfRole, seatedAs } from './roster'
import type { Service } from './service'

interface Parts {
  store: Store
  riot: Pick<Riot, 'canAsk'>
  killLoad: Pick<KillLoad, 'load' | 'cancel' | 'timeFor' | 'state'>
  /** The games of a page, or why there are none. */
  select: Service['select']
  clock: Clock
}

/** A game that counts here. One that is not ready is still to be gone through. */
interface Placed {
  game: Game & { role: Role }
  ready: boolean
}
type Compared = LaneGame & Pick<MeasuredPair, 'number' | 'opponentNumber' | 'side'> & Pick<Game, 'matchId' | 'startedAt'>

const rolesOf = (games: Placed[]): RoleGames[] =>
  ROLES.map((role) => ({ role, games: games.filter(({ game }) => game.role === role).length })).filter(({ games }) => games > 0)

export function createStrengths({ store, riot, killLoad, select, clock }: Parts) {
  /** Those with a role and a lane opponent, as both were before. spec: STAT-039.S5 */
  async function placed(games: Game[]): Promise<Placed[]> {
    const withRole = games.filter((game): game is Game & { role: Role } => game.role !== null && game.opponent !== null)
    const comparable = await store.strengths.comparable(withRole.map(({ id }) => id))
    return withRole.flatMap((game) => (comparable.get(game.id) === false ? [] : [{ game, ready: comparable.has(game.id) }]))
  }
  /** Those of which the numbers are there. Only asked for the games that are shown, because there are many numbers. */
  async function comparedOf(games: Placed[]): Promise<Compared[]> {
    const ready = games.filter(({ ready }) => ready).map(({ game }) => game)
    const pairs = await store.strengths.pairs(ready.map(({ id }) => id))
    return ready.flatMap(({ id, win, seconds, champion, opponent, gold, matchId, startedAt }) => {
      const pair = pairs.get(id)
      return pair ? [{ win, seconds, champion, opponent: opponent!, gold, matchId, startedAt, ...pair }] : []
    })
  }

  /** The games of the page in its role: the chosen one, or the one with the most games. spec: STAT-039.S1, STAT-039.S2 */
  async function chosen(filters: Filters, of: ProfileChoice | null) {
    const found = await select({ ...filters, role: null, queue: null }, of)
    if (found.kind === 'empty') return { ...found, roles: [], byQueue: countQueues([]) }
    const all = await placed(found.games)
    const inQueue = filters.queue === null ? all : all.filter(({ game }) => game.queue === filters.queue)
    const roles = rolesOf(inQueue)
    const mostOf = (some: RoleGames[]) => some.toSorted((a, b) => b.games - a.games)[0]?.role
    const role = filters.role ?? mostOf(roles) ?? mostOf(rolesOf(all))
    const own = inQueue.filter(({ game }) => game.role === role)
    const choices = { roles, byQueue: countQueues(all.flatMap(({ game }) => (game.role === role ? [game] : []))) }
    if (role === undefined || own.length === 0) {
      const matches = found.games.some((game) => (filters.queue === null || game.queue === filters.queue) && (filters.role === null || game.role === filters.role))
      return { kind: 'empty' as const, reason: matches ? ('noOpponent' as const) : ('filtered' as const), ...choices }
    }
    return { kind: 'games' as const, accounts: found.scope.accounts, role, ...choices, games: own.map(({ game }) => game), ready: await comparedOf(own) }
  }

  /** `open`: games of the last year whose kills Riot may still have. spec: STAT-044.S6, STAT-044.S7 */
  async function killsOf(games: Compared[]) {
    const kills = await store.strengths.kills(games.map(({ matchId }) => matchId))
    const since = clock.now() - COURSES_KEPT
    const open: { matchId: string; riotId: string }[] = []
    let gone = 0
    for (const { matchId, startedAt } of games) {
      const found = kills.get(matchId)
      if (found?.state === 'open' && startedAt >= since) open.push({ matchId, riotId: found.riotId })
      else if (found?.state === 'open' || found?.state === 'gone') gone++
    }
    return { kills, open, gone }
  }

  /** spec: STAT-044 */
  async function killsState(games: Compared[], role: Role): Promise<KillsState> {
    const { kills, open, gone } = await killsOf(games)
    const known = games.flatMap(({ matchId, win, side, number, opponentNumber }): DeathGame[] => {
      const found = kills.get(matchId)
      if (found?.state !== 'known') return []
      const of = (player: number) => found.early.filter((death) => death.number === player)
      return [{ win, side, mine: of(number), theirs: of(opponentNumber) }]
    })
    const count = (state: KillsOfMatch['state']) => games.filter(({ matchId }) => kills.get(matchId)?.state === state).length
    const left = count('wanted')
    return {
      games: known.length,
      of: games.length,
      ...deathsCompared(known, role),
      ...{ unread: count('unread'), gone },
      offer: open.length > 0 ? { games: open.length, ms: killLoad.timeFor(open.map(({ riotId }) => riotId)) } : null,
      loading: left > 0 ? { left, ...(await killLoad.state()) } : null,
      hasKey: riot.canAsk(),
    }
  }

  return {
    /** spec: STAT-039 to STAT-044 — without a role in the filters it is the one with the most games. */
    async getStrengths(filters: Filters, of: ProfileChoice | null): Promise<StrengthsPage> {
      const found = await chosen(filters, of)
      if (found.kind === 'empty') return found
      const { accounts, role, roles, byQueue, games, ready } = found
      const measures = compareWithOpponents(ready, role)
      const champions = championsCompared(ready, role)
      /** spec: STAT-041.S4 — only asked for when it is shown. */
      const allOfRole = async () => {
        if (filters.period === 'all' || ready.length >= STRENGTH_RULE.games) return null
        const every = await chosen({ ...filters, period: 'all', role }, of)
        return every.kind === 'games' ? every.games.length : null
      }
      return {
        kind: 'numbers',
        ...{ accounts, role, roles, byQueue, measures },
        mostPlayed: championsPlayed(games)[0]!.champion!,
        games: ready.length,
        waiting: games.length - ready.length,
        since: ready.at(-1)?.startedAt ?? null,
        work: workOnFirst(measures, ready.length, { role, all: await allOfRole(), roles }),
        against: opponentsMet(ready),
        ...{ champions, statements: statementsOf(ready, role, measures, champions) },
        kills: await killsState(ready, role),
      }
    },

    /** Asks Riot for the kills of the games that the page shows, as far as it may still have them. spec: STAT-044.S6 */
    async loadKills(filters: Filters, of: ProfileChoice | null): Promise<void> {
      const found = await chosen(filters, of)
      const { open } = await killsOf(found.kind === 'games' ? found.ready : [])
      await killLoad.load(open.map(({ matchId }) => matchId))
    },

    /** Only for the games of this page. spec: STAT-044.S6 */
    async stopKills(filters: Filters, of: ProfileChoice | null): Promise<void> {
      const found = await chosen(filters, of)
      await killLoad.cancel(found.kind === 'games' ? found.ready.map(({ matchId }) => matchId) : [])
    },

    /** spec: SCOUT-050 — of the games that count on the pages of the teams. `lineup`: as for the analysis. */
    async getTeamStrengths(teamId: string, lineup: string[]): Promise<TeamStrengths | null> {
      const team = (await store.teams.list()).find(({ id, kind }) => id === teamId || (teamId === OWN_TEAM && kind === 'own'))
      if (!team) return null
      const members = seatedAs(await membersOfTeam(store, team), new Set(lineup))
      const rows: TeamStrengths['rows'] = []
      for (const role of ROLES) {
        const member = playerOfRole(members, role, new Set(lineup))
        const games = member ? await placed(inRole(member, role)) : []
        const ready = await comparedOf(games)
        rows.push(teamRowOf(role, member ? { id: member.player.id, name: member.player.name } : null, ready, games.length - ready.length))
      }
      return { rows, shared: sharedWeaknesses(rows), waiting: rows.reduce((sum, row) => sum + row.waiting, 0) }
    },
  }
}

export type StrengthService = ReturnType<typeof createStrengths>
