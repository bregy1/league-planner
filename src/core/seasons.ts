// One season or several together as the period of a page. spec: STAT-032
import { seasonOf, yearOf } from './match'
import type { Game } from './stats'
import type { Period, SeasonGames, Seasons } from './types'

/** spec: STAT-032.S6 — with fewer games the current season says little. */
export const SHORT_SEASON = 20

/** The seasons with stored games, the newest first. */
export function countSeasons(games: Game[]): SeasonGames[] {
  const counts = new Map<number, number>()
  for (const { patch } of games) {
    const season = seasonOf(patch)
    if (season !== null) counts.set(season, (counts.get(season) ?? 0) + 1)
  }
  return [...counts].map(([season, games]) => ({ season, games })).sort((a, b) => b.season - a.season)
}

/** Those that can be ticked: with stored games, and those that are chosen and must be unticked again. */
export function seasonsToTick(period: Period, stored: SeasonGames[]): SeasonGames[] {
  const without = Array.isArray(period) ? period.filter((season) => !stored.some((each) => each.season === season)) : []
  return [...stored, ...without.map((season) => ({ season, games: 0 }))].sort((a, b) => b.season - a.season)
}

/** "Season" ticks the current one. spec: STAT-032.S4 */
export const isTicked = (period: Period, season: number, current: number | null) =>
  Array.isArray(period) ? period.includes(season) : period === 'season' && season === current

/** The period after a season was ticked or unticked. Without one left it is the current season. spec: STAT-032.S3, STAT-032.S4 */
export function toggleSeason(period: Period, season: number, { current, seasons }: Seasons): Period {
  const before = Array.isArray(period) ? period : seasons.filter((each) => isTicked(period, each.season, current)).map((each) => each.season)
  const after = before.includes(season) ? before.filter((each) => each !== season) : [...before, season].sort((a, b) => b - a)
  return after.length > 0 ? after : 'season'
}

/** The season before the current one, when that is short and the one before has more. spec: STAT-032.S6 */
export function offeredSeason(period: Period, { current, seasons }: Seasons): { current: number; games: number; before: number } | null {
  if (period !== 'season' || current === null) return null
  const gamesOf = (season: number) => seasons.find((each) => each.season === season)?.games ?? 0
  const games = gamesOf(current)
  return games < SHORT_SEASON && gamesOf(current - 1) > games ? { current, games, before: current - 1 } : null
}

/** "2026 + 2025" */
export const yearsOf = (seasons: number[]) => seasons.toSorted((a, b) => b - a).map(yearOf).join(' + ')
