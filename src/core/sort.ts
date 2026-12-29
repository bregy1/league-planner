/** What a column sorts by. Null: the value is missing. */
export type Value = number | string | null

/** What is missing stands last in both directions, and equal rows keep their order. spec: SET-013.S1, SET-013.S2 */
export function sortBy<Row>(rows: readonly Row[], valueOf: (row: Row) => Value, descending: boolean): Row[] {
  const direction = descending ? -1 : 1
  return rows
    .map((row) => ({ row, value: valueOf(row) }))
    .sort(({ value: a }, { value: b }) => {
      if (a === null || b === null) return Number(a === null) - Number(b === null)
      return direction * (typeof a === 'string' ? a.localeCompare(String(b)) : a - Number(b))
    })
    .map(({ row }) => row)
}
