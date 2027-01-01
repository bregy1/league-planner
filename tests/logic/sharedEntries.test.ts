// The table of everything that is entered by hand: what a code can do with it, which change counts, and what stays.
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import type { EntryValues } from '../../src/core/entry'
import { sendEntries } from '../../src/data/shared/entries'
import { makeLogin } from '../../src/data/shared/logins'
import { STEPS } from '../../src/data/shared/tables'
import { tryCode } from '../../src/data/shared/trial'
import { migrate, readMeta } from '../../src/data/shared/versions'
import { askToWrite, lookAround, type Wish } from '../../src/data/shared/writers'
import { OWNER, testDb, type TestDb } from '../sharedDb'

const ADA = 'friend_adaadaada'
const PICO = 'friend_picopico'
const PASSWORD = 'Invented-password-of-a-test-0123456789'

const MATCH: EntryValues['match'] = { team: null, teamName: 'Lawine', date: '2027-01-16', league: 'alpine', withDraft: true, fearless: false, lineup: [], riotGames: [], games: [] }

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
  await db.query('truncate ltp.entry, ltp.writer')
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

/** What an app asks about who writes a match, and what the database made of it. */
const wish = async (kind: Wish, match = 't') => (await askToWrite(db, match, kind)) ?? 'nobody'
/** So many seconds go by. */
async function pass(seconds: number, ...tables: [string, string][]): Promise<void> {
  const [before] = await db.query<{ login: string }>('select session_user as login')
  await db.as(OWNER)
  for (const [table, column] of tables) {
    await db.query(`alter table ltp.${table} disable trigger user`)
    await db.query(`update ltp.${table} set ${column} = ${column} - ${seconds} * interval '1 second'`)
    await db.query(`alter table ltp.${table} enable trigger user`)
  }
  await db.as(before!.login)
}
const ofAda = { match: 't', by: 'Ada', mine: true }
const ofPico = { match: 't', by: 'Pico', mine: true }

it('@spec TEAM-008.S3 whoever asks first writes a match, until they leave it or are silent for a minute', async () => {
  expect(await wish('take')).toEqual(ofAda)
  await db.as(PICO)
  expect(await wish('take')).toEqual({ ...ofAda, mine: false })
  // Only whoever writes can say that they are still there, or not any more.
  expect(await wish('keep')).toEqual({ ...ofAda, mine: false })
  expect(await wish('leave')).toEqual({ ...ofAda, mine: false })
  await pass(50, ['writer', 'held_at'])
  await db.as(ADA)
  expect(await wish('keep')).toEqual(ofAda)
  await pass(50, ['writer', 'held_at'])
  await db.as(PICO)
  expect(await wish('take')).toEqual({ ...ofAda, mine: false })
  await pass(11, ['writer', 'held_at'])
  expect((await lookAround(db)).writers).toEqual([])
  expect(await wish('take')).toEqual(ofPico)
  // Another match is another matter.
  await db.as(ADA)
  expect(await wish('take', 'u')).toEqual({ ...ofAda, match: 'u' })
  await db.as(PICO)
  expect(await wish('leave')).toBe('nobody')
  await db.as(ADA)
  expect(await wish('take')).toEqual(ofAda)
  expect((await lookAround(db)).writers).toEqual(expect.arrayContaining([ofAda, { ...ofAda, match: 'u' }]))
})

it('@spec TEAM-008.S2 somebody who wants to write gets it at once, and who wrote before hears of it', async () => {
  await wish('take')
  await db.as(PICO)
  expect(await wish('over')).toEqual(ofPico)
  await db.as(ADA)
  expect(await wish('keep')).toEqual({ ...ofPico, mine: false })
  expect(await wish('over')).toEqual(ofAda)
})

it('@spec TEAM-008.S2 a match is changed or deleted only by whoever writes it, and what somebody else sent is kept', async () => {
  await add('match', 't', { games: [1] }, 10)
  await wish('take')
  await db.as(PICO)
  await change('t', { games: [2] }, 0, { base: 1 })
  await change('t', { games: [1] }, 0, { base: 1, gone: true })
  expect(await row()).toMatchObject({ value: { games: [1] }, version: 1, by: ADA, gone: false })
  expect(await history()).toMatchObject([{ value: { games: [2] }, by: PICO, replacedBy: ADA }, { value: { games: [1] }, by: PICO, replacedBy: ADA }])
  await db.as(ADA)
  await change('t', MATCH, 0, { base: 1 })
  await db.as(PICO)
  // The answer says who it is.
  const sent = { kind: 'match' as const, key: 't', value: { ...MATCH, fearless: true }, deleted: false, base: 2, age: 0 }
  expect((await sendEntries(db, [sent])).get('match t')).toMatchObject({ value: MATCH, mine: false, writer: 'Ada' })
  await db.as(ADA)
  await change('t', { games: [3] }, 0, { base: 2 })
  expect(await row()).toMatchObject({ value: { games: [3] }, version: 3 })
  await wish('leave')
  await db.as(PICO)
  await change('t', { games: [4] }, 0, { base: 3 })
  expect(await row()).toMatchObject({ value: { games: [4] }, version: 4, by: PICO })
})

it('@spec TEAM-008.S6 what somebody entered after they were overtaken does not count, also when nobody writes any more', async () => {
  await add('match', 't', { games: [1] }, 10)
  await wish('take')
  await db.as(PICO)
  await wish('over')
  await change('t', { games: [2] }, 5, { base: 1 })
  await wish('leave')
  await db.as(ADA)
  // Later than the change of the other one, and made without knowing it.
  await change('t', { games: [9] }, 0, { base: 1 })
  expect(await row()).toMatchObject({ value: { games: [2] }, by: PICO })
  expect((await history()).at(-1)).toMatchObject({ value: { games: [9] }, by: ADA, replacedBy: PICO })
  // What the app fills in on top of what is there does count.
  await change('t', { games: [2], riotGames: ['EUW1_1'] }, 5, { base: 2 })
  expect(await row()).toMatchObject({ version: 3, by: ADA })
  // And everything again, once they write.
  expect(await wish('take')).toEqual(ofAda)
  await change('t', { games: [5] }, 0)
  expect(await row()).toMatchObject({ value: { games: [5] } })
})

it('@spec TEAM-008.S7 a note that was written without knowing the newest one is given back, so that both can be put together', async () => {
  await add('note', 't', { text: 'They ban Lux.', answers: {} }, 10)
  await db.as(PICO)
  await change('t', { text: 'They always ban Lux.', answers: {} }, 5, { base: 1 })
  await db.as(ADA)
  await change('t', { text: 'They ban Lux. Foe plays safe.', answers: {} }, 0, { base: 1 })
  expect(await row()).toMatchObject({ value: { text: 'They always ban Lux.' }, version: 2 })
  await change('t', { text: 'They always ban Lux. Foe plays safe.', answers: {} }, 0, { base: 2 })
  expect(await row()).toMatchObject({ value: { text: 'They always ban Lux. Foe plays safe.' }, version: 3 })
})

it('@spec TEAM-008.S1 one match is live for all, and closing it is for all too', async () => {
  await add('live', 'live', { match: 't' })
  await db.as(PICO)
  await change('live', { match: 'u' }, 0, { base: 1 })
  await change('live', { match: 'u' }, 0, { base: 2, gone: true })
  expect(await row('live')).toMatchObject({ value: { match: 'u' }, version: 3, gone: true, by: PICO })
})

it('@spec TEAM-013.S3 A-376 what one person changes within five minutes is one change for the history', async () => {
  await add('match', 't', { games: [1] }, 10)
  await pass(360, ['entry', 'written_at'])
  for (const [i, base] of [1, 2, 3].entries()) await change('t', { games: [i + 2] }, 0, { base })
  expect(await history()).toMatchObject([{ value: { games: [1] } }])
  // Somebody else's change is always kept.
  await db.as(PICO)
  await change('t', { games: [7] }, 0, { base: 4 })
  expect(await history()).toMatchObject([{ value: { games: [1] } }, { value: { games: [4] }, by: ADA, replacedBy: PICO }])
})

it('@spec TEAM-013.S1 a code says only what it wants about a match, never who writes it or since when', async () => {
  await wish('take')
  for (const set of [`held_by = '${PICO}'`, 'held_at = now()', `match_id = 'u'`, `lost_by = '{}'`]) await refused(`update ltp.writer set ${set}`)
  await refused(`insert into ltp.writer (match_id, wish, held_by) values ('u', 'take', '${PICO}')`)
  await refused('delete from ltp.writer')
  await refused('truncate ltp.writer')
  await refused(`insert into ltp.writer (match_id, wish) values ('u', 'own')`, '23514')
  await refused(`insert into ltp.writer (match_id, wish) values ('', 'take')`, '23514')
})
