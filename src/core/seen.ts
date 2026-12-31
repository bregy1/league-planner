// The ranks the app has seen, by season, and which one counts. spec: STAT-033
import { RANK_QUEUES, seasonStart, yearOf, type QueueName, type RankQueue } from './match'
import { rankValue } from './rank'
import type { Rank } from './types'

export interface Seen extends Rank {
  /** When it was seen. */
  at: number
}

/** What was seen of one account in one queue and season. */
export interface SeenRank {
  accountId: string
  queue: RankQueue
  season: number
  peak: Seen
  last: Seen
  /** Won and lost games of the last one, as Riot counts them. Null when it did not say. */
  games: number | null
  /** The first look. */
  since: number
}

/** So long after the first day of its year the numbers of a new patch say nothing about the ranks yet (STAT-033.S3). */
const BEFORE_RESET = 14 * 24 * 60 * 60 * 1000

/**
 * The season a rank belongs to that is fetched now. `current` is that of the app, by patch; `last` is what was seen
 * last of this account in this queue. Riot does not say when it resets, but then the games of a rank begin again.
 */
export function seasonOfRank(current: number, last: Pick<SeenRank, 'season' | 'games'> | undefined, games: number | null, at: number): number {
  if (!last) return current
  const fallen = games !== null && last.games !== null && games < last.games
  if (last.season < current) {
    if (fallen) return current
    return last.season === current - 1 && at < seasonStart(current) + BEFORE_RESET ? last.season : current
  }
  // The reset can come before the first patch of its season is known.
  if (fallen && at >= seasonStart(last.season + 1)) return last.season + 1
  return last.season
}

/**
 * The rank that counts in one queue: what Riot says today, and while nothing was seen in the current season, the last
 * one of the season before, which then names its year. `newest` is the latest season seen. spec: STAT-033.S5
 */
export function countingRank(today: Rank | undefined, newest: SeenRank | undefined, current: number | null): Rank | null {
  if (!newest || current === null || newest.season >= current) return today ?? null
  const year = yearOf(newest.season)
  if (today) return { ...today, year }
  if (newest.season < current - 1) return null
  const { tier, division, points } = newest.last
  return { tier, division, points, year }
}

/** Of one account, in one queue. */
export interface RankHistory {
  queue: RankQueue
  /** Since when the app has been looking at this account. */
  since: number
  /** The highest of this season. Null while nothing was seen in it. */
  peak: Seen | null
  /** The seasons before, the newest first, only those of which something was seen. */
  past: { year: number; peak: Seen; end: Seen }[]
}

/**
 * Of one account in the chosen queue. With all queues and for tournament games it is solo, or the first queue of which
 * something was seen. Null when nothing was. spec: STAT-033.S4, STAT-033.S6
 */
export function rankHistory(seen: SeenRank[], accountId: string, chosen: QueueName | null, current: number | null): RankHistory | null {
  const mine = seen.filter((row) => row.accountId === accountId)
  const queue = RANK_QUEUES.find((each) => each === chosen) ?? RANK_QUEUES.find((each) => mine.some((row) => row.queue === each))
  const rows = mine.filter((row) => row.queue === queue).sort((a, b) => b.season - a.season)
  if (!queue || !rows[0]) return null
  // A season can have begun by the games before its patch is known.
  const now = Math.max(current ?? 0, rows[0].season)
  return {
    queue,
    since: Math.min(...rows.map(({ since }) => since)),
    peak: rows.find(({ season }) => season === now)?.peak ?? null,
    past: rows.filter(({ season }) => season < now).map(({ season, peak, last }) => ({ year: yearOf(season), peak, end: last })),
  }
}
