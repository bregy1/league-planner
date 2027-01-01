import { expect, it } from 'vitest'
import { createCounters, edgeOf, mergeEdges, strengths, turnedRound, type ChampionStat, type MatchupNote, type StoredValue } from '../../src/core/counters'
import { guideAddress } from '../../src/core/guide'
import type { Role } from '../../src/core/match'
import { poolMembers, poolNumbers, type PoolMember } from '../../src/core/pool'
import type { Game } from '../../src/core/stats'
import type { Champion, Held, MatchupRow, PoolEntry, Results } from '../../src/core/types'

const DAY = 24 * 60 * 60 * 1000
const NOW = 1_000 * DAY
const ids = new Map<string, number>()
const named = (name: string): Champion => ({ id: ids.get(name) ?? (ids.set(name, ids.size + 1), ids.size), name })
const [AHRI, ZED, YASUO, LUX] = [named('Ahri'), named('Zed'), named('Yasuo'), named('Lux')]
const [SYLAS, VIKTOR] = [named('Sylas'), named('Viktor')]

let count = 0
/** `wins` won and `losses` lost games of an own champion against another one. */
function record(own: Champion, against: Champion | null, wins: number, losses: number, change: Partial<Game> = {}): Game[] {
  return Array.from({ length: wins + losses }, (_, i) => ({
    ...{ id: `g${count++}`, matchId: 'm', accountId: 'a', queue: 'solo' as const, patch: '16.24', seconds: 1_800, role: 'MIDDLE' as const },
    ...{ kills: 1, deaths: 1, assists: 1, cs: 100, vision: 10, gold: null, startedAt: NOW },
    champion: own,
    opponent: against,
    win: i < wins,
    ...change,
  }))
}
const stat = ({ id }: Champion, winRate: number, games = 100_000, role: Role = 'MIDDLE'): ChampionStat => ({ role, championId: id, games, wins: Math.round((games * winRate) / 100) })
const value = (own: Champion, opponent: Champion, edge: number, games = 1_000_000, source: StoredValue['source'] = 'opgg'): StoredValue => ({
  ...{ source, championId: own.id, role: 'MIDDLE', opponentRole: 'MIDDLE' as const, opponentId: opponent.id, games, edge, patch: '16.24' },
})
const member = (champion: Champion, estimate = 50, change: Partial<PoolMember> = {}): PoolMember => ({ champion, role: 'MIDDLE', games: 10, estimate, ...change })

interface Setting {
  games?: Game[]
  average?: number
  values?: StoredValue[]
  stats?: ChampionStat[]
  notes?: MatchupNote[]
  results?: Results
  held?: ReadonlyMap<number, Held>
}
const counters = ({ games = [], average = 50, values = [], stats = [], notes = [], results = 'with', held }: Setting) =>
  createCounters({ games, average, values, notes, results, held, strength: strengths(stats), champions: new Map([...ids].map(([name, id]) => [id, { id, name }])), now: NOW })
const sum = ({ average, champion, opponent, matchup, own }: MatchupRow['parts']) => average + (champion ?? 0) + (opponent ?? 0) + (matchup ?? 0) + (own ?? 0)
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
  expect([row.total, row.wins, row.losses, row.share]).toEqual([56.2, 9, 4, 12])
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

it('@spec CNTR-008.S4 few and old games count for little', () => {
  const share = (games: Game[]) => counters({ games }).into([member(AHRI)], ZED)[0]!.share
  expect([share([]), share(record(AHRI, ZED, 5, 5)), share(record(AHRI, ZED, 50, 50))]).toEqual([0, 9, 50])
  expect(share(record(AHRI, ZED, 5, 5, { startedAt: NOW - 90 * DAY }))).toBe(5)
})

it('@spec CNTR-013.S1 without own results only the public numbers count, and the parts still add up', () => {
  const setting = { average: 40, stats: [stat(AHRI, 51), stat(ZED, 51.2)], values: [value(AHRI, ZED, 2.4 * (1 + 1_000 / 10_000), 10_000)], results: 'all' as const }
  const parts = { average: 50, champion: 1, opponent: -1.2, matchup: 2.4, own: null }
  for (const games of [[], record(AHRI, ZED, 9, 4), record(AHRI, ZED, 0, 40)]) {
    expect(counters({ ...setting, games }).into([member(AHRI, 40 + games.length)], ZED)[0]).toMatchObject({ total: 52.2, lane: 1.2, parts })
  }
  // What was played stays to be seen.
  const games = record(AHRI, ZED, 9, 4, { gold: 300 })
  expect(counters({ ...setting, games }).into([member(AHRI)], ZED)[0]).toMatchObject({ wins: 9, losses: 4, gold: 300, share: 12 })
  // Unknown to the sources.
  expect(counters({ results: 'all' }).into([member(AHRI, 60)], ZED)[0]).toMatchObject({ total: 50, lane: null, parts: { champion: null, opponent: null, matchup: null } })
})

it('@spec CNTR-013.S2 the order follows the numbers that count', () => {
  const games = [...record(AHRI, ZED, 0, 60), ...record(LUX, ZED, 60, 0)]
  const values = [value(AHRI, ZED, 3), value(LUX, ZED, -3)]
  const order = (results: Results) =>
    counters({ values, games, results }).into([member(AHRI, 45), member(LUX, 60)], ZED).map(({ champion }) => champion.name)
  expect(order('with')).toEqual(['Lux', 'Ahri'])
  expect(order('all')).toEqual(['Ahri', 'Lux'])
  expect(order('mine')).toEqual(['Lux', 'Ahri'])
})

it('@spec CNTR-013.S5 CNTR-013.S6 only the own results: nothing of everybody, and no number without a game', () => {
  const setting = { average: 52, stats: [stat(AHRI, 54), stat(ZED, 48)], values: [value(AHRI, ZED, 6, 10_000), value(LUX, ZED, 9, 10_000)], results: 'mine' as const }
  // 13 games now, 9 of them won: (69.23 - 53) x 13 / 113 = 1.9.
  const rows = counters({ ...setting, games: record(AHRI, ZED, 9, 4) }).into([member(LUX, 58), member(SYLAS, 50), member(AHRI, 53)], ZED)
  expect(rows.map(({ champion, total }) => [champion.name, total])).toEqual([['Ahri', 54.9], ['Lux', null], ['Sylas', null]])
  expect(rows[0]).toMatchObject({ lane: null, parts: { average: 52, champion: 1, opponent: null, matchup: null, own: 1.9 } })
  // They are still there to be seen.
  expect(rows[0]!.sources).toHaveLength(1)
})

it('@spec CNTR-005.S1 the champions of the role stand by the win rate to expect, without the enemy itself', () => {
  const values = [value(AHRI, ZED, -2), value(LUX, ZED, 3), value(SYLAS, ZED, 1)]
  const rows = counters({ values }).into([member(AHRI), member(LUX), member(SYLAS), member(ZED, 60)], ZED)
  expect(rows.map(({ champion }) => champion.name)).toEqual(['Lux', 'Sylas', 'Ahri'])
})

it('@spec CNTR-014.S1 the address of a guide has the name of Data Dragon and the role, and nothing else gets into it', () => {
  const builds = 'https://www.skill-capped.com/lol/guides/builds'
  expect(guideAddress('MonkeyKing', 'JUNGLE')).toBe(`${builds}/monkeyking/jungle`)
  const roles = [['TOP', 'top'], ['JUNGLE', 'jungle'], ['MIDDLE', 'mid'], ['BOTTOM', 'adc'], ['UTILITY', 'support']] as const
  for (const [role, word] of roles) expect(guideAddress('LeeSin', role)).toBe(`${builds}/leesin/${word}`)
  for (const [key, word] of [['Nunu', 'nunu'], ['Kaisa', 'kaisa'], ['DrMundo', 'drmundo'], ['Renata', 'renata']] as const) {
    expect(guideAddress(key, 'TOP')).toBe(`${builds}/${word}/top`)
  }
  expect(guideAddress("../?a=1#x@evil.org/Kai'Sa", 'TOP')).toBe(`${builds}/a1xevilorgkaisa/top`)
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

const entry = (champion: Champion, change: Partial<PoolEntry> = {}): PoolEntry => ({ champion, status: null, role: null, rating: null, plan: null, ...change })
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

it('@spec POOL-011.S10 the champions of a role, the most played first', () => {
  const stats = [stat(LUX, 50, 900), stat(ZED, 50, 2_000), stat(AHRI, 50, 3), stat(YASUO, 50, 1_500), stat(VIKTOR, 50, 9_000, 'TOP')]
  expect([strengths(stats).common('MIDDLE'), strengths(stats).common('TOP'), strengths(stats).common('JUNGLE')]).toEqual([[ZED.id, YASUO.id, LUX.id], [VIKTOR.id], []])
})

it('@spec CNTR-001.S3 the pool is Main, Playing and Learning, with the games in the main role', () => {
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

/** Lux is what Ahri is not: none of the player's champions. Only Zed has numbers against her. */
function everybody({ games = [] as Game[] } = {}) {
  const stats = [stat(AHRI, 52), stat(ZED, 51), stat(LUX, 49), stat(YASUO, 50, 100)]
  const own = [value(AHRI, ZED, 2, 3_000), value(AHRI, ZED, 1, 1_000, 'lolalytics')]
  // What Zed has against Ahri differs from what Ahri has against Zed, at OP.GG.
  const ofZed = [value(ZED, AHRI, -6, 3_000), value(ZED, LUX, -3, 4_000), value(ZED, LUX, -1, 500, 'lolalytics'), value(ZED, YASUO, 4, 900)]
  const all = counters({ games, stats, values: turnedRound(own, ofZed), results: 'all' })
  return { rows: all.everybody(new Map([[AHRI.id, 7]]), 'MIDDLE', ZED), own, stats }
}
const rowOf = (rows: ReturnType<typeof everybody>['rows'], champion: Champion) => rows.find((row) => row.champion.id === champion.id)!

it('@spec CNTR-016.S2 the win rate is 50%, plus the champion, minus the enemy, plus the matchup seen from the other side', () => {
  const { rows } = everybody()
  // Lux: the values of Zed with the sign turned, averaged by games and pulled as the larger source says.
  const merged = ((4_000 * 3 + 500 * 1) / 4_500) * (4_000 / 5_000)
  const lux = rowOf(rows, LUX)
  expect(lux.parts).toMatchObject({ average: 50, champion: -1, opponent: -1, matchup: Math.round(merged * 10) / 10, own: null })
  expect(lux.total).toBeCloseTo(sum(lux.parts), 9)
  expect(lux.lane).toBeCloseTo(lux.parts.matchup! - 1, 9)
  // Everybody of the role but the enemy, the highest first. Yasuo is under 0.5% of the games.
  expect(rows.map(({ champion }) => champion.name)).toEqual(['Ahri', 'Lux'])
})

it('@spec CNTR-016.S2 CNTR-016.S3 a champion of the player is marked and shows the same number as with all players on the first tab', () => {
  const { rows, own, stats } = everybody({ games: record(AHRI, ZED, 0, 9) })
  const [first] = counters({ games: record(AHRI, ZED, 0, 9), stats, values: own, results: 'all' }).into([member(AHRI)], ZED)
  const ahri = rowOf(rows, AHRI)
  expect(ahri.played).toBe(7)
  expect(rowOf(rows, LUX).played).toBeNull()
  // Her own values go first: the other side of the same source is not counted as well.
  expect([ahri.total, ahri.lane, ahri.sources]).toEqual([first!.total, first!.lane, first!.sources])
})

it('@spec CNTR-016.S2 a source that only the enemy has fills the gap, and no source counts twice', () => {
  const turned = turnedRound([value(AHRI, ZED, 2)], [value(ZED, AHRI, -6), value(ZED, AHRI, -4, 100, 'lolalytics')])
  expect(turned.map(({ source, edge }) => [source, edge])).toEqual([['opgg', 2], ['lolalytics', 4]])
  // Those of the player's champion stay as they are, also without a turned one.
  expect(turnedRound([value(AHRI, ZED, 2)], [])).toEqual([value(AHRI, ZED, 2)])
})

it('@spec CNTR-016.S3 a champion of the player stands there also when few others play it in the role', () => {
  const rows = counters({ stats: [stat(AHRI, 50), stat(YASUO, 50, 100)], results: 'all' }).everybody(new Map([[YASUO.id, 3]]), 'MIDDLE', ZED)
  expect(rows.map(({ champion, played }) => [champion.name, played])).toEqual([['Ahri', null], ['Yasuo', 3]])
})

it('@spec POOL-012.S2 what the player is bad at stands below all others, with the same number', () => {
  const setting = { values: [value(AHRI, ZED, 6), value(LUX, ZED, 1)], stats: [stat(AHRI, 53), stat(LUX, 50), stat(YASUO, 48)] }
  const held = new Map([[AHRI.id, 'bad' as const]])
  const members = [member(AHRI, 60), member(LUX), member(YASUO, 40)]
  const rows = (change: Setting = {}) => counters({ ...setting, ...change }).into(members, ZED)
  const namesOf = (list: MatchupRow[]) => list.map(({ champion }) => champion.name)
  expect(namesOf(rows())).toEqual(['Ahri', 'Lux', 'Yasuo'])
  expect(namesOf(rows({ held }))).toEqual(['Lux', 'Yasuo', 'Ahri'])
  expect(rows({ held }).map((row) => row.held)).toEqual([undefined, undefined, 'bad'])
  expect(rows({ held }).at(-1)).toEqual({ ...rows()[0], held: 'bad' })
  // Also among everybody, and also below one without any number: only with own results there is one.
  const everybody = (change: Setting = {}) => namesOf(counters({ ...setting, results: 'all', ...change }).everybody(new Map(), 'MIDDLE', ZED))
  expect(everybody()).toEqual(['Ahri', 'Lux', 'Yasuo'])
  expect(everybody({ held })).toEqual(['Lux', 'Yasuo', 'Ahri'])
  expect(namesOf(rows({ held, results: 'mine', games: record(AHRI, ZED, 5, 0) }))).toEqual(['Lux', 'Yasuo', 'Ahri'])
})
