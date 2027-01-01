// Tests of the running app have their shared database on this PC, behind plain web requests. The installed app never uses this.
import { randomUUID } from 'node:crypto'
import { SharedError, type Connect, type Sql } from '../data/shared/sql'
import type { Fetch } from '../sources/http'

export const connectTest =
  (url: string, fetch: Fetch): Connect =>
  ({ login, password }) => {
    const sqlOf = (session: string): Sql => ({
      async query<Row>(text: string, params: unknown[] = []) {
        const answer = await fetch(url, { method: 'POST', body: JSON.stringify({ login, password, session, text, params }) })
          .then((response) => response.json())
          .catch(() => ({ code: null }))
        if (!Array.isArray(answer)) throw new SharedError((answer as { code: string | null }).code)
        return answer as Row[]
      },
    })
    return {
      query: (text, params) => sqlOf(randomUUID()).query(text, params),
      async transaction(work) {
        const sql = sqlOf(randomUUID())
        try {
          await sql.query('begin')
          const result = await work(sql)
          await sql.query('commit')
          return result
        } catch (error) {
          await sql.query('rollback').catch(() => undefined)
          throw error
        }
      },
      close: async () => {},
    }
  }
