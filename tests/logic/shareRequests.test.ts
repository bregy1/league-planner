// Who loads what: apps without a Riot key ask, and those with one answer. spec: TEAM-005, TEAM-006
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import type { PlayerInput } from '../../src/core/team'
import { SharedError } from '../../src/data/shared/sql'
import type { FakePlayer } from '../fakeRiot'
import { createNeon, type Neon } from '../sharedNeon'
import { together } from './together'
import { createWorld, HOUR, KEY, MINUTE, OTHER_KEY, type World } from './world'

let neon: Neon
/** Has a Riot key. */
let loader: World
/** Has none. */
let friend: World
let third: World
beforeAll(async () => {
  neon = await createNeon()
})
afterAll(() => neon.close())
beforeEach(async () => {
  await neon.reset()
  loader = createWorld({ withTeams: true })
  friend = createWorld({ withTeams: true, sameAs: loader })
  third = createWorld({ withTeams: true, sameAs: loader })
  const worlds = [loader, friend, third]
  for (const world of worlds) world.connect = neon.connect
  await loader.service.submitKey(KEY)
  await setUp('Myself', 'Pico', 'Wren')
  return async () => {
    await Promise.all(worlds.map((world) => world.close()))
    expect(loader.riot.overLimit).toBe(0)
  }
})
const { setUp, join, exchange, pass, count } = together(() => neon, () => loader)

interface Row {
  name: string
  whole: boolean
  courses: boolean
  open: boolean
  by: string | null
}
const requests = () =>
  neon.owner<Row>(
    `select a.name, r.whole, r.courses, r.done_at is null as open, (select p.name from ltp.member p where p.login = r.taken_by and r.taken_until > now()) as by
     from ltp.request r join ltp.account a on a.id = r.account_id order by a.name`,
  )
const openOnes = async () => (await requests()).filter(({ open }) => open).map(({ name }) => name)

/** Ranked games with a course, one every hour, the newest an hour ago. */
const play = (players: FakePlayer[], count: number): string[] =>
  Array.from({ length: count }, (_, i) => loader.riot.play(players, { startedAt: loader.now() - (count - i) * HOUR + 7 * MINUTE, minutes: 30, win: i % 3 > 0 }))
const member = (name: string): PlayerInput => ({ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] })
const enemy = (world: World, ...names: string[]) =>
  world.store.teams.save({ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players: names.map(member) }, world.now())
const gamesOf = async (world: World, name: string) => {
  const account = (await world.store.allAccounts()).find((each) => each.name === name)
  return account ? (await world.store.storedMatches([account.id])).get(account.id) : undefined
}

/** A friend whose own account is complete, and whose key has ended since. */
async function friendWithoutKey(games = 20): Promise<FakePlayer> {
  const player = loader.riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  play([player], games)
  await join(friend, 'Pico')
  await friend.service.submitKey(OTHER_KEY)
  await friend.add('Rowan#EUW')
  await exchange(friend)
  loader.riot.keys.delete(OTHER_KEY)
  await pass(3 * HOUR)
  await friend.update()
  await exchange(friend)
  expect(friend.riotClient.canAsk()).toBe(false)
  return player
}

it('@spec TEAM-005.S1 TEAM-005.S5 TEAM-006.S1 what is due is asked for without a click, and somebody with a key loads it without a question', async () => {
  const player = await friendWithoutKey()
  const fresh = play([player], 2)
  await exchange(friend)
  expect(await requests()).toEqual([{ name: 'Rowan', whole: false, courses: true, open: true, by: null }])
  expect(friend.requests.ownWaitsSince()).toBeGreaterThan(friend.now() - MINUTE)

  await pass(20 * MINUTE)
  await exchange(friend)
  expect(friend.now() - friend.requests.ownWaitsSince()!).toBeGreaterThanOrEqual(20 * MINUTE)

  await join(loader, 'Myself')
  expect(loader.requests.page()).toMatchObject({ question: [], later: 0 })
  await exchange(loader)
  expect(loader.riot.matchRequests().filter((id) => fresh.includes(id)).sort()).toEqual([...fresh].sort())
  expect(await openOnes()).toEqual([])
  // It is on no page of this app.
  expect((await loader.state()).accounts).toEqual([])
  expect(await loader.store.teams.list()).toEqual([])

  await exchange(friend)
  expect(await gamesOf(friend, 'Rowan')).toBe(22)
  expect((await friend.state()).sync.gold).toBeNull()
  expect(friend.requests.ownWaitsSince()).toBeNull()
})

it('@spec TEAM-005.S2 what somebody has looked at within two hours is taken, and nothing is asked for', async () => {
  const player = loader.riot.player('Rowan')
  play([player], 5)
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await exchange(loader)
  await pass(HOUR)
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await exchange(friend)
  expect(await gamesOf(friend, 'Rowan')).toBe(5)
  expect(await count('request')).toBe(0)
})

it('@spec TEAM-005.S3 whoever asks, there is one request', async () => {
  const player = await friendWithoutKey()
  play([player], 1)
  await exchange(friend)
  await pass(30 * MINUTE)
  await join(third, 'Wren')
  await third.service.addAccount('Rowan#EUW', 'euw1')
  await exchange(third)
  expect(await openOnes()).toEqual(['Rowan'])
  expect(await count('request')).toBe(1)
  // It waits since the first one asked.
  expect(third.now() - third.requests.ownWaitsSince()!).toBeGreaterThanOrEqual(30 * MINUTE)
})

it('@spec TEAM-004.S6 TEAM-007.S7 somebody in a team who has another name since is still one account for everybody', async () => {
  const player = loader.riot.player('Rowan')
  play([player], 3)
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await join(friend, 'Pico')
  await enemy(friend, 'Rowan')
  await exchange(friend)
  await exchange(loader)
  await exchange(friend)
  const [before] = await friend.store.allAccounts()
  const accounts = async (world: World) => (await world.store.teams.list())[0]!.players.map(({ accounts }) => accounts.map(({ name }) => name))
  expect(await accounts(friend)).toEqual([['Rowan']])

  player.name = 'Wanderer'
  await pass(26 * HOUR)
  play([player], 1)
  // Only an own account is asked for its name again.
  await loader.update()
  expect(await accounts(loader)).toEqual([['Wanderer']])
  await exchange(loader)
  await exchange(friend)
  await exchange(loader)
  for (const world of [loader, friend]) {
    expect(await accounts(world)).toEqual([['Wanderer']])
    expect((await world.store.allAccounts()).map(({ name }) => name)).toEqual(['Wanderer'])
  }
  // The same row, so nothing was loaded again.
  expect((await friend.store.allAccounts())[0]!.id).toBe(before!.id)
  expect(await gamesOf(friend, 'Wanderer')).toBe(4)
  expect(await count('account')).toBe(1)
})

it('@spec TEAM-004.S6 TEAM-007.S7 a new name arrives before the team that says it, also when the exchange breaks off in between', async () => {
  const player = loader.riot.player('Rowan')
  play([player], 3)
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await join(friend, 'Pico')
  await enemy(friend, 'Rowan')
  await exchange(friend)
  await exchange(loader)
  await exchange(friend)
  const [before] = await friend.store.allAccounts()

  player.name = 'Wanderer'
  await pass(26 * HOUR)
  play([player], 1)
  // Nothing of the newest look gets through, but what was entered does.
  neon.asking = (_login, text) => {
    if (/update ltp\.account set level|insert into ltp\.match_part/i.test(text)) throw new SharedError(null)
  }
  await loader.update()
  await exchange(loader)
  expect(loader.sharing.sharing()).toMatchObject({ problem: 'offline' })
  expect(JSON.stringify(await neon.owner(`select value from ltp.entry where kind = 'player'`))).toContain('Wanderer')
  await exchange(friend)
  expect((await friend.store.allAccounts()).map(({ id, name }) => ({ id, name }))).toEqual([{ id: before!.id, name: 'Wanderer' }])
  neon.asking = undefined
  await exchange(loader)
  await exchange(friend)
  expect(await gamesOf(friend, 'Wanderer')).toBe(4)
  expect(await count('account')).toBe(1)
})

it('@spec TEAM-005.S4 "Update" without a key takes what is there, and asks for the rest', async () => {
  const player = await friendWithoutKey()
  await exchange(friend)
  await pass(5 * MINUTE)
  await join(loader, 'Myself')
  await exchange(loader)
  await exchange(friend)
  expect(await openOnes()).toEqual([])

  await pass(30 * MINUTE)
  play([player], 1)
  await exchange(friend)
  expect(await openOnes()).toEqual([])
  friend.requests.update()
  await exchange(friend)
  expect(await openOnes()).toEqual(['Rowan'])
  await pass(5 * MINUTE)
  await exchange(loader)
  await exchange(friend)
  expect(await gamesOf(friend, 'Rowan')).toBe(21)
  expect(await openOnes()).toEqual([])
})

/** Of somebody without a key whom nobody has loaded yet: the whole season, and the course of every match. */
async function newFriend(games = 30, player = loader.riot.player('Rowan')): Promise<string[]> {
  const played = play([player], games)
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await exchange(friend)
  await pass(5 * MINUTE)
  return played
}

it('@spec TEAM-006.S2 TEAM-006.S6 before a big load the app asks, and after "Later" not again before the next start', async () => {
  const played = await newFriend()
  expect(await requests()).toMatchObject([{ name: 'Rowan', whole: true, courses: true, open: true }])
  await join(loader, 'Myself')
  const { question, duration } = loader.requests.page()
  expect(question).toEqual([{ id: expect.any(String), name: 'Rowan#EUW', duration: expect.any(Number) }])
  expect(question[0]!.duration).toBe(duration)
  expect(duration).toBeGreaterThan(5 * MINUTE)
  expect(loader.riot.matchRequests()).toEqual([])
  expect(await requests()).toMatchObject([{ by: null }])

  await loader.requests.answer({ do: 'later' })
  await loader.idle()
  expect(loader.requests.page()).toMatchObject({ question: [], later: 1 })
  await exchange(loader)
  expect(loader.requests.page()).toMatchObject({ question: [], later: 1 })
  // The button in the status bar.
  await loader.requests.answer({ do: 'ask' })
  await loader.idle()
  expect(loader.requests.page()).toMatchObject({ question: [{ name: 'Rowan#EUW' }], later: 0 })
  await loader.requests.answer({ do: 'later' })
  await loader.restart()
  await exchange(loader)
  expect(loader.requests.page()).toMatchObject({ question: [{ name: 'Rowan#EUW' }], later: 0 })
  expect(loader.riot.matchRequests()).toEqual([])

  await loader.requests.answer({ do: 'load', ids: [question[0]!.id] })
  await loader.idle()
  await exchange(loader)
  expect(loader.riot.matchRequests().sort()).toEqual([...played].sort())
  expect(loader.riot.courseRequests().sort()).toEqual([...played].sort())
  expect(loader.requests.page()).toEqual({ question: [], duration: 0, later: 0, loading: 0 })
  expect(await openOnes()).toEqual([])
  await exchange(friend)
  expect(await gamesOf(friend, 'Rowan')).toBe(30)
})

it('@spec TEAM-006.S2 TEAM-006.S7 of a player of our team comes what the team needs, and before every match of the season the app asks', async () => {
  const player = loader.riot.player('Rowan')
  const played = await newFriend(30, player)
  await loader.store.teams.save({ id: null, kind: 'own', name: 'Alpenfalken', region: 'euw1', players: [{ ...member('Me'), me: true, riotIds: [] }, member('Rowan')] }, loader.now())
  await join(loader, 'Myself')
  await exchange(loader)
  expect(loader.riot.matchRequests().sort()).toEqual([...played].sort())
  expect(loader.riot.courseRequests()).toEqual([])
  const { question } = loader.requests.page()
  expect(question).toMatchObject([{ name: 'Rowan#EUW' }])
  await exchange(friend)
  expect(await gamesOf(friend, 'Rowan')).toBe(30)
  expect(await openOnes()).toEqual(['Rowan'])

  // The question stays, also after a restart, and the team is kept up to date meanwhile.
  await loader.requests.answer({ do: 'later' })
  await loader.restart()
  await pass(3 * HOUR)
  const fresh = play([player], 1)
  await exchange(loader)
  await exchange(loader)
  expect(loader.riot.matchRequests()).toEqual(expect.arrayContaining(fresh))
  expect(loader.riot.courseRequests()).toEqual([])
  expect(loader.requests.page().question).toMatchObject([{ name: 'Rowan#EUW' }])
  await pass(5 * MINUTE)
  await loader.requests.answer({ do: 'load', ids: [question[0]!.id] })
  await loader.idle()
  await exchange(loader)
  expect(loader.riot.courseRequests()).toHaveLength(31)
  expect(loader.riot.matchRequests()).toHaveLength(31)
  expect(await openOnes()).toEqual([])
})

it('@spec TEAM-006.S2 a selection is loaded, and the rest waits', async () => {
  play([loader.riot.player('Rowan'), loader.riot.player('Ash')], 20)
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await friend.service.addAccount('Ash#EUW', 'euw1')
  await exchange(friend)
  await pass(5 * MINUTE)
  await join(loader, 'Myself')
  const { question } = loader.requests.page()
  expect(question.map(({ name }) => name).sort()).toEqual(['Ash#EUW', 'Rowan#EUW'])
  await loader.requests.answer({ do: 'load', ids: question.filter(({ name }) => name === 'Ash#EUW').map(({ id }) => id) })
  await loader.idle()
  await exchange(loader)
  expect(await openOnes()).toEqual(['Rowan'])
  expect(loader.requests.page()).toMatchObject({ question: [], later: 1, loading: 0 })
})

it('@spec TEAM-006.S3 two apps with a key load every account once', async () => {
  const third_key = 'RGAPI-good-3333'
  loader.riot.keys.add(third_key)
  const player = await friendWithoutKey()
  const fresh = play([player], 6)
  await exchange(friend)
  await pass(5 * MINUTE)
  await third.service.submitKey(third_key)
  await join(loader, 'Myself')
  await join(third, 'Wren')
  await Promise.all([exchange(loader), exchange(third)])
  const asked = loader.riot.matchRequests().filter((id) => fresh.includes(id))
  expect(asked.sort()).toEqual([...fresh].sort())
  expect(await openOnes()).toEqual([])
})

it('@spec TEAM-006.S3 an enemy team that is in two apps with a key is loaded by one of them', async () => {
  const names = ['Ash', 'Birch', 'Cedar']
  const played = play(names.map((name) => loader.riot.player(name)), 8)
  await third.service.submitKey(OTHER_KEY)
  await join(loader, 'Myself')
  await join(third, 'Wren')
  for (const world of [loader, third]) await enemy(world, ...names)
  for (const world of [loader, third]) world.teamLoad.start()
  await Promise.all([loader.idle(), third.idle()])
  for (const world of [loader, third, loader, third]) await exchange(world)
  expect(loader.riot.matchRequests().sort()).toEqual([...played].sort())
  for (const world of [loader, third]) for (const name of names) expect(await gamesOf(world, name)).toBe(8)
})

it('@spec TEAM-006.S4 it can be stopped, and goes on where it was', async () => {
  const played = await newFriend()
  await join(loader, 'Myself')
  const [asked] = loader.requests.page().question
  loader.answered = () => {
    if (loader.riot.matchRequests().length < 10) return
    loader.answered = undefined
    expect(loader.requests.page()).toMatchObject({ loading: 1 })
    void loader.requests.answer({ do: 'stop' })
  }
  await loader.requests.answer({ do: 'load', ids: [asked!.id] })
  await loader.idle()
  await exchange(loader)
  const before = loader.riot.matchRequests()
  expect(before.length).toBeLessThan(15)
  expect(loader.requests.page()).toMatchObject({ question: [], later: 1, loading: 0 })
  expect(await requests()).toMatchObject([{ open: true, by: null }])

  await loader.requests.answer({ do: 'ask' })
  await loader.idle()
  await loader.requests.answer({ do: 'load', ids: [asked!.id] })
  await loader.idle()
  expect(loader.riot.matchRequests().sort()).toEqual([...played].sort())
})

it('@spec TEAM-006.S4 after a restart it goes on by itself', async () => {
  const played = await newFriend()
  await join(loader, 'Myself')
  const ids = loader.requests.page().question.map(({ id }) => id)
  let closing: Promise<void> | undefined
  loader.answered = () => {
    if (loader.riot.matchRequests().length < 10) return
    loader.answered = undefined
    closing = loader.restart()
  }
  await loader.requests.answer({ do: 'load', ids })
  while (!closing) await new Promise((done) => setTimeout(done, 1))
  await closing
  await exchange(loader)
  expect(loader.requests.page().question).toEqual([])
  // At most the one that was under way.
  expect(loader.riot.matchRequests().length).toBeLessThanOrEqual(played.length + 1)
  expect(new Set(loader.riot.matchRequests())).toEqual(new Set(played))
  expect(await openOnes()).toEqual([])
})

it('@spec TEAM-006.S5 with an ended key the requests wait for the next app that has one', async () => {
  const played = await newFriend()
  await join(loader, 'Myself')
  const ids = loader.requests.page().question.map(({ id }) => id)
  loader.answered = () => {
    if (loader.riot.matchRequests().length >= 10) loader.riot.keys.delete(KEY)
  }
  await loader.requests.answer({ do: 'load', ids })
  await loader.idle()
  await exchange(loader)
  expect(loader.riotClient.canAsk()).toBe(false)
  expect(await requests()).toMatchObject([{ open: true, by: null }])
  expect(loader.requests.page()).toEqual({ question: [], duration: 0, later: 0, loading: 0 })

  await third.service.submitKey(OTHER_KEY)
  await join(third, 'Wren')
  await third.requests.answer({ do: 'load', ids })
  await third.idle()
  await exchange(third)
  expect(await openOnes()).toEqual([])
  // What the first one had loaded is not asked for again.
  expect(loader.riot.matchRequests().filter((id, i, all) => all.indexOf(id) !== i).length).toBeLessThanOrEqual(1)
  await exchange(friend)
  expect(await gamesOf(friend, 'Rowan')).toBe(played.length)
})

it('@spec TEAM-005.S1 TEAM-005.S5 TEAM-006.S2 TEAM-007.S7 a team that somebody enters without a key is asked for, and stands at the others with its games', async () => {
  const names = ['Ash', 'Birch', 'Cedar']
  play(names.map((name) => loader.riot.player(name)), 30)
  await join(friend, 'Pico')
  const teamId = await enemy(friend, ...names)
  friend.teamLoad.start()
  await friend.idle()
  await exchange(friend)
  expect(await requests()).toEqual(names.map((name) => ({ name, whole: false, courses: false, open: true, by: null })))
  const { waiting, accounts } = await friend.teamLoad.state()
  expect(waiting).toBe('others')
  for (const { since } of accounts.values()) expect(since).toBeGreaterThan(friend.now() - MINUTE)

  await pass(5 * MINUTE)
  await join(loader, 'Myself')
  const { question } = loader.requests.page()
  expect(question).toHaveLength(3)
  await loader.requests.answer({ do: 'load', ids: question.map(({ id }) => id) })
  await loader.idle()
  await exchange(loader)
  expect(await openOnes()).toEqual([])
  expect(loader.riot.matchRequests()).toHaveLength(30)
  // Nobody needs their courses.
  expect(loader.riot.courseRequests()).toEqual([])
  const [shared] = await loader.store.teams.list()
  expect(shared).toMatchObject({ id: teamId, kind: 'enemy' })
  expect(shared!.players.map(({ name }) => name)).toEqual(names)
  await exchange(friend)
  for (const name of names) expect(await gamesOf(friend, name)).toBe(30)
  expect(await friend.teamLoad.state()).toMatchObject({ waiting: null })

  // A later wish for a team that is deleted again is taken back.
  await pass(3 * HOUR)
  await friend.store.teams.renew(teamId, friend.now())
  await exchange(friend)
  expect(await openOnes()).toEqual(names)
  await friend.store.teams.remove(teamId, friend.now())
  await exchange(friend)
  expect(await openOnes()).toEqual([])
})

it('@spec TEAM-006.S1 what was loaded for somebody else is forgotten after two weeks', async () => {
  const player = await friendWithoutKey()
  play([player], 1)
  await exchange(friend)
  await pass(5 * MINUTE)
  await join(loader, 'Myself')
  expect(await gamesOf(loader, 'Rowan')).toBe(21)
  await pass(13 * 24 * HOUR)
  await loader.restart()
  await exchange(loader)
  expect(await gamesOf(loader, 'Rowan')).toBe(21)
  await pass(2 * 24 * HOUR)
  await loader.restart()
  await exchange(loader)
  expect(await gamesOf(loader, 'Rowan')).toBeUndefined()
})
