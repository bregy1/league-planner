import type { Fact, PairId, Question } from '../core/draft'
import type { Role } from '../core/match'
import type { Status, SyncState } from '../core/types'
import type { TeamPage } from './Shell'

export type Side = 'them' | 'us'
/** One champion of one player on the board. */
export interface Chosen {
  side: Side
  role: Role
  champion: number
}

/** What the pages of the area Team keep while the app is open. */
export interface TeamView {
  /** The enemy team that was chosen. Null: the next match day. */
  team: string | null
  /** The archive on SCR-teams is open (SCOUT-009.S6). */
  archive: boolean
  /** By enemy team: champions that are gone, and players who take the place of the first line-up (SCOUT-018.S3, SCOUT-020). */
  series: Record<string, { gone: number[]; lineup: string[] }>
  /** The open question on SCR-comparison (DRAFT-001.S2). Null: the own champion that was chosen. */
  ask: Question | null
  /** Which two of us the question about a pair is about. */
  pair: PairId
  /** What was chosen on SCR-comparison: a champion of each side, and the ones a pair stands against. It counts only for its own enemy team. */
  chosen: ({ team: string; foes: Partial<Record<Role, number>> } & Record<Side, Chosen | null>) | null
  /** The champions of the fact that led to the open question (DRAFT-008.S3). Null: it was opened in another way. */
  fact: number[] | null
  /** Which facts SCR-facts shows (DRAFT-008.S2). */
  about: Fact['about'] | 'all'
}
export const FIRST_TEAM_VIEW: TeamView = { team: null, archive: false, series: {}, ask: 'ban', pair: 'bot', chosen: null, fact: null, about: 'all' }

export interface TeamProps {
  status: Status
  sync: SyncState
  locale: string
  view: TeamView
  onView(view: TeamView): void
  onPage(page: TeamPage): void
}
