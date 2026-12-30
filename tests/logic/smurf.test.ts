import { expect, it } from 'vitest'
import { levelLimit, smurfOf, smurfPlayer } from '../../src/core/smurf'
import type { Rank } from '../../src/core/types'
import { readMatch } from '../../src/sources/riot'
import { createWorld, DAY, KEY } from './world'

const rank = (tier: string, division = 'IV'): Rank => ({ tier, division, points: 0 })
const sign = (tier: string, level: number | null, division?: string) => smurfOf({ rank: rank(tier, division), level })?.sign ?? null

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
  expect([smurfOf({ rank: null, level: 40 }), sign('DIAMOND', null)]).toEqual([null, null])
})

it('@spec SCOUT-036.S1 SCOUT-036.S2 SCOUT-036.S4 a player is judged by the highest rank and the highest level of all accounts', () => {
  const low = { rank: rank('DIAMOND', 'II'), level: 80 }
  expect(smurfPlayer([low])).toEqual({ sign: 'sure', ...low })
  expect(smurfPlayer([low, { rank: rank('GOLD'), level: 60 }])).toEqual({ sign: 'sure', ...low })
  // The main account is there, with or without a rank.
  expect(smurfPlayer([low, { rank: rank('PLATINUM'), level: 400 }])).toBeNull()
  expect(smurfPlayer([{ rank: null, level: 400 }, low])).toBeNull()
  // Its games are not loaded yet, so it may be the main account.
  expect(smurfPlayer([low, { rank: null, level: null }])).toBeNull()
  expect(smurfPlayer([])).toBeNull()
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
