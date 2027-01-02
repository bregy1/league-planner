// Ratings of the answers of an AI, and the prompts, in several apps with one shared database.
// spec: ASK-016, ASK-017, SET-035, TEAM-001.S8, TEAM-013.S5
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import type { Rated } from '../../src/core/feedback'
import { BUILT_IN } from '../../src/core/prompts'
import { readCode } from '../../src/core/activation'
import { STEPS } from '../../src/data/shared/tables'
import { promptOf } from '../../src/main/prompts'
import type { RatedAnswer } from '../../src/main/feedback'
import { createNeon, OWNER_LOGIN, type Neon } from '../sharedNeon'
import { createWorld, HOUR, type World } from './world'

let neon: Neon
let boss: World
let friend: World
beforeAll(async () => {
  neon = await createNeon()
})
afterAll(() => neon.close())
beforeEach(async () => {
  await neon.reset()
  boss = createWorld()
  friend = createWorld()
  for (const world of [boss, friend]) world.connect = neon.connect
  return async () => {
    await Promise.all([boss.close(), friend.close()])
  }
})

const ABOUT_GAME: RatedAnswer = { kind: 'game', version: '1', model: 'my-model', lookUps: ['games', 'objectiveTimes'], clear: (text) => text.replaceAll('Wiesel', 'our Mid') }
const BAD: Rated = { rating: 'bad', missing: 'When Wiesel was at drake', wanted: 'Who started it' }
/** Rates an answer that exists in this app. */
async function rate(world: World, id: string, rated: Rated, about = ABOUT_GAME) {
  world.answers.set(id, about)
  return world.feedback.rateAnswer(id, rated, false)
}
const entries = async (world: World) => (await world.feedback.getDeveloper()).entries
const prompt = async (world: World, kind: 'game' | 'team' = 'game') => (await world.feedback.getDeveloper()).prompts.find((each) => each.kind === kind)!

/** A code for somebody who is in no team. */
async function join(world: World, name: string): Promise<string> {
  const opened = await boss.sharing.openOwner(OWNER_LOGIN)
  if (opened.ok && opened.page.tables !== 'ready') await boss.sharing.setUpTables()
  const made = await boss.sharing.makeCodeFor({ name })
  await boss.sharing.closeOwner()
  if (!made.ok) throw new Error(made.reason)
  expect(await world.sharing.enterCode(made.code)).toEqual({ ok: true, name })
  return made.code
}
async function exchange(...worlds: World[]) {
  for (const world of worlds) {
    await world.exchange.run(true)
    expect(world.sharing.sharing()).toMatchObject({ problem: null })
  }
}

it('@spec ASK-016.S1 ASK-016.S3 ASK-016.S5 keeps, changes and takes back what was said, without names', async () => {
  expect(await rate(friend, 'a', BAD)).toBe(true)
  const said = async () => (await friend.store.feedback.of(['a', 'b'])).get('a')
  expect(await said()).toEqual({ rating: 'bad', missing: 'When our Mid was at drake', wanted: 'Who started it' })
  await friend.restart()
  expect(await said()).toMatchObject({ rating: 'bad' })
  await rate(friend, 'a', { ...BAD, rating: 'good' })
  expect(await said()).toEqual({ rating: 'good', missing: '', wanted: '' })
  await rate(friend, 'a', { ...BAD, rating: null })
  expect(await said()).toBeUndefined()
  expect(await entries(friend)).toEqual([])
  expect(await friend.feedback.rateAnswer('gone', BAD, false)).toBe(false)
})

it('@spec ASK-016.S4 ASK-016.S7 SET-035.S7 keeps what it was about, also when the answer is gone, and works without a code', async () => {
  await rate(friend, 'a', BAD)
  friend.answers.clear()
  const page = await friend.feedback.getDeveloper()
  expect(page).toMatchObject({ sharing: 'off', waiting: 1 })
  expect(page.entries).toEqual([{ id: expect.any(String), kind: 'game', version: '1', rating: 'bad', missing: 'When our Mid was at drake', wanted: 'Who started it', model: 'my-model', language: 'en', app: '1.2.3', lookUps: ['games', 'objectiveTimes'], at: friend.now(), by: null }])
  expect(neon.asked).toEqual([])
})

it('@spec ASK-016.S6 SET-035.S2 everybody with a code gets the ratings, and what changes in them', async () => {
  await join(boss, 'Lin')
  await join(friend, 'Ada')
  await rate(friend, 'a', BAD)
  await rate(friend, 'b', { rating: 'good', missing: '', wanted: '' }, { ...ABOUT_GAME, kind: 'team', model: null, lookUps: [] })
  await exchange(friend, boss)
  expect(await friend.feedback.getDeveloper()).toMatchObject({ sharing: 'on', waiting: 0 })
  expect((await entries(boss)).map(({ kind, rating, by, missing }) => [kind, rating, by, missing]).sort()).toEqual([
    ['game', 'bad', 'Ada', 'When our Mid was at drake'],
    ['team', 'good', 'Ada', ''],
  ])
  // The own ones do not come back as those of somebody else.
  expect((await entries(friend)).map(({ by }) => by)).toEqual([null, null])

  await rate(friend, 'a', { rating: 'bad', missing: 'Nothing', wanted: '' })
  await rate(friend, 'b', { rating: null, missing: '', wanted: '' })
  await exchange(friend, boss)
  expect((await entries(boss)).map(({ kind, missing }) => [kind, missing])).toEqual([['game', 'Nothing']])
})

it('@spec ASK-016.S6 goes on with another code, and begins again with another database', async () => {
  await join(boss, 'Lin')
  await join(friend, 'Ada')
  await rate(friend, 'a', BAD)
  await rate(boss, 'c', BAD)
  await exchange(boss, friend)
  await join(friend, 'Ada again')
  // It belongs to the code of before, so it stays as it was there.
  await rate(friend, 'a', { ...BAD, missing: 'Later' })
  await exchange(friend)
  expect(await neon.owner(`select missing from ltp.rating order by missing`)).toEqual([{ missing: 'When our Mid was at drake' }, { missing: 'When our Mid was at drake' }])

  await neon.owner('truncate ltp.rating')
  await neon.owner('update ltp.meta set database_id = gen_random_uuid()')
  await exchange(friend)
  expect((await entries(friend)).map(({ by }) => by)).toEqual([null])
  expect(await neon.owner(`select missing from ltp.rating`)).toEqual([{ missing: 'Later' }])
})

it('@spec SET-035.S5 ASK-017.S2 the owner publishes the next version, and everybody uses it from then on', async () => {
  await join(boss, 'Lin')
  await join(friend, 'Ada')
  const next = BUILT_IN.game.version + 1
  await boss.feedback.savePromptDraft('game', 'Say it in one line.')
  expect(await promptOf(boss.store, 'game')).toEqual({ version: 'draft', text: 'Say it in one line.' })
  expect(await boss.feedback.publishPrompt('game', 'Say it in one line.', OWNER_LOGIN)).toEqual({ ok: true, version: next })
  expect(await prompt(boss)).toMatchObject({ version: next, from: 'shared', draft: null })
  expect((await prompt(friend)).from).toBe('app')
  await exchange(friend)
  expect(await promptOf(friend.store, 'game')).toEqual({ version: `${next}`, text: 'Say it in one line.' })
  expect((await prompt(friend, 'team')).from).toBe('app')

  expect(await boss.feedback.publishPrompt('game', 'Say it in two lines.', OWNER_LOGIN)).toEqual({ ok: true, version: next + 1 })
  neon.offline = true
  expect((await promptOf(friend.store, 'game')).version).toBe(`${next}`)
  neon.offline = false
  await exchange(friend)
  expect((await promptOf(friend.store, 'game')).text).toBe('Say it in two lines.')
})

it('@spec SET-035.S5 TEAM-013.S5 a code cannot publish, and nothing is kept of a login', async () => {
  const code = await join(friend, 'Ada')
  const read = readCode(code)
  if (!read.ok) throw new Error('no code')
  const { host, database, login, password } = read.access
  expect(await friend.feedback.publishPrompt('game', 'Mine.', `postgresql://${login}:${password}@${host}/${database}`)).toEqual({ ok: false, reason: 'notTheOwner' })
  expect(await friend.feedback.publishPrompt('game', 'Mine.', 'nonsense')).toEqual({ ok: false, reason: 'notALogin' })
  expect(await friend.feedback.publishPrompt('game', ' ', OWNER_LOGIN)).toEqual({ ok: false, reason: 'noPrompt' })
  neon.offline = true
  expect(await friend.feedback.publishPrompt('game', 'Mine.', OWNER_LOGIN)).toEqual({ ok: false, reason: 'offline' })
  neon.offline = false
  expect(await neon.owner('select * from ltp.prompt')).toEqual([])
  expect(neon.closed).toBe(neon.connections)
})

it('@spec ASK-017.S4 a prompt or a rating of another form is left out, and the rest works', async () => {
  await join(friend, 'Ada')
  await neon.owner(`insert into ltp.prompt (kind, version, text) values ('riddle', 1, 'x'), ('game', 5, '   '), ('team', 6, 'Good.')`)
  await neon.owner(`insert into ltp.rating (id, kind, version, rating, language, app, look_ups) values (gen_random_uuid(), 'riddle', '1', 'good', 'en', 'x', '[]'), (gen_random_uuid(), 'game', '1', 'good', 'en', 'x', '["a b"]'), (gen_random_uuid(), 'game', '1', 'good', 'en', 'x', '["games"]')`)
  await exchange(friend)
  expect((await prompt(friend)).from).toBe('app')
  expect(await promptOf(friend.store, 'team')).toEqual({ version: '6', text: 'Good.' })
  expect(await entries(friend)).toHaveLength(1)
})

it('@spec TEAM-001.S8 SET-035.S6 a database without the newest tables goes on with everything else', async () => {
  await join(friend, 'Ada')
  await neon.owner('drop table ltp.prompt, ltp.rating')
  await neon.owner('update ltp.meta set version = 2')
  await rate(friend, 'a', BAD)
  await exchange(friend)
  expect(friend.sharing.sharing()).toMatchObject({ problem: null, isBehind: true })
  expect(await friend.feedback.getDeveloper()).toMatchObject({ sharing: 'behind', waiting: 1 })
  expect(await boss.feedback.publishPrompt('game', 'New.', OWNER_LOGIN)).toEqual({ ok: false, reason: 'behind' })

  expect(await boss.sharing.openOwner(OWNER_LOGIN)).toMatchObject({ ok: true, page: { tables: 'old' } })
  expect(await boss.sharing.setUpTables()).toMatchObject({ ok: true, page: { tables: 'ready' } })
  friend.pass(HOUR)
  await exchange(friend)
  expect(friend.sharing.sharing()).toMatchObject({ isBehind: false })
  expect(await neon.owner('select kind, rating from ltp.rating')).toEqual([{ kind: 'game', rating: 'bad' }])
  expect(STEPS.at(-1)!.oldestApp).toBe(1)
})
