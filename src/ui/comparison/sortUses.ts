import type { ChampionUse } from '../../core/team'
import type { Sorting } from '../SortHeading'

export const USE_COLUMNS = ['games', 'share', 'winRate', 'plays', 'mastery', 'last14Days', 'lastPlayedAt'] as const
export type UseColumn = 'name' | (typeof USE_COLUMNS)[number]

/** What is not known stands at the end in either direction, and those that are equal keep their order: the most played first. */
export function sortUses<Use extends ChampionUse>(uses: Use[], { column, descending }: Sorting<UseColumn>): Use[] {
  const sign = descending ? -1 : 1
  if (column === 'name') return uses.toSorted((a, b) => sign * a.champion.name.localeCompare(b.champion.name))
  return uses.toSorted((a, b) => {
    const [x, y] = [a[column], b[column]]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    return sign * (x - y)
  })
}
