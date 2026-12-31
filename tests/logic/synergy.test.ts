import { describe, expect, it } from 'vitest'
import {
  againstLuck,
  currentStats,
  answerTo,
  BUILT_IN_RULES,
  duosOf,
  laneOf,
  pairRecords,
  rulesNow,
  ruleMet,
  sureness,
  fightLabels, workOut,
  type SynergyStat,
} from '../../src/core/synergy'
import { checkTeam } from '../../src/core/teamCheck'
import { readSynergies } from '../../src/sources/opgg'

const BOT = laneOf('BOTTOM+UTILITY')
const none = () => new Set<string>()
const even = () => 0
const record = (a: number, b: number, rate: number, games: number) => ({ a, b, games, wins: Math.round((games * rate) / 100), patch: '16.24' })

describe('pairs', () => {
  it('@spec SYN-002.S2 many games with 53% stand before few games with 60%', () => {
    const { list } = workOut({ records: [record(1, 2, 60, 40), record(3, 4, 53, 8_000)], lane: BOT, labels: none, strength: even })
    expect(list.map(({ a }) => a)).toEqual([3, 1])
    expect(list[0]!.together).toBeCloseTo(2.4, 1)
    expect(list[1]!.together).toBeCloseTo(0.2, 1)
    expect([list[0]!, list[1]!].map(({ chance, games }) => sureness(chance, games))).toEqual(['solid', 'few'])
  })

  it('takes what both win anyway from the strength of each', () => {
    const { list } = workOut({ records: [record(1, 2, 54, 2_000)], lane: BOT, labels: none, strength: () => 2 })
    expect(list[0]!.expected).toBeCloseTo(54, 0)
    expect(Math.abs(list[0]!.seen)).toBeLessThan(0.1)
  })

  it('leaves out a pair with a champion of unknown strength', () => {
    const { list } = workOut({ records: [record(1, 2, 54, 2_000)], lane: BOT, labels: none, strength: (id) => (id === 2 ? null : 0) })
    expect(list).toEqual([])
  })

  it('pulls a pair to what pairs with the same two labels have, from three pairs on', () => {
    const records = [record(1, 2, 55, 2_000), record(3, 4, 55, 2_000), record(5, 6, 55, 2_000), record(7, 8, 50, 1)]
    const labels = (id: number) => new Set([id % 2 ? 'fight' : 'late'])
    const worked = workOut({ records, lane: BOT, labels, strength: even })
    // Four pairs with the same labels: their weights are three times a half and next to nothing.
    expect(worked.byLabels(1, 2)).toBeCloseTo((1.5 * 5) / (1.5 + 3), 1)
    expect(worked.list.find(({ a }) => a === 7)!.together).toBeCloseTo(worked.byLabels(7, 8), 1)
    const two = workOut({ records: records.slice(0, 2), lane: BOT, labels, strength: even })
    expect(two.byLabels(1, 2)).toBe(0)
  })

  it('counts a pair that was answered from both sides with the answer of more games', () => {
    const stat = (championId: number, role: 'BOTTOM' | 'UTILITY', partnerId: number, games: number): SynergyStat => ({
      ...{ championId, role, partnerId, games, wins: games / 2, patch: '16.24' },
      partnerRole: role === 'BOTTOM' ? 'UTILITY' : 'BOTTOM',
    })
    expect(pairRecords([stat(222, 'BOTTOM', 412, 100), stat(412, 'UTILITY', 222, 300)], BOT)).toMatchObject([{ a: 222, b: 412, games: 300 }])
    expect(pairRecords([stat(412, 'UTILITY', 222, 50)], BOT)).toMatchObject([{ a: 222, b: 412, games: 50 }])
    expect(pairRecords([stat(412, 'UTILITY', 222, 50)], laneOf('JUNGLE+MIDDLE'))).toEqual([])
  })

  it('@spec SYN-002.S5 says that nothing stands out when the pairs lie as far apart as luck puts them', () => {
    // With 2,500 games luck alone moves a win rate by one point.
    const apart = (points: number) => Array.from({ length: 40 }, (_, i) => ({ games: 2_500, seen: i % 2 ? points : -points }))
    expect(againstLuck(apart(1))).toMatchObject({ real: false })
    expect(againstLuck(apart(3))).toMatchObject({ pairs: 40, real: true })
    expect(againstLuck(apart(3))!.times).toBeCloseTo(3, 1)
    expect(againstLuck([])).toBeNull()
  })
})

describe('answers to a pair', () => {
  it('@spec SYN-004.S1 half of the four matchups and the pair together, every part shown', () => {
    const values = [2, 2, 1, -1]
    let next = 0
    const answer = answerTo([1, 2], [3, 4], 1, () => values[next++]!)
    expect(answer).toMatchObject({ answer: 2, together: 1, total: 3 })
    expect(answer.matchups).toEqual([
      { ours: 1, theirs: 3, points: 2 },
      { ours: 1, theirs: 4, points: 2 },
      { ours: 2, theirs: 3, points: 1 },
      { ours: 2, theirs: 4, points: -1 },
    ])
  })

  it('@spec SYN-004.S2 a matchup without public numbers counts 0 and is named', () => {
    const answer = answerTo([1, 2], [3, 4], 0, (ours, _, theirs) => (ours === 2 && theirs === 4 ? null : 1))
    expect(answer).toMatchObject({ answer: 1.5, total: 1.5 })
    expect(answer.matchups.filter(({ points }) => points === null)).toEqual([{ ours: 2, theirs: 4, points: null }])
  })
})

describe('rules', () => {
  const labels = (...each: string[]) => new Set(each)

  it('@spec SYN-005.S1 two rules are there at first', () => {
    expect(rulesNow([])).toEqual([
      { id: 'engage-answers-range', they: ['afar'], we: ['fight'], from: 'guides' },
      { id: 'protect-answers-engage', they: ['fight'], we: ['protect'], from: 'guides' },
    ])
  })

  it('@spec SYN-005.S3 two labels of a side are met in one champion or in two, and not by one of them', () => {
    const rule = { they: ['afar', 'late'], we: ['fight', 'front'] }
    expect(ruleMet(rule, [labels('afar', 'late')], [labels('fight'), labels('front')])).toBe(true)
    expect(ruleMet(rule, [labels('afar'), labels('late')], [labels('fight', 'front'), labels()])).toBe(true)
    expect(ruleMet(rule, [labels('afar'), labels()], [labels('fight', 'front')])).toBe(false)
    expect(ruleMet(rule, [labels('afar', 'late')], [labels('fight'), labels()])).toBe(false)
  })

  it('@spec SYN-005.S4 a removed rule is not there, also one that came with the app', () => {
    const own = { id: 'own', they: ['late'], we: ['dive'], deleted: false }
    const stored = [{ ...BUILT_IN_RULES[0]!, deleted: true }, own]
    expect(rulesNow(stored).map(({ id }) => id)).toEqual(['protect-answers-engage', 'own'])
    expect(rulesNow([{ ...own, deleted: true }]).map(({ from }) => from)).toEqual(['guides', 'guides'])
  })
})

describe('what a team should have', () => {
  const pick = (champion: number, ...labels: string[]) => ({ champion, labels: new Set(labels) })
  const of = (checked: ReturnType<typeof checkTeam>, check: string) => checked.find((each) => each.check === check)

  it('@spec SYN-007.S1 four picks without strong crowd control: the open support can still bring it', () => {
    const team = [pick(1, 'damage-physical'), pick(2, 'control-some'), pick(3, 'fight', 'front'), pick(4, 'afar')]
    expect(of(checkTeam(team, ['UTILITY']), 'cc')).toMatchObject({ ok: false, canStill: ['UTILITY'] })
    expect(of(checkTeam([...team, pick(5, 'control-strong')]), 'cc')).toMatchObject({ ok: true, champions: [5] })
    expect(of(checkTeam(team), 'starts')).toMatchObject({ ok: true, champions: [3] })
  })

  it('@spec SYN-007.S2 four or five with the same kind of damage', () => {
    const physical = [1, 2, 3, 4].map((id) => pick(id, 'damage-physical'))
    expect(of(checkTeam(physical, ['UTILITY']), 'damage')).toMatchObject({ ok: false, kind: 'physical', champions: [1, 2, 3, 4], canStill: ['UTILITY'] })
    expect(of(checkTeam([...physical.slice(1), pick(5, 'damage-magic'), pick(6, 'damage-mixed')]), 'damage')).toMatchObject({ ok: true })
  })

  it('@spec SYN-007.S3 a check that is switched off is not made', () => {
    expect(checkTeam([], [], new Set(['cc', 'damage'])).map(({ check }) => check)).toEqual(['starts', 'front', 'range'])
  })
})

it('@spec SYN-002.S3 with fewer than 500 own games a pair is never called solid or leaning, and keeps its place', () => {
  expect([499, 500].map((games) => sureness(0.99, games))).toEqual(['few', 'solid'])
  expect(sureness(0.8, 40)).toBe('few')
})

it('@spec SYN-003.S6 old numbers leave once there are numbers of a newer patch', () => {
  const DAY = 24 * 60 * 60 * 1000
  const stat = (championId: number, patch: string): SynergyStat => ({ championId, role: 'BOTTOM', partnerId: 9, partnerRole: 'UTILITY', games: 100, wins: 50, patch })
  const load = (championId: number, days: number) => ({ championId, role: 'BOTTOM' as const, partnerRole: 'UTILITY' as const, loadedAt: 100 * DAY - days * DAY })
  const left = (stats: SynergyStat[], ages: number[]) => currentStats(stats, stats.map((each, i) => load(each.championId, ages[i]!)), 100 * DAY).map(({ championId }) => championId)
  expect(left([stat(1, '16.9'), stat(2, '16.10'), stat(3, '16.9')], [31, 1, 29])).toEqual([2, 3])
  // Nothing newer: they stay, however old (SYN-003.S3).
  expect(left([stat(1, '16.9'), stat(2, '16.9')], [90, 90])).toEqual([1, 2])
})

describe('our players together', () => {
  it('@spec SYN-008.S2 nothing to compare with below 10 games of each without the other, and below is said too', () => {
    const shared = Array.from({ length: 40 }, (_, i) => ({ matchId: `s${i}`, win: i < 10, queue: 'solo' as const }))
    const alone = (who: string, count: number, wins: number) => Array.from({ length: count }, (_, i) => ({ matchId: `${who}${i}`, win: i < wins, queue: 'solo' as const }))
    const duo = (count: number) => duosOf([[...shared, ...alone('a', count, count)], [...shared, ...alone('b', 10, 8)]], 'all').duos[0]!
    expect(duo(9)).toMatchObject({ expected: null, verdict: null })
    expect(duo(10)).toMatchObject({ expected: 90, verdict: 'below' })
  })

  let next = 0
  const game = (matchId: string, win: boolean, queue: 'solo' | 'flex' | 'fives' = 'solo') => ({ matchId, win, queue })
  const games = (count: number, wins: number, queue: 'solo' | 'flex' = 'solo') => Array.from({ length: count }, (_, i) => game(`m${++next}`, i < wins, queue))

  it('@spec SYN-008.S1 @spec SYN-008.S2 both queues, what each wins alone, the range and whether the pair stands out', () => {
    const solo = games(50, 36)
    const flex = games(31, 19, 'flex')
    const together = [...solo, ...flex]
    const { duos } = duosOf([[...together, ...games(20, 10)], [...together, ...games(30, 15)]], 'all')
    expect(duos[0]).toMatchObject({ solo: { games: 50, wins: 36 }, flex: { games: 31, wins: 19 }, together: { games: 81, wins: 55 } })
    expect(duos[0]!.alone).toEqual([{ games: 20, wins: 10 }, { games: 30, wins: 15 }])
    expect(duos[0]!.expected).toBe(50)
    expect(duos[0]!.range![0]).toBeGreaterThan(55)
    expect(duos[0]!.verdict).toBe('stands')
    const luck = duosOf([[...together, ...games(20, 14)], [...together, ...games(30, 21)]], 'all').duos[0]!
    expect(luck.verdict).toBe('luck')
    expect(duosOf([together, together], 'flex').duos[0]!.together).toEqual({ games: 31, wins: 19 })
  })

  it('@spec SYN-008.S3 a game counts once, and a game on opposite sides is no game together', () => {
    const one = game('same', true)
    // Both accounts of the first player were in the match.
    const { each, duos } = duosOf([[one, one, game('versus', true)], [one, game('versus', false)]], 'all')
    expect(each[0]).toEqual({ games: 2, wins: 2 })
    expect(duos[0]!.together).toEqual({ games: 1, wins: 1 })
    expect(duos[0]!.alone).toEqual([{ games: 0, wins: 0 }, { games: 0, wins: 0 }])
    expect(duos[0]!.expected).toBeNull()
  })

  it('counts solo and flex only', () => {
    const fives = game('fives', true, 'fives')
    expect(duosOf([[fives], [fives]], 'all').duos[0]!.together).toEqual({ games: 0, wins: 0 })
  })

  it('@spec SYN-008.S5 games of three and more of us stand on their own', () => {
    const three = [game('a', true), game('b', false)]
    const { groups, duos } = duosOf([three, three, three, [game('c', true)]], 'all')
    expect(groups).toEqual([{ players: [0, 1, 2], games: 2, wins: 1 }])
    expect(duos[0]!.together.games).toBe(2)
  })
})

describe('the answer of OP.GG', () => {
  const text = (rows: string, fields = 'champion_id,synergy_champion_id,synergy_position,play,win') =>
    `class LolGetChampionSynergies: data\nclass Data: synergies\nclass Synergie: ${fields}\n\nLolGetChampionSynergies(Data([${rows}]))`

  it('reads the order of the fields from the first part', () => {
    expect(readSynergies(text('Synergie(222,412,"SUPPORT",10654,5700),Synergie(222,117,"SUPPORT",9684,4823)'))).toEqual([
      { championId: 222, partnerId: 412, games: 10_654, wins: 5_700 },
      { championId: 222, partnerId: 117, games: 9_684, wins: 4_823 },
    ])
    expect(readSynergies(text('Synergie(5700,222,10654,412)', 'win,champion_id,play,synergy_champion_id'))).toEqual([{ championId: 222, partnerId: 412, games: 10_654, wins: 5_700 }])
  })

  it('takes an empty list as no partner and anything else as broken', () => {
    expect(readSynergies('[]')).toEqual([])
    for (const broken of ['nothing', text('Synergie(222,412)'), text('Synergie(222,"x","SUPPORT",1,1)'), text('Other(1)')]) expect(() => readSynergies(broken)).toThrow()
  })
})

it('@spec SYN-002.S3 only labels of a role in a fight count for the average', () => {
  const records = [1, 3, 5, 7].map((a) => record(a, a + 1, 55, 2_000))
  const averageWith = (labels: string[]) => workOut({ records, lane: BOT, labels: () => new Set(labels), strength: even }).byLabels(1, 2)
  expect(averageWith(['ranged', 'damage-magic', 'burst', 'own-label'])).toBe(0)
  expect(averageWith(['ranged', 'late'])).toBe(averageWith(['late']))
  expect(averageWith(['late'])).toBeGreaterThan(0)
  expect(fightLabels(['ranged', 'late', 'afar', 'own-label'])).toEqual(['late', 'afar'])
})
