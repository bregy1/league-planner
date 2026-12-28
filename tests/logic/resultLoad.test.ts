// Looking for the games of a match at Riot: when, how often, and what is stored. spec: MATCH-009 to MATCH-012
import { beforeEach, expect, it } from 'vitest'
import type { FixtureInput } from '../../src/core/fixture'
import { addDays, dayOf, type PlayerInput } from '../../src/core/team'
import { createFixtures } from '../../src/main/fixtures'
import { fixtureInputs } from '../../src/main/inputs'
import { createResultLoad, type ResultLoad } from '../../src/main/resultLoad'
import { createTeamService } from '../../src/main/teamService'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

let world: World
let results: ResultLoad
const OURS = ['a', 'b', 'c', 'd', 'e']
const THEIRS = ['v', 'w', 'x', 'y', 'z']
let ours: FakePlayer[]
let theirs: FakePlayer[]
let enemy: string

const clock = () => ({ now: world.now, wait: async (ms: number) => void world.pass(ms) })
const matches = () => createFixtures({ store: world.store, teamLoad: { start: () => {} }, clock: clock(), changed: world.changed })
const teams = () =>
  createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
    ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
  })
const member = (name: string, ...more: string[]): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [name, ...more].map((each) => `${each}#EUW`) },
})
async function team(kind: 'own' | 'enemy', players: PlayerInput[], name = 'Owls'): Promise<string> {
  const result = await teams().saveTeam({ id: null, kind, name: kind === 'own' ? '' : name, region: 'euw1', players })
  if (!result.ok) throw new Error(result.reason)
  return result.id
}
const load = async () => {
  world.teamLoad.start()
  await world.idle()
}
const newLoad = () => createResultLoad({ store: world.store, riot: world.riotClient, clock: clock(), changed: world.changed })

beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  ours = OURS.map((name) => world.riot.player(name))
  theirs = THEIRS.map((name) => world.riot.player(name))
  await team('own', OURS.map((name) => member(name)))
  enemy = await team('enemy', THEIRS.map((name) => member(name)))
  await load()
  results = newLoad()
  world.riot.requests.length = 0
  return async () => {
    await results.stop()
    await world.close()
  }
})

const today = () => dayOf(world.now())
async function create(change: Partial<FixtureInput> = {}): Promise<string> {
  const input = { id: null, teamId: enemy, date: today(), league: 'alpine' as const, withDraft: true, fearless: true, ...change }
  const result = await matches().saveFixture(input)
  if (!result.ok) throw new Error(result.reason)
  return result.id
}
const CHAMPIONS = [266, 64, 103, 222, 412]
const AGAINST = { TOP: 122, JUNGLE: 59, MIDDLE: 7, BOTTOM: 99, UTILITY: 89 }
const play = (options: GameOptions = {}, players = [...ours, ...theirs]) =>
  world.riot.play(players, { queue: TOURNAMENT, startedAt: world.now() - HOUR, champions: CHAMPIONS, against: AGAINST, ...options })
async function look() {
  results.start()
  while (results.isRunning()) await new Promise((done) => setTimeout(done, 1))
}
const only = async () => (await matches().getFixtures()).fixtures[0]!
const outcome = async () => (await only()).games.map(({ result }) => result)
const lists = () => world.riot.requests.filter(({ path }) => path.includes('type=tourney')).length

it('@spec MATCH-009.S1 fills the first game and adds the second one, with ten picks and the bans', async () => {
  await create()
  play({ win: true, startedAt: world.now() - 2 * HOUR, bans: [[238, 157], [517, -1]] })
  play({ win: false })
  await look()
  const { games } = await only()
  expect(games.map(({ number, result }) => [number, result])).toEqual([[1, 'won'], [2, 'lost']])
  const count = (kind: string) => games.map(({ log }) => log.filter((entry) => entry.kind === kind).length)
  expect(count('pick')).toEqual([10, 10])
  expect(count('ban')).toEqual([4, 0])
  expect(games[0]!.log[1]).toEqual({ kind: 'ban', side: 'them', champion: 517 })
  expect(games[0]!.roles[266]).toBe('TOP')
  // What is stored can be sent back by the page as it is.
  for (const game of games) {
    expect(fixtureInputs.saveGame.safeParse(['id', game]).success).toBe(true)
    await matches().saveGame((await only()).id, game)
  }
  expect((await only()).games).toEqual(games)
})

it('@spec MATCH-009.S2 MATCH-009.S5 leaves out other games of the day and other days', async () => {
  await create()
  const strangers = [0, 1, 2, 3, 4].map((i) => world.riot.player(`stranger${i}`))
  play({}, [...ours, ...strangers])
  play({ remake: true })
  play({ startedAt: new Date(2026, 11, 26, 23, 59).getTime() })
  // Ranked games of the same ten do not count (A-02).
  play({ queue: 440 })
  await look()
  expect(await outcome()).toEqual([null])
  expect(await results.getResults((await only()).id)).toMatchObject({ found: 0, problem: null, looking: false })
  play({ startedAt: new Date(2026, 11, 28, 0, 30).getTime() })
  world.pass(12 * HOUR)
  await look()
  expect(await outcome()).toEqual(['won'])
})

it('@spec MATCH-009.S6 two matches on one day get their own games', async () => {
  const others = [0, 1, 2, 3, 4].map((i) => world.riot.player(`fox${i}`))
  const foxes = await team('enemy', others.map(({ name }) => member(name)), 'Foxes')
  await load()
  await create()
  await create({ teamId: foxes })
  play({ win: true })
  play({ win: false }, [...ours, ...others])
  await look()
  const { fixtures } = await matches().getFixtures()
  expect(fixtures.map(({ team, games }) => [team.name, games.map(({ result }) => result)])).toEqual([['Foxes', ['lost']], ['Owls', ['won']]])
  // The same two teams twice on one day: a game stands in one of them only.
  await create()
  await look()
  const found = (await matches().getFixtures()).fixtures.flatMap(({ games }) => games.flatMap(({ riotGame }) => riotGame ?? []))
  expect(new Set(found).size).toBe(2)
  expect(found).toHaveLength(2)
})

it('@spec MATCH-010.S1 MATCH-010.S2 what was entered stays', async () => {
  const id = await create()
  const log = [{ kind: 'pick' as const, side: 'them' as const, champion: 20 }]
  await matches().saveGame(id, { number: 1, first: 'them', result: 'lost', log, roles: { 20: 'JUNGLE' }, notes: { ban: 'Ahri' } })
  play({ win: true })
  await look()
  expect((await only()).games).toEqual([{ number: 1, first: 'them', result: 'lost', log, roles: { 20: 'JUNGLE' }, notes: { ban: 'Ahri' }, riotGame: expect.any(String) }])
})

it('@spec MATCH-010.S1 an entry made before the page knew of the look does not empty the game', async () => {
  const id = await create()
  const [before] = (await only()).games
  play({ win: true })
  await look()
  await matches().saveGame(id, { ...before!, notes: { ban: 'Ahri' } })
  const [game] = (await only()).games
  expect(game).toMatchObject({ result: 'won', notes: { ban: 'Ahri' }, roles: { 266: 'TOP' } })
  expect(game!.log).toHaveLength(10)
})

it('@spec MATCH-010.S4 a removed game and a result that was taken back do not come again', async () => {
  const id = await create()
  play({ win: true, startedAt: world.now() - 2 * HOUR })
  play({ win: false })
  await look()
  await matches().removeGame(id, 2)
  await matches().saveGame(id, { ...(await only()).games[0]!, result: null })
  world.pass(11 * MINUTE)
  await look()
  await results.lookNow(id)
  await look()
  expect(await outcome()).toEqual([null])
})

it('@spec MATCH-011.S1 MATCH-011.S5 looks every ten minutes, at three lists, and reads a game once', async () => {
  await create()
  play({}, [...ours, world.riot.player('stranger')])
  await look()
  expect([lists(), world.riot.matchRequests().length]).toEqual([3, 1])
  world.pass(9 * MINUTE)
  await look()
  expect(lists()).toBe(3)
  play()
  world.pass(MINUTE)
  await look()
  expect([lists(), world.riot.matchRequests().length]).toEqual([6, 2])
  expect(await outcome()).toEqual(['won'])
  expect(world.riot.overLimit).toBe(0)
})

it('@spec MATCH-011.S5 asks for those with the fewest accounts, and finds a game with any three of ours', async () => {
  world.riot.player('a2')
  const [own] = (await world.store.teams.list()).filter(({ kind }) => kind === 'own')
  await teams().removeTeam(own!.id)
  await team('own', [member('a', 'a2'), ...OURS.slice(1).map((name) => member(name))])
  await load()
  world.riot.requests.length = 0
  await create()
  const guests = [0, 1].map((i) => world.riot.player(`guest${i}`))
  play({}, [ours[0]!, ours[3]!, ours[4]!, ...guests, ...theirs])
  await look()
  expect(lists()).toBe(3)
  expect(await outcome()).toEqual(['won'])
})

it('@spec MATCH-011.S2 a past match is looked for once more, and then only by a click', async () => {
  const id = await create({ date: addDays(today(), -30) })
  await look()
  expect(lists()).toBe(3)
  world.pass(DAY)
  await look()
  results = newLoad()
  await look()
  expect(lists()).toBe(3)
  play({ startedAt: world.now() - 31 * DAY })
  await results.lookNow(id)
  expect(await results.getResults(id)).toMatchObject({ looking: true })
  await look()
  expect(await outcome()).toEqual(['won'])
})

it('@spec MATCH-011.S2 a match that ends with the app open is looked for after its day', async () => {
  await create()
  await look()
  world.pass(DAY)
  await look()
  expect(lists()).toBe(6)
  world.pass(DAY)
  await look()
  expect(lists()).toBe(6)
})

it('@spec MATCH-011.S3 asks for nothing before the day, and without one of the teams', async () => {
  const ahead = await create({ date: addDays(today(), 1) })
  await look()
  expect(await results.getResults(ahead)).toBeNull()
  await matches().removeFixture(ahead)
  const id = await create()
  await teams().removeTeam(enemy)
  await look()
  expect(await results.getResults(id)).toBeNull()
  expect(lists()).toBe(0)
  const own = (await world.store.teams.list()).find(({ kind }) => kind === 'own')!
  const foxes = await team('enemy', [member('v')], 'Foxes')
  await teams().removeTeam(own.id)
  const other = await create({ teamId: foxes })
  await look()
  expect(await results.getResults(other)).toBeNull()
  expect(lists()).toBe(0)
})

it('@spec MATCH-011.S4 another day is looked for again, another league is not', async () => {
  const id = await create({ date: addDays(today(), -5) })
  play({ startedAt: world.now() - 4 * DAY })
  await look()
  expect(await outcome()).toEqual([null])
  await create({ id, date: addDays(today(), -5), league: 'prime' })
  await look()
  expect(lists()).toBe(3)
  await create({ id, date: addDays(today(), -4) })
  await look()
  expect(await outcome()).toEqual(['won'])
})

it('@spec MATCH-011.S4 a day that was changed during a look gets nothing of the old one', async () => {
  const id = await create()
  play()
  let moved: Promise<string> | undefined
  world.answered = () => void (moved ??= create({ id, date: addDays(today(), 3) }))
  await look()
  world.answered = undefined
  await moved
  expect(await outcome()).toEqual([null])
})

it('@spec MATCH-012.S3 says what holds it up, and goes on by itself', async () => {
  const id = await create()
  play()
  world.offline = true
  await look()
  expect(await results.getResults(id)).toMatchObject({ problem: 'offline', lookedAt: null, found: 0 })
  world.changed.mockClear()
  await look()
  expect(world.changed).not.toHaveBeenCalled()
  world.offline = false
  world.riot.fault = () => ({ status: 503 })
  await look()
  expect(await results.getResults(id)).toMatchObject({ problem: 'riot' })
  const sent = lists()
  await look()
  expect(lists()).toBe(sent)
  world.riot.fault = undefined
  world.riot.keys.delete(KEY)
  world.pass(10 * MINUTE)
  await look()
  expect(await results.getResults(id)).toMatchObject({ problem: 'key' })
  world.riot.keys.add(KEY)
  await world.service.submitKey(KEY)
  await look()
  expect(await results.getResults(id)).toMatchObject({ problem: null, found: 1 })
})

it('@spec MATCH-012.S3 a click that failed for a past match is tried again by itself', async () => {
  const id = await create({ date: addDays(today(), -30) })
  await look()
  world.riot.fault = () => ({ status: 503 })
  await results.lookNow(id)
  await look()
  expect(await results.getResults(id)).toMatchObject({ problem: 'riot', lookedAt: expect.any(Number) })
  world.riot.fault = undefined
  world.pass(10 * MINUTE)
  await look()
  expect(await results.getResults(id)).toMatchObject({ problem: null })
})

it('@spec MATCH-012.S3 a game that Riot lists and refuses spoils neither the others nor the key', async () => {
  await create()
  const refused = play({ startedAt: world.now() - 2 * HOUR })
  play({ win: false })
  world.riot.fault = (_host, path) => (path.endsWith(refused) ? { status: 403 } : undefined)
  await look()
  expect(await outcome()).toEqual(['lost'])
  expect(world.riotClient.isRejected()).toBe(false)
})

it('@spec MATCH-012.S3 waits for players whose accounts are not loaded', async () => {
  const id = await create()
  for (const { id } of await world.store.teams.followed()) await world.store.changeAccount(id, { puuid: null }, world.now())
  await look()
  expect(await results.getResults(id)).toMatchObject({ problem: 'players', lookedAt: null })
  expect(lists()).toBe(0)
})
