// The calls behind SCR-teams. spec: SCOUT-001 to SCOUT-009, SCOUT-011
import type { Role } from '../core/match'
import {
  addDays,
  dayOf,
  daysBetween,
  TEAM_GAMES,
  TEAM_KEPT,
  teamProblem,
  type SaveTeamResult,
  type Team,
  type TeamInput,
  type TeamPlayer,
  type TeamsPage,
} from '../core/team'
import type { AddResult } from '../core/types'
import type { Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { Clock } from '../sources/limiter'
import type { Riot } from '../sources/riot'
import type { CounterLoad } from './counterLoad'
import { enemiesInOrder, inRole, isOwnShown, membersOfTeam, outstanding, toTeamAccount, type Member } from './roster'
import { createLookUp, whileStill } from './service'
import type { Sync } from './sync'
import type { TeamLoad, TeamLoadState } from './teamLoad'

interface Parts {
  store: Store
  riot: Riot
  sync: Pick<Sync, 'isRunning' | 'state'>
  teamLoad: Pick<TeamLoad, 'start' | 'stop' | 'renew' | 'state'>
  /** For the public numbers of the champions of the own team. */
  counterLoad: Pick<CounterLoad, 'start'>
  clock: Clock
  changed(): void
  /** An own account gets its new Riot ID the same way as from the sidebar. */
  reconnect(accountId: string, riotId: string): Promise<AddResult>
}

export function createTeamService({ store, riot, sync, teamLoad, counterLoad, clock, changed, reconnect }: Parts) {
  const lookUp = createLookUp({ store, riot, clock, changed })

  /** spec: SCOUT-009.S5 — the first day on which it lies more than so many days back, and never a day that is over. */
  function deletionDay(matchDay: string): string {
    const due = addDays(matchDay, TEAM_KEPT + 1)
    const today = dayOf(clock.now())
    return due > today ? due : today
  }

  /** spec: SCOUT-005, SCOUT-007 */
  async function playerOf(member: Member, load: TeamLoadState): Promise<TeamPlayer> {
    const { player, accounts, games, place } = member
    const { open, unlisted, left } = await outstanding(store, member, load.accounts)
    // The own accounts are loaded by the own update, the others by the loader of the teams.
    const atWork = accounts.some(isOwnShown) ? sync.isRunning() : load.running && load.waiting === null
    let state: TeamPlayer['state'] = accounts.some(({ notFound }) => notFound) ? 'notFound' : 'loaded'
    if (left) state = atWork ? 'loading' : 'waiting'
    return {
      id: player.id,
      name: player.name,
      me: player.me,
      role: place.role,
      substitute: place.substitute,
      chosen: { role: player.role, substitute: player.substitute },
      accounts: accounts.map(toTeamAccount),
      games: games.length,
      gamesInRole: place.role === null ? 0 : inRole(member, place.role).length,
      expected: unlisted ? TEAM_GAMES : Math.min(TEAM_GAMES, games.length + open),
      champions: new Set(games.map(({ champion }) => champion.id)).size,
      state,
    }
  }

  /** spec: SCOUT-007.S1 — the latest end of what the accounts of a team still have to load. */
  async function endOf(members: Member[], load: TeamLoadState): Promise<number | null> {
    const ends = members.flatMap(({ accounts }) => accounts.flatMap(({ id }) => load.accounts.get(id)?.doneAt ?? []))
    // What is left of the sidebar's accounts comes with the own update.
    for (const member of members.filter(({ accounts }) => accounts.some(isOwnShown))) {
      if (!sync.isRunning() || !(await outstanding(store, member, load.accounts)).left) continue
      const { doneAt } = await sync.state()
      if (doneAt !== null) ends.push(doneAt)
    }
    return ends.length > 0 ? Math.max(...ends) : null
  }

  async function view(team: StoredTeam, load: TeamLoadState): Promise<Team> {
    const { id, kind, name, league, matchDay, kept, lookedAt } = team
    const players: TeamPlayer[] = []
    const members = await membersOfTeam(store, team)
    for (const member of members) players.push(await playerOf(member, load))
    // spec: SCOUT-007.S2 — a first load says so at its players instead.
    const looking = members.some(({ accounts }) => accounts.some(({ id }) => load.accounts.get(id)?.looking))
    return {
      id,
      kind,
      name,
      league,
      matchDay,
      daysLeft: matchDay === null ? null : daysBetween(dayOf(clock.now()), matchDay),
      kept,
      deletedOn: kind === 'enemy' && !kept && matchDay !== null ? deletionDay(matchDay) : null,
      loadedAt: lookedAt,
      renewing: lookedAt !== null && looking,
      doneAt: await endOf(members, load),
      players,
    }
  }

  function ownTeamMayHaveChanged(): void {
    changed()
    // spec: CNTR-001.S5
    counterLoad.start()
  }

  return {
    async getTeams(): Promise<TeamsPage> {
      const teams = await store.teams.list()
      const load = await teamLoad.state()
      const own = teams.find(({ kind }) => kind === 'own')
      const enemies: Team[] = []
      for (const team of enemiesInOrder(teams, dayOf(clock.now()))) enemies.push(await view(team, load))
      return {
        own: own ? await view(own, load) : null,
        enemies,
        loading: load.running || load.waiting !== null,
        waiting: load.waiting,
      }
    },

    /** spec: SCOUT-001, SCOUT-003, SCOUT-004 — stored at once, also without a connection. */
    async saveTeam(input: TeamInput): Promise<SaveTeamResult> {
      // spec: SCOUT-004.S4
      const stored = (await store.teams.list()).find(({ id, kind }) => kind === 'enemy' && id === input.id)
      const problem = teamProblem(input, dayOf(clock.now()), stored?.kept)
      if (problem) return problem
      const id = await whileStill(teamLoad, () => store.teams.save(input, clock.now()))
      ownTeamMayHaveChanged()
      return { ok: true, id }
    },

    /** spec: SCOUT-009 */
    async removeTeam(id: string): Promise<void> {
      await whileStill(teamLoad, () => store.teams.remove(id, clock.now()))
      ownTeamMayHaveChanged()
    },

    /** spec: SCOUT-009.S2 */
    async keepTeam(id: string, kept: boolean): Promise<void> {
      await store.teams.keep(id, kept, clock.now())
      changed()
    },

    /** spec: SCOUT-008.S3 */
    async renewTeam(id: string): Promise<void> {
      await teamLoad.renew(id)
      changed()
    },

    /** spec: SCOUT-004.S1, SCOUT-011.S2 */
    async setPlayerRole(playerId: string, role: Role | null): Promise<void> {
      await store.teams.setRole(playerId, role, clock.now())
      ownTeamMayHaveChanged()
    },

    /** spec: SCOUT-005.S1 */
    async correctRiotId(accountId: string, input: string): Promise<AddResult> {
      const inTeam = (await store.teams.list()).some(({ players }) =>
        players.some(({ accounts }) => accounts.some(({ id }) => id === accountId)),
      )
      const row = (await store.allAccounts()).find(({ id }) => id === accountId)
      if (!row || !(inTeam || isOwnShown(row))) throw new Error('Unknown account')
      const found = await lookUp(row.region, input)
      if ('ok' in found) return found
      // spec: SCOUT-005.S3
      if (await store.teams.holds(row.id, found, row.region)) return { ok: false, reason: 'existed' }
      // An own account is corrected like from the sidebar.
      if (isOwnShown(row)) return reconnect(accountId, input)
      const corrected = await whileStill(teamLoad, () => store.teams.correct(row.id, found, row.region, clock.now()))
      ownTeamMayHaveChanged()
      return { ok: true, ...corrected }
    },
  }
}

export type TeamService = ReturnType<typeof createTeamService>
