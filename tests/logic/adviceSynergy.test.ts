import { describe, expect, it } from 'vitest'
import { adviseDraft, bestForThem, type AdviceInput, type DraftAdvice, type DraftSynergy, type Fit } from '../../src/core/advice'
import type { ComparePlayer } from '../../src/core/compare'
import type { StoredValue } from '../../src/core/counters'
import type { Entry, FixtureGame, Side } from '../../src/core/fixture'
import { ROLES, type Role } from '../../src/core/match'
import { pairPointsOf, type AnswerRule, type SynergyStat } from '../../src/core/synergy'
import type { Held } from '../../src/core/types'
import { champions, named, NOW, person, record, strengthOf, value } from './sides'

const id = (name: string) => named(name).id
type Team = Partial<Record<Role, ComparePlayer>>
/** champion, role, enemy, role of the enemy, points */
type Matchup = [string, Role, string, Role, number]

interface Setting {
  us?: Team
  them?: Team
  matchups?: Matchup[]
  log?: Entry[]
  roles?: Record<string, Role>
  /** By champion. */
  labels?: Record<string, string[]>
  /** By the two names of a pair, in either order. */
  pairs?: Record<string, number | { points: number; byLabels: boolean }>
  synergy?: Partial<DraftSynergy>
  /** How often each is countered when it is picked blind, 0 to 1. */
  countered?: Record<string, number>
  /** What the player of the app does not want. */
  held?: Record<string, Held>
}

const pick = (side: Side, ...names: string[]): Entry[] => names.map((name) => ({ kind: 'pick', side, champion: id(name) }))
const matchup = ([own, role, enemy, opponentRole, points]: Matchup): StoredValue => ({ ...value(own, enemy, points, 0, role), opponentRole })

function synergyOf({ labels = {}, pairs = {}, synergy = {} }: Setting): DraftSynergy {
  const name = (champion: number) => champions.get(champion)!.name
  return {
    pair: (a, _, b) => {
      const found = pairs[`${name(a)} ${name(b)}`] ?? pairs[`${name(b)} ${name(a)}`]
      return found === undefined ? null : typeof found === 'number' ? { points: found, byLabels: false } : found
    },
    labels: (champion) => new Set(labels[name(champion)] ?? []),
    off: new Set(),
    rules: [],
    ...synergy,
  }
}

function advise(setting: Setting): DraftAdvice {
  const { us = {}, them = {}, matchups = [], log = [], roles = {} } = setting
  const game: FixtureGame = { number: 1, first: 'us', result: null, log, roles: Object.fromEntries(Object.entries(roles).map(([name, role]) => [id(name), role])), notes: {} }
  const input: AdviceInput = {
    fixture: { id: 'f', team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true, lineup: [], games: [game] },
    number: 1,
    lanes: ROLES.map((role) => ({ role, us: us[role] ?? null, them: them[role] ?? null })),
    values: matchups.map(matchup),
    strength: { ...strengthOf({}), usualRole: () => null },
    champions,
    damage: new Map(),
    now: NOW,
    ownResults: true,
    synergy: synergyOf(setting),
    held: new Map(Object.entries(setting.held ?? {}).map(([name, each]) => [id(name), each])),
    ...(setting.countered && { blind: (champion) => ({ general: setting.countered![champions.get(champion)!.name] ?? null, against: () => null, games: 20_000, range: null, worstOf: () => null }) }),
  }
  return adviseDraft(input)
}

const support = (advice: DraftAdvice) => advice.picks.find(({ role }) => role === 'UTILITY')!
const names = (list: { champion: { name: string } }[]) => list.map(({ champion }) => champion.name)

/** Lulu is `lead` points ahead of Leona into Nami; our top is picked and brings no strong crowd control. */
function open(lead: number, change: Partial<Setting> = {}): Setting {
  return {
    us: { UTILITY: person('A', [...record('Lulu', 40, 20, 'UTILITY'), ...record('Leona', 40, 20, 'UTILITY')]) },
    matchups: [['Lulu', 'UTILITY', 'Nami', 'UTILITY', lead]],
    log: [...pick('them', 'Nami'), ...pick('us', 'Gnar')],
    roles: { Nami: 'UTILITY', Gnar: 'TOP' },
    labels: { Gnar: ['damage-physical'], Leona: ['control-strong'] },
    ...change,
  }
}

describe('synergies in our picks', () => {
  it('@spec SYN-010.S1 among champions within 2 points the one that fills a gap stands first', () => {
    const role = support(advise(open(1)))
    expect(names(role.options)).toEqual(['Leona', 'Lulu'])
    expect(names(role.close)).toEqual(['Leona', 'Lulu'])
    expect(role.close[0]!.gaps).toEqual(['cc'])
    expect(role.behind).toBeNull()
  })

  it('@spec SYN-010.S2 further behind, the order stays and the gap is a remark', () => {
    const role = support(advise(open(3)))
    expect(names(role.options)).toEqual(['Lulu', 'Leona'])
    expect(role.behind).toMatchObject({ champion: { name: 'Leona' }, gaps: ['cc'] })
    expect(role.behind!.by).toBeCloseTo(3, 6)
  })

  it('@spec DRAFT-022.S1 what the player does not want is never named for a gap, whether it is close or behind', () => {
    for (const lead of [1, 3]) {
      const setting = open(lead)
      const role = support(advise({ ...setting, us: { UTILITY: { ...setting.us!.UTILITY!, me: true } }, held: { Leona: 'bad' } }))
      expect(role.options.map(({ champion, held }) => [champion.name, held])).toEqual([['Lulu', undefined], ['Leona', 'bad']])
      expect(names(role.close)).toEqual(['Lulu'])
      expect(role.behind).toBeNull()
    }
  })

  it('@spec SYN-010 @spec SYN-007.S3 no gap before our first pick, or with the check switched off', () => {
    expect(names(support(advise(open(1, { log: pick('them', 'Nami') }))).options)).toEqual(['Lulu', 'Leona'])
    const off = support(advise(open(1, { synergy: { off: new Set(['cc']) } })))
    expect(names(off.options)).toEqual(['Lulu', 'Leona'])
    expect(off.options.flatMap(({ gaps }) => gaps)).toEqual([])
  })

  it('@spec SYN-010.S3 a rule that the champion would meet counts, with where it is from', () => {
    const rule: AnswerRule = { id: 'r', they: ['fight'], we: ['protect'], from: 'guides' }
    const role = support(advise(open(1, { labels: { Nami: ['fight'], Gnar: ['damage-physical'], Leona: ['protect'] }, synergy: { rules: [rule], off: new Set(['cc', 'starts', 'front', 'range']) } })))
    expect(names(role.options)[0]).toBe('Leona')
    expect(role.options[0]!.rules).toEqual([rule])
  })

  it('@spec SYN-010.S4 @spec SYN-010 the points with each of our picks, at most 1 each, in the value', () => {
    const log = [...pick('them', 'Nami'), ...pick('us', 'Gnar', 'Jinx')]
    const role = support(advise(open(0, { log, roles: { Nami: 'UTILITY', Gnar: 'TOP', Jinx: 'BOTTOM' }, labels: {}, pairs: { 'Lulu Gnar': 0.4, 'Jinx Lulu': 5, 'Leona Jinx': -3 } })))
    const [lulu, leona] = ['Lulu', 'Leona'].map((name) => role.options.find(({ champion }) => champion.name === name)!)
    expect(lulu!.together.map(({ champion, value }) => [champion.name, value])).toEqual(expect.arrayContaining([['Gnar', 0.4], ['Jinx', 1]]))
    expect(lulu!.together).toHaveLength(2)
    expect(leona!.together).toMatchObject([{ value: -1, byLabels: false }])
    expect(lulu!.value - leona!.value).toBeCloseTo(2.4, 6)
  })

  it('@spec SYN-010.S5 @spec DRAFT-013 the pick is named only with 2.5 points ahead with the pairs and without', () => {
    const at = (lead: number, pairs: Setting['pairs']) => support(advise(open(lead, { labels: {}, pairs }))).best?.champion.name ?? null
    expect(at(3, {})).toBe('Lulu')
    // 2 points without the pair, 3 with it: synergies alone never make a recommendation.
    expect(at(2, { 'Lulu Gnar': 1 })).toBeNull()
    // 3 points without it, 2 with it.
    expect(at(3, { 'Lulu Gnar': -1 })).toBeNull()
  })

  /** Lulu, Leona 1.9 behind and Zyra 3.8 behind; with `more` a much worse one that is played most, so that Lulu is clear. */
  const three = (more: boolean, labels: Record<string, string[]>) => {
    const games = [...record('Lulu', 40, 20, 'UTILITY'), ...record('Leona', 40, 20, 'UTILITY'), ...record('Zyra', 40, 20, 'UTILITY'), ...(more ? record('Sona', 400, 200, 'UTILITY') : [])]
    const into: Matchup[] = [['Lulu', 'UTILITY', 'Nami', 'UTILITY', 3.8], ['Leona', 'UTILITY', 'Nami', 'UTILITY', 1.9]]
    return support(advise(open(0, { us: { UTILITY: person('A', games) }, matchups: more ? [...into, ['Sona', 'UTILITY', 'Nami', 'UTILITY', -2]] : [['Lulu', 'UTILITY', 'Nami', 'UTILITY', 2.8], ['Leona', 'UTILITY', 'Nami', 'UTILITY', 1.4]], labels: { Gnar: ['damage-physical'], ...labels } })))
  }

  it('@spec SYN-010.S7 a clear pick stays named, and what a close one would bring is a remark', () => {
    const role = three(true, { Leona: ['control-strong'] })
    expect(role.best?.champion.name).toBe('Lulu')
    expect(names(role.options)[0]).toBe('Lulu')
    expect(names(role.close)).toEqual(['Lulu', 'Leona'])
    expect(role.behind).toEqual({ champion: named('Leona'), gaps: ['cc'], by: 1.9 })
    expect(role.options[0]!.gaps).toEqual([])
  })

  it('@spec SYN-010.S2 the remark is only about what the first one does not bring itself', () => {
    const role = three(true, { Lulu: ['afar'], Leona: ['afar', 'control-strong'], Zyra: ['front'] })
    expect(role.best?.champion.name).toBe('Lulu')
    expect(role.behind).toMatchObject({ champion: { name: 'Leona' }, gaps: ['cc'] })
  })

  it('@spec SYN-010.S8 what is close is measured from the highest one, also when another stands first for a gap', () => {
    const role = three(false, { Leona: ['control-strong'] })
    expect(role.best).toBeNull()
    expect(names(role.options)).toEqual(['Leona', 'Lulu', 'Zyra'])
    // Zyra is 1.4 behind Leona, but 2.8 behind Lulu.
    expect(names(role.close)).toEqual(['Leona', 'Lulu'])
    const zyra = three(false, { Leona: ['control-strong'], Zyra: ['front'] })
    expect(zyra.behind).toEqual({ champion: named('Zyra'), gaps: ['front'], by: 2.8 })
  })

  it('@spec SYN-010.S5 a champion that stands first for a gap is not named for that, however much it is played', () => {
    const us = { UTILITY: person('A', [...record('Lulu', 10, 5, 'UTILITY'), ...record('Leona', 400, 200, 'UTILITY'), ...record('Zyra', 10, 5, 'UTILITY')]) }
    const matchups: Matchup[] = [['Lulu', 'UTILITY', 'Nami', 'UTILITY', 5], ['Leona', 'UTILITY', 'Nami', 'UTILITY', 2], ['Zyra', 'UTILITY', 'Nami', 'UTILITY', -6]]
    const role = support(advise(open(0, { us, matchups })))
    expect(role.options[0]).toMatchObject({ champion: { name: 'Leona' }, gaps: ['cc'] })
    expect(role.options[0]!.ahead).toBeGreaterThan(2.5)
    expect(role.best).toBeNull()
    expect(names(role.close)).toEqual(['Leona', 'Lulu'])
  })

  it('@spec SYN-007.S5 nothing is missing for sure while the labels of one of our picks are not known', () => {
    const lacks = (labels: Record<string, string[]>) => advise(open(1, { labels })).lacks.map(({ check }) => check)
    expect(lacks({ Gnar: ['damage-physical', 'front'] })).toEqual(['cc', 'starts', 'range'])
    expect(lacks({})).toEqual([])
  })

  it('@spec DRAFT-018 @spec DRAFT-020 what to pick early or blind stays without the points of the pairs', () => {
    // With them Leona, who is countered least, would be 4 points behind.
    const setting = open(0, { log: pick('us', 'Gnar', 'Vi'), roles: { Gnar: 'TOP', Vi: 'JUNGLE' }, labels: {}, countered: { Lulu: 0.5, Leona: 0.2 } })
    const safest = (pairs: Setting['pairs']) => advise({ ...setting, pairs }).blind!.lanes.find(({ role }) => role === 'UTILITY')!.safest
    expect(safest({})).toEqual({ champion: named('Leona'), chance: 0.2 })
    const pairs = { 'Leona Gnar': -1, 'Leona Vi': -1, 'Lulu Gnar': 1, 'Lulu Vi': 1 }
    expect(safest(pairs)).toEqual(safest({}))
    expect(advise({ ...setting, pairs }).early).toEqual([{ role: 'UTILITY', when: 'early', champion: named('Leona'), chance: 0.2 }])
  })

  it('@spec SYN-010 bans and what we would miss stay without the pairs', () => {
    const them = { UTILITY: person('X', record('Nami', 40, 20, 'UTILITY')) }
    const setting = open(3, { them, log: pick('us', 'Gnar'), labels: {} })
    expect(advise({ ...setting, pairs: { 'Lulu Gnar': 1 } }).risk).toEqual(advise(setting).risk)
  })

  it('@spec SYN-010.S6 without own numbers the labels count, and without those nothing', () => {
    const stats: SynergyStat[] = [1, 2, 3].map((n) => ({ championId: id(`Carry${n}`), role: 'BOTTOM', partnerId: id(`Mate${n}`), partnerRole: 'UTILITY', games: 2_000, wins: 1_100, patch: '16.24' }))
    const labels = (champion: number) => new Set(/^(Carry|Jinx)/.test(champions.get(champion)!.name) ? ['late'] : /^(Mate|Lulu)/.test(champions.get(champion)!.name) ? ['protect'] : [])
    const pair = pairPointsOf({ stats, labels, strength: () => 0 })
    expect(pair(id('Carry1'), 'BOTTOM', id('Mate1'), 'UTILITY')).toMatchObject({ byLabels: false })
    const unknown = pair(id('Lulu'), 'UTILITY', id('Jinx'), 'BOTTOM')!
    expect(unknown.byLabels).toBe(true)
    expect(unknown.points).toBeGreaterThan(0)
    expect(pair(id('Leona'), 'UTILITY', id('Jinx'), 'BOTTOM')).toBeNull()
  })
})

describe('what would fit for them', () => {
  const them = { UTILITY: person('X', [...record('Nami', 20, 10, 'UTILITY'), ...record('Leona', 20, 10, 'UTILITY')]) }
  const likely = (advice: DraftAdvice) => advice.places.them.find(({ role }) => role === 'UTILITY')!.likely
  const setting: Setting = {
    them,
    log: [...pick('us', 'Gnar'), ...pick('them', 'Jinx')],
    roles: { Gnar: 'TOP', Jinx: 'BOTTOM' },
    pairs: { 'Leona Jinx': 0.6, 'Nami Jinx': { points: 0.2, byLabels: true } },
    matchups: [['Leona', 'UTILITY', 'Gnar', 'TOP', 1]],
  }

  it('@spec SYN-011.S1 @spec SYN-011.S3 each likely champion with its points with theirs and into ours, the best one marked', () => {
    const rows = likely(advise(setting))
    const fit = (name: string) => rows.find(({ champion }) => champion.name === name)!.fit!
    expect(fit('Leona')).toMatchObject({ with: 0.6, byLabels: false })
    expect(fit('Leona').into).toBeCloseTo(1, 6)
    expect(fit('Nami')).toEqual({ with: 0.2, into: null, byLabels: true })
    expect(bestForThem(rows, true)).toBe(id('Leona'))
  })

  it('@spec SYN-011.S2 the chances stay the same', () => {
    const chances = (each: Setting) => likely(advise(each)).map(({ champion, chance }) => [champion.name, chance])
    expect(chances(setting)).toEqual(chances({ ...setting, pairs: {}, matchups: [] }))
  })

  it('@spec SYN-011.S4 no mark before they pick, without a whole point ahead, or when nothing is known about one of them', () => {
    const row = (name: string, fit: Fit) => ({ champion: named(name), fit })
    const two = [row('Leona', { with: 0.9, into: null, byLabels: false }), row('Nami', { with: 0, into: null, byLabels: false })]
    expect(bestForThem(two, true)).toBeNull()
    expect(bestForThem([two[0]!, row('Nami', { with: -0.1, into: null, byLabels: false })], true)).toBe(id('Leona'))
    expect(bestForThem([two[0]!, row('Nami', { with: -0.1, into: null, byLabels: false })], false)).toBeNull()
    expect(bestForThem([row('Leona', { with: 1, into: 1, byLabels: false }), row('Nami', { with: null, into: null, byLabels: false })], true)).toBeNull()
  })
})

describe('what our team lacks', () => {
  const four = (change: Partial<Setting> = {}): Setting => ({
    log: pick('us', 'Gnar', 'Vi', 'Ahri', 'Jinx'),
    roles: { Gnar: 'TOP', Vi: 'JUNGLE', Ahri: 'MIDDLE', Jinx: 'BOTTOM' },
    labels: { Gnar: ['damage-physical', 'front'], Vi: ['damage-physical', 'fight'], Ahri: ['damage-magic', 'afar'], Jinx: ['damage-physical'] },
    ...change,
  })
  const lacks = (setting: Setting) => advise(setting).lacks

  it('@spec SYN-007.S1 four picks without strong crowd control: the open support can still bring it', () => {
    expect(lacks(four())).toMatchObject([{ check: 'cc', canStill: ['UTILITY'] }])
  })

  it('@spec SYN-007.S2 four with the same kind of damage are said', () => {
    const labels = { ...four().labels, Ahri: ['damage-physical', 'afar'] }
    expect(lacks(four({ labels }))).toContainEqual(expect.objectContaining({ check: 'damage', kind: 'physical', champions: ['Gnar', 'Vi', 'Ahri', 'Jinx'].map(id) }))
  })

  it('@spec SYN-007.S3 @spec SYN-007 a check that is switched off is not there, and nothing before our first pick', () => {
    expect(lacks(four({ synergy: { off: new Set(['cc']) } }))).toEqual([])
    expect(lacks(four({ log: [] }))).toEqual([])
  })
})
