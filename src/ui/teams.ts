import type { PairId, Question } from '../core/draft'
import type { Role } from '../core/match'
import type { Status, SyncState } from '../core/types'
import type { TeamPage } from './Shell'

export type Side = 'them' | 'us'

/** Which champions stay bright on SCR-facts (SCOUT-012.S11). */
export const MARKED = ['all', 'oneTrick', 'many', 'mastery', 'both'] as const
export type Marked = (typeof MARKED)[number]

/** A player whose details are open (SCOUT-023). `champion`: null is the most played one. */
export interface OpenPlayer {
  /** The enemy team they were opened with, also for one of us. */
  team: string
  player: string
  /** Name and role for the tab, as they were when it was opened. */
  name: string
  role: Role
  side: Side
  champion: number | null
}

/** What the pages of the area Team keep while the app is open. */
export interface TeamView {
  /** The enemy team that was chosen. Null: the one with the next match. */
  team: string | null
  /** The archive on SCR-teams is open (SCOUT-009.S6). */
  archive: boolean
  /** By enemy team: players who take the place of the first line-up on SCR-facts (SCOUT-020). */
  lineups: Record<string, string[]>
  marked: Marked
  /** SCR-player in the place of SCR-facts, with "Back". */
  player: OpenPlayer | null
  /** SCR-player in tabs of their own, in the order in which they were opened. */
  tabs: OpenPlayer[]
  /** The tab that is open, by its place in `tabs`. Null: the page itself. */
  tab: number | null
  /** The match that is open on SCR-matches, and its game. Null: the list. */
  fixture: { id: string; game: number } | null
  /** The open question on SCR-match (DRAFT-001.S2). */
  ask: Question | null
  /** Which two of us the question about a pair is about. */
  pair: PairId
}
export const FIRST_TEAM_VIEW: TeamView = {
  ...{ team: null, archive: false, lineups: {}, marked: 'all' as const },
  ...{ player: null, tabs: [], tab: null, fixture: null, ask: null, pair: 'bot' as const },
}

export interface TeamProps {
  status: Status
  sync: SyncState
  locale: string
  view: TeamView
  onView(view: TeamView): void
  onPage(page: TeamPage): void
}
