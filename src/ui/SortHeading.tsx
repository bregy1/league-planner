import { useState, type ReactNode } from 'react'
import { sortBy, type Value } from '../core/sort'
import { Tip } from './Tip'

export interface Sorting<Column extends string> {
  column: Column
  descending: boolean
}

/** By which column a table stands, and what a click on a heading does. */
export interface SortedBy<Column extends string> {
  /** Null: the order of the page, which no column stands for. */
  sorting: Sorting<Column> | null
  onSort(sorting: Sorting<Column>): void
  /** Back to the order of the page. Only there while another one is chosen. */
  onBack?(): void
}

/** What was chosen, or else the order of the page, if a column stands for it. spec: SET-013.S1, SET-013.S6 */
export function sortedBy<Column extends string>(chosen: Sorting<Column> | null, choose: (sorting: Sorting<Column> | null) => void, start: Sorting<Column> | null = null): SortedBy<Column> {
  return {
    sorting: chosen ?? start,
    // The order of the page is never chosen a second time: a click would change nothing.
    onSort: (next) => choose(next.column === start?.column && next.descending === start.descending ? null : next),
    onBack: chosen ? () => choose(null) : undefined,
  }
}

/** How a table is sorted, while its page is open. `start`: the column by which it stands at first. Without it the table begins with a ranking of its own. */
export function useSorting<Row, Column extends string>(columns: Record<Column, (row: Row) => Value>, start?: Sorting<NoInfer<Column>>) {
  const [chosen, choose] = useState<Sorting<Column> | null>(null)
  const by = sortedBy<Column>(chosen, choose, start)
  const { sorting } = by
  const sorted = (rows: Row[]): Row[] => (sorting ? sortBy(rows, columns[sorting.column], sorting.descending) : rows)
  return { sorted, by }
}

interface Props<Column extends string> extends SortedBy<Column> {
  column: Column
  text: ReactNode
  /** The name of the button, where `text` is a picture. */
  label?: string
  /** What the column says, when its name is not enough. */
  meaning?: string
  /** Starts with the first or the lowest, as words do. Numbers start with the highest. */
  rising?: boolean
  className?: string
  colSpan?: number
}

/** A column header that sorts the rows: one way, the other way, and back. spec: SET-013, POOL-001.S5 */
export function SortHeading<Column extends string>({ column, text, label, meaning, rising = false, className, colSpan, sorting, onSort, onBack }: Props<Column>) {
  const sorted = sorting?.column === column ? sorting : null
  const button = {
    className: 'sort',
    onClick({ currentTarget }: { currentTarget: HTMLElement }) {
      // The new first rows are what was asked for.
      currentTarget.closest('.scroll')?.scrollTo({ top: 0 })
      if (!sorted) onSort({ column, descending: !rising })
      else if (onBack && sorted.descending === rising) onBack()
      else onSort({ column, descending: !sorted.descending })
    },
  }
  return (
    <th scope="col" data-column={column} className={className} colSpan={colSpan} aria-sort={!sorted ? undefined : sorted.descending ? 'descending' : 'ascending'}>
      {meaning ? (
        <Tip {...button} text={meaning} label={label}>
          {text}
        </Tip>
      ) : (
        <button type="button" {...button}>
          {text}
        </button>
      )}
    </th>
  )
}
