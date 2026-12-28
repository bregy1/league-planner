import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Group } from '../core/types'
import { Edge } from './Breakdown'
import { wholeNumber } from './time'
import { Gold, show } from './values'

interface Props {
  /** Heading of the first column. */
  heading: string
  /** Groups that belong together stand together. */
  blocks: Group[][]
  name(group: Group): ReactNode
  locale: string
}

/** The four numbers that matter most, per group. spec: STAT-011, STAT-020 */
export function ShortTable({ heading, blocks, name, locale }: Props) {
  const { t } = useTranslation()
  return (
    <table className="games">
      <thead>
        <tr>
          <th scope="col">{heading}</th>
          <th scope="col" className="number">{t('stat.games')}</th>
          <th scope="col" className="number">{t('stat.winRate')}</th>
          <th scope="col" className="number">{t('stat.kda')}</th>
          <th scope="col" className="number">{t('stat.gold')}</th>
        </tr>
      </thead>
      {blocks.map((groups, index) => (
        <tbody key={index}>
          {groups.map((group) => (
            <tr key={group.key}>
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
  )
}
