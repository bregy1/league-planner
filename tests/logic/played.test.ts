// Level and games played on a profile. spec: STAT-028, STAT-029
import { expect, it } from 'vitest'
import { playedGames } from '../../src/core/played'
import { mainAccount } from '../../src/core/smurf'
import type { Game } from '../../src/core/stats'
import type { Rank } from '../../src/core/types'
import { TOURNAMENT } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY } from './world'

/** A day of the month at noon, by the clock of this PC. */
const at = (month: number, day: number, year = 2026) => new Date(year, month - 1, day, 12).getTime()
const NOW = at(12, 31)
const game = (startedAt: number, win: boolean, queue: Game['queue'] = 'solo', seconds = 1800) => ({ startedAt, win, queue, seconds }) as Game
/** The newest first, as the games of a page are. */
const games = (...list: Game[]) => list.toSorted((a, b) => b.startedAt - a.startedAt)
const monday = (month: number, day: number) => new Date(2026, month - 1, day).getTime()

it('@spec STAT-029.S1 counts won and lost by week, from Monday, and a week without a game keeps its place', () => {
  // Sunday the 6th, Monday the 7th, and two weeks later.
  const { by, choices } = playedGames(games(game(at(12, 6), true), game(at(12, 7), false), game(at(12, 22), true)), 'season', NOW)
  expect(by).toBe('week')
  expect(choices.all!.spans.map(({ from, games, wins }) => [from, games, wins])).toEqual([
    [monday(11, 30), 1, 1],
    [monday(12, 7), 1, 0],
    [monday(12, 14), 0, 0],
    [monday(12, 21), 1, 1],
    [monday(12, 28), 0, 0],
  ])
})

it('@spec STAT-029.S1 a number of days is the whole axis, and beyond half a year the bars are months', () => {
  expect(playedGames(games(game(at(12, 30), true)), 'days30', NOW).choices.all!.spans[0]!.from).toBe(monday(11, 30))
  const { by, choices } = playedGames(games(game(at(11, 15, 2025), true), game(at(1, 2), false)), 'all', NOW)
  expect(by).toBe('month')
  expect(choices.all!.spans).toHaveLength(14)
  expect(choices.all!.spans[0]).toMatchObject({ from: new Date(2025, 10, 1).getTime(), games: 1, wins: 1 })
  expect(choices.all!.spans[2]).toMatchObject({ from: new Date(2026, 0, 1).getTime(), games: 1, wins: 0 })
})

it('@spec STAT-029.S4 sums hours, days with a game and the longest streaks', () => {
  const day = (hour: number, win: boolean, on = 20) => game(new Date(2026, 11, on, hour).getTime(), win)
  const list = games(day(10, true), day(11, true), day(12, true), day(13, false), day(10, false, 22), day(11, true, 22))
  expect(playedGames(list, 'season', NOW).choices.all).toMatchObject({ games: 6, wins: 4, seconds: 6 * 1800, days: 2, longestWins: 3, longestLosses: 2 })
})

it('@spec STAT-029.S3 STAT-029.S6 has one count for each queue with games, on the same weeks', () => {
  const { choices } = playedGames(games(game(at(12, 1), true, 'flex'), game(at(12, 29), false, 'solo'), game(at(12, 29), true, 'tournament')), 'season', NOW)
  expect(Object.keys(choices).toSorted()).toEqual(['all', 'flex', 'solo', 'tournament'])
  expect(choices.solo!.spans).toHaveLength(choices.all!.spans.length)
  expect(choices.solo).toMatchObject({ games: 1, wins: 0, longestWins: 0, longestLosses: 1 })
  expect(playedGames([], 'season', NOW).choices).toEqual({})
})

it('@spec STAT-029.S1 is counted at once for 5,000 games', () => {
  const many = games(...Array.from({ length: 5_000 }, (_, i) => game(NOW - i * 2 * HOUR, i % 2 === 0, i % 3 ? 'solo' : 'flex')))
  const began = performance.now()
  expect(playedGames(many, 'all', NOW).choices.all!.games).toBe(5_000)
  // A share of the 200 ms a profile may take to open (NFR-PERF-001).
  expect(performance.now() - began).toBeLessThan(150)
})

it('@spec STAT-028.S1 takes the level of the main account, which is the one whose level fits its rank, else the highest', () => {
  const rank = (tier: Rank['tier']): Rank => ({ tier, division: 'II', points: 0 })
  const account = (name: string, level: number | null, tier: Rank['tier'] | null) => ({ name, level, rank: tier ? rank(tier) : null, solo: { games: 0, wins: 0 } })
  // The second is new for its rank, although its level is higher than none of a third.
  expect(mainAccount([account('new', 90, 'DIAMOND'), account('old', 80, 'GOLD')])!.name).toBe('old')
  expect(mainAccount([account('a', 120, 'GOLD'), account('b', 300, 'GOLD')])!.name).toBe('b')
  expect(mainAccount([account('a', 40, 'DIAMOND'), account('b', 60, 'DIAMOND')])!.name).toBe('b')
  expect(mainAccount([account('none', null, null)])).toBeNull()
})

it('@spec STAT-028.S2 STAT-029.S3 STAT-029.S6 an overview counts the games of the period, whatever queue the page shows', async () => {
  const world = createWorld()
  try {
    await world.service.submitKey(KEY)
    const player = world.riot.player('Rowan')
    player.level = 233
    world.riot.player('Birke')
    world.riot.play([player], { queue: 440, startedAt: world.now() - 40 * DAY })
    world.riot.play([player], { queue: TOURNAMENT, startedAt: world.now() - DAY })
    await world.add('Rowan#EUW', 'Birke#EUW')
    const { accounts } = await world.state()
    expect(accounts.map(({ level }) => level)).toEqual([233, null])

    const found = await world.service.getOverview({ period: 'season', queue: 'flex', role: null }, 20)
    expect(found.played!.choices.all!.games).toBe(2)
    expect(found.played!.choices.tournament!.games).toBe(1)
    // Also when the filters leave no game for the page.
    const none = await world.service.getOverview({ period: 'days30', queue: 'flex', role: null }, 20)
    expect(none).toMatchObject({ kind: 'empty', reason: 'filtered' })
    expect(none.played!.choices.flex).toBeUndefined()
    expect(none.played!.choices.all!.games).toBe(1)
  } finally {
    await world.close()
  }
})
