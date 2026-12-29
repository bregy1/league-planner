import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Value } from '../../core/sort'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { wholeNumber } from '../time'

/** The one large number of the page. */
export function Big({ value, children }: { value: ReactNode; children: ReactNode }) {
  return (
    <p className="large">
      <strong>{value}</strong> <span>{children}</span>
    </p>
  )
}

/** Rows of a list that can be long. */
const MOST = 6

export interface Column<Row> {
  text: string
  /** What it says, when its name is not enough. */
  meaning?: string
  /** What it sorts by. */
  value(row: Row): Value
  rising?: boolean
}

interface ShortProps<Row> {
  /** In the order of the page. */
  list: Row[]
  /** What the table is about. */
  label: string
  /** The heading of the first column, and what that one sorts by. */
  head: string
  name(row: Row): string
  columns: Column<Row>[]
  row(row: Row): ReactNode
  /** Below the rows that are shown. */
  foot?(shown: Row[]): ReactNode
  locale: string
}

/** The first rows of a table that can be long, and a button for all. spec: SET-013 */
export function Short<Row>({ list, label, head, name, columns, row, foot, locale }: ShortProps<Row>) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const { sorted, by } = useSorting<Row, string>({ [head]: name, ...Object.fromEntries(columns.map(({ text, value }) => [text, value])) })
  const shown = all ? list : list.slice(0, MOST)
  return (
    <>
      <Scroll rows={shown.length} label={label}>
        <table className="answers" aria-label={label}>
          <thead>
            <tr>
              <SortHeading {...by} column={head} text={head} rising />
              {columns.map(({ text, meaning, rising }) => (
                <SortHeading key={text} {...by} column={text} {...{ text, meaning, rising }} />
              ))}
            </tr>
          </thead>
          <tbody>{sorted(shown).map((each) => row(each))}</tbody>
        </table>
      </Scroll>
      {foot?.(shown)}
      {list.length > MOST && (
        <button type="button" className="small" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('stat.mostPlayed.fewer') : t('stat.mostPlayed.all', { n: wholeNumber(locale, list.length) })}
        </button>
      )}
    </>
  )
}

/** Picture, name, and what else is to say about it below. */
export function Named({ champions, children, attempt }: { champions: Champion[]; children?: ReactNode; attempt: string }) {
  return (
    <span className="ours">
      <span className="faces">
        {champions.map((champion) => (
          <Portrait key={champion.id} champion={champion} attempt={attempt} />
        ))}
      </span>
      <span>
        {champions.map(({ name }) => name).join(' + ')}
        {children !== undefined && <small>{children}</small>}
      </span>
    </span>
  )
}
