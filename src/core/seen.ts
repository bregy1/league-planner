// The ranks the app has seen, by season, and which one counts. spec: STAT-033
import { RANK_QUEUES, seasonAt, seasonStart, yearOf, type QueueName, type RankQueue } from './match'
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
/** From this moment on the ranks of the year before have their end. spec: STAT-030.S9 */
export const settledAt = (time: number) => seasonStart(seasonAt(time)) + BEFORE_RESET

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

/** A peak, and its day where that is known. */
export interface PastPeak extends Rank {
  at: number | null
}

/** What OP.GG knows of one year, in solo queue. spec: STAT-030 */
export interface PastRank {
  year: number
  /** Null for the current one, which has not ended. */
  end: Rank | null
  peak: PastPeak | null
}

/**
 * How the question to OP.GG went. `resting`: it refuses, so nobody asks. `unreadable`: it answers in a form the app does
 * not know. spec: STAT-030.S3, STAT-030.S7, STAT-030.S8
 */
export interface PastState {
  state: 'asking' | 'known' | 'failed' | 'resting' | 'unreadable'
  /** The age of what is there. */
  loadedAt: number | null
}

/** The seasons before of the chosen accounts, the newest first, each with the highest ranks and whose they are. spec: STAT-030.S11 */
export interface PastSeasons {
  queue: RankQueue
  years: { year: number; end: Rank; of: string; peak: PastPeak | null; peakOf: string | null }[]
}

/** Of one account. */
export interface RankHistory {
  /** That of the peak. */
  queue: RankQueue
  /** Since when the app has been looking at this account. Null when OP.GG knows the peak of the whole season. */
  since: number | null
  /** The highest of this season. Null while nothing is known of it. */
  peak: PastPeak | null
  /** The seasons before, the newest first, only those of which something is known. */
  past: { queue: RankQueue; years: { year: number; peak: PastPeak | null; end: Rank }[] }
}

/**
 * Of one account in the chosen queue. With all queues and for tournament games it is solo, or the first queue of which
 * something was seen. `known`: what OP.GG says, which is solo only. Where the app has seen no past season of the queue,
 * that is shown instead. Null when nothing is known. spec: STAT-030, STAT-033.S4, STAT-033.S6
 */
export function rankHistory(
  seen: SeenRank[],
  accountId: string,
  chosen: QueueName | null,
  current: number | null,
  known: PastRank[] = [],
): RankHistory | null {
  const mine = seen.filter((row) => row.accountId === accountId).sort((a, b) => b.season - a.season)
  if (mine.length === 0 && known.length === 0) return null
  const hasSolo = known.length > 0 || mine.some((row) => row.queue === 'solo')
  const queue = RANK_QUEUES.find((each) => each === chosen) ?? (hasSolo ? 'solo' : mine[0]!.queue)
  // A season can have begun by the games before its patch is known.
  const thisYear = yearOf(Math.max(current ?? 0, ...mine.map(({ season }) => season)))

  /** Both sources together: the higher peak, and the end the app has seen itself. spec: STAT-030.S6 */
  function yearsOf(wanted: RankQueue) {
    const own = mine.filter((row) => row.queue === wanted).map(({ season, peak, last }) => ({ year: yearOf(season), peak, end: last }))
    const theirs = wanted === 'solo' ? known : []
    const years = [...new Set([...own, ...theirs].map(({ year }) => year))].sort((a, b) => b - a)
    return years.map((year) => {
      const both = [own, theirs].map((list) => list.find((each) => each.year === year))
      const peaks = both.flatMap((each) => each?.peak ?? [])
      return { year, peak: peaks.toSorted((a, b) => rankValue(b) - rankValue(a))[0] ?? null, end: both[0]?.end ?? both[1]?.end ?? null }
    })
  }
  const pastOf = (wanted: RankQueue) =>
    // spec: STAT-030.S5
    yearsOf(wanted).flatMap(({ year, peak, end }) => (year < thisYear && end ? [{ year, peak, end }] : []))

  const past = pastOf(queue)
  // spec: STAT-030.S4 — only a source that knows this season knows its peak better than the app.
  const told = queue === 'solo' && known.some(({ year, peak }) => year === thisYear && peak)
  const looks = mine.filter((row) => row.queue === queue).map(({ since }) => since)
  return {
    queue,
    since: looks.length === 0 || told ? null : Math.min(...looks),
    peak: yearsOf(queue).find(({ year }) => year === thisYear)?.peak ?? null,
    past: past.length > 0 ? { queue, years: past } : { queue: 'solo', years: pastOf('solo') },
  }
}

/** Of a single account it is the same as its history. `known`: what OP.GG says, by account. spec: STAT-030.S11, STAT-030.S13 */
export function highestPast(seen: SeenRank[], ids: string[], chosen: QueueName | null, current: number | null, known: Map<string, PastRank[]>): PastSeasons {
  // A season that has begun for one of them has ended for all.
  const newest = Math.max(current ?? 0, ...seen.filter(({ accountId }) => ids.includes(accountId)).map(({ season }) => season))
  const all = ids.flatMap((id) => {
    const past = rankHistory(seen, id, chosen, newest, known.get(id))?.past
    return past && past.years.length > 0 ? [{ id, ...past }] : []
  })
  const queues = all.map(({ queue }) => queue)
  const queue = RANK_QUEUES.find((each) => each === chosen && queues.includes(each)) ?? (queues.includes('solo') ? 'solo' : (queues[0] ?? 'solo'))
  const ofQueue = all.filter((each) => each.queue === queue)
  const highest = <T extends { rank: Rank }>(list: T[]) => list.toSorted((a, b) => rankValue(b.rank) - rankValue(a.rank))[0]
  const years = [...new Set(ofQueue.flatMap(({ years }) => years.map(({ year }) => year)))].sort((a, b) => b - a)
  return {
    queue,
    years: years.map((year) => {
      const mine = ofQueue.flatMap(({ id, years }) => years.filter((each) => each.year === year).map(({ end, peak }) => ({ id, end, peak })))
      const end = highest(mine.map(({ id, end }) => ({ id, rank: end })))!
      const peak = highest(mine.flatMap(({ id, peak }) => (peak ? [{ id, rank: peak }] : [])))
      return { year, end: end.rank, of: end.id, peak: peak?.rank ?? null, peakOf: peak?.id ?? null }
    }),
  }
}

/** What is exchanged of a season in a queue: the highest rank, and of one that is over also the last. spec: TEAM-004.S6 */
export interface KnownPeak {
  queue: RankQueue
  season: number
  peak: Seen
  last?: Seen
}

/** The highest that either has seen, and the latest end. Where both are as good, `theirs` stays. */
export function mergePeaks(ours: KnownPeak[], theirs: KnownPeak[]): KnownPeak[] {
  const merged = new Map(theirs.map((each) => [`${each.queue} ${each.season}`, each]))
  for (const our of ours) {
    const key = `${our.queue} ${our.season}`
    const their = merged.get(key)
    if (!their) {
      merged.set(key, our)
      continue
    }
    const last = our.last && (!their.last || our.last.at > their.last.at) ? our.last : their.last
    merged.set(key, { ...their, peak: rankValue(our.peak) > rankValue(their.peak) ? our.peak : their.peak, ...(last && { last }) })
  }
  return [...merged.values()]
}
