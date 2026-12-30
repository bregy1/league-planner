import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Group } from '../core/types'
import { Edge } from './Breakdown'
import { Scroll } from './Scroll'
import { SortHeading, useSorting, type Sorting } from './SortHeading'
import { wholeNumber } from './time'
import { Gold, points, ScoreLine, show } from './values'

const COLUMNS = ['games', 'winRate', 'kda', 'gold'] as const
type ShortColumn = 'name' | 'mastery' | (typeof COLUMNS)[number]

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
  /** Points by champion. Without them there is no such column. spec: STAT-011.S5 */
  mastery?: Readonly<Record<number, number>>
  locale: string
}

/** The four numbers that matter most, per group. spec: STAT-011, STAT-020 */
export function ShortTable({ title, heading, blocks, start, name, mastery, locale }: Props) {
  const { t } = useTranslation()
  // No points are missing points, so that they are last in both directions.
  const pointsOf = ({ champion }: Group) => (champion && mastery?.[champion.id]) || null
  const { sorted, by } = useSorting<Group, ShortColumn>(
    {
      name: (group) => group.champion?.name ?? String(name(group)),
      games: ({ games }) => games,
      winRate: ({ winRate }) => winRate,
      kda: ({ kda }) => kda,
      gold: ({ gold }) => gold,
      mastery: pointsOf,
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
            {mastery && <SortHeading {...by} column="mastery" text={t('pool.mastery')} meaning={t('pool.mastery.meaning')} className="number" />}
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
                <td className="number withScore">
                  {show(t, locale, 'kda', group.kda)} <ScoreLine score={group.score} digits={1} locale={locale} />
                </td>
                <td className="number">
                  <Gold value={group.gold} t={t} locale={locale} />
                </td>
                {mastery && <td className="number">{points(t, locale, pointsOf(group))}</td>}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </Scroll>
  )
}
