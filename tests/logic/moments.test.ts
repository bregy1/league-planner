// The moments that decided a game. spec: GAME-010 to GAME-013, GAME-006.S7
import Database from 'better-sqlite3'
import { dirname, join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Kill, Taken } from '../../src/core/match'
import type { Minutes, Moment } from '../../src/core/minutes'
import { chanceOf, decidingMoments, eventsOf, happenedIn, storyOf, trueTaken } from '../../src/core/moments'
import { readCourse } from '../../src/sources/riot'
import type { FakePlayer } from '../fakeRiot'
import { ALL_GAMES, createWorld, KEY, type World } from './world'

const MINUTE = 60_000
/** The lead at every minute from 0 on. */
const over = (...leads: number[]): Moment[] => leads.map((lead, i) => ({ at: i * MINUTE, mine: lead, theirs: 0, lead }))
const flat = (lead: number, minutes: number) => Array.from({ length: minutes }, () => lead)
const spans = (moments: Moment[]) => decidingMoments(moments).map(({ start, end }) => [start / MINUTE, end / MINUTE])

describe('the chance to win', () => {
  it('@spec GAME-013.S1 is even at the same gold, and both sides are 100% together', () => {
    for (const minute of [0, 7, 31.5]) expect(chanceOf(0, minute)).toBe(0.5)
    for (const [lead, minute] of [[300, 3], [2_500, 15], [9_000, 40]] as const) expect(chanceOf(lead, minute) + chanceOf(-lead, minute)).toBeCloseTo(1, 10)
  })

  it('@spec GAME-013.S2 a lead counts a bit less the later it is', () => {
    const at = (minute: number) => Math.round(100 * chanceOf(2_000, minute))
    expect([8, 20, 30].map(at)).toEqual([77, 69, 66])
  })
})

describe('the moments', () => {
  it('@spec GAME-010.S1 are as short as what happened, and none overlaps with another', () => {
    // 3,000 in one minute, and nothing around it.
    expect(spans(over(...flat(0, 11), ...flat(3_000, 10)))).toEqual([[10, 11]])
    // Two fights in a row are one moment, as long as it is three minutes at most.
    expect(spans(over(...flat(0, 11), 1_500, 1_500, ...flat(3_000, 10)))).toEqual([[10, 13]])
    const game = over(...flat(0, 11), 2_500, 2_500, 2_500, -1_000, -1_000, -1_000, -1_000, 4_000, 4_000)
    const found = decidingMoments(game)
    expect(spans(game)).toEqual([[10, 11], [13, 14], [17, 18]])
    expect(found.map(({ gold, lead }) => [gold, lead])).toEqual([[2_500, 2_500], [-3_500, -1_000], [5_000, 4_000]])
    for (const { before, after, start, end, gold, lead } of found) {
      expect(before).toBeCloseTo(chanceOf(lead - gold, start / MINUTE), 10)
      expect(after).toBeCloseTo(chanceOf(lead, end / MINUTE), 10)
    }
  })

  it('@spec GAME-010.S1 a minute at the edge needs a fifth of the change', () => {
    // The first minute brings next to nothing, in the second one it does.
    expect(spans(over(...flat(0, 21), 300, ...flat(4_000, 10)))).toEqual([[21, 22]])
    expect(spans(over(...flat(0, 21), 1_200, ...flat(4_000, 10)))).toEqual([[20, 22]])
  })

  it('@spec GAME-010.S1 five at most, those that changed the chance most, in their order', () => {
    // Seven swings, each with five quiet minutes before it. The third and the fifth are the smallest.
    const game = over(...[0, 2_500, 0, 1_500, -1_500, 0, -3_500, 1_000].flatMap((lead) => flat(lead, 5)))
    expect(spans(game)).toEqual([[4, 5], [9, 10], [19, 20], [29, 30], [34, 35]])
    // 4,000 more when far ahead change less than 1,500 in an even game.
    expect(spans(over(...flat(0, 6), ...flat(1_500, 15), ...flat(12_000, 5), ...flat(16_000, 5)))).toEqual([[5, 6], [20, 21]])
  })

  it('@spec GAME-010.S4 GAME-010.S5 nothing in the first two minutes, and nothing in an even game', () => {
    expect(spans(over(0, 900, ...flat(900, 20)))).toEqual([])
    expect(spans(over(0, 0, 0, 900, ...flat(900, 20)))).toEqual([[2, 3]])
    expect(spans(over(...Array.from({ length: 30 }, (_, i) => 60 * i)))).toEqual([])
    expect(decidingMoments([])).toEqual([])
  })

  it('@spec GAME-010.S2 one that the game ends with says so, because the last minute is not a full one', () => {
    const game = [...over(...flat(0, 30)), { at: 30.7 * MINUTE, mine: 6_000, theirs: 0, lead: 6_000 }]
    expect(decidingMoments(game)).toMatchObject([{ start: 29 * MINUTE, end: 30.7 * MINUTE, toEnd: true }])
    expect(decidingMoments(over(...flat(0, 11), ...flat(3_000, 10)))).toMatchObject([{ toEnd: false }])
  })

  it('@spec GAME-010.S7 the other team has the same ones, the other way round', () => {
    const game = over(...flat(0, 11), 2_500, 2_500, 2_500, -1_000, -1_000)
    const [mine, theirs] = [decidingMoments(game), decidingMoments(game.map((moment) => ({ ...moment, lead: -moment.lead })))]
    expect(theirs.map(({ start, end, gold }) => [start, end, -gold])).toEqual(mine.map(({ start, end, gold }) => [start, end, gold]))
    for (const [i, { before }] of theirs.entries()) expect(before + mine[i]!.before).toBeCloseTo(1, 10)
  })
})

describe('the snowball', () => {
  const story = (moments: Moment[], won: boolean) => storyOf(moments, decidingMoments(moments), won)

  it('@spec GAME-011.S1 names the minute since when the winner was ahead to the end, and its moment', () => {
    const game = over(...flat(0, 8), -2_000, -2_000, -2_000, 1_500, ...flat(4_000, 10))
    expect(spans(game)).toEqual([[7, 8], [10, 12]])
    expect(story(game, true)).toEqual({ kind: 'from', minute: 11, snowball: 1, lost: { chance: chanceOf(2_000, 8), minute: 8 } })
    // Slowly, so that no moment has it.
    expect(story(over(...flat(-300, 10), ...Array.from({ length: 20 }, (_, i) => -200 + 60 * i)), true)).toMatchObject({ kind: 'from', minute: 14, snowball: null, lost: null })
    // As the team that lost sees the same game.
    expect(story(game.map((moment) => ({ ...moment, lead: -moment.lead })), false)).toMatchObject({ kind: 'from', minute: 11, snowball: 1 })
  })

  it('@spec GAME-011.S2 GAME-011.S3 from the start, or never', () => {
    expect(story(over(0, 0, 100, 1_500, ...flat(3_000, 20)), true)).toMatchObject({ kind: 'start', minute: 2, snowball: null, lost: null })
    expect(story(over(0, 0, 0, 0, 1_500, ...flat(3_000, 20)), true)).toMatchObject({ kind: 'from', minute: 4, snowball: 0 })
    expect(story(over(...flat(0, 10), ...flat(-1_000, 20)), true)).toMatchObject({ kind: 'behind', minute: 29, snowball: null })
    // Even to the last coin is not ahead.
    expect(story(over(...flat(0, 10)), false)).toMatchObject({ kind: 'behind' })
    expect(story([], true)).toBeNull()
  })

  it('@spec GAME-011.S5 nothing when nobody won', () => {
    const game = over(0, 0, 0, 1_500, 3_000)
    expect(storyOf(game, decidingMoments(game), null)).toBeNull()
  })

  it('@spec GAME-011.S4 what was thrown, from 75% on', () => {
    const upTo = (lead: number) => story(over(...flat(0, 10), lead, ...flat(-3_000, 10)), false)
    expect(chanceOf(2_000, 10)).toBeLessThan(0.75)
    expect(upTo(2_000)!.lost).toBeNull()
    expect(upTo(2_100)!.lost).toEqual({ minute: 10, chance: chanceOf(2_100, 10) })
  })
})

const PLAYERS = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, side: i < 5 ? 100 : 200 }))
const DRAKE_PIT = { x: 9_850, y: 4_400 }
const MID = { x: 7_400, y: 7_400 }
const killed = (at: number, killer: number | null, victim: number, place = DRAKE_PIT): Kill => ({ at, ...place, killer, victim, helpers: [] })
const fell = (at: number, what: Taken['what'], side: number, kind?: Taken['kind']): Taken => ({ at, what, side, ...(kind && { kind }) })

describe('what happened in a moment', () => {
  const window = { start: 10 * MINUTE, end: 12 * MINUTE }

  it('@spec GAME-010.S2 has the kills of both teams, the place of most of them and the objectives', () => {
    const kills = [killed(10 * MINUTE, 1, 6), killed(10 * MINUTE + 1, 1, 7), killed(11 * MINUTE, 6, 2), killed(11.5 * MINUTE, 3, 8), killed(12 * MINUTE, null, 1, MID), killed(12 * MINUTE + 1, 1, 9)]
    const taken = [fell(9 * MINUTE, 'tower', 100), fell(11.8 * MINUTE, 'dragon', 200)]
    const ours = happenedIn(window, kills, taken, PLAYERS, 100)
    // What fell at the very minute is in its gold already. Nobody gets a kill for a death to a tower.
    expect(ours).toMatchObject({ mine: 2, theirs: 1, place: 'drakePit', taken: [taken[1]] })
    expect(ours.kills).toEqual(kills.slice(1, 5))
    expect(happenedIn(window, kills, taken, PLAYERS, 200)).toMatchObject({ mine: 1, theirs: 2 })
    // As many in one place as in the other.
    expect(happenedIn(window, [killed(11 * MINUTE, 1, 6), killed(11 * MINUTE, 1, 7, MID)], [], PLAYERS, 100).place).toBeNull()
    // All over the map.
    const apart = [killed(11 * MINUTE, 1, 6), killed(11 * MINUTE, 1, 6, MID), killed(11 * MINUTE, 1, 6, { x: 800, y: 800 })]
    expect(happenedIn(window, apart, [], PLAYERS, 100).place).toBeNull()
    expect(happenedIn(window, [apart[2]!], [], PLAYERS, 200).place).toBe('theirBase')
    expect(happenedIn(window, [], [], PLAYERS, 100)).toMatchObject({ mine: 0, theirs: 0, place: null })
  })

  it('@spec GAME-012.S1 GAME-012.S2 in the order it happened, and voidgrubs of one go as one', () => {
    const grubs = [0, 12, 30, 300].map((s) => fell(8 * MINUTE + s * 1_000, 'horde', 100))
    const events = eventsOf({ kills: [killed(8 * MINUTE + 5_000, 1, 6)], taken: [...grubs, fell(8 * MINUTE + 20_000, 'horde', 200), fell(20 * MINUTE, 'tower', 100), fell(20 * MINUTE + 5_000, 'tower', 100)] })
    expect(events.map((event) => (event.kind === 'kill' ? 'kill' : `${event.count} ${event.taken.what} ${event.taken.side}`))).toEqual(['3 horde 100', 'kill', '1 horde 200', '1 horde 100', '1 tower 100', '1 tower 100'])
  })

  it('@spec GAME-012.S3 keeps only the kinds whose number is right for both teams', () => {
    const taken = [fell(1, 'dragon', 100), fell(2, 'dragon', 100), fell(3, 'tower', 200), fell(4, 'baron', 100), fell(5, 'inhibitor', 200)]
    const totals = (dragon: number, tower: number) => [
      { side: 100, objectives: { dragon: { count: dragon }, tower: { count: 0 }, baron: { count: 1 } } },
      { side: 200, objectives: { dragon: { count: 0 }, tower: { count: tower }, baron: { count: 0 }, inhibitor: { count: 1 } } },
    ]
    expect(trueTaken(taken, totals(2, 1)).map(({ what }) => what)).toEqual(['dragon', 'dragon', 'tower', 'baron'])
    expect(trueTaken(taken, totals(3, 1)).map(({ what }) => what)).toEqual(['tower', 'baron'])
    expect(trueTaken(taken, totals(2, 0)).map(({ what }) => what)).toEqual(['dragon', 'dragon', 'baron'])
    expect(trueTaken(taken, [])).toEqual([])
  })
})

describe('from Riot to the page', () => {
  let world: World
  let a: FakePlayer
  beforeEach(async () => {
    world = createWorld()
    a = world.riot.player('A')
    await world.service.submitKey(KEY)
    return () => world.close()
  })
  const monster = (timestamp: number, killerId: number, monsterType: string, monsterSubType?: string, killerTeamId = killerId > 5 ? 200 : 100) => ({ type: 'ELITE_MONSTER_KILL', timestamp, killerId, killerTeamId, monsterType, ...(monsterSubType && { monsterSubType }), position: DRAKE_PIT, bounty: 0 })
  const building = (timestamp: number, killerId: number, teamId: number, buildingType = 'TOWER_BUILDING', laneType = 'MID_LANE') => ({ type: 'BUILDING_KILL', timestamp, killerId, teamId, buildingType, laneType, towerType: 'OUTER_TURRET', position: MID })
  const kill = { type: 'CHAMPION_KILL' as const, timestamp: 600_000, killerId: 1, victimId: 6, position: DRAKE_PIT }
  /** One drake for blue and one tower for red, in a game of 30 minutes. */
  function play() {
    world.riot.kills = [kill]
    world.riot.fallen = [monster(610_000, 2, 'DRAGON', 'FIRE_DRAGON'), building(900_000, 0, 100)]
    return world.riot.play([a], { championId: 103, role: 'MIDDLE', minutes: 30, against: { MIDDLE: 238 }, startedAt: world.now() - 60 * MINUTE, objectives: { dragon: { blue: 1, red: 0, first: 'blue' }, tower: { blue: 0, red: 1, first: 'red' } } })
  }
  const game = async () => (await world.service.getOverview(ALL_GAMES, 10)).recent[0]!.id
  const happened = (minutes: Minutes | null) => (minutes?.state === 'stored' ? minutes.happened : null)
  const file = () => join(dirname(world.keyFile), 'planner.sqlite')
  /** As an app stored it that did not read objectives yet. */
  function makeOld({ kills = false } = {}) {
    const db = new Database(file())
    const course = JSON.parse(gunzipSync(db.prepare('select body from match_course').pluck().get() as Buffer).toString('utf8'))
    delete course.taken
    if (!kills) delete course.kills
    db.prepare('update match_course set body = ?').run(gzipSync(JSON.stringify(course)))
    db.close()
  }

  it('@spec GAME-012.S2 reads each kind with the side that took it', () => {
    const textWith = (...fallen: object[]) => {
      world.riot.fallen = fallen as typeof world.riot.fallen
      return world.riot.courseText(world.riot.play([a], { minutes: 30 }), KEY)
    }
    const read = (...fallen: object[]) => readCourse(textWith(...fallen)).taken
    expect(
      read(monster(500_000, 7, 'DRAGON', 'CHEMTECH_DRAGON'), monster(400_000, 3, 'HORDE'), monster(840_000, 0, 'RIFTHERALD', undefined, 200), monster(1_500_000, 1, 'BARON_NASHOR'), building(1_000_000, 4, 200), building(1_100_000, 0, 100, 'INHIBITOR_BUILDING', 'BOT_LANE')),
    ).toEqual([
      { at: 400_000, what: 'horde', side: 100 },
      { at: 500_000, what: 'dragon', side: 200, kind: 'CHEMTECH' },
      { at: 840_000, what: 'riftHerald', side: 200 },
      { at: 1_000_000, what: 'tower', side: 100, kind: 'MID' },
      { at: 1_100_000, what: 'inhibitor', side: 200, kind: 'BOT' },
      { at: 1_500_000, what: 'baron', side: 100 },
    ])
    // A new kind is left out, a drake of a new kind is a drake.
    expect(read(monster(400_000, 3, 'SOMETHING_NEW'), monster(500_000, 3, 'DRAGON', 'GOLD_DRAGON'))).toEqual([{ at: 500_000, what: 'dragon', side: 100 }])
    // One that cannot be read makes every number wrong. The gold is there all the same.
    expect(read(building(400_000, 0, 300))).toBeNull()
    expect(readCourse(textWith({ type: 'BUILDING_KILL' }, { type: 'BUILDING_KILL', timestamp: 5 })).players).toHaveLength(10)
  })

  it('@spec GAME-010.S2 GAME-012.S3 a game that is loaded from now on has all of it with its one request', async () => {
    const match = play()
    await world.add('A#EUW')
    const id = await game()
    expect(happened(await world.service.getMinutes(id))).toEqual({
      state: 'known',
      kills: [{ at: 600_000, ...DRAKE_PIT, killer: 1, victim: 6, helpers: [] }],
      taken: [{ at: 610_000, what: 'dragon', side: 100, kind: 'FIRE' }, { at: 900_000, what: 'tower', side: 200, kind: 'MID' }],
    })
    await world.service.loadMinutes(id)
    expect(world.riot.courseRequests()).toEqual([match])
    // Riot's total says otherwise.
    const db = new Database(file())
    const raw = JSON.parse(gunzipSync(db.prepare('select body from match_raw').pluck().get() as Buffer).toString('utf8'))
    raw.info.teams[0].objectives.dragon.kills = 2
    db.prepare('update match_raw set body = ?').run(gzipSync(JSON.stringify(raw)))
    db.close()
    expect(happened(await world.service.getMinutes(id))!.taken.map(({ what }) => what)).toEqual(['tower'])
  })

  it('@spec GAME-006.S7 minutes from before are there at once, and the rest comes with one request', async () => {
    const match = play()
    await world.add('A#EUW')
    makeOld()
    const id = await game()
    const before = await world.service.getMinutes(id)
    expect(before).toMatchObject({ state: 'stored', happened: { state: 'open', kills: null, taken: [] } })
    expect(world.riot.courseRequests()).toEqual([match])
    const [first, second] = await Promise.all([world.service.loadMinutes(id), world.service.loadMinutes(id)])
    expect(happened(first)).toMatchObject({ state: 'known', kills: [{ victim: 6 }], taken: [{ what: 'dragon' }, { what: 'tower' }] })
    expect(second).toEqual(first)
    await world.service.loadMinutes(id)
    expect(world.riot.courseRequests()).toEqual([match, match])
  })

  it('@spec GAME-006.S7 what Riot has no longer, or writes in a way nobody knows, is not asked for again', async () => {
    const match = play()
    await world.add('A#EUW')
    makeOld({ kills: true })
    const id = await game()
    world.riot.fault = (_, path) => (path.endsWith('/timeline') ? { status: 404 } : undefined)
    expect(await world.service.loadMinutes(id)).toMatchObject({ state: 'stored', course: { players: { length: 10 } }, happened: { state: 'gone', kills: [{ victim: 6 }] } })
    world.riot.fault = undefined
    await world.service.loadMinutes(id)
    expect(world.riot.courseRequests()).toEqual([match, match])
    // An answer that cannot be read at all is not tried a second time either, and takes nothing away.
    makeOld({ kills: true })
    const db = new Database(file())
    db.prepare('update match_course set tries = 0').run()
    db.close()
    const written = world.riot.courseText
    world.riot.courseText = () => '{}'
    expect(await world.service.loadMinutes(id)).toMatchObject({ state: 'stored', course: { players: { length: 10 } }, happened: { state: 'gone', kills: [{ victim: 6 }] } })
    world.riot.courseText = written
    await world.service.loadMinutes(id)
    expect(world.riot.courseRequests()).toEqual([match, match, match])
    // The same for objectives that cannot be read.
    world.riot.fallen = [building(400_000, 0, 300)] as typeof world.riot.fallen
    world.riot.play([a], { minutes: 30, startedAt: world.now() - 10 * MINUTE })
    await world.service.update()
    await world.idle()
    const other = await game()
    expect(other).not.toBe(id)
    expect(happened(await world.service.getMinutes(other))).toMatchObject({ state: 'gone', taken: [] })
  })

  it('@spec GAME-012.S4 without a key or an answer the minutes stay, and say why nothing more is there', async () => {
    play()
    await world.add('A#EUW')
    makeOld()
    const id = await game()
    world.offline = true
    expect(await world.service.loadMinutes(id)).toMatchObject({ state: 'stored', course: { players: { length: 10 } }, happened: { state: 'failed', kills: null } })
    world.offline = false
    world.riot.fault = () => ({ status: 403 })
    expect(happened(await world.service.loadMinutes(id))).toMatchObject({ state: 'noKey' })
    expect(happened(await world.service.getMinutes(id))).toMatchObject({ state: 'noKey' })
  })
})
