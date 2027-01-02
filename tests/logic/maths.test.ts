import { describe, expect, it } from 'vitest'
import { USUAL as GAME_USUAL } from '../../src/core/game'
import { AHEAD, ELSE, HALF_LIFE as GUESS_HALF_LIFE, INTO_NUMBERS, KNOWN, LIKELY, LISTED, MATCHUP_PULL, PAIR_PART, STRONG, WORTH_A_BAN } from '../../src/core/advice'
import { COUNTERED, ENOUGH as BLIND_ENOUGH, LIMITS, POOL, PROTECT_FROM, USUAL } from '../../src/core/blind'
import { BEHIND } from '../../src/core/blindPick'
import { MUCH, NEW_CHAMPION, ONE_TRICK, POINTS_PER_GAME, QUARTER, RANGE, WORTH } from '../../src/core/compare'
import { edgeOf, mergeEdges, PULL_OWN, PULL_PUBLIC, SHARE } from '../../src/core/counters'
import { CALL, chancesOf, ENOUGH as LANE_ENOUGH, PULL as LANE_PULL, SHOVES, VOLATILE } from '../../src/core/laning'
import { ANSWER, COUNTS_FROM, DAMAGE_PLAYED, DAMAGE_WORTH, EVEN, LOOKED_UP, TYPICAL, WEAK } from '../../src/core/gaps'
import { KITS, KIT_NAMES } from '../../src/core/kits'
import { sourceLabels } from '../../src/core/labels'
import { leadIn } from '../../src/core/lanesOfGame'
import { FEW_LANES, OWN_WEIGHT } from '../../src/core/laneCounters'
import { EXAMPLES, FIXED, GAP_LABELS, TOPICS, type Step, type Topic } from '../../src/core/maths'
import { UNKNOWNS } from '../../src/ui/maths/Topic'
import { estimateOf, HALF_LIFE, NEW_DEDUCTION, PULL, startOf } from '../../src/core/pool'
import { FEW_IN_ROLE } from '../../src/core/team'
import { ENOUGH, FEW, TIE } from '../../src/core/types'
import { CAN_CARRY, DRAKES, FIRST_DRAKE, LANES_WON } from '../../src/core/winCondition'
import { AGAINST, gamesFor, LATELY, MOST_POINTS, rounded, STRENGTH_RULE, STRENGTHS } from '../../src/core/strengths'
import { STATEMENT_RULE } from '../../src/core/statements'
import { DUO_ALONE, FEW_PAIR, LABEL_PAIRS, LABEL_PULL, SURE, SYNERGY_HALF } from '../../src/core/synergy'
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

  it('@spec SET-018.S2 CNTR-019.S2 counters: the lead of the tab "Lane" is the mean of both, weighted', () => {
    const found = steps('counters').get('lane')!
    const [all, mine, own] = [found.in.all!, found.in.mine!, found.in.own!].map(({ v }) => Number(v))
    expect(out(found)).toBeCloseTo((OWN_WEIGHT * all! + own! * mine!) / (OWN_WEIGHT + own!), 8)
  })

  it('blind picks', () => {
    const found = steps('blind')
    expect(out(found.get('spread'))).toBeCloseTo(Math.sqrt(out(found.get('seen')) - out(found.get('luck'))), 8)
    expect(out(found.get('pool'))).toBeCloseTo(1 - (1 - out(found.get('single'))) ** POOL, 8)
    const total = found.get('total')!
    expect(out(total)).toBeCloseTo(Object.values(total.in).reduce((all, { v }) => all + Number(v), 0), 6)
  })

  it('@spec SET-018.S2 POOL-014.S2 POOL-015.S1 gaps: from one answer to the points of two suggestions', () => {
    const found = steps('gaps')
    const given = (id: string, key: string) => Number(found.get(id)!.in[key]!.v)
    // Only together they are enough.
    expect(given('answer', 'matchup')).toBeLessThan(ANSWER)
    expect(out(found.get('answer'))).toBeCloseTo(given('answer', 'matchup') + given('answer', 'own'), 8)
    expect(out(found.get('answer'))).toBeGreaterThanOrEqual(ANSWER)
    expect(out(found.get('expect'))).toBeGreaterThanOrEqual(EVEN)
    expect(given('typical', 'pairs')).toBe(TYPICAL.pairs)
    expect(given('typical', 'share') / given('typical', 'lane')).toBeGreaterThanOrEqual(TYPICAL.times)
    expect(given('damage', 'share')).toBeGreaterThanOrEqual(DAMAGE_PLAYED)
    expect(out(found.get('first'))).toBeCloseTo(given('first', 'share') + given('first', 'damage') + given('first', 'labels'), 8)
    expect(out(found.get('next'))).toBeCloseTo(given('next', 'share') + given('next', 'labels'), 8)
    expect(out(found.get('open'))).toBeCloseTo(given('first', 'share') + given('next', 'share'), 8)
    // The labels of the example are those of the app.
    for (const [name, labels] of Object.entries(GAP_LABELS)) {
      const kit = KITS.find(({ championId }) => KIT_NAMES.get(championId) === name)
      expect(sourceLabels(kit), name).toEqual(expect.arrayContaining([...labels]))
    }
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

  it('@spec SET-018.S6 lanes: from the stored games of two champions to the call, and what a clear lane is worth', () => {
    const found = EXAMPLES.lanes().steps
    const values = found.filter(({ id }) => id === 'value')
    expect(values.map((step) => step.in.champion!.v)).toEqual(['Darius', 'Kayle'])
    // Nobody is ahead in the average of a role, so the pull is towards 0.
    for (const step of values) expect(out(step, 1)).toBeCloseTo((100 * (Number(step.in.won!.v) - Number(step.in.lost!.v))) / (Number(step.in.games!.v) + LANE_PULL.won), 8)
    const lanes = steps('lanes')
    expect(out(lanes.get('difference'))).toBeCloseTo(out(values[0], 1) - out(values[1], 1), 8)
    const both = chancesOf(out(lanes.get('difference')) / 100, out(lanes.get('often')))
    expect([out(lanes.get('split')), out(lanes.get('split'), 1)]).toEqual([both.us / 100, both.them / 100])
    expect(both.us - both.them).toBeGreaterThanOrEqual(CALL.hard)
    expect(lanes.get('call')!.out[0]!.v).toBe('call.hard-winning')
    expect(lanes.get('prio')!.out[0]!.v).toBe('shoves.us')
    expect(lanes.get('label')!.out[0]!.v).toBe('outscales.them')
    expect(out(lanes.get('worth'))).toBe(LANES_WON[0])
  })

  it('@spec SET-018.S7 synergies: one pair from its games to "together", and into another pair', () => {
    const found = steps('synergies')
    const [labels, share, seen] = [out(found.get('labels')), out(found.get('share')), out(found.get('seen'))]
    expect(seen).toBeCloseTo(Number(found.get('seen')!.in.won!.v) - out(found.get('expected')), 8)
    expect(share).toBe(3_000 / (3_000 + SYNERGY_HALF))
    expect(labels).toBeGreaterThan(0)
    expect(out(found.get('together'))).toBeCloseTo(labels + share * (seen - labels), 8)
    expect(found.get('sure')!.out[0]!.v).toBe('solid')
    expect(out(found.get('draft'))).toBe(PAIR_PART)
    const four = found.get('answer')!
    expect(out(four)).toBeCloseTo(['a', 'b', 'c', 'd'].reduce((sum, key) => sum + Number(four.in[key]!.v), 0) / 2, 8)
    const total = found.get('total')!
    expect(out(total)).toBeCloseTo(Number(total.in.answer!.v) + Number(total.in.together!.v), 8)
  })

  it('strengths: one measure from a single game to what it is worth, and one opponent', () => {
    const found = steps('strengths')
    const given = (id: string, key: string) => Number(found.get(id)!.in[key]!.v)
    const swing = STRENGTHS.cs10.spread.MIDDLE!
    expect(out(found.get('game'))).toBeCloseTo((given('game', 'mine') - given('game', 'theirs')) / swing, 8)
    const distance = out(found.get('average'))
    // The averages are shown with one digit.
    expect(Math.abs(distance * swing - (given('average', 'mine') - given('average', 'theirs')))).toBeLessThan(0.11)
    expect(given('average', 'games')).toBeGreaterThan(STRENGTH_RULE.games)
    const [from, to] = [out(found.get('range')), out(found.get('range'), 1)]
    expect((from + to) / 2).toBeCloseTo(distance, 8)
    expect(to).toBeLessThan(0)
    // Behind in won games and in lost ones.
    expect((out(found.get('level')) + out(found.get('level'), 1)) / 2).toBeLessThanOrEqual(-STRENGTH_RULE.level)
    expect(found.get('verdict')!.out[0]!.v).toBe('weakness')
    expect(out(found.get('worth'))).toBe(rounded(distance * STRENGTHS.cs10.points, 1))
    expect(given('first', 'cs')).toBeLessThan(given('first', 'vision'))
    expect(given('first', 'vision')).toBeLessThan(0)
    expect(found.get('first')!.out[0]!.v).toBe('cs10')
    const [wins, losses] = [given('against', 'wins'), given('against', 'losses')]
    expect(wins + losses).toBeGreaterThanOrEqual(AGAINST.games)
    expect(out(found.get('against'))).toBeLessThan(0)
  })

  it('@spec SET-018.S9 one game: its forms, and what is usual', () => {
    const found = steps('game')
    const given = (id: string, key: string) => Number(found.get(id)!.in[key]!.v)
    expect(out(found.get('minute'))).toBeCloseTo(given('minute', 'gold') / given('minute', 'minutes'), 8)
    expect(out(found.get('lead'))).toBe(given('lead', 'ours') - given('lead', 'theirs'))
    expect(out(found.get('share'))).toBeCloseTo(given('share', 'gold') / given('share', 'team'), 8)
    expect(out(found.get('kp'))).toBeCloseTo((given('kp', 'kills') + given('kp', 'assists')) / given('kp', 'team'), 8)
    expect(out(found.get('perGold'))).toBeCloseTo(given('perGold', 'damage') / given('perGold', 'gold'), 8)
    expect(given('usual', 'games')).toBeGreaterThanOrEqual(GAME_USUAL.from)
    expect(out(found.get('usual'))).toBeGreaterThan(given('usual', 'low'))
    expect(out(found.get('usual'))).toBeLessThan(given('usual', 'high'))
    expect(out(found.get('difference'))).toBe(given('difference', 'gold') - Math.round(out(found.get('usual'))))
  })

  it('the same every day', () => {
    for (const topic of TOPICS) expect(EXAMPLES[topic]()).toEqual(EXAMPLES[topic]())
  })
})

it('@spec SET-018.S11 the tournament stats go from one lane to all of them, and on to what decides the games', () => {
  const found = new Map(EXAMPLES.tournament().steps.map((step) => [step.id, step]))
  const given = (id: string, name: string) => Number(found.get(id)!.in[name]!.v)
  const out = (id: string) => found.get(id)!.out.map(({ v }) => v)
  expect(out('lane')).toEqual([leadIn('BOTTOM', given('lane', 'mine') - given('lane', 'theirs'))])
  expect(out('lanes')).toEqual([given('lanes', 'ahead') / (given('lanes', 'ahead') + given('lanes', 'even') + given('lanes', 'behind'))])
  expect(out('objective')).toEqual([given('objective', 'taken') / given('objective', 'all')])
  expect(out('gold')).toEqual([given('gold', 'ours') - given('gold', 'theirs')])
  expect(out('baron')).toEqual([given('baron', 'won') / given('baron', 'games'), given('baron', 'otherWon') / given('baron', 'otherGames')])
  expect(out('alone')[0]).toBeCloseTo((100 * given('alone', 'games')) / given('alone', 'all') - given('alone', 'usual'), 8)
  expect(out('turrets')[0]).toBeCloseTo(given('turrets', 'share') - given('turrets', 'usual'), 8)
  expect(out('carry')).toEqual([given('carry', 'all')])
})

it('@spec SET-018.S12 the reality check goes from the counted games to the guess, and names what is rough and what is left out', () => {
  const steps = new Map(EXAMPLES.reality().steps.map((step) => [step.id, step]))
  const given = (id: string, name: string) => Number(steps.get(id)!.in[name]!.v)
  const out = (id: string) => Number(steps.get(id)!.out[0]!.v)
  expect([...steps.keys()].slice(0, 4)).toEqual(['time', 'average', 'games', 'life'])
  expect(out('time')).toBeCloseTo(given('time', 'rankedHours') + given('time', 'aramHours'), 8)
  expect(out('average')).toBeCloseTo((60 * given('average', 'hours')) / given('average', 'games'), 8)
  expect(out('games')).toBe(given('games', 'points') / given('games', 'each'))
  expect(out('life')).toBeCloseTo((given('life', 'games') * given('life', 'minutes')) / 60, 2)
  expect(out('days')).toBeCloseTo(out('life') / 24, 8)
  expect(out('share')).toBeCloseTo(out('time') / out('life'), 8)
  expect(out('swords')).toBe(given('swords', 'gold') / given('swords', 'price'))
  for (const [files, rough, arena] of [[TEXTS.en, /rough/, /Arena.*left out/], [TEXTS.de, /grob/, /Arena.*fehlt/]] as const) {
    const unknown = Object.entries(texts(files)).flatMap(([key, text]) => (key.startsWith('maths.reality.not.') ? [text] : []))
    expect(unknown).toHaveLength(UNKNOWNS.reality)
    for (const said of [rough, arena]) expect(unknown.some((text) => said.test(text))).toBe(true)
  }
})

it('@spec SET-018.S13 the topic of the other modes goes from the time to the place in the middle', () => {
  const steps = new Map(EXAMPLES.modes().steps.map((step) => [step.id, step]))
  const given = (id: string, name: string) => Number(steps.get(id)!.in[name]!.v)
  const out = (id: string) => Number(steps.get(id)!.out[0]!.v)
  expect([...steps.keys()]).toEqual(['time', 'share', 'label', 'upper', 'place', 'even'])
  expect(out('time')).toBeCloseTo(given('time', 'normals') + given('time', 'aram') + given('time', 'arena'), 8)
  expect(out('share')).toBeCloseTo(given('share', 'hours') / (given('share', 'hours') + given('share', 'ranked')), 8)
  expect(out('label')).toBeCloseTo((100 * given('label', 'won')) / given('label', 'games'), 8)
  expect(out('upper')).toBe(given('upper', 'upper') / given('upper', 'games'))
  expect(out('place')).toBeCloseTo(given('place', 'sum') / given('place', 'games'), 1)
  expect(out('even')).toBe((given('even', 'teams') + 1) / 2)
  for (const files of [TEXTS.en, TEXTS.de]) expect(Object.keys(texts(files)).filter((key) => key.startsWith('maths.modes.not.'))).toHaveLength(UNKNOWNS.modes)
})

it('@spec SET-018.S14 the topic of the live game goes from one player to the lane, the call and the labels', () => {
  const steps = new Map(EXAMPLES.live().steps.map((step) => [step.id, step]))
  const given = (id: string, name: string) => Number(steps.get(id)!.in[name]!.v)
  const out = (id: string) => steps.get(id)!.out.map(({ v }) => v)
  expect([...steps.keys()]).toEqual(['spell', 'lane', 'call', 'trick', 'lobby', 'new'])
  // A champion never seen in a lane may be there, so the weights are a little above the product.
  expect(Number(out('spell')[0])).toBeCloseTo(given('spell', 'mid') * given('spell', 'spellMid'), 1)
  expect(Number(out('spell')[1]) / (given('spell', 'bot') * given('spell', 'spellBot'))).toBeCloseTo(1, 1)
  expect(out('lane')[0]).toBe('BOTTOM')
  expect(Number(out('lane')[1])).toBeGreaterThan(0.8)
  expect(out('call')).toEqual(['won.hard'])
  expect([out('trick'), out('lobby'), out('new')]).toEqual([['oneTrick'], ['above'], ['new']])
  expect(given('lobby', 'steps')).toBeGreaterThanOrEqual(given('lobby', 'tier'))
  expect(given('new', 'points')).toBeLessThan(given('new', 'limit'))
  for (const files of [TEXTS.en, TEXTS.de]) expect(Object.keys(texts(files)).filter((key) => key.startsWith('maths.live.not.'))).toHaveLength(UNKNOWNS.live)
})

it('@spec SET-018.S8 the lanes say what was tested and did not hold, in both languages', () => {
  for (const files of [TEXTS.en, TEXTS.de]) {
    expect(texts(files)['maths.lanes.not.3']).toMatch(/49 (to|bis) 51/)
    expect(texts(files)['maths.lanes.not.4']).toMatch(/proof|Beleg/)
  }
})

it('@spec SET-018.S15 the topic of the moments goes from the lead to the chance, and on to what one moment was worth', () => {
  const { steps } = EXAMPLES.moments()
  expect(steps.map(({ id }) => id)).toEqual(['before', 'after', 'moved', 'early', 'found', 'snowball', 'thrown'])
  const [before, after, moved, early, found, snowball, thrown] = steps.map(({ out }) => out[0]!.v) as number[]
  expect([before, after].map((v) => Math.round(100 * v!))).toEqual([43, 72])
  expect(moved).toBeCloseTo(100 * (after! - before!), 10)
  // The same gold is worth more early on.
  expect(early).toBeGreaterThan(moved! + 5)
  expect([found, snowball]).toEqual([4, 25])
  expect(Math.round(100 * thrown!)).toBe(83)
  for (const files of [TEXTS.en, TEXTS.de]) expect(texts(files)['maths.n.dmHeld']).toMatch(/not made from|nicht stammt/)
})

it('@spec SET-018.S10 one line of the topic "One game" says how the LP are worked out and when games share a number, in both languages', () => {
  for (const files of [TEXTS.en, TEXTS.de]) {
    const lines = Object.entries(texts(files)).filter(([key, text]) => key.startsWith('maths.game.not.') && /\bLP\b/.test(text))
    expect(lines).toHaveLength(1)
    expect(Number(lines[0]![0].split('.').at(-1))).toBeLessThanOrEqual(UNKNOWNS.game)
    expect(lines[0]![1]).toMatch(/minus .*(two looks|zwei Blicken)/)
  }
})

it('@spec SET-018.S5 the champions of the examples are real, the players and numbers are marked as invented in both languages', () => {
  expect(TOPICS.map((topic) => EXAMPLES[topic]().champion.name)).toEqual(['Ahri', 'Ahri', 'Ahri', 'Ahri', 'Yasuo', 'Ahri', 'Darius', 'Jinx', 'Viktor', 'Viktor', 'Lee Sin', 'Syndra', 'Jinx', 'Ahri', 'Ahri'])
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
  expect(found('counters', 'laneOwn')).toEqual([OWN_WEIGHT])
  expect(found('counters', 'laneThin')).toEqual([FEW_LANES])
  expect(found('blind', 'countered')).toEqual([-COUNTERED])
  expect(found('blind', 'seven')).toEqual([POOL])
  expect(found('blind', 'enough')).toEqual([BLIND_ENOUGH])
  expect(found('blind', 'usual')).toEqual([USUAL])
  expect(found('blind', 'words')).toEqual([LIMITS.blind, LIMITS.wait])
  expect(found('blind', 'behind')).toEqual([BEHIND])
  expect(found('gaps', 'gapAnswer')).toEqual([ANSWER, EVEN])
  expect(found('gaps', 'gapCounts')).toEqual([COUNTS_FROM])
  expect(found('gaps', 'gapPoints')).toEqual([DAMAGE_WORTH, TYPICAL.worth])
  expect(found('gaps', 'gapDamage')).toEqual([DAMAGE_PLAYED])
  expect(found('gaps', 'gapTypical')).toEqual([TYPICAL.share, TYPICAL.times, TYPICAL.pairs, TYPICAL.most])
  expect(found('gaps', 'gapWeak')).toEqual([WEAK])
  expect(found('gaps', 'gapLoaded')).toEqual([LOOKED_UP])
  expect(found('gaps', 'listed')).toEqual([100 * SHARE])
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
  expect(found('lanes', 'lanePull')).toEqual([LANE_PULL.won])
  expect(found('lanes', 'laneFew')).toEqual([LANE_ENOUGH])
  expect(found('lanes', 'laneCall')).toEqual([CALL.winning, CALL.hard])
  expect(found('lanes', 'shoves')).toEqual([SHOVES])
  expect(found('lanes', 'volatile')).toEqual([VOLATILE.TOP, VOLATILE.BOTTOM])
  expect(VOLATILE.MIDDLE).toBe(VOLATILE.TOP)
  expect(found('lanes', 'lanesWon')).toEqual([...LANES_WON])
  expect(found('lanes', 'drakes')).toEqual(DRAKES.slice(2))
  expect(found('lanes', 'firstDrake')).toEqual(Object.values(FIRST_DRAKE.weights))
  expect(found('lanes', 'carry')).toEqual([CAN_CARRY])
  expect(found('synergies', 'synHalf')).toEqual([SYNERGY_HALF])
  expect(found('synergies', 'synLabels')).toEqual([LABEL_PAIRS, LABEL_PULL])
  expect(found('synergies', 'synSure')).toEqual([SURE.solid, SURE.leaning])
  expect(found('synergies', 'synFew')).toEqual([FEW_PAIR])
  expect(found('synergies', 'synDuo')).toEqual([DUO_ALONE])
  expect(found('strengths', 'strRule')).toEqual([STRENGTH_RULE.games, STRENGTH_RULE.distance, STRENGTH_RULE.level])
  expect(found('strengths', 'strSolo')).toEqual([gamesFor('soloKills')])
  expect(found('strengths', 'strWords')).toEqual([STATEMENT_RULE.games, STATEMENT_RULE.errors])
  expect(found('strengths', 'strProbably')).toEqual([STATEMENT_RULE.probably.games, STATEMENT_RULE.probably.errors])
  expect(found('strengths', 'strPart')).toEqual([29.9, 13.6, 57.5])
  expect(found('strengths', 'strRange')).toEqual([STRENGTH_RULE.errors])
  expect(found('strengths', 'strSwing')).toEqual([STRENGTHS.cs10.spread.MIDDLE])
  expect(found('strengths', 'strPoints')).toEqual([STRENGTHS.cs10.points])
  expect(found('strengths', 'strMost')).toEqual([MOST_POINTS])
  expect(found('strengths', 'strLately')).toEqual([LATELY.games, LATELY.errors])
  expect(found('strengths', 'strMet')).toEqual([AGAINST.games, AGAINST.pull, AGAINST.gold])
  expect(found('game', 'gameUsual')).toEqual([GAME_USUAL.games, GAME_USUAL.from])
})

it('@spec SET-019.S2 SET-019.S3 a measured number says with how many matches and how sure, and how sure is a word in both languages', () => {
  for (const files of [TEXTS.en, TEXTS.de]) {
    const all = texts(files)
    for (const fixed of TOPICS.flatMap((topic) => FIXED[topic])) {
      expect(all[`maths.sure.${fixed.sure}`], fixed.id).toMatch(/\p{L}{4}/u)
      if (fixed.sure === 'measured') expect(all[`maths.n.${fixed.id}.note`], fixed.id).toMatch(/(894|3[,’](883|842|823|975)|4[,’](016|000)) [Mm]atches|84 (tournament games|Turnierspiele), 168 [Tt]eams, ±[\d.]+/)
    }
    // Never the dash that the app does not use, and no ß.
    expect(Object.entries(all).filter(([key, text]) => key.startsWith('maths.') && /ß|—/.test(text))).toEqual([])
  }
})
