// A shared database for tests that is reached like the one at Neon: with an address, a login and its password.
import { createServer } from 'node:http'
import type { Access } from '../src/core/activation'
import { codeOf, SharedError, type Connect, type Sql } from '../src/data/shared/sql'
import { OWNER, testDb } from './sharedDb'

/** Invented, like every address, login and password here. */
export const HOST = 'ep-quiet-meadow-00000000.eu-central-1.aws.neon.tech'
export const DATABASE = 'planner'
export const OWNER_PASSWORD = 'npg_InventedOwner01'
export const OWNER_LOGIN = `postgresql://${OWNER}:${OWNER_PASSWORD}@${HOST}/${DATABASE}?sslmode=require`

export type Neon = Awaited<ReturnType<typeof createNeon>>

export async function createNeon() {
  const db = await testDb()
  const passwords = new Map([[OWNER, OWNER_PASSWORD]])
  /** There is one connection only, so that each transaction waits for the one before. */
  let last: Promise<unknown> = Promise.resolve()
  const transactions = new Map<string, () => void>()

  function turn(): Promise<() => void> {
    let done = () => {}
    const mine = last
    last = new Promise<void>((resolve) => (done = resolve))
    return mine.then(() => done)
  }

  const neon = {
    offline: false,
    /** Every statement that was asked, with its login. */
    asked: [] as { login: string; text: string }[],
    /** What the database says about its size, when that is to be something else. */
    size: null as number | null,
    /** Called before each statement. */
    asking: undefined as ((login: string, text: string) => void | Promise<void>) | undefined,

    /** `session`: the statements between its "begin" and "commit" belong together. */
    async ask({ login, password }: Pick<Access, 'login' | 'password'>, session: string, text: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
      if (neon.offline) throw new SharedError(null)
      const inside = transactions.has(session)
      const end = inside ? () => {} : await turn()
      let stays = inside
      try {
        if (!inside) {
          await db.as(OWNER)
          const [role] = await db.query<{ ok: boolean }>('select rolcanlogin as ok from pg_roles where rolname = $1', [login])
          if (!role || passwords.get(login) !== password) throw new SharedError('28P01')
          if (!role.ok) throw new SharedError('28000')
          await db.as(login)
        }
        neon.asked.push({ login, text })
        await neon.asking?.(login, text)
        const rows = neon.size !== null && text.includes('pg_database_size') ? [{ size: neon.size }] : await db.query(text, params)
        // Like a real one, which knows a password only when it is set.
        if (/ltp\.(make_login|new_password)\(/.test(text)) passwords.set(params[0] as string, params[1] as string)
        if (text === 'begin') {
          stays = true
          transactions.set(session, end)
        }
        return rows
      } catch (error) {
        throw error instanceof SharedError ? error : new SharedError(codeOf(error))
      } finally {
        if (inside && /^(commit|rollback)$/.test(text)) {
          transactions.get(session)!()
          transactions.delete(session)
        } else if (!stays) end()
      }
    },

    connect: ((access) => {
      const sqlOf = (session: string): Sql => ({
        query: async <Row>(text: string, params?: unknown[]) => {
          if (access.host !== HOST) throw new SharedError(null)
          if (access.database !== DATABASE) throw new SharedError('3D000')
          return (await neon.ask(access, session, text, params)) as Row[]
        },
      })
      neon.connections++
      let count = 0
      const name = `${neon.connections}`
      return {
        query: (text, params) => sqlOf(`${name} ${++count}`).query(text, params),
        async transaction(work) {
          const sql = sqlOf(`${name} ${++count}`)
          await sql.query('begin')
          try {
            const result = await work(sql)
            await sql.query('commit')
            return result
          } catch (error) {
            await sql.query('rollback')
            throw error
          }
        },
        close: async () => {
          neon.closed++
        },
      }
    }) as Connect,
    connections: 0,
    closed: 0,

    /** As the owner, past all the rest. */
    async owner<Row = Record<string, unknown>>(text: string, params?: unknown[]): Promise<Row[]> {
      const end = await turn()
      try {
        await db.as(OWNER)
        return await db.query<Row>(text, params)
      } finally {
        end()
      }
    },

    /** For the running app, which asks over plain web requests in a test (`src/main/testShared.ts`). */
    async listen(): Promise<{ url: string; stop(): Promise<void> }> {
      const server = createServer((request, response) => {
        const parts: Buffer[] = []
        request.on('data', (part: Buffer) => parts.push(part))
        request.on('end', async () => {
          const { login, password, session, text, params } = JSON.parse(Buffer.concat(parts).toString())
          const answer = await neon.ask({ login, password }, session, text, params).catch((error: SharedError) => ({ code: error.code }))
          response.end(JSON.stringify(answer))
        })
      })
      await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
      const { port } = server.address() as { port: number }
      return { url: `http://127.0.0.1:${port}`, stop: () => new Promise((done) => server.close(() => done())) }
    },

    /** As it was in the beginning. Starting another one takes much longer. */
    async reset(): Promise<void> {
      await last
      await db.as(OWNER)
      await db.query('drop schema if exists ltp cascade')
      for (const { rolname } of await db.query<{ rolname: string }>("select rolname from pg_roles where rolname like 'friend!_%' escape '!' or rolname = 'ltp_code'")) {
        await db.query(`drop owned by ${rolname}`).catch(() => undefined)
        await db.query(`drop role ${rolname}`)
        passwords.delete(rolname)
      }
      Object.assign(neon, { offline: false, asked: [], asking: undefined, size: null, connections: 0, closed: 0 })
    },

    close: () => db.close(),
  }
  return neon
}
