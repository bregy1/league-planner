import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Value } from '../../core/sort'
import type { Champion as ChampionData } from '../../core/types'
import { Champion } from '../Champion'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { wholeNumber } from '../time'

/** Champions listed before all are asked for. spec: MODE-003.S2 */
const FIRST = 8

export interface Column<Row> {
  key: string
  text: string
  meaning?: string
  /** What it is sorted by. */
  value(row: Row): Value
  cell(row: Row): ReactNode
  /** Begins with the lowest. */
  rising?: boolean
  /** Not a number, so it stands at the left. */
  words?: boolean
  /** Goes first when the box is narrow, and `2` before `1`. */
  narrow?: 1 | 2
}

interface Props<Row> {
  title: string
  className: string
  rows: readonly Row[]
  columns: Column<Row>[]
  /** Beside the title. */
  mark?: ReactNode
  /** Below the title. */
  note?: ReactNode
  /** In place of a table without rows. */
  none?: string
  first?: number
  /** In place of showing all here. */
  onAll?(): void
  /** One can be chosen, which then counts alone. spec: MODE-005.S3 */
  chosen?: { id: number | null; hint(name: string): string; onChoose(id: number | null): void }
  attempt: string
  locale: string
}

/** Champions with their numbers, the most played first. */
export function ChampionBox<Row extends { champion: ChampionData }>({ title, className, rows, columns, mark, note, none, first = FIRST, onAll, chosen, attempt, locale }: Props<Row>) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const { sorted, by } = useSorting<Row, string>({ name: ({ champion }: Row) => champion.name, ...Object.fromEntries(columns.map(({ key, value }) => [key, value])) }, { column: 'games', descending: true })
  const shown = all ? rows : rows.slice(0, first)
  const classOf = ({ words, narrow }: Column<Row>) => [!words && 'number', narrow && `mo-narrow${narrow}`].filter(Boolean).join(' ')
  return (
    <section className={`panel flush ${className}`} aria-label={title}>
      <header>
        <h2>{title}</h2>
        {mark}
        {rows.length > first && (
          <button className="quiet" type="button" aria-expanded={onAll ? undefined : all} onClick={onAll ?? (() => setAll(!all))}>
            {all ? t('stat.mostPlayed.fewer') : t('stat.mostPlayed.all', { n: wholeNumber(locale, rows.length) })}
          </button>
        )}
      </header>
      {note}
      {rows.length === 0 ? (
        none && <p className="note">{none}</p>
      ) : (
        <Scroll rows={shown.length} label={title}>
          <table className="games">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
                {columns.map((column) => (
                  <SortHeading key={column.key} {...by} column={column.key} text={column.text} meaning={column.meaning} rising={column.rising} className={classOf(column)} />
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted([...shown]).map((row) => {
                const { champion } = row
                const isChosen = chosen?.id === champion.id
                return (
                  <tr key={champion.id} className={isChosen ? 'mo-chosen' : undefined}>
                    <th scope="row">
                      {chosen ? (
                        <button type="button" className="mo-choose" aria-pressed={isChosen} title={chosen.hint(champion.name)} onClick={() => chosen.onChoose(isChosen ? null : champion.id)}>
                          <Champion champion={champion} attempt={attempt} />
                        </button>
                      ) : (
                        <Champion champion={champion} attempt={attempt} />
                      )}
                    </th>
                    {columns.map((column) => (
                      <td key={column.key} className={classOf(column)}>
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Scroll>
      )}
    </section>
  )
}
