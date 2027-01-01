import { expect, it } from 'vitest'
import { createCounters, strengths, type StoredValue } from '../../src/core/counters'
import { findGaps, laneNow, ownIn, typicalLabels, type OwnInLane, type Standing } from '../../src/core/gaps'
import { poolNumbers } from '../../src/core/pool'
import type { Game } from '../../src/core/stats'
import type { Champion, PoolEntry } from '../../src/core/types'

const DAY = 24 * 60 * 60 * 1000
const NOW = 1_000 * DAY
const ids = new Map<string, number>()
const named = (name: string): Champion => ({ id: ids.get(name) ?? (ids.set(name, ids.size + 1), ids.size), name })

let count = 0
function record(name: string, against: string | null, wins: number, losses: number, { ago = 0, ...change }: Partial<Game> & { ago?: number } = {}): Game[] {
  return Array.from({ length: wins + losses }, (_, i) => ({
    ...{ id: `g${count++}`, matchId: 'm', accountId: 'a', queue: 'solo' as const, patch: '16.24', seconds: 1_800, role: 'MIDDLE' as const },
    ...{ kills: 1, deaths: 1, assists: 1, cs: 100, vision: 10, gold: null, startedAt: NOW - ago * DAY },
    champion: named(name),
    opponent: against ? named(against) : null,
    win: i < wins,
    ...change,
  }))
}

interface Setting {
  /** The share of the games of each opponent, and everybody's win rate with it when it is not 50%. */
  lane: Record<string, number | [share: number, winRate: number]>
  own?: Record<string, Standing | [standing: Standing, games: number, estimate?: number]>
  /** What the one has against the other, in points. So many games are behind it that it counts in full. */
  values?: [own: string, enemy: string, edge: number][]
  games?: Game[]
  labels?: Record<string, string[]>
}
function gaps({ lane, own = {}, values = [], games = [], labels = {} }: Setting) {
  const stored = values.map(([champion, enemy, edge]): StoredValue => ({
    ...{ source: 'opgg', role: 'MIDDLE', opponentRole: 'MIDDLE', games: 1e12, patch: '16.24', edge },
    championId: named(champion).id,
    opponentId: named(enemy).id,
  }))
  const members = Object.entries(own).map(([name, said]): OwnInLane => {
    const [standing, played = 10, estimate = 50] = typeof said === 'string' ? [said] : said
    return { champion: named(name), role: 'MIDDLE', games: played, estimate, standing }
  })
  const opponents = Object.entries(lane).map(([name, said]) => {
    const [share, winRate = 50] = typeof said === 'number' ? [said] : said
    return { champion: named(name), share, winRate }
  })
  const { into } = createCounters({
    ...{ games, average: 50, values: stored, notes: [], results: 'with', strength: strengths([]), now: NOW },
    champions: new Map([...ids].map(([name, id]) => [id, { id, name }])),
  })
  const byId = new Map(Object.entries(labels).map(([name, list]) => [named(name).id, new Set(list)]))
  return findGaps({ role: 'MIDDLE', lane: opponents, own: members, into, labels: (id) => byId.get(id) ?? new Set() })
}
const names = (list: { champion: Champion }[]) => list.map(({ champion }) => champion.name)
const stateOf = (result: ReturnType<typeof gaps>, name: string) => result.opponents.find(({ champion }) => champion.name === name)!.state

it('@spec POOL-014.S1 says for how many opponents there is an answer, who has none, and how often these are played', () => {
  const result = gaps({
    lane: { Zed: 6.1, Yasuo: 5.3, Lux: 4.2, Vex: 2.1 },
    own: { Ahri: 'counts' },
    values: [['Ahri', 'Zed', -2], ['Ahri', 'Yasuo', 1.4], ['Ahri', 'Lux', 0], ['Ahri', 'Vex', 3]],
  })
  expect([result.answered, result.open, result.unknown]).toEqual([2, 2, 0])
  expect(names(result.opponents.filter(({ state }) => state === 'open'))).toEqual(['Zed', 'Lux'])
  // The sum of the two shares as they are shown.
  expect(result.openShare).toBe(10.3)
})

it('@spec POOL-014.S2 the public matchup and the own games together make an answer', () => {
  // 6 of 10 won, where 56.7% and 56.5% were to be expected: +0.3 in both cases.
  const games = [...record('Ahri', 'Zed', 6, 4), ...record('Ahri', 'Yasuo', 6, 4)]
  const result = gaps({ lane: { Zed: 6, Yasuo: 5 }, own: { Ahri: ['counts', 20, 55.9] }, games, values: [['Ahri', 'Zed', 0.8], ['Ahri', 'Yasuo', 0.6]] })
  expect(result.opponents.map(({ champion, state, best }) => [champion.name, state, best?.edge, best?.total])).toEqual([
    ['Yasuo', 'open', 0.9, 56.8],
    ['Zed', 'answered', 1.1, 57],
  ])
})

it('@spec POOL-014.S2 an answer wins at least half of the games', () => {
  const result = (estimate: number) => stateOf(gaps({ lane: { Zed: 6 }, own: { Ahri: ['counts', 40, estimate] }, values: [['Ahri', 'Zed', 1]] }), 'Zed')
  expect([result(49), result(48.9)]).toEqual(['answered', 'open'])
})

it('@spec POOL-014.S2 the best answer is the one with the highest win rate to expect', () => {
  const result = gaps({ lane: { Zed: 6 }, own: { Ahri: 'counts', Lux: ['counts', 30, 54], Vex: ['counts', 30, 58] }, values: [['Ahri', 'Zed', 3], ['Lux', 'Zed', 1], ['Vex', 'Zed', 0]] })
  expect(result.opponents[0]!.best).toEqual({ champion: named('Lux'), edge: 1, total: 55 })
})

it('@spec POOL-014.S3 parked and bad champions answer nothing, and those with few games or in the plan are named', () => {
  const values: Setting['values'] = [['Ahri', 'Zed', 0], ['Lux', 'Zed', 3], ['Vex', 'Zed', 3], ['Galio', 'Zed', 3], ['Syndra', 'Zed', 3], ['Azir', 'Zed', 0.9]]
  const own: Setting['own'] = { Ahri: 'counts', Lux: 'held', Vex: ['few', 3], Galio: ['plan', 14], Syndra: 'rests', Azir: ['few', 2] }
  const [zed] = gaps({ lane: { Zed: 6 }, own, values }).opponents
  expect(zed!.state).toBe('open')
  expect(zed!.nearly).toEqual([{ champion: named('Galio'), games: 14 }, { champion: named('Vex'), games: 3 }])
  // For an open one the list shows how near the own champions are.
  expect(zed!.best).toEqual({ champion: named('Ahri'), edge: 0, total: 50 })
})

it('@spec POOL-014.S4 without a number for any own champion an opponent is neither answered nor open', () => {
  const lane = { Zed: 6, Yasuo: 5 }
  const result = gaps({ lane, own: { Ahri: 'counts', Lux: ['few', 2] }, values: [['Ahri', 'Yasuo', 0], ['Lux', 'Zed', 2], ['Vex', 'Zed', 2]] })
  expect([result.answered, result.open, result.unknown]).toEqual([0, 1, 1])
  expect(stateOf(result, 'Zed')).toBe('unknown')
  expect(result.openShare).toBe(5)
  // In a lane without an own champion there is nothing to wait for.
  expect(gaps({ lane, own: { Lux: ['few', 2] } }).open).toBe(2)
  expect(gaps({ lane: { Zed: 6 }, own: { Zed: 'counts' } }).open).toBe(1)
})

it('@spec POOL-014.S5 those without an answer stand first, then the most played', () => {
  const result = gaps({ lane: { Zed: 6, Yasuo: 5, Lux: 4, Vex: 3 }, own: { Ahri: 'counts' }, values: [['Ahri', 'Zed', 2], ['Ahri', 'Lux', -1], ['Ahri', 'Vex', -1]] })
  expect(names(result.opponents)).toEqual(['Lux', 'Vex', 'Zed', 'Yasuo'])
})

it('@spec POOL-014.S6 the first lane is the one played most in the last 90 days', () => {
  const games = [...record('Ahri', null, 9, 0, { ago: 91 }), ...record('Jinx', null, 2, 0, { role: 'BOTTOM', ago: 90 })]
  expect(laneNow(games, NOW)).toBe('BOTTOM')
  // Nothing was played lately: the one played most at all.
  expect(laneNow(games, NOW + 30 * DAY)).toBe('MIDDLE')
  expect(laneNow([], NOW)).toBe('TOP')
})

/** Three opponents, and that Ahri is no answer to those named. */
const OPEN: Setting['lane'] = { Zed: 6, Yasuo: 5, Lux: 3 }
const none = (...against: string[]): NonNullable<Setting['values']> => against.map((enemy) => ['Ahri', enemy, 0])

it('@spec POOL-015.S1 a point for each percent of the games, and the next one is found for the rest', () => {
  const result = gaps({
    lane: { ...OPEN, Vex: 2, Galio: 1, Syndra: 1 },
    own: { Ahri: 'counts' },
    values: [...none('Zed', 'Yasuo', 'Lux', 'Vex', 'Galio', 'Syndra'), ['Vex', 'Zed', 1], ['Vex', 'Yasuo', 2], ['Galio', 'Zed', 4], ['Galio', 'Lux', 1], ['Syndra', 'Yasuo', 1], ['Syndra', 'Lux', 0.9]],
  })
  expect(result.suggestions.map(({ champion, kind, points, share, answers }) => [champion.name, kind, points, share, names(answers)])).toEqual([
    ['Vex', 'new', 11, 11, ['Zed', 'Yasuo']],
    // Without Zed, whom Vex answers.
    ['Galio', 'new', 3, 3, ['Lux']],
  ])
})

it('@spec POOL-015.S1 three points for AD or AP that no answer has, once, and half a point for a typical label', () => {
  const labels = { Ahri: ['damage-magic'], Jayce: ['damage-physical'], Vex: ['damage-magic'], Talon: ['damage-physical'], Naafiri: ['damage-physical'] }
  const setting: Setting = {
    lane: { ...OPEN, Jayce: 20, Vex: 2, Talon: 1, Naafiri: 1 },
    own: { Ahri: 'counts' },
    labels,
    values: [['Ahri', 'Jayce', 2], ...none('Zed', 'Yasuo', 'Lux', 'Vex', 'Talon', 'Naafiri'), ['Vex', 'Zed', 1], ['Talon', 'Yasuo', 1], ['Naafiri', 'Lux', 1]],
  }
  const points = (result: ReturnType<typeof gaps>) => result.suggestions.map(({ champion, points, brings }) => [champion.name, points, brings])
  // AD is there with Talon, so that Naafiri brings nothing new.
  expect(points(gaps(setting))).toEqual([['Talon', 8, ['physical']], ['Vex', 6, []], ['Naafiri', 3, []]])
  // Mixed damage has both.
  expect(points(gaps({ ...setting, labels: { ...labels, Ahri: ['damage-mixed'] } }))).toEqual([['Vex', 6, []], ['Talon', 5, []], ['Naafiri', 3, []]])

  const typical = gaps({
    lane: { A: 1, B: 1, C: 1, D: 1, E: 1, Vex: [0.9, 50], Talon: 1 },
    own: { Ahri: 'counts' },
    labels: { Vex: ['melee', 'mobile'] },
    values: [...none('A', 'B', 'C', 'D', 'E', 'Vex', 'Talon'), ...['A', 'B', 'C', 'D', 'E'].map((enemy): [string, string, number] => ['Vex', enemy, 2])],
  })
  expect(typical.typical).toEqual(['melee', 'mobile'])
  expect(typical.suggestions[0]).toMatchObject({ champion: named('Vex'), share: 5, labels: ['melee', 'mobile'], points: 6 })
})

it('@spec POOL-015.S2 nobody suggests a weak champion, one that is parked or bad, or one that answers nobody', () => {
  const values: NonNullable<Setting['values']> = [...none('Zed', 'Yasuo', 'Lux', 'Vex', 'Galio'), ['Vex', 'Zed', 3], ['Vex', 'Lux', 3], ['Galio', 'Zed', 3], ['Lux', 'Zed', 0.9]]
  const suggested = (own: Setting['own'], winRate: number) => names(gaps({ lane: { ...OPEN, Vex: [2, winRate], Galio: 1 }, own: { Ahri: 'counts', ...own }, values }).suggestions)
  expect(suggested({}, 49)).toEqual(['Vex'])
  expect(suggested({}, 48.9)).toEqual(['Galio'])
  expect(suggested({ Vex: 'held' }, 52)).toEqual(['Galio'])
  expect(suggested({ Vex: 'held', Galio: 'held' }, 52)).toEqual([])
  // The app has parked it, because it was not played lately. That is no word of the player.
  expect(suggested({ Vex: 'rests' }, 52)).toEqual(['Vex'])
})

it('@spec POOL-015.S3 names the labels that what beats the open opponents has more often than the lane', () => {
  // Ten champions in the lane. One that beats several of them counts for each.
  const lane = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  const has: Record<number, string[]> = { 1: ['melee', 'mobile', 'control-little'], 2: ['melee', 'burst'], 3: ['ranged', 'burst'], 4: ['ranged'], 5: ['ranged'] }
  const labels = (id: number) => new Set(has[id] ?? ['ranged', 'burst'])
  // Melee: 4 of 5 against 2 of 10. Mobile: 3 of 5 against 1 of 10. Burst: 2 of 5, and less often than in the lane.
  expect(typicalLabels([1, 1, 1, 2, 3], lane, labels)).toEqual(['melee', 'mobile'])
  expect(typicalLabels([1, 1, 1, 2], lane, labels)).toEqual([])
  // 1 of 5 is too few, however rare it is.
  expect(typicalLabels([1, 4, 4, 5, 5], lane, labels)).toEqual([])
  const many = (id: number) => new Set(id === 1 ? ['a', 'b', 'c', 'd', 'e'] : [])
  expect(typicalLabels([1, 1, 1, 1, 1], lane, many)).toEqual(['a', 'b', 'c', 'd'])
})

it('@spec POOL-015.S4 what the player has begun comes before all new ones', () => {
  const values: NonNullable<Setting['values']> = [...none('Zed', 'Yasuo', 'Lux', 'Vex', 'Galio'), ['Vex', 'Zed', 3], ['Vex', 'Yasuo', 3], ['Galio', 'Lux', 1], ['Talon', 'Lux', 0]]
  const setting: Setting = { lane: { ...OPEN, Vex: 2, Galio: 1 }, own: { Ahri: 'counts', Galio: ['few', 3], Talon: ['plan', 12] }, values }
  const shown = ({ suggestions }: ReturnType<typeof gaps>) => suggestions.map(({ champion, kind, games, inPlan }) => [champion.name, kind, games, inPlan])
  expect(shown(gaps(setting))).toEqual([['Galio', 'more', 3, false], ['Vex', 'new', 0, false]])
  // For AD alone a new one is not suggested, but one that the player has begun is.
  const labels = { Ahri: ['damage-magic'], Jayce: ['damage-physical'], Talon: ['damage-physical'], Azir: ['damage-physical'] }
  expect(shown(gaps({ ...setting, lane: { ...setting.lane, Jayce: 20, Azir: 1 }, values: [...values, ...none('Azir'), ['Ahri', 'Jayce', 2]], labels }))).toEqual([
    ...[['Galio', 'more', 3, false], ['Talon', 'more', 12, true]],
    ['Vex', 'new', 0, false],
  ])
})

it('@spec POOL-015.S5 a kind of damage that is hardly played in the lane is not missing', () => {
  const brings = (share: number) =>
    gaps({
      lane: { Zed: share, Lux: 5, Vex: 1 },
      own: { Ahri: 'counts', Talon: ['few', 1] },
      labels: { Ahri: ['damage-magic'], Zed: ['damage-physical'], Talon: ['damage-physical'] },
      values: [...none('Zed', 'Lux', 'Vex')],
    }).suggestions.map(({ brings }) => brings)
  expect([brings(20), brings(19.9)]).toEqual([[['physical']], []])
})

it('@spec POOL-015.S7 nobody is suggested without a gap, or when nobody would close it', () => {
  expect(gaps({ lane: { Zed: 6, Vex: 2 }, own: { Ahri: 'counts' }, values: [['Ahri', 'Zed', 2], ['Ahri', 'Vex', 2], ['Vex', 'Zed', 3]] })).toMatchObject({ open: 0, openShare: 0, suggestions: [], typical: [] })
  expect(gaps({ lane: OPEN, own: { Ahri: 'counts' }, values: none('Zed', 'Yasuo', 'Lux') })).toMatchObject({ open: 3, suggestions: [] })
})

it('@spec POOL-014.S2 POOL-014.S3 a champion counts by its games in this lane, whatever its main role is', () => {
  const games = [
    ...record('Ahri', null, 10, 0),
    // Mostly top, and ten games in mid.
    ...[...record('Yasuo', null, 15, 0, { role: 'TOP' }), ...record('Yasuo', null, 6, 4)],
    ...[...record('Lux', null, 20, 0, { role: 'UTILITY' }), ...record('Lux', null, 1, 2)],
    ...record('Vex', null, 12, 0, { ago: 100 }),
    ...[...record('Zed', null, 12, 0), ...record('Syndra', null, 12, 0), ...record('Jinx', null, 12, 0, { role: 'BOTTOM' }), ...record('Azir', null, 5, 0)],
  ].toSorted((a, b) => b.startedAt - a.startedAt)
  const entry = (name: string, change: Partial<PoolEntry>): PoolEntry => ({ champion: named(name), status: null, role: null, rating: null, plan: null, ...change })
  const plan = { goal: 20, note: '', since: 0 }
  const entries = [entry('Zed', { status: 'bad' }), entry('Syndra', { plan }), entry('Galio', { plan }), entry('Braum', { plan }), entry('Talon', { status: 'parked' })]
  const input = { games, entries, mastery: new Map(), now: NOW }
  const own = ownIn('MIDDLE', input, poolNumbers(input), (id) => id === named('Galio').id)
  expect(Object.fromEntries(own.map(({ champion, games, standing }) => [champion.name, [standing, games]]))).toEqual({
    ...{ Ahri: ['counts', 10], Yasuo: ['counts', 10], Lux: ['few', 3], Azir: ['few', 5], Vex: ['rests', 12] },
    ...{ Zed: ['held', 12], Talon: ['held', 0], Syndra: ['plan', 12], Galio: ['plan', 0] },
  })
})
