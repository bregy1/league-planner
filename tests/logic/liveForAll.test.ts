// What one person enters stands in the apps of the others within seconds, and one of them writes a match. spec: TEAM-008, TEAM-011
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import type { OpenPage } from '../../src/core/entry'
import type { FixtureGame } from '../../src/core/fixture'
import { SharedError } from '../../src/data/shared/sql'
import { createNeon, type Neon } from '../sharedNeon'
import { together } from './together'
import { createWorld, HOUR, MINUTE, type World } from './world'

const [AHRI, LUX, DARIUS] = [103, 99, 122]
const SECOND = 1_000

let neon: Neon
let ada: World
let pico: World
/** The enemy team Lawine and the match against it. */
let team: string
let match: string
const all = together(() => neon, () => ada)
beforeAll(async () => {
  neon = await createNeon()
})
afterAll(() => neon.close())
beforeEach(async () => {
  await neon.reset()
  ada = createWorld()
  pico = createWorld({ sameAs: ada })
  for (const world of [ada, pico]) world.connect = neon.connect
  await all.setUp('Ada', 'Pico')
  const people = ['Foe', 'Fog'].map((name) => ({ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] }))
  team = await ada.store.teams.save({ id: null, kind: 'enemy', name: 'Lawine', region: 'euw1', players: people }, ada.now())
  match = await ada.store.fixtures.add({ teamId: team, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: false }, 'us', ada.now())
  await all.join(ada, 'Ada')
  await all.join(pico, 'Pico')
  return async () => {
    await Promise.all([ada.close(), pico.close()])
  }
})

const game = (...champions: number[]): FixtureGame => ({ number: 1, first: 'us', result: null, log: champions.map((champion) => ({ kind: 'ban', side: 'us', champion })), roles: {} })
const bansOf = async (world: World) => (await world.store.fixtures.list()).find(({ id }) => id === match)!.games[0]!.log.map(({ champion }) => champion)
/** As the page does it: the match is changed, and the app hears that something was entered. */
async function enter(world: World, ...champions: number[]): Promise<void> {
  await world.fixtures.saveGame(match, game(...champions))
  world.shortLook.entered()
}
const open = (world: World, page: OpenPage = { kind: 'match', id: match }) => world.shortLook.opens(page)
const writer = async (world: World) => {
  const found = await world.entries.getWriter(match)
  return found && (found.who === 'other' ? found.name : found.who)
}
/** One after the other looks whether something is due. */
async function beat(...worlds: World[]): Promise<void> {
  for (const world of worlds) {
    world.shortLook.beat()
    await world.idle()
  }
}
/** So much time goes by, and both apps look in between as they do. */
async function go(seconds: number, ...worlds: World[]): Promise<void> {
  const apps = worlds.length > 0 ? worlds : [ada, pico]
  for (let i = 0; i < seconds; i++) {
    await all.pass(SECOND)
    await beat(...apps)
  }
}
const loginOf = async (name: string) => (await neon.owner<{ login: string }>('select login from ltp.member where name = $1', [name]))[0]!.login
/** How often an app looked meanwhile. */
async function looks(during: () => unknown, name = 'Ada'): Promise<number> {
  const of = await loginOf(name)
  const before = neon.asked.length
  await during()
  return neon.asked.slice(before).filter(({ login, text }) => login === of && text.includes('pg_snapshot_xmin')).length
}
const pass = (seconds: number) => {
  ada.pass(seconds * SECOND)
  return beat(ada)
}

it('@spec TEAM-011 TEAM-011.S3 it looks every 15 seconds, and every 2 while a match or its preparation is open', async () => {
  expect(await looks(() => pass(14))).toBe(0)
  expect(await looks(() => pass(1))).toBe(1)
  expect(await looks(() => pass(14))).toBe(0)
  for (const page of [{ kind: 'match', id: match }, { kind: 'notes', team }] as const) {
    // At once, and then every two seconds.
    expect(await looks(() => (open(ada, page), beat(ada)))).toBe(1)
    expect(await looks(() => pass(1))).toBe(0)
    expect(await looks(() => pass(1))).toBe(1)
  }
  open(ada, null)
  expect(await looks(() => pass(14))).toBe(0)
  expect(await looks(() => pass(1))).toBe(1)
})

it('@spec TEAM-011.S1 in the background it asks nothing by itself, and at once when it is in front again', async () => {
  await pass(15)
  ada.used = false
  expect(await looks(() => pass(300))).toBe(0)
  ada.used = true
  ada.shortLook.comesToFront()
  ada.exchange.tick()
  const connections = neon.connections
  expect(await looks(() => pass(0))).toBe(1)
  expect(neon.connections).toBe(connections)
  // The rest only when ten minutes have passed.
  ada.used = false
  await pass(600)
  ada.used = true
  const before = neon.asked.length
  ada.exchange.tick()
  await ada.idle()
  expect(neon.asked.slice(before).some(({ text }) => text.includes('ltp.account'))).toBe(true)
})

it('@spec TEAM-011.S1 TEAM-011.S3 without mouse and keyboard it ends after 15 minutes, for a live match after three hours', async () => {
  open(ada)
  await pass(2)
  ada.idleFor = 14 * MINUTE
  expect(await looks(() => pass(2))).toBe(1)
  ada.idleFor = 15 * MINUTE
  expect(await looks(() => pass(20))).toBe(0)
  await ada.fixtures.setLive(match)
  expect(await looks(() => pass(2))).toBe(1)
  ada.idleFor = 3 * HOUR - SECOND
  expect(await looks(() => pass(2))).toBe(1)
  ada.idleFor = 3 * HOUR
  expect(await looks(() => pass(20))).toBe(0)
  // Another page, though a match is live.
  ada.idleFor = 20 * MINUTE
  open(ada, null)
  expect(await looks(() => pass(20))).toBe(0)
})

it('@spec TEAM-011.S3 a live match goes on beside another program, and whoever writes it still does', async () => {
  open(ada)
  open(pico)
  await enter(ada, AHRI)
  await go(3)
  expect(await writer(pico)).toBe('Ada')
  // The League client is in front, and the match is not live.
  ada.used = false
  ada.besideFor = MINUTE
  expect(await looks(() => pass(20))).toBe(0)
  await ada.fixtures.setLive(match)
  expect(await looks(() => pass(2))).toBe(1)
  await go(70)
  expect(await writer(pico)).toBe('Ada')
  // Minimised, for too long, or another page.
  ada.besideFor = null
  expect(await looks(() => pass(20))).toBe(0)
  ada.besideFor = 3 * HOUR
  expect(await looks(() => pass(20))).toBe(0)
  ada.besideFor = MINUTE
  open(ada, null)
  // Once, to say that somebody else may write now.
  await pass(2)
  expect(await looks(() => pass(30))).toBe(0)
})

it('@spec TEAM-011.S2 a short look shows nothing of itself, asks two small things and keeps its connection', async () => {
  const shown = ada.sharing.sharing()
  await pass(15)
  const [connections, before] = [neon.connections, neon.asked.length]
  ada.changed.mockClear()
  for (let i = 0; i < 20; i++) await pass(15)
  expect(neon.connections).toBe(connections)
  expect(neon.asked.length - before).toBe(40)
  expect(ada.sharing.sharing()).toEqual(shown)
  expect(ada.changed).not.toHaveBeenCalled()
  // While it runs, no exchange counts as running.
  const running: boolean[] = []
  neon.asking = () => void running.push(ada.exchange.isRunning())
  await pass(15)
  expect(running).toEqual([false, false])
  neon.asking = undefined
  // After ten minutes it asks once whether its code still fits.
  for (let i = 0; i < 20; i++) await pass(15)
  expect(neon.connections).toBe(connections)
  expect(neon.asked.length - before - 42).toBeGreaterThan(40)
})

it('@spec TEAM-011.S2 a short look and an exchange never run at the same time, and together have one connection for the looks', async () => {
  await pass(15)
  const closed = neon.closed
  const order: string[] = []
  neon.asking = async (_login, text) => {
    if (text.includes('pg_snapshot_xmin')) order.push(ada.exchange.isRunning() ? 'exchange' : 'look')
    await new Promise((done) => setTimeout(done, 2))
  }
  ada.pass(15 * SECOND)
  ada.shortLook.beat()
  const done = ada.exchange.run(true)
  expect(ada.shortLook.isLooking()).toBe(true)
  ada.pass(15 * SECOND)
  await done
  ada.shortLook.beat()
  await ada.idle()
  expect(order.length).toBeGreaterThanOrEqual(2)
  // The kept one was closed before the exchange opened its own.
  expect(neon.closed).toBe(closed + 2)
})

it('@spec TEAM-011.S4 after a fault the next look waits longer each time, and "Update" asks at once', async () => {
  await pass(15)
  neon.offline = true
  const tries: number[] = []
  let connections = neon.connections
  for (let second = 1; second <= 1_500; second++) {
    await pass(1)
    if (neon.connections > connections) tries.push(second)
    connections = neon.connections
  }
  // The first one finds its connection gone, and the others open a new one.
  const pauses = tries.slice(1).map((each, i) => each - tries[i]!)
  expect(pauses).toEqual([15, 60, 120, 300, 600])
  neon.offline = false
  expect(await looks(() => ada.exchange.run(true))).toBeGreaterThan(0)
  expect(await looks(() => pass(15))).toBe(1)
})

it('@spec TEAM-011.S4 once a look comes through again, the rest follows without waiting for its own pause', async () => {
  neon.offline = true
  await ada.exchange.run(true)
  expect(ada.sharing.sharing()).toMatchObject({ problem: 'offline' })
  await pass(15)
  neon.offline = false
  await pass(15)
  expect(ada.sharing.sharing()).toMatchObject({ problem: null })
})

it('@spec TEAM-011.S5 what was entered goes five seconds after the last change, or one while the match is open, and at the latest after ten', async () => {
  const sent = async (during: () => unknown) => {
    const before = neon.asked.length
    await during()
    return neon.asked.slice(before).filter(({ text }) => text.includes('insert into ltp.entry')).length
  }
  await pass(15)
  await enter(ada, LUX)
  expect(await sent(() => pass(4))).toBe(0)
  await enter(ada, LUX, AHRI)
  expect(await sent(() => pass(4))).toBe(0)
  expect(await sent(() => pass(1))).toBe(1)
  expect(await sent(() => pass(20))).toBe(0)
  // Typed without a pause.
  for (let second = 0; second < 9; second++) {
    await enter(ada, second + 1)
    expect(await sent(() => pass(1))).toBe(0)
  }
  await enter(ada, 50)
  expect(await sent(() => pass(1))).toBe(1)
  open(ada)
  await pass(0)
  await enter(ada, LUX)
  await pass(0)
  expect(await sent(() => pass(1))).toBe(1)
  // Also when the app is not in front any more.
  await enter(ada, AHRI)
  ada.used = false
  expect(await sent(() => pass(1))).toBe(1)
})

it('@spec TEAM-011.S5 what could not be sent goes once the connection is back', async () => {
  open(ada)
  await go(2)
  neon.offline = true
  await enter(ada, LUX)
  await go(3)
  neon.offline = false
  await go(20)
  expect(await bansOf(pico)).toEqual([LUX])
})

it('@spec TEAM-008 TEAM-008.S2 within three seconds the others see what was entered, and who writes', async () => {
  for (const world of [ada, pico]) open(world)
  await go(2)
  // Opening it takes nothing.
  expect([await writer(ada), await writer(pico)]).toEqual([null, null])
  await enter(ada, LUX)
  await beat(ada)
  expect(await writer(ada)).toBe('me')
  pico.changed.mockClear()
  await go(3)
  expect(await bansOf(pico)).toEqual([LUX])
  expect(await writer(pico)).toBe('Ada')
  expect(pico.changed).toHaveBeenCalled()
  // The list of the matches says it as well.
  expect((await pico.fixtures.getFixtures()).writtenBy).toEqual({ [match]: 'Ada' })
  expect((await ada.fixtures.getFixtures()).writtenBy).toEqual({})
  // As long as the match is open there, also without a change.
  await go(90)
  expect(await writer(pico)).toBe('Ada')

  await pico.shortLook.write(match)
  expect(await writer(pico)).toBe('me')
  await enter(pico, LUX, AHRI)
  await go(3)
  expect(await writer(ada)).toBe('Pico')
  expect(await bansOf(ada)).toEqual([LUX, AHRI])
})

it('@spec TEAM-008.S2 somebody takes over at once, also while the one before is offline', async () => {
  for (const world of [ada, pico]) open(world)
  await enter(ada, LUX)
  await go(4)
  const gone = await loginOf('Ada')
  neon.asking = (login) => {
    if (login === gone) throw new SharedError(null)
  }
  await pico.shortLook.write(match)
  expect(await writer(pico)).toBe('me')
})

it('@spec TEAM-008.S3 once the writer has left the match or is silent for a minute, whoever enters something first writes', async () => {
  for (const world of [ada, pico]) open(world)
  await enter(ada, LUX)
  await go(3)
  open(ada, null)
  await go(3)
  expect(await bansOf(pico)).toEqual([LUX])
  expect(await writer(pico)).toBe(null)
  await enter(pico, AHRI)
  await go(2)
  expect(await writer(pico)).toBe('me')
  // Now this app is closed without a word.
  open(ada)
  await go(2, ada)
  expect(await writer(ada)).toBe('Pico')
  await go(50, ada)
  expect(await writer(ada)).toBe('Pico')
  await go(12, ada)
  expect(await writer(ada)).toBe(null)
  await enter(ada, DARIUS)
  await go(2, ada)
  expect(await writer(ada)).toBe('me')
  await go(3)
  expect(await bansOf(pico)).toEqual([DARIUS])
})

it('@spec TEAM-008.S3 what is changed in the list of the matches takes nothing, and what the app fills in from Riot neither', async () => {
  open(pico)
  await go(2)
  await enter(ada, LUX)
  await ada.store.fixtures.finishLook({ id: match, date: '2027-01-16', team: { id: team, name: 'Lawine' } }, ['EUW1_1'], true, (games) => games, ada.now())
  await go(8)
  expect(await writer(ada)).toBe(null)
  expect(await writer(pico)).toBe(null)
  expect(await bansOf(pico)).toEqual([LUX])
})

it('@spec TEAM-008.S4 without a connection the page knows since when it stands still, and goes on by itself afterwards', async () => {
  for (const world of [ada, pico]) open(world)
  await enter(ada, LUX)
  await go(4)
  const last = pico.now()
  neon.offline = true
  pico.changed.mockClear()
  await go(3)
  const { who, name, cutOffAt } = (await pico.entries.getWriter(match))!
  expect({ who, name }).toEqual({ who: 'other', name: 'Ada' })
  expect(Math.abs(cutOffAt! - last)).toBeLessThanOrEqual(2 * SECOND)
  expect(pico.changed).toHaveBeenCalled()
  expect(await bansOf(pico)).toEqual([LUX])
  await go(30)
  expect((await pico.entries.getWriter(match))!.cutOffAt).toBe(cutOffAt)
  neon.offline = false
  await enter(ada, LUX, AHRI)
  await go(70)
  expect((await pico.entries.getWriter(match))!.cutOffAt).toBe(null)
  expect(await bansOf(pico)).toEqual([LUX, AHRI])
  expect(await writer(pico)).toBe('Ada')
})

it('@spec TEAM-008.S4 A-378 without a connection "Write myself" opens the own copy, and who wrote meanwhile counts', async () => {
  for (const world of [ada, pico]) open(world)
  await enter(ada, LUX)
  await go(4)
  const gone = await loginOf('Pico')
  neon.asking = (login) => {
    if (login === gone) throw new SharedError(null)
  }
  await go(3)
  await pico.shortLook.write(match)
  expect(await writer(pico)).toBe('me')
  await enter(pico, DARIUS)
  await enter(ada, LUX, AHRI)
  await go(5)
  expect(await bansOf(pico)).toEqual([DARIUS])
  neon.asking = undefined
  await go(70)
  expect(await bansOf(pico)).toEqual([LUX, AHRI])
  expect(await bansOf(ada)).toEqual([LUX, AHRI])
  expect(await writer(pico)).toBe('Ada')
  expect(pico.store.entries.news('match', match, pico.now())).toMatchObject({ overtakenBy: 'Ada' })
})

it('@spec TEAM-008.S1 TEAM-008.S5 a match set live is live for all, and closed by whoever set it or writes it, or else only here', async () => {
  const live = (world: World) => world.store.fixtures.live()
  const setLive = async (world: World, id: string | null) => {
    await world.fixtures.setLive(id)
    world.shortLook.entered()
    await go(21)
  }
  await setLive(ada, match)
  expect(await live(pico)).toBe(match)
  // Somebody who only watches.
  await setLive(pico, null)
  expect([await live(ada), await live(pico)]).toEqual([match, null])
  await go(30)
  expect(await live(pico)).toBe(null)
  // Whoever set it.
  await setLive(ada, null)
  expect([await live(ada), await live(pico)]).toEqual([null, null])
  await setLive(ada, match)
  expect([await live(ada), await live(pico)]).toEqual([match, match])
  // Whoever writes it.
  open(pico)
  await enter(pico, LUX)
  await go(3)
  await setLive(pico, null)
  expect([await live(ada), await live(pico)]).toEqual([null, null])
})

it('@spec TEAM-008.S6 what somebody went on entering offline after they were overtaken never replaces what was entered since', async () => {
  for (const world of [ada, pico]) open(world)
  await enter(ada, LUX)
  await go(4)
  neon.offline = true
  await go(1, ada)
  neon.offline = false
  await pico.shortLook.write(match)
  await enter(pico, LUX, AHRI)
  await go(3, pico)
  // Later than that, and without knowing it.
  neon.offline = true
  await enter(ada, LUX, DARIUS)
  await go(3, ada)
  neon.offline = false
  await go(70)
  for (const world of [ada, pico]) expect(await bansOf(world)).toEqual([LUX, AHRI])
  expect(await writer(ada)).toBe('Pico')
  expect(ada.store.entries.news('match', match, ada.now())).toMatchObject({ overtakenBy: 'Pico' })
  const kept = await neon.owner('select old from ltp.history')
  expect(JSON.stringify(kept)).toContain(`"champion":${DARIUS}`)
})

it('@spec TEAM-008.S6 two people who enter something in the same moment: one of them writes, and the other reads who was first', async () => {
  for (const world of [ada, pico]) open(world)
  await go(2)
  await enter(ada, LUX)
  await enter(pico, DARIUS)
  await beat(ada, pico)
  expect([await writer(ada), await writer(pico)]).toEqual(['me', 'Ada'])
  await go(4)
  for (const world of [ada, pico]) expect(await bansOf(world)).toEqual([LUX])
  expect(pico.store.entries.news('match', match, pico.now())).toMatchObject({ overtakenBy: 'Ada' })
  expect(ada.store.entries.news('match', match, ada.now())?.overtakenBy ?? null).toBe(null)
})

it('@spec TEAM-008.S7 two people write the same notes at once, and both stay', async () => {
  for (const world of [ada, pico]) open(world, { kind: 'notes', team })
  const write = async (world: World, text: string) => {
    await world.store.preparation.save(team, { text }, world.now())
    world.shortLook.entered()
  }
  const textOf = async (world: World) => (await world.store.preparation.notes(team)).text
  await write(ada, 'They ban Lux.')
  await go(4)
  expect(await textOf(pico)).toBe('They ban Lux.')
  await write(ada, 'They always ban Lux.')
  await write(pico, 'They ban Lux. Foe plays safe.')
  await go(6)
  for (const world of [ada, pico]) expect(await textOf(world)).toBe('They always ban Lux. Foe plays safe.')
  const [row] = await neon.owner<{ version: number }>("select version from ltp.entry where kind = 'note'")
  await go(20)
  expect(await neon.owner("select version from ltp.entry where kind = 'note'")).toEqual([row])
})

it('@spec TEAM-008.S8 without a code nothing is asked, nobody writes, and everything can be entered', async () => {
  await pico.sharing.removeCode()
  const before = neon.asked.length
  open(pico)
  await enter(pico, LUX)
  await pico.fixtures.setLive(match)
  await go(30, pico)
  expect(neon.asked.length).toBe(before)
  expect(await pico.entries.getWriter(match)).toBe(null)
  expect(await bansOf(pico)).toEqual([LUX])
  await pico.fixtures.setLive(null)
  expect(await pico.store.fixtures.live()).toBe(null)
})

it('@spec TEAM-003.S3 a code that was blocked ends the short looks as well', async () => {
  await pass(15)
  await neon.owner('select ltp.block_login($1)', [await loginOf('Ada')])
  await pass(15)
  expect(ada.sharing.sharing()).toMatchObject({ problem: 'blocked' })
  const before = neon.connections
  await pass(600)
  expect(neon.connections).toBe(before)
})

it('@spec SET-024.S2 before the folder moves no look begins, and afterwards they go on', async () => {
  await ada.shortLook.finish()
  expect(await looks(() => pass(60))).toBe(0)
  ada.shortLook.resume()
  expect(await looks(() => pass(0))).toBe(1)
})
