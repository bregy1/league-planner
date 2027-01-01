// What a profile of a player of a team is made of. spec: SCOUT-037
import { beforeEach, expect, it } from 'vitest'
import type { PlayerInput, TeamInput } from '../../src/core/team'
import { profileInputs } from '../../src/main/inputs'
import { createTeamService } from '../../src/main/teamService'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, HOUR, KEY, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld({ withTeams: true })
  await world.service.submitKey(KEY)
  return () => world.close()
})

function person(name: string, games = 0, options: GameOptions = {}): FakePlayer {
  const player = world.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  for (let i = games; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * HOUR, minutes: 14, ...options })
  return player
}
const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] },
  ...change,
})

/** Stores a team, loads what can be loaded, and gives its players back. */
async function team(players: PlayerInput[], kind: TeamInput['kind'] = 'enemy') {
  const service = createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: { start: () => {} } },
    ...{ clock: { now: world.now, wait: async () => {} }, changed: world.changed, reconnect: world.service.reconnectAccount },
  })
  const result = await service.saveTeam({ id: null, kind, name: kind === 'own' ? '' : 'Owls', region: 'euw1', players })
  if (!result.ok) throw new Error(result.reason)
  await world.idle()
  return (await world.store.teams.list()).find(({ id }) => id === result.id)!.players
}

async function overview(player: string, off: string[] = []) {
  const found = await world.service.getOverview(ALL_GAMES, 100, { player, off })
  if (found.kind !== 'numbers') throw new Error(found.reason)
  return found
}
const reason = async (player: string, off: string[] = []) => {
  const found = await world.service.getOverview(ALL_GAMES, 100, { player, off })
  return found.kind === 'empty' ? found.reason : found.kind
}

it('@spec SCOUT-037.S1 SCOUT-037.S2 every number follows the ticked accounts of the player, and nothing of the own ones counts', async () => {
  person('Mine', 4, { championId: 103 })
  await world.add('Mine#EUW')
  person('Ann', 3, { championId: 266 })
  person('Annsmurf', 2, { championId: 157 })
  person('Bob', 1)
  const [ann, bob] = await team([member('Ann', { riotIds: ['Ann#EUW', 'Annsmurf#EUW'] }), member('Bob')])

  const profile = (await world.service.getProfile(ann!.id))!
  expect(profile).toMatchObject({ name: 'Ann', me: false })
  expect(profile.accounts.map(({ name, rank, selected }) => [name, rank?.tier, selected])).toEqual([['Ann', 'GOLD', true], ['Annsmurf', 'GOLD', true]])
  expect(await overview(ann!.id)).toMatchObject({ accounts: 2, games: 5, recent: { length: 5 } })
  const off = [profile.accounts[0]!.id]
  const one = await overview(ann!.id, off)
  expect(one).toMatchObject({ accounts: 1, games: 2 })
  expect(one.mostPlayed.map(({ champion }) => champion!.id)).toEqual([157])
  // One account stands there in the same way.
  expect((await world.service.getProfile(bob!.id))!.accounts).toHaveLength(1)
  expect(await overview(bob!.id)).toMatchObject({ accounts: 1, games: 1 })
  // An account of somebody else that is named as not ticked changes nothing.
  expect(await overview(bob!.id, off)).toMatchObject({ games: 1 })
})

it('@spec SCOUT-037.S3 the page of a champion has the numbers of this player and the ticked accounts', async () => {
  person('Ann', 3, { championId: 266 })
  person('Annsmurf', 2, { championId: 266 })
  const [ann] = await team([member('Ann', { riotIds: ['Ann#EUW', 'Annsmurf#EUW'] })])
  const [first] = (await world.service.getProfile(ann!.id))!.accounts
  const page = (off: string[]) => world.service.getChampion(ALL_GAMES, 266, 'lane', 20, { player: ann!.id, off })
  expect(await page([])).toMatchObject({ kind: 'numbers', accounts: 2, games: 5 })
  expect(await page([first!.id])).toMatchObject({ kind: 'numbers', accounts: 1, games: 2 })
})

it('@spec SCOUT-037.S5 "me" has all own accounts, and ticks there leave those of the sidebar', async () => {
  person('Main', 3)
  person('Second', 2)
  const [main, second] = await world.add('Main#EUW', 'Second#EUW')
  const [me] = await team([member('Myself', { me: true, riotIds: [] })], 'own')
  await world.service.selectAccounts([main!])

  const profile = (await world.service.getProfile(me!.id))!
  expect(profile.me).toBe(true)
  expect(profile.accounts.map(({ id, selected }) => [id, selected])).toEqual([[main, true], [second, true]])
  expect(await overview(me!.id)).toMatchObject({ accounts: 2, games: 5 })
  expect(await overview(me!.id, [main!])).toMatchObject({ accounts: 1, games: 2 })
  expect((await world.state()).accounts.map(({ selected }) => selected)).toEqual([true, false])
  expect(await world.overview()).toMatchObject({ accounts: 1, games: 3 })
})

it('@spec SCOUT-037.S7 without a game it says whether games are still to come', async () => {
  person('Ann')
  person('Bob', 3)
  const [ann] = await team([member('Ann')])
  expect(await reason(ann!.id)).toBe('noGames')
  const [first] = (await world.service.getProfile(ann!.id))!.accounts
  expect(first).toMatchObject({ name: 'Ann', rank: { tier: 'GOLD' } })
  expect(await reason(ann!.id, [first!.id])).toBe('noneTicked')

  world.offline = true
  const [bob] = await team([member('Bob')])
  expect(await reason(bob!.id)).toBe('loading')
  expect((await world.service.getProfile(bob!.id))!.accounts).toHaveLength(1)

  // A player or a team that was deleted.
  expect(await world.service.getProfile('gone')).toBeNull()
  expect(await reason('gone')).toBe('noAccount')
})

it('@spec SCOUT-037 takes nothing from the screens but a player and the accounts that are not ticked', () => {
  expect(profileInputs.of.safeParse({ player: 'a', off: ['b'] }).success).toBe(true)
  expect(profileInputs.of.safeParse(null).success).toBe(true)
  for (const bad of [{ player: 'a' }, { player: 1, off: [] }, { player: 'a', off: [], accounts: ['x'] }, { player: 'a', off: ['x'.repeat(101)] }]) {
    expect(profileInputs.of.safeParse(bad).success).toBe(false)
  }
})

it('@spec STAT-045.S10 the games of somebody else show their LP in the same way', async () => {
  const ash = person('Ash', 1)
  const counted = (points: number, games: number) => ({ tier: 'GOLD', rank: 'II', leaguePoints: points, wins: games, losses: 0 })
  ash.rank = counted(45, 80)
  const [player] = await team([member('Ash')])
  world.pass(3 * HOUR)
  world.riot.play([ash], { startedAt: world.now() - HOUR, minutes: 30 })
  ash.rank = counted(64, 81)
  await world.refresh.show([], [player!.id])
  await world.idle()
  expect((await overview(player!.id)).recent.map(({ lp }) => lp)).toEqual([{ points: 19, games: 1 }, null])
})
