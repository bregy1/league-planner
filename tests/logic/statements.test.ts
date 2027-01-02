// What the games of a role say in sentences. spec: STAT-046
import { expect, it } from 'vitest'
import type { Role } from '../../src/core/match'
import { statementsOf, type Statement } from '../../src/core/statements'
import { championsCompared, compareWithOpponents, STRENGTHS, USUAL_PART, type LaneGame, type Measured, type StrengthMeasure } from '../../src/core/strengths'

const [AHRI, SYLAS, ZED] = [{ id: 103, name: 'Ahri' }, { id: 517, name: 'Sylas' }, { id: 238, name: 'Zed' }]
/** The same for both, and as many solo kills as usual for two mid laners, so that nothing stands out. */
const LEVEL: Measured = { laneWon: 0, earlyTakedowns: 4, cs10: 70, soloKills: 2.12, cs: 190, vision: 30, controlWards: 2, wardsCleared: 3, deaths: 5, killShare: 0.5, dragons: 1, voidMonsters: 1, barons: 1, teamDragons: 2, teamEarly: 2, teamBarons: 1, wardsPlaced: 9 }
/** Of 100 drakes, what makes up for the objectives that the opponent of `LEVEL` has more than usual. */
const LEVEL_GAP = 100 * ((2 - 2 * USUAL_PART.MIDDLE!.dragons - 2 * USUAL_PART.MIDDLE!.early - USUAL_PART.MIDDLE!.barons) / 5)
/** So many games of 30 minutes, every second one won. */
const games = (n: number, of: (i: number) => Partial<Measured>, more: (i: number) => Partial<LaneGame> = () => ({})): LaneGame[] =>
  Array.from({ length: n }, (_, i) => ({ win: i % 2 === 0, seconds: 1_800, champion: AHRI, opponent: ZED, gold: 0, theirs: LEVEL, mine: { ...LEVEL, ...of(i) }, ...more(i) }))
const said = (list: LaneGame[], role: Role = 'MIDDLE') => statementsOf(list, role, compareWithOpponents(list, role), championsCompared(list, role))
const abouts = (list: Statement[]) => list.map(({ about, kind }) => `${kind} ${about}`)
/** Mine, so many usual spreads of a mid laner from the opponent. More is better. */
const at = (measure: StrengthMeasure, distance: number): Partial<Measured> => {
  const swing = distance * STRENGTHS[measure].spread.MIDDLE!
  if (measure === 'cs10') return { cs10: 70 + swing, cs: 190 + swing }
  if (measure === 'csLater') return { cs: 190 + 20 * swing }
  if (measure === 'vision') return { vision: 30 + 30 * swing }
  if (measure === 'killShare') return { killShare: 0.5 + swing / 100 }
  if (measure === 'deaths') return { deaths: 5 - 3 * swing }
  // Only drakes, so many as are usual in the role and that much more or less.
  if (measure === 'objectives') return { voidMonsters: 0, barons: 0, teamEarly: 0, teamBarons: 0, teamDragons: 100, dragons: 100 * (USUAL_PART.MIDDLE!.dragons + swing) + LEVEL_GAP }
  if (measure === 'controlWards' || measure === 'wardsCleared' || measure === 'wardsPlaced') return { [measure]: LEVEL[measure]! + 3 * swing }
  return { [measure as 'laneWon']: LEVEL[measure as 'laneWon']! + swing }
}

/** So many games that swing by so much around -0.2. Of 40 that swing by 0.4 the uncertainty is 0.064, by 0.45 it is 0.072. */
const swinging = (n: number, by: number, measure: StrengthMeasure = 'cs10', side = -1) => games(n, (i) => at(measure, side * 0.2 + (i % 4 < 2 ? by : -by)))
const verdictOf = (list: LaneGame[], measure: StrengthMeasure) => compareWithOpponents(list, 'MIDDLE').find((row) => row.measure === measure)!.verdict

it('@spec STAT-046.S1 from 30 games on, and only when it is three times as large as its uncertainty', () => {
  expect(abouts(said(games(29, () => at('cs10', -0.5))))).toEqual([])
  expect(abouts(said(games(30, () => at('cs10', -0.5))))).toEqual(['weakness cs10'])
  // For the table both are weaknesses.
  for (const by of [0.45, 0.4]) expect(verdictOf(swinging(40, by, 'deaths'), 'deaths')).toBe('weakness')
  expect(abouts(said(swinging(40, 0.45, 'deaths')))).toEqual(['lowest deaths'])
  expect(abouts(said(swinging(40, 0.4, 'deaths')))).toEqual(['weakness deaths'])
})

it('@spec STAT-046.S1 has the numbers of the table', () => {
  const list = games(50, () => ({ vision: 24 }))
  expect(said(list)).toEqual([{ about: 'vision', kind: 'weakness', likely: false, measure: 'vision', games: 50, mine: 0.8, theirs: 1, alike: false, champions: null, lately: null }])
})

it('@spec STAT-046.S2 up to four weaknesses, of each group the strongest first, in the order of their worth', () => {
  const all = { ...at('laneWon', -0.5), ...at('earlyTakedowns', -0.4), ...at('csLater', -0.3), ...at('vision', -0.3), ...at('wardsCleared', -0.4) }
  // By worth: laneWon 5.8, earlyTakedowns 4.5, csLater 4.5, vision 1.9, wardsCleared 1.4. The early takedowns wait for the other groups.
  expect(abouts(said(games(60, () => all)))).toEqual(['weakness laneWon', 'weakness earlyTakedowns', 'weakness csLater', 'weakness vision'])
  // With a fourth group they are left out.
  expect(abouts(said(games(60, () => ({ ...all, ...at('deaths', -0.3) }))))).toEqual(['weakness laneWon', 'weakness csLater', 'weakness deaths', 'weakness vision'])
  // With only two groups the rest is filled up.
  expect(abouts(said(games(60, () => ({ ...at('laneWon', -0.5), ...at('earlyTakedowns', -0.4), ...at('vision', -0.3) }))))).toEqual(['weakness laneWon', 'weakness earlyTakedowns', 'weakness vision'])
})

it('@spec STAT-046.S2 one strength beside a weakness, else up to five, fewer deaths after all others', () => {
  const ahead = { ...at('laneWon', 0.5), ...at('earlyTakedowns', 0.5), ...at('vision', 0.5), ...at('controlWards', 0.5), ...at('killShare', 0.4), ...at('deaths', 0.9) }
  expect(abouts(said(games(60, () => ahead)))).toEqual(['lowest cs10', 'strength killShare', 'strength laneWon', 'strength earlyTakedowns', 'strength vision', 'strength controlWards'])
  const few = { ...at('vision', 0.5), ...at('deaths', 0.9), ...at('cs10', -0.5) }
  expect(abouts(said(games(60, () => few)))).toEqual(['weakness cs10', 'strength vision'])
  expect(abouts(said(games(60, () => ({ ...at('deaths', 0.9), ...at('cs10', -0.5) }))))).toEqual(['weakness cs10', 'strength deaths'])
})

it('@spec STAT-046.S3 STAT-040.S11 nothing about low kill participation, few own solo kills or many wards', () => {
  const list = games(60, () => ({ ...at('killShare', -0.6), soloKills: 0.94 }), () => ({ theirs: { ...LEVEL, soloKills: 3.3 } }))
  const verdicts = new Map(compareWithOpponents(list, 'MIDDLE').map(({ measure, verdict }) => [measure, verdict]))
  expect([verdicts.get('killShare'), verdicts.get('soloKills')]).toEqual(['weakness', 'weakness'])
  expect(abouts(said(list))).toEqual(['weakness soloBalance'])
  const warding = games(60, () => at('wardsPlaced', 0.6))
  expect(verdictOf(warding, 'wardsPlaced')).toBe('even')
  expect(said(warding).filter(({ measure }) => measure === 'wardsPlaced')).toEqual([])
  expect(abouts(said(games(60, () => at('wardsPlaced', -0.6))))).toEqual(['weakness wardsPlaced'])
})

it('@spec STAT-046.S4 the lane opponent who gets more solo kills, and nothing about being ahead', () => {
  const solo = (mine: number, theirs: number) => games(50, () => ({ soloKills: mine }), () => ({ theirs: { ...LEVEL, soloKills: theirs } }))
  const [first, ...others] = said(solo(1.62, 2.62))
  expect(others).toEqual([])
  expect(first).toMatchObject({ about: 'soloBalance', kind: 'weakness', measure: 'soloKills', games: 50, mine: 1.6, theirs: 2.6 })
  const claims = (list: LaneGame[], role?: Role) => abouts(said(list, role)).filter((each) => !each.startsWith('lowest'))
  expect(claims(solo(2.62, 1.62))).toEqual([])
  // The boss: "stick 40 with solo kills".
  expect(claims(solo(1.62, 2.62).slice(0, 39))).toEqual([])
  expect(claims(solo(1.62, 2.62).slice(0, 40))).toEqual(['weakness soloBalance'])
  // Neither a jungler nor a support has such a lane.
  expect(claims(solo(1, 3.2), 'JUNGLE')).toEqual([])
  expect(claims(solo(1, 3.2), 'UTILITY')).toEqual([])
})

it('@spec STAT-046.S5 in won and lost games alike, where that holds', () => {
  const alike = (list: LaneGame[]) => said(list).map(({ alike }) => alike)
  expect(alike(games(60, () => at('controlWards', -0.5)))).toEqual([true])
  // Only in the lost ones.
  expect(alike(games(60, (i) => at('controlWards', i % 2 === 0 ? -0.1 : -0.9)))).toEqual([false])
  // Fewer than eight won games.
  expect(alike(games(60, () => at('controlWards', -0.5), (i) => ({ win: i < 7 })))).toEqual([false])
  // Vision is partly the result of a game.
  expect(alike(games(60, () => at('vision', -0.5)))).toEqual([false])
})

it('@spec STAT-046.S6 names the champions when it is there on some and gone on others', () => {
  const on = (sylas: number) => games(80, (i) => at('cs10', i % 4 < 2 ? -0.8 : sylas), (i) => ({ champion: i % 4 < 2 ? AHRI : SYLAS }))
  expect(said(on(0))[0]!.champions).toEqual({ on: [AHRI], notOn: [SYLAS] })
  expect(said(on(-0.8))[0]!.champions).toBeNull()
})

it('@spec STAT-046.S7 more control wards in the last 30 games', () => {
  const list = (last: number) => games(90, (i) => ({ controlWards: i < 30 ? last : i % 4 < 2 ? 0.5 : 1 }))
  expect(said(list(1.5))[0]).toMatchObject({ about: 'controlWards', kind: 'weakness', lately: { last: 1.5, before: 0.8 } })
  expect(said(list(0.75))[0]!.lately).toBeNull()
  // Fewer lately is not said: that did not hold.
  expect(said(list(0))[0]!.lately).toBeNull()
  expect(said(list(1.5).slice(0, 59))[0]!.lately).toBeNull()
})

it('@spec STAT-046.S8 volatile or quiet lanes come last and are neither good nor bad', () => {
  const both = (each: number) => games(60, () => ({ soloKills: each, ...at('cs10', -0.5) }), () => ({ theirs: { ...LEVEL, soloKills: each } }))
  expect(abouts(said(both(3.5)))).toEqual(['weakness cs10', 'neutral volatile'])
  expect(said(both(3.5))[1]).toMatchObject({ mine: 7, theirs: 4.2, measure: 'soloKills' })
  expect(abouts(said(both(0.8)))).toEqual(['weakness cs10', 'neutral quiet'])
  expect(abouts(said(both(2.12)))).toEqual(['weakness cs10'])
  expect(abouts(said(both(3.5).slice(0, 39)))).toEqual(['weakness cs10'])
})

it('@spec STAT-046.S12 nothing that is clear enough, not even a lowest point', () => {
  expect(said([])).toEqual([])
  expect(said(games(29, () => ({})))).toEqual([])
  // Every measure that could be the lowest point is ahead, and too little of it for a sentence. Wards placed are never a strength.
  const measures = compareWithOpponents(games(40, () => ({})), 'MIDDLE').map(({ measure }) => measure)
  const all = (i: number) => Object.assign({}, ...measures.filter((each) => !['soloKills', 'cs10', 'csLater', 'objectives'].includes(each)).map((each) => at(each, 0.2 + (i % 4 < 2 ? 0.45 : -0.45)))) as Partial<Measured>
  const cs = (i: number) => ({ cs10: 70 + STRENGTHS.cs10.spread.MIDDLE! * (i % 4 < 2 ? 0.65 : -0.25), cs: 190 + STRENGTHS.cs10.spread.MIDDLE! * (i % 4 < 2 ? 0.65 : -0.25) + 20 * STRENGTHS.csLater.spread.MIDDLE! * (i % 4 < 2 ? 0.65 : -0.25) })
  const list = games(40, (i) => ({ ...all(i), ...cs(i), ...at('objectives', i % 4 < 2 ? 0.65 : -0.25) }))
  expect(new Set(compareWithOpponents(list, 'MIDDLE').flatMap(({ measure, verdict }) => (measure === 'soloKills' || measure === 'wardsPlaced' ? [] : [verdict])))).toEqual(new Set(['strength']))
  expect(said(list)).toEqual([])
})

it('@spec STAT-046.S13 a weakness that is only probable, from 40 games on and only of some measures', () => {
  const probably = (list: LaneGame[]) => said(list).map(({ about, kind, likely }) => [kind, about, likely])
  for (const measure of ['cs10', 'csLater', 'objectives', 'vision', 'wardsPlaced', 'controlWards', 'wardsCleared'] as const) {
    expect(probably(swinging(40, 0.45, measure)), measure).toEqual([['weakness', measure, true]])
    expect(probably(swinging(40, 0.4, measure)), measure).toEqual([['weakness', measure, false]])
  }
  // 36 games: 0.4 is 2.96 times as large as its uncertainty there, and a weakness in the table.
  expect(verdictOf(swinging(36, 0.4), 'cs10')).toBe('weakness')
  expect(probably(swinging(36, 0.4))).toEqual([['lowest', 'cs10', true]])
  // 40 games that swing by 0.52 are below 2.5 times.
  expect(probably(swinging(40, 0.52))).toEqual([['lowest', 'cs10', false]])
  for (const measure of ['laneWon', 'earlyTakedowns', 'deaths'] as const) expect(probably(swinging(40, 0.45, measure)), measure).toEqual([['lowest', measure, true]])
  // And no strength.
  expect(verdictOf(swinging(40, 0.45, 'cs10', 1), 'cs10')).toBe('strength')
  expect(probably(swinging(40, 0.45, 'cs10', 1)).filter(([kind]) => kind !== 'lowest')).toEqual([])
})

it('@spec STAT-046.S13 what is clear comes first and is never left out for what is only probable', () => {
  const swing = (i: number) => -0.2 + (i % 4 < 2 ? 0.45 : -0.45)
  const two = games(40, (i) => ({ ...at('cs10', swing(i)), ...at('controlWards', -0.5), ...at('killShare', 0.5) }))
  // CS is worth more, and the strength stands beside both.
  expect(said(two).map(({ kind, about, likely }) => [kind, about, likely])).toEqual([
    ['weakness', 'controlWards', false],
    ['weakness', 'cs10', true],
    ['strength', 'killShare', false],
  ])
  const four = { ...at('laneWon', -0.4), ...at('deaths', -0.3), ...at('controlWards', -0.5), ...at('wardsCleared', -0.5) }
  expect(said(games(40, (i) => ({ ...at('cs10', swing(i)), ...four }))).map(({ about, likely }) => [about, likely])).toEqual([['laneWon', false], ['deaths', false], ['wardsCleared', false], ['controlWards', false]])
})

it('@spec STAT-046.S14 the objectives, with the share of both, and nothing when the shares say the opposite', () => {
  // A drake in every second game, against two of three in all of them.
  const list = games(40, (i) => ({ dragons: i % 2, voidMonsters: 0, barons: 0, teamDragons: 3, teamEarly: 0, teamBarons: 0 }), () => ({ theirs: { ...LEVEL, dragons: 2, voidMonsters: 0, barons: 0, teamDragons: 3, teamEarly: 0, teamBarons: 0 } }))
  for (const role of ['MIDDLE', 'BOTTOM', 'UTILITY'] as const) expect(said(list, role)[0]).toMatchObject({ about: 'objectives', kind: 'weakness', likely: false, games: 40, mine: 17, theirs: 67 })
  for (const role of ['TOP', 'JUNGLE'] as const) expect(said(list, role).filter(({ about }) => about === 'objectives')).toEqual([])
  // At every Baron, which is usual, against one of five drakes: a larger share, and less than usual for its kind.
  const barons = games(40, () => ({ dragons: 0, voidMonsters: 1, barons: 1, teamDragons: 2, teamEarly: 0, teamBarons: 2 }), () => ({ theirs: { ...LEVEL, dragons: 1, voidMonsters: 0, barons: 0, teamDragons: 5, teamEarly: 0, teamBarons: 0 } }))
  expect(compareWithOpponents(barons, 'BOTTOM').find(({ measure }) => measure === 'objectives')).toMatchObject({ verdict: 'weakness', mine: 25, theirs: 20 })
  expect(said(barons, 'BOTTOM').filter(({ about }) => about === 'objectives')).toEqual([])
})

it('@spec STAT-046.S15 the lowest point when nothing is behind, and never as a weakness', () => {
  const lowest = (list: LaneGame[], role?: Role) => said(list, role)[0]
  const little = () => ({ ...at('cs10', -0.1), ...at('vision', -0.05), ...at('killShare', 0.5) })
  expect(lowest(games(29, little))).toBeUndefined()
  expect(said(games(30, little))).toEqual([
    { about: 'cs10', kind: 'lowest', likely: false, measure: 'cs10', games: 30, mine: 68.3, theirs: 70, alike: false, champions: null, lately: null },
    expect.objectContaining({ about: 'killShare', kind: 'strength' }),
  ])
  // By the usual spread, and not by what it is worth: 0.12 of 2.3 points against 0.1 of 12.1.
  expect(lowest(games(40, () => ({ ...at('cs10', -0.1), ...at('controlWards', -0.12) })))).toMatchObject({ about: 'controlWards' })
  // The own kill participation and solo kills are never it.
  const list = games(40, () => ({ ...at('killShare', -0.6), ...at('vision', -0.05) }))
  expect(verdictOf(list, 'killShare')).toBe('weakness')
  expect(lowest(list)).toMatchObject({ about: 'vision', kind: 'lowest', likely: false })
  // Above its middle it can still be the lowest.
  const ahead = { ...at('laneWon', 0.1), ...at('earlyTakedowns', 0.1), ...at('vision', 0.1), ...at('wardsPlaced', 0.1), ...at('controlWards', 0.1), ...at('wardsCleared', 0.1), ...at('deaths', 0.1) }
  expect(lowest(games(40, () => ahead), 'JUNGLE')).toMatchObject({ kind: 'lowest', about: 'cs10' })
  // With a probable weakness there is none.
  expect(said(swinging(40, 0.45)).filter(({ kind }) => kind === 'lowest')).toEqual([])
})

it('@spec STAT-046.S16 vision and deaths are two sentences', () => {
  const list = games(60, () => ({ ...at('vision', -0.5), ...at('deaths', -0.5) }))
  expect(abouts(said(list))).toEqual(['weakness deaths', 'weakness vision'])
})
