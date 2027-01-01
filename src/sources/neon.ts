// The way to the shared database at Neon: its own driver, over a web socket. spec: ADR-0008, TEAM-001
import type { PoolClient } from '@neondatabase/serverless'
import type { Access } from '../core/activation'
import { codeOf, SharedError, USED_UP, type Connect, type Sql } from '../data/shared/sql'

/** The database sleeps when nobody asks, and takes a moment to wake up. */
const CONNECT_TIMEOUT = 20_000
const QUERY_TIMEOUT = 30_000
/** After that the connection is given back, so that the database can fall asleep. */
const IDLE = 5_000
/** For the short looks, which come every 15 seconds at the least. The database falls asleep five minutes after the last statement. */
const IDLE_STAYS = 25_000
/** Whoever watches a draft has to know soon that it stands still. spec: TEAM-008.S4 */
const QUERY_TIMEOUT_STAYS = 10_000

/**
 * The words of the database are not passed on: they can hold the address, a name or a password. Only that the free hours or
 * the download of the month are used up can be read from nothing else. spec: TEAM-009.S2
 */
export function asSharedError(error: unknown): SharedError {
  if (error instanceof SharedError) return error
  const isUsedUp = error instanceof Error && /\bexceeded\b.{0,60}\bquota\b/i.test(error.message)
  return new SharedError(isUsedUp ? USED_UP : codeOf(error))
}
const clean = (error: unknown): never => {
  throw asSharedError(error)
}

const sqlOf = (runner: Pick<PoolClient, 'query'>): Sql => ({
  query: async <Row>(text: string, params?: unknown[]) => (await runner.query(text, params).catch(clean)).rows as Row[],
})

export const connectNeon: Connect = ({ host, database, login, password }: Access, stays = false) => {
  // Loaded with the first statement, and never without a code. spec: TEAM-001.S3
  const pool = (() => {
    let made: Promise<import('@neondatabase/serverless').Pool> | undefined
    return {
      get: () =>
        (made ??= import('@neondatabase/serverless').then(({ Pool }) => {
          const pool = new Pool({
            ...{ host, database, user: login, password, port: 5432, ssl: true, max: 2 },
            ...{ connectionTimeoutMillis: CONNECT_TIMEOUT, query_timeout: stays ? QUERY_TIMEOUT_STAYS : QUERY_TIMEOUT, idleTimeoutMillis: stays ? IDLE_STAYS : IDLE },
          })
          // A connection that ends while nobody uses it says so here. The next statement gets a new one.
          pool.on('error', () => undefined)
          return pool
        })),
      made: () => made,
    }
  })()

  return {
    query: async (text, params) => sqlOf((await pool.get()) as unknown as PoolClient).query(text, params),
    async transaction(work) {
      const client = await (await pool.get()).connect().catch(clean)
      // Without this an ended connection would end the app.
      const ended = () => undefined
      client.on('error', ended)
      const sql = sqlOf(client)
      let broken = false
      try {
        await sql.query('begin')
        const result = await work(sql)
        await sql.query('commit')
        return result
      } catch (error) {
        await sql.query('rollback').catch(() => (broken = true))
        throw error
      } finally {
        client.off('error', ended)
        client.release(broken)
      }
    },
    close: async () => {
      await (await pool.made())?.end().catch(() => undefined)
    },
  }
}
