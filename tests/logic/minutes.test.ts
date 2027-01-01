import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GAME_NUMBERS, type GameNumber, type NumbersOfGame } from '../../src/core/game'
import { ROLES } from '../../src/core/match'
import { highest, leadOver, minuteOf, readings, scaleOf, type Minutes, type Moment } from '../../src/core/minutes'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, type World } from './world'

const numbers = Object.fromEntries(GAME_NUMBERS.map((name) => [name, 0])) as Record<GameNumber, number | null>
const game: NumbersOfGame = { seconds: 1_590, players: Array.from({ length: 10 }, (_, i) => ({ number: i + 1, side: i < 5 ? 100 : 200, role: ROLES[i % 5]!, numbers })) }
const MID = 3
const [me, theirs] = [game.players[MID - 1]!, game.players[MID + 4]!]
/** Every player has so much at each of these moments. */
const course = (times: number[], of: (number: number, i: number) => number) => ({
  times,
  players: game.players.map(({ number }) => ({ number, gold: times.map((_, i) => of(number, i)), xp: times.map((_, i) => 10 * of(number, i)), cs: times.map(() => number), level: times.map(() => 1) })),
})
/** As Riot writes them: each minute some milliseconds late, and the end. */
const TIMES = [...Array.from({ length: 27 }, (_, minute) => minute * 60_017), 1_590_300]
const leads = (moments: Moment[]) => moments.map(({ lead }) => lead)
const at = (...all: number[]): Moment[] => all.map((lead, i) => ({ at: i * 60_000, mine: lead, theirs: 0, lead }))

describe('the lead over the minutes', () => {
  it('@spec GAME-005.S1 adds up both teams at every minute, from my side', () => {
    const even = course([0, 60_017, 90_000], (number, i) => (number === MID ? 500 + 300 * i : 500))
    const moments = leadOver(game, me, even, 'gold', 'teams')
    expect(moments).toEqual([{ at: 0, mine: 2_500, theirs: 2_500, lead: 0 }, { at: 60_017, mine: 2_800, theirs: 2_500, lead: 300 }, { at: 90_000, mine: 3_100, theirs: 2_500, lead: 600 }])
    // The same game as my opponent sees it.
    expect(leads(leadOver(game, theirs, even, 'gold', 'teams'))).toEqual(leads(moments).map((lead) => 0 - lead))
    expect(leads(leadOver(game, me, even, 'xp', 'teams'))).toEqual([0, 3_000, 6_000])
  })

  it('@spec GAME-005.S2 my lane is me against my lane opponent, and nothing without lanes', () => {
    const some = course([0, 60_017], (number, i) => number * 100 * i)
    expect(leadOver(game, me, some, 'gold', 'lane')).toEqual([{ at: 0, mine: 0, theirs: 0, lead: 0 }, { at: 60_017, mine: 300, theirs: 800, lead: -500 }])
    const aram = { ...game, players: game.players.map((player) => ({ ...player, role: null })) }
    expect(leadOver(aram, aram.players[0]!, some, 'gold', 'lane')).toEqual([])
    expect(leadOver(aram, aram.players[0]!, some, 'gold', 'teams')).toHaveLength(2)
  })

  it('says nothing when a player is missing in the course', () => {
    const some = course([0], () => 1)
    expect(leadOver(game, me, { ...some, players: some.players.slice(1) }, 'gold', 'teams')).toEqual([])
  })

  it('@spec GAME-005.S4 the table has every fifth minute and the end', () => {
    const moments = leadOver(game, me, course(TIMES, (number) => number), 'gold', 'teams')
    expect(readings(moments).map(minuteOf)).toEqual([5, 10, 15, 20, 25, 26])
    expect(readings(moments).at(-1)).toBe(moments.at(-1))
    // It ended ten seconds after 25 minutes: one column for both.
    const short = leadOver(game, me, course([...TIMES.slice(0, 26), 1_510_000], (number) => number), 'gold', 'teams')
    expect(readings(short).map(minuteOf)).toEqual([5, 10, 15, 20, 25])
    expect(readings(short).at(-1)!.at).toBe(1_510_000)
    expect(readings([])).toEqual([])
  })

  it('@spec GAME-005.S1 names the highest lead of each side, and none of a side that never led', () => {
    const moments = at(0, 300, -1_200, 4_000, 4_000, 2_500)
    expect(highest(moments)).toEqual({ mine: moments[3], theirs: moments[2] })
    expect(highest(at(0, 5, 9))).toMatchObject({ theirs: null })
    expect(highest(at(0, 0))).toEqual({ mine: null, theirs: null })
    // Five gold in the first minute are no lead.
    expect(highest(at(0, -5, 14_266))).toMatchObject({ mine: { lead: 14_266 }, theirs: null })
    expect(highest(at(0, -900, 80))).toMatchObject({ mine: null, theirs: { lead: -900 } })
  })

  it('the lines of the graph are round numbers around everything, with 0 among them', () => {
    expect(scaleOf(at(0, 4_300, -1_200))).toEqual({ low: -2_000, high: 6_000, lines: [-2_000, 0, 2_000, 4_000, 6_000] })
    expect(scaleOf(at(0, 12, 31))).toEqual({ low: 0, high: 40, lines: [0, 10, 20, 30, 40] })
    expect(scaleOf(at(0, -1, -2))).toEqual({ low: -2, high: 0, lines: [-2, -1, 0] })
    expect(scaleOf(at(0, 0))).toEqual({ low: -1, high: 1, lines: [-1, 0, 1] })
    // Next to nothing on one side takes no third of the graph.
    expect(scaleOf(at(0, -5, 14_266))).toEqual({ low: -1_250, high: 15_000, lines: [0, 5_000, 10_000, 15_000] })
    for (const top of [1, 7, 99, 640, 12_345, 88_000]) {
      const { low, high, lines } = scaleOf(at(-top / 3, top))
      expect(lines).toContain(0)
      expect(low).toBeLessThanOrEqual(-top / 3)
      expect(high).toBeGreaterThanOrEqual(top)
      expect(lines.length).toBeLessThanOrEqual(7)
    }
  })
})

describe('the minutes of a stored game', () => {
  let world: World
  let a: FakePlayer
  beforeEach(async () => {
    world = createWorld()
    a = world.riot.player('A')
    await world.service.submitKey(KEY)
    return () => world.close()
  })
  const mid: GameOptions = { championId: 103, role: 'MIDDLE', minutes: 30, against: { MIDDLE: 238 } }
  const newest = async () => (await world.service.getOverview(ALL_GAMES, 100)).recent[0]!.id
  /** Of the season before, so that nothing loads its minutes by itself. */
  async function old(more: GameOptions = {}): Promise<{ id: string; match: string }> {
    const match = world.riot.play([a], { ...mid, patch: '15.20', startedAt: world.now() - 90 * DAY, ...more })
    // It says which season it is, and is too short for gold at 15 minutes.
    world.riot.play([a], { ...mid, minutes: 14, startedAt: world.now() - HOUR })
    await world.add('A#EUW')
    return { id: (await world.service.getOverview(ALL_GAMES, 100)).recent[1]!.id, match }
  }

  it('@spec GAME-005.S1 those of this season are there without a request', async () => {
    world.riot.play([a], { ...mid, startedAt: world.now() - HOUR })
    await world.add('A#EUW')
    const before = world.riot.requests.length
    const id = await newest()
    const found = (await world.service.getMinutes(id))!
    const detail = (await world.service.getGame(id))!
    expect(found).toMatchObject({ state: 'stored', course: { players: expect.objectContaining({ length: 10 }) } })
    const { course } = found as Extract<Minutes, { state: 'stored' }>
    const moments = leadOver(detail, detail.players.find(({ number }) => number === detail.me)!, course, 'gold', 'teams')
    expect(moments).toHaveLength(32)
    expect(readings(moments).map(minuteOf)).toEqual([5, 10, 15, 20, 25, 30])
    // Only what the page needs: no kills with their places.
    expect(Object.keys(course).sort()).toEqual(['players', 'times'])
    await world.service.loadMinutes(id)
    expect(world.riot.requests.length).toBe(before)
  })

  it('@spec GAME-006.S1 GAME-006.S2 one request on a click, and never again', async () => {
    const { id, match } = await old()
    expect(await world.service.getMinutes(id)).toEqual({ state: 'open' })
    expect(world.riot.courseRequests()).toEqual([])
    const news = vi.spyOn(world.exchange, 'hasNews')
    // Pressed twice, as after going to another game and back.
    const [first, second] = await Promise.all([world.service.loadMinutes(id), world.service.loadMinutes(id)])
    expect(first).toMatchObject({ state: 'stored' })
    expect(second).toEqual(first)
    // The others get them with the next exchange.
    expect(news).toHaveBeenCalledTimes(1)
    expect(await world.service.getMinutes(id)).toEqual(first)
    await world.service.loadMinutes(id)
    expect(world.riot.courseRequests()).toEqual([match])
  })

  it('a game that does not count changes no number, also with its minutes', async () => {
    world.riot.play([a], { ...mid, startedAt: world.now() - 2 * HOUR })
    world.riot.play([a], { ...mid, queue: 400, startedAt: world.now() - HOUR })
    await world.add('A#EUW')
    await world.service.loadNormals()
    await world.idle()
    const numbers = async () => JSON.stringify([await world.service.getOverview(ALL_GAMES, 100), await world.service.getChampion(ALL_GAMES, 103, 'lane', 100)])
    const before = await numbers()
    const [normal] = (await world.service.getOverview(ALL_GAMES, 100, undefined, true)).recent
    expect(normal!.queue).toBe('normal')
    expect(await world.service.loadMinutes(normal!.id)).toMatchObject({ state: 'stored' })
    expect(await numbers()).toBe(before)
  })

  it('@spec GAME-006.S3 without a key nothing can be asked', async () => {
    const { id } = await old()
    world.riot.fault = () => ({ status: 403 })
    expect(await world.service.loadMinutes(id)).toEqual({ state: 'noKey' })
    world.riot.fault = undefined
    const before = world.riot.requests.length
    expect(await world.service.getMinutes(id)).toEqual({ state: 'noKey' })
    expect(await world.service.loadMinutes(id)).toEqual({ state: 'noKey' })
    expect(world.riot.requests.length).toBe(before)
  })

  it('@spec GAME-006.S4 when Riot has them no longer, it is not asked again', async () => {
    const { id, match } = await old()
    world.riot.fault = (_, path) => (path.endsWith('/timeline') ? { status: 404 } : undefined)
    expect(await world.service.loadMinutes(id)).toEqual({ state: 'gone' })
    world.riot.fault = undefined
    expect(await world.service.loadMinutes(id)).toEqual({ state: 'gone' })
    expect(world.riot.courseRequests()).toEqual([match])
  })

  it('@spec GAME-006.S5 without an answer it can be asked for again', async () => {
    const { id } = await old()
    world.offline = true
    expect(await world.service.loadMinutes(id)).toEqual({ state: 'failed' })
    expect(await world.service.getMinutes(id)).toEqual({ state: 'open' })
    world.offline = false
    expect(await world.service.loadMinutes(id)).toMatchObject({ state: 'stored' })
  })
})
