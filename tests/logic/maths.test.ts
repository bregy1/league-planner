import { describe, expect, it } from 'vitest'
import { AHEAD, ELSE, HALF_LIFE as GUESS_HALF_LIFE, INTO_NUMBERS, KNOWN, LIKELY, LISTED, MATCHUP_PULL, STRONG, WORTH_A_BAN } from '../../src/core/advice'
import { COUNTERED, ENOUGH as BLIND_ENOUGH, LIMITS, POOL, PROTECT_FROM, USUAL } from '../../src/core/blind'
import { BEHIND } from '../../src/core/blindPick'
import { MUCH, NEW_CHAMPION, ONE_TRICK, POINTS_PER_GAME, QUARTER, RANGE, WORTH } from '../../src/core/compare'
import { edgeOf, mergeEdges, PULL_OWN, PULL_PUBLIC, SHARE } from '../../src/core/counters'
import { EXAMPLES, FIXED, TOPICS, type Step, type Topic } from '../../src/core/maths'
import { estimateOf, HALF_LIFE, NEW_DEDUCTION, PULL, startOf } from '../../src/core/pool'
import { FEW_IN_ROLE } from '../../src/core/team'
import { ENOUGH, FEW, TIE } from '../../src/core/types'
import { TEXTS } from '../../src/ui/i18n'

const DAY = 24 * 60 * 60 * 1000
const steps = (topic: Topic) => new Map(EXAMPLES[topic]().steps.map((step): [string, Step] => [step.id, step]))
const out = (step: Step | undefined, at = 0) => Number(step!.out[at]!.v)
const texts = (files: Record<string, string>[]): Record<string, string> => Object.assign({}, ...files)

describe('@spec SET-018.S2 every step of an example comes from the functions of the app', () => {
  it('champion pool', () => {
    const found = steps('pool')
    const start = startOf(52, 30, out(found.get('strength')))
    expect(out(found.get('start'))).toBe(start)
    const { estimate, range } = estimateOf(out(found.get('weigh')), out(found.get('weigh'), 1), 52, 30, out(found.get('strength')))
    expect(out(found.get('estimate'))).toBe(estimate)
    expect([out(found.get('range')), out(found.get('range'), 1)]).toEqual(range)
    // 20 games now and 10 of 90 days ago, which count half.
    expect([out(found.get('weigh')), out(found.get('weigh'), 1)]).toEqual([15, 25])
  })

  it('counters: the parts add up to the total', () => {
    const found = EXAMPLES.counters().steps
    const sources = found.filter(({ id }) => id === 'source')
    expect(sources).toHaveLength(2)
    expect(sources[0]!.out[0]!.v).toBeCloseTo(edgeOf(4_000, 2_160, 1.000133, -1.000133), 3)
    const merged = steps('counters').get('merge')
    expect(out(merged, 1)).toBe(mergeEdges([{ games: 4_000, edge: out(sources[0]) }, { games: 2_500, edge: out(sources[1]) }]))
    const total = steps('counters').get('total')!
    const sum = Object.values(total.in).reduce((all, { v }) => all + Number(v), 0)
    expect(out(total)).toBeCloseTo(sum, 6)
  })

  it('blind picks', () => {
    const found = steps('blind')
    expect(out(found.get('spread'))).toBeCloseTo(Math.sqrt(out(found.get('seen')) - out(found.get('luck'))), 8)
    expect(out(found.get('pool'))).toBeCloseTo(1 - (1 - out(found.get('single'))) ** POOL, 8)
    const total = found.get('total')!
    expect(out(total)).toBeCloseTo(Object.values(total.in).reduce((all, { v }) => all + Number(v), 0), 6)
  })

  it('bans: the value is the share times both parts, and in the draft the chance times the lead', () => {
    const found = steps('bans')
    const value = found.get('value')!
    expect(out(value)).toBeCloseTo(Number(value.in.share!.v) * (Number(value.in.better!.v) + Number(value.in.harder!.v)), 0)
    expect(Number(found.get('better')!.out[0]!.v)).toBeGreaterThan(0)
    const draft = found.get('draft')!
    expect(out(draft)).toBeCloseTo(Number(draft.in.chance!.v) * Number(draft.in.ahead!.v), 8)
  })

  it('pick advice: a champion that is far enough ahead is named', () => {
    const found = steps('pick')
    const value = found.get('value')!
    expect(out(value)).toBeCloseTo(Object.values(value.in).reduce((all, { v }) => all + Number(v), 0), 8)
    expect(out(found.get('ahead'))).toBeCloseTo(out(value) - out(found.get('others')), 8)
    expect(out(found.get('ahead'))).toBeGreaterThanOrEqual(AHEAD)
    expect(found.get('call')!.out[0]!.v).toBe('Ahri')
  })

  it('the same every day', () => {
    for (const topic of TOPICS) expect(EXAMPLES[topic]()).toEqual(EXAMPLES[topic]())
  })
})

it('@spec SET-018.S5 the champions of the examples are real, the players and numbers are marked as invented in both languages', () => {
  expect(TOPICS.map((topic) => EXAMPLES[topic]().champion.name)).toEqual(['Ahri', 'Ahri', 'Ahri', 'Yasuo', 'Ahri'])
  expect(texts(TEXTS.en)['maths.invented']).toContain('invented')
  expect(texts(TEXTS.de)['maths.invented']).toContain('erfunden')
})

it('@spec SET-018.S4 the examples need nothing but the code of the app', () => {
  // No data file, no window and no request: this test has none of them.
  for (const topic of TOPICS) expect(EXAMPLES[topic]().steps.length).toBeGreaterThan(5)
})

it('@spec SET-019.S1 every fixed number is the one the app calculates with', () => {
  const found = (topic: Topic, id: string) => Object.values(FIXED[topic].find((each) => each.id === id)!.values).map(({ v }) => v)
  expect(found('pool', 'pull')).toEqual([PULL])
  expect(found('pool', 'age')).toEqual([HALF_LIFE / DAY])
  expect(found('pool', 'new')).toEqual([NEW_DEDUCTION.points, NEW_DEDUCTION.half])
  expect(found('pool', 'range')).toEqual([80])
  expect(found('counters', 'public')).toEqual([PULL_PUBLIC])
  expect(found('counters', 'own')).toEqual([PULL_OWN])
  expect(found('counters', 'listed')).toEqual([100 * SHARE])
  expect(found('counters', 'top')).toEqual([ENOUGH])
  expect(found('counters', 'tie')).toEqual([TIE])
  expect(found('blind', 'countered')).toEqual([-COUNTERED])
  expect(found('blind', 'seven')).toEqual([POOL])
  expect(found('blind', 'enough')).toEqual([BLIND_ENOUGH])
  expect(found('blind', 'usual')).toEqual([USUAL])
  expect(found('blind', 'words')).toEqual([LIMITS.blind, LIMITS.wait])
  expect(found('blind', 'behind')).toEqual([BEHIND])
  expect(found('bans', 'trick')).toEqual([ONE_TRICK.loses])
  expect(found('bans', 'ramps')).toEqual([...ONE_TRICK.share.map((each) => 100 * each), ...ONE_TRICK.gamesInRole, ...ONE_TRICK.otherGames])
  expect(found('bans', 'mastery')).toEqual([POINTS_PER_GAME])
  expect(found('bans', 'learn')).toEqual([NEW_CHAMPION, FEW])
  expect(found('bans', 'spread')).toEqual([RANGE.enough, RANGE.few, FEW_IN_ROLE])
  expect(found('bans', 'verdict')).toEqual([WORTH, 100 * QUARTER, 100 * MUCH])
  expect(found('bans', 'banList')).toEqual([LISTED.ban, WORTH_A_BAN])
  expect(found('bans', 'chance')).toEqual([GUESS_HALF_LIFE / DAY, ELSE])
  expect(found('bans', 'op')).toEqual([STRONG.winRate, STRONG.most, PULL_PUBLIC])
  expect(found('bans', 'protect')).toEqual([WORTH_A_BAN, PROTECT_FROM.JUNGLE, PROTECT_FROM.UTILITY])
  expect(PROTECT_FROM.BOTTOM).toBe(PROTECT_FROM.JUNGLE)
  expect(found('bans', 'comp')).toEqual([WORTH_A_BAN, INTO_NUMBERS, 100 * LIKELY])
  expect(found('pick', 'ahead')).toEqual([AHEAD])
  expect(found('pick', 'known')).toEqual([KNOWN.games, KNOWN.fewGames, KNOWN.mastery])
  expect(found('pick', 'matchups')).toEqual(Object.values(MATCHUP_PULL))
})

it('@spec SET-019.S2 SET-019.S3 a measured number says with how many matches and how sure, and how sure is a word in both languages', () => {
  for (const files of [TEXTS.en, TEXTS.de]) {
    const all = texts(files)
    for (const fixed of TOPICS.flatMap((topic) => FIXED[topic])) {
      expect(all[`maths.sure.${fixed.sure}`], fixed.id).toMatch(/\p{L}{4}/u)
      if (fixed.sure === 'measured') expect(all[`maths.n.${fixed.id}.note`], fixed.id).toMatch(/3[,’]8(83|23) [Mm]atches.*\d/)
    }
    // Never the dash that the app does not use, and no ß.
    expect(Object.entries(all).filter(([key, text]) => key.startsWith('maths.') && /ß|—/.test(text))).toEqual([])
  }
})
