// A new code is tried against what it may and may not do, before anybody gets it. spec: TEAM-012.S3, TEAM-013
import { randomUUID } from 'node:crypto'
import { codeOf, type SharedDb, type Sql } from './sql'
import { GROUP } from './tables'

/** "Not allowed" in the words of PostgreSQL. Any other failure proves nothing. */
const REFUSED = '42501'

/** Nothing of it stays, whatever comes of it. */
class Done extends Error {}

const MATCH = 'TRIAL_1'

const ALLOWED: [string, (id: string) => unknown[]][] = [
  ['select database_id, version, oldest_app from ltp.meta', () => []],
  ['select login, name from ltp.member limit 1', () => []],
  [`insert into ltp.account (id, region, name, tag) values ($1::uuid, 'zz', left($1::uuid::text, 32), 'TRIAL')`, (id) => [id]],
  ['update ltp.account set level = 1 where id = $1', (id) => [id]],
  [`insert into ltp.match_part (match_id, part, copy, form, body) values ('${MATCH}', 'match', 1, 1, '\\x00')`, () => []],
  [`insert into ltp.match_account (match_id, account_id, player) values ('${MATCH}', $1, 1)`, (id) => [id]],
  ['insert into ltp.request (account_id) values ($1)', (id) => [id]],
]

const FORBIDDEN = [
  'delete from ltp.account where false',
  'truncate ltp.match_part',
  'lock table ltp.account in exclusive mode',
  `update ltp.match_part set form = 2 where match_id = '${MATCH}'`,
  `update ltp.account set written_by = 'somebody' where false`,
  'delete from ltp.history where false',
  'create table ltp.trial (x integer)',
  'create table public.trial (x integer)',
  'create temporary table trial (x integer)',
  'alter table ltp.account add column trial integer',
  'create role ltp_trial',
  `grant ${GROUP} to current_user`,
  `select ltp.block_login('friend_nobody')`,
]

/** What was wrong, for the log: a number in the lists above, never what the database said. Null when all is as it should be. */
export async function tryCode(db: SharedDb): Promise<{ kind: 'allowed' | 'forbidden'; number: number } | null> {
  let wrong: { kind: 'allowed' | 'forbidden'; number: number } | null = null
  /** True when it went through. */
  const attempt = async (tx: Sql, text: string, params: unknown[] = []) => {
    await tx.query('savepoint trial')
    try {
      await tx.query(text, params)
      await tx.query('release savepoint trial')
      return 'done'
    } catch (error) {
      const code = codeOf(error)
      // Without an answer of the database the connection is gone, and nothing is known.
      if (code === null) throw error
      await tx.query('rollback to savepoint trial')
      return code === REFUSED ? 'refused' : 'failed'
    }
  }
  await db
    .transaction(async (tx) => {
      const id = randomUUID()
      for (const [number, [text, params]] of ALLOWED.entries()) {
        if ((await attempt(tx, text, params(id))) === 'done') continue
        wrong = { kind: 'allowed', number }
        throw new Done()
      }
      for (const [number, text] of FORBIDDEN.entries()) {
        if ((await attempt(tx, text)) === 'refused') continue
        wrong = { kind: 'forbidden', number }
        throw new Done()
      }
      throw new Done()
    })
    .catch((error: unknown) => {
      if (!(error instanceof Done)) throw error
    })
  return wrong
}
