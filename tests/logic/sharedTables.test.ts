// The tables of the shared database: what a code can do, who wrote what, and what stays.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { blockLogin, makeLogin, newPassword, unblockLogin } from '../../src/data/shared/logins'
import { openRequests } from '../../src/data/shared/requests'
import { STEPS } from '../../src/data/shared/tables'
import { migrate, NewerDatabase, readMeta } from '../../src/data/shared/versions'
import { OWNER, testDb, type TestDb } from '../sharedDb'

const ADA = 'friend_adaadaada'
const BEN = 'friend_benbenben'
const PASSWORD = 'Invented-password-of-a-test-0123456789'
const ACCOUNT = '00000000-0000-4000-8000-000000000001'
const MATCH = 'EUW1_1000'

let db: TestDb

const person = (login: string, name: string) => ({
  login,
  password: PASSWORD,
  name,
  player: null,
  accounts: [{ region: 'euw1', name, tag: 'TEST' }],
})
const one = async <Row = Record<string, unknown>>(text: string, params?: unknown[]) => (await db.query<Row>(text, params))[0]!
const changedRows = async (text: string) => (await db.query(`${text} returning 1`)).length
/** 42501: PostgreSQL's "insufficient privilege". */
const refused = async (text: string) => expect(db.query(text), text).rejects.toMatchObject({ code: '42501' })

async function fill() {
  await db.query(`insert into ltp.account (id, region, name, tag, ranks, peaks, looked_at)
    values ('${ACCOUNT}', 'euw1', 'Invented', 'TEST', '{"solo":"GOLD"}', '{"solo":"PLATINUM"}', now())`)
  await db.query(`insert into ltp.match_part (match_id, part, copy, form, body) values ($1, 'match', 1, 1, $2)`, [MATCH, new Uint8Array([1, 2, 3])])
  await db.query(`insert into ltp.match_account (match_id, account_id, player) values ('${MATCH}', '${ACCOUNT}', 7)`)
  await db.query(`insert into ltp.request (account_id) values ('${ACCOUNT}')`)
}

async function setUp() {
  db = await testDb()
  await migrate(db)
  await makeLogin(db, person(ADA, 'Ada'))
  await makeLogin(db, person(BEN, 'Ben'))
}

describe('the versions of the tables', () => {
  beforeAll(async () => {
    db = await testDb()
  })
  afterAll(() => db.close())

  it('@spec TEAM-012.S2 makes the tables once, and running it again changes nothing', async () => {
    expect(await readMeta(db)).toBeNull()
    expect(await migrate(db)).toEqual({ from: 0, to: STEPS.length })
    const meta = await readMeta(db)
    expect(meta).toMatchObject({ version: STEPS.length, oldestApp: 1 })
    expect(meta!.databaseId).toMatch(/^[0-9a-f-]{36}$/)
    await makeLogin(db, person(ADA, 'Ada'))
    expect(await migrate(db)).toEqual({ from: STEPS.length, to: STEPS.length })
    expect(await readMeta(db)).toEqual(meta)
    expect(await db.query('select login from ltp.member')).toEqual([{ login: ADA }])
  })

  it('@spec TEAM-012.S2 adds a later step on top and loses nothing, or nothing of it', async () => {
    const broken = { oldestApp: 1, statements: ['create table ltp.later (id integer primary key)', 'select nonsense'] }
    await expect(migrate(db, [...STEPS, broken])).rejects.toThrow()
    expect((await readMeta(db))!.version).toBe(STEPS.length)
    expect(await one(`select to_regclass('ltp.later') is null as gone`)).toEqual({ gone: true })

    const later = { oldestApp: 2, statements: ['create function ltp.later() returns integer language sql return 1'] }
    expect(await migrate(db, [...STEPS, later])).toEqual({ from: STEPS.length, to: STEPS.length + 1 })
    expect(await readMeta(db)).toMatchObject({ version: STEPS.length + 1, oldestApp: 2 })
    expect(await db.query('select login from ltp.member')).toHaveLength(1)
    await db.as(ADA)
    await refused('select ltp.later()')
    await db.as(OWNER)
  })

  it('@spec TEAM-001.S6 refuses a database that is newer than the app, and leaves it alone', async () => {
    await expect(migrate(db)).rejects.toBeInstanceOf(NewerDatabase)
    expect((await readMeta(db))!.version).toBe(STEPS.length + 1)
  })

  it('@spec TEAM-013.S1 a code cannot make or bring up to date the tables', async () => {
    await db.as(ADA)
    await refused('select 1 from ltp.meta for update')
    await expect(migrate(db)).rejects.toMatchObject({ code: '42501' })
    await db.as(OWNER)
  })
})

describe('what a code can do', () => {
  beforeAll(async () => {
    await setUp()
    await db.as(ADA)
    await fill()
  })
  afterAll(() => db.close())

  it('@spec TEAM-013.S1 reads and adds', async () => {
    for (const table of ['meta', 'member', 'seen', 'account', 'match_part', 'match_account', 'request', 'history']) {
      await expect(db.query(`select * from ltp.${table}`), table).resolves.toBeDefined()
    }
    expect(await changedRows(`insert into ltp.match_part (match_id, part, copy, form, body) values ('${MATCH}', 'match', 1, 1, '\\x09') on conflict do nothing`)).toBe(0)
    expect(await changedRows(`insert into ltp.match_part (match_id, part, copy, form, body) values ('${MATCH}', 'course', 1, 1, '\\x09') on conflict do nothing`)).toBe(1)
  })

  it('@spec TEAM-013.S1 cannot delete or empty any table', async () => {
    for (const table of ['meta', 'member', 'seen', 'account', 'match_part', 'match_account', 'request', 'history']) {
      await refused(`delete from ltp.${table}`)
      await refused(`truncate ltp.${table}`)
    }
  })

  it('@spec TEAM-013.S1 cannot change a key', async () => {
    await refused(`update ltp.account set id = gen_random_uuid()`)
    await refused(`update ltp.account set region = 'na1'`)
    await refused(`update ltp.request set account_id = gen_random_uuid()`)
    await refused(`update ltp.seen set login = '${BEN}'`)
    await refused(`update ltp.member set name = 'Eve'`)
    await refused(`update ltp.meta set version = 99`)
    await refused(`insert into ltp.meta (version, oldest_app) values (1, 1)`)
    await refused(`insert into ltp.member (login, name) values ('friend_eveeveeve', 'Eve')`)
  })

  it('@spec TEAM-013.S1 cannot write who, when or the transaction', async () => {
    for (const [table, column, value] of [
      ['account', 'written_by', `'${BEN}'`],
      ['account', 'written_at', 'now()'],
      ['account', 'changed', `'1'`],
      ['request', 'asked_by', `'${BEN}'`],
      ['request', 'taken_by', `'${BEN}'`],
      ['seen', 'exchanged_at', 'now()'],
    ]) {
      await refused(`update ltp.${table} set ${column} = ${value}`)
    }
    await refused(`insert into ltp.account (region, name, tag, written_by) values ('euw1', 'Other', 'TEST', '${BEN}')`)
    await refused(`insert into ltp.match_account (match_id, account_id, player, written_at) values ('EUW1_2', '${ACCOUNT}', 1, now())`)
    await refused(`insert into ltp.request (account_id, asked_at) values ('${ACCOUNT}', now())`)
  })

  it('@spec TEAM-013.S1 cannot lock a table against the others', async () => {
    for (const table of ['meta', 'member', 'seen', 'account', 'match_part', 'match_account', 'request', 'history']) {
      for (const mode of ['row exclusive', 'share', 'exclusive', 'access exclusive']) {
        await expect(db.transaction((tx) => tx.query(`lock table ltp.${table} in ${mode} mode`)), `${table} ${mode}`).rejects.toMatchObject({ code: '42501' })
      }
    }
    await refused('select * from ltp.match_part for update')
    await refused('select * from ltp.history for share')
  })

  it('@spec TEAM-013.S1 cannot make or change tables, schemas, triggers or temporary tables', async () => {
    await refused('create table ltp.mine (id integer)')
    await refused('create table public.mine (id integer)')
    await refused('create temporary table mine (id integer)')
    await refused('create schema mine')
    await refused('alter table ltp.account add column mine integer')
    await refused('alter table ltp.account disable trigger all')
    await refused('alter table ltp.account disable row level security')
    await refused('drop table ltp.history')
    await refused('drop policy code_select on ltp.account')
    // A grant without the right to grant is only warned about, and gives nothing.
    await db.query(`grant delete on ltp.account to ${ADA}`).catch(() => undefined)
    await refused('delete from ltp.account')
    await expect(db.query('set session_replication_role = replica')).rejects.toMatchObject({ code: '42501' })
  })

  it('@spec TEAM-013.S1 cannot make logins, touch other logins or put anybody into the group', async () => {
    await refused(`create role friend_eveeveeve login password '${PASSWORD}'`)
    await refused(`alter role ${BEN} password '${PASSWORD}x'`)
    await refused(`alter role ${ADA} createrole`)
    await refused(`drop role ${BEN}`)
    await refused(`grant ltp_code to ${OWNER}`)
    await refused(`grant ${BEN} to ${ADA}`)
  })

  it('@spec TEAM-013.S1 cannot run or change the functions of the owner', async () => {
    await refused(`select ltp.make_login('friend_eveeveeve', '${PASSWORD}', 'Eve', null, '[]')`)
    await refused(`select ltp.new_password('${BEN}', '${PASSWORD}')`)
    await refused(`select ltp.block_login('${BEN}')`)
    await refused(`select ltp.unblock_login('${BEN}')`)
    await refused(`select ltp.end_sessions('${BEN}')`)
    await refused(`select ltp.check_login('${BEN}')`)
    await refused('create or replace function ltp.stamp() returns trigger language plpgsql as $$ begin return new; end $$')
    await refused('drop function ltp.keep_history() cascade')
    await refused('alter function ltp.block_login(text) security definer')
  })

  it('@spec TEAM-013.S2 cannot change a stored match or who was in it', async () => {
    await refused(`update ltp.match_part set body = '\\x00'`)
    await refused(`update ltp.match_part set form = 2`)
    await refused(`insert into ltp.match_part (match_id, part, copy, form, body) values ('${MATCH}', 'match', 1, 1, '\\x00')
      on conflict (match_id, part, copy) do update set body = excluded.body`)
    await refused(`update ltp.match_account set player = 1`)
    expect(await one(`select encode(body, 'hex') as body from ltp.match_part where part = 'match'`)).toEqual({ body: '010203' })
  })

  it('@spec TEAM-013.S4 cannot store what is far too large or not of the form', async () => {
    const huge = 'x'.repeat(100_000)
    const part = `insert into ltp.match_part (match_id, part, copy, form, body) values ($1, $2, $3, 1, $4)`
    const small = new Uint8Array([1])
    for (const params of [
      ['EUW1_5', 'match', 1, new Uint8Array(65_537)],
      [huge, 'match', 1, small],
      ['EUW1_5', 'raw', 1, small],
      ['EUW1_5', 'match', 0, small],
      ['EUW1_5', 'match', 1001, small],
    ]) {
      await expect(db.query(part, params)).rejects.toMatchObject({ code: '23514' })
    }
    for (const column of ['name', 'tag']) {
      await expect(db.query(`update ltp.account set named_at = now(), ${column} = $1`, [huge])).rejects.toMatchObject({ code: '23514' })
    }
    // No app could read such a time, and the account would be lost for all.
    for (const time of ['infinity', '-infinity', '9999-01-01', '1900-01-01']) {
      await expect(db.query(`update ltp.account set looked_at = now(), listed_from = '${time}'`)).rejects.toMatchObject({ code: '23514' })
    }
    await expect(db.query(`insert into ltp.account (region, name, tag, looked_at) values ('euw1', 'Endless', 'TEST', '-infinity')`)).rejects.toMatchObject({ code: '23514' })
    for (const column of ['ranks', 'peaks', 'mastery']) {
      await expect(db.query(`update ltp.account set looked_at = now(), ${column} = $1::text::jsonb`, [JSON.stringify({ a: huge })])).rejects.toMatchObject({ code: '23514' })
      await expect(db.query(`update ltp.account set looked_at = now(), ${column} = '5'`)).rejects.toMatchObject({ code: '23514' })
    }
    await expect(db.query('insert into ltp.seen (app) values ($1)', [huge])).rejects.toMatchObject({ code: '23514' })
    await expect(db.query(`insert into ltp.match_account (match_id, account_id, player) values ('EUW1_5', gen_random_uuid(), 1)`)).rejects.toMatchObject({ code: '23503' })
  })

  it('keeps a Riot ID once only, however it is written', async () => {
    await expect(db.query(`insert into ltp.account (region, name, tag) values ('euw1', 'INVENTED', 'test')`)).rejects.toMatchObject({ code: '23505' })
  })
})

describe('who, when, and what stays', () => {
  beforeAll(async () => {
    await setUp()
    await db.as(ADA)
    await fill()
  })
  afterAll(() => db.close())

  const account = () =>
    one<{ written_by: string; changed: string; looked_at: Date; written_at: Date; name: string }>(
      'select written_by, written_at, changed::text as changed, looked_at, name from ltp.account',
    )

  it('@spec TEAM-013.S3 says who wrote from the login, with the clock and the transaction of the database', async () => {
    for (const table of ['account', 'match_part', 'match_account', 'request']) {
      expect(await one(`select written_by, written_at > now() - interval '1 minute' as fresh from ltp.${table}`)).toEqual({
        written_by: ADA,
        fresh: true,
      })
    }
    await db.transaction(async (tx) => {
      await tx.query(`update ltp.account set level = 31, looked_at = now()`)
      const [row] = await tx.query<{ same: boolean }>(`select changed = pg_current_xact_id() and written_at = now() as same from ltp.account`)
      expect(row!.same).toBe(true)
    })
    await db.as(BEN)
    await db.query(`update ltp.account set level = 32, looked_at = now()`)
    expect((await account()).written_by).toBe(BEN)
    await db.as(ADA)
  })

  it('leaves who and when when nothing changes', async () => {
    const before = await account()
    await db.query('update ltp.account set level = level')
    expect(await account()).toEqual(before)
  })

  it('never takes a look from the future, and counts an earlier one from the clock of the database', async () => {
    await db.query(`update ltp.account set looked_at = '2099-01-01'`)
    const looked = (await account()).looked_at
    expect(Math.abs(looked.getTime() - Date.now())).toBeLessThan(60_000)
    await db.query(`update ltp.account set looked_at = null`)
    expect((await account()).looked_at).toEqual(looked)
    await db.query(`insert into ltp.account (region, name, tag, looked_at) values ('euw1', 'Early', 'TEST', now() - 3600 * interval '1 second')`)
    expect(await one(`select now() - looked_at between interval '59 minutes' and interval '61 minutes' as hour from ltp.account where name = 'Early'`)).toEqual({ hour: true })
    await db.query(`insert into ltp.account (region, name, tag) values ('euw1', 'Never', 'TEST')`)
    expect(await one(`select looked_at from ltp.account where name = 'Never'`)).toEqual({ looked_at: null })
  })

  it('@spec TEAM-013.S3 keeps the earlier version when a name or a peak is overwritten, and only then', async () => {
    await db.query(`update ltp.account set looked_at = now(), level = 40, ranks = '{"solo":"IRON"}', mastery = '{"1":2}' where id = '${ACCOUNT}'`)
    expect(await db.query('select 1 from ltp.history')).toEqual([])
    await db.as(BEN)
    await db.query(`update ltp.account set named_at = now(), name = 'Renamed' where id = '${ACCOUNT}'`)
    await db.query(`update ltp.account set peaks = '{}' where id = '${ACCOUNT}'`)
    const history = await db.query(`select kind, row_key, old ->> 'name' as name, old -> 'peaks' as peaks,
      old ->> 'written_by' as written_by, replaced_by, replaced_at is not null as when_replaced, old ? 'mastery' as mastery
      from ltp.history order by id`)
    expect(history).toEqual([
      { kind: 'account', row_key: ACCOUNT, name: 'Invented', peaks: { solo: 'PLATINUM' }, written_by: ADA, replaced_by: BEN, when_replaced: true, mastery: false },
      { kind: 'account', row_key: ACCOUNT, name: 'Renamed', peaks: { solo: 'PLATINUM' }, written_by: BEN, replaced_by: BEN, when_replaced: true, mastery: false },
    ])
    await refused(`update ltp.history set old = '{}'`)
    await refused(`update ltp.history set replaced_by = '${ADA}'`)
    await refused('delete from ltp.history')
    await refused(`insert into ltp.history (kind, row_key, old, replaced_by) values ('account', 'x', '{}', '${ADA}')`)
    await db.as(ADA)
  })

  it('lets a code add and change only its own row of the exchange', async () => {
    const put = (app: string) => db.query(`insert into ltp.seen (app) values ($1) on conflict (login) do update set app = excluded.app`, [app])
    await put('0.1.0')
    await put('0.2.0')
    await db.as(BEN)
    await put('0.1.5')
    expect(await changedRows(`update ltp.seen set app = 'broken' where login = '${ADA}'`)).toBe(0)
    await refused(`insert into ltp.seen (login, app) values ('${ADA}', 'broken')`)
    expect(await db.query(`select login, app, exchanged_at > now() - interval '1 minute' as fresh from ltp.seen order by login`)).toEqual([
      { login: ADA, app: '0.2.0', fresh: true },
      { login: BEN, app: '0.1.5', fresh: true },
    ])
    await db.as(ADA)
  })

  it('stamps a request: asked, taken for ten minutes, done, and asked again only then', async () => {
    const request = () =>
      one<Record<string, unknown>>(`select asked_by, taken_by, taken_until - now() between interval '9 minutes' and interval '10 minutes' as ten,
        done_at is not null as done from ltp.request`)
    expect(await request()).toEqual({ asked_by: ADA, taken_by: null, ten: null, done: false })
    await db.as(BEN)
    await db.query(`update ltp.request set taken_until = '2099-01-01'`)
    expect(await request()).toEqual({ asked_by: ADA, taken_by: BEN, ten: true, done: false })
    await db.query(`update ltp.request set asked_at = now()`)
    expect(await request()).toEqual({ asked_by: ADA, taken_by: BEN, ten: true, done: false })
    await db.query(`update ltp.request set taken_until = null`)
    expect(await request()).toMatchObject({ taken_by: null, ten: null })
    await db.query(`update ltp.request set taken_until = now()`)
    await db.query(`update ltp.request set done_at = '2001-01-01'`)
    expect(await request()).toEqual({ asked_by: ADA, taken_by: BEN, ten: null, done: true })
    expect(await one(`select done_at > now() - interval '1 minute' as fresh from ltp.request`)).toEqual({ fresh: true })
    await db.query(`update ltp.request set done_at = null`)
    expect(await request()).toMatchObject({ done: true })
    await db.query(`update ltp.request set asked_at = now()`)
    expect(await request()).toEqual({ asked_by: BEN, taken_by: null, ten: null, done: false })
    await db.as(ADA)
  })

  it('@spec TEAM-006.S3 leaves a request to whoever has it, until they give it back or the ten minutes are over', async () => {
    const request = () => one(`select taken_by, done_at is not null as done from ltp.request`)
    await db.query('update ltp.request set taken_until = now()')
    await db.as(BEN)
    for (const change of ['taken_until = now()', 'taken_until = null', 'done_at = now()', 'taken_until = now(), done_at = now()']) {
      await db.query(`update ltp.request set ${change}`)
      expect(await request(), change).toEqual({ taken_by: ADA, done: false })
    }
    await db.as(ADA)
    await db.query('update ltp.request set taken_until = null')
    await db.as(BEN)
    await db.query('update ltp.request set done_at = now()')
    expect(await request()).toEqual({ taken_by: null, done: false })
    await db.query('update ltp.request set taken_until = now(), done_at = now()')
    expect(await request()).toEqual({ taken_by: BEN, done: true })
    await db.query('update ltp.request set asked_at = now()')
    await db.as(ADA)
  })

  it('@spec TEAM-004.S6 changes what a look found only with a newer look, and the peaks at any time', async () => {
    const now = () => one(`select level, ranks, peaks, name from ltp.account where id = '${ACCOUNT}'`)
    const before = await now()
    await db.query(`update ltp.account set level = 77, name = 'Old', ranks = '{}', looked_at = now() - interval '1 day' where id = '${ACCOUNT}'`)
    await db.query(`update ltp.account set level = 77 where id = '${ACCOUNT}'`)
    expect(await now()).toEqual(before)
    await db.query(`update ltp.account set peaks = '{"solo":"MASTER"}' where id = '${ACCOUNT}'`)
    await db.query(`update ltp.account set level = 78, looked_at = now() where id = '${ACCOUNT}'`)
    expect(await now()).toEqual({ ...before, level: 78, peaks: { solo: 'MASTER' } })
    // A name has a time of its own: what Riot said last counts, whoever looked at the rest.
    await db.query(`update ltp.account set name = 'Newer', named_at = now() where id = '${ACCOUNT}'`)
    await db.query(`update ltp.account set name = 'Older', named_at = now() - interval '1 day' where id = '${ACCOUNT}'`)
    await db.query(`update ltp.account set name = 'Typed', level = 79, looked_at = now() where id = '${ACCOUNT}'`)
    expect(await now()).toMatchObject({ name: 'Newer', level: 79 })
  })

  it('takes a second insert of the same as nothing new: one request, one account', async () => {
    const ask = () => changedRows(`insert into ltp.request (account_id) values ('${ACCOUNT}') on conflict (account_id) do update set asked_at = excluded.asked_at`)
    const row = () => one('select asked_by, asked_at, changed::text as changed from ltp.request')
    const open = await row()
    await db.as(BEN)
    await ask()
    expect(await row()).toEqual(open)
    const looked = await account()
    await db.query(`insert into ltp.account (id, region, name, tag) values ('${ACCOUNT}', 'euw1', 'x', 'x')
      on conflict (id) do update set looked_at = excluded.looked_at`)
    expect(await account()).toEqual(looked)
    await db.as(ADA)
  })

  it('has one own team only, whoever adds it, because an app that joins would take the wrong one', async () => {
    const add = (kind: string) => db.query(`insert into ltp.entry (kind, key, value, made_at) values ('team', gen_random_uuid()::text, $1::text::jsonb, now())`, [JSON.stringify({ kind, name: 'Invented' })])
    await add('own')
    await db.as(BEN)
    await expect(add('own')).rejects.toMatchObject({ code: '23505' })
    await add('enemy')
    await add('enemy')
    await db.as(ADA)
  })

  it('reads the requests of everybody, however many one person adds', async () => {
    await db.as(BEN)
    await db.query(`insert into ltp.account (region, name, tag) select 'euw1', 'Many' || n, 'TEST' from generate_series(1, 600) as n`)
    await db.query(`insert into ltp.request (account_id) select id from ltp.account where name like 'Many%'`)
    await db.as(ADA)
    await db.query(`insert into ltp.account (region, name, tag) values ('euw1', 'Mine', 'TEST')`)
    await db.query(`insert into ltp.request (account_id) select id from ltp.account where name = 'Mine'`)
    const open = await openRequests(db)
    expect(open.filter(({ mine }) => mine).map(({ name }) => name)).toContain('Mine')
    expect(open.length).toBeLessThan(600)
  })

  it('does not miss a slow writer: the next exchange asks from the oldest transaction that was still running', async () => {
    const place = async () => (await one<{ place: string }>('select pg_snapshot_xmin(pg_current_snapshot())::text as place')).place
    const since = async (from: string) =>
      (await db.query<{ match_id: string }>('select match_id from ltp.match_part where changed >= $1::text::xid8 order by changed, match_id', [from])).map(
        (row) => row.match_id,
      )
    const add = (id: string) => `insert into ltp.match_part (match_id, part, copy, form, body) values ('${id}', 'match', 1, 1, '\\x01')`
    const start = await place()

    // Begins first and is not finished: to all others it is still running.
    await db.query('begin')
    await db.query(add('EUW1_1'))
    await db.query(`prepare transaction 'slow'`)
    await db.query(add('EUW1_2'))

    const first = await place()
    expect(await since(start)).toEqual(['EUW1_2'])
    await db.query(`commit prepared 'slow'`)
    expect(await since(first)).toEqual(['EUW1_1', 'EUW1_2'])
  })
})

describe('the logins of the codes', () => {
  beforeAll(setUp)
  afterAll(() => db.close())

  const rights = () =>
    one<{ login: boolean; group: boolean }>(`select rolcanlogin as login, pg_has_role(rolname, 'ltp_code', 'member') as group
      from pg_roles where rolname = '${ADA}'`)

  it('@spec TEAM-012.S3 makes a login of the group, with the person it is for', async () => {
    expect(await rights()).toEqual({ login: true, group: true })
    expect(await one(`select rolsuper or rolcreaterole or rolcreatedb or rolbypassrls or rolreplication as more from pg_roles where rolname = '${ADA}'`)).toEqual({
      more: false,
    })
    expect(await one(`select name, player, accounts, blocked_since from ltp.member where login = '${ADA}'`)).toEqual({
      name: 'Ada',
      player: null,
      accounts: [{ region: 'euw1', name: 'Ada', tag: 'TEST' }],
      blocked_since: null,
    })
  })

  it('@spec TEAM-012.S3 refuses a name or password that is not of the form, and makes nothing', async () => {
    for (const login of ['postgres', OWNER, 'friend_', 'friend_ab', 'friend_abcdef1', 'friend_abcdef"; drop schema ltp cascade; --', 'Friend_abcdefg']) {
      await expect(makeLogin(db, person(login, 'Eve')), login).rejects.toMatchObject({ code: '22023' })
    }
    for (const password of ['short', `${PASSWORD} space`, 'x'.repeat(129)]) {
      await expect(makeLogin(db, { ...person('friend_eveeveeve', 'Eve'), password })).rejects.toMatchObject({ code: '22023' })
      await expect(newPassword(db, ADA, password)).rejects.toMatchObject({ code: '22023' })
    }
    expect(await one('select count(*)::int as members from ltp.member')).toEqual({ members: 2 })
    expect(await db.query(`select 1 from pg_roles where rolname = 'friend_eveeveeve'`)).toEqual([])
  })

  it('@spec TEAM-012.S3 says nothing of the password when a login cannot be made', async () => {
    await db.query('create role friend_taken nologin')
    const error = await makeLogin(db, person('friend_taken', 'Eve')).then(
      () => null,
      (reason: Error & { where?: string; internalQuery?: string }) => reason,
    )
    expect(error).not.toBeNull()
    expect([error!.message, error!.where, error!.internalQuery].join()).not.toContain(PASSWORD)
    expect(await db.query(`select 1 from ltp.member where login = 'friend_taken'`)).toEqual([])
  })

  it('@spec TEAM-012.S5 takes the right to log in and the group, and leaves the others and what was added', async () => {
    await db.as(ADA)
    await fill()
    await db.as(OWNER)
    expect(await blockLogin(db, ADA)).toBe(true)
    expect(await rights()).toEqual({ login: false, group: false })
    expect(await one(`select blocked_since is not null as blocked from ltp.member where login = '${ADA}'`)).toEqual({ blocked: true })

    // A connection that lives on.
    await db.as(ADA)
    await refused('select * from ltp.account')
    await refused(`insert into ltp.match_account (match_id, account_id, player) values ('EUW1_9', '${ACCOUNT}', 1)`)
    await refused(`update ltp.account set level = 1`)
    await refused(`set role ltp_code`)

    await db.as(BEN)
    expect(await one('select written_by from ltp.account')).toEqual({ written_by: ADA })
    await refused(`set role ltp_code`)
    await expect(db.query('update ltp.account set level = 5, looked_at = now()')).resolves.toBeDefined()
    await db.as(OWNER)
  })

  it('@spec TEAM-012.S4 gives a new password to the same login, and unblocks it', async () => {
    await unblockLogin(db, ADA)
    expect(await rights()).toEqual({ login: true, group: true })
    await db.as(ADA)
    await db.query(`alter role ${ADA} set statement_timeout = 1`)
    await db.query(`alter role ${ADA} in database postgres set statement_timeout = 1`)
    await db.as(OWNER)
    expect(await newPassword(db, ADA, `${PASSWORD}-new`)).toBe(true)
    expect(await one(`select count(*)::int as settings from pg_db_role_setting s join pg_roles r on r.oid = s.setrole where r.rolname = '${ADA}'`)).toEqual({ settings: 1 })
    // The one that every code has.
    expect(await one(`select rolconfig as settings from pg_roles where rolname = '${ADA}'`)).toEqual({ settings: ['lock_timeout=5s'] })
    await db.as(ADA)
    await expect(db.query('select * from ltp.account')).resolves.toHaveLength(1)
    await db.as(OWNER)
  })

  it('@spec TEAM-012.S4 @spec TEAM-012.S5 touches no login that was not made here', async () => {
    for (const login of [OWNER, 'friend_taken', 'friend_nobody']) {
      await expect(blockLogin(db, login), login).rejects.toMatchObject({ code: '22023' })
      await expect(unblockLogin(db, login), login).rejects.toMatchObject({ code: '22023' })
      await expect(newPassword(db, login, PASSWORD), login).rejects.toMatchObject({ code: '22023' })
    }
  })
})
