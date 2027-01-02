// Guests: looked up, loaded after the own accounts, and gone by themselves. spec: LOOK, ADR-0006
import Database from 'better-sqlite3'
import { dirname, join } from 'node:path'
import { beforeEach, expect, it } from 'vitest'
import { GUEST_DAYS } from '../../src/core/guest'
import { ROLES } from '../../src/core/match'
import { addDays, dayOf, type PlayerInput } from '../../src/core/team'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld({ withTeams: true })
  await world.service.submitKey(KEY)
  world.riot.requests.length = 0
  return async () => {
    await world.close()
    // ACC-011.S3: never more than Riot allows.
    expect(world.riot.overLimit).toBe(0)
  }
})

/** Ranked games, one every hour, the newest one an hour ago. */
function play(players: FakePlayer[], count: number, options: GameOptions = {}): string[] {
  return Array.from({ length: count }, (_, i) => world.riot.play(players, { startedAt: world.now() - (count - i) * HOUR, minutes: 30, ...options }))
}
function person(name: string, games = 0, options: GameOptions = {}): FakePlayer {
  const player = world.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  player.mastery = { 266: 1_000 }
  play([player], games, options)
  return player
}
const member = (name: string): PlayerInput => ({ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] })
const saveTeam = (kind: 'own' | 'enemy', ...names: string[]) =>
  world.store.teams.save({ id: null, kind, name: kind === 'own' ? '' : 'Owls', region: 'euw1', players: names.map(member) }, world.now())

async function lookUp(name: string, kept = false): Promise<string> {
  const result = await world.guests.lookUpGuest(`${name}#EUW`, 'euw1', kept)
  if (!result.ok) throw new Error(result.reason)
  return result.id
}
/** Looked up, and everything is there. */
async function guest(name: string, kept = false): Promise<string> {
  const id = await lookUp(name, kept)
  await world.idle()
  return id
}
const rows = async () => (await world.guests.getGuests()).guests
const row = async (name: string) => (await rows()).find((each) => each.name === name)!
const names = async () => (await rows()).map(({ name }) => name).sort()
/** What Riot was asked, without the numbers of an account. */
const kinds = () =>
  world.riot.requests.map(({ path }) => {
    if (path.startsWith('/riot/')) return 'lookup'
    if (path.startsWith('/lol/league/')) return 'rank'
    if (path.startsWith('/lol/champion-mastery/')) return 'mastery'
    if (path.endsWith('/timeline')) return 'course'
    return path.includes('/by-puuid/') ? (path.includes('type=tourney') ? 'tournaments' : 'list') : 'match'
  })
const ask = () => {
  world.riot.requests.length = 0
}
/** Time goes by, and the app checks as it does every minute. */
async function later(ms: number) {
  world.pass(ms)
  await world.refresh.tick()
  await world.idle()
}
const openPage = async (id: string) => {
  await world.refresh.show([], [id])
  await world.idle()
}
const overviewOf = async (player: string, off: string[] = []) => {
  const overview = await world.service.getOverview(ALL_GAMES, 100, { player, off })
  if (overview.kind !== 'numbers') throw new Error(overview.reason)
  return overview
}
function table(name: string): Record<string, unknown>[] {
  const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'), { readonly: true })
  const all = db.prepare(`select * from "${name}"`).all() as Record<string, unknown>[]
  db.close()
  return all
}

it('@spec LOOK-001.S1 asks for rank and mastery first, then for the newest 100 ranked games, and says what is still to come', async () => {
  person('Fern', 130)
  let halfWay: Awaited<ReturnType<typeof world.guests.infoOf>> | undefined
  const id = await lookUp('Fern')
  world.answered = () => {
    if (world.riot.matchRequests().length === 40 && halfWay === undefined) {
      halfWay = null
      void world.guests.infoOf(id).then((info) => (halfWay = info))
    }
  }
  await world.idle()
  expect(kinds().slice(0, 5)).toEqual(['lookup', 'rank', 'mastery', 'list', 'match'])
  const asked = world.riot.matchRequests()
  expect(asked).toHaveLength(100)
  // The newest first.
  expect(asked).toEqual(asked.toSorted((a, b) => Number(b.slice(5)) - Number(a.slice(5))))
  expect(halfWay?.load).toMatchObject({ waiting: null, unlisted: false })
  expect(halfWay!.load!.loaded + halfWay!.load!.open).toBe(100)
  expect(halfWay!.load!.doneAt).toBeGreaterThan(world.now() - 5 * MINUTE)

  expect(await row('Fern')).toMatchObject({ id, games: 100, load: null, ranks: { solo: { tier: 'GOLD', division: 'II', points: 45 } }, role: { role: 'TOP', share: 1 } })
  expect((await world.guests.infoOf(id))!.load).toBeNull()
  expect(await world.service.getProfile(id)).toMatchObject({ name: 'Fern', me: false, ours: false, guest: { load: null } })
})

it('@spec LOOK-001.S2 gives the same hints as for an own account, and adds nobody', async () => {
  const add = (input: string) => world.guests.lookUpGuest(input, 'euw1', false)
  expect(await add('Fern')).toEqual({ ok: false, reason: 'format' })
  expect(await add('Nobody#EUW')).toEqual({ ok: false, reason: 'notFound' })
  world.offline = true
  expect(await add('Fern#EUW')).toEqual({ ok: false, reason: 'offline' })
  world.offline = false
  world.riot.keys.delete(KEY)
  expect(await add('Fern#EUW')).toEqual({ ok: false, reason: 'rejected' })
  expect(await rows()).toEqual([])
  world.riot.keys.add(KEY)
})

it('@spec LOOK-001.S3 LOOK-003.S3 does not take an own account for a guest, and a guest who becomes an own account is none any more', async () => {
  person('Rowan', 2)
  await world.add('Rowan#EUW')
  expect(await world.guests.lookUpGuest('rowan#euw', 'euw1', false)).toEqual({ ok: false, reason: 'mine', name: 'Rowan' })
  expect(await rows()).toEqual([])

  person('Fern', 12)
  const id = await guest('Fern')
  expect((await world.overview()).games).toBe(2)
  ask()
  await world.add('Fern#EUW')
  expect(await rows()).toEqual([])
  expect(await world.service.getProfile(id)).toBeNull()
  expect((await world.overview()).games).toBe(14)
  expect(world.riot.matchRequests()).toEqual([])
})

it('@spec LOOK-001.S4 uses the games of a player of a team, and loads only what is missing', async () => {
  const fern = person('Fern', 8)
  await saveTeam('enemy', 'Fern')
  world.teamLoad.start()
  await world.idle()
  play([fern], 2, { startedAt: world.now() - MINUTE })
  ask()
  const id = await guest('Fern')
  expect(world.riot.matchRequests()).toEqual([])
  expect((await overviewOf(id)).games).toBe(8)
  // Its look is two hours old: what was played since then is asked for, and nothing else.
  world.pass(2 * HOUR)
  await openPage(id)
  expect(world.riot.matchRequests()).toHaveLength(2)
  expect((await overviewOf(id)).games).toBe(10)
})

it('@spec LOOK-001.S5 opens the guest who has this account already', async () => {
  person('Fern', 1)
  const id = await guest('Fern')
  expect(await world.guests.lookUpGuest('FERN#euw', 'euw1', false)).toEqual({ ok: true, id, name: 'Fern', existed: true })
  expect(await rows()).toHaveLength(1)
  expect((await row('Fern')).stay).toMatchObject({ kept: false })
  // Whoever asks to keep them gets that.
  await world.guests.lookUpGuest('Fern#EUW', 'euw1', true)
  expect((await row('Fern')).stay).toEqual({ kept: true })
})

it('@spec LOOK-002.S1 LOOK-002.S2 the pages of a profile have the numbers of the guest', async () => {
  const fern = person('Fern')
  play([fern], 4, { championId: 103, role: 'MIDDLE', win: true })
  play([fern], 2, { championId: 266, role: 'TOP', win: false, queue: 440 })
  person('Rowan', 3)
  await world.add('Rowan#EUW')
  const id = await guest('Fern')
  expect(await overviewOf(id)).toMatchObject({ games: 6, wins: 4 })
  const flex = await world.service.getOverview({ ...ALL_GAMES, queue: 'flex' }, 20, { player: id, off: [] })
  expect(flex).toMatchObject({ games: 2, wins: 0 })
  expect(await world.service.getChampion(ALL_GAMES, 103, 'lane', 20, { player: id, off: [] })).toMatchObject({ games: 4 })
  const strengths = (player: string) => world.strengths.getStrengths(ALL_GAMES, { player, off: [] })
  const ofGuest = await strengths(id)
  // The same as on the profile of a player of a team.
  await saveTeam('enemy', 'Fern')
  const { players } = (await world.store.teams.list())[0]!
  expect(ofGuest).toEqual(await strengths(players[0]!.id))
  expect(ofGuest).toMatchObject({ role: 'MIDDLE', games: 4, champions: [{ champion: { id: 103 }, games: 4 }] })
})

it('@spec LOOK-002.S4 asks for the gold at 15 minutes only after a click, and says how many games it is about', async () => {
  const fern = person('Fern', 5)
  // It was over before.
  play([fern], 1, { minutes: 14 })
  const id = await guest('Fern')
  expect(world.riot.courseRequests()).toEqual([])
  const before = (await world.guests.infoOf(id))!.gold
  expect(before).toMatchObject({ open: 5, loading: false })
  await world.guests.loadGuestGold(id, true)
  expect((await world.guests.infoOf(id))!.gold.loading).toBe(true)
  await world.idle()
  expect(world.riot.courseRequests()).toHaveLength(5)
  expect((await world.guests.infoOf(id))!.gold).toEqual({ open: 0, loading: false, seconds: 0 })
  expect((await overviewOf(id)).recent.filter(({ gold }) => gold !== null)).toHaveLength(5)
  // Later games need another click.
  play([fern], 1, { startedAt: world.now() - MINUTE })
  world.pass(2 * HOUR)
  await openPage(id)
  expect(world.riot.courseRequests()).toHaveLength(5)
  expect((await world.guests.infoOf(id))!.gold).toMatchObject({ open: 1, loading: false })
})

it('@spec LOOK-003.S2 counts a game with a guest once for me, also on the profile of the guest', async () => {
  const [rowan, fern] = [person('Rowan', 2), person('Fern', 3)]
  const both = world.riot.play([rowan, fern], { startedAt: world.now() - 30 * MINUTE, minutes: 20 })
  await world.add('Rowan#EUW')
  expect((await world.overview()).games).toBe(3)
  ask()
  const id = await guest('Fern')
  expect((await world.overview()).games).toBe(3)
  expect((await overviewOf(id)).games).toBe(4)
  expect(world.riot.matchRequests()).not.toContain(both)
  expect(await world.store.countMatches()).toBe(3)
})

it('@spec LOOK-003.S1 leaves the games of a guest out of the sums about all players, until somebody else has them as well', async () => {
  const sums = () => ({ damage: table('damage_stat').length, lanes: table('lane_stat').length })
  const challenges = { laningPhaseGoldExpAdvantage: 1, laneMinionsFirst10Minutes: 70, jungleCsBefore10Minutes: 60 }
  person('Fern', 4, { more: Array.from({ length: 10 }, () => ({ challenges })) })
  const id = await guest('Fern')
  expect(await rows()).toMatchObject([{ id, games: 4 }])
  expect(sums()).toEqual({ damage: 0, lanes: 0 })
  // The step that catches up after an update of the app leaves them alone as well, and comes to an end.
  expect(await world.store.countDamage(50, world.now(), () => {})).toBe(0)
  expect(sums()).toEqual({ damage: 0, lanes: 0 })

  await world.add('Fern#EUW')
  while ((await world.store.countDamage(50, world.now(), () => {})) > 0);
  const counted = sums()
  expect(counted.damage).toBeGreaterThan(0)
  expect(counted.lanes).toBeGreaterThan(0)

  // The same as if they had been own games from the beginning.
  const fresh = createWorld({ withTeams: true, sameAs: world })
  await fresh.service.submitKey(KEY)
  await fresh.add('Fern#EUW')
  const sumsOf = (each: World) => each.store.damage().then((all) => JSON.stringify([...all].sort()))
  expect(await sumsOf(world)).toBe(await sumsOf(fresh))
  await fresh.close()
})

it('@spec LOOK-003.S1 counts a game in those sums once the other side of it is mine', async () => {
  const [rowan, fern] = [person('Rowan'), person('Fern')]
  world.riot.play([fern, rowan], { startedAt: world.now() - HOUR, minutes: 30 })
  await guest('Fern')
  expect(table('damage_stat')).toEqual([])
  await world.add('Rowan#EUW')
  expect(table('damage_stat').length).toBeGreaterThan(0)
  const before = table('damage_stat')
  while ((await world.store.countDamage(50, world.now(), () => {})) > 0);
  expect(table('damage_stat')).toEqual(before)
})

it('@spec LOOK-004.S1 LOOK-004.S2 names the day it goes, and opening the profile or a new choice starts the days anew', async () => {
  person('Fern', 1)
  const id = await guest('Fern')
  const today = dayOf(world.now())
  expect((await row('Fern')).stay).toEqual({ kept: false, goes: addDays(today, GUEST_DAYS), left: GUEST_DAYS })
  await later(5 * DAY)
  expect((await row('Fern')).stay).toMatchObject({ goes: addDays(today, 14), left: 9 })
  await openPage(id)
  expect((await world.guests.infoOf(id))!.stay).toMatchObject({ goes: addDays(today, 19), left: 14 })

  await world.guests.keepGuest(id, true)
  expect((await row('Fern')).stay).toEqual({ kept: true })
  await world.refresh.show([], [])
  await later(40 * DAY)
  expect(await names()).toEqual(['Fern'])
  // So that it is not gone at once. spec: A-483
  await world.guests.keepGuest(id, false)
  expect((await row('Fern')).stay).toMatchObject({ kept: false, left: 14 })
  await later(13 * DAY)
  expect(await names()).toEqual(['Fern'])
  await later(DAY)
  expect(await names()).toEqual([])
})

it('@spec LOOK-004.S2 never deletes somebody whose profile is open', async () => {
  person('Fern', 1)
  const id = await guest('Fern')
  await openPage(id)
  await later(30 * DAY)
  expect(await names()).toEqual(['Fern'])
  // The profile was open today.
  expect((await row('Fern')).stay).toMatchObject({ left: 14 })
})

it('@spec LOOK-004.S3 deletes after the next start, and says who is gone until that is closed', async () => {
  for (const name of ['Fern', 'Hazel', 'Ivy']) person(name, 1)
  await guest('Fern')
  await guest('Hazel')
  await guest('Ivy', true)
  world.pass(20 * DAY)
  await world.restart()
  world.refresh.watch()
  await world.refresh.stop()
  expect(await names()).toEqual(['Ivy'])
  const { gone } = await world.guests.getGuests()
  expect(gone).toMatchObject([{ name: 'Fern', tag: 'EUW', region: 'euw1', goneAt: expect.any(Number) as number }, { name: 'Hazel' }])
  // "Look up again" takes the line away as well.
  await guest('Hazel')
  expect((await world.guests.getGuests()).gone).toMatchObject([{ name: 'Fern' }])
  await world.restart()
  expect((await world.guests.getGuests()).gone).toHaveLength(1)
  await world.guests.closeGone()
  expect((await world.guests.getGuests()).gone).toEqual([])
})

it('@spec LOOK-004.S4 LOOK-004.S5 takes along what only the guest had, and leaves what somebody else needs', async () => {
  const [rowan, fern, hazel, ash] = [person('Rowan'), person('Fern', 3), person('Hazel'), person('Ash')]
  const shared = [[fern, rowan], [fern, hazel], [fern, ash]].map((players) => world.riot.play(players, { startedAt: world.now() - 10 * MINUTE }))
  await world.add('Rowan#EUW')
  await saveTeam('enemy', 'Ash')
  world.teamLoad.start()
  await world.idle()
  await guest('Hazel')
  const id = await guest('Fern')
  const stored = () => table('match').map(({ riot_id }) => riot_id as string)
  expect(stored()).toHaveLength(6)
  const account = (await row('Fern')).accounts[0]!.id
  expect(table('account_rank').some(({ account_id }) => account_id === account)).toBe(true)
  await world.guests.removeGuest(id)
  await world.idle()
  expect(stored().sort()).toEqual(shared.sort())
  expect(await names()).toEqual(['Hazel'])
  expect((await world.store.allAccounts()).map(({ name }) => name).sort()).toEqual(['Ash', 'Hazel', 'Rowan'])
  for (const name of ['account_rank', 'mastery', 'sync_job']) expect(table(name).filter(({ account_id }) => account_id === account)).toEqual([])
  // Whoever is deleted by hand is not listed as gone.
  expect((await world.guests.getGuests()).gone).toEqual([])
})

it('@spec LOOK-005.S1 loads my accounts first, then the guest whose profile is open, the teams, and the other guests', async () => {
  const people = { Rowan: person('Rowan', 2), Ash: person('Ash', 2), Fern: person('Fern', 2), Hazel: person('Hazel', 2) }
  await world.teamLoad.finish()
  const open = await lookUp('Fern')
  await lookUp('Hazel')
  await saveTeam('enemy', 'Ash')
  await world.refresh.show([], [open])
  await world.service.addAccount('Rowan#EUW', 'euw1')
  world.teamLoad.resume()
  await world.idle()
  const nameOf = (match: string) => Object.entries(people).find(([, player]) => world.riot.matchText(match, KEY).includes(world.riot.puuid(player, KEY)))![0]
  expect(world.riot.matchRequests().map(nameOf)).toEqual(['Rowan', 'Rowan', 'Fern', 'Fern', 'Ash', 'Ash', 'Hazel', 'Hazel'])
})

it('@spec LOOK-005.S2 asks once for each of ten kept guests without a new game', async () => {
  const ten = Array.from({ length: 10 }, (_, i) => `Guest ${i}`)
  for (const name of ten) {
    person(name, 1)
    await guest(name, true)
  }
  ask()
  await later(2 * HOUR)
  expect(kinds()).toEqual(Array<string>(10).fill('list'))
  await later(MINUTE)
  expect(kinds()).toHaveLength(10)
})

it('@spec LOOK-005.S3 looks at somebody who is not kept only when their profile is opened, or after "Update"', async () => {
  const fern = person('Fern', 1)
  const id = await guest('Fern')
  play([fern], 1, { startedAt: world.now() - MINUTE })
  ask()
  await later(30 * HOUR)
  expect(kinds()).toEqual([])
  // Opening them on several days does not make them followed: that is what "Keep" is for.
  await openPage(id)
  expect(kinds()).toEqual(['list', 'rank', 'mastery', 'match'])
  await world.refresh.show([], [])
  ask()
  await openPage(id)
  expect(kinds()).toEqual([])
  await world.refresh.show([], [])
  await later(DAY)
  await openPage(id)
  await world.refresh.show([], [])
  ask()
  await later(DAY)
  expect(kinds()).toEqual([])
  await world.guests.updateGuests()
  await world.idle()
  expect(kinds()).toEqual(['list'])
  // That was one look, and not one from now on.
  await later(DAY)
  expect(kinds()).toEqual(['list'])
})

it('@spec LOOK-005.S4 goes on after a restart', async () => {
  person('Fern', 30)
  await lookUp('Fern')
  await new Promise<void>((done) => {
    world.answered = () => {
      if (world.riot.matchRequests().length === 10) done()
    }
  })
  world.answered = undefined
  await world.restart()
  expect((await row('Fern')).games).toBe(30)
  expect(new Set(world.riot.matchRequests()).size).toBe(30)
})

it('@spec LOOK-006.S1 LOOK-006.S2 shows two accounts as one person, with the newest 100 games of both, and takes one out again', async () => {
  const [fern, second] = [person('Fern'), person('Fern Two')]
  for (let i = 0; i < 80; i++) {
    world.riot.play([fern], { startedAt: world.now() - (200 - 2 * i) * HOUR })
    world.riot.play([second], { startedAt: world.now() - (199 - 2 * i) * HOUR })
  }
  const id = await lookUp('Fern')
  expect(await world.guests.addGuestAccount(id, 'Fern Two#EUW', 'euw1')).toMatchObject({ ok: true, id })
  await world.idle()
  expect(world.riot.matchRequests()).toHaveLength(100)
  const [first, other] = (await row('Fern')).accounts
  expect([first!.name, other!.name]).toEqual(['Fern', 'Fern Two'])
  expect((await overviewOf(id)).games).toBe(100)
  expect((await overviewOf(id, [other!.id])).games).toBe(50)
  // One belongs to somebody already, or is nobody.
  expect(await world.guests.addGuestAccount(id, 'Fern Two#EUW', 'euw1')).toEqual({ ok: false, reason: 'existed' })
  expect(await world.guests.addGuestAccount(id, 'Nobody#EUW', 'euw1')).toEqual({ ok: false, reason: 'notFound' })

  await world.guests.removeGuestAccount(id, other!.id)
  expect((await row('Fern')).accounts.map(({ name }) => name)).toEqual(['Fern'])
  await world.idle()
  expect((await overviewOf(id)).games).toBe(80)
  expect((await world.store.allAccounts()).map(({ name }) => name)).toEqual(['Fern'])
  await expect(world.guests.removeGuestAccount(id, first!.id)).rejects.toThrow()
})

it('@spec LOOK-006.S3 tells of no account that the player has not entered', async () => {
  // They always play together, which would be a hint.
  const [fern, second] = [person('Fern'), person('Fern Two')]
  play([fern, second], 5)
  const id = await guest('Fern')
  const said = JSON.stringify([await world.guests.getGuests(), await world.guests.infoOf(id), await world.service.getProfile(id), (await world.store.allAccounts()).map(({ name }) => name)])
  expect(said).not.toContain('Fern Two')
})

it('@spec LOOK-003.S1 a team says nothing about a guest who loads, and is not kept waiting by one', async () => {
  person('Ash', 1)
  person('Fern', 40)
  await saveTeam('own', 'Ash')
  world.teamLoad.start()
  await world.idle()
  await lookUp('Fern')
  await new Promise<void>((done) => {
    world.answered = () => {
      if (world.riot.matchRequests().length === 20) done()
    }
  })
  world.answered = undefined
  expect(await world.teamLoad.state()).toMatchObject({ running: false, waiting: null, guests: { running: true } })
  await world.idle()
})

it('@spec LOOK-003.S1 a game with a guest counts for a player of a team only once the team has loaded it, and then without a request', async () => {
  const [fern, ash] = [person('Fern', 2), person('Ash', 3)]
  await saveTeam('enemy', 'Ash')
  world.teamLoad.start()
  await world.idle()
  const team = (await world.store.teams.list())[0]!
  const player = team.players[0]!.id
  // The last look at the team was just before.
  const shared = world.riot.play([fern, ash], { startedAt: world.now() - MINUTE, minutes: 1 })
  const sums = JSON.stringify([table('damage_stat'), table('lane_stat')])
  const id = await guest('Fern')
  expect((await overviewOf(id)).games).toBe(3)
  expect((await overviewOf(player)).games).toBe(3)
  expect(JSON.stringify([table('damage_stat'), table('lane_stat')])).toBe(sums)

  world.pass(2 * HOUR)
  ask()
  await world.refresh.show([team.id], [])
  await world.idle()
  expect((await overviewOf(player)).games).toBe(4)
  expect(world.riot.matchRequests()).toEqual([])
  // Now it counts there, so it stays without the guest.
  await world.guests.removeGuest(id)
  expect(table('match').map(({ riot_id }) => riot_id)).toContain(shared)
  expect((await overviewOf(player)).games).toBe(4)
})

it('@spec LOOK-003.S3 a guest in the sidebar who is removed there is a guest no more, and can be looked up again', async () => {
  person('Fern', 3)
  await guest('Fern')
  const [own] = await world.add('Fern#EUW')
  await world.service.removeAccount(own!)
  await world.idle()
  expect(await rows()).toEqual([])
  ask()
  const id = await guest('Fern')
  expect(world.riot.matchRequests()).toEqual([])
  expect((await overviewOf(id)).games).toBe(3)
  expect((await world.state()).accounts).toEqual([])
  expect(ROLES).toContain((await row('Fern')).role!.role)
})
