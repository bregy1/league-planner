import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Group } from '../core/types'
import { Edge } from './Breakdown'
import { Scroll } from './Scroll'
import { SortHeading, useSorting, type Sorting } from './SortHeading'
import { wholeNumber } from './time'
import { Gold, show } from './values'

const COLUMNS = ['games', 'winRate', 'kda', 'gold'] as const
type ShortColumn = 'name' | (typeof COLUMNS)[number]

interface Props {
  /** What the table is about. */
  title: string
  /** Heading of the first column. */
  heading: string
  /** Groups that belong together stand together, also when they are sorted. */
  blocks: Group[][]
  /** How the blocks are sorted already. Without it they have an order of their own. */
  start?: Sorting<ShortColumn>
  name(group: Group): ReactNode
  locale: string
}

/** The four numbers that matter most, per group. spec: STAT-011, STAT-020 */
export function ShortTable({ title, heading, blocks, start, name, locale }: Props) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting<Group, ShortColumn>(
    {
      name: (group) => group.champion?.name ?? String(name(group)),
      games: ({ games }) => games,
      winRate: ({ winRate }) => winRate,
      kda: ({ kda }) => kda,
      gold: ({ gold }) => gold,
    },
    start,
  )
  return (
    <Scroll rows={blocks.flat().length} label={title}>
      <table className="games">
        <thead>
          <tr>
            <SortHeading {...by} column="name" text={heading} rising />
            {COLUMNS.map((column) => (
              <SortHeading key={column} {...by} column={column} text={t(`stat.${column}`)} className="number" />
            ))}
          </tr>
        </thead>
        {blocks.map((groups, index) => (
          <tbody key={index}>
            {sorted(groups).map((group) => (
              <tr key={group.key} data-first={group === groups[0] || undefined}>
                <th scope="row">{name(group)}</th>
                <td className="number">{wholeNumber(locale, group.games)}</td>
                <td className="number">
                  {show(t, locale, 'winRate', group.winRate)} <Edge winRate={group.winRate} />
                </td>
                <td className="number">{show(t, locale, 'kda', group.kda)}</td>
                <td className="number">
                  <Gold value={group.gold} t={t} locale={locale} />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </Scroll>
  )
}
