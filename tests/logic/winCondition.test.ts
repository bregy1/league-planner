import { describe, expect, it } from 'vitest'
import type { DraftAdvice, Place } from '../../src/core/advice'
import type { ComparePlayer } from '../../src/core/compare'
import { laningOf, type DraftLabel, type LaneSum, type Picks } from '../../src/core/laning'
import { ROLES, type Role } from '../../src/core/match'
import type { Trait } from '../../src/core/traits'
import { DRAKES, jungleOf, LANES_WON, winConditionOf } from '../../src/core/winCondition'
import { champions, named, NOW, person, record, strengthOf, value } from './sides'

const OURS = ['Malphite', 'Vi', 'Ahri', 'Jinx', 'Leona']
const THEIRS = ['Gnar', 'Elise', 'Zed', 'Ashe', 'Lulu']
const five = (names: string[]) => Object.fromEntries(ROLES.map((role, i) => [role, named(names[i]!).id])) as Picks

interface Setting {
  /** Won minus lost out of 100 games, by champion; all others are even. `few`: 5 games only. */
  lead?: Record<string, number>
  minions?: Record<string, number>
  few?: string[]
  labels?: Record<string, DraftLabel[]>
}
/** Every champion has 100 games in its role, and every role enough others that even it out. */
function known({ lead = {}, minions = {}, few = [], labels = {} }: Setting = {}) {
  const sums: LaneSum[] = [OURS, THEIRS].flatMap((names) =>
    names.map((name, i): LaneSum => {
      const games = few.includes(name) ? 5 : 100
      const by = lead[name] ?? 0
      return { championId: named(name).id, role: ROLES[i]!, games, won: 18 + by / 2, lost: 18 - by / 2, ahead: (minions[name] ?? 0) * 120 }
    }),
  )
  // Keeps the average of each role at nothing.
  for (const role of ROLES) {
    const own = sums.filter((sum) => sum.role === role)
    const total = (key: 'won' | 'lost' | 'ahead') => own.reduce((all, sum) => all + sum[key], 0)
    sums.push({ championId: 999, role, games: 100, won: total('lost'), lost: total('won'), ahead: -total('ahead') })
  }
  return laningOf(sums, new Map(Object.entries(labels).map(([name, each]) => [named(name).id, new Set(each)])))
}
const jungle = (setting: Setting) => jungleOf(known(setting), five(OURS), five(THEIRS))
const way = (setting: Setting, lane: string) => jungle(setting).ways.find((each) => each.lane === lane)!

describe('the jungle gameplan', () => {
  it('@spec SCOUT-043.S1 countergank where we lose and it is volatile or they set up ganks, and that comes first', () => {
    const setting: Setting = { lead: { Zed: 30 }, labels: { Zed: ['volatile'], Ahri: ['volatile'], Malphite: ['hard-cc', 'scales'] } }
    const [first, second] = jungle(setting).ways
    expect(first).toMatchObject({ lane: 'MIDDLE', call: 'countergank', reasons: [{ key: 'losing', origin: 'tested' }, { key: 'volatile', origin: 'label' }] })
    expect(second).toMatchObject({ lane: 'TOP', call: 'gank' })
    expect(way({ lead: { Zed: 30 }, labels: { Zed: ['gank-setup'] } }, 'MIDDLE')).toMatchObject({ call: 'countergank', reasons: [{}, { key: 'enemy-setup', who: [{ side: 'them', role: 'MIDDLE' }] }] })
    expect(way({ lead: { Zed: 30 } }, 'MIDDLE').call).toBe('free')
  })

  it('@spec SCOUT-043.S2 gank with two reasons or more', () => {
    const found = way({ minions: { Malphite: 8 }, labels: { Malphite: ['hard-cc'] } }, 'TOP')
    expect(found).toMatchObject({ call: 'gank', reasons: [{ key: 'prio', origin: 'tested' }, { key: 'cc', origin: 'label', who: [{ side: 'us', role: 'TOP' }] }] })
  })

  it('@spec SCOUT-043.S3 @spec SCOUT-043.S4 cover with prio and no second reason, else only if free', () => {
    expect(way({ minions: { Malphite: 8 } }, 'TOP').call).toBe('cover')
    expect(way({ labels: { Malphite: ['hard-cc'] } }, 'TOP').call).toBe('free')
    expect(way({}, 'TOP')).toEqual({ lane: 'TOP', call: 'free', reasons: [] })
  })

  it('@spec SCOUT-043.S6 too few games and no label: nothing is said', () => {
    expect(way({ few: ['Gnar'] }, 'TOP')).toEqual({ lane: 'TOP', call: null, reasons: [] })
    expect(jungle({ few: ['Gnar'] }).ways.at(-1)!.lane).toBe('TOP')
  })

  it('@spec SCOUT-043.S5 who of the junglers wins early', () => {
    expect(jungle({ lead: { Vi: 30 } }).early).toMatchObject({ side: 'us' })
    expect(jungle({ lead: { Elise: 30 } }).early).toMatchObject({ side: 'them' })
    expect(jungle({}).early).toMatchObject({ side: null, call: 'even' })
    expect(jungle({ few: ['Vi'] }).early).toBeNull()
  })

  it('@spec SCOUT-043.S5 the first drake from bot, jungle and mid by weight, or a coinflip', () => {
    // A lead of 2 × n in 100 games is a difference of n points.
    const drake = (lead: Record<string, number>) => jungle({ lead }).firstDrake
    expect(drake({ Jinx: 6 })).toMatchObject({ side: null, right: null })
    expect(drake({ Jinx: 10 })).toMatchObject({ side: 'us', right: 57 })
    expect(drake({ Jinx: 18 })).toMatchObject({ side: 'us', right: 59 })
    expect(drake({ Ashe: 30 })).toMatchObject({ side: 'them', right: 61 })
    // Mid counts less than half.
    expect(drake({ Ahri: 16 })).toMatchObject({ side: null })
    // Top not at all.
    expect(drake({ Malphite: 60 })).toMatchObject({ side: null })
    expect(jungle({ few: ['Ahri'] }).firstDrake).toBeNull()
  })
})

type Matchup = [role: Role, own: string, enemy: string, points: number, enemyRole: Role]
interface Game extends Setting {
  players?: { us?: Partial<Record<Role, ComparePlayer>>; them?: Partial<Record<Role, ComparePlayer>> }
  matchups?: Matchup[]
  general?: Record<string, number>
  can?: Partial<Record<Trait, string[]>>
  ownResults?: boolean
  us?: (string | null)[]
}
function run({ players = {}, matchups = [], general = {}, can = {}, ownResults = true, us = OURS, ...setting }: Game = {}) {
  const side = (of: 'us' | 'them', picks: (string | null)[]) =>
    ROLES.map((role, i): Place => {
      const player = players[of]?.[role]
      return { role, player: player ? { id: player.id, name: player.name } : null, champion: picks[i] ? named(picks[i]) : null, pick: i + 1, fixed: false, unsure: false, likely: [] }
    })
  const places: DraftAdvice['places'] = { us: side('us', us), them: side('them', THEIRS) }
  const traits = new Map([...OURS, ...THEIRS].map((name) => [named(name).id, new Set<Trait>()]))
  for (const [trait, names] of Object.entries(can)) for (const name of names) traits.get(named(name).id)!.add(trait as Trait)
  const lanes = ROLES.map((role) => ({ role, us: players.us?.[role] ?? null, them: players.them?.[role] ?? null }))
  const input = { lanes, values: matchups.map(([role, own, enemy, points, opponentRole]) => ({ ...value(own, enemy, points, 0, role), opponentRole })), strength: strengthOf(general), champions, now: NOW, ownResults }
  return winConditionOf(input, places, traits, known(setting))
}
/** Everybody is as strong as the next one, so that every champion can be judged. */
const even = Object.fromEntries([...OURS, ...THEIRS].map((name) => [name, 0]))
/** The public numbers of one champion against all five of the other side, the same for each. */
function matched(own: string, points: number) {
  const [mine, others] = OURS.includes(own) ? [OURS, THEIRS] : [THEIRS, OURS]
  const role = ROLES[mine.indexOf(own)]!
  return others.map((enemy, i): Matchup => [role, own, enemy, points, ROLES[i]!])
}
/** Three champions of each side with numbers against all five. */
const judged = (points: Record<string, number> = {}) => ['Ahri', 'Jinx', 'Vi', 'Zed', 'Ashe', 'Elise'].flatMap((name) => matched(name, points[name] ?? 0))

describe('how we win and how we lose', () => {
  it('has the numbers that were counted', () => {
    expect(LANES_WON).toEqual([69, 86, 94])
    expect(DRAKES).toEqual([5, 24, 56, 71, 88])
  })

  it('@spec SCOUT-044.S1 nothing before the tenth pick', () => {
    expect(run({ us: ['Malphite', 'Vi', 'Ahri', 'Jinx', null] })).toBeNull()
  })

  it('@spec SCOUT-044.S1 @spec SCOUT-026.S3 without a clear plan: outscale, tempo, or one lane more', () => {
    expect(run({ labels: { Jinx: ['scales'] } })!.win).toMatchObject({ headline: { kind: 'outscale' }, points: [{ kind: 'scaling', side: 'us', origin: 'label', who: [{ role: 'BOTTOM' }] }] })
    expect(run({ labels: { Ashe: ['scales'] } })!.win.headline).toEqual({ kind: 'tempo' })
    expect(run()!.win).toMatchObject({ headline: { kind: 'one-lane' }, points: [{ kind: 'scaling', side: null, winRate: 69 }] })
  })

  it('@spec SCOUT-044.S1 @spec SCOUT-026.S1 with a clear plan it is the headline, and theirs is to be stopped', () => {
    const found = run({ can: { fight: ['Malphite', 'Vi', 'Leona'], front: ['Malphite'], catch: ['Elise', 'Zed'] } })!
    expect(found.win.headline).toMatchObject({ kind: 'plan', plan: { plan: { kind: 'fight' } } })
    expect(found.lose.points).toMatchObject([{ kind: 'stop', plan: { plan: { kind: 'catch' } } }])
  })

  it('@spec SCOUT-044.S2 through the one with the best results and matchups, who is neither front line nor protector', () => {
    const players = { us: { BOTTOM: person('B', record('Jinx', 40, 30, 'BOTTOM')) } }
    const found = run({ players, matchups: judged({ Ahri: 0.5 }), general: even })!
    expect(found.win.points[1]).toMatchObject({ kind: 'through', best: { playerId: 'B', role: 'BOTTOM', record: { games: 40, wins: 30 }, matchups: 0 } })
    // With a front line or peel somebody is not the one, and without own results they do not count.
    const tank = run({ players, matchups: judged({ Ahri: 0.5 }), general: even, labels: { Jinx: ['protect'] } })!
    expect(tank.win.points[1]).toMatchObject({ best: { role: 'MIDDLE', record: null } })
    expect(run({ players, matchups: judged({ Ahri: 0.5 }), general: even, ownResults: false })!.win.points[1]).toMatchObject({ best: { role: 'MIDDLE' } })
  })

  it('@spec SCOUT-044.S3 names a winning lane as our best', () => {
    expect(run({ lead: { Ahri: 30 } })!.win.points).toContainEqual({ kind: 'best-lane', origin: 'tested', lane: 'MIDDLE', call: 'hard-winning' })
    expect(run()!.win.points.map(({ kind }) => kind)).toEqual(['scaling'])
  })

  it('@spec SCOUT-044.S4 their best one fed is the headline, and from 4 points with better matchups can carry alone', () => {
    const found = run({ matchups: judged({ Zed: 1 }), general: even })!
    expect(found.lose.headline).toMatchObject({ kind: 'fed', best: { side: 'them', role: 'MIDDLE', value: expect.closeTo(5), canCarry: true } })
    expect(run({ matchups: judged({ Zed: 0.5 }), general: even })!.lose.headline).toMatchObject({ best: { canCarry: false } })
  })

  it('@spec SCOUT-044.S5 a losing lane and a second one, and their drakes', () => {
    const found = run({ lead: { Ashe: 30 } })!
    expect(found.lose.points).toEqual([
      { kind: 'two-lanes', origin: 'tested', lane: 'BOTTOM', left: 14 },
      { kind: 'drakes', origin: 'tested', three: 71, soul: 88 },
    ])
  })

  it('@spec SCOUT-044.S6 says what is not known instead of guessing', () => {
    const found = run({ few: ['Gnar'] })!
    expect(found.unknown).toEqual(['our-best', 'their-best', 'lanes'])
    expect(found.lose.headline).toBeNull()
    expect(found.win.points.map(({ kind }) => kind)).toEqual(['scaling'])
    // One who can be judged is not the best of five.
    expect(run({ matchups: matched('Zed', 2) })!.unknown).toContain('their-best')
  })
})
