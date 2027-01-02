// Normal, ARAM and Arena games: loaded only when asked for, listed among the others, and counted nowhere.
import { beforeEach, expect, it } from 'vitest'
import { modeName } from '../../src/core/match'
import type { PlayerInput } from '../../src/core/team'
import type { NormalsState, ProfileChoice } from '../../src/core/types'
import { createTeamService } from '../../src/main/teamService'
import { readMatch } from '../../src/sources/riot'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

const [SOLO, NORMAL, ARAM, ARENA, CLASH, CUSTOM, TUTORIAL] = [420, 400, 450, 1700, 700, 0, 2000]

let world: World
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  return () => world.close()
})

/** One every hour, the newest one an hour ago. They end before 15 minutes, so that no course is asked for. */
function play(player: FakePlayer, count: number, options: GameOptions = {}, offset = 0) {
  return Array.from({ length: count }, (_, i) => world.riot.play([player], { startedAt: world.now() - (count - i) * HOUR + offset, minutes: 14, ...options }))
}
/** Riot gives neither a lane in these modes, nor a place in the others. */
const aram: GameOptions = { queue: ARAM, role: '' }
const arena = (placement: number): GameOptions => ({ queue: ARENA, role: '', win: placement < 5, more: [{ placement }] })

async function overview(recent = 200, of?: ProfileChoice) {
  const found = await world.service.getOverview(ALL_GAMES, recent, of, true)
  if (found.kind !== 'numbers') throw new Error(found.reason)
  return found
}
const normals = async (of?: ProfileChoice): Promise<NormalsState> => (await overview(1, of)).normals!
const modes = async () => (await overview()).recent.map(({ queue }) => queue)
async function load(of?: ProfileChoice) {
  await world.service.loadNormals(of)
  await world.idle()
}
const asked = () => world.riot.matchRequests()
const lists = () => world.riot.requests.flatMap(({ path }) => (path.includes('/ids?') ? [new URLSearchParams(path.split('?')[1]).get('type') ?? 'every'] : []))

it('@spec STAT-034.S1 names the mode of a game by its queue, and one that is not known "other"', () => {
  expect([400, 430, 480, 490, 450, 2400, 1700, 1710, 900, 1900].map((queue) => modeName(queue))).toEqual([
    ...['normal', 'normal', 'normal', 'normal', 'aram', 'aram', 'arena', 'arena', 'urf', 'urf'],
  ])
  expect(modeName(9_999)).toBe('other')
  // A new queue with places can only be Arena.
  expect(modeName(9_999, 3)).toBe('arena')
})

it('@spec STAT-034.S3 reads the place of an Arena game, also with more than ten players, and none in any other', () => {
  const player = world.riot.player('Rowan')
  const answer = JSON.parse(world.riot.matchText(world.riot.play([player], arena(3)), KEY))
  const more = Array.from({ length: 6 }, (_, i) => ({ ...answer.info.participants[9], participantId: 11 + i, puuid: `more-${i}`, placement: 8 }))
  answer.info.participants.push(...more)
  const { players } = readMatch(JSON.stringify(answer))
  expect(players).toHaveLength(16)
  expect(players[0]).toMatchObject({ place: 3, role: null })
  expect(players[15]).toMatchObject({ number: 16, place: 8 })
  // Riot writes 0 where there are no places.
  expect(readMatch(world.riot.matchText(world.riot.play([player], { more: [{ placement: 0 }] }), KEY)).players[0]!.place).toBeNull()
})

it('@spec STAT-034.S1 STAT-034.S2 STAT-034.S3 lists them by time among the others, and changes no number', async () => {
  const player = world.riot.player('Rowan')
  play(player, 20)
  play(player, 5, aram, 10 * MINUTE)
  play(player, 1, arena(2), 20 * MINUTE)
  play(player, 1, { queue: NORMAL, role: 'MIDDLE', cs: 140, vision: 14 }, 30 * MINUTE)
  await world.add('Rowan#EUW')
  const before = await world.overview(200)
  expect(before).toMatchObject({ games: 20, listed: 20 })
  expect(before.normals).toBeUndefined()

  await load()
  const { recent, listed, normals: state, ...numbers } = await overview()
  expect(state).toMatchObject({ state: 'done', loaded: 7, expected: 7, next: null })
  expect(listed).toBe(27)
  const times = recent.map(({ startedAt }) => startedAt)
  expect(times).toEqual(times.toSorted((a, b) => b - a))
  expect(recent.map(({ queue }) => queue).slice(0, 5)).toEqual(['normal', 'arena', 'aram', 'solo', 'aram'])
  // spec: STAT-034.S3
  expect(recent[1]).toMatchObject({ queue: 'arena', place: 2, role: null, opponent: null, gold: null, cs: null, vision: null })
  expect(recent[2]).toMatchObject({ queue: 'aram', place: null, role: null, opponent: null, gold: null, vision: null })
  expect(recent[0]).toMatchObject({ queue: 'normal', place: null, role: 'MIDDLE', cs: 10, vision: 1, gold: null })
  expect(recent[0]!.opponent).not.toBeNull()

  // Everything but the list is as it was, and so is the list without them.
  const { recent: own, listed: _, ...same } = before
  expect(numbers).toEqual(same)
  expect((await world.overview(200)).recent).toEqual(own)
  // Show more goes on over both.
  expect((await overview(10)).recent).toEqual(recent.slice(0, 10))
})

it('@spec STAT-034.S1 follows the chosen period', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  world.riot.play([player], { ...aram, startedAt: world.now() - 40 * DAY })
  world.riot.play([player], { ...aram, startedAt: world.now() - 2 * DAY })
  await world.add('Rowan#EUW')
  await load()
  const inPeriod = async (period: 'days30' | 'days60') => {
    const found = await world.service.getOverview({ ...ALL_GAMES, period }, 50, null, true)
    return found.kind === 'numbers' && found.recent.length
  }
  expect([await inPeriod('days30'), await inPeriod('days60')]).toEqual([3, 4])
})

it('@spec STAT-034.S6 lists and loads them also without a counted game', async () => {
  const player = world.riot.player('Birke')
  play(player, 3, aram)
  await world.add('Birke#EUW')
  const empty = () => world.service.getOverview(ALL_GAMES, 2, undefined, true)
  expect(await empty()).toMatchObject({ kind: 'empty', reason: 'noGames', recent: [], listed: 0, normals: { state: 'offer' } })
  await load()
  expect(await empty()).toMatchObject({ kind: 'empty', reason: 'noGames', recent: [{ queue: 'aram' }, { queue: 'aram' }], listed: 3, byQueue: { all: 0 } })
  const without = await world.service.getOverview(ALL_GAMES, 2)
  expect(without).toMatchObject({ kind: 'empty', recent: [], listed: 0 })
  expect(without).not.toHaveProperty('normals')
})

it('@spec STAT-034.S4 knows nothing of them while one queue is chosen', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 2, aram, MINUTE)
  await world.add('Rowan#EUW')
  await load()
  const found = await world.service.getOverview({ ...ALL_GAMES, queue: 'solo' }, 50, null, true)
  expect(found).toMatchObject({ kind: 'numbers', listed: 2 })
  expect(found).not.toHaveProperty('normals')
})

it('@spec STAT-034.S1 lists no custom game, no tutorial, no Clash and no remake', async () => {
  const player = world.riot.player('Rowan')
  play(player, 1)
  for (const queue of [CUSTOM, TUTORIAL, CLASH]) play(player, 1, { queue }, MINUTE)
  play(player, 1, { ...aram, remake: true }, 2 * MINUTE)
  play(player, 1, { queue: 1020 }, 3 * MINUTE)
  await world.add('Rowan#EUW')
  await load()
  expect((await modes()).toSorted()).toEqual(['other', 'solo'])
  // They were looked at once, and are not asked for again.
  world.riot.requests.length = 0
  await world.update()
  await load()
  expect(asked()).toEqual([])
  expect(await normals()).toMatchObject({ state: 'done', loaded: 1, next: null })
})

it('@spec ACC-009.S4 ACC-017.S1 asks for none of them before the player does, and says how long it takes', async () => {
  const player = world.riot.player('Rowan')
  play(player, 3)
  play(player, 150, aram, MINUTE)
  await world.add('Rowan#EUW')
  expect(asked()).toHaveLength(3)
  expect(lists()).not.toContain('every')
  await world.update()
  expect(asked()).toHaveLength(3)

  const offered = await normals()
  expect(offered).toMatchObject({ state: 'offer', hasKey: true, loaded: 0, next: { games: 100 } })
  // 70 of the 100 requests that Riot allows in two minutes.
  expect(offered.next!.ms).toBeGreaterThan(1.5 * MINUTE)
  expect(offered.next!.ms).toBeLessThan(5 * MINUTE)
})

it('@spec ACC-017.S1 ACC-017.S4 loads the newest 100 of each ticked account, and then 100 more as long as there are some', async () => {
  const [rowan, birke, hazel] = ['Rowan', 'Birke', 'Hazel'].map((name) => world.riot.player(name))
  play(rowan!, 130)
  const mine = play(rowan!, 230, aram, MINUTE)
  play(birke!, 2)
  const theirs = play(birke!, 30, aram, 2 * MINUTE)
  play(hazel!, 2)
  play(hazel!, 5, aram, 3 * MINUTE)
  const [, , off] = await world.add('Rowan#EUW', 'Birke#EUW', 'Hazel#EUW')
  const all = (await world.state()).accounts.map(({ id }) => id)
  await world.service.selectAccounts(all.filter((id) => id !== off))
  expect((await normals()).next).toMatchObject({ games: 200 })

  world.riot.requests.length = 0
  await load()
  expect(asked().toSorted()).toEqual([...mine.slice(-100), ...theirs].toSorted())
  // The newest one comes first, whoever played it.
  const newestFirst = asked().toSorted().reverse()
  expect(asked()).toEqual(newestFirst)
  expect(await normals()).toMatchObject({ state: 'done', loaded: 130, expected: 130, next: { games: 100 } })
  expect(world.riot.overLimit).toBe(0)

  await load()
  expect(await normals()).toMatchObject({ state: 'done', loaded: 230, next: { games: 100 } })
  await load()
  expect(await normals()).toMatchObject({ state: 'done', loaded: 260, next: null })
  world.riot.requests.length = 0
  await load()
  expect(world.riot.requests).toEqual([])
})

it('@spec ACC-017.S4 knows when the last 100 were all there are', async () => {
  const player = world.riot.player('Rowan')
  play(player, 5)
  play(player, 94, aram, MINUTE)
  await world.add('Rowan#EUW')
  await load()
  expect(await normals()).toMatchObject({ loaded: 94, next: null })
})

it('@spec ACC-017.S2 says how many are there, and shows each as soon as it is stored', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 20, aram, MINUTE)
  await world.add('Rowan#EUW')
  const seen: NormalsState[] = []
  const counts: number[] = []
  world.riot.requests.length = 0
  world.waiting = async () => {
    const found = await overview()
    seen.push(found.normals!)
    counts.push(found.recent.length)
  }
  await load()
  // Twenty requests fit into the limits of a minute, so there is only a wait or two.
  expect(seen.length).toBeGreaterThan(0)
  for (const [i, { state, loaded, expected, doneAt }] of seen.entries()) {
    expect(state).toBe('loading')
    expect(expected).toBe(20)
    expect(counts[i]).toBe(2 + loaded)
    expect(doneAt).toBeGreaterThan(0)
  }
})

it('@spec ACC-017.S2 can be stopped, keeps what is there, and goes on from there', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  const mine = play(player, 150, aram, MINUTE)
  await world.add('Rowan#EUW')
  world.riot.requests.length = 0
  world.waiting = async () => {
    if (asked().length < 30) return
    world.waiting = undefined
    await world.service.stopNormals()
  }
  await load()
  const loaded = asked().length
  expect(loaded).toBeGreaterThanOrEqual(30)
  expect(loaded).toBeLessThan(100)
  expect(await normals()).toMatchObject({ state: 'done', loaded, expected: loaded, next: { games: 100 } })
  // Nothing goes on by itself, not even after an update or a restart.
  await world.update()
  await world.restart()
  expect(asked()).toHaveLength(loaded)

  await load()
  expect(await normals()).toMatchObject({ loaded: loaded + 100 < 150 ? loaded + 100 : 150 })
  expect(new Set(asked()).size).toBe(asked().length)
  expect(asked()).toEqual(expect.arrayContaining(mine.slice(-100)))
})

it('@spec ACC-017.S2 stopped before the first one is there, it is offered again', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 5, aram, MINUTE)
  await world.add('Rowan#EUW')
  world.riot.fault = (_, path) => {
    if (path.includes('/ids?start')) void world.service.stopNormals()
    return undefined
  }
  await load()
  world.riot.fault = undefined
  expect(await normals()).toMatchObject({ state: 'offer', loaded: 0 })
  expect(asked()).toHaveLength(2)
})

it('@spec ACC-017.S3 ACC-009.S1 loads what counts first, also what comes in between', async () => {
  const player = world.riot.player('Rowan')
  play(player, 3)
  play(player, 160, aram, MINUTE)
  await world.add('Rowan#EUW')
  play(player, 40, {}, 2 * MINUTE)
  world.riot.requests.length = 0
  // Asked for while the update has just begun.
  const update = world.service.update()
  await world.service.loadNormals()
  expect(await normals()).toMatchObject({ state: 'loading', waiting: true, doneAt: null })
  await update
  await world.idle()
  const queues = asked().map((id) => JSON.parse(world.riot.matchText(id, KEY)).info.queueId)
  expect(queues).toEqual([...Array(40).fill(SOLO), ...Array(100).fill(ARAM)])

  // A ranked game that is found while normals are loaded goes before the rest of them.
  let late: string | undefined
  world.riot.requests.length = 0
  world.waiting = async () => {
    if (late || asked().length < 20) return
    late = world.riot.play([player], { minutes: 14 })
    void world.service.update()
  }
  await load()
  const place = asked().indexOf(late!)
  expect(place).toBeGreaterThan(19)
  expect(place).toBeLessThan(asked().length - 1)
})

it('@spec ACC-017.S3 says that ranked games come first while their gold is loaded, and gives no time', async () => {
  const player = world.riot.player('Rowan')
  play(player, 150, { minutes: 30 })
  play(player, 30, aram, MINUTE)
  const seen: NormalsState[] = []
  let wanted = false
  world.waiting = async () => {
    if (!(await world.state()).sync.gold) return
    if (!wanted) await world.service.loadNormals()
    wanted = true
    seen.push(await normals())
  }
  await world.add('Rowan#EUW')
  const during = seen.filter(({ state }) => state === 'loading')
  expect(during.length).toBeGreaterThan(0)
  for (const { waiting, doneAt } of during) expect({ waiting, doneAt }).toEqual({ waiting: true, doneAt: null })
  expect(world.riot.courseRequests()).toHaveLength(150)
  expect(await normals()).toMatchObject({ state: 'done', waiting: false, loaded: 30 })
  expect(world.riot.overLimit).toBe(0)
}, 30_000)

it('@spec ACC-017.S5 loads the new ones with every update, and nothing else', async () => {
  const [rowan, birke] = [world.riot.player('Rowan'), world.riot.player('Birke')]
  play(rowan, 2)
  play(rowan, 150, aram, MINUTE)
  play(birke, 2)
  play(birke, 5, aram, 2 * MINUTE)
  const [first] = await world.add('Rowan#EUW', 'Birke#EUW')
  await world.service.selectAccounts([first!])
  await load()

  world.pass(3 * HOUR)
  const fresh = [play(rowan, 1), play(rowan, 2, aram, MINUTE)].flat()
  play(birke, 1, aram, 2 * MINUTE)
  world.riot.requests.length = 0
  await world.update()
  expect(asked().toSorted()).toEqual(fresh.toSorted())
  expect(await normals()).toMatchObject({ state: 'done', loaded: 102, next: { games: 100 } })
  // 100 more are really 100 more.
  await load()
  expect(await normals()).toMatchObject({ loaded: 152, next: null })

  // Also when the app was closed in between.
  play(rowan, 1, aram, 2 * MINUTE)
  world.riot.requests.length = 0
  await world.restart()
  expect(asked()).toHaveLength(1)
})

it('@spec ACC-017.S5 goes on after a restart where it was', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 80, aram, MINUTE)
  await world.add('Rowan#EUW')
  let stopped = false
  world.waiting = async () => {
    if (stopped || asked().length < 40) return
    stopped = true
    void world.normalLoad.stop()
  }
  await load()
  expect((await normals()).loaded).toBeLessThan(80)
  world.waiting = undefined
  await world.restart()
  expect(await normals()).toMatchObject({ state: 'done', loaded: 80, next: null })
  expect(new Set(asked()).size).toBe(asked().length)
})

it('@spec ACC-017.S6 says that a key is needed when Riot does not accept the stored one', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 5, aram, MINUTE)
  await world.add('Rowan#EUW')
  world.riot.keys.clear()
  await world.update()
  world.riot.requests.length = 0
  await load()
  expect(await normals()).toMatchObject({ state: 'failed', hasKey: false, loaded: 0 })
  expect(world.riot.requests).toEqual([])

  // With a key that works they come by themselves.
  world.riot.keys.add(KEY)
  await world.service.submitKey(KEY)
  await world.idle()
  expect(await normals()).toMatchObject({ state: 'done', hasKey: true, loaded: 5 })
})

it('@spec ACC-017.S2 says when Riot does not answer, and tries again when the player wants it', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 5, aram, MINUTE)
  await world.add('Rowan#EUW')
  world.offline = true
  await load()
  expect(await normals()).toMatchObject({ state: 'failed', hasKey: true, loaded: 0, next: { games: 100 } })
  world.offline = false
  await load()
  expect(await normals()).toMatchObject({ state: 'done', loaded: 5 })
})

it('@spec ACC-017.S2 passes over a game that Riot does not have any more', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  const [gone] = play(player, 5, aram, MINUTE)
  await world.add('Rowan#EUW')
  world.riot.fault = (_, path) => (path.endsWith(gone!) ? { status: 404 } : undefined)
  await load()
  expect((await normals()).loaded).toBe(4)
  for (let i = 0; i < 3; i++) await load()
  expect(await normals()).toMatchObject({ state: 'done', loaded: 4, next: null })
  expect(asked().filter((id) => id === gone)).toHaveLength(3)
  expect((await world.state()).sync).toMatchObject({ stored: 2, open: 0, unavailable: 0 })
})

it('@spec ACC-017.S1 SCOUT-037.S1 loads them for a player of a team as well, and asks for no ranked game more', async () => {
  const mine = world.riot.player('Mine')
  play(mine, 2)
  await world.add('Mine#EUW')
  const ann = world.riot.player('Ann')
  play(ann, 120)
  play(ann, 30, aram, -80 * HOUR)
  const service = createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: { start: () => {} } },
    ...{ clock: { now: world.now, wait: async () => {} }, changed: world.changed, reconnect: world.service.reconnectAccount },
  })
  const member: PlayerInput = { id: null, name: 'Ann', me: false, role: null, substitute: false, riotIds: ['Ann#EUW'] }
  const saved = await service.saveTeam({ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players: [member] })
  if (!saved.ok) throw new Error(saved.reason)
  await world.idle()
  const player = (await world.store.teams.list()).find(({ id }) => id === saved.id)!.players[0]!
  const of = { player: player.id, off: [] }
  const before = await overview(200, of)
  world.riot.requests.length = 0
  await load(of)
  expect(asked()).toHaveLength(30)
  const { recent: _, listed, normals: state, ...after } = await overview(200, of)
  expect(state).toMatchObject({ state: 'done', loaded: 30, next: null })
  expect(listed).toBe(before.games + 30)
  const { recent: __, listed: ___, normals: ____, ...same } = before
  expect(after).toEqual(same)
  // The own accounts were not asked about.
  expect(await normals()).toMatchObject({ state: 'offer', loaded: 0 })
})

it('@spec STAT-034.S2 a normal that was on the list and counts after all is loaded with those that count', async () => {
  const player = world.riot.player('Rowan')
  play(player, 1)
  const [id] = await world.add('Rowan#EUW')
  const [counts] = [world.riot.play([player], { queue: TOURNAMENT, minutes: 14 })]
  await world.store.addJobs(id!, [counts], world.now(), 'normal')
  expect((await world.state()).sync).toMatchObject({ open: 0 })
  await world.update()
  expect((await world.overview()).games).toBe(2)
  expect(await normals()).toMatchObject({ state: 'offer', loaded: 0 })
})

it('@spec ACC-017.S7 REAL-012.S1 REAL-012.S3 loads all that Riot has with one click, after all lists were read', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 230, aram, 10 * MINUTE)
  await world.add('Rowan#EUW')
  expect(await normals()).toMatchObject({ state: 'offer', listing: false })
  await world.service.loadNormals(undefined, true)
  const first = await normals()
  // How many there are is not known yet, so neither a number nor a time is said.
  expect(first).toMatchObject({ state: 'loading', listing: true, loaded: 0, expected: 0, doneAt: null })
  await world.idle()
  expect(await normals()).toMatchObject({ state: 'done', listing: false, loaded: 230, expected: 230, next: null })
})

it('@spec ACC-017.S8 after all were listed once, an update reads the lists only as far as there is something new', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 230, aram, 10 * MINUTE)
  await world.add('Rowan#EUW')
  await world.service.loadNormals(undefined, true)
  await world.idle()
  const before = lists().length
  world.pass(HOUR)
  play(player, 3, aram)
  await world.update()
  await world.idle()
  expect(await normals()).toMatchObject({ state: 'done', loaded: 233, next: null })
  // Three pages have it all. The ranked list is read once by the update, and the two others once by each page.
  expect(lists().length - before).toBeLessThanOrEqual(5)
})

it('@spec REAL-012.S2 stopped while all are loaded: what is there stays, and the rest is offered again', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  play(player, 150, aram, 10 * MINUTE)
  await world.add('Rowan#EUW')
  world.riot.requests.length = 0
  world.waiting = async () => {
    if (asked().length < 30) return
    world.waiting = undefined
    await world.service.stopNormals()
  }
  await world.service.loadNormals(undefined, true)
  await world.idle()
  const stopped = await normals()
  expect(stopped.state).toBe('done')
  expect(stopped.loaded).toBeGreaterThanOrEqual(30)
  expect(stopped.loaded).toBeLessThan(150)
  expect(stopped.next).not.toBeNull()
  await world.service.loadNormals(undefined, true)
  await world.idle()
  expect(await normals()).toMatchObject({ state: 'done', loaded: 150, next: null })
})
