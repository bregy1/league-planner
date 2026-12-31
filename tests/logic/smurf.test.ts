import { expect, it } from 'vitest'
import { besideSign, levelLimit, smurfOf, smurfPlayer } from '../../src/core/smurf'
import type { Rank } from '../../src/core/types'
import { readMatch } from '../../src/sources/riot'
import { createWorld, DAY, KEY } from './world'

const rank = (tier: string, division = 'IV'): Rank => ({ tier, division, points: 0 })
const NONE = { games: 0, wins: 0 }
const won = (wins: number, games: number) => ({ games, wins })
const sign = (tier: string, level: number | null, division?: string) => smurfOf({ rank: rank(tier, division), level, solo: NONE })?.sign ?? null
/** Without a rank or a level, so that only the win rate can say something. */
const byWins = (wins: number, games: number) => smurfOf({ rank: null, level: null, solo: won(wins, games) })?.sign ?? null
const account = (name: string, rankOf: Rank | null, level: number | null, solo = NONE) => ({ name, rank: rankOf, level, solo })

it('@spec ACC-015.S1 below level 100 from Platinum on it is as good as certain', () => {
  for (const tier of ['PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'CHALLENGER']) expect(sign(tier, 99)).toBe('sure')
  expect(sign('PLATINUM', 100)).toBe('likely')
  expect(sign('GOLD', 50)).toBe('likely')
})

it('@spec ACC-015.S2 level 200 at Diamond and 250 at Master are likely, one more is not', () => {
  expect([sign('DIAMOND', 200), sign('DIAMOND', 201)]).toEqual(['likely', null])
  expect([sign('MASTER', 250, 'I'), sign('MASTER', 251, 'I'), sign('CHALLENGER', 251, 'I')]).toEqual(['likely', null, null])
})

it('@spec ACC-015.S3 the limit rises with every division, and there is none below Gold', () => {
  expect(['GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER'].map((tier) => levelLimit(rank(tier)))).toEqual([50, 100, 150, 200, 250, 250])
  expect(['IV', 'III', 'II', 'I'].map((division) => levelLimit(rank('PLATINUM', division)))).toEqual([100, 112.5, 125, 137.5])
  expect([sign('SILVER', 30), sign('IRON', 1), sign('A NEW TIER', 1)]).toEqual([null, null, null])
})

it('@spec ACC-015.S5 without a rank or a level nothing is said', () => {
  expect([smurfOf({ rank: null, level: 40, solo: NONE }), sign('DIAMOND', null)]).toEqual([null, null])
})

it('@spec ACC-015.S7 from 20 solo games on, above 65% it is likely and above 80% sure, in whole percent', () => {
  expect([byWins(65, 100), byWins(66, 100), byWins(80, 100), byWins(81, 100)]).toEqual([null, 'likely', 'likely', 'sure'])
  expect([byWins(13, 20), byWins(14, 20), byWins(16, 20), byWins(17, 20)]).toEqual([null, 'likely', 'likely', 'sure'])
  // Shown as 66%, 65%, 81% and 80%.
  expect([byWins(131, 200), byWins(653, 1000), byWins(161, 200), byWins(804, 1000)]).toEqual(['likely', null, 'sure', 'likely'])
  // Whatever the level and the rank.
  expect(smurfOf({ rank: rank('IRON'), level: 900, solo: won(20, 20) })).toEqual({ sign: 'sure', level: null, wins: won(20, 20) })
})

it('@spec ACC-015.S8 19 solo games say nothing, even when all are won', () => {
  expect([byWins(19, 19), byWins(20, 20)]).toEqual([null, 'sure'])
})

it('@spec ACC-015.S4 ACC-015.S9 the surer sign wins, and both reasons are kept', () => {
  const at = rank('DIAMOND')
  expect(smurfOf({ rank: at, level: 150, solo: won(27, 30) })).toEqual({ sign: 'sure', level: { sign: 'likely', level: 150, rank: at }, wins: won(27, 30) })
  expect(smurfOf({ rank: at, level: 40, solo: won(21, 30) })).toEqual({ sign: 'sure', level: { sign: 'sure', level: 40, rank: at }, wins: won(21, 30) })
  expect(smurfOf({ rank: at, level: 40, solo: won(15, 30) })).toMatchObject({ level: { level: 40 }, wins: null })
})

it('@spec SCOUT-036.S1 one account with a low level for its rank marks the player', () => {
  const at = rank('DIAMOND', 'II')
  expect(smurfPlayer([account('Low', at, 80)])).toEqual({ whole: { sign: 'sure', level: { sign: 'sure', level: 80, rank: at }, wins: null }, beside: [] })
  // Together: the highest rank with the highest level of all, also when one of them alone says nothing.
  expect(smurfPlayer([account('Low', at, 80), account('Other', rank('GOLD'), 60)])).toMatchObject({ whole: { sign: 'sure', level: { level: 80 } }, beside: [] })
  expect(smurfPlayer([])).toEqual({ whole: null, beside: [] })
  expect(smurfPlayer([account('Main', at, 400)])).toEqual({ whole: null, beside: [] })
})

it('@spec SCOUT-036.S2 beside an account that may be the main one, each smurf account is named', () => {
  const low = account('Low', rank('DIAMOND', 'II'), 80)
  // With or without a rank.
  for (const main of [account('Main', rank('PLATINUM'), 400), account('Main', null, 400)]) {
    for (const accounts of [[low, main], [main, low]]) {
      const { whole, beside } = smurfPlayer(accounts)
      expect([whole, beside.map(({ name, sign }) => [name, sign])]).toEqual([null, [['Low', 'sure']]])
    }
  }
  const winner = account('Winner', null, 500, won(14, 20))
  const two = smurfPlayer([account('Main', null, 400), winner, low]).beside
  expect(two.map(({ name }) => name)).toEqual(['Winner', 'Low'])
  expect([besideSign(two), besideSign(two.slice(0, 1))]).toEqual(['sure', 'likely'])
})

it('@spec SCOUT-036.S4 an account whose level is not known counts as the main one, unless its win rate marks it', () => {
  const low = account('Low', rank('DIAMOND', 'II'), 80)
  expect(smurfPlayer([low, account('New', null, null)])).toMatchObject({ whole: null, beside: [{ name: 'Low' }] })
  expect(smurfPlayer([low, account('New', null, null, won(20, 20))])).toMatchObject({ whole: { sign: 'sure' }, beside: [] })
})

it('@spec SCOUT-036.S5 two marked accounts, one by its win rate, mark the player with the surer label', () => {
  const winner = account('Winner', rank('GOLD'), 500, won(27, 30))
  const likely = account('Low', rank('DIAMOND', 'II'), 150)
  for (const accounts of [[likely, winner], [winner, likely]]) {
    expect(smurfPlayer(accounts)).toEqual({ whole: { sign: 'sure', level: null, wins: won(27, 30) }, beside: [] })
  }
  const some = account('Some', null, null, won(14, 20))
  expect(smurfPlayer([some, account('Low', rank('DIAMOND', 'II'), 80)])).toMatchObject({ whole: { sign: 'sure', level: { level: 80 } } })
})

it('@spec ACC-015.S7 ACC-015.S8 the record is that of the stored, finished solo games, without flex', async () => {
  const world = createWorld()
  try {
    await world.service.submitKey(KEY)
    const a = world.riot.player('A')
    const play = (options: { queue?: number; win?: boolean; remake?: boolean }, times: number) => {
      for (let i = 0; i < times; i++) world.riot.play([a], { startedAt: world.now() - DAY, ...options })
    }
    play({}, 3)
    play({ win: false }, 2)
    play({ queue: 440 }, 4)
    play({ remake: true }, 1)
    await world.add('A#EUW')
    await world.update()
    expect((await world.service.getState()).accounts[0]!.solo).toEqual(won(3, 5))
    const ids = (await world.store.accounts()).map(({ id }) => id)
    const records = await world.store.records([...ids, 'nobody'])
    expect([...records].map(([id, { solo }]) => [id, solo])).toEqual([[ids[0], won(3, 5)], ['nobody', NONE]])

    // The answer is remembered, and a new match still counts at once.
    play({}, 2)
    await world.update()
    expect((await world.service.getState()).accounts[0]!.solo).toEqual(won(5, 7))
  } finally {
    await world.close()
  }
})

it('@spec ACC-015.S6 the level comes from the newest match, without asking Riot for it', async () => {
  const world = createWorld()
  try {
    await world.service.submitKey(KEY)
    const a = world.riot.player('A')
    a.rank = { tier: 'DIAMOND', rank: 'IV', leaguePoints: 10 }
    a.level = 150
    world.riot.play([a], { startedAt: world.now() - DAY })
    await world.add('A#EUW')
    await world.update()
    const level = async () => (await world.service.getState()).accounts[0]!.level
    expect(await level()).toBe(150)
    a.level = 170
    world.riot.play([a], { startedAt: world.now() })
    await world.update()
    expect(await level()).toBe(170)
    // An older one that is loaded later says nothing new.
    a.level = 120
    world.riot.play([a], { startedAt: world.now() - 2 * DAY })
    await world.update()
    expect(await level()).toBe(170)
    expect(world.riot.requests.some(({ path }) => path.includes('/summoner/'))).toBe(false)
  } finally {
    await world.close()
  }
})

it('@spec ACC-015.S6 a match without a level is stored all the same', () => {
  const world = createWorld()
  const id = world.riot.play([world.riot.player('A')])
  const answer = JSON.parse(world.riot.matchText(id, KEY)) as { info: { participants: { summonerLevel?: unknown }[] } }
  delete answer.info.participants[0]!.summonerLevel
  answer.info.participants[1]!.summonerLevel = 'many'
  answer.info.participants[2]!.summonerLevel = 0
  expect(readMatch(JSON.stringify(answer)).players.slice(0, 4).map(({ level }) => level)).toEqual([null, null, null, 400])
  return world.close()
})
