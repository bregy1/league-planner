// What a game brought in LP. Riot only names the rank of now, so it is worked out from the looks before and after.
// spec: STAT-045
import { DIVISIONS, TIERS } from './rank'
import type { Rank } from './types'

/** One look at the rank of an account in one queue. Only kept when something was different from the look before. */
export interface RankLook extends Rank {
  at: number
  /** Won and lost games of the season, as Riot counts them. */
  games: number
  season: number
}

/** `games`: how many share these points, because nobody looked between them. */
export interface LpOfGame {
  points: number
  games: number
}

/** More games than this between two looks say nothing about one of them. spec: STAT-045.S4, A-408 */
export const MOST_TOGETHER = 10

const MASTER = TIERS.indexOf('MASTER')
const DIVISION = 100
const TIER = DIVISIONS.length * DIVISION

/** All LP from the lowest rank on. From Master on there are no divisions, and the three tiers share one count. */
export function allPoints({ tier, division, points }: Rank): number {
  const at = TIERS.indexOf(tier)
  return at >= MASTER ? MASTER * TIER + points : at * TIER + DIVISIONS.indexOf(division) * DIVISION + points
}

/**
 * `looks` and `games` are of one account in one queue, the games are those that count. A pair of looks is only used when
 * Riot counts as many new games as are stored between them. Otherwise one is missing, or Riot was late.
 */
export function lpOfGames(looks: RankLook[], games: { id: string; endedAt: number }[]): Map<string, LpOfGame> {
  const inOrder = looks.toSorted((a, b) => a.at - b.at)
  const ended = games.toSorted((a, b) => a.endedAt - b.endedAt)
  const found = new Map<string, LpOfGame>()

  /** The first look after this one that fits together with it, and the games between. */
  function next(from: number): { to: number; between: typeof ended } | null {
    const before = inOrder[from]!
    for (let to = from + 1; to < inOrder.length; to++) {
      const after = inOrder[to]!
      const more = after.games - before.games
      const between = ended.filter(({ endedAt }) => endedAt > before.at && endedAt <= after.at)
      // spec: STAT-045.S5, STAT-045.S4, STAT-045.S6
      if (after.season !== before.season || more < 0 || more > MOST_TOGETHER || (more === 0 && between.length === 0)) return null
      if (more === between.length) return { to, between }
    }
    return null
  }

  for (let from = 0; from < inOrder.length - 1; ) {
    const fits = next(from)
    if (!fits) {
      from++
      continue
    }
    const points = allPoints(inOrder[fits.to]!) - allPoints(inOrder[from]!)
    for (const { id } of fits.between) found.set(id, { points, games: fits.between.length })
    from = fits.to
  }
  return found
}
