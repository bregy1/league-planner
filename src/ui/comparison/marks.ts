import type { ChampionUse } from '../../core/team'
import type { Marked } from '../teams'

/** From here on a number stands out. spec: SCOUT-012.S10 */
export const HIGH = { games: 40, mastery: 200_000 } as const

export const isMany = ({ games }: Pick<ChampionUse, 'games'>) => games >= HIGH.games
export const isHigh = ({ mastery }: Pick<ChampionUse, 'mastery'>) => (mastery ?? 0) >= HIGH.mastery

/** Whether a champion stays bright. spec: SCOUT-012.S11 */
export function isMarked(use: Pick<ChampionUse, 'games' | 'mastery' | 'oneTrick' | 'both'>, marked: Marked): boolean {
  return { all: true, oneTrick: use.oneTrick, many: isMany(use), mastery: isHigh(use), both: use.both }[marked]
}

/** The most played, and whatever else the player looks for. spec: SCOUT-012.S2 */
export const shownOf = <Use extends ChampionUse>(uses: Use[], most: number, marked: Marked): Use[] =>
  uses.filter((use, i) => i < most || (marked !== 'all' && isMarked(use, marked)))
