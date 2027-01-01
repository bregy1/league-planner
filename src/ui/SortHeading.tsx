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
  /** Back to the order of the page, once a column was sorted in both directions. */
  onBack?(): void
}

/**
 * How a table is sorted, while its page is open. `start` is the column by which it stands at first: a click on its heading
 * brings that order back. Without it the table begins with a ranking of its own, which comes back with the third click.
 * spec: SET-013.S1
 */
export function useSorting<Row, Column extends string>(columns: Record<Column, (row: Row) => Value>, start?: Sorting<NoInfer<Column>>) {
  const [sorting, onSort] = useState<Sorting<Column> | null>(start ?? null)
  const by: SortedBy<Column> = { sorting, onSort, onBack: start ? undefined : () => onSort(null) }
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

/** A column header that sorts the rows. spec: SET-013, POOL-001.S5 */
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
