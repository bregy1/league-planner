// A PostgreSQL inside the test, set up like the one at Neon: the owner of the database is no superuser.
import { PGlite } from '@electric-sql/pglite'
import type { SharedDb, Sql } from '../src/data/shared/sql'

export const OWNER = 'ltp_owner'

const sqlOf = (runner: Pick<PGlite, 'query'>): Sql => ({
  query: async <Row>(text: string, params?: unknown[]) => (await runner.query<Row>(text, params)).rows,
})

export interface TestDb extends SharedDb {
  /** Everything after this is done as the given login, which is then also `session_user`. */
  as(login: string): Promise<void>
  close(): Promise<void>
}

export async function testDb(): Promise<TestDb> {
  // Prepared transactions are the only way to have a transaction that stays open beside others on one connection.
  const pglite = new PGlite({ startParams: [...PGlite.defaultStartParams, '-c', 'max_prepared_transactions=4'] })
  const as = async (login: string) => {
    await pglite.exec(`set session authorization ${login}`)
  }
  await pglite.exec(`create role ${OWNER} login createrole; alter database postgres owner to ${OWNER}`)
  await as(OWNER)
  return {
    ...sqlOf(pglite),
    transaction: (work) => pglite.transaction((tx) => work(sqlOf(tx))),
    as,
    close: () => pglite.close(),
  }
}
