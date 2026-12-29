import { sortBy } from '../../core/sort'
import type { ChampionUse, OnlyMastery } from '../../core/team'
import type { Sorting } from '../SortHeading'

export const USE_COLUMNS = ['games', 'share', 'winRate', 'plays', 'mastery', 'last14Days', 'lastPlayedAt'] as const
export type UseColumn = 'name' | (typeof USE_COLUMNS)[number]

/** What is not known without a ranked game stands last. Those that are equal keep their order: the most played first. spec: SCOUT-023.S4, SCOUT-023.S6 */
export const sortUses = <Use extends ChampionUse | OnlyMastery>(uses: Use[], { column, descending }: Sorting<UseColumn>): Use[] =>
  sortBy(uses, (use) => (column === 'name' ? use.champion.name : column === 'mastery' ? use.mastery : 'games' in use ? use[column] : null), descending)
