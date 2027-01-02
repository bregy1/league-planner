// Looking for the games of a match at Riot: when, how often, and what is stored. spec: MATCH-009 to MATCH-012
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FixtureInput } from '../../src/core/fixture'
import { readLeaguePages } from '../../src/core/leaguePage'
import { addDays, dayOf, type PlayerInput } from '../../src/core/team'
import { createFixtures } from '../../src/main/fixtures'
import { fixtureInputs } from '../../src/main/inputs'
import { createResultLoad, type ResultLoad } from '../../src/main/resultLoad'
import { createTeamService } from '../../src/main/teamService'
import { readMatch } from '../../src/sources/riot'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { primeMatchPage } from '../leaguePages'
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

afterEach(() => void vi.useRealTimers())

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
/** Of the matches only: the list of a player's tournament games has no time. */
const lists = () => world.riot.requests.filter(({ path }) => path.includes('type=tourney') && path.includes('startTime=')).length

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

it('@spec STAT-002.S4 tournament games count in the numbers of the players, and a loaded one is not asked for again', async () => {
  await create()
  play()
  play({ queue: 420 })
  await look()
  world.pass(DAY)
  await load()
  const accounts = (await world.store.teams.followed()).map(({ id }) => id)
  const games = await world.store.games(accounts)
  expect(new Set(games.map(({ queue }) => queue))).toEqual(new Set(['solo', 'tournament']))

  // Another match on the same day finds the stored game.
  const stored = world.riot.matchRequests()
  await create({ league: 'alpine' })
  results.start()
  while (results.isRunning()) await new Promise((done) => setTimeout(done, 1))
  expect(world.riot.matchRequests()).toEqual(stored)
})

it('@spec MATCH-014.S1 MATCH-014.S3 MATCH-014.S4 a game that was just found can be opened at once, and is not asked for a second time', async () => {
  const id = await create()
  const first = play({ win: true, startedAt: world.now() - 2 * HOUR })
  // On the red side.
  const second = play({ win: false }, [...theirs, ...ours])
  const opens = () => world.tournament.getMatchGames(id)
  expect(await opens()).toEqual({ games: [], champions: [] })
  await look()
  const { games, champions } = await opens()
  expect(games).toMatchObject([
    { number: 2, from: { championId: 122, enemyId: 266, player: { name: 'a' } } },
    { number: 1, from: { championId: 266, enemyId: 122, player: { name: 'a' } } },
  ])
  expect(champions.map((each) => each.id).toSorted()).toEqual([122, 266])
  expect(await world.service.getGame(games[1]!.from.id)).toMatchObject({ outcome: 'finished', queue: 'tournament' })
  expect(world.riot.matchRequests().toSorted()).toEqual([first, second].toSorted())
  // The games of the players come later, and these are there already.
  world.pass(DAY)
  await load()
  expect(world.riot.matchRequests().toSorted()).toEqual([first, second].toSorted())
  const accounts = (await world.store.teams.followed()).map((account) => account.id)
  expect(await world.store.games(accounts)).toHaveLength(20)
})

it('@spec MATCH-014.S1 MATCH-014.S3 a game that came with the games of the enemy opens for the own team as well', async () => {
  const id = await create()
  const text = world.riot.matchText(play(), KEY)
  const match = readMatch(text)
  const followed = await world.store.teams.followed()
  const links = THEIRS.map((name, i) => ({ accountId: followed.find((account) => account.name === name)!.id, number: i + 6 }))
  await world.store.saveMatch(match, text, links, world.now())
  await look()
  expect((await world.tournament.getMatchGames(id)).games).toMatchObject([{ number: 1, from: { championId: 266, player: { name: 'a' } } }])
  expect(world.riot.matchRequests()).toEqual([])
})

it('@spec MATCH-009.S1 a game that cannot be kept fills the match all the same, and is not asked for again', async () => {
  await create()
  const riotGame = play({ win: true })
  const broken = vi.spyOn(world.store, 'saveMatch').mockRejectedValue(new Error('disk full'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await look()
  expect(broken).toHaveBeenCalledTimes(1)
  expect(await outcome()).toEqual(['won'])
  world.pass(HOUR)
  await look()
  expect(world.riot.matchRequests()).toEqual([riotGame])
  vi.restoreAllMocks()
})

it('@spec MATCH-014.S1 opens from our side also when one of us played for them back then', async () => {
  const id = await create()
  play({ win: true })
  await look()
  // Two of the enemies are ours now, and only one of our players of then is left.
  const [own] = (await world.store.teams.list()).filter(({ kind }) => kind === 'own')
  const people = [member('a'), member('v'), member('w')]
  const result = await teams().saveTeam({ id: own!.id, kind: 'own', name: '', region: 'euw1', players: people })
  expect(result.ok).toBe(true)
  expect((await world.tournament.getMatchGames(id)).games).toMatchObject([{ from: { championId: 266, player: { name: 'a' } } }])
})

it('@spec MATCH-014.S2 MATCH-014.S5 a game that was entered by hand, or that is not on this PC, cannot be opened', async () => {
  const id = await create()
  await matches().saveGame(id, { ...(await only()).games[0]!, result: 'won' })
  expect(await world.tournament.getMatchGames(id)).toEqual({ games: [], champions: [] })
  expect(await world.tournament.getMatchGames('gone')).toEqual({ games: [], champions: [] })
  // Somebody else of the team found it.
  const riotGame = play()
  const { games } = await only()
  await world.store.fixtures.finishLook(await only(), [riotGame], true, () => [{ ...games[0]!, riotGame }], world.now())
  expect((await only()).games[0]!.riotGame).toBe(riotGame)
  expect((await world.tournament.getMatchGames(id)).games).toEqual([])
  await load()
  world.pass(DAY)
  await load()
  expect((await world.tournament.getMatchGames(id)).games).toMatchObject([{ number: 1, from: { championId: 266 } }])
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

it('@spec MATCH-009.S5 a game after midnight belongs to the match of the evening, also with one on the new day', async () => {
  // On the day before, and on this one.
  await create({ date: addDays(today(), -1) })
  await create()
  const [year, month, day] = today().split('-').map(Number) as [number, number, number]
  play({ win: true, startedAt: new Date(year, month - 1, day, 0, 30).getTime() })
  play({ win: false, startedAt: new Date(year, month - 1, day, 6, 0).getTime() })
  await look()
  const { fixtures } = await matches().getFixtures()
  expect(fixtures.map(({ date, games }) => [date, games.map(({ result }) => result)])).toEqual([[today(), ['lost']], [addDays(today(), -1), ['won']]])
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
  await matches().saveGame(id, { number: 1, first: 'them', result: 'lost', log, roles: { 20: 'JUNGLE' } })
  play({ win: true })
  await look()
  expect((await only()).games).toEqual([{ number: 1, first: 'them', result: 'lost', log, roles: { 20: 'JUNGLE' }, riotGame: expect.any(String) }])
})

it('@spec MATCH-010.S1 an entry made before the page knew of the look does not empty the game', async () => {
  const id = await create()
  const [before] = (await only()).games
  play({ win: true })
  await look()
  await matches().saveGame(id, { ...before!, roles: { 266: 'TOP' } })
  const [game] = (await only()).games
  expect(game).toMatchObject({ result: 'won', roles: { 266: 'TOP' } })
  expect(game!.log).toHaveLength(10)
})

it('@spec MATCH-010.S6 the beginning of a draft gives way to the draft from Riot, a draft with three entries does not', async () => {
  const id = await create()
  const [before] = (await only()).games
  play({ win: true })
  await look()
  const filled = (await only()).games[0]!
  await matches().saveGame(id, { ...before!, log: [{ kind: 'ban', side: 'us', champion: 20 }] })
  expect((await only()).games).toEqual([filled])
  const log = [20, 21, 22].map((champion) => ({ kind: 'ban' as const, side: 'us' as const, champion }))
  await matches().saveGame(id, { ...before!, log })
  expect((await only()).games).toEqual([{ ...filled, log, roles: {} }])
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

it('@spec MATCH-011.S1 goes on by itself while the app is open, until it is closed', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  await create()
  const idle = async () => {
    while (results.isRunning()) await new Promise((done) => setTimeout(done, 1))
  }
  const minutes = async (count: number) => {
    for (let i = 0; i < count; i++) {
      world.pass(MINUTE)
      vi.advanceTimersByTime(MINUTE)
      await idle()
    }
  }
  results.watch()
  await idle()
  expect(lists()).toBe(3)
  play()
  await minutes(11)
  expect(await outcome()).toEqual(['won'])
  expect(lists()).toBe(6)
  await results.stop()
  await minutes(30)
  expect(lists()).toBe(6)
})

it('@spec TEAM-008.S2 A-379 nothing is filled in while somebody else writes the match, and it is made up for afterwards', async () => {
  let writes = true
  results = createResultLoad({ store: world.store, riot: world.riotClient, clock: clock(), isWrittenElsewhere: () => writes, changed: world.changed })
  const id = await create()
  play()
  await look()
  results.lookNow(id)
  await look()
  expect(lists()).toBe(0)
  expect(await outcome()).toEqual([null])
  writes = false
  await look()
  expect(await outcome()).toEqual(['won'])
})

it('@spec MATCH-011.S6 a game that comes late still gets its number', async () => {
  await create()
  const late = play({ win: true, startedAt: world.now() - 2 * HOUR })
  play({ win: false })
  world.riot.fault = (_host, path) => (path.endsWith(late) ? { status: 404 } : undefined)
  await look()
  expect(await outcome()).toEqual([null])
  expect(await results.getResults((await only()).id)).toMatchObject({ problem: 'riot', lookedAt: null })
  world.riot.fault = undefined
  world.pass(10 * MINUTE)
  await look()
  expect(await outcome()).toEqual(['won', 'lost'])
})

it('@spec MATCH-011.S6 what comes before a missing game does not wait, and what comes after it waits for two looks', async () => {
  // Also for a match of the past, which is then done.
  const id = await create({ date: addDays(today(), -30) })
  const ago = (hours: number) => ({ startedAt: world.now() - 30 * DAY + hours * HOUR })
  play({ win: true, ...ago(1) })
  const missing = play({ win: true, ...ago(2) })
  play({ win: false, ...ago(3) })
  world.riot.fault = (_host, path) => (path.endsWith(missing) ? { status: 500 } : undefined)
  for (const expected of [['won'], ['won'], ['won', 'lost']]) {
    await look()
    expect(await outcome()).toEqual(expected)
    world.pass(11 * MINUTE)
  }
  expect(await results.getResults(id)).toMatchObject({ problem: null, lookedAt: expect.any(Number) })
  const sent = world.riot.requests.length
  world.pass(DAY)
  await look()
  expect(world.riot.requests).toHaveLength(sent)
})

it('@spec MATCH-011.S6 neither a second match nor a click makes the wait shorter', async () => {
  const others = [0, 1, 2, 3, 4].map((i) => world.riot.player(`fox${i}`))
  const foxes = await team('enemy', others.map(({ name }) => member(name)), 'Foxes')
  await load()
  await create({ teamId: foxes })
  const id = await create()
  const late = play({ win: true, startedAt: world.now() - 2 * HOUR })
  play({ win: false })
  world.riot.fault = (_host, path) => (path.endsWith(late) ? { status: 404 } : undefined)
  const owls = async () => (await matches().getFixtures()).fixtures.find((each) => each.id === id)!.games.map(({ result }) => result)
  await look()
  for (let i = 0; i < 4; i++) {
    await results.lookNow(id)
    await look()
  }
  world.pass(10 * MINUTE)
  await look()
  expect(await owls()).toEqual([null])
  world.riot.fault = undefined
  await results.lookNow(id)
  await look()
  expect(await owls()).toEqual(['won', 'lost'])
})

it('@spec MATCH-011.S6 a game that was given up holds up no later one', async () => {
  await create()
  const missing = play({ startedAt: world.now() - 2 * HOUR })
  play({ win: false })
  world.riot.fault = (_host, path) => (path.endsWith(missing) ? { status: 404 } : undefined)
  for (let i = 0; i < 3; i++) {
    await look()
    world.pass(10 * MINUTE)
  }
  expect(await outcome()).toEqual(['lost'])
  play({ win: true })
  await look()
  expect(await outcome()).toEqual(['lost', 'won'])
})

it('@spec MATCH-011.S6 while lists are missing, nothing gets a number that could be wrong', async () => {
  await create()
  const guests = [0, 1].map((i) => world.riot.player(`guest${i}`))
  play({ win: true, startedAt: world.now() - 2 * HOUR }, [...ours.slice(0, 3), ...guests, ...theirs])
  play({ win: false }, [...guests, ...ours.slice(2), ...theirs])
  const silent = ours.slice(0, 3).map((player) => world.riot.puuid(player, KEY))
  world.riot.fault = (_host, path) => (silent.some((puuid) => path.includes(puuid)) ? { status: 503 } : undefined)
  await look()
  expect(await outcome()).toEqual([null])
  world.riot.fault = undefined
  world.pass(10 * MINUTE)
  await look()
  expect(await outcome()).toEqual(['won', 'lost'])
})

it('@spec MATCH-011.S6 different troubles one after the other end with the third look as well', async () => {
  const id = await create({ date: addDays(today(), -30) })
  const missing = play({ startedAt: world.now() - 30 * DAY })
  play({ win: false, startedAt: world.now() - 30 * DAY + HOUR })
  world.riot.fault = () => ({ status: 500 })
  await look()
  world.riot.fault = (_host, path) => (path.endsWith(missing) ? { status: 404 } : undefined)
  for (let i = 0; i < 2; i++) {
    world.pass(10 * MINUTE)
    await look()
  }
  expect(await outcome()).toEqual(['lost'])
  expect(await results.getResults(id)).toMatchObject({ problem: null, lookedAt: expect.any(Number) })
})

it('@spec MATCH-011.S2 trouble during the day leaves three tries for the time after it', async () => {
  await create()
  world.riot.fault = (_host, path) => (path.includes('type=tourney') ? { status: 400 } : undefined)
  for (let i = 0; i < 4; i++) {
    await look()
    world.pass(10 * MINUTE)
  }
  expect(lists()).toBe(20)
  world.pass(DAY)
  for (let i = 0; i < 5; i++) {
    await look()
    world.pass(10 * MINUTE)
  }
  expect(lists()).toBe(35)
})

it('@spec MATCH-011.S5 asks for the next player when a list cannot be had', async () => {
  await create()
  play({ win: true })
  const gone = world.riot.puuid(ours[0]!, KEY)
  world.riot.fault = (_host, path) => (path.includes(gone) ? { status: 400 } : undefined)
  await look()
  expect(lists()).toBe(4)
  expect(await outcome()).toEqual(['won'])
  expect(await results.getResults((await only()).id)).toMatchObject({ problem: null })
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
  world.changed.mockClear()
  await results.lookNow(id)
  expect(world.changed).toHaveBeenCalled()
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

it('@spec MATCH-011.S2 MATCH-012.S3 a past match is not done while no list can be had: three tries, and again after a start', async () => {
  const id = await create({ date: addDays(today(), -30) })
  play({ startedAt: world.now() - 30 * DAY })
  // What Riot says to player IDs of another key.
  world.riot.fault = (_host, path) => (path.includes('type=tourney') ? { status: 400 } : undefined)
  const counts: number[] = []
  for (let i = 0; i < 5; i++) {
    await look()
    counts.push(lists())
    world.pass(10 * MINUTE)
  }
  expect(counts).toEqual([5, 10, 15, 15, 15])
  expect(await results.getResults(id)).toMatchObject({ problem: 'players', lookedAt: null })
  world.riot.fault = undefined
  results = newLoad()
  await look()
  expect(await outcome()).toEqual(['won'])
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

it('@spec MATCH-011.S4 another day does not wait for a try of the old one', async () => {
  const id = await create({ date: addDays(today(), -1) })
  play({ win: true })
  world.riot.fault = () => ({ status: 503 })
  await look()
  world.riot.fault = undefined
  await create({ id })
  expect(await results.getResults(id)).toMatchObject({ problem: null })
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
  // One request finds out for all matches.
  await create({ date: addDays(today(), -9) })
  world.changed.mockClear()
  const offline = world.fetch.mock.calls.length
  await look()
  expect(world.fetch.mock.calls.length - offline).toBe(1)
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
  for (let i = 0; i < 3; i++) {
    await look()
    world.pass(10 * MINUTE)
  }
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

it('@spec SET-024.S2 before a restart for an update the look that runs ends, and no further one is begun', async () => {
  await create()
  play()
  results.start()
  await results.finish()
  expect(results.isRunning()).toBe(false)
  const asked = world.riot.requests.length
  results.lookNow((await only()).id)
  expect(results.isRunning()).toBe(false)
  expect(world.riot.requests).toHaveLength(asked)
  results.resume()
  while (results.isRunning()) await new Promise((done) => setTimeout(done, 1))
  expect(await outcome()).toEqual(['won'])
})

it('@spec IMP-002.S6 a match from a page of its league gets its games from Riot like any other', async () => {
  const idsOf = (names: string[]) => names.map((name) => `${name}#EUW`)
  const startsAt = world.now() - 2 * HOUR
  const match = readLeaguePages(primeMatchPage({ at: startsAt, sides: [{ number: 501, name: 'Wir', five: idsOf(OURS) }, { number: 602, name: 'Owls', five: idsOf(THEIRS) }] })).match!
  const made = await world.leagues.saveMatchPage({ match, ours: 0, team: null, date: today(), startsAt, withDraft: true, fearless: true })
  expect(made.ok).toBe(true)
  play({ win: true })
  await look()
  expect((await matches().getFixtures()).fixtures).toHaveLength(1)
  expect(await only()).toMatchObject({ league: 'prime', team: { id: enemy }, games: [{ number: 1, result: 'won' }] })
})
