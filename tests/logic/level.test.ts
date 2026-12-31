// The level of an account, and which one of a player is the main one. spec: STAT-028, STAT-031
import { expect, it } from 'vitest'
import { mainAccount } from '../../src/core/smurf'
import type { Rank } from '../../src/core/types'
import { createWorld, KEY } from './world'

it('@spec STAT-031 the main account is the one whose level fits its rank, else the one with the highest level', () => {
  const rank = (tier: Rank['tier']): Rank => ({ tier, division: 'II', points: 0 })
  const account = (name: string, level: number | null, tier: Rank['tier'] | null) => ({ name, level, rank: tier ? rank(tier) : null, solo: { games: 0, wins: 0 } })
  // The second is new for its rank, although its level is higher than none of a third.
  expect(mainAccount([account('new', 90, 'DIAMOND'), account('old', 80, 'GOLD')])!.name).toBe('old')
  expect(mainAccount([account('a', 120, 'GOLD'), account('b', 300, 'GOLD')])!.name).toBe('b')
  expect(mainAccount([account('a', 40, 'DIAMOND'), account('b', 60, 'DIAMOND')])!.name).toBe('b')
  expect(mainAccount([account('none', null, null)])).toBeNull()
})

it('@spec STAT-028.S1 STAT-028.S2 every account has its own level, and none before its first stored game', async () => {
  const world = createWorld()
  try {
    await world.service.submitKey(KEY)
    const player = world.riot.player('Rowan')
    player.level = 233
    world.riot.player('Birke')
    world.riot.play([player])
    await world.add('Rowan#EUW', 'Birke#EUW')
    expect((await world.state()).accounts.map(({ level }) => level)).toEqual([233, null])
  } finally {
    await world.close()
  }
})
