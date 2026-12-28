import { expect, it } from 'vitest'
import { createCounters, edgeOf, kindOf, mergeEdges, strengths, type ChampionStat, type MatchupNote, type StoredValue } from '../../src/core/counters'
import type { Role } from '../../src/core/match'
import { poolMembers, poolNumbers, type PoolMember } from '../../src/core/pool'
import type { Game } from '../../src/core/stats'
import type { Champion, MatchupRow, PoolEntry } from '../../src/core/types'

const DAY = 24 * 60 * 60 * 1000
const NOW = 1_000 * DAY
const ids = new Map<string, number>()
const named = (name: string): Champion => ({ id: ids.get(name) ?? (ids.set(name, ids.size + 1), ids.size), name })
const [AHRI, ZED, YASUO, LUX] = [named('Ahri'), named('Zed'), named('Yasuo'), named('Lux')]
const [SYLAS, VIKTOR, SYNDRA] = [named('Sylas'), named('Viktor'), named('Syndra')]

let count = 0
/** `wins` won and `losses` lost games of an own champion against another one. */
function record(own: Champion, against: Champion | null, wins: number, losses: number, change: Partial<Game> = {}): Game[] {
  return Array.from({ length: wins + losses }, (_, i) => ({
    ...{ id: `g${count++}`, accountId: 'a', queue: 'solo' as const, patch: '16.24', seconds: 1_800, role: 'MIDDLE' as const },
    ...{ kills: 1, deaths: 1, assists: 1, cs: 100, vision: 10, gold: null, startedAt: NOW },
    champion: own,
    opponent: against,
    win: i < wins,
    ...change,
  }))
}
const stat = ({ id }: Champion, winRate: number, games = 100_000, role: Role = 'MIDDLE'): ChampionStat => ({ role, championId: id, games, wins: Math.round((games * winRate) / 100) })
const value = (own: Champion, opponent: Champion, edge: number, games = 1_000_000, source: StoredValue['source'] = 'opgg'): StoredValue => ({
  ...{ source, championId: own.id, role: 'MIDDLE', opponentId: opponent.id, games, edge, patch: '16.24' },
})
const member = (champion: Champion, estimate = 50, change: Partial<PoolMember> = {}): PoolMember => ({ champion, role: 'MIDDLE', games: 10, recent: 10, estimate, ...change })

interface Setting {
  games?: Game[]
  average?: number
  values?: StoredValue[]
  stats?: ChampionStat[]
  notes?: MatchupNote[]
}
const counters = ({ games = [], average = 50, values = [], stats = [], notes = [] }: Setting) =>
  createCounters({ games, average, values, notes, strength: strengths(stats), champions: new Map([...ids].map(([name, id]) => [id, { id, name }])), now: NOW })
const sum = ({ average, champion, opponent, matchup, own }: MatchupRow['parts']) => average + champion + (opponent ?? 0) + (matchup ?? 0) + (own ?? 0)
/** The value before it is multiplied: `mergeEdges` halves it at 1,000 games. */
const merged = (...records: [games: number, winRate: number][]) => {
  const [own, opponent] = [edgeOf(1e9, 0.52e9, 0, 0), edgeOf(1e9, 0.51e9, 0, 0)]
  return mergeEdges(records.map(([games, winRate]) => ({ games, edge: edgeOf(games, (games * winRate) / 100, own, opponent) })))!
}

it('@spec CNTR-003.S1 averages both sources by games and trusts the larger one', () => {
  expect(merged([2_000, 54], [800, 56]).toFixed(1)).toBe('2.4')
})

it('@spec CNTR-003.S2 CNTR-003.S3 one source is enough, and few games say little', () => {
  expect(merged([2_000, 54]).toFixed(1)).toBe('2.0')
  expect(merged([50, 70]).toFixed(1)).toBe('1.0')
  expect(mergeEdges([])).toBeNull()
  // A record without a loss stays a number.
  expect(Number.isFinite(edgeOf(3, 3, 0, 0))).toBe(true)
})

const example = (games: Game[]) =>
  counters({ games, average: 52, stats: [stat(ZED, 51.2)], values: [value(AHRI, ZED, 2.4 * (1 + 1_000 / 10_000), 10_000)] }).into([member(AHRI, 53.3)], ZED)[0]!

it('@spec CNTR-004.S1 CNTR-008.S1 the parts are those of the example and add up', () => {
  const row = example(record(AHRI, ZED, 9, 4))
  expect(row.parts).toEqual({ average: 52, champion: 1.3, opponent: -1.2, matchup: 2.4, own: 1.7 })
  expect([row.total, row.wins, row.losses]).toEqual([56.2, 9, 4])
  expect(row.lane).toBe(1.2)
  expect(row.sources).toEqual([{ source: 'opgg', games: 10_000, edge: 2.6, patch: '16.24' }])
})

it('@spec CNTR-004.S2 without own games there is no part for them', () => {
  const row = example([])
  expect([row.total, row.parts.own, row.gold]).toEqual([54.5, null, null])
})

it('@spec CNTR-004.S3 CNTR-012.S3 without a public number the other parts are the result', () => {
  const [row] = counters({ games: record(AHRI, ZED, 9, 4), average: 52 }).into([member(AHRI, 53.3)], ZED)
  expect(row!.parts).toMatchObject({ opponent: null, matchup: null })
  expect(row!.lane).toBeNull()
  expect(row!.total).toBeCloseTo(sum(row!.parts), 9)
  expect(row!.total).toBeGreaterThan(53.3)
  // The general strength of the opponent alone does not make up for it.
  const [known] = counters({ stats: [stat(ZED, 52)] }).into([member(AHRI)], ZED)
  expect(known).toMatchObject({ lane: -2, sources: [], parts: { opponent: -2, matchup: null } })
})

it('@spec CNTR-004.S4 only games in the main role count, older ones less, and the record stays as it was played', () => {
  const lost = record(AHRI, ZED, 0, 10, { role: 'TOP' })
  const old = record(AHRI, ZED, 0, 10, { startedAt: NOW - 900 * DAY })
  const own = (games: Game[]) => counters({ games }).into([member(AHRI)], ZED)[0]!
  expect(own([...record(AHRI, ZED, 10, 0), ...lost])).toMatchObject({ wins: 10, losses: 0, parts: { own: 4.5 } })
  expect(own([...record(AHRI, ZED, 10, 0), ...old])).toMatchObject({ wins: 10, losses: 10, parts: { own: 4.5 } })
})

it('@spec CNTR-008.S1 the parts of any row add up to its total', () => {
  for (let i = 1; i <= 300; i++) {
    const setting = {
      games: i % 3 ? record(AHRI, ZED, i % 7, i % 5) : [],
      average: 45 + (i * 0.137) % 10,
      stats: i % 4 ? [stat(ZED, 45 + ((i * 0.731) % 10))] : [],
      values: i % 5 ? [value(AHRI, ZED, ((i * 1.173) % 12) - 6, 100 * i), value(AHRI, ZED, ((i * 2.17) % 12) - 6, 77 * i, 'lolalytics')] : [],
    }
    const [row] = counters(setting).into([member(AHRI, 44 + ((i * 0.377) % 12))], ZED)
    const digits = (each: number | null) => each === null || Math.abs(each * 10 - Math.round(each * 10)) < 1e-9
    expect(Object.values(row!.parts).every(digits)).toBe(true)
    expect(row!.total).toBeCloseTo(sum(row!.parts), 9)
  }
})

it('@spec CNTR-005.S1 the champions of the role stand by the win rate to expect, without the enemy itself', () => {
  const values = [value(AHRI, ZED, -2), value(LUX, ZED, 3), value(SYLAS, ZED, 1)]
  const rows = counters({ values }).into([member(AHRI), member(LUX), member(SYLAS), member(ZED, 60)], ZED)
  expect(rows.map(({ champion }) => champion.name)).toEqual(['Lux', 'Sylas', 'Ahri'])
})

it('@spec CNTR-007.S1 the limits between hard, even and easy count own games too', () => {
  const kind = (lane: number | null, own: number | null) => kindOf({ lane, parts: { average: 50, champion: 5, opponent: null, matchup: null, own } })
  expect([-0.7, -0.6, 0, 0.6, 0.7].map((lane) => kind(lane, null))).toEqual(['hard', 'even', 'even', 'even', 'easy'])
  expect([kind(-0.4, -0.3), kind(0.4, 0.3), kind(-1, 0.5), kind(null, 0.7), kind(null, null)]).toEqual(['hard', 'easy', 'even', 'easy', 'even'])
})

it('@spec CNTR-007 CNTR-007.S4 lists the common opponents and those met in this role, the hardest first', () => {
  const stats = [stat(ZED, 50), stat(YASUO, 50), stat(LUX, 50, 100), stat(SYLAS, 50, 100), stat(SYNDRA, 50, 100), stat(AHRI, 50), stat(VIKTOR, 50, 100_000, 'TOP')]
  const values = [value(AHRI, ZED, -3), value(AHRI, YASUO, 0.75)]
  const games = [...record(AHRI, LUX, 1, 1, { gold: 300 }), ...record(LUX, SYLAS, 1, 0)]
  const rows = counters({ stats, values, games }).against(member(AHRI))
  // Sylas is rare, but was met there with another champion. Syndra is rare, Viktor is played in another role, and Ahri is the own one.
  expect(rows.map(({ opponent, lane }) => [opponent.name, lane])).toEqual([['Zed', -3], ['Lux', 0], ['Sylas', 0], ['Yasuo', 0.7]])
  expect(rows[1]).toMatchObject({ wins: 1, losses: 1, gold: 300 })
  expect(counters({ stats, values, games }).against(member(AHRI, 50, { role: null }))).toEqual([])
})

it('@spec CNTR-006 the opponents met most in a role come first', () => {
  const games = [...record(AHRI, ZED, 2, 0), ...record(LUX, YASUO, 1, 2), ...record(AHRI, SYLAS, 5, 0, { role: 'TOP' }), ...record(AHRI, null, 9, 0)]
  expect(counters({ games }).met('MIDDLE').map(({ champion }) => champion.name)).toEqual(['Yasuo', 'Zed'])
})

it('@spec CNTR-009 CNTR-010 a mark and a note stand in the row and change no number', () => {
  const values = [value(AHRI, ZED, 1)]
  const [plain] = counters({ values }).into([member(AHRI)], ZED)
  const [marked] = counters({ values, notes: [{ championId: AHRI.id, opponentId: ZED.id, mark: 'hard', note: 'Dodge the shuriken' }] }).into([member(AHRI)], ZED)
  expect(marked).toEqual({ ...plain, mark: 'hard', note: 'Dodge the shuriken' })
})

it('@spec CNTR-011.S1 CNTR-011.S3 a ban is worth the points it takes times how often it is met', () => {
  // 12 of 140 own games and 5% of the public ones.
  const games = [...record(LUX, ZED, 6, 6), ...record(LUX, SYLAS, 64, 64)]
  const stats = [stat(ZED, 50, 5_000), stat(SYLAS, 50, 95_000)]
  const [first] = counters({ games, stats, values: [value(AHRI, ZED, -3.1)] }).bans('MIDDLE', [member(AHRI)], 4)
  expect(first).toMatchObject({ champion: ZED, points: -3.1, met: 7.1, cost: 2.2, wins: 6, losses: 6 })
  // Met in 7.5%: 13 of 140 games and 5% of 100.
  const more = [...record(LUX, ZED, 6, 7), ...record(LUX, SYLAS, 64, 63)]
  expect(counters({ games: more, stats, values: [value(AHRI, ZED, -3.1)] }).bans('MIDDLE', [member(AHRI)], 4)[0]).toMatchObject({ met: 7.5, cost: 2.3 })
})

it('@spec CNTR-011.S2 CNTR-011.S4 CNTR-011.S6 weighs the own champions by their recent games', () => {
  const stats = [stat(ZED, 50), stat(YASUO, 50)]
  const values = [value(AHRI, ZED, -3), value(LUX, ZED, 1), value(AHRI, YASUO, 2)]
  const pool = [member(AHRI, 50, { recent: 100 }), member(LUX, 50, { recent: 50 })]
  const [zed, yasuo] = counters({ stats, values }).bans('MIDDLE', pool, 1)
  expect(zed).toMatchObject({ champion: ZED, points: -1.7, values: [-3] })
  expect(yasuo).toMatchObject({ champion: YASUO, points: 1.3, cost: 0 })
})

it('@spec CNTR-011.S5 without a recent game every own champion weighs the same', () => {
  const pool = [member(AHRI, 50, { recent: 0 }), member(LUX, 50, { recent: 0 })]
  const [zed] = counters({ stats: [stat(ZED, 50)], values: [value(AHRI, ZED, -3), value(LUX, ZED, 1)] }).bans('MIDDLE', pool, 4)
  expect(zed).toMatchObject({ points: -1, values: [-3, 1] })
  expect(counters({ stats: [stat(ZED, 50)] }).bans('MIDDLE', [], 4)).toEqual([])
})

it('@spec CNTR-011 an own champion takes no points from itself', () => {
  const [zed] = counters({ stats: [stat(ZED, 52)] }).bans('MIDDLE', [member(ZED), member(AHRI)], 4)
  expect(zed).toMatchObject({ values: [null, -2], points: -2 })
  // Nobody else has a value.
  expect(counters({ stats: [stat(ZED, 52)] }).bans('MIDDLE', [member(ZED)], 4)[0]).toMatchObject({ values: [null], points: 0, cost: 0 })
})

it('@spec CNTR-011.S3 CNTR-012.S3 without public numbers only the own games say how often a champion is met', () => {
  const games = [...record(LUX, ZED, 6, 6), ...record(LUX, SYLAS, 64, 64)]
  expect(counters({ games }).bans('MIDDLE', [member(AHRI)], 4).map(({ champion, met }) => [champion.name, met]).toSorted()).toEqual([['Sylas', 91.4], ['Zed', 8.6]])
})

const entry = (champion: Champion, change: Partial<PoolEntry> = {}): PoolEntry => ({ champion, status: null, rating: null, plan: null, ...change })
const learning = { plan: { goal: 20, note: '', since: 0 } }

it('@spec POOL-002.S5 POOL-002.S6 the general strength of a champion is a part of its estimate', () => {
  const games = record(LUX, null, 52, 48)
  const strength = strengths([stat(AHRI, 51.2)])
  const estimate = (of?: (id: number, role: Role | null) => number) => {
    const input = { games, entries: [entry(AHRI, learning)], mastery: new Map(), now: NOW, strength: of }
    return poolMembers(input, poolNumbers(input), () => 'MIDDLE').find(({ champion }) => champion.id === AHRI.id)!.estimate
  }
  expect(estimate((id, role) => strength.of(id, role) ?? 0).toFixed(1)).toBe('48.2')
  expect(estimate((id, role) => strengths([]).of(id, role) ?? 0).toFixed(1)).toBe('47.0')
  expect(estimate().toFixed(1)).toBe('47.0')
})

it('@spec CNTR-001.S3 CNTR-007.S3 the pool is Main, Playing and Learning, with the games in the main role', () => {
  const games = [...record(AHRI, ZED, 6, 0), ...record(AHRI, ZED, 1, 1, { role: 'TOP' }), ...record(LUX, ZED, 7, 0), ...record(SYLAS, ZED, 1, 0)]
  const strength = strengths([stat(VIKTOR, 50, 10), stat(VIKTOR, 50, 20, 'BOTTOM')])
  const input = { games, entries: [entry(VIKTOR, learning), entry(ZED, learning)], mastery: new Map(), now: NOW }
  const members = poolMembers(input, poolNumbers(input), strength.usualRole)
  expect(members.map(({ champion, role, games }) => [champion.name, role, games])).toEqual([
    ['Lux', 'MIDDLE', 7],
    ['Ahri', 'MIDDLE', 6],
    ['Viktor', 'BOTTOM', 0],
    ['Zed', null, 0],
  ])
})
