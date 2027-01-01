// Which tables a shared database has, and bringing it up to date with the login of the owner.
// spec: TEAM-001.S6, TEAM-012.S2
import { z } from 'zod'
import type { SharedDb, Sql } from './sql'
import { STEPS, type Step } from './tables'

/** `databaseId`: a random number of this database. A new one means that everything is taken and sent again. */
const meta = z.object({ databaseId: z.uuid(), version: z.number().int().min(0), oldestApp: z.number().int().min(0) })
export type Meta = z.infer<typeof meta>

/** Nothing may be read or written then: this app has to be updated. */
export class NewerDatabase extends Error {
  constructor(readonly version: number) {
    super(`The shared database has version ${version} of the tables, which this app does not know`)
    this.name = 'NewerDatabase'
  }
}

/** Null for a database without our tables. */
export async function readMeta(sql: Sql, lock = ''): Promise<Meta | null> {
  const [found] = await sql.query<{ here: boolean }>(`select to_regclass('ltp.meta') is not null as here`)
  if (!found?.here) return null
  const [row] = await sql.query(`select database_id as "databaseId", version, oldest_app as "oldestApp" from ltp.meta limit 1 ${lock}`)
  return row ? meta.parse(row) : null
}

/**
 * Makes the tables, or adds the steps that are missing, all or nothing. Only the owner can: a code is refused at the
 * lock. Safe to run again, and two at once wait for each other or one fails without a trace.
 */
export function migrate(db: SharedDb, steps: Step[] = STEPS): Promise<{ from: number; to: number }> {
  return db.transaction(async (tx) => {
    await tx.query(`set local lock_timeout = '5s'`)
    const from = (await readMeta(tx, 'for update'))?.version ?? 0
    if (from > steps.length) throw new NewerDatabase(from)
    if (from === steps.length) return { from, to: from }
    for (const step of steps.slice(from)) {
      for (const statement of step.statements) await tx.query(statement)
    }
    // A new function may be run by everybody until this takes it away.
    await tx.query('revoke all on all functions in schema ltp from public')
    await tx.query('update ltp.meta set version = $1, oldest_app = $2', [steps.length, steps.at(-1)!.oldestApp])
    return { from, to: steps.length }
  })
}
