import { Tip } from './Tip'

export interface Sorting<Column extends string> {
  column: Column
  descending: boolean
}

interface Props<Column extends string> {
  column: Column
  text: string
  /** What the column says. */
  meaning: string
  className?: string
  sorting: Sorting<Column>
  onSort(sorting: Sorting<Column>): void
}

/** A column header that sorts the rows. spec: STAT-013, POOL-001.S5 */
export function SortHeading<Column extends string>({ column, text, meaning, className, sorting, onSort }: Props<Column>) {
  const sorted = sorting.column === column
  // Numbers start with the highest, words with the first.
  const first = column !== 'name' && column !== 'role'
  return (
    <th scope="col" className={className} aria-sort={!sorted ? undefined : sorting.descending ? 'descending' : 'ascending'}>
      <Tip className="sort" text={meaning} onClick={() => onSort({ column, descending: sorted ? !sorting.descending : first })}>
        {text}
      </Tip>
    </th>
  )
}
