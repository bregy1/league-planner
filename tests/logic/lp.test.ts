import { expect, test } from 'vitest'
import { allPoints, lpOfGames, MOST_TOGETHER, type RankLook } from '../../src/core/lp'

const MINUTE = 60_000
type Short = [minute: number, tier: string, division: string, points: number, games: number, season?: number]
const looks = (...all: Short[]): RankLook[] =>
  all.map(([minute, tier, division, points, games, season = 16]) => ({ at: minute * MINUTE, tier, division, points, games, season }))
/** Each game by the minute in which it ended. */
const ended = (...minutes: number[]) => minutes.map((minute) => ({ id: `at ${minute}`, endedAt: minute * MINUTE }))
const lp = (...args: Parameters<typeof lpOfGames>) => Object.fromEntries(lpOfGames(...args))
const alone = (points: number) => ({ points, games: 1 })

test('@spec STAT-045.S1 one game between two looks gets what the rank has changed by', () => {
  const seen = looks([0, 'DIAMOND', 'II', 30, 100], [60, 'DIAMOND', 'II', 52, 101], [120, 'DIAMOND', 'II', 34, 102])
  expect(lp(seen, ended(40, 110))).toEqual({ 'at 40': alone(22), 'at 110': alone(-18) })
  // In whatever order they come.
  expect(lp(seen.toReversed(), ended(110, 40))).toEqual({ 'at 40': alone(22), 'at 110': alone(-18) })
})

test('@spec STAT-045.S2 across a division and a tier, up and down', () => {
  expect(lp(looks([0, 'DIAMOND', 'I', 80, 10], [60, 'MASTER', 'I', 5, 11]), ended(40))).toEqual({ 'at 40': alone(25) })
  expect(lp(looks([0, 'DIAMOND', 'II', 0, 10], [60, 'DIAMOND', 'III', 75, 11]), ended(40))).toEqual({ 'at 40': alone(-25) })
  expect(lp(looks([0, 'EMERALD', 'I', 90, 10], [60, 'DIAMOND', 'IV', 12, 11]), ended(40))).toEqual({ 'at 40': alone(22) })
  // From Master on all tiers share one count.
  expect(lp(looks([0, 'MASTER', 'I', 490, 10], [60, 'GRANDMASTER', 'I', 511, 11]), ended(40))).toEqual({ 'at 40': alone(21) })
  expect(allPoints({ tier: 'IRON', division: 'IV', points: 0 })).toBe(0)
})

test('@spec STAT-045.S3 several games between two looks share their sum', () => {
  const seen = looks([0, 'GOLD', 'II', 10, 50], [200, 'GOLD', 'II', 51, 53])
  const together = { points: 41, games: 3 }
  expect(lp(seen, ended(40, 90, 150))).toEqual({ 'at 40': together, 'at 90': together, 'at 150': together })
})

test('@spec STAT-045.S4 nothing without a look before, with a game that is not loaded yet, or with too many together', () => {
  expect(lp([], ended(40))).toEqual({})
  expect(lp(looks([60, 'GOLD', 'II', 10, 50]), ended(40, 90))).toEqual({})
  // Riot counts two, and one of them is stored.
  const missing = looks([0, 'GOLD', 'II', 10, 50], [100, 'GOLD', 'II', 50, 52], [160, 'GOLD', 'II', 70, 53])
  expect(lp(missing, ended(40, 150))).toEqual({ 'at 150': alone(20) })
  expect(lp(missing, ended(40, 90, 150))).toMatchObject({ 'at 40': { points: 40, games: 2 }, 'at 150': alone(20) })

  const many = Array.from({ length: MOST_TOGETHER }, (_, i) => i + 1)
  expect(Object.keys(lp(looks([0, 'GOLD', 'II', 0, 50], [99, 'GOLD', 'I', 0, 60]), ended(...many)))).toHaveLength(MOST_TOGETHER)
  expect(lp(looks([0, 'GOLD', 'II', 0, 50], [99, 'GOLD', 'I', 0, 61]), ended(...many, 50))).toEqual({})
})

test('@spec STAT-045.S1 Riot counts a game later than it ended: it gets its points all the same', () => {
  // The look a moment after the end still had a change from before, without the game.
  const late = looks([0, 'GOLD', 'II', 10, 50], [41, 'GOLD', 'II', 9, 50], [56, 'GOLD', 'II', 30, 51])
  expect(lp(late, ended(40))).toEqual({ 'at 40': alone(20) })
})

test('@spec STAT-045.S5 a new season between two looks', () => {
  expect(lp(looks([0, 'DIAMOND', 'I', 50, 300], [100, 'EMERALD', 'II', 20, 1, 17]), ended(40))).toEqual({})
  // Also when more was played by then than in the season before.
  expect(lp(looks([0, 'DIAMOND', 'I', 50, 3], [100, 'EMERALD', 'II', 20, 4, 17]), ended(40))).toEqual({})
  expect(lp(looks([0, 'DIAMOND', 'I', 50, 300], [100, 'EMERALD', 'II', 20, 1]), ended(40))).toEqual({})
})

test('@spec STAT-045.S6 LP that went without a game belong to none', () => {
  const dodged = looks([0, 'MASTER', 'I', 100, 50], [30, 'MASTER', 'I', 85, 50], [90, 'MASTER', 'I', 106, 51])
  expect(lp(dodged, ended(80))).toEqual({ 'at 80': alone(21) })
})
