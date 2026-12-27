import { beforeEach, expect, it } from 'vitest'
import { axisFor } from '../../src/core/axis'
import { groupGames, keyNumbers, sortGroups, trend, type Game } from '../../src/core/stats'
import type { Filters, Group } from '../../src/core/types'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, type World } from './world'

let world: World
let a: FakePlayer
beforeEach(async () => {
  world = createWorld()
  a = world.riot.player('A')
  await world.service.submitKey(KEY)
  return () => world.close()
})

/** Games an hour apart, the last one an hour ago. They have no gold, so that loading is short. */
function play(games: GameOptions[], player = a) {
  games.forEach((game, i) => world.riot.play([player], { startedAt: world.now() - (games.length - i) * HOUR, minutes: 14, ...game }))
}
const many = (count: number, game: GameOptions = {}) => Array<GameOptions>(count).fill(game)
const results = (wins: number, count: number) => Array.from({ length: count }, (_, i) => ({ win: i < wins }))
const count = async (filters: Partial<Filters>) => {
  const answer = await world.service.getStatistics({ ...ALL_GAMES, ...filters }, 'champion', 'winRate')
  return answer.kind === 'numbers' ? answer.games : answer.reason
}
const row = async (grouping: Parameters<World['statistics']>[0], key: string | number) =>
  (await world.statistics(grouping)).groups.find((group) => group.key === String(key))!

it('@spec STAT-007.S2 STAT-007.S5 STAT-001.S3 every number follows the filters', async () => {
  const first = world.now() - 50 * HOUR
  play([...many(5, { queue: 420, role: 'MIDDLE', win: true }), { queue: 420, role: 'TOP', win: false, startedAt: first }])
  play(many(4, { queue: 440, role: 'TOP', win: false }))
  await world.add('A#EUW')

  const solo = await world.overview(20, { queue: 'solo' })
  expect(solo).toMatchObject({ accounts: 1, games: 6, since: first, wins: 5, losses: 1 })
  expect(solo.numbers[0]).toMatchObject({ measure: 'winRate', all: 83.3 })
  expect(solo.recent).toHaveLength(6)
  expect(solo.recent.every(({ queue }) => queue === 'solo')).toBe(true)
  expect(solo.mostPlayed.reduce((sum, { games }) => sum + games, 0)).toBe(6)
  expect(solo.trend.games).toBe(6)
  // The overview does not show the role, so it does not use it either.
  expect(await world.overview(20, { role: 'MIDDLE' })).toMatchObject({ games: 10 })

  const mid = await world.statistics('role', 'winRate', { role: 'MIDDLE' })
  expect(mid).toMatchObject({ games: 5, trend: { games: 5 } })
  expect(mid.groups).toMatchObject([{ key: 'MIDDLE', games: 5 }])
  expect(await count({ queue: 'flex' })).toBe(4)
  expect(await count({ queue: 'solo', role: 'TOP' })).toBe(1)
})

it('@spec STAT-007.S3 STAT-007.S6 filters by period, and says when nothing matches', async () => {
  // The hour makes up for the time that passes while they are loaded.
  for (const days of [1, 29, 31, 59, 61, 400]) world.riot.play([a], { startedAt: world.now() - days * DAY + HOUR, minutes: 14 })
  await world.add('A#EUW')
  expect(await count({ period: 'days30' })).toBe(2)
  expect(await count({ period: 'days60' })).toBe(4)
  expect(await count({ period: 'all' })).toBe(6)
  expect(await count({ queue: 'flex' })).toBe('filtered')
  expect(await world.service.getOverview({ ...ALL_GAMES, queue: 'flex' }, 20)).toEqual({ kind: 'empty', reason: 'filtered' })
  // Without any game the filters are not to blame (STAT-006).
  await world.service.selectAccounts([])
  expect(await count({ queue: 'flex' })).toBe('noneTicked')
})

it('@spec STAT-008.S1 STAT-008.S2 STAT-008.S3 a season is the main number of the current patch', async () => {
  const [first, middle, latest] = [{ patch: '15.24' }, { patch: '16.1' }, { patch: '16.24' }]
  world.riot.fault = (host) => (host === 'dragon' ? { status: 503 } : undefined)
  play([first, middle, latest])
  await world.add('A#EUW')
  expect((await world.state()).status.patch).toBeNull()
  expect(await count({ period: 'season' })).toBe(2)

  world.riot.fault = undefined
  await world.update()
  expect((await world.state()).status.patch).toBe('16.24')
  expect(await count({ period: 'season' })).toBe(2)

  world.riot.patch = '17.1.1'
  world.pass(2 * DAY)
  await world.update()
  expect(await count({ period: 'season' })).toBe('filtered')
  expect(await count({ period: 'all' })).toBe(3)
  play([{ patch: '17.1' }])
  await world.update()
  expect(await count({ period: 'season' })).toBe(1)
  // A game on a newer patch than the known one shows that its season has begun.
  play([{ patch: '18.1' }])
  await world.update()
  expect((await world.state()).status.patch).toBe('17.1')
  expect(await count({ period: 'season' })).toBe(1)
})

it('@spec STAT-009.S2 STAT-009.S3 averages the gold of the games in which it is known', async () => {
  play([{ gold: 300, minutes: 30 }, { gold: -100, minutes: 30 }, {}])
  await world.add('A#EUW')
  const gold = (await world.overview()).numbers.find(({ measure }) => measure === 'gold')
  expect(gold).toEqual({ measure: 'gold', digits: 0, games: 2, all: 100, last: null, difference: null })
  const none = await world.overview(20, { period: 'all' })
  expect(none.games).toBe(3)

  const b = world.riot.player('B')
  play([{}, {}], b)
  const [idB] = await world.add('B#EUW')
  await world.service.selectAccounts([idB!])
  expect((await world.overview()).numbers.find(({ measure }) => measure === 'gold')).toMatchObject({ games: 0, all: null })
  expect((await world.statistics('role')).groups.every(({ gold }) => gold === null)).toBe(true)
})

/** Newest first, like the app keeps them. */
const games = (count: number, change: (index: number) => Partial<Game> = () => ({})): Game[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `g${index}`,
    accountId: 'a',
    queue: 'solo',
    patch: '16.24',
    startedAt: 1_000_000 - index,
    seconds: 1_800,
    role: 'TOP',
    champion: { id: 1, name: 'Ahri' },
    opponent: null,
    win: index % 2 === 0,
    kills: 1,
    deaths: 1,
    assists: 1,
    cs: 100,
    vision: 10,
    gold: null,
    ...change(index),
  }))

it('@spec STAT-010.S1 STAT-010.S3 every point covers 20 games, and the last one is the "last 20"', async () => {
  // 40 lost, then 20 won.
  play([...results(0, 40), ...results(20, 20)])
  await world.add('A#EUW')
  const { trend, numbers } = await world.overview(60)
  expect(trend.points).toHaveLength(41)
  expect(trend.points.map(({ value }) => value)).toEqual([...Array(21).fill(0), ...Array.from({ length: 20 }, (_, i) => (i + 1) * 5)])
  expect(trend.points.at(-1)!.value).toBe(numbers[0]!.last)
  expect(trend.average).toBe(numbers[0]!.all)
  expect(trend.points.at(-1)!.at).toBe((await world.overview()).recent[0]!.startedAt)
  expect(trend.points.map(({ at }) => at)).toEqual(trend.points.map(({ at }) => at).sort((x, y) => x - y))
})

it('@spec STAT-009.S4 compares only when enough games have a value', () => {
  /** 60 games; the gold is known in the newest `count` ones. */
  const gold = (count: number) =>
    keyNumbers(games(60, (i) => ({ gold: i < count ? (i < 20 ? 100 : 0) : null }))).numbers.find(({ measure }) => measure === 'gold')
  expect(gold(19)).toMatchObject({ games: 19, all: 100, last: null, difference: null })
  expect(gold(20)).toMatchObject({ games: 20, all: 100, last: 100, difference: null })
  expect(gold(39)).toMatchObject({ games: 39, all: 51, last: 100, difference: null })
  expect(gold(40)).toMatchObject({ games: 40, all: 50, last: 100, difference: 50 })
  // The last 20 are the last ones with a value, not the last ones played.
  const some = games(60, (i) => ({ gold: i % 3 ? null : i < 30 ? 90 : 30 }))
  expect(keyNumbers(some).numbers.find(({ measure }) => measure === 'gold')).toMatchObject({ games: 20, last: 60 })
})

it('rounds a minus like a plus', () => {
  const gold = (value: number) => trend([...games(1, () => ({ gold: value })), ...games(1, () => ({ gold: 0 }))], 'gold').average
  expect([gold(5), gold(-5), gold(-0.4)]).toEqual([3, -3, 0])
})

it('@spec STAT-010.S5 STAT-009.S4 needs 21 games with a value', () => {
  expect(trend(games(20), 'winRate')).toMatchObject({ games: 20, points: [], average: 50 })
  expect(trend(games(21), 'winRate').points).toHaveLength(2)
  const some = games(60, (i) => ({ gold: i % 3 === 0 ? 600 : null }))
  expect(trend(some, 'gold')).toMatchObject({ games: 20, points: [], average: 600 })
  expect(trend([...some, ...games(3, () => ({ gold: 0 }))], 'gold').points.map(({ value }) => value)).toEqual([510, 540, 570, 600])
  expect(trend(games(5), 'gold')).toMatchObject({ games: 0, average: null, points: [] })
})

it('@spec STAT-010.S1 draws a long line with fewer points, but always the newest one', () => {
  for (const count of [218, 219, 220, 1_000, 5_000]) {
    const { points } = trend(games(count), 'winRate')
    expect(points).toHaveLength(Math.min(200, count - 19))
    expect(new Set(points.map(({ at }) => at)).size).toBe(points.length)
    expect(points.at(-1)!.at).toBe(1_000_000)
    // The first point is the 20th game ever.
    expect(points[0]!.at).toBe(1_000_000 - (count - 20))
  }
})

it('@spec STAT-012.S1 STAT-012.S2 STAT-011.S1 groups by champion, calculated from the sums', async () => {
  play([
    { championId: 62, win: true, kills: 6, deaths: 1, assists: 7, cs: 200, minutes: 25, vision: 30, gold: 500 },
    { championId: 62, win: false, kills: 0, deaths: 5, assists: 3, cs: 100, minutes: 20, vision: 6, gold: -100 },
    ...[103, 122, 20, 7, 59, 266, 64, 412].flatMap((championId, i) => many(9 - i, { championId })),
  ])
  await world.add('A#EUW')
  await world.update()
  expect(await row('champion', 62)).toEqual({
    key: '62',
    champion: { id: 62, name: 'Wukong' },
    games: 2,
    wins: 1,
    losses: 1,
    winRate: 50,
    kda: 2.67,
    cs: 6.7,
    gold: 200,
    vision: 0.8,
    last: [true, false],
  })
  const { mostPlayed } = await world.overview()
  expect(mostPlayed.map(({ champion, games }) => [champion!.id, games])).toEqual([
    [103, 9],
    [122, 8],
    [20, 7],
    [7, 6],
    [59, 5],
    [266, 4],
    [64, 3],
  ])
  for (const grouping of ['champion', 'role', 'opponent', 'account', 'queue'] as const) {
    const { games, groups } = await world.statistics(grouping)
    expect(games).toBe(46)
    expect(groups.reduce((sum, group) => sum + group.games, 0), grouping).toBe(46)
  }
})

it('@spec STAT-012.S2 STAT-012.S3 groups by role, opponent, account and queue', async () => {
  const b = world.riot.player('B')
  play([{ role: 'MIDDLE', queue: 440 }, { role: 'MIDDLE' }, { role: '' }, { role: '' }, { role: '' }])
  play([{ role: 'TOP' }], b)
  const [idA, idB] = await world.add('A#EUW', 'B#EUW')
  const keys = async (grouping: Parameters<World['statistics']>[0]) =>
    Object.fromEntries((await world.statistics(grouping)).groups.map(({ key, games }) => [key, games]))
  expect(await keys('role')).toEqual({ MIDDLE: 2, TOP: 1, '': 3 })
  expect(await keys('account')).toEqual({ [idA!]: 5, [idB!]: 1 })
  expect(await keys('queue')).toEqual({ solo: 5, flex: 1 })
  const { groups } = await world.statistics('opponent')
  expect(groups.find(({ key }) => key === '')).toMatchObject({ champion: null, games: 3 })
  for (const { key, champion } of groups) if (key) expect(String(champion!.id)).toBe(key)
})

it('@spec STAT-012.S2 a game counts once, even if Riot gave two opponents the same role', async () => {
  play([{ role: 'TOP' }, { role: 'TOP' }])
  world.riot.fault = (_host, path) => {
    const id = /(\w+_\d+)$/.exec(path)?.[1]
    if (!id) return
    const answer = JSON.parse(world.riot.matchText(id, KEY)) as { info: { participants: { teamId: number; teamPosition: string }[] } }
    for (const player of answer.info.participants) if (player.teamId === 200) player.teamPosition = 'TOP'
    return { status: 200, body: JSON.stringify(answer) }
  }
  await world.add('A#EUW')
  const { games, recent } = await world.overview()
  expect(games).toBe(2)
  expect(recent).toHaveLength(2)
  expect((await world.statistics('opponent')).groups.reduce((sum, group) => sum + group.games, 0)).toBe(2)
})

it('shows the last ten results of a group, the newest at the end', () => {
  const [group] = groupGames(games(30, (index) => ({ win: index < 3 })), 'champion')
  expect(group!.last).toEqual([...Array(7).fill(false), true, true, true])
  expect(groupGames(games(4), 'champion')[0]!.last).toEqual([false, true, false, true])
})

it('@spec STAT-013.S1 STAT-013.S2 STAT-013.S3 sorts by every column in both directions', () => {
  const group = (key: string, games: number, winRate: number, gold: number | null, last: boolean[] = []): Group => ({
    ...{ key, champion: null, games, wins: 0, losses: 0, winRate, kda: 1, cs: 1, gold, vision: 1, last },
  })
  const groups = [group('Ahri', 5, 50, null, [true]), group('Zed', 9, 40, -200), group('Jinx', 5, 60, 300, [true, true]), group('Vi', 2, 50, null)]
  const order = (...by: [Parameters<typeof sortGroups>[1], boolean]) => sortGroups(groups, ...by, ({ key }) => key).map(({ key }) => key)
  expect(order('games', true)).toEqual(['Zed', 'Ahri', 'Jinx', 'Vi'])
  expect(order('games', false)).toEqual(['Vi', 'Ahri', 'Jinx', 'Zed'])
  expect(order('winRate', true)).toEqual(['Jinx', 'Ahri', 'Vi', 'Zed'])
  expect(order('name', false)).toEqual(['Ahri', 'Jinx', 'Vi', 'Zed'])
  expect(order('name', true)).toEqual(['Zed', 'Vi', 'Jinx', 'Ahri'])
  expect(order('gold', true)).toEqual(['Jinx', 'Zed', 'Ahri', 'Vi'])
  expect(order('gold', false)).toEqual(['Zed', 'Jinx', 'Ahri', 'Vi'])
  expect(order('last', true)).toEqual(['Jinx', 'Ahri', 'Zed', 'Vi'])
})

it('puts round numbers on an axis', () => {
  const none: [number, number] = [-Infinity, Infinity]
  expect(axisFor([42, 58.3], [0, 100])).toEqual({ low: 40, high: 60, ticks: [40, 45, 50, 55, 60], digits: 0 })
  expect(axisFor([2.31, 2.9], [0, Infinity])).toEqual({ low: 2.2, high: 3, ticks: [2.2, 2.4, 2.6, 2.8, 3], digits: 1 })
  expect(axisFor([-420, 380], none)).toEqual({ low: -600, high: 400, ticks: [-600, -400, -200, 0, 200, 400], digits: 0 })
  // A flat line gets room on both sides, but not beyond what is possible.
  expect(axisFor([100, 100], [0, 100])).toMatchObject({ low: 90, high: 100 })
  expect(axisFor([0, 0], [0, 100])).toMatchObject({ low: 0, high: 1 })
  expect(axisFor([0, 0], none)).toMatchObject({ low: -1, high: 1 })
  for (let i = 0; i < 2_000; i++) {
    const values = [Math.sin(i) * 10 ** (i % 5), Math.cos(i * 7) * 10 ** (i % 4)]
    const { low, high, ticks } = axisFor(values, none)
    expect(low).toBeLessThanOrEqual(Math.min(...values) + 1e-6)
    expect(high).toBeGreaterThanOrEqual(Math.max(...values) - 1e-6)
    expect(ticks.length).toBeGreaterThan(1)
    expect(ticks.length).toBeLessThan(8)
  }
})
