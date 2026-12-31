// What the phases of a draft add to the advice (CR-0026). spec: DRAFT-014.S4, DRAFT-019 to DRAFT-021
import { describe, expect, it } from 'vitest'
import { adviseDraft, type AdviceInput, type DraftAdvice } from '../../src/core/advice'
import { needsProtection } from '../../src/core/blind'
import type { ComparePlayer } from '../../src/core/compare'
import { strengths, type ChampionStat } from '../../src/core/counters'
import { isSaneGame, type Entry, type FixtureGame, type Side } from '../../src/core/fixture'
import { ROLES, type Role } from '../../src/core/match'
import { champions, named, NOW, person, record, value } from './sides'

const id = (name: string) => named(name).id

type Team = Partial<Record<Role, ComparePlayer>>
type Matchup = [own: string, role: Role, enemy: string, opponentRole: Role, points: number, games?: number]
interface Setting {
  us?: Team
  them?: Team
  matchups?: Matchup[]
  /** Public numbers: champion, role, games, won share in percent. */
  stats?: [string, Role, number, number][]
  log?: Entry[]
  /** Champions picked in an earlier game. */
  gone?: string[]
  first?: Side
  /** Set by hand. Jinx and Leona are bot and support. */
  roles?: Record<string, Role>
}

const pick = (side: Side, ...names: string[]): Entry[] => names.map((name) => ({ kind: 'pick', side, champion: id(name) }))
const ban = (side: Side, ...names: string[]): Entry[] => names.map((name) => ({ kind: 'ban', side, champion: id(name) }))
const statOf = ([name, role, games, rate]: [string, Role, number, number]): ChampionStat => ({ role, championId: id(name), games, wins: (games * rate) / 100 })

function advise({ us = {}, them = {}, matchups = [], stats = [], log = [], gone = [], first = 'us', roles = { Jinx: 'BOTTOM', Leona: 'UTILITY' } }: Setting): DraftAdvice {
  const byId = Object.fromEntries(Object.entries(roles).map(([name, role]) => [id(name), role]))
  const game: FixtureGame = { number: 2, first, result: null, log, roles: byId, notes: {} }
  const before: FixtureGame = { number: 1, first: 'us', result: null, log: pick('them', ...gone), roles: {}, notes: {} }
  const input: AdviceInput = {
    fixture: { id: 'f', team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true, lineup: [], games: [before, game] },
    number: 2,
    lanes: ROLES.map((role) => ({ role, us: us[role] ?? null, them: them[role] ?? null })),
    values: matchups.map(([own, role, enemy, opponentRole, points, games = 1e12]) => ({ ...value(own, enemy, points, 0, role), opponentRole, games })),
    strength: strengths(stats.map(statOf)),
    champions,
    damage: new Map(),
    now: NOW,
    ownResults: true,
  }
  return adviseDraft(input)
}
const plays = (name: string, role: Role, ...pool: string[]) => ({ [role]: person(name, pool.flatMap((champion) => record(champion, 20, 10, role))) })
const names = (list: { champion: { name: string } }[]) => list.map(({ champion }) => champion.name)

describe('strong champions of the patch', () => {
  const stats: Setting['stats'] = [
    ['Aatrox', 'TOP', 50_000, 53],
    // Higher, but from few games: pulled to 50 it lies below Aatrox.
    ['Quinn', 'TOP', 1_000, 55],
    ['Ashe', 'BOTTOM', 40_000, 54],
    ['Nami', 'UTILITY', 40_000, 52.5],
    ['Elise', 'JUNGLE', 40_000, 52.4],
    ['Orianna', 'MIDDLE', 40_000, 52.3],
    ['Kayle', 'TOP', 40_000, 51.9],
    ['Vex', 'MIDDLE', 40_000, 52.2],
  ]

  it('@spec DRAFT-019.S1 up to five, the strongest first, pulled to 50 like everything with few games, from 52% on', () => {
    const { strong } = advise({ stats })
    expect(names(strong)).toEqual(['Ashe', 'Aatrox', 'Quinn', 'Nami', 'Elise'])
    expect(strong[0]).toMatchObject({ role: 'BOTTOM', games: 40_000 })
    expect(strong[2]!.winRate).toBeCloseTo(52.5, 5)
    expect(names(advise({ stats: [['Kayle', 'TOP', 40_000, 51.9]] }).strong)).toEqual([])
  })

  it('@spec DRAFT-019.S1 only those that are played often in their role count', () => {
    // 100 of 50,100 games is under half a percent of the role.
    expect(names(advise({ stats: [['Aatrox', 'TOP', 50_000, 53], ['Quinn', 'TOP', 100, 90]] }).strong)).toEqual(['Aatrox'])
  })

  it('@spec DRAFT-019.S2 says by whom a champion is known, theirs and ours', () => {
    const { strong } = advise({ stats, them: plays('Xeno', 'BOTTOM', 'Ashe'), us: plays('Bo', 'BOTTOM', 'Ashe') })
    expect(strong[0]!.knownBy.map(({ side, player }) => [side, player.name])).toEqual([['them', 'Xeno'], ['us', 'Bo']])
    expect(strong[1]!.knownBy).toEqual([])
  })

  it('@spec DRAFT-019.S3 one that is banned, picked or gone leaves its place to the next', () => {
    const { strong } = advise({ stats, log: [...ban('us', 'Ashe'), ...pick('them', 'Aatrox')], gone: ['Nami'] })
    expect(names(strong)).toEqual(['Quinn', 'Elise', 'Orianna', 'Vex'])
  })

  it('@spec DRAFT-019.S4 without public numbers there is no list', () => {
    expect(advise({ us: plays('Bo', 'TOP', 'Gnar') }).strong).toEqual([])
  })
})

/** In the top they have the answer, in the middle they have none, in the jungle something in between. */
const open: Setting = {
  us: { ...plays('A', 'TOP', 'Gnar'), ...plays('B', 'MIDDLE', 'Ahri'), ...plays('C', 'JUNGLE', 'Vi') },
  them: { ...plays('X', 'TOP', 'Darius'), ...plays('Y', 'MIDDLE', 'Yone'), ...plays('Z', 'JUNGLE', 'Lee') },
  matchups: [
    ['Gnar', 'TOP', 'Darius', 'TOP', -8],
    ['Ahri', 'MIDDLE', 'Yone', 'MIDDLE', 8],
    ['Vi', 'JUNGLE', 'Lee', 'JUNGLE', -1, 1_000],
  ],
}
/** The other two roles of ours have picked. */
const rest = pick('us', 'Jinx', 'Leona')
const picked = { Jinx: 'BOTTOM', Leona: 'UTILITY' } as const

describe('which lane is picked blind', () => {
  it('@spec DRAFT-020.S1 offers every open role whose opponent is open, and proposes the least likely countered', () => {
    const { blind } = advise({ ...open, matchups: [open.matchups![0]!, open.matchups![1]!], log: [...rest, ...pick('us', 'Vi')], roles: { ...picked, Vi: 'JUNGLE' }, first: 'them' })
    expect(blind!.lanes.map(({ role }) => role)).toEqual(['TOP', 'MIDDLE'])
    expect(blind!.proposed).toEqual({ role: 'MIDDLE', why: 'safest' })
  })

  it('@spec DRAFT-020.S2 once their pick shows its role, ours answers it and the other one is blind', () => {
    const log = [...rest, ...pick('them', 'Jhin', 'Thresh', 'Darius')]
    const { blind } = advise({ ...open, them: { ...open.them, ...plays('V', 'BOTTOM', 'Jhin'), ...plays('W', 'UTILITY', 'Thresh') }, log })
    // Top can answer. Jungle and mid are open on both sides, so that the choice is between two.
    expect(blind!.lanes.map(({ role }) => role)).toEqual(['JUNGLE', 'MIDDLE'])
    const filled = advise({ ...open, log: [...pick('us', 'Jinx', 'Leona', 'Vi'), ...pick('them', 'Darius')] })
    expect(filled.blind!.lanes.map(({ role }) => role)).toEqual(['MIDDLE'])
    expect(filled.blind!.proposed).toEqual({ role: 'MIDDLE', why: 'only' })
    expect(filled.blind!.answers).toEqual([{ role: 'TOP', champion: named('Darius') }])
  })

  it('@spec DRAFT-020.S3 a role that has picked, or whose champion of theirs is known, is not offered any more', () => {
    expect(advise({ ...open, log: rest }).blind!.lanes.map(({ role }) => role)).toEqual(['TOP', 'JUNGLE', 'MIDDLE'])
    expect(advise({ ...open, log: [...rest, ...pick('us', 'Gnar')] }).blind!.lanes.map(({ role }) => role)).toEqual(['JUNGLE', 'MIDDLE'])
    expect(advise({ ...open, log: [...rest, ...pick('them', 'Lee')] }).blind!.lanes.map(({ role }) => role)).toEqual(['TOP', 'MIDDLE'])
  })

  it('@spec DRAFT-020.S3 is not there with one open role, or when every open role can answer', () => {
    expect(advise({ ...open, log: pick('us', 'Jinx', 'Leona', 'Vi', 'Ahri') }).blind).toBeNull()
    expect(advise({ ...open, log: [...pick('us', 'Jinx', 'Leona', 'Vi'), ...pick('them', 'Darius', 'Yone')] }).blind).toBeNull()
  })

  it('@spec DRAFT-020.S4 the choice is part of the game, and no other role can stand there', () => {
    const game: FixtureGame = { number: 1, first: 'us', result: null, log: [], roles: {}, notes: {} }
    expect(isSaneGame({ ...game, blind: 'TOP' }, [])).toBe(true)
    expect(isSaneGame({ ...game, blind: 'CARRY' as Role }, [])).toBe(false)
  })

  it('@spec DRAFT-020.S5 jungle or bot go early beside top or mid, unless countered in 65% or more', () => {
    const early = advise({ ...open, log: rest })
    // Ahri is safer than Vi, and Vi is named all the same.
    const chance = (role: Role) => early.blind!.lanes.find((lane) => lane.role === role)!.safest!.chance
    expect(chance('MIDDLE')).toBeLessThan(chance('JUNGLE'))
    expect(chance('JUNGLE')).toBeLessThan(0.65)
    expect(early.blind!.proposed).toEqual({ role: 'JUNGLE', why: 'early' })
    const countered = advise({ ...open, matchups: [open.matchups![0]!, open.matchups![1]!, ['Vi', 'JUNGLE', 'Lee', 'JUNGLE', -8]], log: rest })
    expect(countered.blind!.proposed).toEqual({ role: 'MIDDLE', why: 'safest' })
  })

  it('@spec DRAFT-020.S1 without any counter number nothing is proposed for top against mid', () => {
    const { blind } = advise({ ...open, matchups: [], log: [...rest, ...pick('us', 'Vi')] })
    expect(blind!.proposed).toBeNull()
    expect(blind!.lanes).toHaveLength(2)
  })
})

describe('the last two bans and the blind lane', () => {
  /** Their top laner knows three champions, two of them far ahead of Gnar. */
  const lane: Setting = {
    us: { ...plays('A', 'TOP', 'Gnar'), ...plays('B', 'MIDDLE', 'Ahri') },
    them: { ...plays('X', 'TOP', 'Darius', 'Fiora', 'Sett'), ...plays('Y', 'MIDDLE', 'Yone') },
    matchups: [
      ['Gnar', 'TOP', 'Darius', 'TOP', -3],
      ['Gnar', 'TOP', 'Fiora', 'TOP', -5],
      ['Gnar', 'TOP', 'Sett', 'TOP', -1],
    ],
    log: pick('us', 'Jinx', 'Leona', 'Vi'),
  }
  const top = (advice: DraftAdvice) => advice.blind!.lanes.find(({ role }) => role === 'TOP')!

  it('@spec DRAFT-021.S1 their champions by how far they are ahead of our best one, from 2 points, with the chance', () => {
    const { best, bans, protect } = top(advise(lane))
    expect([best!.name, protect]).toEqual(['Gnar', true])
    expect(names(bans)).toEqual(['Fiora', 'Darius'])
    expect(bans[0]!.ahead).toBeCloseTo(5, 5)
    expect(bans[0]!.chance).toBeGreaterThan(0.2)
  })

  it('@spec DRAFT-021.S1 our best one is ranked without the open lane, so that a champion they counter hard is still protected', () => {
    const setting: Setting = {
      ...lane,
      us: { TOP: person('A', [...record('Gnar', 30, 24), ...record('Ornn', 30, 15)]), ...plays('B', 'MIDDLE', 'Ahri') },
      them: { ...plays('X', 'TOP', 'Darius'), ...plays('Y', 'MIDDLE', 'Yone'), ...plays('Z', 'JUNGLE', 'Lee') },
      matchups: [['Gnar', 'TOP', 'Darius', 'TOP', -20], ['Ornn', 'TOP', 'Darius', 'TOP', 3]],
      log: pick('us', 'Jinx', 'Leona', 'Vi'),
    }
    // Against what they probably take, Ornn ranks first; the ban is for Gnar.
    expect(advise(setting).picks.find(({ role }) => role === 'TOP')!.options[0]!.champion.name).toBe('Ornn')
    expect(top(advise(setting)).best!.name).toBe('Gnar')
    expect(names(top(advise(setting)).bans)).toEqual(['Darius'])
    // What their known picks do to it counts.
    const known = { ...setting, matchups: [...setting.matchups!, ['Gnar', 'TOP', 'Lee', 'JUNGLE', -30]] as Setting['matchups'], log: [...setting.log!, ...pick('them', 'Lee')] }
    expect(top(advise(known)).best!.name).toBe('Ornn')
  })

  it('@spec DRAFT-021.S3 nothing is listed when nothing reaches 2 points', () => {
    expect(top(advise({ ...lane, matchups: [['Gnar', 'TOP', 'Sett', 'TOP', -1.9]] })).bans).toEqual([])
  })

  it('@spec DRAFT-021.S4 once their player of the role has picked, the lane is no longer protected', () => {
    const advice = advise({ ...lane, log: [...lane.log!, ...pick('them', 'Darius')] })
    expect(advice.blind!.lanes.map(({ role }) => role)).not.toContain('TOP')
  })

  it('@spec DRAFT-021.S5 support from 50%, jungle and bot from 65%, top and mid always', () => {
    expect(['TOP', 'MIDDLE', 'UTILITY', 'JUNGLE', 'BOTTOM'].map((role) => needsProtection(role as Role, 0.494))).toEqual([true, true, false, false, false])
    expect([needsProtection('UTILITY', 0.5), needsProtection('JUNGLE', 0.64), needsProtection('JUNGLE', 0.65), needsProtection('BOTTOM', 0.65)]).toEqual([true, false, true, true])
    expect([needsProtection('UTILITY', null), needsProtection('TOP', null)]).toEqual([false, true])
    const jungle = (points: number, games?: number) =>
      advise({
        us: { ...plays('C', 'JUNGLE', 'Vi'), ...plays('B', 'MIDDLE', 'Ahri') },
        them: { ...plays('Z', 'JUNGLE', 'Lee', 'Elise'), ...plays('Y', 'MIDDLE', 'Yone') },
        matchups: [['Vi', 'JUNGLE', 'Lee', 'JUNGLE', points, games]],
        log: pick('us', 'Jinx', 'Leona'),
      }).blind!.lanes.find(({ role }) => role === 'JUNGLE')!
    expect(jungle(-8)).toMatchObject({ protect: true, bans: [{ champion: { name: 'Lee' } }] })
    expect(jungle(-4, 5_000)).toMatchObject({ chance: null, protect: false, bans: [] })
  })
})

describe('good into our comp', () => {
  const ours = pick('us', 'Gnar', 'Vi', 'Jinx')
  const comp: Setting = {
    us: { ...plays('A', 'TOP', 'Gnar'), ...plays('B', 'JUNGLE', 'Vi'), ...plays('C', 'BOTTOM', 'Jinx') },
    them: plays('Y', 'MIDDLE', 'Zed', 'Yone'),
    matchups: [
      ['Zed', 'MIDDLE', 'Gnar', 'TOP', 0.2],
      ['Zed', 'MIDDLE', 'Vi', 'JUNGLE', 0.5],
      ['Zed', 'MIDDLE', 'Jinx', 'BOTTOM', 1.4],
    ],
    log: ours,
  }

  it('@spec DRAFT-021.S2 what adds up to 2 points into our picks is listed, with those it is good against, the best first', () => {
    const [zed, ...others] = advise(comp).comp
    expect(others).toEqual([])
    expect(zed).toMatchObject({ champion: { name: 'Zed' }, role: 'MIDDLE', player: { name: 'Y' } })
    expect(zed!.into.map(({ role, champion }) => `${role} ${champion.name}`)).toEqual(['BOTTOM Jinx', 'JUNGLE Vi'])
    // Under 2 points together, however many it is good against.
    expect(advise({ ...comp, matchups: [...comp.matchups!.slice(0, 2), ['Zed', 'MIDDLE', 'Jinx', 'BOTTOM', 1.2]] }).comp).toEqual([])
  })

  it('@spec DRAFT-021.S2 needs a public number against three of our picks', () => {
    expect(advise({ ...comp, matchups: [['Zed', 'MIDDLE', 'Vi', 'JUNGLE', 3], ['Zed', 'MIDDLE', 'Jinx', 'BOTTOM', 3]] }).comp).toEqual([])
  })

  it('@spec DRAFT-021.S2 only what is taken with 10% or more by a player with an open role', () => {
    const rare = { MIDDLE: person('Y', [...record('Yone', 100, 50, 'MIDDLE'), ...record('Zed', 3, 1, 'MIDDLE')]) }
    expect(advise({ ...comp, them: rare }).comp).toEqual([])
    expect(advise({ ...comp, log: [...ours, ...pick('them', 'Yone')] }).comp).toEqual([])
  })
})

describe('the kind of a ban', () => {
  const kinds = (advice: DraftAdvice, name: string) => advice.ban.find(({ champion }) => champion.name === name)?.kinds
  const setting: Setting = {
    us: plays('A', 'TOP', 'Gnar'),
    them: { TOP: person('X', [...record('Darius', 40, 30), ...record('Teemo', 20, 4)]) },
    matchups: [['Gnar', 'TOP', 'Darius', 'TOP', -4]],
    stats: [['Darius', 'TOP', 40_000, 53]],
  }

  it('@spec DRAFT-014.S4 against one player, strong in this patch and for our first pick, in this order', () => {
    expect(kinds(advise(setting), 'Darius')).toEqual(['target', 'op', 'protect'])
    expect(kinds(advise({ ...setting, stats: [], matchups: [] }), 'Darius')).toEqual(['target'])
  })

  it('@spec DRAFT-014.S4 a first pick in jungle or bot is protected only when it is countered in 65% or more', () => {
    const jungle = (points: number, games?: number) =>
      kinds(advise({ us: plays('C', 'JUNGLE', 'Vi'), them: { JUNGLE: person('Z', [...record('Lee', 40, 30, 'JUNGLE'), ...record('Elise', 20, 4, 'JUNGLE')]) }, matchups: [['Vi', 'JUNGLE', 'Lee', 'JUNGLE', points, games]] }), 'Lee')
    expect(jungle(-8)).toContain('protect')
    // Behind by 2 points, but with these games nobody can say how often it is countered.
    expect(jungle(-4, 5_000)).toEqual(['target'])
  })
})
