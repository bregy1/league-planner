import { beforeEach, expect, it } from 'vitest'
import { afterLane, byLength, matchups, sortMatchups, type Game } from '../../src/core/stats'
import type { Enemy, OpponentKind } from '../../src/core/types'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, HOUR, KEY, type World } from './world'

const AHRI = 103
const JINX = 222
const [YASUO, ZED, SYLAS, VIKTOR, LUX, SYNDRA, LEONA] = [157, 238, 517, 112, 99, 134, 89] as const
const [LEE_SIN, JARVAN] = [64, 59] as const

let world: World
let a: FakePlayer
beforeEach(async () => {
  world = createWorld()
  a = world.riot.player('A')
  await world.service.submitKey(KEY)
  return () => world.close()
})

/** Games an hour apart, the last one an hour ago. Short ones have no gold, so that loading is quick. */
function play(games: GameOptions[]) {
  games.forEach((game, i) => world.riot.play([a], { startedAt: world.now() - (games.length - i) * HOUR, minutes: 14, championId: AHRI, role: 'MIDDLE', ...game }))
}
const many = (count: number, game: GameOptions = {}) => Array<GameOptions>(count).fill(game)
/** `wins` won and `losses` lost games. */
const record = (wins: number, losses: number, game: GameOptions = {}) => [...many(wins, { ...game, win: true }), ...many(losses, { ...game, win: false })]
const mid = (championId: number): GameOptions => ({ against: { MIDDLE: championId } })

/** A game as the calculation sees it. */
const game = (change: Partial<Game> = {}): Game => ({
  ...{ id: 'g', matchId: 'm', accountId: 'a', queue: 'solo', patch: '16.24', startedAt: 1, seconds: 1_800, role: 'MIDDLE' },
  ...{ champion: { id: AHRI, name: 'Ahri' }, opponent: null, win: true, kills: 1, deaths: 1, assists: 1, cs: 100, vision: 10, gold: null },
  ...change,
})

it('@spec STAT-016.S1 STAT-007.S2 compares a champion with the average over all, with the same filters', async () => {
  play([...record(28, 15), ...record(67, 50, { championId: JINX, role: 'BOTTOM' }), ...record(0, 7, { queue: 440 })])
  await world.add('A#EUW')
  const { numbers, ...page } = await world.champion(AHRI, { queue: 'solo' }, 'lane', 100)
  expect(page).toMatchObject({ accounts: 1, games: 43, wins: 28, losses: 15 })
  expect(numbers[0]).toEqual({ measure: 'winRate', digits: 1, score: null, games: 43, value: 65.1, average: 59.4, difference: 5.7 })
  expect(page.since).toBe(page.recent.at(-1)!.startedAt)
  expect(page.recent).toHaveLength(43)
  // With flex, both values change.
  expect((await world.champion(AHRI)).numbers[0]).toMatchObject({ games: 50, value: 56, average: 56.9, difference: -0.9 })
  expect((await world.champion(AHRI, { role: 'MIDDLE' })).numbers[0]).toMatchObject({ value: 56, average: 56, difference: 0 })
})

it('@spec STAT-016.S2 STAT-016.S3 says when a value or every game is missing', async () => {
  play([...many(2), { championId: JINX, role: 'BOTTOM', minutes: 30, gold: 500 }])
  await world.add('A#EUW')
  const gold = async (id: number) => (await world.champion(id)).numbers.find(({ measure }) => measure === 'gold')
  expect(await gold(AHRI)).toEqual({ measure: 'gold', digits: 0, score: null, games: 0, value: null, average: 500, difference: null })
  expect(await gold(JINX)).toMatchObject({ games: 1, value: 500, average: 500, difference: 0 })
  const reason = async (id: number, queue: 'flex' | null = null) => {
    const page = await world.service.getChampion({ ...ALL_GAMES, queue }, id, 'lane', 20)
    return page.kind === 'empty' ? page.reason : page.kind
  }
  expect(await reason(YASUO)).toBe('champion')
  expect(await reason(AHRI, 'flex')).toBe('champion')
  // Without a ticked account the filters are not to blame (STAT-006).
  await world.service.selectAccounts([])
  expect(await reason(AHRI)).toBe('noneTicked')
})

it('@spec STAT-017.S1 STAT-017.S2 STAT-017.S3 STAT-017.S7 STAT-017.S10 puts opponents first that were met often, and single games last', async () => {
  play([
    ...record(2, 5, mid(YASUO)),
    ...record(0, 1, mid(ZED)),
    ...record(0, 3, mid(SYLAS)),
    ...record(4, 0, mid(VIKTOR)),
    ...record(1, 0, mid(LUX)),
    ...record(5, 1, mid(SYNDRA)),
    ...record(1, 5, mid(AHRI)),
    ...record(3, 3, mid(JINX)),
    // Another champion of mine.
    ...record(3, 0, { ...mid(YASUO), championId: JINX }),
  ])
  await world.add('A#EUW')
  const names = (list: Parameters<typeof sortMatchups>[0], first: 'hardest' | 'best') =>
    sortMatchups(list, first).map(({ champions, wins, losses }) => `${champions[0]!.name} ${wins}–${losses}`)
  const { matchups: list } = await world.champion(AHRI)
  expect(names(list, 'hardest')).toEqual(['Ahri 1–5', 'Yasuo 2–5', 'Sylas 0–3', 'Zed 0–1', 'Jinx 3–3', 'Lux 1–0', 'Viktor 4–0', 'Syndra 5–1'])
  expect(names(list, 'best')).toEqual(['Syndra 5–1', 'Viktor 4–0', 'Lux 1–0', 'Jinx 3–3', 'Zed 0–1', 'Sylas 0–3', 'Yasuo 2–5', 'Ahri 1–5'])
  const all = (await world.statistics()).matchups
  expect(all.find(({ key }) => key === String(YASUO))).toMatchObject({ games: 10, wins: 5, losses: 5, winRate: 50 })
  await expect(world.statistics('champion', { role: 'TOP' })).rejects.toThrow('filtered')
})

it('@spec STAT-017.S1 2 of 6 and 4 of 12 are the same win rate, and names decide last', () => {
  const against = (id: number, name: string, wins: number, games: number) =>
    Array.from({ length: games }, (_, i) => game({ id: `${name}${i}`, opponent: { id, name }, win: i < wins }))
  const list = matchups([...against(1, 'Zoe', 2, 6), ...against(2, 'Akali', 2, 6), ...against(3, 'Fizz', 4, 12)], new Map(), 'lane')
  const order = (first: 'hardest' | 'best') => sortMatchups(list, first).map(({ champions }) => champions[0]!.name)
  expect(order('hardest')).toEqual(['Fizz', 'Akali', 'Zoe'])
  expect(order('best')).toEqual(['Fizz', 'Akali', 'Zoe'])
})

it('@spec STAT-017.S1 the steps begin at 5 and at 2 games', () => {
  const met = (name: string, wins: number, losses: number) =>
    Array.from({ length: wins + losses }, (_, i) => game({ id: `${name}${i}`, opponent: { id: name.charCodeAt(0), name }, win: i < wins }))
  const list = matchups([...met('A once', 0, 1), ...met('B twice', 0, 2), ...met('C four', 0, 4), ...met('D five', 2, 3)], new Map(), 'lane')
  expect(sortMatchups(list, 'hardest').map(({ champions }) => champions[0]!.name)).toEqual(['D five', 'C four', 'B twice', 'A once'])
})

it('@spec STAT-017.S4 any enemy counts, with the role they played', async () => {
  play([
    { against: { MIDDLE: YASUO, UTILITY: LEONA }, win: true },
    { against: { BOTTOM: YASUO, UTILITY: LEONA }, win: false },
    { against: { BOTTOM: YASUO, MIDDLE: SYLAS }, win: false },
  ])
  await world.add('A#EUW')
  const { matchups: list } = await world.champion(AHRI, {}, 'any')
  expect(list.reduce((sum, { games }) => sum + games, 0)).toBe(15)
  const of = (id: number) => list.find(({ key }) => key === String(id))
  expect(of(YASUO)).toMatchObject({ games: 3, wins: 1, roles: ['BOTTOM', 'MIDDLE'], champions: [{ name: 'Yasuo' }] })
  expect(of(LEONA)).toMatchObject({ games: 2, wins: 1, roles: ['UTILITY'] })
  expect(of(AHRI)).toBeUndefined()
})

it('@spec STAT-017.S5 the duo depends on the own role', async () => {
  const against = { TOP: VIKTOR, JUNGLE: LEE_SIN, MIDDLE: YASUO, BOTTOM: LUX, UTILITY: LEONA }
  play(['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((role) => ({ role, against })))
  await world.add('A#EUW')
  // Brings the names of the champions.
  await world.update()
  const duo = async (role: NonNullable<Parameters<World['champion']>[1]>['role']) =>
    (await world.champion(AHRI, { role }, 'duo')).matchups.map(({ champions }) => champions.map(({ name }) => name).join(' + '))
  expect(await duo('TOP')).toEqual(['Viktor + Lee Sin'])
  expect(await duo('MIDDLE')).toEqual(['Yasuo + Lee Sin'])
  expect(await duo('JUNGLE')).toEqual(['Yasuo + Lee Sin'])
  expect(await duo('BOTTOM')).toEqual(['Lux + Leona'])
  expect(await duo('UTILITY')).toEqual(['Lux + Leona'])
  // Mid and jungle met the same pair.
  const { matchups: all } = await world.statistics('champion', {}, 'duo')
  expect(all.map(({ games }) => games).sort()).toEqual([1, 2, 2])
  const { matchups: junglers } = await world.statistics('champion', {}, 'jungler')
  expect(junglers).toMatchObject([{ key: String(LEE_SIN), games: 5 }])
})

it('@spec STAT-017.S6 without a role only "any enemy" counts the game', async () => {
  play([{ role: '' }, { against: { JUNGLE: JARVAN } }])
  await world.add('A#EUW')
  const games = async (kind: OpponentKind) => (await world.champion(AHRI, {}, kind)).matchups.reduce((sum, { games }) => sum + games, 0)
  expect([await games('lane'), await games('jungler'), await games('duo'), await games('any')]).toEqual([1, 1, 1, 10])
  // Only the jungler is unknown: no duo, but still a lane opponent.
  const enemies: Enemy[] = [{ champion: { id: YASUO, name: 'Yasuo' }, role: 'MIDDLE' }, { champion: { id: LEE_SIN, name: 'Lee Sin' }, role: null }]
  const count = (kind: OpponentKind) => matchups([game({ opponent: enemies[0]!.champion })], new Map([['g', enemies]]), kind).length
  expect([count('lane'), count('jungler'), count('duo'), count('any')]).toEqual([1, 0, 0, 2])
})

it('@spec STAT-017 the gold against an opponent is the average of the games in which it is known', async () => {
  play([{ ...mid(YASUO), minutes: 30, gold: -400 }, { ...mid(YASUO), minutes: 30, gold: -100 }, mid(YASUO), mid(ZED)])
  await world.add('A#EUW')
  const { matchups: list } = await world.champion(AHRI)
  expect(list.map(({ key, games, gold }) => [key, games, gold]).sort()).toEqual([[String(YASUO), 3, -250], [String(ZED), 1, null]])
})

it('@spec STAT-018.S1 STAT-018.S2 STAT-018.S3 ahead, even and behind after the lane', () => {
  const gold = (values: (number | null)[]) => afterLane(values.map((gold) => game({ gold })))
  expect(gold([301, 300, -300, -301, null]).rows.map(({ key, games }) => [key, games])).toEqual([['ahead', 1], ['even', 2], ['behind', 1]])
  expect(gold([301, 300, -300, -301, null]).games).toBe(4)
  const [ahead, even] = afterLane(Array.from({ length: 19 }, (_, i) => game({ gold: 900, win: i < 16 }))).rows
  expect(ahead).toMatchObject({ games: 19, wins: 16, losses: 3 })
  expect([ahead!.winRate!, ...ahead!.range!].map(Math.round)).toEqual([84, 71, 92])
  expect(even).toEqual({ key: 'even', games: 0, wins: 0, losses: 0, winRate: null, range: null })
})

it('@spec STAT-019.S1 STAT-019.S2 groups by game length', () => {
  const rows = byLength([1_499, 1_500, 1_799, 1_800, 2_100].map((seconds) => game({ seconds })))
  expect(rows.map(({ key, games }) => [key, games])).toEqual([['under25', 1], ['from25', 2], ['from30', 1], ['from35', 1]])
  expect(byLength([game()])[0]).toMatchObject({ games: 0, winRate: null, range: null })
})

it('@spec A-39 the likely range stays between 0 and 100% and gets narrower with more games', () => {
  const range = (wins: number, games: number) => byLength(Array.from({ length: games }, (_, i) => game({ win: i < wins })))[2]!.range!
  expect(range(0, 3)[0]).toBe(0)
  expect(range(0, 3)[1]).toBeCloseTo(35.4, 1)
  expect(range(3, 3)[0]).toBeCloseTo(64.6, 1)
  expect(range(3, 3)[1]).toBe(100)
  const width = ([low, high]: [number, number]) => high - low
  expect(width(range(5, 10))).toBeGreaterThan(width(range(50, 100)))
})

it('@spec STAT-020.S1 STAT-020.S2 solo, flex and the played roles in a fixed order', async () => {
  play([
    ...record(1, 2, { queue: 440, role: 'UTILITY' }),
    ...record(0, 1, { queue: 440, role: '' }),
    ...record(4, 1, { role: 'JUNGLE' }),
    ...record(1, 0, { role: 'TOP' }),
  ])
  await world.add('A#EUW')
  const rows = (groups: { key: string; games: number }[]) => groups.map(({ key, games }) => [key, games])
  const all = await world.overview()
  expect(rows(all.queues)).toEqual([['solo', 6], ['flex', 4]])
  expect(rows(all.roles)).toEqual([['TOP', 1], ['JUNGLE', 5], ['UTILITY', 3]])
  expect(all.queues[1]).toMatchObject({ wins: 1, winRate: 25 })
  const solo = await world.overview(20, { queue: 'solo' })
  expect(rows(solo.queues)).toEqual([['solo', 6]])
  expect(rows(solo.roles)).toEqual([['TOP', 1], ['JUNGLE', 5]])
})

it('@spec STAT-017.S5 a duo that swaps its roles stays one duo', async () => {
  play([
    { role: 'BOTTOM', win: true, against: { BOTTOM: LUX, UTILITY: LEONA } },
    { role: 'BOTTOM', win: false, against: { BOTTOM: LEONA, UTILITY: LUX } },
  ])
  await world.add('A#EUW')
  const { matchups } = await world.champion(AHRI, {}, 'duo')
  expect(matchups).toHaveLength(1)
  expect(matchups[0]).toMatchObject({ games: 2, wins: 1, losses: 1 })
})

it('@spec STAT-022.S1 lists only the games with this champion, newest first', async () => {
  play([...many(30), ...many(10, { championId: JINX })])
  await world.add('A#EUW')
  const { recent } = await world.champion(AHRI)
  expect(recent).toHaveLength(20)
  expect(new Set(recent.map(({ champion }) => champion.name))).toEqual(new Set(['Ahri']))
  expect(recent.map(({ startedAt }) => startedAt)).toEqual(recent.map(({ startedAt }) => startedAt).sort((x, y) => y - x))
  const all = (await world.champion(AHRI, {}, 'lane', 40)).recent
  expect(all).toHaveLength(30)
  // The first ones are the newest, not just any 20.
  expect(recent.map(({ id }) => id)).toEqual(all.slice(0, 20).map(({ id }) => id))
  expect(Math.max(...all.slice(20).map(({ startedAt }) => startedAt))).toBeLessThan(recent.at(-1)!.startedAt)
})

it('@spec STAT-023.S1 STAT-023.S2 STAT-023.S4 the statistics count only the games on the chosen champion', async () => {
  play([
    ...record(4, 1, mid(ZED)),
    ...record(2, 0, mid(LUX)),
    ...record(0, 3, { ...mid(ZED), championId: JINX }),
    ...record(1, 0, { ...mid(LUX), championId: SYNDRA, queue: 440 }),
  ])
  await world.add('A#EUW')
  const zed = async (championId: number | null) => {
    const { games, groups, matchups } = await world.statistics('opponent', {}, 'lane', championId)
    const row = groups.find(({ key }) => key === String(ZED))
    const met = matchups.find(({ key }) => key === String(ZED))
    return { all: games, table: row && [row.games, row.winRate], matchups: met && [met.games, met.winRate] }
  }
  expect(await zed(null)).toEqual({ all: 11, table: [8, 50], matchups: [8, 50] })
  expect(await zed(AHRI)).toEqual({ all: 7, table: [5, 80], matchups: [5, 80] })
  expect(await zed(JINX)).toEqual({ all: 3, table: [3, 0], matchups: [3, 0] })
  expect(await zed(SYNDRA)).toEqual({ all: 1, table: undefined, matchups: undefined })
  // Every kind of opponent and every grouping.
  expect((await world.statistics('role', {}, 'any', JINX)).matchups.reduce((sum, { games }) => sum + games, 0)).toBe(15)
  expect((await world.statistics('champion', {}, 'lane', AHRI)).groups.map(({ key }) => key)).toEqual([String(AHRI)])

  const offered = async (championId: number | null, queue: 'solo' | null = null) =>
    (await world.statistics('champion', { queue }, 'lane', championId)).played.map(({ champion, games }) => `${champion.name} ${games}`)
  expect(await offered(null)).toEqual(['Ahri 7', 'Jinx 3', 'Syndra 1'])
  // The choice itself takes nothing away, another filter does.
  expect(await offered(JINX)).toEqual(['Ahri 7', 'Jinx 3', 'Syndra 1'])
  expect(await offered(null, 'solo')).toEqual(['Ahri 7', 'Jinx 3'])
  await expect(world.statistics('champion', { queue: 'solo' }, 'lane', SYNDRA)).rejects.toThrow('filtered')
})
