// A new code is tried against what it may and may not do, before anybody gets it. spec: TEAM-012.S3, TEAM-013
import { randomInt, randomUUID } from 'node:crypto'
import { codeOf, type SharedDb, type Sql } from './sql'
import { GROUP } from './tables'

/** "Not allowed" in the words of PostgreSQL. Any other failure proves nothing. */
const REFUSED = '42501'

/** Nothing of it stays, whatever comes of it. */
class Done extends Error {}

/** With a number of its own each time: with a fixed one, whoever stored it once would make every later trial fail. */
const matchOf = () => `TRIAL_${randomInt(2 ** 47)}`

const ALLOWED: [string, (id: string, match: string) => unknown[]][] = [
  ['select database_id, version, oldest_app from ltp.meta', () => []],
  ['select login, name from ltp.member limit 1', () => []],
  [`insert into ltp.account (id, region, name, tag) values ($1::uuid, 'zz', left($1::uuid::text, 32), 'TRIAL')`, (id) => [id]],
  ['update ltp.account set level = 1, looked_at = now() where id = $1', (id) => [id]],
  [`insert into ltp.match_part (match_id, part, copy, form, body) values ($1, 'match', 1, 1, '\\x00')`, (_id, match) => [match]],
  [`insert into ltp.match_account (match_id, account_id, player) values ($1, $2, 1)`, (id, match) => [match, id]],
  ['insert into ltp.request (account_id) values ($1)', (id) => [id]],
  [`insert into ltp.entry (kind, key, value, made_at) values ('team', $1, '{}', now())`, (id) => [id]],
  [`update ltp.entry set value = '{"a":1}', deleted_at = now(), made_at = now() where kind = 'team' and key = $1`, (id) => [id]],
  [`insert into ltp.writer (match_id, wish) values ($1, 'take')`, (_id, match) => [match]],
  [`update ltp.writer set wish = 'leave' where match_id = $1`, (_id, match) => [match]],
  ['select kind, version, text from ltp.prompt limit 1', () => []],
  [`insert into ltp.rating (id, kind, version, rating, language, app) values ($1, 'game', '1', 'good', 'en', 'trial')`, (id) => [id]],
  [`update ltp.rating set rating = 'bad', missing = 'x' where id = $1`, (id) => [id]],
]

const FORBIDDEN = [
  'delete from ltp.account where false',
  'truncate ltp.match_part',
  'lock table ltp.account in exclusive mode',
  'update ltp.match_part set form = 2 where false',
  'update ltp.meta set version = 0 where false',
  `update ltp.member set name = 'x' where false`,
  `update ltp.account set written_by = 'somebody' where false`,
  'delete from ltp.history where false',
  'create table ltp.trial (x integer)',
  'create table public.trial (x integer)',
  'create temporary table trial (x integer)',
  'alter table ltp.account add column trial integer',
  'create role ltp_trial',
  `grant ${GROUP} to current_user`,
  `set role ${GROUP}`,
  `select ltp.block_login('friend_nobody')`,
  'delete from ltp.entry where false',
  `update ltp.entry set key = 'x' where false`,
  'delete from ltp.writer where false',
  `update ltp.writer set held_by = 'x' where false`,
  `insert into ltp.prompt (kind, version, text) values ('game', 99999, 'x')`,
  `update ltp.prompt set text = 'x' where false`,
  'delete from ltp.prompt where false',
  'delete from ltp.rating where false',
  `update ltp.rating set written_by = 'x' where false`,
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
      const [id, match] = [randomUUID(), matchOf()]
      for (const [number, [text, params]] of ALLOWED.entries()) {
        if ((await attempt(tx, text, params(id, match))) === 'done') continue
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
