// All that is needed of a PostgreSQL driver, so that Neon's and the one of the tests both fit behind it.

export interface Sql {
  /** One statement, with $1, $2 … for the parameters. */
  query<Row = Record<string, unknown>>(text: string, params?: unknown[]): Promise<Row[]>
}

export interface SharedDb extends Sql {
  /** On one connection. Undone as a whole when `work` throws. */
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>
}
