import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { FEW, sortGroups } from '../core/stats'
import type { Account, Champion as ChampionData, Group, Grouping, SortColumn } from '../core/types'
import { Champion } from './Champion'
import { count, wholeNumber } from './time'
import { Tip } from './Tip'
import { Gold, groupName, show } from './values'

export interface Sorting {
  column: SortColumn
  descending: boolean
}

interface Props {
  groups: Group[]
  grouping: Grouping
  sorting: Sorting
  onSort(sorting: Sorting): void
  /** Opens the page of an own champion (STAT-015.S2). */
  onChampion(champion: ChampionData): void
  accounts: Account[]
  attempt: string
  locale: string
}

export const COLUMNS = ['games', 'wins', 'losses', 'winRate', 'kda', 'cs', 'gold', 'vision', 'last'] as const

/** spec: STAT-012 to STAT-014 */
export function Breakdown({ groups, grouping, sorting, onSort, onChampion, accounts, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { column: sorted, descending } = sorting
  const rows = useMemo(
    () => sortGroups(groups, sorted, descending, (group) => groupName(t, accounts, grouping, group)),
    [groups, sorted, descending, grouping, accounts, t],
  )
  const few = rows.filter(({ games }) => games < FEW)

  const heading = (column: SortColumn, text: string, meaning: string) => (
    <th
      key={column}
      scope="col"
      className={column === 'name' || column === 'last' ? '' : 'number'}
      aria-sort={sorted !== column ? undefined : descending ? 'descending' : 'ascending'}
    >
      <Tip
        className="sort"
        text={meaning}
        // Numbers start with the highest, names with A.
        onClick={() => onSort({ column, descending: sorted === column ? !descending : column !== 'name' })}
      >
        {text}
      </Tip>
    </th>
  )
  const row = (group: Group) => (
    <tr key={group.key}>
      <th scope="row">
        {group.champion ? (
          <Champion champion={group.champion} attempt={attempt} onOpen={grouping === 'champion' ? onChampion : undefined} />
        ) : (
          groupName(t, accounts, grouping, group)
        )}
      </th>
      <td className="number">{wholeNumber(locale, group.games)}</td>
      <td className="number">{wholeNumber(locale, group.wins)}</td>
      <td className="number">{wholeNumber(locale, group.losses)}</td>
      <td className="number">
        {show(t, locale, 'winRate', group.winRate)} <Edge winRate={group.winRate} />
      </td>
      <td className="number">{show(t, locale, 'kda', group.kda)}</td>
      <td className="number">{show(t, locale, 'cs', group.cs)}</td>
      <td className="number">
        <Gold value={group.gold} t={t} locale={locale} />
      </td>
      <td className="number">{show(t, locale, 'vision', group.vision)}</td>
      <td>
        <LastResults results={group.last} />
      </td>
    </tr>
  )
  return (
    <table className="games breakdown">
      <thead>
        <tr>
          {heading('name', t(`stat.by.${grouping}`), t('stat.sort.name'))}
          {COLUMNS.map((column) => heading(column, t(`stat.${column}`), t(`stat.${column}.meaning`)))}
        </tr>
      </thead>
      {rows.length > few.length && <tbody>{rows.filter(({ games }) => games >= FEW).map(row)}</tbody>}
      {few.length > 0 && (
        <tbody>
          <tr className="divider">
            <th colSpan={COLUMNS.length + 1} scope="rowgroup">
              {t('stat.few', { ...count(locale, few.length), few: FEW })}
            </th>
          </tr>
          {few.map(row)}
        </tbody>
      )}
    </table>
  )
}

/** How far the win rate is from 50%, to the right or to the left. The number stands next to it. */
export function Edge({ winRate }: { winRate: number }) {
  const width = `${Math.min(50, Math.abs(winRate - 50) * 2)}%`
  return (
    <span className="edge" aria-hidden="true">
      <i className={winRate >= 50 ? 'win' : 'loss'} style={{ width }} />
    </span>
  )
}

function LastResults({ results }: { results: boolean[] }) {
  const { t } = useTranslation()
  const text = t('stat.last.results', { wins: results.filter(Boolean).length, count: results.length })
  return (
    <span className="ticks" role="img" aria-label={text} title={text}>
      {results.map((win, index) => (
        <i key={index} className={win ? 'win' : 'loss'} />
      ))}
    </span>
  )
}
