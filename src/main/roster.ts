// The players of a team with their games and roles, for everything that shows or uses a team.
import { isKnown } from '../core/advice'
import { isWhole, type KnownTeam } from '../core/leagueMatch'
import { lineup, type LineupPlayer, type Place } from '../core/lineup'
import { ROLES, type Role } from '../core/match'
import { FEW, type Game } from '../core/stats'
import { gamesOfSeason, matchOf, TEAM_GAMES, type TeamAccount, type TeamMatch } from '../core/team'
import type { AccountRecord, AccountRow, Store } from '../data/store'
import type { StoredPlayer, StoredTeam } from '../data/teams'
import type { Sync } from './sync'
import type { TeamLoadState } from './teamLoad'
import type { Wanted } from './counterLoad'

/** spec: A-77 */
const OFTEN_PLAYED = 6

export type RecordedAccount = AccountRow & AccountRecord

/** The accounts with what their stored games say, asked for all at once. */
export async function withSolo(store: Store, accounts: AccountRow[]): Promise<RecordedAccount[]> {
  const records = await store.records(accounts.map(({ id }) => id))
  return accounts.map((account) => ({ ...account, ...records.get(account.id)! }))
}

export interface Member {
  player: StoredPlayer
  /** For `me` all accounts in the sidebar, ticked or not (SCOUT-003). */
  accounts: RecordedAccount[]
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
    const accounts = await withSolo(store, player.me ? sidebar : player.accounts)
    const stored = accounts.length > 0 ? await store.games(accounts.map(({ id }) => id)) : []
    const games = gamesOfSeason(stored, season)
    const counted = new Set(games)
    const reachBack = new Set(stored.filter((game) => !counted.has(game)).map(({ accountId }) => accountId))
    members.push({ player, accounts, games, reachBack })
  }
  const places = lineup(members.map((member) => toPlace(member)))
  return members.map((member) => ({ ...member, place: places.get(member.player.id)! }))
}

function toPlace({ player: { id, role, substitute }, games }: Omit<Member, 'place'>, isPlaying = false): LineupPlayer {
  const byRole = Object.fromEntries(ROLES.map((each) => [each, inRole({ games }, each).length]))
  return { id, role, substitute: substitute && !isPlaying, games: byRole }
}

/**
 * Five who were chosen are the line-up: they share the roles among themselves, and everybody else sits on the bench. With fewer,
 * each only takes the place of a starter (`playerOfRole`). spec: IMP-004.S4, IMP-005.S5
 */
export function seatedAs<T extends Member>(members: T[], chosen: ReadonlySet<string>): T[] {
  const playing = members.filter(({ player }) => chosen.has(player.id))
  if (!isWhole(playing.length)) return members
  const places = lineup(playing.map((member) => toPlace(member, true)))
  return members.map((member) => ({ ...member, place: places.get(member.player.id) ?? { ...member.place, substitute: true } }))
}

/**
 * By team, who was chosen to play: on the page, and otherwise the five of the next match, if they are known.
 * `match`: the next one of these teams against each other. spec: IMP-004.S1
 */
export async function chosenIn(store: Store, teams: StoredTeam[], chosen: string[], match: TeamMatch | null): Promise<string[][]> {
  const lined = match !== null && match.daysLeft >= 0 ? ((await store.fixtures.list()).find(({ id }) => id === match.id)?.lineup ?? []) : []
  return teams.map(({ players }) => {
    const of = (lineup: string[]) => lineup.filter((id) => players.some((player) => player.id === id))
    const [here, there] = [of(chosen), of(lined)]
    return here.length > 0 || !isWhole(there.length) ? here : there
  })
}

/** Every team with all accounts of its players, to find it on the page of a league. spec: IMP-001.S2, IMP-008.S3 */
export async function knownTeams(store: Store): Promise<(KnownTeam & { stored: StoredTeam })[]> {
  const shown = (await store.allAccounts()).filter(isOwnShown)
  return (await store.teams.list()).map((stored) => ({
    ...{ id: stored.id, name: stored.name, pages: stored.pages ?? {}, stored },
    players: stored.players.map(({ id, me, accounts }) => ({ id, accounts: me ? shown : accounts })),
  }))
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

/** What a player plays in their role, the most played first. */
export function playedMost(member: Member): { championId: number; role: Role; games: number }[] {
  const { role } = member.place
  if (role === null) return []
  const counts = new Map<number, number>()
  for (const { champion } of inRole(member, role)) counts.set(champion.id, (counts.get(champion.id) ?? 0) + 1)
  return [...counts].map(([championId, games]) => ({ championId, role, games })).sort((a, b) => b.games - a.games)
}

/** spec: SCOUT-020.S3 — a substitute who was chosen for the match comes before the starter. */
export function playerOfRole<T extends Member>(members: T[], role: Role, chosen: ReadonlySet<string>): T | undefined {
  const able = members.filter(({ place }) => place.role === role)
  return able.find(({ player }) => chosen.has(player.id)) ?? able.find(({ place }) => !place.substitute)
}

/** spec: CNTR-001, A-77 — the champions a player plays often in their role, the most played first. */
export const oftenPlayed = (member: Member): Wanted[] =>
  playedMost(member)
    .filter(({ games }) => games >= FEW)
    .slice(0, OFTEN_PLAYED)
    .map(({ championId, role }) => ({ championId, role }))

/**
 * spec: SYN-003 — the champions a player knows in their role, as in the draft advice (DRAFT-013.S1), with the games
 * on each.
 */
export const knownChampions = (member: Member, mastery: ReadonlyMap<number, number>) =>
  playedMost(member).filter(({ championId, games }) => isKnown({ games, mastery: mastery.get(championId) ?? null }))

/** What is still to come for a player. */
export async function outstanding(store: Store, { accounts, reachBack }: Pick<Member, 'accounts' | 'reachBack'>, loads: TeamLoadState['accounts']) {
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

/** How many games a player will have. Before their list is there, at most the newest ones are to be expected. */
export const expectedOf = (games: number, { open, unlisted }: { open: number; unlisted: boolean }) => Math.max(games + open, unlisted ? TEAM_GAMES : 0)

type Runs = Pick<Sync, 'isRunning' | 'state'>

/** The own accounts are loaded by the own update, the others by the loader of the teams. */
export const isAtWork = ({ accounts }: Member, load: TeamLoadState, sync: Pick<Runs, 'isRunning'>) =>
  accounts.some(isOwnShown) ? sync.isRunning() : load.running && load.waiting === null

/** spec: SCOUT-007.S1, SCOUT-033.S1 — the latest end of what the accounts of a team still have to load. */
export async function endOf(store: Store, members: Member[], load: TeamLoadState, sync: Runs): Promise<number | null> {
  const ends = members.flatMap(({ accounts }) => accounts.flatMap(({ id }) => load.accounts.get(id)?.doneAt ?? []))
  // What is left of the sidebar's accounts comes with the own update.
  for (const member of members.filter(({ accounts }) => accounts.some(isOwnShown))) {
    if (!sync.isRunning() || !(await outstanding(store, member, load.accounts)).left) continue
    const { doneAt } = await sync.state()
    if (doneAt !== null) ends.push(doneAt)
  }
  return ends.length > 0 ? Math.max(...ends) : null
}

/** Since when somebody with a Riot key is asked for an account of these. spec: TEAM-005.S5 */
export function waitsSince(members: Member[], load: TeamLoadState): number | null {
  const since = members.flatMap(({ accounts }) => accounts.flatMap(({ id }) => load.accounts.get(id)?.since ?? []))
  return since.length > 0 ? Math.min(...since) : null
}

export function toTeamAccount({ id, name, tag, region, notFound, ranks, level, icon, solo }: RecordedAccount): TeamAccount {
  return { id, name, tag, region, rank: ranks.solo ?? null, level, icon, solo, notFound }
}
