import { OWN_TEAM } from '../core/analysis'
import type { ChatAbout, ChatSubject } from '../core/chat'
import type { PairId, Question } from '../core/draft'
import type { Role } from '../core/match'
import { FIRST_FILTERS, type Champion, type Filters, type OpponentKind, type ProfileChoice, type Score, type Status, type SyncState } from '../core/types'
import type { TeamPage } from './Shell'

export type Side = 'them' | 'us'

/** Which champions the part "players" of SCR-facts shows (SCOUT-012.S11). */
export const MARKED = ['all', 'oneTrick', 'many', 'mastery', 'both'] as const
export type Marked = (typeof MARKED)[number]

/** The parts of SCR-facts, one at a time. The first one is open at first. spec: SCOUT-048 */
export const PARTS = ['players', 'tournament', 'pool', 'facts', 'prep', 'ai'] as const
export type Part = (typeof PARTS)[number]
/** Which champions the part "pool" lists (SCOUT-029.S5, SCOUT-029.S8). */
export const POOL_FILTERS = ['all', 'blind', 'answer'] as const
export type PoolFilter = (typeof POOL_FILTERS)[number]
/** In which order the champions of a player stand there (SCOUT-012.S13). */
export const ORDERS = ['games', 'mastery'] as const
export type Order = (typeof ORDERS)[number]

/** A player whose details are open (SCOUT-023). `champion`: null is the most played one. */
export interface OpenPlayer {
  /** The enemy team they were opened with, also for one of us. Null: one of us, without an enemy. */
  team: string | null
  player: string
  /** Name and role for the tab, as they were when it was opened. */
  name: string
  role: Role
  side: Side
  champion: number | null
}

/** A player whose profile is open, with what it keeps as long as it is open (SCOUT-037). */
export interface OpenProfile {
  player: string
  /** For the tab, as it was when it was opened. */
  name: string
  /** The accounts that are not ticked. */
  off: string[]
  filters: Filters
  /** Whose page has taken the place of the profile, with filters of its own (STAT-015.S3). */
  champion: { champion: Champion; filters: Filters; top: number } | null
  /** How far it was scrolled when another tab was shown. spec: GAME-001.S2 */
  top: number
  opponents: OpponentKind
  /** Which of the two pages of the player is shown. spec: STAT-039.S4 */
  view: 'profile' | 'strengths'
}

/** spec: A-154 — as it begins each time. */
export const profileOf = (player: string, name: string): OpenProfile => ({ player, name, off: [], filters: FIRST_FILTERS, champion: null, top: 0, opponents: 'lane', view: 'profile' })

/** The same player with the page Strengths in front, in the role of the team. spec: SCOUT-050.S5 */
export const strengthsOf = (player: string, name: string, role: Role): OpenProfile => ({ ...profileOf(player, name), filters: { ...FIRST_FILTERS, role }, view: 'strengths' })

/** A game as the list says it that it was opened from. */
export interface ListedGame {
  id: string
  champion: string
  enemy: string | null
  score: Score
  /** Whose game it is, in a list where that is not the same for all. Else as the open one. spec: SCOUT-063.S5 */
  of?: OpenGame['of']
}
/** A game that is open (GAME-001). */
export interface OpenGame {
  id: string
  /** All of the list that can be opened, the newest first. spec: GAME-001.S3 */
  list: ListedGame[]
  /** Of a player of a team. Null: of the own accounts. */
  of: (ProfileChoice & { name: string }) | null
  /** The tab that was shown when it was opened, and is again when it closes. Null: the page. spec: GAME-001.S2 */
  from: string | null
  /** Tells its tab apart, whichever game is in it by now. */
  nr: number
}

/** A new chat with the own AI about what a page showed (ASK-011). */
export interface OpenChat {
  about: ChatAbout
  /** For the name of the tab. */
  subject: ChatSubject
  /** As of a game. */
  from: string | null
  /** One that is there already, in place of a new one. spec: ASK-012.S6 */
  chat?: string
}

/** What stands in a tab above the pages. */
export type OpenPage = OpenPlayer | OpenProfile | OpenGame | OpenChat
export const isProfile = (open: OpenPage): open is OpenProfile => 'off' in open
export const isGame = (open: OpenPage): open is OpenGame => 'list' in open
export const isChat = (open: OpenPage): open is OpenChat => 'about' in open

/** The tabs of an area. */
export interface TabView {
  /** In the order in which they were opened. */
  tabs: OpenPage[]
  /** The one that is open, by its place in `tabs`. Null: the page itself. */
  tab: number | null
}

/** What the pages of the area Team keep while the app is open. */
export interface TeamView extends TabView {
  /** The enemy team that was chosen on SCR-teams. Null: the one with the next match. */
  team: string | null
  /** The team that is open on SCR-teams, the own one as well. Null: the own one, or the one with the next match (SCOUT-031.S1). */
  open: string | null
  /** The teams of SCR-facts, one or two, `OWN_TEAM` first (SCOUT-025). */
  analysed: string[]
  /** One of two that is not shown at the moment (SCOUT-025.S7). */
  hidden: string | null
  part: Part
  /** In the part "pool": whose champions, by the place in the teams (SCOUT-029.S6), and which ones. */
  poolOf: 0 | 1
  poolFilter: PoolFilter
  /** Whether the results of the players count, on SCR-facts and in the draft (SCOUT-034). */
  ownResults: boolean
  order: Order
  /** In the part "players": the role that is seen alone, with both players side by side. Null: all five (SCOUT-012.S15). */
  lane: Role | null
  /** The archive on SCR-teams is open (SCOUT-009.S6). */
  archive: boolean
  /** The table of the strengths is open on SCR-teams, for every team (SCOUT-050.S1). */
  strengths: boolean
  /** By team: players who take the place of the first line-up on SCR-facts (SCOUT-020). */
  lineups: Record<string, string[]>
  marked: Marked
  /** The match that is open on SCR-matches, and its game. Null: the list. */
  fixture: { id: string; game: number } | null
  /** The open question of the draft preparation (DRAFT-001.S2). */
  ask: Question | null
  /** Which two of us the question about a pair is about. */
  pair: PairId
}
export const FIRST_TEAM_VIEW: TeamView = {
  ...{ team: null, open: null, archive: false, strengths: false, lineups: {}, marked: 'all' as const },
  ...{ analysed: [OWN_TEAM], hidden: null, part: PARTS[0] as Part, poolOf: 0 as const, poolFilter: 'all' as const, ownResults: true, order: 'games' as const, lane: null },
  ...{ tabs: [], tab: null, fixture: null, ask: null, pair: 'bot' as const },
}

/** SCR-facts with the own team and this one, or with the own team alone. spec: SCOUT-025.S4 */
export const comparedWith = (view: TeamView, team: string | null): TeamView => ({ ...view, analysed: team === null ? [OWN_TEAM] : [OWN_TEAM, team], hidden: null, poolOf: 0 })

export interface TeamProps {
  status: Status
  sync: SyncState
  locale: string
  view: TeamView
  onView(view: TeamView): void
  onPage(page: TeamPage): void
}
