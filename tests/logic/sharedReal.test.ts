// What only a real database can show: a login that signs in, session_user of it, connections that are ended, two at
// once. Skipped without the address. Run by hand, against a database that may be written into:
//   LTP_SHARED_OWNER='<what Neon shows under "Connect">' node node_modules/vitest/vitest.mjs run sharedReal
// Needs @neondatabase/serverless. It removes what it added, and never prints the address or a password.
import { randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeCode, readCode, readOwnerLogin, type Access } from '../../src/core/activation'
import { blockLogin, makeLogin, newPassword, unblockLogin } from '../../src/data/shared/logins'
import type { SharedDb, Sql } from '../../src/data/shared/sql'
import { migrate } from '../../src/data/shared/versions'

const address = process.env.LTP_SHARED_OWNER
const letters = (count: number) => [...randomBytes(count)].map((byte) => 'abcdefghijklmnopqrstuvwxyz'[byte % 26]).join('')
const password = () => `${randomBytes(32).toString('base64url')}-A1a`

interface Connected extends SharedDb {
  /** One connection of its own, which stays. */
  connection(): Promise<Sql & { release(): void }>
  end(): Promise<void>
}

async function connect(access: Access): Promise<Connected> {
  // By a name in a variable, so that the types are checked without the library.
  const library = '@neondatabase/serverless'
  const { Pool } = await import(/* @vite-ignore */ library)
  const url = `postgresql://${encodeURIComponent(access.login)}:${encodeURIComponent(access.password)}@${access.host}/${access.database}?sslmode=require`
  const pool = new Pool({ connectionString: url })
  // An ended connection reports itself here.
  pool.on('error', () => undefined)
  const clean = (error: unknown): never => {
    const { message, code } = error as Error & { code?: string }
    const text = [access.host, access.password, url].reduce((all, secret) => all.split(secret).join('…'), String(message))
    throw Object.assign(new Error(text), { code })
  }
  const sqlOf = (runner: { query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }> }): Sql => ({
    query: async <Row>(text: string, params?: unknown[]) => (await runner.query(text, params).catch(clean)).rows as Row[],
  })
  const connection = async () => {
    const client = await pool.connect().catch(clean)
    client.on('error', () => undefined)
    return { ...sqlOf(client), release: () => client.release() }
  }
  return {
    ...sqlOf(pool),
    connection,
    async transaction(work) {
      const client = await connection()
      try {
        await client.query('begin')
        const result = await work(client)
        await client.query('commit')
        return result
      } catch (error) {
        await client.query('rollback').catch(() => undefined)
        throw error
      } finally {
        client.release()
      }
    },
    end: () => pool.end(),
  }
}

describe.skipIf(!address)('the real shared database', () => {
  const login = `friend_check${letters(8)}`
  const account = randomUUID()
  const match = `CHECK_${Date.now()}`
  const first = password()
  let owner: Connected
  let friend: Connected
  let access: Access

  const codeFor = (secret: string): Access => {
    const read = readCode(makeCode({ ...access, login, password: secret }))
    if (!read.ok) throw new Error('the code could not be read')
    return read.access
  }

  beforeAll(async () => {
    const found = readOwnerLogin(address!)
    if (!found) throw new Error('LTP_SHARED_OWNER is not an address of Neon')
    access = found
    owner = await connect(access)
    await migrate(owner)
    await makeLogin(owner, { login, password: first, name: 'Check', player: null, accounts: [] })
    friend = await connect(codeFor(first))
  }, 60_000)

  afterAll(async () => {
    await friend?.end().catch(() => undefined)
    if (!owner) return
    await owner.query('delete from ltp.match_part where match_id = $1', [match])
    await owner.query('delete from ltp.account where id = $1', [account])
    await owner.query('delete from ltp.history where row_key = $1', [account])
    await owner.query('delete from ltp.seen where login = $1', [login])
    await owner.query('delete from ltp.member where login = $1', [login])
    // A large object that should not have been possible would keep the login from being removed.
    await owner.query(`grant ${login} to current_user with inherit true`)
    await owner.query(`drop owned by ${login}`)
    await owner.query(`drop role ${login}`)
    await owner.end()
  }, 60_000)

  it('@spec TEAM-012.S3 signs in with a code that the function made, as itself', async () => {
    expect(await friend.query('select session_user as login, current_user as now')).toEqual([{ login, now: login }])
    await friend.query(`insert into ltp.account (id, region, name, tag) values ($1, 'euw1', $2, 'CHECK')`, [account, login.slice(0, 20)])
    await friend.query(`insert into ltp.match_part (match_id, part, copy, form, body) values ($1, 'match', 1, 1, '\\x01')`, [match])
    await friend.query(`insert into ltp.seen (app) values ('check')`)
    expect(await friend.query('select written_by from ltp.account where id = $1', [account])).toEqual([{ written_by: login }])
  })

  it.each([
    'delete from ltp.account',
    'truncate ltp.match_part',
    'update ltp.match_part set form = 2',
    'update ltp.account set region = region',
    'update ltp.account set written_by = written_by',
    'create table public.mine (id integer)',
    'create table ltp.mine (id integer)',
    'create temporary table mine (id integer)',
    'create schema mine',
    'alter table ltp.account disable trigger all',
    'create role friend_checkother',
    `select ltp.block_login('friend_checkother')`,
    'select ltp.check_password(null)',
    // Expected to fail until it is known whether the owner may take large objects away.
    'select lo_create(0)',
    `select lo_from_bytea(0, '\\x01')`,
  ])('@spec TEAM-013.S1 refuses: %s', async (statement) => {
    await expect(friend.query(statement)).rejects.toMatchObject({ code: '42501' })
  })

  it.each(['meta', 'account', 'match_part', 'history'])('@spec TEAM-013.S1 cannot lock %s', async (table) => {
    await expect(friend.transaction((tx) => tx.query(`lock table ltp.${table} in exclusive mode`))).rejects.toMatchObject({ code: '42501' })
  })

  it('does not miss a writer that is slower than the next one', async () => {
    const slow = await friend.connection()
    try {
      await slow.query('begin')
      await slow.query(`insert into ltp.match_part (match_id, part, copy, form, body) values ($1, 'course', 1, 1, '\\x01')`, [match])
      const [oldest] = await owner.query<{ place: string }>('select pg_snapshot_xmin(pg_current_snapshot())::text as place')
      await slow.query('commit')
      const found = await owner.query(`select 1 from ltp.match_part where match_id = $1 and part = 'course' and changed >= $2::text::xid8`, [match, oldest!.place])
      expect(found).toHaveLength(1)
    } finally {
      slow.release()
    }
  })

  it('@spec TEAM-012.S5 ends an open connection when blocked, and lets nothing new in', async () => {
    const open = await friend.connection()
    await open.query('select 1 from ltp.meta')
    const ended = await blockLogin(owner, login)
    console.info(`Connections ended by blocking: ${ended}`)
    await expect(open.query('select 1 from ltp.meta')).rejects.toThrow()
    await new Promise((done) => setTimeout(done, 60_000))
    const again = await connect(codeFor(first))
    await expect(again.query('select 1')).rejects.toThrow()
    await again.end()
    expect(ended).not.toBeNull()
  }, 120_000)

  it('@spec TEAM-012.S4 makes the old code useless with a new password, and the new one works', async () => {
    const [old, fresh] = [password(), password()]
    await unblockLogin(owner, login)
    await newPassword(owner, login, old)
    await newPassword(owner, login, fresh)
    const before = await connect(codeFor(old))
    await expect(before.query('select 1')).rejects.toThrow()
    await before.end()
    const after = await connect(codeFor(fresh))
    await expect(after.query('select 1 from ltp.meta')).resolves.toHaveLength(1)
    await after.end()
  }, 60_000)
})
