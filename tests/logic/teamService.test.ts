import { beforeEach, expect, it, vi } from 'vitest'
import { readLeaguePages } from '../../src/core/leaguePage'
import { addDays, dayOf, type PlayerInput, type TeamInput } from '../../src/core/team'
import { createService } from '../../src/main/service'
import { createTeamService } from '../../src/main/teamService'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { people, primeTeamPage } from '../leaguePages'
import { createWorld, DAY, HOUR, KEY, OTHER_KEY, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld({ withTeams: true })
  await world.service.submitKey(KEY)
  world.riot.requests.length = 0
  return async () => {
    await world.close()
    expect(world.riot.overLimit).toBe(0)
  }
})

const counterLoad = { start: vi.fn() }
const clock = () => ({ now: world.now, wait: async () => {} })
const teams = () =>
  createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad },
    ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
  })

function person(name: string, games = 0, options: GameOptions = {}): FakePlayer {
  const player = world.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  player.mastery = { 266: 1_000 }
  play(player, games, options)
  return player
}
function play(player: FakePlayer, games: number, options: GameOptions = {}) {
  for (let i = games; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * HOUR, minutes: 14, ...options })
}

const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] },
  ...change,
})
/** The day of the match that is entered with the team. Null: none is. */
type Entered = TeamInput & { days: number | null }
const enemy = (players: (string | PlayerInput)[], days: number | null = 5, change: Partial<TeamInput> = {}): Entered => ({
  ...{ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', days },
  players: players.map((each) => (typeof each === 'string' ? member(each) : each)),
  ...change,
})
const own = (players: (string | PlayerInput)[]): Entered => enemy(players, null, { kind: 'own', name: '' })
/** A match against the team, so many days from today. */
const matchIn = (teamId: string, days: number) =>
  world.store.fixtures.add({ teamId, date: addDays(dayOf(world.now()), days), league: 'alpine', withDraft: true, fearless: true }, 'us', world.now())
const me = (change: Partial<PlayerInput> = {}) => member('Myself', { me: true, riotIds: [], ...change })

/** Stores the team and its match before the loader looks at them. */
async function save({ days, ...input }: Entered): Promise<string> {
  await world.teamLoad.stop()
  const quiet = { ...world.teamLoad, start: () => {} }
  const service = createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: quiet, counterLoad },
    ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
  })
  const result = await service.saveTeam(input)
  if (!result.ok) throw new Error(result.reason)
  if (days !== null) await matchIn(result.id, days)
  world.teamLoad.start()
  return result.id
}
/** Past the loader, for a team that is there while another one is saved. */
async function store({ days, ...input }: Entered): Promise<void> {
  const id = await world.store.teams.save(input, world.now())
  if (days !== null) await matchIn(id, days)
}
const loaded = () => world.idle()
const page = () => teams().getTeams()

it('@spec SCOUT-001.S1 stores a team at once without a connection: the next match first, then those without, the newest first', async () => {
  world.offline = true
  await save(enemy(['Zed'], null, { name: 'Unplanned' }))
  world.pass(HOUR)
  await save(enemy(['Yan'], null, { name: 'Newer' }))
  await save(enemy(['Ann'], 9, { name: 'Later' }))
  await save(enemy(['Bob'], -2, { name: 'Past' }))
  await save(enemy(['Cid', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal'], 3, { name: 'Next' }))
  await loaded()
  const { enemies, waiting, loading, own: none } = await page()
  expect(enemies.map(({ name, match }) => [name, match?.daysLeft ?? null])).toEqual([['Next', 3], ['Later', 9], ['Newer', null], ['Unplanned', null], ['Past', -2]])
  expect(enemies[0]!.players).toHaveLength(6)
  expect(enemies[0]!.players[0]).toMatchObject({ role: null, games: 0, expected: 100, state: 'waiting' })
  expect({ waiting, loading, none }).toEqual({ waiting: 'offline', loading: true, none: null })
})

it('@spec SCOUT-001.S2 saves nothing and names the field with the problem', async () => {
  expect(await teams().saveTeam(enemy(['Ann'], 5, { name: ' ' }))).toEqual({ ok: false, reason: 'name' })
  expect(await teams().saveTeam(enemy([], 5))).toEqual({ ok: false, reason: 'players' })
  expect(await teams().saveTeam(enemy([member('Ann'), member('Bob', { riotIds: [] })]))).toEqual({ ok: false, reason: 'riotId', player: 1 })
  expect(await world.store.teams.list()).toEqual([])
})

it('@spec SCOUT-001.S3 shows two Riot IDs of one person as two accounts of one player, with the games of both', async () => {
  person('Ann', 3)
  person('Annsmurf', 2)
  await save(enemy([member('Ann', { riotIds: ['Ann#EUW', 'Annsmurf#EUW'] })]))
  await loaded()
  const [player] = (await page()).enemies[0]!.players
  expect(player).toMatchObject({ games: 5, expected: 5, state: 'loaded' })
  expect(player!.accounts.map(({ name, rank }) => [name, rank?.tier])).toEqual([['Ann', 'GOLD'], ['Annsmurf', 'GOLD']])
})

it('@spec SCOUT-003.S1 SCOUT-003.S3 counts every account of the sidebar for "me", ticked or not', async () => {
  person('Main', 3, { role: 'MIDDLE' })
  person('Second', 2, { role: 'MIDDLE' })
  await world.add('Main#EUW')
  await save(own([me({ role: 'MIDDLE' })]))
  expect((await page()).own!.players[0]).toMatchObject({ me: true, games: 3 })

  const [second] = await world.add('Second#EUW')
  await loaded()
  await world.service.selectAccounts([])
  const [player] = (await page()).own!.players
  expect(player).toMatchObject({ games: 5, gamesInRole: 5, role: 'MIDDLE', state: 'loaded' })
  expect(player!.accounts.map(({ id }) => id)).toContain(second)
})

it('@spec SCOUT-004.S1 SCOUT-011.S2 uses another role at once and asks Riot for nothing', async () => {
  person('Ann', 3, { role: 'TOP' })
  await save(enemy(['Ann']))
  await loaded()
  const [before] = (await page()).enemies[0]!.players
  expect(before).toMatchObject({ role: 'TOP', chosen: { role: null }, gamesInRole: 3 })
  const requests = world.riot.requests.length

  await teams().setPlayerRole(before!.id, 'JUNGLE')
  await loaded()
  expect((await page()).enemies[0]!.players[0]).toMatchObject({ role: 'JUNGLE', chosen: { role: 'JUNGLE' }, gamesInRole: 0 })
  expect(world.riot.requests).toHaveLength(requests)
})

it('@spec SCOUT-005.S1 says that a player is not found, and loads them after the correction', async () => {
  person('Ann', 2)
  person('Bob', 4)
  await save(enemy(['Ann', member('Bob', { riotIds: ['Bob#OLD'] })]))
  await loaded()
  const [ann, bob] = (await page()).enemies[0]!.players
  expect(ann).toMatchObject({ games: 2, state: 'loaded' })
  expect(bob).toMatchObject({ games: 0, state: 'notFound' })
  const { id } = bob!.accounts[0]!

  expect(await teams().correctRiotId(id, 'nonsense')).toEqual({ ok: false, reason: 'format' })
  expect(await teams().correctRiotId(id, 'Still#Wrong')).toEqual({ ok: false, reason: 'notFound' })
  expect(await teams().correctRiotId(id, 'Bob#EUW')).toMatchObject({ ok: true, existed: false })
  await loaded()
  const after = (await page()).enemies[0]!.players[1]!
  expect(after).toMatchObject({ games: 4, state: 'loaded' })
  expect(after.accounts).toMatchObject([{ name: 'Bob', tag: 'EUW', notFound: false }])
})

it('@spec SCOUT-005.S3 changes nothing when the corrected Riot ID is in the team already', async () => {
  const ann = person('Ann', 2)
  person('Bob', 2)
  await save(enemy([member('Ann', { riotIds: ['Ann#EUW', 'Ann#OLD'] }), member('Bob', { riotIds: ['Bob#OLD'] })]))
  await loaded()
  const accounts = async () => (await world.store.teams.list()).flatMap(({ players }) => players.map((each) => each.accounts))
  const before = await accounts()
  const wrong = (await page()).enemies[0]!.players.map((each) => each.accounts.find(({ notFound }) => notFound)!.id)
  const existed = { ok: false, reason: 'existed' }
  // Of the same player, and of another one.
  expect(await teams().correctRiotId(wrong[0]!, 'ann#euw')).toEqual(existed)
  expect(await teams().correctRiotId(wrong[1]!, 'Ann#EUW')).toEqual(existed)
  // Renamed since: only Riot's answer tells that it is the same person.
  ann.name = 'Anna'
  expect(await teams().correctRiotId(wrong[1]!, 'Anna#EUW')).toEqual(existed)
  expect(await accounts()).toEqual(before)
})

it('@spec SCOUT-005.S3 SCOUT-003.S1 counts the accounts of the sidebar as in the own team', async () => {
  person('Main', 2)
  await world.add('Main#EUW')
  await save(own([me(), member('Mate', { riotIds: ['Mate#OLD'] })]))
  await loaded()
  const wrong = (await page()).own!.players[1]!.accounts[0]!
  expect(await teams().correctRiotId(wrong.id, 'Main#EUW')).toEqual({ ok: false, reason: 'existed' })
})

it('@spec SCOUT-005.S1 takes a person who is in another team only', async () => {
  person('Ann', 2)
  await save(enemy(['Ann'], 3, { name: 'Others' }))
  await save(enemy([member('Bob', { riotIds: ['Bob#OLD'] })], 5))
  await loaded()
  const wrong = (await page()).enemies[1]!.players[0]!.accounts[0]!
  expect(await teams().correctRiotId(wrong.id, 'Ann#EUW')).toMatchObject({ ok: true, existed: true })
})

it('@spec SCOUT-007.S1 SCOUT-007.S3 says how many games of a player are loaded and how many are to come', async () => {
  person('Ann', 40, { role: 'TOP' })
  // While the loader waits for Riot's limit, nothing changes under the reader.
  let seen: Awaited<ReturnType<typeof page>> | undefined
  world.waiting = async () => {
    if (world.riot.matchRequests().length > 0) seen ??= await page()
  }
  await save(enemy(['Ann']))
  await loaded()
  const [during] = seen!.enemies[0]!.players
  expect(during).toMatchObject({ expected: 40, state: 'loading' })
  expect(during!.games).toBeGreaterThan(0)
  expect(during!.games).toBeLessThan(40)
  const [ann] = (await page()).enemies[0]!.players
  // 40 in the role are enough; "few games" is below 30.
  expect(ann).toMatchObject({ games: 40, gamesInRole: 40, expected: 40, state: 'loaded' })
})

it('@spec SCOUT-032.S4 shows the champions with the most games in the role, and those with the most mastery before that', async () => {
  const names: [id: number, name: string][] = [[266, 'Aatrox'], [122, 'Darius'], [157, 'Yasuo'], [238, 'Zed'], [103, 'Ahri']]
  await world.store.saveChampions('16.24.1', names.map(([id, name]) => ({ id, key: name, name })), world.now())
  const ann = person('Ann')
  ann.mastery = { 103: 400_000, 266: 900, 238: 50_000, 157: 700_000 }
  const shown = async () => (await page()).enemies[0]!.players[0]!.champions.map(({ champion, games, mastery }) => [champion.name, games, mastery])
  world.offline = true
  await save(enemy(['Ann']))
  await loaded()
  expect(await shown()).toEqual([])

  world.offline = false
  world.teamLoad.start()
  await loaded()
  expect(await shown()).toEqual([['Yasuo', 0, 700_000], ['Ahri', 0, 400_000], ['Zed', 0, 50_000]])

  world.pass(DAY)
  // Those in another role do not count, and of two with as many games the one played last comes first.
  for (const [championId, games] of [[266, 3], [122, 3], [238, 1], [157, 1]] as const) play(ann, games, { championId, role: 'TOP' })
  play(ann, 2, { championId: 103, role: 'MIDDLE' })
  world.riot.play([ann], { startedAt: world.now() - HOUR / 2, championId: 122, role: 'TOP', minutes: 14 })
  await teams().renewTeam((await page()).enemies[0]!.id)
  await loaded()
  expect(await shown()).toEqual([['Darius', 4, null], ['Aatrox', 3, null], ['Yasuo', 1, null]])
  // Nobody has seen them in this role, so the mastery says what they could take.
  await teams().setPlayerRole((await page()).enemies[0]!.players[0]!.id, 'UTILITY')
  expect((await shown())[0]).toEqual(['Yasuo', 0, 700_000])
})

it('@spec SCOUT-007.S2 says what the team waits for', async () => {
  person('Ann', 2)
  world.riot.fault = () => ({ status: 401 })
  await save(enemy(['Ann']))
  await loaded()
  expect(await page()).toMatchObject({ waiting: 'key', loading: true })
})

it('@spec SCOUT-009.S1 SCOUT-009.S6 moves a team to the archive on the 15th day after its match, the latest match first', async () => {
  person('Ann', 2)
  const first = await save(enemy(['Ann'], 0))
  await loaded()
  const lookedAt = (await page()).enemies[0]!.loadedAt
  world.pass(14 * DAY)
  expect(await page()).toMatchObject({ enemies: [{ id: first, archived: false }], archive: [] })
  world.pass(DAY)
  expect(await page()).toMatchObject({
    enemies: [],
    archive: [{ id: first, match: { league: 'alpine', daysLeft: -15 }, players: 1, loadedAt: lookedAt }],
    opened: null,
  })
  const second = await save(enemy(['Bob'], 0))
  await save(own(['Cid']))
  world.pass(20 * DAY)
  expect((await page()).archive.map(({ id }) => id)).toEqual([second, first])
  expect((await page()).own!.archived).toBe(false)
})

it('@spec SCOUT-009.S7 opens a team of the archive with its players, and only that one', async () => {
  person('Ann', 2)
  const id = await save(enemy(['Ann'], 0))
  const other = await save(enemy(['Bob'], 0))
  await loaded()
  world.pass(30 * DAY)
  expect((await teams().getTeams(id)).opened).toMatchObject({ id, archived: true, players: [{ name: 'Ann', games: 2, state: 'loaded' }] })
  expect((await teams().getTeams('gone')).opened).toBeNull()
  await teams().removeTeam(id)
  expect(await teams().getTeams(id)).toMatchObject({ archive: [{ id: other }], opened: null })
})

it('@spec SCOUT-009.S7 looks for new games of an archived team when the player asks', async () => {
  const ann = person('Ann', 2)
  const id = await save(enemy(['Ann'], 0))
  await loaded()
  world.pass(30 * DAY)
  play(ann, 1)
  await teams().renewTeam(id)
  await loaded()
  expect((await teams().getTeams(id)).opened!.players[0]!.games).toBe(3)
})

it('@spec SCOUT-008.S3 looks for new games when the player asks', async () => {
  const ann = person('Ann', 2)
  const id = await save(enemy(['Ann']))
  await loaded()
  play(ann, 1)
  await teams().renewTeam(id)
  await loaded()
  expect((await page()).enemies[0]!.players[0]!.games).toBe(3)
})

it('@spec SCOUT-022.S1 SCOUT-022.S3 says how far the whole season is, and counts only this season once there is enough of it', async () => {
  const ann = person('Ann')
  play(ann, 130)
  const id = await save(enemy(['Ann']))
  await loaded()
  const shown = async () => {
    const [team] = (await page()).enemies
    return { games: team!.players[0]!.games, expected: team!.players[0]!.expected, wholeSeason: team!.wholeSeason }
  }
  expect(await shown()).toEqual({ games: 100, expected: 100, wholeSeason: false })
  world.answered = () => {
    if (world.riot.matchRequests().length === 111) void world.teamLoad.stop()
  }
  await teams().loadSeason(id)
  await loaded()
  world.answered = undefined
  expect(await shown()).toEqual({ games: 110, expected: 130, wholeSeason: true })
  await world.teamLoad.start()
  await loaded()
  expect(await shown()).toEqual({ games: 130, expected: 130, wholeSeason: true })
})

it('@spec SCOUT-022.S3 SCOUT-022.S6 counts all own games of the season, and those of the last one while there are few', async () => {
  const rowan = person('Rowan')
  const lastYear = Array.from({ length: 30 }, (_, i) => world.riot.play([rowan], { startedAt: Date.UTC(2025, 5, 1) + i * HOUR, patch: '15.11' }))
  expect(lastYear).toHaveLength(30)
  play(rowan, 90)
  await world.add('Rowan#EUW')
  await save(own([me()]))
  await loaded()
  const mine = async () => (await page()).own!
  expect((await mine()).players[0]).toMatchObject({ games: 120, expected: 120 })
  // Nothing of a team is to be loaded, so there is nothing to click.
  expect((await mine()).wholeSeason).toBe(true)
  world.pass(100 * HOUR)
  play(rowan, 60)
  await world.update()
  expect((await mine()).players[0]).toMatchObject({ games: 150, expected: 150 })
})

it('@spec SCOUT-022.S6 SCOUT-007.S1 says what is still to come for a second own account, also when the first is complete', async () => {
  const rowan = person('Rowan')
  for (let i = 0; i < 5; i++) world.riot.play([rowan], { startedAt: Date.UTC(2025, 5, 1) + i * HOUR, patch: '15.11' })
  play(rowan, 105)
  await world.add('Rowan#EUW')
  await save(own([me()]))
  await loaded()
  const mine = async () => (await page()).own!.players[0]!
  expect(await mine()).toMatchObject({ games: 105, expected: 105 })
  play(person('Second'), 30)
  const before = world.riot.matchRequests().length
  let during: ReturnType<typeof mine> | undefined
  world.answered = () => {
    if (world.riot.matchRequests().length === before + 11) during ??= mine()
  }
  await world.add('Second#EUW')
  await loaded()
  world.answered = undefined
  const { games, expected } = (await during)!
  expect(games).toBeLessThan(120)
  expect(expected).toBe(135)
  expect(await mine()).toMatchObject({ games: 135, expected: 135 })
})

/** Every kind of request that the loader of the teams sends. */
const REQUESTS = {
  lookup: '/riot/account/',
  rank: '/lol/league/',
  mastery: '/lol/champion-mastery/',
  list: '/matches/by-puuid/',
  match: '/lol/match/v5/matches/EUW1_',
}

it.each(Object.entries(REQUESTS))('@spec SCOUT-009.S3 removes a team while its %s is being loaded, and nothing of it stays', async (_kind, path) => {
  const errors = vi.spyOn(console, 'error')
  person('Ann', 3)
  person('Bob', 3)
  const id = await save(enemy(['Ann'], 2))
  // Stored before the first request is answered, so the loader has both teams.
  await store(enemy(['Bob'], 3, { name: 'Others' }))
  let removed: Promise<void> | undefined
  world.answered = () => {
    const last = world.riot.requests.at(-1)!.path
    if (!removed && last.includes(path)) removed = teams().removeTeam(id)
  }
  await loaded()
  expect(removed).toBeDefined()
  await removed
  await loaded()

  expect((await world.store.allAccounts()).map(({ name }) => name)).toEqual(['Bob'])
  const anns = world.riot.matchRequests().slice(0, 1)
  for (const match of anns) expect((await world.store.rawMatch(match)) === null).toBe(!(await isBobs(match)))
  // The other team is loaded to the end all the same.
  expect((await page()).enemies).toMatchObject([{ name: 'Others', players: [{ games: 3, state: 'loaded' }] }])
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
})
const isBobs = async (matchId: string) => {
  const [bob] = await world.store.allAccounts()
  return (await world.store.knownMatches(bob!.id)).has(matchId)
}

/** The service of the sidebar with a loader that says when it is stopped and started. */
function sidebar() {
  const calls: string[] = []
  const latestVersion = vi.fn(async () => '16.24.1')
  const teamLoad = {
    start: () => (calls.push('start'), world.teamLoad.start()),
    stop: () => (calls.push('stop'), world.teamLoad.stop()),
    state: () => world.teamLoad.state(),
  }
  const service = createService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad, clock: clock(), changed: world.changed },
    keys: { load: () => KEY, save: () => true, remove: () => true },
    dataDragon: { latestVersion, champions: async () => [], picture: async () => new Uint8Array() } as never,
    counterLoad: { ...{ start: () => {}, isRunning: () => false, open: () => {}, isAsking: () => false }, ...{ want: () => {}, click: () => {}, onTheWay: () => [] } },
    laneLoad: { open: () => {}, isAsking: () => false },
    pastLoad: world.pastLoad,
    normalLoad: world.normalLoad,
    locale: () => 'de-CH',
    loaded: () => {},
  })
  return { service, calls, asked: () => latestVersion.mock.calls.length }
}

it('@spec SET-005.S5 an update asks a source again that failed, for instance with a picture, and else only once a day', async () => {
  const { service, asked } = sidebar()
  await service.update()
  await service.update()
  expect(asked()).toBe(1)
  await world.store.recordError('dataDragon', clock().now(), 'server')
  await service.update()
  expect(asked()).toBe(2)
  expect((await world.store.sources()).find(({ source }) => source === 'dataDragon')).toMatchObject({ lastError: null })
})

it('@spec SCOUT-010.S3 stands the loader still while an account of a team becomes an own one', async () => {
  person('Ann', 3)
  await save(enemy(['Ann']))
  await loaded()
  const { service, calls } = sidebar()
  expect(await service.addAccount('Ann#EUW', 'euw1')).toMatchObject({ ok: true, existed: false })
  expect(calls).toEqual(['stop', 'start'])
  await loaded()
  expect((await page()).enemies[0]!.players[0]).toMatchObject({ games: 3, state: 'loaded' })
})

it('@spec SCOUT-007.S2 stops the loader for a new key and starts it afterwards', async () => {
  const { service, calls } = sidebar()
  expect(await service.submitKey(OTHER_KEY)).toEqual({ ok: true })
  expect(calls).toEqual(['stop', 'start'])
  await loaded()
})

it('@spec SCOUT-009.S8 brings a team back with its games when it gets a new match, and loads only new ones', async () => {
  const ann = person('Ann', 2)
  const id = await save(enemy(['Ann'], 0))
  await loaded()
  world.pass(30 * DAY)
  expect((await page()).archive).toHaveLength(1)
  play(ann, 1)
  const before = world.riot.matchRequests().length
  await matchIn(id, 3)
  // The page of the match is opened. spec: SCOUT-008.S1
  await world.refresh.show([id], [])
  await loaded()
  expect(await page()).toMatchObject({ enemies: [{ id, match: { daysLeft: 3 }, players: [{ games: 3 }] }], archive: [] })
  expect(world.riot.matchRequests().length - before).toBe(1)
})

it('@spec SCOUT-009.S9 keeps a team that never had a match in the list, and loads it like one with a match ahead', async () => {
  const ann = person('Ann', 2)
  const id = await save(enemy(['Ann'], null))
  await loaded()
  world.pass(300 * DAY)
  play(ann, 1)
  await world.refresh.show([id], [])
  await loaded()
  expect(await page()).toMatchObject({ enemies: [{ id, match: null, archived: false, players: [{ games: 3 }] }], archive: [] })
})

it('@spec SCOUT-001.S1 takes the next match from today on, else the last one', async () => {
  const id = await save(enemy(['Ann'], -20))
  await matchIn(id, -3)
  expect((await page()).enemies[0]!.match).toMatchObject({ daysLeft: -3 })
  await matchIn(id, 8)
  await matchIn(id, 2)
  expect((await page()).enemies[0]!.match).toMatchObject({ daysLeft: 2 })
})

it('@spec SCOUT-008.S2 SCOUT-007.S1 expects nothing more for a past team that is not loaded', async () => {
  person('Ann', 3)
  await save(enemy(['Ann'], -2))
  await loaded()
  expect((await page()).enemies[0]!.players[0]).toMatchObject({ games: 0, expected: 0, state: 'loaded' })
})

it('@spec SCOUT-007.S1 expects an end for each team, one after the other', async () => {
  person('Ann', 40)
  person('Bob', 40)
  await store(enemy(['Ann'], 2))
  let seen: Awaited<ReturnType<typeof page>> | undefined
  world.waiting = async () => {
    if (world.riot.matchRequests().length > 0) seen ??= await page()
  }
  await save(enemy(['Bob'], 9, { name: 'Later' }))
  await loaded()
  const [first, second] = seen!.enemies
  expect(first!.doneAt).toBeGreaterThan(0)
  expect(second!.doneAt).toBeGreaterThanOrEqual(first!.doneAt!)
  expect((await page()).enemies.map(({ doneAt }) => doneAt)).toEqual([null, null])
})

it('@spec SCOUT-007.S1 expects the own team to be done when the own update is', async () => {
  person('Main', 130)
  await save(own([me()]))
  let seen: { team: number | null; update: number | null } | undefined
  world.waiting = async () => {
    if (world.riot.matchRequests().length > 0) seen ??= { team: (await page()).own!.doneAt, update: (await world.sync.state()).doneAt }
  }
  await world.add('Main#EUW')
  expect(seen!.update).toBeGreaterThan(0)
  expect(seen!.team).toBe(seen!.update)
})

it('@spec SCOUT-008.S3 SCOUT-007.S2 says that new games are looked for, but not while a new team loads', async () => {
  person('Ann', 3)
  world.offline = true
  const id = await save(enemy(['Ann']))
  await loaded()
  expect((await page()).enemies[0]).toMatchObject({ loadedAt: null, renewing: false })
  world.offline = false
  world.teamLoad.start()
  await loaded()
  expect((await page()).enemies[0]).toMatchObject({ renewing: false })
  // Held up without a connection, and still to be done.
  world.offline = true
  world.pass(HOUR)
  await teams().renewTeam(id)
  await loaded()
  expect((await page()).enemies[0]).toMatchObject({ renewing: true })
})

it('@spec IMP-001.S2 IMP-001.S7 the page of a team finds the team it is of, also our own and an archived one', async () => {
  const ids = (...names: string[]) => names.map((name) => `${name}#EUW`)
  await store({ ...own(['Ann', 'Bob']), pages: { prime: '501' } })
  const players = ['Gila', 'Hugo', 'Ines', 'Jona', 'Kaya']
  await store(enemy(players, -20, { pages: { prime: '602' } }))
  const find = (number: number, name: string, riotIds: string[]) => teams().getTeamOfPage(readLeaguePages(primeTeamPage({ number, name, members: people(...riotIds) })).team!)
  expect(await find(501, 'Renamed', ids('Nobody'))).toMatchObject({ kind: 'own', pages: { prime: '501' } })
  expect(await find(602, 'Owls', ids(...players))).toMatchObject({ kind: 'enemy', name: 'Owls' })
  expect(await find(603, 'Eagles', ids('Nora', 'Olaf'))).toBeNull()
  // Two teams of a league can have the same name.
  expect(await find(604, 'Owls', ids('Nora', 'Olaf'))).toBeNull()
})
