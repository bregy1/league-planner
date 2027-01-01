import { beforeEach, expect, it } from 'vitest'
import { FRESH_FOR } from '../../src/core/refresh'
import { createLimiter } from '../../src/sources/limiter'
import { TOURNAMENT, type FakePlayer } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, MINUTE, OTHER_KEY, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  world.riot.requests.length = 0
  return () => world.close()
})

/** Ranked games, one every hour, the newest one an hour ago. */
/** They end before 15 minutes, so that only matches are loaded; for their gold there is another file. */
function play(player: FakePlayer, count: number, offset = 0) {
  for (let i = count; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * HOUR + offset, minutes: 14 })
}
const started = (id: string) => (JSON.parse(world.riot.matchText(id, KEY)) as { info: { gameStartTimestamp: number } }).info.gameStartTimestamp
const paths = () => world.riot.requests.map(({ path }) => path.replace(/\/p\d+-for-\w+/, ''))

it('@spec ACC-001.S1 ACC-007.S1 adds an account and loads its matches', async () => {
  const player = world.riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  play(player, 3)
  await world.add(' rowan # euw ')
  const { accounts, status, sync } = await world.state()
  expect(accounts).toMatchObject([
    { name: 'Rowan', tag: 'EUW', region: 'euw1', selected: true, rank: { tier: 'GOLD', division: 'II', points: 45 } },
  ])
  expect(status.storedMatches).toBe(3)
  expect(sync).toMatchObject({ running: false, stored: 3, open: 0, unavailable: 0, failed: false })
})

it('@spec ACC-001.S2 ACC-001.S3 ACC-001.S5 explains why an account cannot be added', async () => {
  const add = (riotId: string) => world.service.addAccount(riotId, 'euw1')
  for (const input of ['Rowan', 'Rowan#', '#EUW', '', 'a#b#c']) {
    expect(await add(input), input).toEqual({ ok: false, reason: 'format' })
  }
  expect(world.riot.requests).toEqual([])
  expect(await add('Nobody#EUW')).toEqual({ ok: false, reason: 'notFound' })
  world.riot.fault = () => ({ status: 503 })
  expect(await add('Nobody#EUW')).toEqual({ ok: false, reason: 'fault' })
  world.offline = true
  expect(await add('Nobody#EUW')).toEqual({ ok: false, reason: 'offline' })
  expect((await world.state()).accounts).toEqual([])
})

it('@spec ACC-001.S4 does not add an account twice', async () => {
  world.riot.player('Rowan')
  const [id] = await world.add('Rowan#EUW')
  expect(await world.service.addAccount('ROWAN#euw', 'euw1')).toEqual({ ok: true, id, existed: true })
  expect((await world.state()).accounts).toHaveLength(1)
})

it('@spec ACC-009.S1 ACC-009.S2 ACC-010.S1 loads the newest first and continues after a break', async () => {
  const player = world.riot.player('Rowan')
  play(player, 1_000)
  world.answered = () => {
    if (world.riot.matchRequests().length === 101) void world.sync.stop()
  }
  await world.add('Rowan#EUW')
  // The 101st answer came after the app was closed.
  const first = world.riot.matchRequests()
  expect((await world.state()).sync).toMatchObject({ stored: 100, open: 900 })
  const overview = await world.overview()
  expect(overview.games).toBe(100)
  expect(overview.since).toBe(started(first[99]!))
  expect(world.now() - overview.since).toBeLessThan(101 * HOUR)

  world.answered = undefined
  let left = 0
  world.waiting = async () => {
    const { sync } = await world.state()
    if (sync.open < 900 && !left) left = sync.doneAt! - world.now()
  }
  const before = world.now()
  await world.restart()
  const minutes = (world.now() - before) / MINUTE
  expect(minutes).toBeGreaterThan(18)
  expect(minutes).toBeLessThan(23)
  expect(Math.abs(left / MINUTE - minutes)).toBeLessThan(0.5)
  expect((await world.state()).sync).toMatchObject({ stored: 1_000, open: 0, running: false })
  const asked = world.riot.matchRequests()
  // Only the one that was on its way when the app was closed is asked for again.
  expect(asked.length).toBe(1_001)
  expect(new Set(asked).size).toBe(1_000)
  expect(asked[101]).toBe(asked[100])
  expect(world.riot.overLimit).toBe(0)
}, 60_000)

it('@spec ACC-009.S3 takes the newest match of all accounts', async () => {
  const [a, b] = [world.riot.player('A'), world.riot.player('B')]
  // Without games first, so that the games of both become known in the same update.
  await world.add('A#EUW', 'B#EUW')
  for (let i = 60; i > 0; i--) world.riot.play([i % 3 ? a : b], { startedAt: world.now() - i * HOUR })
  await world.update()
  const order = world.riot.matchRequests().map(started)
  expect(order).toHaveLength(60)
  expect(order).toEqual([...order].sort((x, y) => y - x))
})

it('@spec ACC-009.S4 fetches only ranked games', async () => {
  const player = world.riot.player('Rowan')
  const ranked = [world.riot.play([player], { queue: 420 }), world.riot.play([player], { queue: 440 })]
  for (const queue of [400, 450, 480, 490, 700, 1700]) world.riot.play([player], { queue })
  await world.add('Rowan#EUW')
  expect(world.riot.matchRequests().sort()).toEqual(ranked.sort())
})

it('@spec ACC-001.S1 a new account does not wait behind matches that are loading', async () => {
  play(world.riot.player('Long'), 300)
  play(world.riot.player('New'), 2, 30 * MINUTE)
  let added: Promise<unknown> | undefined
  let addedAt = 0
  world.waiting = async (ms) => {
    if (added || ms < MINUTE) return
    addedAt = world.now()
    added = world.service.addAccount('New#EUW', 'euw1')
    await added
  }
  await world.add('Long#EUW')
  await added
  const lookups = world.riot.requests.filter(({ path, at }) => at >= addedAt && !world.riot.matchRequests().includes(path.split('/').pop()!))
  expect(lookups.length).toBeGreaterThanOrEqual(3)
  expect(lookups.every(({ at }) => at - addedAt < 5_000)).toBe(true)
  expect(world.riot.overLimit).toBe(0)
  expect((await world.state()).sync).toMatchObject({ stored: 302, open: 0 })
})

it('@spec ACC-008.S1 ACC-008.S2 ACC-011.S4 an update asks for as little as possible', async () => {
  const player = world.riot.player('Rowan')
  play(player, 250)
  await world.add('Rowan#EUW')
  world.pass(HOUR)
  world.riot.requests.length = 0
  await byItself()
  expect(paths()).toEqual([
    '/lol/match/v5/matches/by-puuid/ids?type=ranked&start=0&count=100',
    '/lol/league/v4/entries/by-puuid',
    '/lol/champion-mastery/v4/champion-masteries/by-puuid',
  ])
  expect(world.now() - (await world.state()).sync.lastAt!).toBeLessThan(1_000)

  for (let i = 3; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * MINUTE, minutes: 14 })
  world.riot.requests.length = 0
  // At the next start, two hours later.
  world.pass(FRESH_FOR)
  await world.restart()
  // The list, the rank, the mastery, which is older than an hour by then (POOL-009), and the three new matches.
  expect(world.riot.requests).toHaveLength(3 + 3)
  expect((await world.state()).status.storedMatches).toBe(253)
}, 30_000)

it('@spec ACC-008.S3 ACC-008.S4 runs one update at a time, also for accounts that are not ticked', async () => {
  const [a, b] = [world.riot.player('A'), world.riot.player('B')]
  const [idA] = await world.add('A#EUW', 'B#EUW')
  await world.service.selectAccounts([idA!])
  play(a, 2)
  play(b, 2)
  world.riot.requests.length = 0
  await Promise.all([world.service.update(), world.service.update(), world.service.update()])
  await world.idle()
  // Asked by the player, so with the list of tournament games.
  expect(world.riot.requests).toHaveLength(5 + 5)
  expect((await world.state()).sync.stored).toBe(4)
})

it('@spec ACC-007.S3 takes over a new name within a day', async () => {
  const player = world.riot.player('Old')
  play(player, 2)
  await world.add('Old#EUW')
  Object.assign(player, { name: 'New', tag: 'CH1' })
  world.pass(DAY)
  await world.update()
  const { accounts, sync } = await world.state()
  expect(accounts).toMatchObject([{ name: 'New', tag: 'CH1', notFound: false }])
  expect(sync.stored).toBe(2)
})

it('@spec ACC-011.S1 ACC-011.S2 waits as long as Riot asks, then goes on by itself', async () => {
  play(world.riot.player('Rowan'), 10)
  let refusedAt = 0
  world.riot.fault = (_host, path) => {
    if (refusedAt || !/EUW1_/.test(path)) return
    refusedAt = world.now()
    return { status: 429, headers: { 'retry-after': '45' } }
  }
  let waitingUntil: number | null = null
  world.waiting = async () => {
    if (refusedAt && waitingUntil === null) ({ waitingUntil } = (await world.state()).sync)
  }
  await world.add('Rowan#EUW')
  expect(waitingUntil).toBeGreaterThanOrEqual(refusedAt + 45_000)
  expect(waitingUntil).toBeLessThan(refusedAt + 46_000)
  const after = world.riot.requests.filter(({ at }) => at > refusedAt)
  expect(after.length).toBeGreaterThan(9)
  expect(after.every(({ at }) => at >= refusedAt + 45_000)).toBe(true)
  expect((await world.state()).sync).toMatchObject({ stored: 10, open: 0, waitingUntil: null })
})

it('@spec ACC-011.S3 never breaks a limit, also when the app is restarted in between', async () => {
  play(world.riot.player('Rowan'), 200)
  let restarts = 0
  world.answered = () => {
    const count = world.riot.matchRequests().length
    if (count === 80 * (restarts + 1) && restarts < 2) {
      restarts++
      void world.sync.stop()
    }
  }
  await world.add('Rowan#EUW')
  await world.restart()
  await world.restart()
  expect(restarts).toBe(2)
  expect((await world.state()).sync.stored).toBe(200)
  expect(world.riot.overLimit).toBe(0)
}, 30_000)

it('@spec ACC-012.S1 ACC-012.S2 goes on without a bad match and gives it up after three updates', async () => {
  const player = world.riot.player('Rowan')
  play(player, 10)
  const bad = `EUW1_${7_000_000_005}`
  world.riot.fault = (_host, path) => (path.endsWith(bad) ? { status: 200, body: '{"info":{}}' } : undefined)
  await world.add('Rowan#EUW')
  expect((await world.state()).sync).toMatchObject({ stored: 9, open: 1, unavailable: 0, running: false })
  await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 9, open: 1 })
  await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 9, open: 0, unavailable: 1 })
  await world.update()
  expect(world.riot.matchRequests().filter((id) => id === bad)).toHaveLength(3)
})

it('@spec ACC-012 a fault at Riot itself does not cost a match', async () => {
  play(world.riot.player('Rowan'), 10)
  let down = true
  world.riot.fault = (_host, path) => (down && /EUW1_/.test(path) ? { status: 503 } : undefined)
  await world.add('Rowan#EUW')
  for (let i = 0; i < 5; i++) await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 0, open: 10, unavailable: 0 })
  expect((await world.state()).status.sources[0]).toMatchObject({ state: 'failing', lastError: 'server' })
  expect(world.riot.matchRequests()).toHaveLength(6 * 4)
  down = false
  await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 10, open: 0 })
})

it('@spec ACC-012.S1 ACC-012.S2 broken matches next to each other do not block the older ones', async () => {
  const player = world.riot.player('Rowan')
  play(player, 30)
  const bad = [22, 23, 24, 25, 26, 27].map((n) => `EUW1_${7_000_000_000 + n}`)
  world.riot.fault = (_host, path) => (bad.some((id) => path.endsWith(id)) ? { status: 500 } : undefined)
  await world.add('Rowan#EUW')
  expect((await world.state()).sync).toMatchObject({ stored: 24, open: 6, unavailable: 0 })
  // Only broken ones are left. Whether Riot or the matches are at fault is not clear, so quick clicks give nothing up.
  for (let i = 0; i < 5; i++) await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 24, open: 6, unavailable: 0 })
  // As soon as others work, it is clear.
  for (let i = 0; i < 3; i++) {
    world.riot.play([player])
    await world.update()
  }
  expect((await world.state()).sync).toMatchObject({ stored: 27, open: 0, unavailable: 6 })
  world.riot.requests.length = 0
  await world.update()
  expect(world.riot.matchRequests()).toEqual([])
})

it('@spec ACC-012.S1 the newest and the oldest matches are broken, and the ones in between still arrive', async () => {
  play(world.riot.player('Rowan'), 30)
  const bad = [1, 2, 3, 28, 29, 30].map((n) => `EUW1_${7_000_000_000 + n}`)
  world.riot.fault = (_host, path) => (bad.some((id) => path.endsWith(id)) ? { status: 500 } : undefined)
  await world.add('Rowan#EUW')
  for (let i = 0; i < 2; i++) await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 24, open: 6, unavailable: 0 })
})

it('@spec ACC-012.S2 a single broken match is given up too, but not during a short fault', async () => {
  const player = world.riot.player('Rowan')
  play(player, 1)
  world.riot.fault = (_host, path) => (/EUW1_/.test(path) ? { status: 500 } : undefined)
  await world.add('Rowan#EUW')
  for (let i = 0; i < 5; i++) await world.update()
  expect((await world.state()).sync).toMatchObject({ open: 1, unavailable: 0 })
  for (let i = 0; i < 2; i++) {
    world.pass(DAY)
    await world.update()
  }
  expect((await world.state()).sync).toMatchObject({ open: 0, unavailable: 1 })
  // There is a game, only Riot does not deliver it. So the app does not claim that there is none.
  expect(await world.service.getOverview(ALL_GAMES, 20)).toMatchObject({ kind: 'empty', reason: 'notLoaded' })
})

it('@spec ACC-001.S1 ACC-013.S2 a match shared with another own account does not hide older ones', async () => {
  const [a, b] = [world.riot.player('A'), world.riot.player('B')]
  await world.add('A#EUW')
  play(b, 150, -HOUR)
  world.riot.play([a, b], { startedAt: world.now() - HOUR })
  world.riot.fault = (_host, path) => (path.includes(`${world.riot.puuid(b, KEY)}/ids`) ? { status: 503 } : undefined)
  await world.add('B#EUW')
  world.riot.fault = undefined
  await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 151, open: 0 })
}, 30_000)

it('@spec ACC-002.S3 an account that comes back gets every match of the meantime', async () => {
  const [a, b] = [world.riot.player('A'), world.riot.player('B')]
  play(b, 2, -200 * HOUR)
  const [, idB] = await world.add('A#EUW', 'B#EUW')
  await world.service.removeAccount(idB!)
  play(b, 120, -10 * HOUR)
  world.riot.play([a, b], { startedAt: world.now() - HOUR })
  await world.update()
  await world.add('B#EUW')
  expect((await world.state()).sync).toMatchObject({ stored: 123, open: 0 })
}, 30_000)

it('@spec STAT-006.S4 ACC-002.S3 a wrong region can be corrected by adding the account again', async () => {
  const player = world.riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  play(player, 5)
  const wrong = await world.service.addAccount('Rowan#EUW', 'na1')
  await world.idle()
  expect(await world.service.getOverview(ALL_GAMES, 20)).toMatchObject({ kind: 'empty', reason: 'noGames' })
  await world.service.removeAccount(wrong.ok ? wrong.id : '')
  world.riot.fault = (_host, path) => (path.includes('/ids') ? { status: 503 } : undefined)
  await world.add('Rowan#EUW')
  // The app has not looked in the right region yet, so it does not claim that there are no games.
  expect(await world.service.getOverview(ALL_GAMES, 20)).toMatchObject({ kind: 'empty', reason: 'notLoaded' })
  world.riot.fault = undefined
  await world.update()
  expect((await world.state()).accounts).toMatchObject([{ region: 'euw1', rank: { tier: 'GOLD' } }])
  expect((await world.overview()).games).toBe(5)
})

it('a match is asked for where it was played, also after the account has moved', async () => {
  const player = world.riot.player('Rowan', 'EUW', 'na1')
  world.riot.play([player])
  world.riot.fault = (_host, path) => (/NA1_/.test(path) ? { status: 503 } : undefined)
  const before = await world.service.addAccount('Rowan#EUW', 'na1')
  await world.idle()
  await world.service.removeAccount(before.ok ? before.id : '')
  player.server = 'euw1'
  world.riot.play([player])
  world.riot.fault = undefined
  await world.add('Rowan#EUW')
  expect((await world.state()).sync).toMatchObject({ stored: 2, open: 0 })
})

it('@spec ACC-011 adding an account says when Riot allows it, instead of waiting for minutes', async () => {
  play(world.riot.player('A'), 3)
  world.riot.player('B')
  world.riot.fault = (_host, path) => (/EUW1_/.test(path) ? { status: 429, headers: { 'retry-after': '90' } } : undefined)
  let answer: unknown
  world.waiting = async (ms) => {
    if (ms > 60_000) answer ??= await world.service.addAccount('B#EUW', 'euw1')
    world.riot.fault = undefined
  }
  await world.add('A#EUW')
  expect(answer).toEqual({ ok: false, reason: 'wait', seconds: 90 })
  expect((await world.state()).sync.stored).toBe(3)
  expect(await world.service.addAccount('B#EUW', 'euw1')).toMatchObject({ ok: true })
})

it('@spec ACC-008.S2 an account that could not be updated does not hide behind the others', async () => {
  const [, b] = [world.riot.player('A'), world.riot.player('B')]
  await world.add('A#EUW', 'B#EUW')
  const { lastAt } = (await world.state()).sync
  world.pass(HOUR)
  world.riot.fault = (_host, path) => (path.includes(`${world.riot.puuid(b, KEY)}/ids`) ? { status: 503 } : undefined)
  await world.update()
  expect((await world.state()).sync.lastAt! - lastAt!).toBeLessThan(MINUTE)
  world.riot.fault = undefined
  await world.update()
  expect(world.now() - (await world.state()).sync.lastAt!).toBeLessThan(MINUTE)
})

it('@spec ACC-013.S1 keeps a match that Riot no longer has', async () => {
  const player = world.riot.player('Rowan')
  play(player, 3)
  await world.add('Rowan#EUW')
  const ids = world.riot.matchRequests()
  for (const id of ids) world.riot.forget(id)
  await world.update()
  expect((await world.overview()).games).toBe(3)
  const raw = JSON.parse((await world.store.rawMatch(ids[0]!))!) as { info: { participants: { goldEarned: number }[] } }
  expect(raw.info.participants[0]!.goldEarned).toBe(11_000)
})

it('@spec ACC-013.S2 STAT-001.S2 fetches a match of two own accounts once', async () => {
  const [a, b, c] = [world.riot.player('A'), world.riot.player('B'), world.riot.player('C')]
  world.riot.play([a, b, c])
  await world.add('A#EUW', 'B#EUW')
  expect(world.riot.matchRequests()).toHaveLength(1)
  expect((await world.state()).sync).toMatchObject({ stored: 1, open: 0 })
  expect((await world.overview()).games).toBe(2)

  // Also with an account that is added later, when all player IDs have changed with the key.
  await world.service.submitKey(OTHER_KEY)
  await world.add('C#EUW')
  expect(world.riot.matchRequests()).toHaveLength(1)
  expect((await world.overview()).games).toBe(3)
})

it('@spec SET-030.S4 after a restart an ended key is known at once, although nothing is due yet', async () => {
  play(world.riot.player('Rowan'), 3)
  await world.add('Rowan#EUW')
  world.riot.keys.delete(KEY)
  await world.update()
  const sent = world.riot.requests.length
  await world.restart()
  expect((await world.state()).keyRejected).toBe(true)
  expect(world.riot.requests).toHaveLength(sent + 1)
})

it('@spec SET-003.S1 SET-003.S2 SET-003.S3 pauses when the key has ended and goes on with a new one', async () => {
  play(world.riot.player('Rowan'), 20)
  world.answered = () => {
    if (world.riot.matchRequests().length === 5) world.riot.keys.delete(KEY)
  }
  await world.add('Rowan#EUW')
  let state = await world.state()
  expect(state.keyRejected).toBe(true)
  expect(state.sync).toMatchObject({ stored: 5, open: 15, running: false })
  const sent = world.riot.requests.length
  await world.update()
  expect(await world.service.addAccount('Other#EUW', 'euw1')).toEqual({ ok: false, reason: 'rejected' })
  expect(world.riot.requests).toHaveLength(sent)
  expect((await world.overview()).games).toBe(5)

  await world.restart()
  expect((await world.state()).keyRejected).toBe(true)
  expect(world.riot.requests).toHaveLength(sent + 1)

  expect(await world.service.submitKey(OTHER_KEY)).toEqual({ ok: true })
  await world.idle()
  state = await world.state()
  expect(state.keyRejected).toBe(false)
  expect(state.sync).toMatchObject({ stored: 20, open: 0 })
  // Five were stored, and the sixth was refused. After the restart the first question is about the account.
  expect(world.riot.matchRequests()).toHaveLength(21)
})

it('@spec SET-004.S1 a new key keeps accounts and matches', async () => {
  const players = ['A', 'B', 'C'].map((name) => world.riot.player(name))
  for (const player of players) play(player, 20)
  await world.add('A#EUW', 'B#EUW', 'C#EUW')
  const before = (await world.state()).accounts
  await world.service.submitKey(OTHER_KEY)
  await world.idle()
  world.riot.play([players[0]!])
  world.riot.requests.length = 0
  await world.update()
  const { accounts, status } = await world.state()
  // The new match of A is one more solo game, and nothing else is another.
  const [first, ...others] = before
  expect(accounts).toEqual([{ ...first!, solo: { games: 21, wins: 21 } }, ...others])
  expect(status.storedMatches).toBe(61)
  expect(world.riot.matchRequests()).toHaveLength(1)
})

it('@spec SET-004.S1 a new key replaces the old one in the middle of a load', async () => {
  play(world.riot.player('Rowan'), 30)
  let change: Promise<unknown> | undefined
  world.answered = () => {
    if (world.riot.matchRequests().length === 10) change ??= world.service.submitKey(OTHER_KEY)
  }
  await world.add('Rowan#EUW')
  await change
  await world.idle()
  expect((await world.state()).sync).toMatchObject({ stored: 30, open: 0, failed: false })
  expect((await world.overview()).games).toBe(30)
})

it('@spec SET-004.S2 asks for the Riot ID when an account cannot be found with the new key', async () => {
  const [player] = [world.riot.player('Old'), world.riot.player('Mine')]
  play(player!, 4)
  const [id] = await world.add('Old#EUW', 'Mine#EUW')
  // Two games under the new name are already on the list when the key ends.
  player!.name = 'New'
  world.answered = () => {
    if (world.riot.requests.at(-1)!.path.includes('/entries/')) world.riot.keys.delete(KEY)
  }
  play(player!, 2, 30 * MINUTE)
  await world.update()
  world.answered = undefined
  expect((await world.state()).sync.open).toBe(2)
  await world.service.submitKey(OTHER_KEY)
  await world.idle()
  world.riot.requests.length = 0
  for (let i = 0; i < 4; i++) await world.update()
  expect(world.riot.matchRequests()).toEqual([])
  expect((await world.state()).accounts[0]).toMatchObject({ name: 'Old', notFound: true })
  expect((await world.overview()).games).toBe(4)

  expect(await world.service.reconnectAccount(id!, 'Wrong#EUW')).toEqual({ ok: false, reason: 'notFound' })
  expect(await world.service.reconnectAccount(id!, 'Mine#EUW')).toEqual({ ok: false, reason: 'existed' })
  expect(await world.service.reconnectAccount(id!, 'New#EUW')).toEqual({ ok: true, id, existed: false })
  world.riot.play([player!])
  await world.update()
  expect((await world.state()).accounts[0]).toMatchObject({ id, name: 'New', notFound: false })
  expect((await world.overview()).games).toBe(4 + 2 + 1)
  expect((await world.state()).sync).toMatchObject({ open: 0, unavailable: 0 })
})

it('repairs a player ID that Riot does not know any more', async () => {
  const player = world.riot.player('Rowan')
  const [id] = await world.add('Rowan#EUW')
  await world.store.changeAccount(id!, { puuid: 'from another key' }, world.now())
  play(player, 2)
  await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 2, open: 0 })
})

it('@spec ACC-002.S1 ACC-002.S3 a removed account is out of all numbers and comes back complete', async () => {
  const [a, b] = [world.riot.player('A'), world.riot.player('B')]
  play(a, 6)
  play(b, 4)
  const [idA] = await world.add('A#EUW', 'B#EUW')
  await world.service.removeAccount(idA!)
  expect((await world.state()).accounts.map(({ name }) => name)).toEqual(['B'])
  expect((await world.overview()).games).toBe(4)
  expect((await world.state()).status.storedMatches).toBe(10)

  world.riot.play([a])
  world.riot.requests.length = 0
  await world.update()
  expect(world.riot.matchRequests()).toHaveLength(0)
  await world.service.submitKey(OTHER_KEY)
  await world.idle()
  await world.add('A#EUW')
  expect((await world.state()).accounts.map(({ name }) => name)).toEqual(['B', 'A'])
  expect((await world.overview()).games).toBe(11)
  expect(world.riot.matchRequests()).toHaveLength(1)
})

it('@spec NFR-OFFL-001.S1 shows the same numbers without internet', async () => {
  play(world.riot.player('Rowan'), 5)
  await world.add('Rowan#EUW')
  const before = await world.overview()
  world.offline = true
  // Long enough for the app to look for new games by itself.
  world.pass(FRESH_FOR)
  await world.restart()
  expect(await world.overview()).toEqual(before)
  expect((await world.state()).status.sources[0]).toMatchObject({ state: 'failing', lastError: 'offline' })
  expect((await world.state()).keyRejected).toBe(false)
})

it('says when an update ended because of a fault on this PC', async () => {
  play(world.riot.player('Rowan'), 2)
  const save = world.store.saveMatch
  world.store.saveMatch = () => Promise.reject(Object.assign(new Error('disk full'), { code: 'SQLITE_FULL' }))
  await world.add('Rowan#EUW')
  expect((await world.state()).sync).toMatchObject({ failed: true, running: false, open: 2 })
  world.store.saveMatch = save
  await world.update()
  expect((await world.state()).sync).toMatchObject({ failed: false, stored: 2 })
})

it('@spec SCOUT-006.S1 says when own matches are being loaded, and when the gold alone goes on', async () => {
  const player = world.riot.player('Rowan')
  // Long enough for gold at 15 minutes.
  for (let i = 3; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * HOUR })
  const seen: string[] = []
  const stop = world.sync.onStart(() => seen.push(`start after ${world.riot.matchRequests().length}`))
  await world.sync.idle()
  expect(world.sync.isRunning()).toBe(false)

  let idle: Promise<void> | undefined
  world.answered = () => {
    if (world.riot.matchRequests().length === 1) idle ??= world.sync.idle().then(() => void seen.push(`idle with ${world.riot.courseRequests().length} courses`))
  }
  await world.add('Rowan#EUW')
  await idle
  // Before the first request, and free again before the gold.
  expect(seen).toEqual(['start after 0', 'idle with 0 courses'])
  expect(world.riot.courseRequests()).toHaveLength(3)

  seen.length = 0
  world.answered = undefined
  await world.update()
  expect(seen).toEqual(['start after 3'])
  stop()
  await world.update()
  expect(seen).toHaveLength(1)
})

it('@spec SCOUT-006.S1 an update that starts during the gold is announced, and a stopped one frees the wait', async () => {
  const player = world.riot.player('Rowan')
  for (let i = 3; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * HOUR })
  let starts = 0
  world.sync.onStart(() => starts++)
  let again = false
  world.answered = () => {
    if (world.riot.courseRequests().length === 1 && !again) {
      again = true
      expect(world.sync.isRunning()).toBe(false)
      world.sync.start()
      expect(world.sync.isRunning()).toBe(true)
    }
  }
  await world.add('Rowan#EUW')
  expect(starts).toBe(2)

  world.answered = undefined
  world.sync.start()
  const idle = world.sync.idle()
  await world.sync.stop()
  await idle
  expect(world.sync.isRunning()).toBe(false)
})

it('@spec SCOUT-006.S1 a load for a team leaves a part of the limit to everything else', async () => {
  const limiter = createLimiter({ now: () => 0, wait: async () => {} })
  for (let i = 0; i < 14; i++) await limiter.take('team')
  expect(limiter.delay('team')).toBeGreaterThan(0)
  expect(limiter.delay('course')).toBe(0)
})

const lists = () => paths().filter((path) => path.includes('/ids?')).map((path) => new URLSearchParams(path.split('?')[1]).get('type'))
/** An update that starts by itself, two hours after the last one. spec: ACC-008 */
async function byItself() {
  world.pass(FRESH_FOR)
  await world.refresh.tick()
  await world.idle()
}

it('@spec ACC-009.S4 fetches ranked and tournament games, and no others', async () => {
  const player = world.riot.player('Rowan')
  const wanted = [420, 440, 710, TOURNAMENT].map((queue) => world.riot.play([player], { queue, minutes: 14 }))
  for (const queue of [400, 450, 480, 700]) world.riot.play([player], { queue, minutes: 14 })
  await world.add('Rowan#EUW')
  expect(world.riot.matchRequests().toSorted()).toEqual(wanted.toSorted())
  expect((await world.overview()).games).toBe(4)
})

it('@spec ACC-009.S4 asks for the tournament list once a day by itself, and whenever the player asks', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  await world.add('Rowan#EUW')
  expect(lists()).toEqual(['ranked', 'tourney'])

  world.riot.play([player], { queue: TOURNAMENT, minutes: 14 })
  world.riot.requests.length = 0
  await byItself()
  expect(lists()).toEqual(['ranked'])
  world.riot.requests.length = 0
  await world.update()
  expect(lists()).toEqual(['ranked', 'tourney'])
  expect((await world.state()).sync.stored).toBe(3)

  world.pass(DAY)
  world.riot.requests.length = 0
  await byItself()
  expect(lists()).toEqual(['ranked', 'tourney'])
})

it('@spec STAT-002.S5 a queue that Riot does not have, or one the app does not know, never stops an update', async () => {
  const player = world.riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  // Such as an entry of Arena, which has no tier.
  player.otherRanks = { CHERRY: {} as NonNullable<FakePlayer['rank']>, RANKED_FLEX_SR: { tier: 'IRON', rank: 'IV', leaguePoints: 1 } }
  play(player, 3)
  world.riot.fault = (_host, path) => (path.includes('type=tourney') ? { status: 400 } : undefined)
  await world.add('Rowan#EUW')
  const { accounts, sync } = await world.state()
  expect(sync).toMatchObject({ stored: 3, open: 0, running: false, failed: false })
  expect(Object.keys(accounts[0]!.ranks).toSorted()).toEqual(['flex', 'solo'])
})

it('@spec SET-024.S2 before a restart for an update the match on its way is stored, and loading goes on afterwards', async () => {
  play(world.riot.player('Rowan'), 10)
  let finished: Promise<void> | undefined
  world.answered = () => {
    if (world.riot.matchRequests().length === 3) finished ??= world.sync.finish()
  }
  await world.add('Rowan#EUW')
  await finished
  expect(world.riot.matchRequests()).toHaveLength(3)
  expect((await world.state()).sync).toMatchObject({ stored: 3, open: 7, running: false, failed: false })
  // Nothing starts while the app is about to restart.
  world.answered = undefined
  world.sync.start()
  await world.idle()
  expect(world.riot.matchRequests()).toHaveLength(3)
  // The installer could not be started.
  world.sync.resume()
  await world.idle()
  expect((await world.state()).sync).toMatchObject({ stored: 10, open: 0 })
  expect(new Set(world.riot.matchRequests()).size).toBe(world.riot.matchRequests().length)
})
