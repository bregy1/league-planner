// What the games of a role say in sentences. spec: STAT-046
import { expect, it } from 'vitest'
import type { Role } from '../../src/core/match'
import { statementsOf, type Statement } from '../../src/core/statements'
import { championsCompared, compareWithOpponents, STRENGTHS, type LaneGame, type Measured, type StrengthMeasure } from '../../src/core/strengths'

const [AHRI, SYLAS, ZED] = [{ id: 103, name: 'Ahri' }, { id: 517, name: 'Sylas' }, { id: 238, name: 'Zed' }]
/** The same for both, and as many solo kills as usual for two mid laners, so that nothing stands out. */
const LEVEL: Measured = { laneWon: 0, earlyTakedowns: 4, cs10: 70, soloKills: 2.12, cs: 190, vision: 30, controlWards: 2, wardsCleared: 3, deaths: 5, killShare: 0.5 }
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
  if (measure === 'controlWards' || measure === 'wardsCleared') return { [measure]: LEVEL[measure]! + 3 * swing }
  return { [measure as 'laneWon']: LEVEL[measure as 'laneWon']! + swing }
}

it('@spec STAT-046.S1 from 40 games on, and only when it is three times as large as its uncertainty', () => {
  expect(abouts(said(games(39, () => at('cs10', -0.5))))).toEqual([])
  expect(abouts(said(games(40, () => at('cs10', -0.5))))).toEqual(['weakness cs10'])
  // 40 games that swing by 0.45 or 0.4 around -0.2: the uncertainty is 0.072 or 0.064. For the table both are weaknesses.
  const swinging = (by: number) => games(40, (i) => at('cs10', -0.2 + (i % 4 < 2 ? by : -by)))
  for (const by of [0.45, 0.4]) expect(compareWithOpponents(swinging(by), 'MIDDLE').find(({ measure }) => measure === 'cs10')!.verdict).toBe('weakness')
  expect(abouts(said(swinging(0.45)))).toEqual([])
  expect(abouts(said(swinging(0.4)))).toEqual(['weakness cs10'])
})

it('@spec STAT-046.S1 has the numbers of the table', () => {
  const list = games(50, () => ({ vision: 24 }))
  expect(said(list)).toEqual([{ about: 'vision', kind: 'weakness', measure: 'vision', games: 50, mine: 0.8, theirs: 1, alike: false, champions: null, lately: null }])
})

it('@spec STAT-046.S2 up to three weaknesses, of each group the strongest first, in the order of their worth', () => {
  const all = { ...at('laneWon', -0.5), ...at('earlyTakedowns', -0.4), ...at('csLater', -0.3), ...at('vision', -0.3), ...at('wardsCleared', -0.4) }
  // By worth: laneWon 5.8, earlyTakedowns 4.5, csLater 4.5, vision 1.9, wardsCleared 1.4. The early takedowns wait for the other groups.
  expect(abouts(said(games(60, () => all)))).toEqual(['weakness laneWon', 'weakness csLater', 'weakness vision'])
  // With only two groups the rest is filled up.
  expect(abouts(said(games(60, () => ({ ...at('laneWon', -0.5), ...at('earlyTakedowns', -0.4), ...at('vision', -0.3) }))))).toEqual(['weakness laneWon', 'weakness earlyTakedowns', 'weakness vision'])
})

it('@spec STAT-046.S2 then strengths up to five sentences, fewer deaths after all others', () => {
  const ahead = { ...at('laneWon', 0.5), ...at('earlyTakedowns', 0.5), ...at('vision', 0.5), ...at('controlWards', 0.5), ...at('killShare', 0.4), ...at('deaths', 0.9) }
  expect(abouts(said(games(60, () => ahead)))).toEqual(['strength killShare', 'strength laneWon', 'strength earlyTakedowns', 'strength vision', 'strength controlWards'])
  const few = { ...at('vision', 0.5), ...at('deaths', 0.9), ...at('cs10', -0.5) }
  expect(abouts(said(games(60, () => few)))).toEqual(['weakness cs10', 'strength vision', 'strength deaths'])
})

it('@spec STAT-046.S3 nothing about low kill participation or few own solo kills', () => {
  const list = games(60, () => ({ ...at('killShare', -0.6), soloKills: 0.94 }), () => ({ theirs: { ...LEVEL, soloKills: 3.3 } }))
  const verdicts = new Map(compareWithOpponents(list, 'MIDDLE').map(({ measure, verdict }) => [measure, verdict]))
  expect([verdicts.get('killShare'), verdicts.get('soloKills')]).toEqual(['weakness', 'weakness'])
  expect(abouts(said(list))).toEqual(['weakness soloBalance'])
})

it('@spec STAT-046.S4 the lane opponent who gets more solo kills, and nothing about being ahead', () => {
  const solo = (mine: number, theirs: number) => games(50, () => ({ soloKills: mine }), () => ({ theirs: { ...LEVEL, soloKills: theirs } }))
  const [first, ...others] = said(solo(1.62, 2.62))
  expect(others).toEqual([])
  expect(first).toMatchObject({ about: 'soloBalance', kind: 'weakness', measure: 'soloKills', games: 50, mine: 1.6, theirs: 2.6 })
  expect(said(solo(2.62, 1.62))).toEqual([])
  // Neither a jungler nor a support has such a lane.
  expect(abouts(said(solo(1, 3.2), 'JUNGLE'))).toEqual([])
  expect(abouts(said(solo(1, 3.2), 'UTILITY'))).toEqual([])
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
})

it('@spec STAT-046.S12 nothing that is clear enough, and nothing at all', () => {
  expect(said(games(60, () => ({})))).toEqual([])
  expect(said([])).toEqual([])
})
