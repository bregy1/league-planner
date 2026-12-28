// The players of a team with their games and roles, for everything that shows or uses a team.
import { lineup, type Place } from '../core/lineup'
import { ROLES, type Role } from '../core/match'
import { FEW, type Game } from '../core/stats'
import { gamesOfSeason, matchOf, type TeamAccount, type TeamMatch } from '../core/team'
import type { AccountRow, Store } from '../data/store'
import type { StoredPlayer, StoredTeam } from '../data/teams'
import type { TeamLoadState } from './teamLoad'
import type { Wanted } from './counterLoad'

/** spec: A-77 */
const OFTEN_PLAYED = 6

export interface Member {
  player: StoredPlayer
  /** For `me` all accounts in the sidebar, ticked or not (SCOUT-003). */
  accounts: AccountRow[]
  /** Those that count, the newest first, over all accounts. */
  games: Game[]
  /** The accounts of which older ones are stored as well. */
  reachBack: Set<string>
  place: Place
}

export const isOwnShown = (account: AccountRow) => account.own && account.removedAt === null

export const inRole = ({ games }: Pick<Member, 'games'>, role: Role | null) => games.filter((game) => game.role === role)

/** spec: SCOUT-011 — in the order in which the players were entered. */
export async function membersOfTeam(store: Store, team: StoredTeam): Promise<Member[]> {
  const sidebar = team.players.some(({ me }) => me) ? (await store.accounts()).filter(isOwnShown) : []
  const season = await store.currentSeason()
  const members: Omit<Member, 'place'>[] = []
  for (const player of team.players) {
    const accounts = player.me ? sidebar : player.accounts
    const stored = accounts.length > 0 ? await store.games(accounts.map(({ id }) => id)) : []
    const games = gamesOfSeason(stored, season)
    const counted = new Set(games)
    const reachBack = new Set(stored.filter((game) => !counted.has(game)).map(({ accountId }) => accountId))
    members.push({ player, accounts, games, reachBack })
  }
  const places = lineup(
    members.map(({ player: { id, role, substitute }, games }) => {
      const byRole = Object.fromEntries(ROLES.map((each) => [each, inRole({ games }, each).length]))
      return { id, role, substitute, games: byRole }
    }),
  )
  return members.map((member) => ({ ...member, place: places.get(member.player.id)! }))
}

/** spec: SCOUT-001.S1 — the next match first, then those without one, the newest first; past ones at the end, the latest first. */
export function enemiesInOrder(teams: StoredTeam[], today: string): (StoredTeam & { match: TeamMatch | null })[] {
  const group = ({ match }: { match: TeamMatch | null }) => (match === null ? 1 : match.daysLeft < 0 ? 2 : 0)
  return teams
    .filter(({ kind }) => kind === 'enemy')
    .map((team) => ({ ...team, match: matchOf(team.matches, today) }))
    .sort((a, b) => {
      if (group(a) !== group(b)) return group(a) - group(b)
      if (group(a) === 1) return b.createdAt - a.createdAt || a.name.localeCompare(b.name)
      return (group(a) === 2 ? -1 : 1) * a.match!.date.localeCompare(b.match!.date) || a.name.localeCompare(b.name)
    })
}

/** spec: CNTR-001, A-77 — the champions a player plays often in their role, the most played first. */
export function oftenPlayed(member: Member): Wanted[] {
  const { role } = member.place
  if (role === null) return []
  const counts = new Map<number, number>()
  for (const { champion } of inRole(member, role)) counts.set(champion.id, (counts.get(champion.id) ?? 0) + 1)
  return [...counts]
    .filter(([, games]) => games >= FEW)
    .sort((a, b) => b[1] - a[1])
    .slice(0, OFTEN_PLAYED)
    .map(([championId]) => ({ championId, role }))
}

/** What is still to come for a player. */
export async function outstanding(store: Store, { accounts, reachBack }: Member, loads: TeamLoadState['accounts']) {
  let open = 0
  /** Nobody knows yet how many matches there are. */
  let unlisted = false
  for (const account of accounts) {
    if (isOwnShown(account)) {
      // The own update loads the newest first, and also older games, which a team does not need.
      if (reachBack.has(account.id)) continue
      open += (await store.progress([account.id])).open
      unlisted ||= !account.notFound && account.checkedAt === null
    } else {
      const load = loads.get(account.id)
      // What the loader does not plan to load is not to come, such as the players of a past team (SCOUT-008.S2).
      if (!load?.planned) continue
      open += load.open
      unlisted ||= !load.looked
    }
  }
  return { open, unlisted, left: open > 0 || unlisted }
}

export function toTeamAccount({ id, name, tag, region, notFound, tier, division, points }: AccountRow): TeamAccount {
  const rank = tier === null ? null : { tier, division: division ?? '', points: points ?? 0 }
  return { id, name, tag, region, rank, notFound }
}
