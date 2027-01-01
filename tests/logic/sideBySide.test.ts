// All accounts of a player side by side. spec: STAT-038
import { beforeEach, expect, it } from 'vitest'
import type { Filters } from '../../src/core/types'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, type World } from './world'

const [AHRI, ZED, LEE, LUX, JINX] = [103, 238, 64, 99, 222]
const FLEX = 440

let world: World
let rowan: FakePlayer
let birke: FakePlayer
beforeEach(async () => {
  world = createWorld()
  rowan = world.riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  birke = world.riot.player('Birke')
  await world.service.submitKey(KEY)
  return () => world.close()
})

const table = (filters: Partial<Filters> = {}) => world.service.getSideBySide({ ...ALL_GAMES, ...filters })
/** An hour apart, the last one an hour ago. */
const play = (players: FakePlayer[], games: GameOptions[]) =>
  games.map((game, i) => world.riot.play(players, { startedAt: world.now() - (games.length - i) * HOUR, ...game }))
const some = (n: number, wins: number, options: GameOptions): GameOptions[] => Array.from({ length: n }, (_, i) => ({ win: i < wins, ...options }))

it('@spec STAT-038.S2 a row has what the games of its account add up to', async () => {
  play([rowan], [...some(5, 3, { championId: AHRI, role: 'MIDDLE', minutes: 30 }), ...some(3, 0, { championId: LEE, role: 'JUNGLE', minutes: 20 }), ...some(1, 1, { championId: ZED, role: 'MIDDLE', minutes: 20 }), ...some(1, 1, { championId: LUX, role: 'MIDDLE', minutes: 20 })])
  const [id] = await world.add('Rowan#EUW')
  const { rows } = await table()
  expect(rows).toHaveLength(1)
  const overview = await world.overview()
  expect(rows[0]).toMatchObject({
    id,
    numbers: {
      ...{ games: 10, wins: 5, losses: 5, winRate: 50 },
      role: { role: 'MIDDLE', share: 70 },
      // The most played first, and of two with as many games the first by name.
      champions: [{ champion: { id: AHRI }, games: 5 }, { champion: { id: LEE }, games: 3 }, { champion: { id: LUX }, games: 1 }],
      seconds: (5 * 30 + 5 * 20) * 60,
      lastAt: overview.recent[0]!.startedAt,
    },
  })
  // The same number as the average on the page of a champion.
  const { numbers } = await world.champion(AHRI)
  expect(rows[0]!.numbers!.kda).toBe(numbers.find(({ measure }) => measure === 'kda')!.average)
  // What the app has seen by itself, since when.
  expect(rows[0]!.peak).toMatchObject({ tier: 'GOLD', division: 'II', points: 45 })
  expect(rows[0]!.since).not.toBeNull()
})

it('@spec STAT-038.S2 an account without a game or a rank keeps its row', async () => {
  play([rowan], [{}])
  await world.add('Rowan#EUW', 'Birke#EUW')
  expect((await table()).rows[1]).toMatchObject({ peak: null, since: null, numbers: null })
})

it('@spec STAT-038.S3 STAT-038.S4 the combined row adds up the ticked accounts only, and a game of two of them takes its time once', async () => {
  play([rowan], some(4, 3, { championId: AHRI, role: 'MIDDLE', minutes: 30 }))
  play([birke], some(6, 1, { championId: JINX, role: 'BOTTOM', minutes: 30 }))
  world.riot.play([rowan, birke], { startedAt: world.now() - 30 * HOUR, minutes: 40, championId: ZED, role: 'MIDDLE' })
  const third = world.riot.player('Holunder')
  play([third], some(3, 3, { championId: LUX, role: 'UTILITY' }))
  const [a, b, c] = await world.add('Rowan#EUW', 'Birke#EUW', 'Holunder#EUW')
  await world.service.selectAccounts([a!, b!])

  const { rows, combined } = await table()
  expect(rows.map(({ id, numbers }) => [id, numbers!.games])).toEqual([[a, 5], [b, 7], [c, 3]])
  expect(rows.slice(0, 2).map(({ numbers }) => numbers!.seconds)).toEqual([160 * 60, 220 * 60])
  expect(combined).toMatchObject({ games: 12, seconds: (10 * 30 + 40) * 60, role: { role: 'BOTTOM', share: 50 } })
  expect(combined!.wins).toBe(rows[0]!.numbers!.wins + rows[1]!.numbers!.wins)
  // Like the record of the profile.
  expect(await world.overview()).toMatchObject({ games: 12, wins: combined!.wins })
  expect(combined!.champions.map(({ champion, games }) => [champion.id, games])[0]).toEqual([JINX, 6])
})

it('@spec STAT-038.S5 the ten champions played most, over the ticked accounts and by each of them', async () => {
  // Twelve champions: the first with twelve games, the last with one.
  const pool = [103, 238, 7, 266, 122, 62, 59, 20, 222, 412, 64, 157]
  play([rowan], pool.flatMap((championId, i) => some(12 - i, 6, { championId })))
  play([birke], some(4, 1, { championId: 238 }))
  const third = world.riot.player('Holunder')
  play([third], some(30, 3, { championId: LUX }))
  const [a, b] = await world.add('Rowan#EUW', 'Birke#EUW', 'Holunder#EUW')
  await world.service.selectAccounts([a!, b!])
  const { champions } = await table()
  expect(champions).toHaveLength(10)
  expect(champions.map(({ champion }) => champion.id).slice(0, 3)).toEqual([238, 103, 7])
  expect(champions[0]).toEqual({
    champion: { id: 238, name: 'Zed' },
    all: { games: 15, winRate: 46.7 },
    by: { [a!]: { games: 11, winRate: 54.5 }, [b!]: { games: 4, winRate: 25 } },
  })
  // Never played there: nothing, and not 0%.
  expect(Object.keys(champions[1]!.by)).toEqual([a])
})

it('@spec STAT-038.S6 a queue and a period count in both tables', async () => {
  play([rowan], [...some(3, 3, { championId: AHRI, startedAt: world.now() - 100 * DAY }), ...some(4, 0, { championId: ZED, queue: FLEX }), ...some(2, 1, { championId: LEE })])
  await world.add('Rowan#EUW')
  const seen = async (filters: Partial<Filters>) => {
    const { rows, combined, champions } = await table(filters)
    expect(combined).toEqual(rows[0]!.numbers)
    expect(champions.reduce((sum, { all }) => sum + all.games, 0)).toBe(combined?.games ?? 0)
    return combined?.games ?? 0
  }
  expect(await seen({})).toBe(9)
  expect(await seen({ queue: 'flex' })).toBe(4)
  expect(await seen({ period: 'days30' })).toBe(6)
  expect(await seen({ period: 'days30', queue: 'solo' })).toBe(2)
  expect(await seen({ queue: 'tournament' })).toBe(0)
  // This page has no choice of a role, so one from elsewhere must not empty it (A-42).
  expect(await seen({ role: 'JUNGLE' })).toBe(9)
})

it('@spec STAT-038.S2 the peak is that in Solo, whatever queue is chosen, and OP.GG is not asked for it', async () => {
  play([rowan], some(2, 1, { queue: FLEX }))
  await world.add('Rowan#EUW')
  const asked = world.sources.profileRequests.length
  expect((await table({ queue: 'flex' })).rows[0]!.peak).toMatchObject({ tier: 'GOLD', points: 45 })
  expect(world.sources.profileRequests).toHaveLength(asked)
})
