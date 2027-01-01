// The looks at the ranks: what is kept of them, and when Riot is asked between the updates. spec: ACC-019, STAT-045
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createRankLook, PLAYED_WITHIN, RANK_EVERY } from '../../src/main/rankLook'
import { TOURNAMENT, type FakePlayer } from '../fakeRiot'
import { createWorld, HOUR, KEY, MINUTE } from './world'

let world: ReturnType<typeof createWorld>
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
})
afterEach(() => world.close())

const rank = (points: number, games: number, tier = 'DIAMOND', division = 'II') => ({ tier, rank: division, leaguePoints: points, wins: games, losses: 0 })
const played = (player: FakePlayer, minutes: number, more = {}) => world.riot.play([player], { startedAt: world.now() - minutes * MINUTE, minutes: 30, ...more })
const asked = () => world.riot.requests.filter(({ path }) => path.includes('/entries/by-puuid/')).length
const listed = () => world.riot.requests.filter(({ path }) => path.includes('/matches/by-puuid/')).length

/** A minute passes in the app, without an update. */
async function tick() {
  world.rankLook.tick()
  await world.idle()
}
async function update() {
  await world.service.update()
  await world.idle()
}
const looksOf = async (id: string) => (await world.store.rankLooks([id])).map(({ points, games }) => [points, games])
const lpOf = async () => (await world.overview()).recent.map(({ lp }) => lp)

test('@spec ACC-019.S1 ACC-019.S2 only the accounts that are played are asked about, every 15 minutes, and no list', async () => {
  const [birke, erle, linde] = ['Birke', 'Erle', 'Linde'].map((name) => world.riot.player(name, 'EUW', 'euw1', rank(30, 100)))
  played(birke!, 90)
  played(erle!, 90 + PLAYED_WITHIN / MINUTE)
  // Somebody who only plays tournaments has no rank that changes.
  played(linde!, 90, { queue: TOURNAMENT })
  await world.add('Birke#EUW', 'Erle#EUW', 'Linde#EUW')
  const [ranks, lists] = [asked(), listed()]

  world.pass(RANK_EVERY - MINUTE)
  await tick()
  expect(asked()).toBe(ranks)
  world.pass(2 * MINUTE)
  await tick()
  await tick()
  expect(asked()).toBe(ranks + 1)
  expect(world.riot.requests.at(-1)!.path).toContain(world.riot.puuid(birke!, KEY))
  world.pass(RANK_EVERY)
  await tick()
  expect(asked()).toBe(ranks + 2)
  expect(listed()).toBe(lists)
})

test('@spec STAT-045.S1 ACC-019.S3 each game gets its LP once it is loaded, and an unchanged rank is kept once', async () => {
  const birke = world.riot.player('Birke', 'EUW', 'euw1', rank(30, 100))
  played(birke, 90)
  const [id] = await world.add('Birke#EUW')
  expect(await looksOf(id!)).toEqual([[30, 100]])
  expect(await lpOf()).toEqual([null])

  for (const [points, games] of [[30, 100], [52, 101], [52, 101], [34, 102]] as const) {
    world.pass(40 * MINUTE)
    if (games > (await looksOf(id!)).at(-1)![1]!) played(birke, 35)
    birke.rank = rank(points, games)
    await tick()
  }
  expect(await looksOf(id!)).toEqual([[30, 100], [52, 101], [34, 102]])
  // The games come with the next update, as always.
  expect(await lpOf()).toEqual([null])
  await update()
  expect(await lpOf()).toEqual([{ points: -18, games: 1 }, { points: 22, games: 1 }, null])
})

test('@spec STAT-045.S3 STAT-045.S7 STAT-045.S8 each account and queue by itself, and the sum when nobody looked between', async () => {
  const birke = world.riot.player('Birke', 'EUW', 'euw1', rank(30, 100))
  birke.otherRanks = { RANKED_FLEX_SR: rank(10, 20, 'GOLD') }
  const erle = world.riot.player('Erle', 'EUW', 'euw1', rank(50, 10, 'GOLD'))
  played(birke, 600)
  played(erle, 600)
  await world.add('Birke#EUW', 'Erle#EUW')
  world.pass(6 * HOUR)
  played(birke, 50, { number: 9001 })
  played(birke, 100, { number: 9002 })
  played(birke, 150, { number: 9003, queue: 440 })
  played(birke, 200, { number: 9004, queue: TOURNAMENT })
  played(erle, 250, { number: 9005 })
  birke.rank = rank(71, 102)
  birke.otherRanks = { RANKED_FLEX_SR: rank(0, 21, 'GOLD') }
  erle.rank = rank(70, 11, 'GOLD')
  await update()
  const [two, one] = [{ points: 41, games: 2 }, { points: 20, games: 1 }]
  expect((await lpOf()).slice(0, 5)).toEqual([two, two, { points: -10, games: 1 }, null, one])
})

test('@spec ACC-019.S4 a fault ends the round, and the next one tries again', async () => {
  const players = ['Birke', 'Erle'].map((name) => world.riot.player(name, 'EUW', 'euw1', rank(30, 100)))
  for (const player of players) played(player, 90)
  await world.add('Birke#EUW', 'Erle#EUW')
  world.pass(RANK_EVERY)
  world.offline = true
  const before = world.fetch.mock.calls.length
  await tick()
  await tick()
  expect(world.fetch.mock.calls.length).toBe(before + 1)
  world.offline = false
  const ranks = asked()
  world.pass(RANK_EVERY)
  await tick()
  expect(asked()).toBe(ranks + 2)
})

test('@spec ACC-019.S4 a refused key costs two questions a round and nobody is told, and without a key there is none', async () => {
  const players = ['Birke', 'Erle', 'Linde'].map((name) => world.riot.player(name, 'EUW', 'euw1', rank(30, 100)))
  for (const player of players) played(player, 90)
  await world.add('Birke#EUW', 'Erle#EUW', 'Linde#EUW')
  world.riot.keys.delete(KEY)
  const before = world.fetch.mock.calls.length
  world.changed.mockClear()
  for (let round = 1; round <= 2; round++) {
    world.pass(RANK_EVERY)
    await tick()
    expect(world.fetch.mock.calls.length).toBe(before + 2 * round)
  }
  expect(world.changed).not.toHaveBeenCalled()
  expect((await world.state()).keyRejected).toBe(false)

  world.riotClient.setKey(null)
  world.pass(RANK_EVERY)
  await tick()
  expect(world.fetch.mock.calls.length).toBe(before + 4)
})

test('@spec ACC-019.S4 one account with an answer that cannot be read does not hold back the others', async () => {
  const players = ['Birke', 'Erle', 'Linde'].map((name) => world.riot.player(name, 'EUW', 'euw1', rank(30, 100)))
  for (const player of players) played(player, 90)
  const ids = await world.add('Birke#EUW', 'Erle#EUW', 'Linde#EUW')
  world.riot.fault = (_host, path) => (path.endsWith(world.riot.puuid(players[0]!, KEY)) && path.startsWith('/lol/league/') ? { status: 200, body: '{}' } : undefined)
  for (const player of players) player.rank = rank(52, 101)
  world.pass(RANK_EVERY)
  await tick()
  const last = await Promise.all(ids.map(async (id) => (await looksOf(id)).at(-1)))
  expect(last).toEqual([[30, 100], [52, 101], [52, 101]])
})

test('@spec ACC-019.S2 an update that runs asks for the ranks itself, and a long one does not keep the looks away', async () => {
  const birke = world.riot.player('Birke', 'EUW', 'euw1', rank(30, 100))
  played(birke, 90)
  await world.add('Birke#EUW')
  let running = true
  const look = createRankLook({ store: world.store, riot: world.riotClient, sync: { isRunning: () => running }, clock: { now: world.now, wait: async () => {} }, changed: () => {} })
  const ticks = async () => {
    look.tick()
    await vi.waitFor(() => expect(look.isRunning()).toBe(false))
  }
  world.pass(3 * HOUR)
  const before = asked()
  await ticks()
  world.pass(RANK_EVERY - MINUTE)
  await ticks()
  expect(asked()).toBe(before)
  world.pass(MINUTE)
  await ticks()
  expect(asked()).toBe(before + 1)
  // The next one is a new update.
  running = false
  await ticks()
  running = true
  world.pass(RANK_EVERY)
  await ticks()
  expect(asked()).toBe(before + 1)
  await look.stop()
})

test('@spec ACC-019.S5 a look without the number of games is not kept, and one that came from a wrong clock goes', async () => {
  world.riot.player('Birke', 'EUW', 'euw1', rank(30, 100))
  const [id] = await world.add('Birke#EUW')
  const solo = (points: number, games?: number) => ({ solo: { tier: 'DIAMOND', division: 'II', points, ...(games !== undefined && { games }) } })
  expect(await world.store.saveRanks(id!, solo(60), world.now() + HOUR)).toBe(false)
  expect(await world.store.saveRanks(id!, solo(60, 101), world.now() + 2 * HOUR)).toBe(true)
  expect(await looksOf(id!)).toEqual([[30, 100], [60, 101]])
  expect(await world.store.saveRanks(id!, solo(80, 102), world.now() + HOUR)).toBe(true)
  expect(await looksOf(id!)).toEqual([[30, 100], [80, 102]])
})

test('@spec ACC-019.S6 the looks go with the account, and stay with the same person under another entry', async () => {
  const team = (...names: string[]) =>
    world.store.teams.save({ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players: names.map((name) => ({ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] })) }, world.now())
  const teamId = await team('Birke', 'Erle')
  const [birke, erle] = (await world.store.teams.list())[0]!.players.map(({ accounts }) => accounts[0]!.id)
  const gold = (points: number, games: number) => ({ solo: { tier: 'GOLD', division: 'II', points, games } })
  await world.store.saveRanks(birke!, gold(10, 5), world.now())
  await world.store.saveRanks(erle!, gold(20, 6), world.now() + MINUTE)
  await world.store.teams.replaceAccount(birke!, erle!, world.now())
  expect(await looksOf(erle!)).toEqual([[10, 5], [20, 6]])
  await world.store.saveRanks(erle!, gold(20, 6), world.now() + MINUTE)
  // Somebody else has this name by now.
  await world.store.forgetPlayer(erle!, world.now())
  expect(await looksOf(erle!)).toEqual([])
  await world.store.saveRanks(erle!, gold(30, 7), world.now() + HOUR)
  await world.store.teams.remove(teamId, world.now())
  expect(await world.store.rankLooks([birke!, erle!])).toEqual([])
})
