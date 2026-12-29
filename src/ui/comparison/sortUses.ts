import { sortBy } from '../../core/sort'
import type { ChampionUse } from '../../core/team'
import type { Sorting } from '../SortHeading'

export const USE_COLUMNS = ['games', 'share', 'winRate', 'plays', 'mastery', 'last14Days', 'lastPlayedAt'] as const
export type UseColumn = 'name' | (typeof USE_COLUMNS)[number]

/** Those that are equal keep their order: the most played first. spec: SCOUT-023.S4 */
export const sortUses = <Use extends ChampionUse>(uses: Use[], { column, descending }: Sorting<UseColumn>): Use[] =>
  sortBy(uses, (use) => (column === 'name' ? use.champion.name : use[column]), descending)
