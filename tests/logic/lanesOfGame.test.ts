import { describe, expect, it } from 'vitest'
import { GAME_NUMBERS, type GameNumber, type NumbersOfGame } from '../../src/core/game'
import { lanesOfGame, leadIn } from '../../src/core/lanesOfGame'
import { ROLES } from '../../src/core/match'

const numbers = Object.fromEntries(GAME_NUMBERS.map((name) => [name, 0])) as Record<GameNumber, number | null>
const game: NumbersOfGame = { seconds: 1_800, players: Array.from({ length: 10 }, (_, i) => ({ number: i + 1, side: i < 5 ? 100 : 200, role: ROLES[i % 5]!, numbers })) }
const [me, enemy] = [game.players[2]!, game.players[7]!]
/** Gold at 15 minutes of top, jungle, mid, ADC and support, for both teams. Every other minute has nothing. */
const course = (gold: number[], minutes = 30) => {
  const times = [...Array.from({ length: minutes }, (_, minute) => minute * 60_017), minutes * 60_000 + 500]
  const of = (i: number, by: number) => times.map((_, minute) => (minute === 15 || (minutes < 15 && minute === minutes) ? gold[i]! * by : 0))
  return { times, players: gold.map((_, i) => ({ number: i + 1, gold: of(i, 1), xp: of(i, 2), cs: of(i, 0.01), level: of(i, 0) })) }
}
const GOLD = [7_000, 5_600, 5_500, 6_000, 4_000, 5_000, 5_200, 6_000, 6_400, 4_400]
const short = (found: ReturnType<typeof lanesOfGame>) => found?.lanes.map(({ lane, gold, lead }) => `${lane} ${gold} ${lead}`)

describe('the lanes at 15 minutes', () => {
  it('@spec GAME-008.S1 GAME-008.S3 says for each lane who led by how much, from my side', () => {
    const found = lanesOfGame(game, me, course(GOLD))
    expect(found?.minute).toBe(15)
    expect(short(found)).toEqual(['TOP 2000 farAhead', 'JUNGLE 400 even', 'MIDDLE -500 behind', 'BOTTOM -800 even'])
    expect(found!.lanes[0]).toMatchObject({ xp: 4_000, cs: 20 })
    expect(found!.lanes[3]!.mine.map(({ number }) => number)).toEqual([4, 5])
    expect(short(lanesOfGame(game, enemy, course(GOLD)))).toEqual(['TOP -2000 farBehind', 'JUNGLE -400 even', 'MIDDLE 500 ahead', 'BOTTOM 800 even'])
  })

  it('@spec GAME-008.S2 has its own limits for two players', () => {
    expect([0, 499, -499, 500, -500, 1_499, 1_500, -1_500].map((gold) => leadIn('TOP', gold))).toEqual(['even', 'even', 'even', 'ahead', 'behind', 'ahead', 'farAhead', 'farBehind'])
    expect([999, 1_000, 2_499, -2_500].map((gold) => leadIn('BOTTOM', gold))).toEqual(['even', 'ahead', 'ahead', 'farBehind'])
  })

  it('@spec GAME-008.S4 takes the last minute of a shorter game', () => {
    const found = lanesOfGame(game, me, course(GOLD, 11))
    expect(found?.minute).toBe(11)
    expect(found?.lanes[0]?.gold).toBe(2_000)
  })

  it('@spec GAME-008.S5 says nothing without lanes, or when somebody is missing', () => {
    expect(lanesOfGame({ ...game, players: game.players.map((player) => ({ ...player, role: null })) }, me, course(GOLD))).toBeNull()
    const some = course(GOLD)
    expect(lanesOfGame(game, me, { ...some, players: some.players.slice(1) })).toBeNull()
    expect(lanesOfGame(game, me, { times: [], players: some.players })).toBeNull()
  })
})
