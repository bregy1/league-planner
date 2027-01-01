// The table of everything that is entered by hand: what a code can do with it, which change counts, and what stays.
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { makeLogin } from '../../src/data/shared/logins'
import { STEPS } from '../../src/data/shared/tables'
import { tryCode } from '../../src/data/shared/trial'
import { migrate, readMeta } from '../../src/data/shared/versions'
import { OWNER, testDb, type TestDb } from '../sharedDb'

const ADA = 'friend_adaadaada'
const PICO = 'friend_picopico'
const PASSWORD = 'Invented-password-of-a-test-0123456789'

let db: TestDb
beforeAll(async () => {
  db = await testDb()
  // As in a database that has the tables of the matches already.
  await migrate(db, STEPS.slice(0, 1))
  await migrate(db)
  for (const [login, name, player] of [[ADA, 'Ada', 'p-ada'], [PICO, 'Pico', 'p-pico']] as const) {
    await makeLogin(db, { login, password: PASSWORD, name, player, accounts: [] })
  }
})
afterAll(() => db.close())
beforeEach(async () => {
  await db.as(OWNER)
  await db.query('truncate ltp.entry')
  await db.query('truncate ltp.history')
  await db.as(ADA)
})

const refused = async (text: string, code = '42501') => expect(db.query(text), text).rejects.toMatchObject({ code })
const add = (kind: string, key: string, value: object, minutes = 0) =>
  db.query(`insert into ltp.entry (kind, key, value, made_at) values ($1, $2, $3::text::jsonb, now() - $4 * interval '1 minute')`, [kind, key, JSON.stringify(value), minutes])
/** As an app does it: `minutes` ago, made on the version `base`. */
const change = (key: string, value: object, minutes: number, { base = null as number | null, gone = false } = {}) =>
  db.query(
    `update ltp.entry set value = $2::text::jsonb, base = $3, made_at = now() - $4::float8 * interval '1 minute', deleted_at = case when $5 then now() end where key = $1`,
    [key, JSON.stringify(value), base, minutes, gone],
  )
const row = async (key = 't') =>
  (await db.query<Record<string, unknown>>(
    `select value, version, base, written_by as by, deleted_at is not null as gone, round(extract(epoch from now() - made_at) / 60)::integer as minutes from ltp.entry where key = $1`,
    [key],
  ))[0]!
const history = () =>
  db.query(`select kind, row_key as key, old -> 'value' as value, old ->> 'written_by' as by, replaced_by as "replacedBy", replaced_at is not null as "when" from ltp.history order by id`)

it('@spec TEAM-012.S2 stands as a second step on a database with the tables of the matches', async () => {
  expect((await readMeta(db))!.version).toBe(STEPS.length)
})

it('@spec TEAM-012.S3 a new code is tried against this table as well', async () => {
  expect(await tryCode(db)).toBeNull()
  expect(await db.query('select 1 from ltp.entry')).toEqual([])
})

it('@spec TEAM-013.S1 a code reads, adds and changes, but never deletes, locks or changes the key, who, when or the version', async () => {
  await add('team', 't', { name: 'Lawine' })
  await refused('delete from ltp.entry')
  await refused('truncate ltp.entry')
  for (const mode of ['row exclusive', 'share', 'exclusive', 'access exclusive']) {
    await expect(db.transaction((tx) => tx.query(`lock table ltp.entry in ${mode} mode`)), mode).rejects.toMatchObject({ code: '42501' })
  }
  for (const set of [`kind = 'note'`, `key = 'u'`, 'version = 9', `written_by = '${PICO}'`, 'written_at = now()', `changed = '1'`]) await refused(`update ltp.entry set ${set}`)
  await refused(`insert into ltp.entry (kind, key, value, made_at, version) values ('team', 'u', '{}', now(), 9)`)
  await refused(`insert into ltp.entry (kind, key, value, made_at, written_by) values ('team', 'u', '{}', now(), '${PICO}')`)
  await refused(`insert into ltp.history (kind, row_key, old, replaced_by) values ('team', 't', '{}', '${PICO}')`)
})

it('@spec TEAM-013.S4 refuses what is no such thing, has another key or is far too large', async () => {
  const note = { text: 'ß🐐'.repeat(5_000), answers: {} }
  await add('note', 't', note)
  for (const [kind, key, value] of [
    ['secret', 't', {}],
    ['team', '', {}],
    ['team', '../x', {}],
    ['team', `a'b`, {}],
    ['team', 'x'.repeat(201), {}],
    ['team', 'big', { name: 'x'.repeat(200_001) }],
  ] as const) {
    await expect(add(kind, key, value), `${kind} ${key.slice(0, 9)}`).rejects.toMatchObject({ code: '23514' })
  }
  await refused(`insert into ltp.entry (kind, key, value, made_at) values ('team', 'u', '[]', now())`, '23514')
})

it('@spec TEAM-007.S1 TEAM-013.S3 the last change counts, and what it overwrote is kept with who and when', async () => {
  await add('team', 't', { name: 'Lawine' }, 10)
  expect(await row()).toMatchObject({ version: 1, by: ADA, minutes: 10 })
  await db.as(PICO)
  await change('t', { name: 'Alpenfalken' }, 5)
  expect(await row()).toEqual({ value: { name: 'Alpenfalken' }, version: 2, base: null, by: PICO, gone: false, minutes: 5 })
  expect(await history()).toEqual([{ kind: 'team', key: 't', value: { name: 'Lawine' }, by: ADA, replacedBy: PICO, when: true }])
  await refused(`update ltp.history set replaced_by = '${ADA}'`)
  await refused('delete from ltp.history')
})

it('@spec TEAM-007.S2 an older change does not overwrite a newer one, and is kept too', async () => {
  await add('team', 't', { name: 'Lawine' }, 60)
  await db.as(PICO)
  await change('t', { name: 'Alpenfalken' }, 5, { base: 1 })
  const before = await db.query('select * from ltp.entry')
  await db.as(ADA)
  await change('t', { name: 'Murmeltiere' }, 30, { base: 1 })
  // Nothing of the row moves, so that it is not handed out again.
  expect(await db.query('select * from ltp.entry')).toEqual(before)
  expect((await history())[1]).toEqual({ kind: 'team', key: 't', value: { name: 'Murmeltiere' }, by: ADA, replacedBy: PICO, when: true })
})

it('@spec TEAM-007.S1 a change that was made on the newest version counts, also when a clock was set', async () => {
  await add('match', 't', { games: [] }, 1)
  await change('t', { games: [1] }, 7, { base: 1 })
  expect(await row()).toMatchObject({ value: { games: [1] }, version: 2, base: null, minutes: 1 })
  // Without saying on which version it was made, only the time counts.
  await change('t', { games: [2] }, 7)
  expect(await row()).toMatchObject({ value: { games: [1] }, version: 2 })
})

it('@spec TEAM-007.S2 a change is never from the future', async () => {
  await add('team', 't', { name: 'Lawine' }, -600)
  expect(await row()).toMatchObject({ minutes: 0 })
  await change('t', { name: 'Alpenfalken' }, -600)
  expect(await row()).toMatchObject({ value: { name: 'Alpenfalken' }, minutes: 0 })
})

it('@spec TEAM-013.S1 our team never becomes an enemy, and an enemy never ours', async () => {
  await add('team', 't', { kind: 'own', name: 'Falken' }, 10)
  await db.as(PICO)
  await change('t', { kind: 'enemy', name: 'Falken' }, 0, { base: 1 })
  await change('t', { name: 'Falken' }, 0, { base: 1 })
  expect(await row()).toMatchObject({ value: { kind: 'own', name: 'Falken' }, version: 1 })
  await change('t', { kind: 'own', name: 'Falken Bern' }, 0, { base: 1 })
  expect(await row()).toMatchObject({ value: { kind: 'own', name: 'Falken Bern' }, version: 2 })
})

it('leaves who and when when nothing changes', async () => {
  await add('team', 't', { name: 'Lawine' }, 10)
  const before = await db.query('select * from ltp.entry')
  await db.as(PICO)
  await change('t', { name: 'Lawine' }, 0, { base: 1 })
  expect(await db.query('select * from ltp.entry')).toEqual(before)
  expect(await history()).toEqual([])
})

it('@spec TEAM-007.S4 deleting is a time in the row, which can be taken back', async () => {
  await add('team', 't', { name: 'Lawine' }, 10)
  await change('t', { name: 'Lawine' }, 5, { base: 1, gone: true })
  expect(await row()).toMatchObject({ value: { name: 'Lawine' }, version: 2, gone: true })
  // The 30 days begin when the others hear of it.
  expect(await db.query(`select now() - deleted_at < interval '1 minute' as now, now() - made_at > interval '4 minutes' as before from ltp.entry`)).toEqual([{ now: true, before: true }])
  await db.as(PICO)
  await change('t', { name: 'Lawine' }, 0, { base: 2 })
  expect(await row()).toMatchObject({ version: 3, gone: false, by: PICO })
})

it('@spec TEAM-007.S3 a pool is changed by its own player only, and read by everybody', async () => {
  await add('pool', 'p-ada/103', { rating: 4 })
  await refused(`insert into ltp.entry (kind, key, value, made_at) values ('pool', 'p-pico/103', '{}', now())`)
  await db.as(PICO)
  expect(await row('p-ada/103')).toMatchObject({ value: { rating: 4 } })
  await change('p-ada/103', { rating: 1 }, 0, { base: 1 })
  await db.as(OWNER)
  await makeLogin(db, { login: 'friend_guestguest', password: PASSWORD, name: 'Guest', player: null, accounts: [] }).catch(() => undefined)
  await db.as('friend_guestguest')
  await refused(`insert into ltp.entry (kind, key, value, made_at) values ('pool', '/103', '{}', now())`, '42501')
  await change('p-ada/103', { rating: 1 }, 0, { base: 1 })
  await db.as(ADA)
  expect(await row('p-ada/103')).toMatchObject({ value: { rating: 4 }, version: 1, by: ADA })
  await change('p-ada/103', { rating: 5 }, 0, { base: 1 })
  expect(await row('p-ada/103')).toMatchObject({ value: { rating: 5 }, version: 2 })
})
