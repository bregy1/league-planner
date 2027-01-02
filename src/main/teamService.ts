// The calls behind SCR-teams. spec: SCOUT-001 to SCOUT-009, SCOUT-011, SCOUT-032
import { teamOfPage } from '../core/leagueMatch'
import type { PageOfTeam } from '../core/leaguePage'
import { lineupAccounts, multiSearch } from '../core/links'
import { ROLES, type Role } from '../core/match'
import { rankValue } from '../core/rank'
import {
  dayOf,
  isArchived,
  matchOf,
  ON_CARD,
  TEAM_FIRST,
  teamProblem,
  topChampions,
  type ArchivedTeam,
  type SaveTeamResult,
  type Squad,
  type Team,
  type TeamInput,
  type TeamPlayer,
  type TeamsPage,
  type TopChampion,
} from '../core/team'
import type { AddResult } from '../core/types'
import type { Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { Clock } from '../sources/limiter'
import type { Riot } from '../sources/riot'
import type { CounterLoad } from './counterLoad'
import { endOf, enemiesInOrder, expectedOf, inRole, isAtWork, isOwnShown, knownTeams, membersOfTeam, outstanding, playerOfRole, seatedAs, toTeamAccount, waitsSince, type Member } from './roster'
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
  /** spec: TEAM-003.S3 */
  shares?(): boolean
  /** The own team may have another link at a league. spec: IMP-008.S1 */
  linked?(): void
  /** An own account gets its new Riot ID the same way as from the sidebar. */
  reconnect(accountId: string, riotId: string): Promise<AddResult>
}

export function createTeamService({ store, riot, sync, teamLoad, counterLoad, clock, shares, linked, changed, reconnect }: Parts) {
  const lookUp = createLookUp({ store, riot, clock, shares, changed })

  const nextOf = ({ matches }: StoredTeam) => matchOf(matches, dayOf(clock.now()))
  /** spec: SCOUT-009.S1 */
  const inArchive = (team: StoredTeam) => team.kind === 'enemy' && isArchived(nextOf(team)?.date ?? null, dayOf(clock.now()))

  /** Only for a few players and three champions, because a team is put together again after every loaded match. spec: SCOUT-032 */
  async function byMastery({ accounts }: Member): Promise<TopChampion[]> {
    const points = await store.mastery(accounts.map(({ id }) => id))
    const found: TopChampion[] = []
    for (const [id, mastery] of [...points].sort((a, b) => b[1] - a[1]).slice(0, ON_CARD.least)) {
      const champion = await store.champion(id)
      if (champion) found.push({ champion: { id, name: champion.name }, games: 0, mastery })
    }
    return found
  }

  /** The one with the most stored games; of equals one that Riot knows, and then the first. */
  async function mostPlayed(accounts: Member['accounts']): Promise<string | null> {
    const stored = await store.storedMatches(accounts.map(({ id }) => id))
    const ordered = accounts.toSorted((a, b) => stored.get(b.id)! - stored.get(a.id)! || Number(a.notFound) - Number(b.notFound))
    return ordered[0]?.id ?? null
  }

  /** spec: SCOUT-005, SCOUT-007, SCOUT-032 */
  async function playerOf(member: Member, load: TeamLoadState): Promise<TeamPlayer> {
    const { player, accounts, games, place } = member
    const toCome = await outstanding(store, member, load.accounts)
    const { left } = toCome
    let state: TeamPlayer['state'] = accounts.some(({ notFound }) => notFound) ? 'notFound' : 'loaded'
    if (left) state = isAtWork(member, load, sync) ? 'loading' : 'waiting'
    // The first few games say little about what somebody plays, and the mastery is there before them (SCOUT-013).
    const played = topChampions(games, place.role)
    const best = played.length === 0 || (left && games.length < TEAM_FIRST) ? await byMastery(member) : []
    return {
      id: player.id,
      name: player.name,
      me: player.me,
      role: place.role,
      substitute: place.substitute,
      captain: player.captain,
      chosen: { role: player.role, substitute: player.substitute },
      accounts: accounts.map(toTeamAccount),
      linkAccount: await mostPlayed(accounts),
      games: games.length,
      gamesInRole: place.role === null ? 0 : inRole(member, place.role).length,
      expected: expectedOf(games.length, toCome),
      champions: best.length > 0 ? best : played,
      state,
    }
  }

  async function view(team: StoredTeam, load: TeamLoadState): Promise<Team> {
    const { id, kind, name, lookedAt, pages } = team
    const players: TeamPlayer[] = []
    const members = await membersOfTeam(store, team)
    for (const member of members) players.push(await playerOf(member, load))
    // spec: SCOUT-007.S2 — a first load says so at its players instead.
    const looking = members.some(({ accounts }) => accounts.some(({ id }) => load.accounts.get(id)?.looking))
    return {
      id,
      kind,
      name,
      match: nextOf(team),
      archived: inArchive(team),
      ...(pages && { pages }),
      hasNotes: await store.preparation.has(id),
      loadedAt: lookedAt,
      renewing: lookedAt !== null && looking,
      // spec: SCOUT-022.S6
      wholeSeason: team.wholeSeason || members.every(({ accounts }) => accounts.every(isOwnShown)),
      doneAt: await endOf(store, members, load, sync),
      waitsSince: waitsSince(members, load),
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
          const { id, name, match, lookedAt, players } = team
          archive.push({ id, name, match, loadedAt: lookedAt, players: players.length })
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
    async saveTeam(input: TeamInput, before?: TeamInput): Promise<SaveTeamResult> {
      const problem = teamProblem(input)
      if (problem) return problem
      const id = await whileStill(teamLoad, () => store.teams.save(input, clock.now(), before))
      ownTeamMayHaveChanged()
      if (input.pages) linked?.()
      return { ok: true, id }
    },

    /** spec: SCOUT-009.S3 */
    async removeTeam(id: string): Promise<void> {
      await whileStill(teamLoad, () => store.teams.remove(id, clock.now()))
      ownTeamMayHaveChanged()
    },

    /** spec: ACC-016.S6 — the address of OP.GG's page with all players of the lineup. */
    async teamSearchOf(teamId: string): Promise<string> {
      const team = (await store.teams.list()).find(({ id }) => id === teamId)
      if (!team) throw new Error('Unknown team')
      const { players } = await view(team, await teamLoad.state())
      const address = multiSearch(lineupAccounts(players))
      if (!address) throw new Error('Nobody to look up')
      return address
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

    /** The team of a copied page, also our own and one of the archive. spec: IMP-001.S2 */
    async getTeamOfPage({ key, name, region, members }: PageOfTeam): Promise<Team | null> {
      const found = teamOfPage(await knownTeams(store), 'prime', { key, name, region, riotIds: members.flatMap(({ riotId }) => riotId ?? []) })
      return found ? view(found.stored, await teamLoad.state()) : null
    },

    /** spec: IMP-005 */
    async getSquad(teamId: string, lineup: string[]): Promise<Squad | null> {
      const team = (await store.teams.list()).find(({ id }) => id === teamId)
      if (!team || team.players.length <= ROLES.length) return null
      const chosen = new Set(lineup)
      const members = seatedAs(await membersOfTeam(store, team), chosen)
      const five = ROLES.map((role) => playerOfRole(members, role, chosen))
      return {
        players: members.map((member) => {
          const { id, name, captain } = member.player
          const [rank = null] = member.accounts.flatMap(({ ranks }) => ranks.solo ?? []).toSorted((a, b) => rankValue(b) - rankValue(a))
          return { id, name, role: member.place.role, captain, rank, plays: five.includes(member), chosen: chosen.has(id) }
        }),
        open: ROLES.filter((_, i) => !five[i]),
      }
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
      const ofGuest = (await store.guests.list()).some(({ accounts }) => accounts.some(({ id }) => id === accountId))
      const row = (await store.allAccounts()).find(({ id }) => id === accountId)
      if (!row || !(inTeam || ofGuest || isOwnShown(row))) throw new Error('Unknown account')
      const found = await lookUp(row.region, input)
      if ('ok' in found) return found
      // spec: SCOUT-005.S3
      if (await store.teams.holds(row.id, found, row.region)) return { ok: false, reason: 'existed' }
      // One of the own accounts is no guest, and an account belongs to one guest only. spec: LOOK-001.S3, LOOK-001.S5
      if (ofGuest && (await store.guests.holds(row.id, found, row.region))) return { ok: false, reason: 'existed' }
      // An own account is corrected like from the sidebar.
      if (isOwnShown(row)) return reconnect(accountId, input)
      const corrected = await whileStill(teamLoad, () => store.teams.correct(row.id, found, row.region, clock.now()))
      ownTeamMayHaveChanged()
      return { ok: true, ...corrected }
    },
  }
}

export type TeamService = ReturnType<typeof createTeamService>
