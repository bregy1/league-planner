import { afterEach, beforeEach, expect, it } from 'vitest'
import { ALL_CHAMPIONS } from '../fakeRiot'
import { KITS, newestKits } from '../../src/core/kits'
import { createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

const [JINX, THRESH, WUKONG] = [222, 412, 62]
const EVERY = ALL_CHAMPIONS.map(({ key }) => Number(key)).toSorted((a, b) => a - b)

let world: World
beforeEach(async () => {
  world = createWorld({ withSources: true, withTeams: true, withKits: true })
  await world.service.submitKey(KEY)
  // Loads the list of champions.
  await world.update()
})
afterEach(() => world.close())

const asked = () => world.sources.kitRequests.map(({ champion }) => champion)
const source = async () => (await world.state()).status.sources.find((each) => each.source === 'communityDragon')!
const kitOf = async (id: number) => (await world.store.kits()).find(({ championId }) => championId === id)
async function load() {
  world.kitLoad.start()
  await world.idle()
}

it('asks for every champion once, one request per second, and says which program asks', async () => {
  await load()
  expect(asked().toSorted((a, b) => a - b)).toEqual(EVERY)
  const at = world.sources.kitRequests.map((request) => request.at)
  expect(Math.min(...at.slice(1).map((each, i) => each - at[i]!))).toBeGreaterThanOrEqual(1_000)
  expect(world.sources.kitRequests[0]!.headers).toEqual({ 'user-agent': 'Planner/1.0' })
  expect(await kitOf(THRESH)).toEqual({
    ...{ championId: THRESH, tags: ['Initiator', 'Ally Protection'], damage: 1, durability: 2, crowdControl: 3 },
    ...{ ranged: true, damageKind: 'magic', patch: '16.24' },
  })
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })

  world.pass(3 * DAY)
  await load()
  await world.restart()
  await load()
  expect(asked()).toHaveLength(EVERY.length)
})

it('asks again with a new patch, and keeps the earlier answers until then', async () => {
  await load()
  world.riot.patch = '17.1.1'
  world.sources.kitFault = (id) => (id === JINX ? { status: 503 } : undefined)
  world.pass(DAY)
  await world.update()
  await load()
  expect(await source()).toMatchObject({ state: 'failing', lastError: 'server', version: '16.24' })
  expect(await kitOf(JINX)).toMatchObject({ patch: '16.24' })
  expect(await world.store.kits()).toHaveLength(EVERY.length)

  world.sources.kitFault = undefined
  await load()
  expect((await world.store.kits()).map(({ patch }) => patch)).toEqual(EVERY.map(() => '17.1'))
  // Those that were answered before the fault are not asked for once more.
  expect(asked()).toHaveLength(2 * EVERY.length + 1)
  expect(await source()).toMatchObject({ state: 'working', version: '17.1' })
})

it('waits for the own matches and for the matchups, and is the last one to ask', async () => {
  const player = world.riot.player('Rowan')
  for (let i = 0; i < 6; i++) world.riot.play([player], { startedAt: world.now() - HOUR - i * MINUTE, minutes: 14, championId: 103, role: 'MIDDLE', against: { MIDDLE: 238 } })
  world.sources.kitRequests.length = 0
  await world.add('Rowan#EUW')
  const first = world.sources.kitRequests[0]!.at
  expect(world.riot.requests.length).toBeGreaterThan(6)
  expect(world.sources.requests.length).toBeGreaterThan(2)
  expect(Math.max(...world.riot.requests.map(({ at }) => at), ...world.sources.requests.map(({ at }) => at))).toBeLessThan(first)
})

it.each([
  ['too many requests', { status: 429 }, 'limit', 1, DAY],
  ['a page of a hotel', { body: '<html>Welcome</html>' }, 'unexpected', 3, HOUR],
] as const)('after an answer like %s it stops, and leaves the source alone for a while', async (_, answer, problem, before, rest) => {
  world.sources.kitFault = () => answer
  await load()
  await load()
  expect(asked()).toHaveLength(before)
  expect(await world.store.kits()).toEqual([])
  expect(await source()).toMatchObject({ state: 'failing', lastError: problem, version: null })
  world.sources.kitFault = undefined
  world.pass(rest - MINUTE)
  await world.restart()
  await load()
  expect(asked()).toHaveLength(before)
  world.pass(MINUTE)
  await load()
  expect(asked()).toHaveLength(before + EVERY.length)
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })
})

it('tries again with the next update when the internet was missing or the source had a fault', async () => {
  world.offline = true
  await load()
  expect(await source()).toMatchObject({ state: 'failing', lastError: 'offline' })
  world.offline = false
  world.sources.kitFault = () => ({ status: 503 })
  await load()
  expect(await source()).toMatchObject({ state: 'failing', lastError: 'server' })
  expect(asked()).toHaveLength(1)
  world.sources.kitFault = undefined
  await load()
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })
})

it('goes on without a champion that the source does not know or that cannot be read', async () => {
  world.sources.kitFault = (id) => (id === WUKONG ? { status: 404 } : id === JINX ? { body: '{"id":222}' } : undefined)
  await load()
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })
  expect(await world.store.kits()).toHaveLength(EVERY.length - 2)
  await load()
  expect(asked()).toHaveLength(EVERY.length)
  world.sources.kitFault = undefined
  world.pass(DAY)
  await load()
  expect(asked().slice(EVERY.length).toSorted()).toEqual([JINX, WUKONG].toSorted())
  expect(await world.store.kits()).toHaveLength(EVERY.length)
})

it('misses no champion because of answers that came from somebody else', async () => {
  world.sources.kitFault = () => ({ body: '<html>Welcome</html>' })
  await load()
  world.sources.kitFault = undefined
  world.pass(HOUR)
  await load()
  expect(await world.store.kits()).toHaveLength(EVERY.length)
})

it('is complete although champions beside each other are missing', async () => {
  const missing = (await world.store.championList()).slice(4, 7).map(({ id }) => id)
  world.sources.kitFault = (id) => (missing.includes(id) ? { body: '{"id":1}' } : undefined)
  await load()
  // Three in a row look like a fault of the source, so it rests.
  expect(await source()).toMatchObject({ state: 'failing', lastError: 'unexpected' })
  expect(asked()).toHaveLength(7)
  world.pass(HOUR)
  await load()
  // Now all others are there, so it was about these three. They are asked for last, and again after a day.
  expect(asked().slice(-3)).toEqual(missing)
  expect(await world.store.kits()).toHaveLength(EVERY.length - 3)
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })
  world.pass(HOUR)
  await load()
  expect(asked()).toHaveLength(EVERY.length + 3)
})

it.each([4, 3])('does not take a page of a hotel for the end of the list, although only %i are missing', async (missing) => {
  const list = (await world.store.championList()).map(({ id }) => id)
  const last = list.slice(-missing)
  // Everything else is there. Then only a page of a hotel answers, for hours.
  world.sources.kitFault = (id) => (last.includes(id) ? { status: 503 } : undefined)
  await load()
  expect(await world.store.kits()).toHaveLength(EVERY.length - missing)
  world.sources.kitFault = () => ({ body: '<html>Welcome</html>' })
  for (let hour = 0; hour < 4; hour++) {
    world.pass(HOUR)
    await load()
    expect(await source()).toMatchObject({ state: 'failing', version: null })
  }
  world.sources.kitFault = undefined
  world.pass(HOUR)
  await load()
  expect(await world.store.kits()).toHaveLength(EVERY.length)
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })
})

it('asks for one that is known before the last doubtful one is given up', async () => {
  const list = (await world.store.championList()).map(({ id }) => id)
  const last = list.slice(-3)
  world.sources.kitFault = (id) => (last.includes(id) ? { body: '{"id":1}' } : undefined)
  await load()
  expect(await source()).toMatchObject({ state: 'failing' })
  // Two of them can be read now, the next look ends at the third, and after that the source is gone.
  world.sources.kitFault = (id) => (id === last[2] ? { status: 503 } : undefined)
  world.pass(HOUR)
  await load()
  expect(await world.store.kits()).toHaveLength(EVERY.length - 1)
  world.sources.kitFault = () => ({ body: '<html>Welcome</html>' })
  world.pass(HOUR)
  const before = asked().length
  await load()
  // One look at a known one is enough to see it.
  expect(asked().slice(before)).toEqual([list[0]])
  expect(await source()).toMatchObject({ state: 'failing', version: null })
  // The source is back, and still has nothing about this one.
  world.sources.kitFault = (id) => (id === last[2] ? { status: 404 } : undefined)
  world.pass(HOUR)
  await load()
  expect(asked().slice(before + 1)).toEqual([list[0], last[2]])
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })
})

it('goes on where it was stopped', async () => {
  world.answered = () => {
    if (asked().length === 5) void world.kitLoad.stop()
  }
  await load()
  expect(await source()).toMatchObject({ state: 'working', version: null })
  world.answered = undefined
  await world.restart()
  await load()
  // The fifth answer came too late to be stored.
  expect(asked()).toHaveLength(EVERY.length + 1)
  expect(await source()).toMatchObject({ state: 'working', version: '16.24' })
})

it('@spec SCOUT-028.S4 what comes with the app is not asked for, only a later patch and a champion it does not have', async () => {
  const shipped = KITS.filter(({ championId }) => championId !== JINX)
  const own = createWorld({ withSources: true, withKits: true, shipped })
  await own.service.submitKey(KEY)
  await own.update()
  const asked = () => own.sources.kitRequests.map(({ champion }) => champion)
  own.kitLoad.start()
  await own.idle()
  expect(asked()).toEqual([JINX])
  own.riot.patch = '17.1.1'
  own.pass(DAY)
  await own.update()
  own.kitLoad.start()
  await own.idle()
  expect(asked().slice(1).toSorted((a, b) => a - b)).toEqual(EVERY)
  await own.close()
})

it('@spec SCOUT-028.S4 of two answers about a champion the one of the later patch counts', () => {
  const kit = (patch: string, damage: number) => ({ championId: JINX, damage, durability: 1, crowdControl: 1, ranged: true, tags: [], patch })
  const [old, list, late] = [kit('16.9', 1), kit('16.24', 2), kit('17.1', 3)]
  const damageOf = (stored: typeof old[]) => newestKits(stored, [list]).map(({ damage }) => damage)
  expect([damageOf([]), damageOf([old]), damageOf([late]), damageOf([{ ...old, patch: '16.24' }])]).toEqual([[2], [2], [3], [1]])
})

it('asks once more for a champion whose kind of damage was never asked for, and not again when the source has none', async () => {
  await load()
  const before = asked().length
  // As an earlier version of the app stored it.
  await world.store.saveKit({ ...(await kitOf(THRESH))!, damageKind: null }, '16.24', world.now())
  await load()
  expect(asked().slice(before)).toEqual([THRESH])
  expect(await kitOf(THRESH)).toMatchObject({ damageKind: 'magic' })

  await world.store.saveKit({ ...(await kitOf(THRESH))!, damageKind: '' }, '16.24', world.now())
  world.pass(3 * DAY)
  await load()
  expect(asked()).toHaveLength(before + 1)
})
