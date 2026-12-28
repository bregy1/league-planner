import type { Role } from '../core/match'
import type { Status, SyncState } from '../core/types'
import type { TeamPage } from './Shell'

/** What both pages of the area Team keep while the app is open. */
export interface TeamView {
  /** The enemy team that was chosen. Null: the next match day. */
  team: string | null
  /** The archive on SCR-teams is open (SCOUT-009.S6). */
  archive: boolean
  /** By enemy team: champions that are gone, and players who take the place of the first line-up (SCOUT-018.S3, SCOUT-020). */
  series: Record<string, { gone: number[]; lineup: string[] }>
  /** The chosen champion on SCR-comparison. It counts only for its own enemy team. */
  chosen: { team: string; side: 'them' | 'us'; role: Role; champion: number } | null
}
export const FIRST_TEAM_VIEW: TeamView = { team: null, archive: false, series: {}, chosen: null }

export interface TeamProps {
  status: Status
  sync: SyncState
  locale: string
  view: TeamView
  onView(view: TeamView): void
  onPage(page: TeamPage): void
}
