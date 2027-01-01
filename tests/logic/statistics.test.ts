import { beforeEach, expect, it } from 'vitest'
import { groupGames, type Game } from '../../src/core/stats'
import type { Filters } from '../../src/core/types'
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
  const answer = await world.service.getOverview({ ...ALL_GAMES, ...filters }, 20)
  return answer.kind === 'numbers' ? answer.games : answer.reason
}

it('@spec STAT-007.S2 STAT-007.S5 STAT-001.S3 every number follows the filters', async () => {
  const first = world.now() - 50 * HOUR
  play([...many(5, { queue: 420, role: 'MIDDLE', win: true }), { queue: 420, role: 'TOP', win: false, startedAt: first }])
  play(many(4, { queue: 440, role: 'TOP', win: false }))
  await world.add('A#EUW')

  const solo = await world.overview(20, { queue: 'solo' })
  expect(solo).toMatchObject({ accounts: 1, games: 6, since: first, wins: 5, losses: 1 })
  expect(solo.recent).toHaveLength(6)
  expect(solo.recent.every(({ queue }) => queue === 'solo')).toBe(true)
  expect(solo.mostPlayed.reduce((sum, { games }) => sum + games, 0)).toBe(6)
  // The overview does not show the role, so it does not use it either.
  expect(await world.overview(20, { role: 'MIDDLE' })).toMatchObject({ games: 10 })

  expect(await count({ queue: 'flex' })).toBe(4)
})

it('@spec STAT-007.S3 STAT-007.S6 filters by period, and says when nothing matches', async () => {
  // The hour makes up for the time that passes while they are loaded.
  for (const days of [1, 29, 31, 59, 61, 400]) world.riot.play([a], { startedAt: world.now() - days * DAY + HOUR, minutes: 14 })
  await world.add('A#EUW')
  expect(await count({ period: 'days30' })).toBe(2)
  expect(await count({ period: 'days60' })).toBe(4)
  expect(await count({ period: 'all' })).toBe(6)
  expect(await count({ queue: 'flex' })).toBe('filtered')
  expect(await world.service.getOverview({ ...ALL_GAMES, queue: 'flex' }, 20)).toMatchObject({ kind: 'empty', reason: 'filtered' })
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
  play([{ championId: 103, gold: 300, minutes: 30 }, { championId: 103, gold: -100, minutes: 30 }, { championId: 103 }])
  await world.add('A#EUW')
  const gold = async () => (await world.champion(103)).numbers.find(({ measure }) => measure === 'gold')
  expect(await gold()).toMatchObject({ games: 2, value: 100 })
  expect((await world.overview()).mostPlayed).toMatchObject([{ games: 3, gold: 100 }])

  const b = world.riot.player('B')
  play([{ championId: 103 }, { championId: 103 }], b)
  const [idB] = await world.add('B#EUW')
  await world.service.selectAccounts([idB!])
  expect(await gold()).toMatchObject({ games: 0, value: null })
  expect((await world.overview()).mostPlayed).toMatchObject([{ games: 2, gold: null }])
})

/** Newest first, like the app keeps them. */
const games = (count: number, change: (index: number) => Partial<Game> = () => ({})): Game[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `g${index}`,
    matchId: `m${index}`,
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

it('rounds a minus like a plus', () => {
  const gold = (value: number) => groupGames([...games(1, () => ({ gold: value })), ...games(1, () => ({ gold: 0 }))], 'champion')[0]!.gold
  expect([gold(5), gold(-5), gold(-0.4)]).toEqual([3, -3, 0])
})

it('@spec STAT-011.S1 the champions by games, calculated from the sums', async () => {
  play([
    { championId: 62, win: true, kills: 6, deaths: 1, assists: 7, cs: 200, minutes: 25, vision: 30, gold: 500 },
    { championId: 62, win: false, kills: 0, deaths: 5, assists: 3, cs: 100, minutes: 20, vision: 6, gold: -100 },
    ...[103, 122, 20, 7, 59, 266, 64, 412].flatMap((championId, i) => many(9 - i, { championId })),
  ])
  await world.add('A#EUW')
  await world.update()
  const { mostPlayed } = await world.overview()
  expect(mostPlayed.at(-1)).toEqual({
    key: '62',
    champion: { id: 62, name: 'Wukong' },
    games: 2,
    winRate: 50,
    kda: 2.67,
    score: { kills: 3, deaths: 3, assists: 5 },
    gold: 200,
  })
  expect(mostPlayed.map(({ champion, games }) => [champion!.id, games])).toEqual([
    [103, 9],
    [122, 8],
    [20, 7],
    [7, 6],
    [59, 5],
    [266, 4],
    [64, 3],
    // Thresh comes before Wukong.
    [412, 2],
    [62, 2],
  ])
})

it('a game counts once, even if Riot gave two opponents the same role', async () => {
  play([{ role: 'TOP', championId: 103 }, { role: 'TOP', championId: 103 }])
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
  const { wins, losses } = await world.champion(103)
  expect(wins + losses).toBe(2)
})
