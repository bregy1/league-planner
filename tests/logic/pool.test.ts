import { expect, it } from 'vitest'
import { estimateOf, heldBack, heldLast, learningPlan, poolMembers, poolNumbers, poolOffer, sortPool } from '../../src/core/pool'
import type { Game } from '../../src/core/stats'
import type { Champion, PoolColumn, PoolEntry, PoolRow } from '../../src/core/types'

const DAY = 24 * 60 * 60 * 1000
const NOW = 1_000 * DAY

const named = (name: string): Champion => ({ id: [...name].reduce((id, letter) => id * 31 + letter.charCodeAt(0), 7) % 1_000_003, name })
const AHRI = named('Ahri')

interface Change extends Partial<Omit<Game, 'champion' | 'opponent' | 'startedAt'>> {
  /** How long ago, in days. */
  ago?: number
  against?: string
}

/** `wins` won and `losses` lost games with a champion, today unless said otherwise. */
function record(name: string, wins: number, losses: number, { ago = 0, against, ...change }: Change = {}): Game[] {
  return Array.from({ length: wins + losses }, (_, i) => ({
    ...{ id: `${name}${ago}-${i}`, matchId: 'm', accountId: 'a', queue: 'solo' as const, patch: '16.24', seconds: 1_800, role: 'MIDDLE' as const },
    ...{ kills: 1, deaths: 1, assists: 1, cs: 100, vision: 10, gold: null },
    champion: named(name),
    opponent: against ? named(against) : null,
    win: i < wins,
    startedAt: NOW - ago * DAY,
    ...change,
  }))
}

/** The newest first, as the data gives them. */
const newest = (games: Game[]) => games.toSorted((a, b) => b.startedAt - a.startedAt)
const entry = (name: string, change: Partial<PoolEntry> = {}): PoolEntry => ({ champion: named(name), status: null, role: null, rating: null, plan: null, ...change })
const plan = (name: string, since = 0, goal = 20, note = '') => entry(name, { plan: { goal, note, since } })
const numbers = (games: Game[], entries: PoolEntry[] = [], mastery = new Map<number, number>()) =>
  poolNumbers({ games: newest(games), entries, mastery, now: NOW })
const rowOf = (rows: PoolRow[], name: string) => rows.find(({ champion }) => champion.name === name)!
const names = (list: { champion: Champion }[]) => list.map(({ champion }) => champion.name)
const reliableNames = (result: ReturnType<typeof numbers>) => result.reliable.flatMap(({ champions }) => champions.map(({ name }) => name))

it('@spec POOL-001.S1 counts the games of all the accounts given', () => {
  const [onA, onB] = [record('Ahri', 5, 4), record('Ahri', 1, 0, { accountId: 'b' })]
  const both = rowOf(numbers([...onA, ...onB]).rows, 'Ahri')
  expect(both).toMatchObject({ games: 10, wins: 6, losses: 4, winRate: 60 })
  const one = rowOf(numbers(onA).rows, 'Ahri')
  expect([one.games, one.winRate!.toFixed(1)]).toEqual([9, '55.6'])
})

it('@spec POOL-001.S2 the main role is the one played most, without unknown ones', () => {
  const role = (games: Game[]) => numbers(games).rows[0]!.role
  expect(role([...record('Ahri', 4, 0, { role: 'TOP' }), ...record('Ahri', 6, 0, { ago: 1 })])).toBe('MIDDLE')
  expect(role([...record('Ahri', 1, 0, { role: 'TOP' }), ...record('Ahri', 1, 0, { ago: 1 })])).toBe('TOP')
  expect(role([...record('Ahri', 3, 0, { role: null }), ...record('Ahri', 1, 0, { role: 'JUNGLE' })])).toBe('JUNGLE')
  expect(role(record('Ahri', 3, 0, { role: null }))).toBeNull()
})

it('@spec POOL-001 POOL-005 a row shows mastery and rating, and the rating does not change the estimate', () => {
  const games = record('Ahri', 3, 2)
  const plain = numbers(games).rows[0]!
  expect(plain).toMatchObject({ mastery: null, rating: null, lastPlayedAt: NOW })
  const rated = numbers(games, [entry('Ahri', { rating: 5 })], new Map([[AHRI.id, 312_400]])).rows[0]!
  expect(rated).toMatchObject({ mastery: 312_400, rating: 5, estimate: plain.estimate })
  expect(rated.difference).toBe(rated.estimate - 60)
})

it('@spec POOL-001.S5 the most played stand first, then the last played, then by name', () => {
  const result = numbers([...record('Zed', 2, 0), ...record('Ahri', 2, 0, { ago: 1 }), ...record('Lux', 2, 0), ...record('Jinx', 3, 0, { ago: 9 })])
  expect(names(result.rows)).toEqual(['Jinx', 'Lux', 'Zed', 'Ahri'])
})

it('@spec POOL-001.S5 sorts by every column, unknown values last in both directions', () => {
  const rows = numbers(
    [...record('Ahri', 1, 2, { ago: 3 }), ...record('Zed', 5, 0, { role: 'TOP' }), ...record('Lux', 1, 1, { role: null, ago: 1 }), ...record('Jinx', 1, 2, { role: 'BOTTOM', ago: 2 })],
    [entry('Ahri', { rating: 4 }), entry('Zed', { rating: 2 })],
    new Map([[named('Jinx').id, 10], [named('Lux').id, 20]]),
  ).rows
  const before = names(rows)
  const sorted = (column: PoolColumn, descending = false) => names(sortPool(rows, column, descending))
  expect(sorted('name')).toEqual(['Ahri', 'Jinx', 'Lux', 'Zed'])
  expect(sorted('name', true)).toEqual(['Zed', 'Lux', 'Jinx', 'Ahri'])
  expect(sorted('role')).toEqual(['Zed', 'Ahri', 'Jinx', 'Lux'])
  expect(sorted('role', true)).toEqual(['Jinx', 'Ahri', 'Zed', 'Lux'])
  expect(sorted('rating')).toEqual(['Zed', 'Ahri', 'Jinx', 'Lux'])
  expect(sorted('rating', true)).toEqual(['Ahri', 'Zed', 'Jinx', 'Lux'])
  expect(sorted('mastery')).toEqual(['Jinx', 'Lux', 'Zed', 'Ahri'])
  expect(sorted('mastery', true)).toEqual(['Lux', 'Jinx', 'Zed', 'Ahri'])
  // Equal values: more games first, then by name, whatever the direction.
  expect(sorted('winRate')).toEqual(['Ahri', 'Jinx', 'Lux', 'Zed'])
  expect(sorted('winRate', true)).toEqual(['Zed', 'Lux', 'Ahri', 'Jinx'])
  expect(sorted('games', true)).toEqual(['Zed', 'Ahri', 'Jinx', 'Lux'])
  expect(sorted('lastPlayedAt')).toEqual(['Ahri', 'Jinx', 'Lux', 'Zed'])
  expect(sorted('estimate', true)[0]).toBe('Zed')
  expect(sorted('difference')).toEqual(sorted('estimate'))
  expect(names(rows)).toEqual(before)
})

it('@spec POOL-002.S1 pulls few games towards the average', () => {
  // 52 wins in 100 games of today, 7 of 10 of them with Ahri.
  const result = numbers([...record('Ahri', 7, 3), ...record('Jinx', 45, 45)])
  expect(result.average).toBeCloseTo(52, 10)
  const { estimate, range, difference } = rowOf(result.rows, 'Ahri')
  // (7 + 200 × 50.75%) / 210: the average less 1.25 points for ten games ever.
  expect(estimate).toBeCloseTo((100 * (7 + 101.5)) / 210, 10)
  expect(difference).toBeCloseTo((100 * 108.5) / 210 - 52, 10)
  expect(range.map((value) => value.toFixed(1))).toEqual(['47.3', '56.1'])
})

it('@spec POOL-002.S2 a game of 90 days ago counts half', () => {
  const result = numbers([...record('Ahri', 1, 0), ...record('Ahri', 0, 1, { ago: 90 })])
  expect(result.average).toBeCloseTo(100 / 1.5, 10)
  // The deduction counts both games in full.
  expect(result.rows[0]!.estimate).toBeCloseTo((100 * (1 + 2 * (result.average - 5 * 0.5 ** (2 / 5)))) / 201.5, 10)
  expect(result.rows[0]!.winRate).toBe(50)
})

it('@spec POOL-002.S3 without a game, 5 points less than the average', () => {
  expect(estimateOf(0, 0, 52, 0).estimate).toBeCloseTo(47, 10)
})

it('@spec POOL-002 the estimate and its range stay at 0 or above without any win', () => {
  const { estimate, range } = numbers(record('Ahri', 0, 2)).rows[0]!
  expect(estimate).toBe(0)
  expect(range[0]).toBeGreaterThanOrEqual(0)
  expect(range[0]).toBeCloseTo(0)
  expect(range[1]).toBeLessThan(2)
})

it('@spec POOL-003.S1 POOL-002 20 games and an estimate equal to the average count', () => {
  // Ahri wins as often as all, after so many games that the deduction is nothing: equal, apart from noise.
  const equal = numbers(record('Ahri', 500, 500))
  expect(equal.rows[0]!.estimate).toBeCloseTo(equal.average, 9)
  expect(reliableNames(equal)).toEqual(['Ahri'])
  const enough = (wins: number, losses: number) => reliableNames(numbers([...record('Ahri', wins, losses), ...record('Jinx', 0, 40)]))
  expect(enough(20, 0)).toEqual(['Ahri'])
  expect(enough(19, 0)).toEqual([])
  expect(reliableNames(numbers([...record('Ahri', 8, 12), ...record('Jinx', 40, 0)]))).toEqual(['Jinx'])
})

it('@spec POOL-003 not relied on: parked and in the plan', () => {
  const games = [...record('Ahri', 20, 0), ...record('Lux', 20, 0, { ago: 91 }), ...record('Zed', 20, 0), ...record('Jinx', 0, 30)]
  expect(reliableNames(numbers(games))).toEqual(['Ahri', 'Zed'])
  expect(reliableNames(numbers(games, [entry('Ahri', { status: 'parked' }), plan('Zed'), entry('Lux', { status: 'playing' })]))).toEqual(['Lux'])
})

it('@spec POOL-003.S2 one box for each role, the highest estimate first', () => {
  const result = numbers([
    ...record('Ahri', 20, 2),
    ...record('Zed', 30, 0),
    ...record('Garen', 25, 0, { role: 'TOP' }),
    ...record('Ashe', 20, 0, { role: null }),
    ...record('Jinx', 0, 60),
  ])
  expect(result.reliable.map(({ role, champions }) => [role, champions.map(({ name }) => name)])).toEqual([
    ['TOP', ['Garen']],
    ['JUNGLE', []],
    ['MIDDLE', ['Zed', 'Ahri']],
    ['BOTTOM', []],
    ['UTILITY', []],
  ])
})

it('@spec POOL-003.S4 the picture is the best one to rely on, else the most played one', () => {
  const result = numbers([...record('Ahri', 30, 0), ...record('Zed', 30, 14), ...record('Jinx', 0, 60)])
  expect(result.picture.name).toBe('Ahri')
  expect(numbers([...record('Ahri', 3, 0), ...record('Jinx', 0, 6)]).picture.name).toBe('Jinx')
  expect(numbers([...record('Ahri', 3, 0), ...record('Jinx', 0, 6)], [plan('Jinx'), plan('Ahri')]).picture.name).toBe('Jinx')
})

it('@spec POOL-004.S1 the three most played of 90 days are Main, others with 5 games Playing', () => {
  const games = [...record('A', 12, 0), ...record('B', 9, 0), ...record('C', 7, 0), ...record('D', 6, 0), ...record('E', 4, 0)]
  expect(numbers(games).rows.map(({ status, chosen }) => [status, chosen])).toEqual(
    ['main', 'main', 'main', 'playing', 'parked'].map((status) => [status, false]),
  )
  // Exactly 90 days ago still counts, older games do not.
  const old = numbers([...record('A', 5, 0, { ago: 90 }), ...record('B', 4, 0), ...record('B', 9, 0, { ago: 91 })])
  expect([rowOf(old.rows, 'A').status, rowOf(old.rows, 'B').status]).toEqual(['main', 'parked'])
})

it('@spec POOL-004.S2 POOL-004.S3 a chosen status stays and changes no other one', () => {
  const games = [...record('A', 12, 0), ...record('B', 9, 0), ...record('C', 7, 0), ...record('D', 6, 0), ...record('E', 4, 0)]
  const statuses = (entries: PoolEntry[]) => numbers(games, entries).rows.map(({ status }) => status)
  const chosen = [entry('E', { status: 'main' })]
  expect(statuses(chosen)).toEqual(['main', 'main', 'main', 'playing', 'main'])
  expect(rowOf(numbers(games, chosen).rows, 'E').chosen).toBe(true)
  expect(statuses([entry('A', { status: 'parked' })])).toEqual(['parked', 'main', 'main', 'playing', 'parked'])
  expect(statuses([entry('E', { status: null, rating: 3 })])).toEqual(['main', 'main', 'main', 'playing', 'parked'])
})

it('@spec POOL-004.S5 of equal games the one played last comes first, then by name', () => {
  const games = [...record('A', 9, 0), ...record('B', 8, 0), ...record('Zed', 5, 0), ...record('Lux', 5, 0, { ago: 1 }), ...record('Ahri', 5, 0, { ago: 1 })]
  const status = (name: string) => rowOf(numbers(games).rows, name).status
  expect([status('Zed'), status('Ahri'), status('Lux')]).toEqual(['main', 'playing', 'playing'])
  const tied = [...record('A', 9, 0), ...record('B', 8, 0), ...record('Lux', 5, 0), ...record('Ahri', 5, 0)]
  expect(rowOf(numbers(tied).rows, 'Ahri').status).toBe('main')
  expect(rowOf(numbers(tied).rows, 'Lux').status).toBe('playing')
})

it('@spec POOL-004.S6 a champion in the plan takes no place in Main', () => {
  const games = [...record('A', 9, 0), ...record('B', 8, 0), ...record('Ahri', 7, 0), ...record('Zed', 6, 0)]
  const status = (entries: PoolEntry[]) => rowOf(numbers(games, entries).rows, 'Zed').status
  expect([status([]), status([plan('A')])]).toEqual(['playing', 'main'])
})

it('@spec POOL-001 a champion in the plan is not in the pool, and still counts in the average', () => {
  const games = [...record('Ahri', 4, 0), ...record('Jinx', 0, 4)]
  const result = numbers(games, [plan('Ahri')])
  expect(names(result.rows)).toEqual(['Jinx'])
  expect(result.average).toBe(50)
})

/** The check of a champion whose estimate is so many points next to the average. */
function check(rating: number | null, difference: number, games = 2_000) {
  // So many games of today that the deduction is nothing: the estimate is (games * r + 2 * a) / (games + 200).
  const others = 2_000
  const share = (difference * (games + 200)) / 100 / games
  const wins = Math.round(games * (0.5 + share))
  const lost = Math.round((wins / games - 0.5) * games)
  return numbers([...record('Ahri', wins, games - wins), ...record('Jinx', others / 2 - lost, others / 2 + lost)], [entry('Ahri', { rating })]).rows.find(
    ({ champion }) => champion.name === 'Ahri',
  )!
}

it('@spec POOL-006.S1 a rating two steps above the results', () => {
  const near = check(5, -0.6)
  expect(near.difference).toBeCloseTo(-0.6, 1)
  expect(near.check).toBe('above')
  expect(check(4, -0.6).check).toBe('matches')
})

it('@spec POOL-006.S2 a rating two steps below the results', () => {
  const good = check(3, 2.4)
  expect(good.difference).toBeCloseTo(2.4, 1)
  expect(good.check).toBe('below')
  expect(check(4, 2.4).check).toBe('matches')
})

it('@spec POOL-006 the borders of the steps belong to the inner step', () => {
  // 2,800 games of each and 200 added: one win more than half is 1/30 point, so 0.7 and 2 points are met exactly.
  const at = (rating: number, points: number) => {
    const more = Math.round(points * 30)
    const games = [...record('Ahri', 1_400 + more, 1_400 - more), ...record('Jinx', 1_400 - more, 1_400 + more)]
    const row = rowOf(numbers(games, [entry('Ahri', { rating })]).rows, 'Ahri')
    expect(row.difference).toBeCloseTo(points, 9)
    return row.check
  }
  // 0.7 is still step 3, a little more is step 4.
  expect([at(5, 0.7), at(1, 0.7), at(5, 0.8), at(1, -0.7), at(5, -0.7), at(1, -0.8)]).toEqual(['above', 'below', 'matches', 'below', 'above', 'matches'])
  // 2 is still step 4 and step 2, a little more is step 5 and step 1.
  expect([at(3, 2), at(3, 2.1), at(3, -2), at(3, -2.1)]).toEqual(['matches', 'below', 'matches', 'above'])
})

it('@spec POOL-006.S3 says when there is no rating or too little to say', () => {
  expect(check(null, 0).check).toBe('none')
  expect(numbers(record('Ahri', 9, 0), [entry('Ahri', { rating: 1 })]).rows[0]!.check).toBe('few')
  expect(numbers(record('Ahri', 10, 0), [entry('Ahri', { rating: 1 })]).rows[0]!.check).not.toBe('few')
  expect(numbers(record('Ahri', 9, 0)).rows[0]!.check).toBe('none')
})

it('@spec POOL-007.S2 counts the games since the champion was added', () => {
  const since = NOW - 10 * DAY
  const games = newest([...record('Ahri', 4, 5, { ago: 1 }), ...record('Ahri', 8, 0, { ago: 11 }), ...record('Jinx', 3, 0)])
  expect(learningPlan(games, [plan('Ahri', since, 20, 'charm')])).toEqual([
    { champion: AHRI, goal: 20, note: 'charm', games: 9, wins: 4, losses: 5, last: [false, false, false, false, false, true, true, true, true], played: true },
  ])
  // Only older games: nothing counts yet, but the champion has a page (POOL-001.S6).
  expect(learningPlan(record('Ahri', 8, 0, { ago: 11 }), [plan('Ahri', since)])[0]).toMatchObject({ games: 0, played: true })
  expect(learningPlan(record('Jinx', 3, 0), [plan('Ahri', since)])[0]).toMatchObject({ games: 0, played: false })
  // A game at the very moment counts.
  expect(learningPlan(record('Ahri', 1, 0, { ago: 10 }), [plan('Ahri', since)])[0]!.games).toBe(1)
})

it('@spec POOL-007 the last 10 results, the newest at the end, in the order of adding', () => {
  const games = newest(Array.from({ length: 12 }, (_, i) => record('Ahri', i < 2 ? 0 : 1, i < 2 ? 1 : 0, { ago: i })).flat())
  const list = learningPlan(games, [plan('Zed', 5), plan('Ahri', 1), entry('Jinx', { rating: 2 })])
  expect(names(list)).toEqual(['Ahri', 'Zed'])
  expect(list[0]).toMatchObject({ games: 12, wins: 10, losses: 2, last: [...Array(8).fill(true), false, false] })
  expect(list[1]).toMatchObject({ games: 0, wins: 0, losses: 0, last: [] })
})

/** Enough games of others that are not suggested themselves. */
const MAINS = [...record('M1', 10, 10), ...record('M2', 10, 10), ...record('M3', 10, 10)]
/** Lost games against an opponent, with a main champion. */
const met = (against: string, wins: number, losses: number, ago = 0) => record('M1', wins, losses, { against, ago })
const suggested = (games: Game[], entries: PoolEntry[] = []) => numbers([...MAINS, ...games], entries).suggestions

it('@spec POOL-008.S1 the two hardest lane opponents met 5 times and mostly lost to', () => {
  const games = [
    ...met('Yasuo', 3, 4),
    ...met('Sylas', 3, 11, 2),
    ...met('Zed', 2, 5),
    // Too rare, and not lost more often than not.
    ...met('Lux', 0, 4),
    ...met('Viktor', 3, 3),
  ]
  expect(suggested(games)).toEqual([
    { champion: named('Sylas'), reason: 'opponent', wins: 3, losses: 11, lastAt: NOW - 2 * DAY },
    { champion: named('Zed'), reason: 'opponent', wins: 2, losses: 5, lastAt: NOW },
  ])
})

it('@spec POOL-008.S2 a good start: 3 to 9 games, at least 60% won, at most two', () => {
  const list = suggested([...record('Ahri', 5, 1, { ago: 100 })])
  expect(list).toEqual([{ champion: AHRI, reason: 'start', wins: 5, losses: 1, lastAt: NOW - 100 * DAY }])
  const start = (wins: number, losses: number) => names(suggested(record('Ahri', wins, losses, { ago: 100 })))
  expect(start(3, 0)).toEqual(['Ahri'])
  expect(start(2, 0)).toEqual([])
  expect(start(3, 2)).toEqual(['Ahri'])
  expect(start(5, 4)).toEqual([])
  expect(start(9, 0)).toEqual(['Ahri'])
  const three = [...record('Ahri', 3, 2, { ago: 100 }), ...record('Lux', 4, 0, { ago: 100 }), ...record('Zed', 4, 1, { ago: 100 })]
  expect(names(suggested(three))).toEqual(['Lux', 'Zed'])
})

it('@spec POOL-008.S3 play again: 10 games above the average and none for 60 days, at most one', () => {
  const again = (wins: number, losses: number) => suggested(record('Ahri', wins, losses, { ago: 100 }))
  expect(again(7, 3)).toEqual([{ champion: AHRI, reason: 'again', wins: 7, losses: 3, lastAt: NOW - 100 * DAY }])
  expect(again(5, 5)).toEqual([])
  expect(again(9, 0)).not.toContainEqual(expect.objectContaining({ reason: 'again' }))
  // A game of exactly 60 days ago is still one of the last 60 days.
  const lastAt = (ago: number) => suggested([...record('Ahri', 9, 0, { ago: 100 }), ...record('Ahri', 0, 1, { ago })])
  expect(lastAt(61)).toMatchObject([{ reason: 'again', wins: 9, losses: 1, lastAt: NOW - 61 * DAY }])
  expect(lastAt(60)).toEqual([])
  const two = [...record('Ahri', 9, 1, { ago: 100 }), ...record('Lux', 8, 2, { ago: 100 })]
  expect(names(suggested(two))).toEqual(['Ahri'])
  // A role without a champion to rely on comes first.
  const games = [...record('M1', 20, 0), ...record('Ahri', 9, 1, { ago: 100 }), ...record('Garen', 8, 2, { ago: 100, role: 'TOP' })]
  expect(names(suggested(games))).toEqual(['Garen'])
})

it('@spec POOL-008.S4 never Main, Playing, in the plan or parked by the player', () => {
  const games = [...met('Sylas', 0, 5), ...record('Ahri', 5, 0, { ago: 100 }), ...record('Lux', 5, 0, { ago: 100 })]
  expect(names(suggested(games))).toEqual(['Sylas', 'Ahri', 'Lux'])
  expect(names(suggested(games, [entry('Sylas', { status: 'main' }), entry('Ahri', { status: 'parked' }), plan('Lux')]))).toEqual([])
  expect(names(suggested(games, [entry('Sylas', { status: 'playing' }), entry('Ahri', { rating: 3 })]))).toEqual(['Ahri', 'Lux'])
  // The app made it Playing: 5 games in the last 90 days.
  expect(names(suggested(record('Ahri', 5, 0)))).toEqual([])
  // Excluded ones do not use up a place.
  const hard = [...met('Sylas', 0, 9), ...met('Zed', 0, 8), ...met('Yasuo', 0, 7)]
  expect(names(suggested(hard, [plan('Sylas')]))).toEqual(['Zed', 'Yasuo'])
})

it('@spec POOL-008.S4 a champion with two reasons is listed once, with the first', () => {
  const games = [...met('Ahri', 0, 5), ...record('Ahri', 5, 0, { ago: 100 }), ...record('Lux', 9, 1, { ago: 100 }), ...met('Lux', 0, 5)]
  expect(suggested(games).map(({ champion, reason }) => [champion.name, reason])).toEqual([['Ahri', 'opponent'], ['Lux', 'opponent']])
})

it('@spec POOL-008.S5 nothing to suggest', () => {
  expect(suggested([])).toEqual([])
})

it('@spec SET-013.S1 SET-013.S2 sorts by what the rating is, and by whether the status was chosen', () => {
  const rows = numbers(
    [...record('Ahri', 20, 5), ...record('Jinx', 5, 20), ...record('Lux', 13, 12), ...record('Zed', 3, 3)],
    [entry('Ahri', { rating: 1 }), entry('Jinx', { rating: 5, status: 'main' }), entry('Lux', { rating: 3 })],
  ).rows
  expect(Object.fromEntries(rows.map(({ champion, check }) => [champion.name, check]))).toEqual({ Ahri: 'below', Jinx: 'above', Lux: 'matches', Zed: 'none' })
  expect(names(sortPool(rows, 'check', true))).toEqual(['Jinx', 'Lux', 'Ahri', 'Zed'])
  expect(names(sortPool(rows, 'check', false))).toEqual(['Ahri', 'Lux', 'Jinx', 'Zed'])
  expect(names(sortPool(rows, 'status', true))[0]).toBe('Jinx')
  expect(names(sortPool(rows, 'status', false)).at(-1)).toBe('Jinx')
})

/** spec: POOL-011 — added by hand. */
const added = (name: string, change: Partial<PoolEntry> = {}) => entry(name, { status: 'main', role: 'TOP', ...change })

it('@spec POOL-011.S2 POOL-001 an added champion without a game has a row without results, with mastery and rating', () => {
  const result = numbers(record('Ahri', 3, 2), [added('Garen', { rating: 4 })], new Map([[named('Garen').id, 1_200]]))
  expect(rowOf(result.rows, 'Garen')).toMatchObject({
    ...{ games: 0, wins: 0, losses: 0, winRate: null, difference: null, lastPlayedAt: null },
    ...{ role: 'TOP', status: 'main', chosen: true, mastery: 1_200, rating: 4, check: 'few' },
  })
  expect(names(result.rows)).toEqual(['Ahri', 'Garen'])
  // A chosen status alone adds nothing.
  expect(names(numbers(record('Ahri', 3, 2), [entry('Garen', { status: 'main' })]).rows)).toEqual(['Ahri'])
  expect(names(numbers(record('Ahri', 3, 2), [added('Garen', { plan: { goal: 20, note: '', since: 0 } })]).rows)).toEqual(['Ahri'])
  // It takes none of the three places the app gives in Main (POOL-004).
  const games = [...record('A', 12, 0), ...record('B', 9, 0), ...record('C', 7, 0)]
  expect(numbers(games, [added('Garen')]).rows.map(({ status }) => status)).toEqual(['main', 'main', 'main', 'main'])
})

it('@spec POOL-011.S3 an added champion is an answer in its role and none to rely on', () => {
  const input = { games: newest([...record('Ahri', 30, 0), ...record('Jinx', 0, 40)]), entries: [added('Garen'), added('Lux', { status: 'playing' })], mastery: new Map(), now: NOW }
  const result = poolNumbers(input)
  expect(reliableNames(result)).toEqual(['Ahri'])
  expect(poolMembers(input, result, () => 'MIDDLE').find(({ champion }) => champion.name === 'Garen')).toMatchObject({ role: 'TOP', games: 0 })
  expect(result.suggestions.map(({ champion }) => champion.name)).not.toContain('Garen')
  // Without any played champion in the pool, the picture stays that of a played one.
  expect(numbers(record('Ahri', 3, 0), [plan('Ahri'), added('Garen')]).picture.name).toBe('Ahri')
})

it('@spec POOL-011.S6 the chosen role counts until there are 5 games', () => {
  const role = (games: Game[]) => rowOf(numbers(games, [added('Ahri')]).rows, 'Ahri').role
  expect(role(record('Ahri', 4, 0))).toBe('TOP')
  expect(role(record('Ahri', 5, 0))).toBe('MIDDLE')
  expect(role(record('Ahri', 5, 0, { role: null }))).toBe('TOP')
})

it('@spec POOL-001.S5 a champion without a value stands last in both directions', () => {
  const rows = numbers([...record('Ahri', 1, 2, { ago: 3 }), ...record('Zed', 5, 0)], [added('Garen')]).rows
  for (const column of ['winRate', 'estimate', 'difference', 'lastPlayedAt'] as const)
    for (const descending of [false, true]) expect(names(sortPool(rows, column, descending)).at(-1), column).toBe('Garen')
})

it('@spec POOL-011.S1 the role offered first is the one the player plays most, else everybody', () => {
  const champions = [named('Ahri'), named('Garen'), named('Zed')]
  const input = { games: newest([...record('Ahri', 2, 0), ...record('Ahri', 1, 0, { role: 'TOP', ago: 1 })]), entries: [], mastery: new Map(), now: NOW }
  const usual = (id: number) => (id === named('Zed').id ? null : ('JUNGLE' as const))
  expect(poolOffer(input, poolNumbers(input), champions, usual).roles).toEqual({ [AHRI.id]: 'MIDDLE', [named('Garen').id]: 'JUNGLE' })
})

it('@spec POOL-011.S8 offers the six with the most mastery that are not Main, Playing or in the plan', () => {
  const all = ['Ahri', 'Braum', 'Corki', 'Diana', 'Ekko', 'Fizz', 'Gwen', 'Hecarim', 'Irelia', 'Jax']
  const champions = all.map(named)
  // Ahri is Main, Braum in the plan, Corki parked: only the parked one may be offered. Jax has no points.
  const mastery = new Map(champions.slice(0, -1).map(({ id }, i) => [id, 1_000 - i]))
  const input = { games: newest([...record('Ahri', 5, 0), ...record('Corki', 1, 0)]), entries: [plan('Braum')], mastery, now: NOW }
  const offered = poolOffer(input, poolNumbers(input), champions, () => null).mastered
  expect(offered.map(({ champion }) => champion.name)).toEqual(['Corki', 'Diana', 'Ekko', 'Fizz', 'Gwen', 'Hecarim'])
  expect(offered[0]!.points).toBe(998)
})

it('@spec POOL-012.S4 what the player is bad at is none to rely on and no idea for the plan, and keeps its estimate', () => {
  const games = [...record('Ahri', 20, 0), ...record('Zed', 20, 0), ...record('Jinx', 0, 30)]
  const bad = entry('Ahri', { status: 'bad' })
  expect(reliableNames(numbers(games))).toEqual(['Ahri', 'Zed'])
  expect(reliableNames(numbers(games, [bad]))).toEqual(['Zed'])
  // spec: POOL-002 — from the games alone.
  expect(rowOf(numbers(games, [bad]).rows, 'Ahri')).toEqual({ ...rowOf(numbers(games).rows, 'Ahri'), status: 'bad', chosen: true })
  // Each of the three reasons for a suggestion.
  const ideas = [...met('Sylas', 0, 5), ...record('Ahri', 5, 0, { ago: 100 }), ...record('Lux', 9, 1, { ago: 100 })]
  expect(names(suggested(ideas))).toEqual(['Sylas', 'Ahri', 'Lux'])
  expect(names(suggested(ideas, ['Sylas', 'Ahri', 'Lux'].map((name) => entry(name, { status: 'bad' }))))).toEqual([])
})

it('@spec POOL-012.S5 taken back, everything is as before', () => {
  const games = [...record('Ahri', 20, 0), ...record('Zed', 20, 0), ...record('Jinx', 0, 30)]
  expect(numbers(games, [entry('Ahri', { status: null })])).toEqual(numbers(games))
})

it('@spec POOL-012 it stays in the pool of its role', () => {
  const input = { games: newest(record('Ahri', 8, 2)), entries: [entry('Ahri', { status: 'bad' })], mastery: new Map(), now: NOW }
  expect(poolMembers(input, poolNumbers(input), () => null)).toMatchObject([{ champion: AHRI, role: 'MIDDLE', games: 10 }])
  // One that was added by hand and never played keeps its role and its row as well.
  const added = { ...input, entries: [entry('Zed', { status: 'bad', role: 'TOP' })] }
  expect(rowOf(poolNumbers(added).rows, 'Zed')).toMatchObject({ role: 'TOP', status: 'bad', games: 0 })
  expect(poolMembers(added, poolNumbers(added), () => null).at(-1)).toMatchObject({ champion: named('Zed'), role: 'TOP', games: 0 })
  // It is not offered as a champion to add either: it is there already.
  const mastery = new Map([[AHRI.id, 100_000]])
  expect(poolOffer({ ...input, mastery }, poolNumbers(input), [AHRI], () => null).mastered).toEqual([])
})

it('@spec DRAFT-022.S2 POOL-004.S5 only what the player has chosen is held back, never what the app has parked', () => {
  const entries = [entry('Ahri', { status: 'bad' }), entry('Zed', { status: 'parked' }), entry('Lux', { status: 'main' }), entry('Jinx', { rating: 2 })]
  expect(heldBack(entries)).toEqual(new Map([[AHRI.id, 'bad'], [named('Zed').id, 'parked']]))
  expect(heldBack(entries, ['bad'])).toEqual(new Map([[AHRI.id, 'bad']]))
  // Parked by the app, and without an entry of the player.
  expect(rowOf(numbers(record('Garen', 1, 1)).rows, 'Garen').status).toBe('parked')
  expect(heldBack([entry('Garen')])).toEqual(new Map())
  // In the learning plan it is wanted again, whatever it was before.
  expect(heldBack([entry('Ahri', { status: 'bad', plan: { goal: 20, note: '', since: 0 } })])).toEqual(new Map())
})

it('@spec DRAFT-022.S1 what is held back stands at the end, and nothing else moves', () => {
  const rows = [{ id: 1, held: 'bad' as const }, { id: 2 }, { id: 3, held: 'parked' as const }, { id: 4 }]
  expect(heldLast(rows).map(({ id }) => id)).toEqual([2, 4, 1, 3])
})
