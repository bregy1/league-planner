// When an account is looked at by itself: the rule, and the app with its clock moved. spec: ACC-008, SCOUT-008, SCOUT-051
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CLOCK_SLACK, FRESH_FOR, isLookDue, openedOn, type Opened } from '../../src/core/refresh'
import { ROLES } from '../../src/core/match'
import { RANK_EVERY } from '../../src/main/rankLook'
import { addDays, dayOf, type PlayerInput } from '../../src/core/team'
import type { FakePlayer } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

const now = new Date(2026, 11, 27, 18, 0).getTime()
const day = (days: number) => addDays(dayOf(now), days)

it('@spec ACC-008.S5 ACC-008.S7 keeps an account fresh for two hours, and one never looked at not at all', () => {
  const kept = { regularly: true, followedUntil: null }
  expect(isLookDue(now - 30 * MINUTE, kept, now)).toBe(false)
  expect(isLookDue(now - FRESH_FOR + 1, kept, now)).toBe(false)
  expect(isLookDue(now - FRESH_FOR, kept, now)).toBe(true)
  expect(isLookDue(null, kept, now)).toBe(true)
  expect(isLookDue(null, { regularly: false, followedUntil: null }, now)).toBe(false)
})

it('@spec SCOUT-051.S1 SCOUT-051.S2 SCOUT-051.S3 follows an account for three days after two days in a row', () => {
  const never: Opened = { openedOn: null, followedUntil: null }
  const once = openedOn(never, day(0))
  expect(once).toEqual({ openedOn: day(0), followedUntil: null })
  expect(openedOn(once, day(0))).toEqual(once)
  expect(openedOn(once, day(2))).toEqual({ openedOn: day(2), followedUntil: null })
  const twice = openedOn(once, day(1))
  expect(twice).toEqual({ openedOn: day(1), followedUntil: day(4) })
  expect(openedOn(twice, day(1))).toEqual(twice)
  // Opened again on one of them: the three days begin again.
  expect(openedOn(twice, day(3))).toEqual({ openedOn: day(3), followedUntil: day(6) })
  // After them it begins anew.
  expect(openedOn(twice, day(6))).toEqual({ openedOn: day(6), followedUntil: day(4) })
})

it('@spec SCOUT-051.S1 looks at a followed account once a day, and not on the fourth', () => {
  const followed = { regularly: false, followedUntil: day(3) }
  const at = (days: number) => now + days * DAY
  expect(isLookDue(now, followed, at(1))).toBe(true)
  expect(isLookDue(at(1), followed, at(1) + 3 * HOUR)).toBe(false)
  expect(isLookDue(at(2), followed, at(3))).toBe(true)
  expect(isLookDue(at(3), followed, at(4))).toBe(false)
})

let world: World
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  world.riot.requests.length = 0
})
afterEach(async () => {
  await world.close()
  expect(world.riot.overLimit).toBe(0)
})

function play(player: FakePlayer, count: number) {
  for (let i = count; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * HOUR, minutes: 14 })
}
function person(name: string, games = 0): FakePlayer {
  const player = world.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  player.mastery = { 266: 1_000 }
  play(player, games)
  return player
}
const member = (name: string, ...riotIds: string[]): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false },
  riotIds: riotIds.length > 0 ? riotIds : [`${name}#EUW`],
})
async function enemy(names: string[], days = 5, team = 'Owls'): Promise<string> {
  const id = await world.store.teams.save({ id: null, kind: 'enemy', name: team, region: 'euw1', players: names.map((name) => member(name)) }, world.now())
  await world.store.fixtures.add({ teamId: id, date: addDays(dayOf(world.now()), days), league: 'alpine', withDraft: true, fearless: true }, 'us', world.now())
  return id
}
const ownTeam = (players: PlayerInput[]) => world.store.teams.save({ id: null, kind: 'own', name: '', region: 'euw1', players }, world.now())

/** Everything that a tick or an opened page has begun. */
async function done() {
  await world.idle()
}
async function tick() {
  await world.refresh.tick()
  await done()
}
async function open(teams: string[], players: string[] = []) {
  await world.refresh.show(teams, players)
  await done()
}
const leave = () => open([])
async function load() {
  world.teamLoad.start()
  await done()
}
async function startApp() {
  await world.restart()
  await load()
}

const listed = () => world.riot.requests.filter(({ path }) => path.includes('type=ranked'))
/** Everything but the looks at the ranks between the updates, which have a test of their own. spec: ACC-019 */
const asksForGames = () => world.riot.requests.filter(({ path }) => !path.startsWith('/lol/league/'))
const named = (player: FakePlayer) => world.riot.puuid(player, KEY)
const listsOf = (player: FakePlayer) => listed().filter(({ path }) => path.includes(named(player))).length
const clear = () => (world.riot.requests.length = 0)
const accountNamed = async (name: string) => (await world.store.allAccounts()).find((each) => each.name === name)!

it('@spec ACC-008.S5 asks for nothing at a start within two hours, and the button asks at once', async () => {
  const rowan = person('Rowan', 2)
  await world.add('Rowan#EUW')
  world.pass(30 * MINUTE)
  play(rowan, 1)
  clear()
  await world.restart()
  expect(world.riot.requests).toEqual([])
  await world.update()
  expect(listsOf(rowan)).toBe(1)
  expect((await world.overview()).games).toBe(3)
})

it('@spec ACC-008.S1 ACC-008.S6 looks again two hours after the last look, while the app is open and after a sleep', async () => {
  const rowan = person('Rowan', 2)
  await world.add('Rowan#EUW')
  clear()
  world.pass(HOUR)
  await tick()
  expect(asksForGames()).toEqual([])
  play(rowan, 3)
  world.pass(HOUR)
  await tick()
  expect(listsOf(rowan)).toBe(1)
  expect((await world.overview()).games).toBe(5)
  clear()
  // The PC slept: the clock is far on, and the next tick sees it.
  world.pass(9 * HOUR)
  await tick()
  expect(listsOf(rowan)).toBe(1)
  clear()
  await tick()
  expect(world.riot.requests).toEqual([])
})

it('@spec ACC-008.S7 goes on with a load that was cut off, without asking for new games', async () => {
  const rowan = person('Rowan', 5)
  world.answered = () => {
    if (world.riot.matchRequests().length === 2) void world.sync.stop()
  }
  await world.add('Rowan#EUW')
  world.answered = undefined
  clear()
  await world.restart()
  expect(listsOf(rowan)).toBe(0)
  expect(world.riot.matchRequests().length).toBeGreaterThan(0)
  expect((await world.state()).sync).toMatchObject({ stored: 5, open: 0 })
})

it('@spec ACC-008.S8 tries again within ten minutes when there was no connection', async () => {
  const rowan = person('Rowan', 2)
  await world.add('Rowan#EUW')
  play(rowan, 1)
  world.offline = true
  await world.update()
  world.offline = false
  clear()
  world.pass(MINUTE)
  await tick()
  expect(world.riot.requests).toEqual([])
  world.pass(8 * MINUTE)
  await tick()
  expect(listsOf(rowan)).toBe(1)
  expect((await world.overview()).games).toBe(3)
})

it('@spec ACC-008.S3 the button asks for new games also while the app is loading by itself', async () => {
  const rowan = person('Rowan', 5)
  world.answered = () => {
    if (world.riot.matchRequests().length === 2) void world.sync.stop()
  }
  await world.add('Rowan#EUW')
  play(rowan, 1)
  clear()
  let pressed = false
  world.answered = () => {
    if (pressed || world.riot.matchRequests().length === 0) return
    pressed = true
    void world.service.update()
  }
  await world.restart()
  expect(listsOf(rowan)).toBe(1)
  expect((await world.overview()).games).toBe(6)
})

it('@spec SCOUT-008.S5 looks at the own team every two hours, after the own accounts', async () => {
  const rowan = person('Rowan', 1)
  const ash = person('Ash', 1)
  await world.add('Rowan#EUW')
  await ownTeam([member('Ash')])
  await load()
  clear()
  world.pass(HOUR)
  await tick()
  expect(asksForGames()).toEqual([])
  world.pass(HOUR)
  await tick()
  expect(listed().map(({ path }) => (path.includes(named(rowan)) ? 'Rowan' : 'Ash'))).toEqual(['Rowan', 'Ash'])
  expect(ash).toBeDefined()
})

it('@spec SCOUT-008.S1 SCOUT-008.S6 SCOUT-008.S7 loads the new games of an enemy when the team is opened, and again two hours later while it is open', async () => {
  const ash = person('Ash', 2)
  const birch = person('Birch', 2)
  const id = await enemy(['Ash', 'Birch'], 3)
  await load()
  world.pass(DAY)
  play(ash, 1)
  clear()
  // Nobody looks at it: nothing is asked, also over days and at a start.
  await tick()
  await startApp()
  expect(world.riot.requests).toEqual([])
  await open([id])
  expect([listsOf(ash), listsOf(birch)]).toEqual([1, 1])
  expect(world.riot.matchRequests()).toHaveLength(1)
  clear()
  world.pass(HOUR)
  await open([id])
  await tick()
  expect(world.riot.requests).toEqual([])
  world.pass(HOUR)
  await tick()
  expect([listsOf(ash), listsOf(birch)]).toEqual([1, 1])
  expect((await world.store.teams.list())[0]!.lookedAt).toBeGreaterThan(world.now() - MINUTE)
  await leave()
  clear()
  world.pass(3 * HOUR)
  await tick()
  expect(world.riot.requests).toEqual([])
})

it('@spec SCOUT-008.S2 loads a team whose match has passed when it is opened, and not while nobody does', async () => {
  const ash = person('Ash', 2)
  const id = await enemy(['Ash'], -20)
  await load()
  await tick()
  expect(world.riot.requests).toEqual([])
  await open([id])
  expect(listsOf(ash)).toBe(1)
  expect(world.riot.matchRequests()).toHaveLength(2)
})

it('@spec SCOUT-008.S2 goes on after a restart with a past team that was cut off while it was open', async () => {
  person('Ash', 5)
  const id = await enemy(['Ash'], -20)
  world.answered = () => {
    if (world.riot.matchRequests().length === 2) void world.teamLoad.stop()
  }
  await open([id])
  world.answered = undefined
  clear()
  await startApp()
  expect(listed()).toEqual([])
  expect((await world.store.games([(await accountNamed('Ash')).id]))).toHaveLength(5)
})

it('@spec SCOUT-008.S1 counts the players of an opened profile, and nobody else', async () => {
  const ash = person('Ash', 2)
  const birch = person('Birch', 2)
  await enemy(['Ash', 'Birch'])
  await load()
  world.pass(DAY)
  clear()
  const [team] = await world.store.teams.list()
  await open([], [team!.players[0]!.id])
  expect([listsOf(ash), listsOf(birch)]).toEqual([1, 0])
})

it('@spec SCOUT-008.S1 reading the list of teams opens nobody', async () => {
  person('Ash', 2)
  await enemy(['Ash'])
  await load()
  await world.teamLoad.state()
  await world.store.teams.list()
  expect(await accountNamed('Ash')).toMatchObject({ openedOn: null, followedUntil: null })
})

it('@spec SCOUT-051.S1 SCOUT-051.S2 refreshes once on each of three days after two days in a row, not on the fourth', async () => {
  const ash = person('Ash', 1)
  const id = await enemy(['Ash'], 20)
  await load()
  for (let i = 0; i < 2; i++) {
    world.pass(DAY)
    await open([id])
    await leave()
  }
  const lists: number[] = []
  const days = async (count: number) => {
    for (let i = 0; i < count; i++) {
      world.pass(DAY)
      clear()
      await tick()
      world.pass(5 * HOUR)
      await tick()
      world.pass(-5 * HOUR)
      lists.push(listsOf(ash))
    }
  }
  await days(2)
  // Opened again on one of them: three more from then.
  await open([id])
  await leave()
  await days(4)
  expect(lists).toEqual([1, 1, 1, 1, 1, 0])
})

it('@spec SCOUT-051.S3 SCOUT-051.S4 leaves an account opened on one day alone, and keeps the own team by two hours', async () => {
  const ash = person('Ash', 1)
  const birch = person('Birch', 1)
  await ownTeam([member('Birch')])
  const id = await enemy(['Ash'], 20)
  await load()
  await open([id])
  await leave()
  for (let i = 0; i < 2; i++) {
    world.pass(DAY)
    clear()
    await tick()
    expect([listsOf(ash), listsOf(birch)]).toEqual([0, 1])
  }
  expect(await accountNamed('Birch')).toMatchObject({ followedUntil: null })
})

it('@spec SCOUT-051.S1 counts the three days by the calendar, also while the app is closed', async () => {
  const ash = person('Ash', 1)
  const id = await enemy(['Ash'], 20)
  await load()
  for (let i = 0; i < 2; i++) {
    world.pass(DAY)
    await open([id])
    await leave()
  }
  // Closed on the first two of the three days.
  world.pass(3 * DAY)
  clear()
  await startApp()
  await tick()
  expect(listsOf(ash)).toBe(1)
  world.pass(DAY)
  clear()
  await startApp()
  await tick()
  expect(listsOf(ash)).toBe(0)
})

it('@spec ACC-008.S6 takes a look from the future as due, and one a few minutes ahead not', () => {
  const kept = { regularly: true, followedUntil: null }
  expect(isLookDue(now + CLOCK_SLACK, kept, now)).toBe(false)
  expect(isLookDue(now + CLOCK_SLACK + 1, kept, now)).toBe(true)
  expect(isLookDue(now + DAY, { regularly: false, followedUntil: day(3) }, now)).toBe(true)
  expect(isLookDue(now + DAY, { regularly: false, followedUntil: null }, now)).toBe(false)
})

it('@spec ACC-008.S6 SCOUT-008.S5 goes on refreshing after the clock was set back', async () => {
  const rowan = person('Rowan', 1)
  const ash = person('Ash', 1)
  await world.add('Rowan#EUW')
  await ownTeam([member('Ash')])
  await load()
  clear()
  world.pass(-9 * HOUR)
  await tick()
  expect([listsOf(rowan), listsOf(ash)]).toEqual([1, 1])
})

it.each([
  ['own account', false],
  ['team', true],
])('@spec ACC-008.S8 forgets a pause that lies too far ahead after the clock was set back (%s)', async (_, isTeam) => {
  const rowan = person('Rowan', 1)
  if (isTeam) await ownTeam([member('Rowan')])
  else await world.add('Rowan#EUW')
  await load()
  world.pass(3 * HOUR)
  world.offline = true
  await tick()
  world.offline = false
  clear()
  world.pass(-9 * HOUR)
  await tick()
  expect(listsOf(rowan)).toBe(1)
})

it('@spec ACC-008.S2 takes the other own accounts along that were looked at more than an hour ago', async () => {
  const rowan = person('Rowan', 1)
  const ash = person('Ash', 1)
  const birch = person('Birch', 1)
  await world.add('Rowan#EUW')
  world.pass(30 * MINUTE)
  await world.add('Ash#EUW')
  world.pass(40 * MINUTE)
  await world.add('Birch#EUW')
  clear()
  // Rowan is two hours old, Ash 90 minutes, Birch 50 minutes.
  world.pass(50 * MINUTE)
  await tick()
  expect([listsOf(rowan), listsOf(ash), listsOf(birch)]).toEqual([1, 1, 0])
})

it('@spec ACC-008.S3 ACC-008.S5 the button during an update does not make the next one look again', async () => {
  const rowan = person('Rowan', 3)
  person('Ash', 3)
  await world.add('Rowan#EUW', 'Ash#EUW')
  play(rowan, 1)
  world.pass(2 * HOUR)
  let pressed = false
  world.answered = () => {
    if (pressed || world.riot.matchRequests().length === 0 || listed().length < 2) return
    pressed = true
    void world.service.update()
  }
  clear()
  world.sync.start()
  await done()
  world.answered = undefined
  expect(pressed).toBe(true)
  clear()
  world.sync.start()
  await done()
  expect(listed()).toEqual([])
})

const fails = (status: number) => () => (world.riot.fault = (host, path) => (path.includes('/lol/match/v5/matches/by-puuid') ? { status } : undefined))

it.each([
  ['own account', false],
  ['team', true],
])('@spec ACC-008.S8 tries a server error again once after five minutes, then after two hours (%s)', async (_, isTeam) => {
  person('Rowan', 1)
  if (isTeam) await ownTeam([member('Rowan')])
  else await world.add('Rowan#EUW')
  await load()
  world.pass(3 * HOUR)
  fails(500)()
  clear()
  await tick()
  const once = listed().length
  expect(once).toBeGreaterThan(0)
  world.pass(6 * MINUTE)
  await tick()
  expect(listed().length).toBe(2 * once)
  world.pass(6 * MINUTE)
  await tick()
  world.pass(HOUR)
  await tick()
  expect(listed().length).toBe(2 * once)
  world.pass(HOUR)
  await tick()
  expect(listed().length).toBe(3 * once)
  world.pass(6 * MINUTE)
  await tick()
  expect(listed().length).toBe(3 * once)
})

it('@spec ACC-008.S8 waits two hours after a second server error also with more accounts than one run asks', async () => {
  const names = ['Me1', 'Me2', 'Me3', 'Me4', 'Me5', 'Me6']
  for (const name of names) person(name, 1)
  await world.add(...names.map((name) => `${name}#EUW`))
  world.pass(3 * HOUR)
  fails(500)()
  clear()
  await tick()
  world.pass(6 * MINUTE)
  await tick()
  const both = listed().length
  for (let i = 0; i < 30; i++) {
    world.pass(MINUTE)
    await tick()
  }
  expect(listed().length).toBe(both)
})

it.each([
  ['own account', false],
  ['team', true],
])('@spec ACC-008.S8 pauses half an hour after an error that is not from Riot (%s)', async (_, isTeam) => {
  const rowan = person('Rowan', 1)
  if (isTeam) await ownTeam([member('Rowan')])
  else await world.add('Rowan#EUW')
  await load()
  world.pass(3 * HOUR)
  play(rowan, 1)
  const full = vi.spyOn(world.store, 'addJobs').mockRejectedValue(new Error('database or disk is full'))
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  clear()
  await tick()
  expect(listsOf(rowan)).toBe(1)
  for (let i = 0; i < 25; i++) {
    world.pass(MINUTE)
    await tick()
  }
  expect(listsOf(rowan)).toBe(1)
  full.mockRestore()
  world.pass(6 * MINUTE)
  await tick()
  expect(listsOf(rowan)).toBe(2)
  logged.mockRestore()
})

it('@spec SCOUT-008.S1 opening a page does not stop a running load, and the page gets its turn', async () => {
  const ash = person('Ash', 1)
  person('Birch', 5)
  const cedar = person('Cedar', 1)
  await enemy(['Cedar'], -20, 'Hawks')
  await enemy(['Ash', 'Birch'])
  const hawks = (await world.store.teams.list()).find(({ name }) => name === 'Hawks')!.id
  world.riot.fault = (_, path) => (path.includes(named(ash)) && path.includes('type=ranked') ? { status: 500 } : undefined)
  let opened: Promise<void> | undefined
  world.answered = () => {
    if (world.riot.matchRequests().length === 1) opened ??= world.refresh.show([hawks], [])
  }
  await load()
  await opened
  await done()
  world.answered = undefined
  expect([listsOf(ash), listsOf(cedar)]).toEqual([1, 1])
})

it('@spec SCOUT-008.S5 a run does not start again and again for an account that is in two teams', async () => {
  const ash = person('Ash', 1)
  person('Birch', 1)
  await enemy(['Birch'], -20, 'Hawks')
  await enemy(['Ash'])
  const hawks = (await world.store.teams.list()).find(({ name }) => name === 'Hawks')!
  await load()
  // The whole season was asked for a past team that still has matches to load, and Ash is in it as well.
  await world.store.teams.renew(hawks.id, world.now(), true)
  await world.store.teams.looked(hawks.id, world.now())
  await world.store.addJobs((await accountNamed('Birch')).id, ['EUW1_9999999'], world.now())
  await world.store.teams.save(
    { id: hawks.id, kind: 'enemy', name: 'Hawks', region: 'euw1', players: [{ ...member('Birch'), id: hawks.players[0]!.id }, member('Ash')] },
    world.now(),
  )
  expect(await world.teamLoad.wantsRun()).toBe(true)
  clear()
  await load()
  expect(listsOf(ash)).toBeGreaterThan(0)
  expect(await world.teamLoad.wantsRun()).toBe(false)
})

it('@spec SCOUT-008.S1 opening a page leaves the time an account was changed as it was', async () => {
  person('Ash', 1)
  const id = await enemy(['Ash'])
  await load()
  const before = await accountNamed('Ash')
  world.pass(HOUR)
  await open([id])
  const after = await accountNamed('Ash')
  expect(after.openedOn).toBe(day(0))
  expect(after.updatedAt).toBe(before.updatedAt)
})

it('@spec SCOUT-051.S1 counts a page that stays open over midnight for the new day too', async () => {
  person('Ash', 1)
  const id = await enemy(['Ash'], 20)
  await load()
  world.pass(5.5 * HOUR)
  await open([id])
  world.pass(HOUR)
  await tick()
  expect(await accountNamed('Ash')).toMatchObject({ openedOn: day(1), followedUntil: day(4) })
})

it('@spec SET-028.S1 shows no sign for a tick and a start with nothing due', async () => {
  person('Rowan', 2)
  person('Ash', 2)
  await world.add('Rowan#EUW')
  await ownTeam([member('Ash')])
  await load()
  world.pass(HOUR)
  const signs: unknown[] = []
  const watch = () => {
    if (world.sync.isFetching() || world.sync.isLoadingGold() || world.teamLoad.fetching()) signs.push(true)
  }
  world.changed.mockImplementation(watch)
  clear()
  await tick()
  await startApp()
  world.sync.start()
  await done()
  watch()
  expect(asksForGames()).toEqual([])
  expect(signs).toEqual([])
  expect((await world.state()).sync).toMatchObject({ running: false, open: 0 })
  world.changed.mockReset()
})

/** The count for the report: an evening of five hours with the app open. */
it('@spec ACC-011.S4 SCOUT-008.S4 asks little in an evening with the app open', async () => {
  const own = ['Me1', 'Me2', 'Me3', 'Me4']
  for (const name of [...own, 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'E1', 'E2', 'E3', 'E4', 'E5']) person(name, 1)
  await world.add(...own.map((name) => `${name}#EUW`))
  const roles = (players: PlayerInput[]) => players.map((player, i) => ({ ...player, role: ROLES[i]! }))
  await ownTeam(roles([member('a', 'T1#EUW', 'T2#EUW'), member('b', 'T3#EUW', 'T4#EUW'), member('c', 'T5#EUW', 'T6#EUW'), member('d', 'T7#EUW'), member('e', 'T8#EUW')]))
  const id = await enemy(['E1', 'E2', 'E3', 'E4', 'E5'])
  await load()
  // The evening begins a day later, with everything loaded before.
  world.pass(DAY)
  clear()
  await startApp()
  for (let minute = 1; minute <= 5 * 60; minute++) {
    world.pass(MINUTE)
    if (minute === 30 || minute === 4 * 60) await open([id])
    if (minute === 60 || minute === 4 * 60 + 30) await leave()
    await tick()
  }
  const kinds: Record<string, number> = {}
  for (const { path } of world.riot.requests) {
    const kind = path.startsWith('/riot/') ? 'name' : path.startsWith('/lol/league/') ? 'rank' : path.startsWith('/lol/champion-mastery/') ? 'mastery' : path.includes('type=ranked') ? 'list' : path.includes('type=tourney') ? 'tournaments' : path
    kinds[kind] = (kinds[kind] ?? 0) + 1
  }
  console.log('requests of an evening', world.riot.requests.length, kinds)
  // Every 15 minutes one question for each own account that plays, and the three updates among them. spec: ACC-019
  const rounds = (5 * 60) / (RANK_EVERY / MINUTE) + 1
  expect(kinds).toEqual({ list: 3 * 4 + 3 * 8 + 2 * 5, rank: rounds * 4, mastery: 3 * 4, tournaments: 4 + 8 + 5, name: 4 })
}, 60_000)
