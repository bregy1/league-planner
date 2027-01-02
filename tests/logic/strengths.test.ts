import { describe, expect, it } from 'vitest'
import { ROLES, type Kill, type Role } from '../../src/core/match'
import {
  acrossChampions,
  busiest,
  championsCompared,
  compareWithOpponents,
  deathsCompared,
  earlyDeaths,
  opponentsMet,
  sharedWeaknesses,
  STRENGTH_MEASURES,
  STRENGTHS,
  teamRowOf,
  workOnFirst,
  type DeathGame,
  type EarlyDeath,
  type LaneGame,
  type Measured,
  type StrengthMeasure,
} from '../../src/core/strengths'

const AHRI = { id: 103, name: 'Ahri' }
const VIKTOR = { id: 112, name: 'Viktor' }
const SYLAS = { id: 517, name: 'Sylas' }
const ZED = { id: 238, name: 'Zed' }

/** The same for both, so that nothing stands out. */
const LEVEL: Measured = { laneWon: 0, earlyTakedowns: 4, cs10: 70, soloKills: 2.14, cs: 190, vision: 30, controlWards: 2, wardsCleared: 3, deaths: 5, killShare: 0.5, dragons: 1, voidMonsters: 1, barons: 1, teamDragons: 2, teamEarly: 2, teamBarons: 1, wardsPlaced: 9 }
const game = (mine: Partial<Measured> = {}, more: Partial<LaneGame> = {}): LaneGame => ({
  ...{ win: true, seconds: 1_800, champion: AHRI, opponent: ZED, gold: 0, theirs: LEVEL },
  mine: { ...LEVEL, ...mine },
  ...more,
})
/** So many games, every second one won, each with what `of` says. */
const games = (n: number, of: (i: number) => Partial<Measured> = () => ({}), more: (i: number) => Partial<LaneGame> = () => ({})) =>
  Array.from({ length: n }, (_, i) => game(of(i), { win: i % 2 === 0, ...more(i) }))

/** CS at 10, so many usual spreads of a mid laner apart from the opponent. */
const cs10 = (distance: number): Partial<Measured> => {
  const lead = distance * STRENGTHS.cs10.spread.MIDDLE!
  return { cs10: 70 + lead, cs: 190 + lead }
}
const rowOf = (list: LaneGame[], measure: StrengthMeasure, role: Role = 'MIDDLE') => compareWithOpponents(list, role).find((row) => row.measure === measure)!

describe('the measures of a role', () => {
  it('@spec STAT-040.S1 twelve of them in five groups', () => {
    const rows = compareWithOpponents(games(40), 'MIDDLE')
    expect(rows.map(({ measure }) => [STRENGTHS[measure].group, measure])).toEqual([
      ['lane', 'laneWon'],
      ['lane', 'earlyTakedowns'],
      ['lane', 'cs10'],
      ['lane', 'soloKills'],
      ['later', 'csLater'],
      ['objectives', 'objectives'],
      ['vision', 'vision'],
      ['vision', 'wardsPlaced'],
      ['vision', 'controlWards'],
      ['vision', 'wardsCleared'],
      ['fights', 'deaths'],
      ['fights', 'killShare'],
    ])
  })

  it('@spec STAT-040.S2 STAT-047.S2 no CS for support, no solo kills for jungle and support, no objectives for top and jungle', () => {
    const left = (role: Role) => {
      const there = compareWithOpponents(games(40), role).map(({ measure }) => measure)
      return STRENGTH_MEASURES.filter((measure) => !there.includes(measure))
    }
    expect(Object.fromEntries(ROLES.map((role) => [role, left(role)]))).toEqual({
      ...{ TOP: ['objectives'], MIDDLE: [], BOTTOM: [] },
      JUNGLE: ['soloKills', 'objectives'],
      UTILITY: ['cs10', 'soloKills', 'csLater'],
    })
  })
})

describe('strength, weakness or even', () => {
  it('@spec STAT-040.S3 from 0.15 of the usual spread on', () => {
    expect(rowOf(games(20, () => cs10(0.15)), 'cs10').verdict).toBe('strength')
    expect(rowOf(games(20, () => cs10(-0.15)), 'cs10').verdict).toBe('weakness')
    expect(rowOf(games(20, () => cs10(-0.149)), 'cs10').verdict).toBe('even')
  })

  it('@spec STAT-040.S3 STAT-040.S4 only when it is 2.5 times as large as its uncertainty', () => {
    // 20 games that are 0.34 or 0.35 away from their average: the uncertainty is 0.078 or 0.0803.
    const swinging = (by: number) => games(20, (i) => cs10(-0.2 + (i % 4 < 2 ? by : -by)))
    expect(rowOf(swinging(0.34), 'cs10').verdict).toBe('weakness')
    expect(rowOf(swinging(0.35), 'cs10').verdict).toBe('even')
  })

  it('@spec STAT-040.S3 STAT-040.S4 only when it holds in won and lost games alike', () => {
    // Far ahead in 15 won games, and behind in 5 lost ones.
    const won = (lost: number) => games(20, (i) => cs10(i < 15 ? 0.4 : lost), (i) => ({ win: i < 15 }))
    expect(rowOf(won(-0.15), 'cs10').verdict).toBe('strength')
    expect(rowOf(won(-0.25), 'cs10').verdict).toBe('even')
    // With four lost games nobody knows how it is in lost ones.
    const four = games(24, () => cs10(0.4), (i) => ({ win: i >= 4 }))
    expect(rowOf(four, 'cs10').verdict).toBe('even')
    expect(rowOf(games(24, () => cs10(0.4), (i) => ({ win: i >= 5 })), 'cs10').verdict).toBe('strength')
  })

  it('@spec STAT-040.S5 fewer than 20 games with the measure: no verdict and no worth', () => {
    const known = (n: number) => games(25, (i) => ({ ...cs10(-0.5), ...(i >= n && { cs10: null }) }))
    expect(rowOf(known(19), 'cs10')).toMatchObject({ games: 19, verdict: 'few', worth: null, change: null })
    expect(rowOf(known(20), 'cs10')).toMatchObject({ games: 20, verdict: 'weakness', worth: -6.1 })
    expect(rowOf(known(19), 'deaths')).toMatchObject({ games: 25, verdict: 'even' })
    expect(rowOf([], 'cs10')).toMatchObject({ games: 0, mine: null, theirs: null, gap: null, distance: null, range: null, worth: null, verdict: 'few' })
  })

  it('@spec STAT-040.S3 STAT-040.S5 solo kills are judged from 40 games on, and the others beside them from 20', () => {
    const behind = (n: number) => games(n, () => ({ ...cs10(-0.5), soloKills: 1 }))
    for (const n of [20, 39]) {
      expect(rowOf(behind(n), 'soloKills')).toMatchObject({ games: n, mine: 1, verdict: 'few', worth: null, change: null })
      expect(rowOf(behind(n), 'cs10').verdict).toBe('weakness')
    }
    expect(rowOf(behind(40), 'soloKills')).toMatchObject({ games: 40, verdict: 'weakness', worth: -5.2 })
    // The number of games in which it is known counts.
    const known = games(45, (i) => ({ soloKills: i < 39 ? 1 : null }))
    expect(rowOf(known, 'soloKills')).toMatchObject({ games: 39, verdict: 'few' })
  })

  it('@spec STAT-040.S6 both averages, where the difference lies, its likely range and its worth', () => {
    const row = rowOf(games(100, (i) => cs10(-0.3 + (i % 4 < 2 ? 0.4 : -0.4))), 'cs10')
    // 0.3 of 16.56 are 5.0 minions.
    expect(row).toMatchObject({ games: 100, mine: 65, theirs: 70, gap: -5, against: 'opponents', verdict: 'weakness' })
    expect(row.distance).toBeCloseTo(-0.3, 6)
    // The uncertainty of 100 games that swing by 0.4 is 0.0402.
    expect(row.range![0]).toBeCloseTo(-0.3 - 2.5 * 0.0402, 3)
    expect(row.range![1]).toBeCloseTo(-0.3 + 2.5 * 0.0402, 3)
    // 0.3 of 12.1 points.
    expect(row.worth).toBe(-3.6)
  })

  it('@spec STAT-040.S6 the numbers are those of one game, whatever they are compared by', () => {
    const list = games(40, () => ({ laneWon: 1, controlWards: 4, wardsCleared: 6, killShare: 0.62, vision: 45 }), () => ({ seconds: 2_400 }))
    expect(rowOf(list, 'laneWon')).toMatchObject({ mine: 100, theirs: 0, gap: 100 })
    expect(rowOf(list, 'killShare')).toMatchObject({ mine: 62, theirs: 50, gap: 12 })
    expect(rowOf(list, 'vision')).toMatchObject({ mine: 1.13, theirs: 0.75, gap: 0.38 })
    expect(rowOf(list, 'controlWards')).toMatchObject({ mine: 4, theirs: 2, gap: 2 })
    // 2 more in 40 minutes are 0.5 more in 10 minutes, and 0.58 is the usual spread of that.
    expect(rowOf(list, 'controlWards').distance).toBeCloseTo(0.5 / 0.58, 6)
    expect(rowOf(list, 'wardsCleared').distance).toBeCloseTo(0.75 / 0.8, 6)
  })

  it('CS after 10 minutes needs a game that went on for a while', () => {
    const list = games(40, () => ({ cs: 250 }), (i) => ({ seconds: i < 10 ? 899 : 1_800 }))
    // 180 and 120 in 20 minutes.
    expect(rowOf(list, 'csLater')).toMatchObject({ games: 30, mine: 9, theirs: 6, gap: 3 })
  })

  it('@spec STAT-040.S9 solo kills are measured against what is usual in the role', () => {
    const list = games(40, () => ({ soloKills: 1 }), () => ({ theirs: { ...LEVEL, soloKills: 0 } }))
    expect(rowOf(list, 'soloKills')).toMatchObject({ mine: 1, theirs: 2.1, gap: -1.1, against: 'usual', verdict: 'weakness' })
    expect(rowOf(list, 'soloKills', 'BOTTOM')).toMatchObject({ mine: 1, theirs: 0.9, gap: 0.1, against: 'usual', verdict: 'even' })
  })

  it('@spec STAT-040.S7 fewer deaths are ahead', () => {
    expect(rowOf(games(40, () => ({ deaths: 4 })), 'deaths')).toMatchObject({ mine: 4, theirs: 5, gap: 1, verdict: 'strength' })
    const more = rowOf(games(40, () => ({ deaths: 7 })), 'deaths')
    expect(more).toMatchObject({ gap: -2, verdict: 'weakness' })
    expect(more.distance).toBeLessThan(0)
    // Of the 36 points only 15 count, because a loser dies more as well.
    expect(more.worth).toBe(Math.round(150 * (-2 / 3 / 1.51)) / 10)
  })

  it('a number that Riot does not send counts as no game, and never as 0', () => {
    const list = [...games(40, () => ({ killShare: null })), ...games(10, () => ({ killShare: 0.5 }))]
    expect(rowOf(list, 'killShare')).toMatchObject({ games: 10, mine: 50 })
    expect(rowOf(games(40, undefined, () => ({ theirs: { ...LEVEL, vision: null } })), 'vision').games).toBe(0)
  })
})

describe('the objectives of the own team', () => {
  /** Drakes, grubs and heralds, and Barons: in how many of how many the player had a part. */
  const part = ([dragons, teamDragons]: number[], [early, teamEarly]: number[], [barons, teamBarons]: number[]): Partial<Measured> =>
    ({ dragons, teamDragons, voidMonsters: early! + barons!, teamEarly, barons, teamBarons }) as Partial<Measured>
  const none = part([0, 0], [0, 0], [0, 0])
  const against = (mine: Partial<Measured>, theirs: Partial<Measured>, n = 40) => games(n, () => mine, () => ({ theirs: { ...LEVEL, ...theirs } }))

  it('@spec STAT-047.S1 STAT-047.S5 each kind against what is usual, and shown as the share of all of them', () => {
    const list = against(part([1, 3], [0, 4], [1, 1]), part([2, 2], [1, 1], [0, 1]))
    // Mid: 3 x 0.299 + 4 x 0.136 + 0.575 are usual of the eight, and 2 x 0.299 + 0.136 + 0.575 of the four.
    const [mine, theirs] = [(2 - 2.016) / 8, (3 - 1.309) / 4]
    const row = rowOf(list, 'objectives')
    expect(row).toMatchObject({ games: 40, mine: 25, theirs: 75, gap: -50, verdict: 'weakness' })
    expect(row.distance).toBeCloseTo((mine - theirs) / 0.369, 6)
    expect(row.worth).toBe(Math.round(41 * row.distance!) / 10)
    // In another role something else is usual.
    expect(rowOf(list, 'objectives', 'UTILITY').distance).toBeCloseTo(((2 - 2.957) / 8 - (3 - 1.942) / 4) / 0.405, 6)
  })

  it('@spec STAT-047.S1 the Barons of a winner are no strength', () => {
    const list = against(part([1, 2], [0, 0], [3, 3]), part([1, 2], [0, 0], [0, 0]))
    const row = rowOf(list, 'objectives', 'BOTTOM')
    expect(row).toMatchObject({ mine: 80, theirs: 50 })
    // Three at 0.842 each are only a little more than usual.
    expect(row.distance).toBeCloseTo(((4 - 0.92 - 2.526) / 5 - 0.04) / 0.344, 6)
  })

  it('@spec STAT-047.S5 games with many objectives weigh more in the share that is shown', () => {
    const list = games(40, (i) => (i % 4 < 2 ? part([0, 1], [0, 0], [0, 0]) : part([4, 4], [0, 4], [1, 1])), () => ({ theirs: { ...LEVEL, ...part([1, 2], [0, 0], [0, 0]) } }))
    // 5 of 10, and not the average of 0% and 56%.
    expect(rowOf(list, 'objectives')).toMatchObject({ mine: 50, theirs: 50 })
  })

  it('@spec STAT-047.S3 not known without one of the numbers, or when a team took nothing', () => {
    const all = part([1, 2], [1, 2], [0, 0])
    for (const name of ['dragons', 'voidMonsters', 'barons', 'teamDragons', 'teamEarly', 'teamBarons'] as const) {
      expect(rowOf(against({ ...all, [name]: null }, all), 'objectives'), name).toMatchObject({ games: 0, mine: null })
      expect(rowOf(against(all, { ...all, [name]: null }), 'objectives'), name).toMatchObject({ games: 0, mine: null })
    }
    expect(rowOf(against(all, none), 'objectives').games).toBe(0)
    expect(rowOf(against(none, all), 'objectives').games).toBe(0)
    expect(rowOf([...against(all, all, 5), ...against(none, all)], 'objectives')).toMatchObject({ games: 5, mine: 50 })
  })

  it('more takedowns than the team has kills, as Riot counts grubs, are not more than all', () => {
    expect(rowOf(against(part([1, 1], [6, 3], [0, 0]), part([1, 1], [0, 3], [0, 0])), 'objectives')).toMatchObject({ mine: 100, theirs: 25 })
  })

  it('@spec STAT-047.S6 wards placed are shown for a game and compared per 10 minutes', () => {
    const row = rowOf(games(40, () => ({ wardsPlaced: 6 }), () => ({ seconds: 2_400 })), 'wardsPlaced')
    expect(row).toMatchObject({ mine: 6, theirs: 9, gap: -3, verdict: 'weakness' })
    expect(row.distance).toBeCloseTo(-0.75 / 1.53, 6)
    for (const role of ROLES) expect(rowOf(games(40), 'wardsPlaced', role).verdict).toBe('even')
  })
})

describe('the last 30 games against those before', () => {
  /** The newest first: 30 games with the first distance, then the others, all swinging a little. */
  const turned = (last: number, before: number, n = 90) => games(n, (i) => ({ controlWards: LEVEL.controlWards! + 0.58 * ((i < 30 ? last : before) + (i % 6 < 3 ? 0.3 : -0.3)) }))

  it('@spec STAT-040.S8 control wards are better when they clearly are, and nothing else is said', () => {
    expect(rowOf(turned(-0.5, -1.5), 'controlWards').change).toEqual({ last: -0.3, before: -0.9 })
    expect(rowOf(turned(-1.5, -0.5), 'controlWards').change).toBeNull()
    expect(rowOf(turned(-1, -1.05), 'controlWards').change).toBeNull()
  })

  it('@spec STAT-040.S8 of other measures a change was too often gone in the next games, so there is none', () => {
    const row = rowOf(games(90, (i) => cs10((i < 30 ? -0.2 : -0.6) + (i % 6 < 3 ? 0.3 : -0.3))), 'cs10')
    expect(row).toMatchObject({ verdict: 'weakness', change: null })
  })

  it('@spec STAT-040.S8 only with 30 games before them, and only of a weakness', () => {
    expect(rowOf(turned(-0.5, -1.5, 59), 'controlWards').change).toBeNull()
    expect(rowOf(turned(-0.5, -1.5, 60), 'controlWards').change).not.toBeNull()
    expect(rowOf(turned(1.5, 0.5), 'controlWards').change).toBeNull()
  })
})

describe('work on this first', () => {
  const first = (list: LaneGame[], more: Partial<Parameters<typeof workOnFirst>[2]> = {}) =>
    workOnFirst(compareWithOpponents(list, 'MIDDLE'), list.length, { role: 'MIDDLE', all: null, roles: [], ...more })

  it('@spec STAT-041.S1 at most three weaknesses, by distance times points', () => {
    const list = games(40, () => ({
      // 0.25 x 12.1 = 3.0 points, and none after minute 10.
      ...cs10(-0.25),
      // 0.9 of a usual spread, and still only 2.1 points.
      controlWards: 2 - 0.9 * 0.58 * 3,
      // 1.0 x 6.3 = 6.3 points.
      vision: 30 - 0.34 * 30,
      // 0.3 x 15 = 4.5 points. With all 36 it would be the first one.
      deaths: 5 + 0.3 * 1.51 * 3,
    }))
    expect(first(list)).toEqual({ kind: 'weaknesses', measures: ['vision', 'deaths', 'cs10'] })
  })

  it('@spec STAT-041.S1 STAT-040.S5 solo kills are not among them below 40 games', () => {
    const behind = (n: number) => games(n, () => ({ ...cs10(-0.25), soloKills: 0 }))
    expect(first(behind(39))).toEqual({ kind: 'weaknesses', measures: ['cs10'] })
    expect(first(behind(40))).toEqual({ kind: 'weaknesses', measures: ['soloKills', 'cs10'] })
    // And the lowest one is one of those with enough games.
    expect(first(games(39, () => ({ ...cs10(-0.1), soloKills: 0 })))).toEqual({ kind: 'none', lowest: 'cs10' })
  })

  it('@spec STAT-041.S3 without a weakness it names the lowest measure that is within luck', () => {
    const list = games(40, () => ({ ...cs10(-0.1), killShare: 0.51, vision: 60 }))
    expect(first(list)).toEqual({ kind: 'none', lowest: 'cs10' })
    // By the usual spread, whatever it is worth: 0.12 of it, against 0.1.
    expect(first(games(40, () => ({ ...cs10(-0.1), controlWards: 2 - 0.12 * 0.58 * 3 })))).toEqual({ kind: 'none', lowest: 'controlWards' })
    // Neither own solo kills nor kill participation.
    expect(first(games(40, () => ({ ...cs10(-0.05), soloKills: 2, killShare: 0.49 })))).toEqual({ kind: 'none', lowest: 'cs10' })
  })

  it('@spec STAT-041.S4 too few games: how many are missing, and what has enough', () => {
    const roles = [
      { role: 'TOP' as const, games: 24 },
      { role: 'JUNGLE' as const, games: 60 },
      { role: 'MIDDLE' as const, games: 11 },
      { role: 'UTILITY' as const, games: 19 },
    ]
    expect(first(games(11, () => cs10(-1)), { all: 212, roles })).toEqual({ kind: 'few', missing: 9, all: 212, role: { role: 'JUNGLE', games: 60 } })
    expect(first(games(11), { all: 19, roles: roles.slice(2) })).toEqual({ kind: 'few', missing: 9, all: null, role: null })
    expect(first(games(11), { all: 20, roles: [{ role: 'TOP', games: 20 }] })).toMatchObject({ all: 20, role: { role: 'TOP', games: 20 } })
    expect(first(games(19))).toMatchObject({ kind: 'few', missing: 1 })
    expect(first(games(20)).kind).toBe('none')
  })
})

describe('what you struggle against', () => {
  /** So many games against one champion, the first of them won. */
  const against = (opponent: LaneGame['opponent'], n: number, wins: number, gold: number | null) =>
    Array.from({ length: n }, (_, i) => game({}, { opponent, win: i < wins, gold }))
  const LUX = { id: 99, name: 'Lux' }
  const YASUO = { id: 157, name: 'Yasuo' }

  it('@spec STAT-042.S1 STAT-042.S2 by record and gold lead together, few games pulled to the average', () => {
    const list = [
      ...against(ZED, 20, 5, -300),
      ...against(SYLAS, 5, 0, -300),
      ...against(LUX, 20, 15, 300),
      ...against(YASUO, 5, 5, 300),
      ...against(VIKTOR, 10, 5, 0),
      // Met four times only.
      ...against(AHRI, 4, 2, -5_000),
    ]
    const { winRate, met, worst, best } = opponentsMet(list.map((each) => (each.opponent === AHRI ? { ...each, gold: 0 } : each)))
    expect({ winRate, met }).toEqual({ winRate: 50, met: 5 })
    // 5 of 20 are 25%. With ten average games more it is 10 of 30.
    expect(worst).toEqual([
      { champion: ZED, wins: 5, losses: 15, points: -17, gold: -200 },
      { champion: SYLAS, wins: 0, losses: 5, points: -17, gold: -100 },
    ])
    expect(best).toEqual([
      { champion: LUX, wins: 15, losses: 5, points: 17, gold: 200 },
      { champion: YASUO, wins: 5, losses: 0, points: 17, gold: 100 },
    ])
  })

  it('@spec STAT-042.S1 the three best ones, and who is better in one and worse in the other is in no list', () => {
    const list = [10, 11, 12, 13].flatMap((id, i) => against({ id, name: `Best ${id}` }, 10, 9, 100 * i))
    const { worst, best } = opponentsMet([...list, ...against(VIKTOR, 40, 20, 150), ...against(ZED, 5, 2, 9_000)])
    expect(best.map(({ champion }) => champion.id)).toEqual([13, 12, 11])
    expect(worst.map(({ champion }) => champion)).toEqual([VIKTOR])
  })

  it('without gold at 15 minutes only the record counts', () => {
    const { worst, best } = opponentsMet([...against(ZED, 10, 2, null), ...against(LUX, 10, 8, null)])
    expect(worst).toEqual([{ champion: ZED, wins: 2, losses: 8, points: -15, gold: null }])
    expect(best).toMatchObject([{ champion: LUX, gold: null }])
  })

  it('@spec STAT-042.S4 nobody met five times', () => {
    expect(opponentsMet([...against(ZED, 4, 0, 0), ...against(LUX, 4, 4, 0)])).toEqual({ winRate: 50, met: 0, worst: [], best: [] })
    expect(opponentsMet([])).toEqual({ winRate: null, met: 0, worst: [], best: [] })
  })
})

describe('your champions compared', () => {
  it('@spec STAT-043.S1 STAT-043.S2 every champion of the role, with its own verdict from 20 games on', () => {
    const on = (champion: LaneGame['champion'], n: number, distance: number) => games(n, () => cs10(distance), () => ({ champion }))
    const rows = championsCompared([...on(SYLAS, 21, 0.05), ...on({ id: 99, name: 'Lux' }, 1, -0.9), ...on(AHRI, 60, -0.4), ...on(ZED, 19, -0.9), ...on(VIKTOR, 20, -0.3)], 'MIDDLE')
    expect(rows.map(({ champion, games, measures }) => [champion.name, games, measures.find(({ measure }) => measure === 'cs10')!.verdict])).toEqual([
      ['Ahri', 60, 'weakness'],
      ['Sylas', 21, 'even'],
      ['Viktor', 20, 'weakness'],
      ['Zed', 19, 'few'],
      ['Lux', 1, 'few'],
    ])
    expect(rows.slice(3).flatMap(({ measures }) => measures).every(({ verdict, worth }) => verdict === 'few' && worth === null)).toBe(true)
  })

  it('@spec STAT-043.S8 solo kills on a champion only from 40 games on, and the other measures from 20', () => {
    const on = (champion: LaneGame['champion'], n: number) => games(n, () => ({ ...cs10(-0.4), soloKills: 1 }), () => ({ champion }))
    const list = [...on(AHRI, 40), ...on(VIKTOR, 39), ...on(SYLAS, 20)]
    const rows = championsCompared(list, 'MIDDLE')
    const verdicts = (of: StrengthMeasure) => rows.map(({ measures }) => measures.find(({ measure }) => measure === of)!.verdict)
    expect(verdicts('soloKills')).toEqual(['weakness', 'few', 'few'])
    expect(verdicts('cs10')).toEqual(['weakness', 'weakness', 'weakness'])
    expect(acrossChampions(rowOf(list, 'soloKills'), rows)).toEqual({ kind: 'known', on: [AHRI], notOn: [], open: [] })
    expect(acrossChampions(rowOf(list, 'soloKills'), rows.slice(1)).kind).toBe('none')
  })

  it('@spec STAT-043.S1 whether it is there on each champion, or comes from a few of them', () => {
    const across = (...of: [LaneGame['champion'], number, number][]) => {
      const list = of.flatMap(([champion, n, distance]) => games(n, () => cs10(distance), () => ({ champion })))
      const { kind, ...found } = acrossChampions(rowOf(list, 'cs10'), championsCompared(list, 'MIDDLE'))
      return [kind, ...[found.on, found.notOn, found.open].map((champions) => champions.map(({ name }) => name).join())]
    }
    expect(across([AHRI, 60, -0.4], [VIKTOR, 20, -0.3], [SYLAS, 21, 0.05], [ZED, 19, -0.9])).toEqual(['known', 'Ahri,Viktor', 'Sylas', ''])
    expect(across([AHRI, 60, 0.4], [SYLAS, 21, 0.05])).toEqual(['known', 'Ahri', 'Sylas', ''])
    expect(across([AHRI, 60, 0.1], [SYLAS, 21, 0.05])).toEqual(['even', '', '', ''])
    expect(across([ZED, 19, -0.9], [SYLAS, 11, -0.9])).toEqual(['none', '', '', ''])
    // Far enough away on this champion, but not yet for sure.
    const swinging = games(40, (i) => cs10(i % 4 < 2 ? -2.4 : 2), () => ({ champion: SYLAS }))
    const list = [...games(200, () => cs10(-0.4)), ...swinging]
    expect(acrossChampions(rowOf(list, 'cs10'), championsCompared(list, 'MIDDLE'))).toMatchObject({ on: [AHRI], notOn: [], open: [SYLAS] })
  })
})

describe('ganked and solo killed', () => {
  /** Riot's numbers: 1 to 5 blue, 6 to 10 red, each from top to support. */
  const players = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, side: i < 5 ? 100 : 200, role: ROLES[i % 5]! }))
  const kill = (victim: number, killer: number | null, helpers: number[] = [], more: Partial<Kill> = {}): Kill => ({ at: 300_000, x: 5_000, y: 5_000, killer, victim, helpers, ...more })
  const kindsOf = (...kills: Kill[]) => earlyDeaths(kills, players)!.map(({ number, kind }) => [number, kind])

  it('@spec STAT-044.S1 ganked with the enemy jungler, solo killed by one other enemy alone', () => {
    expect(kindsOf(kill(3, 7))).toEqual([[3, 'ganked']])
    expect(kindsOf(kill(3, 8, [7]))).toEqual([[3, 'ganked']])
    // By a tower, and the jungler had a part in it.
    expect(kindsOf(kill(3, null, [7]))).toEqual([[3, 'ganked']])
    expect(kindsOf(kill(3, 8))).toEqual([[3, 'solo']])
    // By two others, by minions, and after 15 minutes.
    expect(kindsOf(kill(3, 8, [10]), kill(3, null), kill(3, 7, [], { at: 900_000 }))).toEqual([])
    expect(kindsOf(kill(3, 8, [], { at: 899_999 }))).toEqual([[3, 'solo']])
    // For the other side it is the blue jungler.
    expect(kindsOf(kill(8, 2), kill(8, 3))).toEqual([
      [8, 'ganked'],
      [8, 'solo'],
    ])
  })

  it('@spec STAT-044.S2 a jungler is solo killed by anyone, and not ganked', () => {
    expect(kindsOf(kill(2, 7), kill(2, 8), kill(2, 8, [7]))).toEqual([
      [2, 'solo'],
      [2, 'solo'],
    ])
    const deaths: EarlyDeath[] = [{ number: 2, kind: 'solo', at: 300_000, x: 0, y: 0 }]
    expect(deathsCompared([{ win: true, side: 100, mine: deaths, theirs: [] }], 'JUNGLE').kinds.map(({ kind }) => kind)).toEqual(['solo'])
  })

  it('without one jungler on each side nobody knows who ganked', () => {
    expect(earlyDeaths([kill(3, 8)], players.map((player) => (player.number === 7 ? { ...player, role: null } : player)))).toBeNull()
    expect(earlyDeaths([kill(3, 8)], players.map((player) => (player.number === 8 ? { ...player, role: 'JUNGLE' as const } : player)))).toBeNull()
  })

  const death = (kind: EarlyDeath['kind'], minute: number, x: number, y: number): EarlyDeath => ({ number: 3, kind, at: minute * 60_000 + 30_000, x, y })

  it('@spec STAT-044.S3 deaths in a game, by minute, by half and on the map', () => {
    const list: DeathGame[] = [
      // For the blue side the enemy half is at the top right.
      { win: true, side: 100, mine: [death('ganked', 4, 12_000, 12_000), death('solo', 0, 3_000, 3_000)], theirs: [death('ganked', 5, 0, 0)] },
      // For the red side at the bottom left. This is on the top lane, and stays there.
      { win: false, side: 200, mine: [death('ganked', 14, 1_487, 11_984)], theirs: [] },
      { win: false, side: 200, mine: [], theirs: [] },
    ]
    const { kinds, places } = deathsCompared(list, 'MIDDLE')
    const [ganked, solo] = kinds
    expect(ganked).toMatchObject({ kind: 'ganked', deaths: 2, mine: 0.67, theirs: 0.33, enemyHalf: 100 })
    expect(ganked!.minutes).toEqual([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1])
    // Before the first minute is over it counts as the first one.
    expect(solo).toMatchObject({ kind: 'solo', deaths: 1, mine: 0.33, theirs: 0, enemyHalf: 0 })
    expect(solo!.minutes[0]).toBe(1)
    expect(places).toEqual([
      { kind: 'ganked', x: 0.807, y: 0.801 },
      { kind: 'solo', x: 0.202, y: 0.2 },
      { kind: 'ganked', x: 0.2, y: 0.9 },
    ])
  })

  it('@spec STAT-044.S3 the three minutes with the most deaths', () => {
    const minutes = (of: Record<number, number>) => Array.from({ length: 14 }, (_, i) => of[i + 1] ?? 0)
    expect(busiest(minutes({ 3: 2, 6: 3, 8: 3, 12: 5 }))).toEqual([6, 8])
    expect(busiest(minutes({ 14: 1 }))).toEqual([12, 14])
    // Of several with equally many, the one around the minute with the most deaths.
    expect(busiest(minutes({ 7: 4 }))).toEqual([6, 8])
    expect(busiest(minutes({ 5: 2, 6: 2, 7: 1, 11: 1, 12: 3, 13: 1 }))).toEqual([11, 13])
    expect(busiest(minutes({}))).toBeNull()
  })

  it('@spec STAT-044.S3 only the newest 100 games are on the map', () => {
    const list = Array.from({ length: 120 }, (): DeathGame => ({ win: true, side: 100, mine: [death('solo', 3, 0, 0)], theirs: [] }))
    const { kinds, places, placesOf } = deathsCompared(list, 'TOP')
    expect(places).toHaveLength(100)
    expect(placesOf).toBe(100)
    expect(kinds[1]!.deaths).toBe(120)
    expect(deathsCompared([], 'TOP')).toEqual({ kinds: [], places: [], placesOf: 0 })
  })

  it('@spec STAT-044.S4 more or fewer than the opponents only from 40 games on and when it holds', () => {
    /** Ganked in the first `share` of ten games, and the opponent in the first `theirs`. */
    const list = (n: number, share: number, theirs: number) =>
      Array.from({ length: n }, (_, i): DeathGame => {
        const now = Math.floor(i / 2) % 10
        return { win: i % 2 === 0, side: 100, mine: now < share ? [death('ganked', 5, 0, 0)] : [], theirs: now < theirs ? [death('ganked', 5, 0, 0)] : [] }
      })
    const word = (...input: Parameters<typeof list>) => deathsCompared(list(...input), 'MIDDLE').kinds.map(({ verdict }) => verdict)
    expect(word(40, 8, 3)).toEqual(['more', 'even'])
    expect(word(40, 3, 8)).toEqual(['fewer', 'even'])
    expect(word(40, 5, 4)).toEqual(['even', 'even'])
    expect(word(39, 8, 3)).toEqual(['few', 'few'])
  })
})

describe('the whole team', () => {
  const row = (role: Role, name: string, list: LaneGame[]) => teamRowOf(role, { id: name, name }, list)
  const blind = () => ({ vision: 15 })

  it('@spec SCOUT-050.S1 SCOUT-050.S3 SCOUT-050.S4 a row for a role', () => {
    const support = row('UTILITY', 'Tuck', games(50, () => ({ vision: 3, controlWards: 0 })))
    expect(support).toMatchObject({ role: 'UTILITY', player: { name: 'Tuck' }, games: 50, missing: 0, first: 'vision' })
    expect(support.measures).toHaveLength(12)
    expect(STRENGTH_MEASURES.filter((_, i) => support.measures[i] === null)).toEqual(['cs10', 'soloKills', 'csLater'])

    const few = row('BOTTOM', 'Quillon', games(8, blind))
    expect(few).toMatchObject({ games: 8, missing: 12, first: null })
    expect(few.measures.every((each) => each!.verdict === 'few')).toBe(true)
    expect(teamRowOf('TOP', null, [])).toMatchObject({ player: null, games: 0, missing: 20, waiting: 0, first: null })
  })

  it('@spec SCOUT-050.S2 what more than one of them is behind in', () => {
    const rows = [
      row('TOP', 'Nightjar', games(40, () => ({ ...blind(), killShare: 0.2, deaths: 9 }))),
      row('JUNGLE', 'Pico', games(40, () => ({ killShare: 0.2, controlWards: 0 }))),
      row('MIDDLE', 'Halfmoon', games(20, blind)),
      // Too few games say nothing.
      row('BOTTOM', 'Quillon', games(19, blind)),
      row('UTILITY', 'Tuck', games(40, () => ({ vision: 3 }))),
    ]
    expect(sharedWeaknesses(rows)).toEqual([
      { measure: 'vision', players: ['Nightjar', 'Halfmoon', 'Tuck'] },
      { measure: 'killShare', players: ['Nightjar', 'Pico'] },
    ])
  })
})
