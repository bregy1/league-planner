// What the screens and the app core share about teams. spec: SCOUT
import type { FixtureLeague } from './fixture'
import type { TeamPages } from './leagueMatch'
import { seasonOf, type Role } from './match'
import type { RegionId } from './regions'
import { parseRiotId } from './rules'
import type { Game } from './stats'
import type { Champion, Held, PublicState, Rank, SoloRecord } from './types'
import type { Met, PairId, PlayedPair } from './draft'

export const TEAM_KINDS = ['own', 'enemy'] as const
export type TeamKind = (typeof TEAM_KINDS)[number]

/** spec: A-81 — the last one is the length of a name. */
export const TEAM_LIMITS = { players: 10, accounts: 5, name: 40 } as const
/** In the own team each player can come with all accounts of their own app. spec: A-81, TEAM-007.S8 */
export const limitsOf = (kind: TeamKind) => ({ ...TEAM_LIMITS, accounts: kind === 'own' ? 30 : TEAM_LIMITS.accounts })
/** spec: A-78, A-92 — so many games are a start: the newest ones are loaded without a click, and with so many in this season the last one is not needed. */
export const TEAM_GAMES = 100
/**
 * The games that count for a player in a team: the current season, and the last one too while the current one has fewer than
 * `TEAM_GAMES` (A-92). `games` and the answer have the newest first. spec: SCOUT-022.S3
 */
export function gamesOfSeason<T extends { patch: string }>(games: T[], season: number | null): T[] {
  if (season === null) return games
  const since = (first: number) => games.filter(({ patch }) => seasonOf(patch)! >= first)
  const current = since(season)
  return current.length >= TEAM_GAMES ? current : since(season - 1)
}
/** spec: SCOUT-006.S3, SCOUT-013 — with so many a player can be judged for the first time. */
export const TEAM_FIRST = 20
/** spec: SCOUT-007.S3, ADR-0007 — fewer games in the role say little about a player. */
export const FEW_IN_ROLE = 30
/** spec: SCOUT-009 — an enemy team stays in the list for so many days after its last match. */
export const LISTED_DAYS = 14

/** What the player enters about one person of a team. */
export interface PlayerInput {
  /** Null for a new one. */
  id: string | null
  name: string
  /** The person using the app: stands for all accounts in the sidebar (SCOUT-003). Only in the own team. */
  me: boolean
  /** Null: from their games (SCOUT-011). */
  role: Role | null
  /** Chosen by hand to be no part of the first line-up. */
  substitute: boolean
  /** Of one player at most, and only in the own team. spec: SCOUT-024 */
  captain?: boolean
  /** "Name#TAG", the main account first. Empty for `me`. */
  riotIds: string[]
}

export interface TeamInput {
  /** Null for a new one. There is only one own team, so its ID does not matter. */
  id: string | null
  kind: TeamKind
  name: string
  /** Of all accounts that are new in this team. */
  region: RegionId
  players: PlayerInput[]
  /** What the leagues call it. Missing: nothing about that is changed. spec: IMP-001, IMP-008 */
  pages?: TeamPages
}

export type TeamProblem = 'name' | 'players' | 'tooMany' | 'playerName' | 'riotId'
/** `player`: which one it is about, counted from 0. */
export type SaveTeamResult = { ok: true; id: string } | { ok: false; reason: TeamProblem; player?: number }

/** spec: SCOUT-001.S2 — the first thing that keeps a team from being saved, or null. For the form and for the core. */
export function teamProblem({ kind, name, players }: TeamInput): Extract<SaveTeamResult, { ok: false }> | null {
  const text = (value: string) => value.trim() !== '' && value.trim().length <= TEAM_LIMITS.name
  // The own team is "our team" without one. spec: SCOUT-003.S4
  if (kind === 'enemy' ? !text(name) : name.trim().length > TEAM_LIMITS.name) return { ok: false, reason: 'name' }
  if (players.length === 0) return { ok: false, reason: 'players' }
  if (players.length > TEAM_LIMITS.players) return { ok: false, reason: 'tooMany' }
  for (const [player, { name, me, riotIds }] of players.entries()) {
    if (!text(name)) return { ok: false, reason: 'playerName', player }
    if (me ? kind === 'enemy' : riotIds.length === 0 || riotIds.some((id) => !parseRiotId(id))) return { ok: false, reason: 'riotId', player }
    if (riotIds.length > limitsOf(kind).accounts) return { ok: false, reason: 'tooMany', player }
  }
  return null
}

/**
 * What was changed in the form, on top of how the team is now: what nobody touched there stays as somebody else left it
 * meanwhile. `opened`: as it was when the form was opened. spec: TEAM-007.S10
 */
export function mergeTeam(opened: TeamInput, entered: TeamInput, now: TeamInput): TeamInput {
  const pick = <T>(was: T, is: T, other: T) => (is === was ? other : is)
  const keyOf = (riotId: string) => riotId.toLowerCase()
  const has = (riotIds: string[]) => {
    const keys = new Set(riotIds.map(keyOf))
    return (riotId: string) => keys.has(keyOf(riotId))
  }
  const find = ({ players }: TeamInput, id: string | null) => (id === null ? undefined : players.find((each) => each.id === id))
  // There is one "me". A form that was opened before the shared team came knows nothing yet of who that is there.
  const me = now.players.find((each) => each.me)
  const asThere = (team: TeamInput) => (me ? { ...team, players: team.players.map((each) => (each.me && !find(now, each.id) ? { ...each, id: me.id } : each)) } : team)
  const [before, typed] = [asThere(opened), asThere(entered)]
  function accounts(was: string[], is: string[], other: string[]): string[] {
    if (was.join('\n') === is.join('\n')) return other
    const [before, here, there] = [has(was), has(is), has(other)]
    return [...is.filter((each) => there(each) || !before(each)), ...other.filter((each) => !before(each) && !here(each))]
  }
  const isUntouched = (was: PlayerInput, is: PlayerInput) =>
    was.name === is.name && was.role === is.role && was.substitute === is.substitute && was.riotIds.join('\n') === is.riotIds.join('\n')

  /** Those whom somebody else added. */
  let added = now.players.filter(({ id }) => !find(before, id) && !find(typed, id))
  const players = typed.players.flatMap((player): PlayerInput[] => {
    const was = find(before, player.id)
    if (!was) {
      // Both added the same person.
      const twin = added.find(({ riotIds }) => player.riotIds.some(has(riotIds)))
      if (!twin) return [player]
      added = added.filter((each) => each !== twin)
      return [{ ...player, id: twin.id, me: twin.me, riotIds: twin.me ? [] : [...player.riotIds, ...twin.riotIds.filter((each) => !has(player.riotIds)(each))] }]
    }
    const is = find(now, player.id)
    // Taken out by somebody else, unless something about them was changed here.
    if (!is) return isUntouched(was, player) ? [] : [player]
    const { name, role, substitute, riotIds } = player
    return [
      {
        ...is,
        ...{ name: pick(was.name, name, is.name), role: pick(was.role, role, is.role), substitute: pick(was.substitute, substitute, is.substitute) },
        riotIds: accounts(was.riotIds, riotIds, is.riotIds),
      },
    ]
  })
  const all = [...players, ...added]
  // There is only one captain, so it is one choice and not one of each player.
  const captainOf = (team: TeamInput) => team.players.findIndex(({ captain }) => captain)
  const [was, is] = [before, typed].map((team) => team.players[captainOf(team)])
  const isChosen = was?.id !== is?.id || (is !== undefined && is.id === null)
  const captain = isChosen ? is && (is.id === null ? all.find(({ name, riotIds }) => name === is.name && riotIds.join() === is.riotIds.join()) : find({ ...now, players: all }, is.id)) : find({ ...now, players: all }, now.players[captainOf(now)]?.id ?? null)
  const pages = typed.pages && JSON.stringify(typed.pages) !== JSON.stringify(before.pages) ? typed.pages : now.pages
  return { ...typed, ...(pages && { pages }), name: pick(before.name, typed.name, now.name), players: all.map((player) => ({ ...player, captain: player === captain })) }
}

/** Whether it is a day of the calendar, written like "2027-01-16". */
export function isDay(text: string | null): text is string {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const time = Date.parse(`${text}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text)
}

/** The day by the calendar of this PC. */
export function dayOf(time: number): string {
  const date = new Date(time)
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
/** Days from one calendar day to another, negative when it lies before. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
/** spec: SCOUT-009.S1, SCOUT-009.S9 — `lastDay`: of the last match, or of the next one. Null: there never was one. */
export const isArchived = (lastDay: string | null, today: string) => lastDay !== null && daysBetween(lastDay, today) > LISTED_DAYS
/** spec: SCOUT-001.S1 — of the matches against a team the next one from today on, else the last one. */
export function matchOf(matches: Omit<TeamMatch, 'daysLeft'>[], today: string): TeamMatch | null {
  const byDate = matches.toSorted((a, b) => a.date.localeCompare(b.date))
  const found = byDate.find(({ date }) => date >= today) ?? byDate.at(-1)
  return found ? { id: found.id, date: found.date, league: found.league, daysLeft: daysBetween(today, found.date) } : null
}
export const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

export interface TeamAccount {
  id: string
  name: string
  tag: string
  region: RegionId
  rank: Rank | null
  /** From the newest stored match. Null without one. spec: ACC-015 */
  level: number | null
  /** spec: STAT-031 */
  icon: number | null
  solo: SoloRecord
  /** Riot does not know this Riot ID (SCOUT-005). */
  notFound: boolean
}

/** One of the champions that stand for a player on SCR-teams. */
export interface TopChampion {
  champion: Champion
  /** In the role of the player. */
  games: number
  /** Points over all accounts, when they decide the order and not the games. */
  mastery: number | null
}

/** So many champions stand on the card of a player, and up to `most` when each has `often` games or more in the role. spec: SCOUT-032 */
export const ON_CARD = { least: 3, most: 5, often: 30 }

/** Those played most in the role; of two with as many games the one played last. `games` has the newest first. spec: SCOUT-032 */
export function topChampions(games: Game[], role: Role | null): TopChampion[] {
  const played = new Map<number, TopChampion>()
  for (const { champion, role: at } of games) {
    if (role === null || at !== role) continue
    const known = played.get(champion.id)
    if (known) known.games++
    else played.set(champion.id, { champion, games: 1, mastery: null })
  }
  return [...played.values()]
    .sort((a, b) => b.games - a.games)
    .filter(({ games }, place) => place < ON_CARD.least || (place < ON_CARD.most && games >= ON_CARD.often))
}

export interface TeamPlayer {
  id: string
  name: string
  me: boolean
  /** The role in this team: the chosen one, or the one from their games. Null as long as neither is known. */
  role: Role | null
  /** Not in the first line-up, by choice or because somebody else has the role. */
  substitute: boolean
  /** spec: SCOUT-024 */
  captain: boolean
  /** What was entered, for the form. */
  chosen: { role: Role | null; substitute: boolean }
  /** For `me` all accounts in the sidebar. */
  accounts: TeamAccount[]
  /** The account with the most stored games, which the links of the player lead to. Null without one. spec: ACC-016.S5 */
  linkAccount: string | null
  /** Loaded ranked games that count. */
  games: number
  /** Those of them in the role above. */
  gamesInRole: number
  /** How many there will be when everything is loaded. */
  expected: number
  /** The most played first. Empty when nothing is known yet. spec: SCOUT-032 */
  champions: TopChampion[]
  /** `notFound`: at least one account is not known to Riot, and nothing else is left to load. */
  state: 'loaded' | 'loading' | 'waiting' | 'notFound'
}

/** A match against a team, as the pages about teams show it. */
export interface TeamMatch {
  /** Of the fixture. */
  id: string
  date: string
  league: FixtureLeague
  /** 0 is today; negative when it has passed. */
  daysLeft: number
}

/** Why a team does not load at the moment (SCOUT-007.S2). */
/** `others`: this app has no key, and somebody else with the shared database is asked for it. `elsewhere`: another app is loading it. */
export type TeamWait = 'ownUpdate' | 'offline' | 'key' | 'others' | 'elsewhere' | 'riot'

export interface Team {
  id: string
  kind: TeamKind
  name: string
  /** The next match against it, or the last one when none is ahead. Null for the own team, and without any match. */
  match: TeamMatch | null
  /** spec: SCOUT-009 */
  archived: boolean
  /** What the leagues call it. Missing: nothing is known about that. spec: IMP-001, IMP-008 */
  pages?: TeamPages
  /** Something is written down about it in the draft preparation, which goes with it. spec: DRAFT-024.S5 */
  hasNotes: boolean
  /** When every player was looked at the last time. Null before that. Their matches may still be loading. */
  loadedAt: number | null
  /** Somebody looks for new games of its players, or would if nothing held it up (SCOUT-007.S2). False while a new team loads for the first time. */
  renewing: boolean
  /** All games of the season were asked for, or come anyway. False: only the newest `TEAM_GAMES` (SCOUT-022). */
  wholeSeason: boolean
  /** Expected end of what this team still has to load, after the teams before it (SCOUT-007). Null when it is loaded, or waits. */
  doneAt: number | null
  /** Since when somebody with a Riot key is asked for it. spec: TEAM-005.S5 */
  waitsSince: number | null
  /** In the order they were entered. */
  players: TeamPlayer[]
}

/** One of the archive, without what takes long to put together. spec: SCOUT-009.S6 */
export interface ArchivedTeam extends Pick<Team, 'id' | 'name' | 'match' | 'loadedAt'> {
  /** How many. */
  players: number
}

/** Everybody of a team that has more than five, to choose who plays. spec: IMP-005 */
export interface Squad {
  players: {
    id: string
    name: string
    role: Role | null
    captain: boolean
    rank: Rank | null
    /** Plays as things stand, by choice or as a starter. */
    plays: boolean
    chosen: boolean
  }[]
  /** Nobody of those who play has them. */
  open: Role[]
}

export interface TeamsPage {
  own: Team | null
  /** Those in the list: the next match first, then those without a match, the newest first; past ones at the end, the latest first. */
  enemies: Team[]
  /** The latest match first. */
  archive: ArchivedTeam[]
  /** The one of the archive that was asked for. */
  opened: Team | null
  /** A team is being loaded, or would be if it did not have to wait. */
  loading: boolean
  waiting: TeamWait | null
}

/** One champion of a player in the role of the lane. */
export interface ChampionUse {
  champion: Champion
  games: number
  wins: number
  /** In percent. Null without a game. */
  winRate: number | null
  lastPlayedAt: number | null
  last14Days: number
  /** Points over all accounts of the player. Null when unknown. */
  mastery: number | null
  /** From 0 to 1: of the games in the role without gone champions, or of the points while there are no games. */
  share: number
  /** Under 10 games. */
  few: boolean
  /** Hardly played before the last 14 days (SCOUT-012.S4). */
  isNew: boolean
  both: Both | null
  /** Half of the games in the role or more, and 20 games on it or 200,000 mastery points (SCOUT-012.S9). */
  oneTrick: boolean
  /** How well the player plays it, in points around their own average (ADR-0009). Null without a game. */
  plays: number | null
  /** Banned or picked earlier in the series (SCOUT-018). */
  gone: boolean
}

/** Points with one decimal. spec: SCOUT-014, ADR-0007 */
export interface BanValue {
  betterOnIt: number
  harderForUs: number
  value: number
  low: number
  high: number
  verdict: 'worth' | 'probably' | 'little'
  /** Other enemies play it too: the value of all of them together, and where they are (SCOUT-015.S5). Null when nobody else has a value on it. */
  shared: { value: number; verdict: BanValue['verdict']; roles: Role[] } | null
}

/** One of our champions against one of theirs. Rounded so that the parts add up. */
export interface Answer {
  champion: Champion
  games: number
  few: boolean
  /** Own estimate in percent. */
  own: number
  /** What the opponent changes: the merged public numbers and own games in it. Null when nothing is known; it counts as 0. */
  matchup: number | null
  /** False: nothing is known about this pair, so `matchup` is only how strong the opponent is in general (SCOUT-014.S4). */
  known: boolean
  total: number
  /** Less than 2 points behind the best one. */
  tie: boolean
  /** The player of the app does not want it, so it answers nothing. spec: POOL-012.S6, DRAFT-022.S1 */
  held?: Held
}

export interface TheirChampion extends ChampionUse {
  /** Null with too few games, when it is gone, and as long as only the mastery is known. */
  ban: BanValue | null
  /** The best first, those with few games last. Empty when it is gone. */
  answers: Answer[]
}

export interface OurChampion extends ChampionUse {
  /** Null as long as only the mastery is known. */
  estimate: number | null
  /** The same against each champion of the lane opponent that is not gone, the best first. */
  against: Pick<Answer, 'champion' | 'matchup' | 'known' | 'total'>[]
  /** In a draft: the player of the app does not want it, so no answer names it. spec: DRAFT-022 */
  held?: Held
}

export interface LanePlayer {
  id: string
  name: string
  me: boolean
  substitute: boolean
  /** spec: SCOUT-024 */
  captain?: boolean
  /** The highest first. */
  accounts: TeamAccount[]
  /** When this player was looked at the last time, the oldest of their accounts. Null before that. spec: SCOUT-008.S6 */
  lookedAt: number | null
  /** All loaded ranked games, and those in this role. */
  games: number
  gamesInRole: number
  /** Under 30 games in this role, also while more are to come. */
  few: boolean
  /** `mastery`: the games are still to come (SCOUT-013). `nothing`: nothing is known in this role (SCOUT-012.S7). */
  stage: 'games' | 'mastery' | 'nothing'
  /** Win rate over all games, in percent. Only the own champions of this player are measured by it (ADR-0007). */
  average: number
  /** The most played champion of another role with 5 games or more there (SCOUT-012.S5). */
  also: { champion: Champion; role: Role; games: number } | null
  /** The most points first. Empty while `stage` is `mastery`: then the champions of the lane are those. No part in any number (SCOUT-012.S14). */
  onlyMastery: OnlyMastery[]
  /** High mastery, or played by both teams, but not in this role. Like `onlyMastery` they have no part in any number. spec: SCOUT-012.S18, SCOUT-012.S19 */
  elsewhere: PlayedElsewhere[]
}

/** A champion of somebody who has played no ranked game on it. The points do not say in which role it is played. */
export interface OnlyMastery {
  champion: Champion
  mastery: number
  both: Both | null
  /** The player of the app does not want it. spec: POOL-012.S6 */
  held?: Held
}
/** A champion that is in the list of its player only with a filter. */
export interface PlayedElsewhere extends Omit<OnlyMastery, 'mastery'> {
  mastery: number | null
  /** In all other roles together, and the one with the most of them. Null when Riot names none, or without a game. */
  games: number
  role: Role | null
}
/** `sure`: this player really plays it, and somebody of the other team does. `some`: both have played it, one of them hardly. spec: SCOUT-012.S19 */
export type Both = 'sure' | 'some'

type LaneChoice = Pick<LanePlayer, 'id' | 'name' | 'captain'>

export interface Lane {
  role: Role
  them: LanePlayer | null
  us: LanePlayer | null
  /** The most played first; gone ones at the end. */
  theirs: TheirChampion[]
  ours: OurChampion[]
  /** Everybody who can play this role in the comparison: the one in the first line-up, then the substitutes (SCOUT-020). */
  choice: { them: LaneChoice[]; us: LaneChoice[] }
}

/** One champion that is worth a ban, also when two enemies play it (SCOUT-015.S5). Then the numbers are those of both together. */
export interface Ban extends Pick<BanValue, 'value' | 'low' | 'high'> {
  champion: Champion
  verdict: Exclude<BanValue['verdict'], 'little'>
  /** Where it is played, the higher value first. */
  roles: Role[]
}

/** A champion that is played much and still not listed as a ban (SCOUT-015.S3). */
export interface Answered {
  role: Role
  champion: Champion
  /** `answer`: `answer` is good against it. `notBetter`: they are hardly better on it than on others. */
  reason: 'answer' | 'notBetter' | 'tooFew' | 'little'
  answer: Champion | null
}

/** What both pages about the next match show at the top. */
export interface NextMatch {
  team: Pick<Team, 'id' | 'name' | 'match'>
  /** The enemy teams in the list of SCR-teams, in its order, and the compared one if it is from the archive. */
  teams: Pick<Team, 'id' | 'name' | 'match'>[]
  /** Null: there is no own team yet (SCOUT-003.S2). */
  own: { id: string } | null
  /** When every player of the enemy was looked at the last time. Null before that. */
  loadedAt: number | null
  /** Matches of the enemy are still to come. */
  loading: boolean
}

export interface ComparisonPage extends NextMatch {
  kind: 'comparison'
  /** Players whose role is not known yet, because none of their games is there (SCOUT-011.S5). They are in no lane. */
  unplaced: { them: string[]; us: string[] }
  /** Always the five roles from top to support. */
  lanes: Lane[]
  /** In the order in which they are shown. */
  bans: Ban[]
  answered: Answered[]
  /** Games that two of our line-up played on one side, by pair of champions, the most first (DRAFT-002.S3). */
  pairs: Record<PairId, PlayedPair[]>
  /** Our results against their champions (DRAFT-003). */
  met: Met[]
  /** About the matchups from OP.GG and Lolalytics. */
  public: PublicState
}

