import Database from 'better-sqlite3'
import { dirname, join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { beforeEach, expect, it } from 'vitest'
import { goldAt15, seasonOf, type Course } from '../../src/core/match'
import type { SyncState } from '../../src/core/types'
import { readCourse } from '../../src/sources/riot'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

let world: World
let a: FakePlayer
beforeEach(async () => {
  world = createWorld()
  a = world.riot.player('A')
  await world.service.submitKey(KEY)
  return () => world.close()
})

/** Games an hour apart, the last one an hour ago. Returns their numbers, the newest first. */
function play(count: number, options: GameOptions = {}, player = a) {
  const ids = Array.from({ length: count }, (_, i) =>
    world.riot.play([player], { startedAt: world.now() - (count - i) * HOUR, ...options }),
  )
  return ids.reverse()
}
const gold = async () => (await world.overview(50)).recent.map((game) => game.gold)
const isMatch = (path: string) => /matches\/\w+_\d+$/.test(path)

it('@spec ACC-014.S1 loads the gold after all matches, newest first', async () => {
  const ids = play(30)
  await world.add('A#EUW')
  expect(world.riot.matchRequests()).toEqual(ids)
  expect(world.riot.courseRequests()).toEqual(ids)
  const paths = world.riot.requests.map(({ path }) => path)
  expect(paths.findLastIndex(isMatch)).toBeLessThan(paths.findIndex((path) => path.endsWith('/timeline')))
  expect(await gold()).toEqual(Array(30).fill(0))
})

it('@spec ACC-014.S2 ACC-014.S3 asks only for games of this season that can have a value', async () => {
  play(2, { patch: '15.24', startedAt: world.now() - 360 * DAY })
  play(1, { minutes: 14.9 })
  play(1, { role: '' })
  play(1, { remake: true })
  const wanted = [...play(1, { patch: '16.1', minutes: 15 }), ...play(1, { patch: '16.24', startedAt: world.now() - 2 * HOUR })]
  await world.add('A#EUW')
  expect(world.riot.matchRequests()).toHaveLength(7)
  expect(world.riot.courseRequests()).toEqual(wanted)
  expect((await world.state()).status.storedMatches).toBe(7)
})

it('@spec ACC-014.S4 never asks twice, also after a restart or when the account comes back', async () => {
  const b = world.riot.player('B')
  play(3)
  world.riot.play([a, b])
  const [idA] = await world.add('A#EUW', 'B#EUW')
  expect(world.riot.courseRequests()).toHaveLength(4)
  await world.restart()
  await world.service.removeAccount(idA!)
  await world.update()
  await world.add('A#EUW')
  expect(world.riot.courseRequests()).toHaveLength(4)
  expect(await gold()).not.toContain(null)
})

it('@spec ACC-014.S5 the update counts as finished, and a new match comes before the rest of the gold', async () => {
  play(150)
  let seen: { sync: SyncState; now: number } | undefined
  let newest: string | undefined
  world.answered = () => {
    if (newest || world.riot.courseRequests().length !== 10) return
    newest = world.riot.play([a], { startedAt: world.now() - 40 * 60_000 })
    void world.service.update()
  }
  world.waiting = async () => {
    const { sync } = await world.state()
    if (sync.gold && !seen) seen = { sync, now: world.now() }
  }
  await world.add('A#EUW')
  const { sync, now } = seen!
  expect(sync).toMatchObject({ running: false, open: 0 })
  expect(sync.lastAt).not.toBeNull()
  expect(sync.gold!.stored + sync.gold!.open).toBeGreaterThanOrEqual(150)
  expect(sync.doneAt! - now).toBeGreaterThan(30_000)

  const courses = world.riot.courseRequests()
  expect(courses).toHaveLength(151)
  // The request that was on its way is completed; then the new match is found, loaded, and its gold comes next.
  expect(courses.indexOf(newest!)).toBeLessThanOrEqual(11)
  expect(world.riot.matchRequests().at(-1)).toBe(newest)
  expect(world.riot.overLimit).toBe(0)
  expect((await world.state()).sync).toMatchObject({ gold: null, doneAt: null })
}, 30_000)

it('@spec ACC-014.S5 a new match does not wait for minutes because gold is loading', async () => {
  play(200)
  let clicked = 0
  let newest: string | undefined
  world.waiting = async (ms) => {
    // The gold has used up its share and waits for minutes.
    if (clicked || ms < MINUTE || world.riot.courseRequests().length < 80) return
    clicked = world.now()
    newest = world.riot.play([a], { startedAt: world.now() - 40 * MINUTE })
    void world.service.update()
  }
  await world.add('A#EUW')
  const request = world.riot.requests.find(({ path }) => path.endsWith(newest!))
  expect(request!.at - clicked).toBeLessThan(5_000)
  expect(world.riot.overLimit).toBe(0)
}, 30_000)

it('@spec ACC-014.S5 says how long the gold will take', async () => {
  play(250)
  let end = 0
  world.waiting = async () => {
    const { gold: progress, doneAt } = await world.sync.state()
    if (progress && !end) end = doneAt!
  }
  await world.add('A#EUW')
  expect(Math.abs(end - world.now())).toBeLessThan(10_000)
}, 30_000)

it('@spec ACC-014.S5 ACC-002.S1 stops waiting when the account is removed', async () => {
  play(150)
  let removed = 0
  world.waiting = async (ms) => {
    const { sync, accounts } = await world.state()
    if (removed || ms < MINUTE || !sync.gold) return
    removed = world.now()
    await world.service.removeAccount(accounts[0]!.id)
    expect((await world.state()).sync).toMatchObject({ gold: null, doneAt: null })
  }
  await world.add('A#EUW')
  expect(removed).toBeGreaterThan(0)
  expect(world.now() - removed).toBeLessThan(5_000)
})

it('@spec ACC-014.S5 ACC-012.S1 an update while gold is loading tries again what was missing', async () => {
  const [, missing] = play(30)
  world.riot.fault = (_host, path) => (path.endsWith(missing!) ? { status: 200, body: '{}' } : undefined)
  world.answered = () => {
    if (world.riot.fault === undefined || world.riot.courseRequests().length < 5) return
    world.riot.fault = undefined
    void world.service.update()
  }
  await world.add('A#EUW')
  expect(world.riot.matchRequests().filter((id) => id === missing)).toHaveLength(2)
  expect((await world.state()).sync).toMatchObject({ stored: 30, open: 0 })
  expect(await gold()).toEqual(Array(30).fill(0))
})

it('@spec ACC-014.S6 one course that Riot does not deliver does not stop the others', async () => {
  const [, missing, broken] = play(8)
  world.riot.fault = (_host, path) => {
    if (path.endsWith(`${missing}/timeline`)) return { status: 404 }
    if (path.endsWith(`${broken}/timeline`)) return { status: 200, body: '{"metadata":{}}' }
  }
  const asked = () => world.riot.courseRequests().filter((id) => id === missing || id === broken).length
  await world.add('A#EUW')
  expect(world.riot.courseRequests()).toHaveLength(8)
  expect(await gold()).toEqual([0, null, null, 0, 0, 0, 0, 0])
  await world.update()
  await world.update()
  expect(asked()).toBe(6)
  await world.update()
  await world.restart()
  expect(asked()).toBe(6)
  expect(world.riot.courseRequests()).toHaveLength(6 + 6)
})

it('@spec ACC-014.S6 a fault at Riot does not cost a course its tries', async () => {
  play(12)
  world.riot.fault = (_host, path) => (path.endsWith('/timeline') ? { status: 503 } : undefined)
  await world.add('A#EUW')
  // Riot delivers none at all, so the app stops after four and does not blame the games.
  expect(world.riot.courseRequests()).toHaveLength(4)
  for (let i = 0; i < 5; i++) {
    // Riot does deliver matches in the same update.
    play(1)
    await world.update()
  }
  world.riot.fault = undefined
  await world.update()
  expect(await gold()).toEqual(Array(17).fill(0))
})

it('@spec STAT-009.S1 STAT-005.S2 compares with the lane opponent at 15 minutes', async () => {
  play(1, { gold: 350, role: 'JUNGLE' })
  play(1, { gold: -120, role: 'UTILITY', startedAt: world.now() - 2 * HOUR })
  play(1, { gold: 999, role: '', startedAt: world.now() - 3 * HOUR })
  await world.add('A#EUW')
  expect(await gold()).toEqual([350, -120, null])
})

it('@spec STAT-009 takes the minute nearest to 15:00, and none when it is too far away', () => {
  const course = (times: number[]): Course => ({
    times: times.map((seconds) => seconds * 1_000),
    players: [{ number: 3, gold: times.map((_, i) => i * 100), cs: [], xp: [], level: [] }],
  })
  expect(goldAt15(course([0, 840, 900.3, 960])).get(3)).toBe(200)
  expect(goldAt15(course([0, 841, 901, 905])).get(3)).toBe(200)
  expect(goldAt15(course([0, 840, 960])).size).toBe(0)
  expect(goldAt15(course([])).size).toBe(0)
})

it('keeps four values per minute of every player from the course of a game', () => {
  const id = world.riot.play([a], { minutes: 20, gold: 350 })
  const { matchId, times, players } = readCourse(world.riot.courseText(id, KEY))
  expect(matchId).toBe(id)
  expect(times).toHaveLength(22)
  expect(players.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  expect(players[1]).toMatchObject({ gold: expect.arrayContaining([5_000]), level: expect.arrayContaining([1, 11]) })
  expect(players[1]!.cs[10]).toBe(61)
  for (const { gold: g, cs, xp, level } of players) expect([g, cs, xp, level].map((row) => row.length)).toEqual([22, 22, 22, 22])
  const text = world.riot.courseText(id, KEY)
  for (const wrong of ['{}', text.replace('"totalGold"', '"other"'), text.replace(/"10":\{[^}]*\}/, '"9":null')]) {
    expect(() => readCourse(wrong)).toThrow('unexpected')
  }
})

/** The course of a game of 20 minutes with these events in its frames, by minute. */
function courseWith(events: Record<number, unknown>): string {
  const course = JSON.parse(world.riot.courseText(world.riot.play([a], { minutes: 20 }), KEY))
  for (const [minute, list] of Object.entries(events)) course.info.frames[Number(minute)].events = list
  return JSON.stringify(course)
}
const kill = (timestamp: number, killerId: number, victimId: number, helpers?: number[]) => ({
  ...{ type: 'CHAMPION_KILL' as const, timestamp, killerId, victimId, position: { x: 1_200, y: 9_800 }, bounty: 300 },
  ...(helpers && { assistingParticipantIds: helpers }),
})

it('@spec ACC-018.S1 ACC-018.S2 keeps every kill of the course in its order', () => {
  const { kills } = readCourse(
    courseWith({
      4: [{ type: 'WARD_PLACED', timestamp: 190_000 }, kill(200_500, 6, 1, [7])],
      9: [kill(539_000, 0, 6), kill(521_000, 2, 7)],
    }),
  )
  const place = { x: 1_200, y: 9_800 }
  expect(kills).toEqual([
    { at: 200_500, ...place, killer: 6, victim: 1, helpers: [7] },
    { at: 521_000, ...place, killer: 2, victim: 7, helpers: [] },
    { at: 539_000, ...place, killer: null, victim: 6, helpers: [] },
  ])
  expect(readCourse(courseWith({})).kills).toEqual([])
})

it('@spec ACC-018.S1 stores the kills with the match', async () => {
  const [id] = play(1)
  world.riot.kills = [kill(300_000, 6, 1)]
  await world.add('A#EUW')
  expect(world.riot.courseRequests()).toEqual([id])
  const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'), { readonly: true })
  const body = db.prepare('select body from match_course').pluck().get() as Buffer
  db.close()
  expect(JSON.parse(gunzipSync(body).toString('utf8')).kills).toEqual([{ at: 300_000, x: 1_200, y: 9_800, killer: 6, victim: 1, helpers: [] }])
})

it('@spec ACC-018.S3 a course without kills says that they are not known, and gives the gold all the same', () => {
  for (const events of [undefined, 'none', [{ type: 'CHAMPION_KILL', timestamp: 5 }], [kill(5, 1, 0)]]) {
    const course = readCourse(courseWith({ 3: events }))
    expect(course).not.toHaveProperty('kills')
    expect(goldAt15(course).size).toBe(10)
  }
})

it('@spec STAT-008 knows the season of a patch', () => {
  expect(seasonOf('16.24')).toBe(16)
  expect(seasonOf('16.24.1', '15.1', null, undefined)).toBe(16)
  expect(seasonOf('9.24', '16.1')).toBe(16)
  expect(seasonOf(null)).toBeNull()
})
