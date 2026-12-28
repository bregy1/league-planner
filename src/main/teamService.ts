// The calls behind SCR-teams. spec: SCOUT-001 to SCOUT-009, SCOUT-011
import type { Role } from '../core/match'
import {
  dayOf,
  daysBetween,
  isArchived,
  TEAM_GAMES,
  teamProblem,
  type ArchivedTeam,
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

  /** Until the match day. */
  const daysTo = (matchDay: string | null) => (matchDay === null ? null : daysBetween(dayOf(clock.now()), matchDay))
  /** spec: SCOUT-009.S1 */
  const inArchive = ({ kind, matchDay }: StoredTeam) => kind === 'enemy' && isArchived(matchDay, dayOf(clock.now()))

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
      // Before their list is there, at most the newest ones are to be expected.
      expected: Math.max(games.length + open, unlisted ? TEAM_GAMES : 0),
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
    const { id, kind, name, league, matchDay, lookedAt } = team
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
      daysLeft: daysTo(matchDay),
      archived: inArchive(team),
      loadedAt: lookedAt,
      renewing: lookedAt !== null && looking,
      // spec: SCOUT-022.S6
      wholeSeason: team.wholeSeason || members.every(({ accounts }) => accounts.every(isOwnShown)),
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
    /** Only what is shown is put together in full, because the archive grows for years. */
    async getTeams(archived: string | null = null): Promise<TeamsPage> {
      const teams = await store.teams.list()
      const load = await teamLoad.state()
      const own = teams.find(({ kind }) => kind === 'own')
      const enemies: Team[] = []
      const archive: ArchivedTeam[] = []
      let opened: Team | null = null
      for (const team of enemiesInOrder(teams, dayOf(clock.now()))) {
        if (!inArchive(team)) enemies.push(await view(team, load))
        else {
          const { id, name, league, matchDay, lookedAt, players } = team
          archive.push({ id, name, league, matchDay, daysLeft: daysTo(matchDay), loadedAt: lookedAt, players: players.length })
          if (id === archived) opened = await view(team, load)
        }
      }
      return {
        own: own ? await view(own, load) : null,
        enemies,
        archive,
        opened,
        loading: load.running || load.waiting !== null,
        waiting: load.waiting,
      }
    },

    /** spec: SCOUT-001, SCOUT-003, SCOUT-004 — stored at once, also without a connection. */
    async saveTeam(input: TeamInput): Promise<SaveTeamResult> {
      // spec: SCOUT-004.S4
      const stored = (await store.teams.list()).find(({ id, kind }) => kind === 'enemy' && id === input.id)
      const problem = teamProblem(input, dayOf(clock.now()), stored?.matchDay)
      if (problem) return problem
      const id = await whileStill(teamLoad, () => store.teams.save(input, clock.now()))
      ownTeamMayHaveChanged()
      return { ok: true, id }
    },

    /** spec: SCOUT-009.S3 */
    async removeTeam(id: string): Promise<void> {
      await whileStill(teamLoad, () => store.teams.remove(id, clock.now()))
      ownTeamMayHaveChanged()
    },

    /** spec: SCOUT-008.S3 */
    async renewTeam(id: string): Promise<void> {
      await teamLoad.renew(id)
      changed()
    },

    /** spec: SCOUT-022 */
    async loadSeason(teamId: string): Promise<void> {
      await teamLoad.renew(teamId, true)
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
