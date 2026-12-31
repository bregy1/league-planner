import { describe, expect, it } from 'vitest'
import type { DraftAdvice, Place } from '../../src/core/advice'
import type { ComparePlayer } from '../../src/core/compare'
import { laningOf, type LaneSum } from '../../src/core/laning'
import { ROLES, type Role } from '../../src/core/match'
import { plansOfTen } from '../../src/core/tenPicks'
import type { Trait } from '../../src/core/traits'
import { champions, named, NOW, person, record, strengthOf, value } from './sides'

type Five = [top: string, jungle: string, mid: string, bot: string, support: string]
const OURS: Five = ['Malphite', 'Vi', 'Ahri', 'Jinx', 'Leona']
const THEIRS: Five = ['Gnar', 'Elise', 'Zed', 'Ashe', 'Lulu']
interface Setting {
  us?: (string | null)[]
  them?: (string | null)[]
  players?: { us?: Partial<Record<Role, ComparePlayer>>; them?: Partial<Record<Role, ComparePlayer>> }
  matchups?: [role: Role, own: string, enemy: string, points: number][]
  general?: Record<string, number>
  can?: Partial<Record<Trait, string[]>>
  ownResults?: boolean
  /** Lanes on the map: won minus lost out of 100 games, by champion. Without it the map knows nothing. */
  map?: Record<string, number>
}
function onMap(lead: Record<string, number> | undefined, us: (string | null)[], them: (string | null)[]) {
  const sums = lead
    ? [us, them].flatMap((names) => names.map((name, i): LaneSum => ({ championId: named(name!).id, role: ROLES[i]!, games: 100, won: 18 + (lead[name!] ?? 0) / 2, lost: 18 - (lead[name!] ?? 0) / 2, ahead: 0 })))
    : []
  return laningOf(sums, new Map())
}
function run({ us = OURS, them = THEIRS, players = {}, matchups = [], general = {}, can = {}, ownResults = true, map }: Setting = {}) {
  const five = (side: 'us' | 'them', picks: (string | null)[]) =>
    ROLES.map((role, i): Place => {
      const player = players[side]?.[role]
      return { role, player: player ? { id: player.id, name: player.name } : null, champion: picks[i] ? named(picks[i]) : null, pick: i + 1, fixed: false, unsure: false, likely: [] }
    })
  const places: DraftAdvice['places'] = { us: five('us', us), them: five('them', them) }
  const traits = new Map([...OURS, ...THEIRS, ...us, ...them].flatMap((name) => (name ? [[named(name).id, new Set<Trait>()]] : [])))
  for (const [trait, names] of Object.entries(can)) for (const name of names) traits.get(named(name).id)?.add(trait as Trait)
  const lanes = ROLES.map((role) => ({ role, us: players.us?.[role] ?? null, them: players.them?.[role] ?? null }))
  return plansOfTen({ lanes, values: matchups.map(([role, own, enemy, points]) => value(own, enemy, points, 0, role)), strength: strengthOf(general), champions, now: NOW, ownResults }, places, traits, onMap(map, us, them))
}
const can = { fight: ['Malphite', 'Vi', 'Leona', 'Elise'], front: ['Malphite'], protect: ['Lulu'] }

describe('how to win with the ten picks', () => {
  it('@spec SCOUT-026.S1 @spec SCOUT-026.S10 the numbers are those of the ten champions, which stand in the place of a player nobody knows', () => {
    const { ours, theirs } = run({ can })!
    expect(ours).toMatchObject({
      clear: true,
      plan: { kind: 'fight' },
      reasons: [{ kind: 'fights', mine: 3, theirs: 1 }, { kind: 'can', trait: 'front', who: [{ id: null, name: 'Malphite', role: 'TOP' }] }, { kind: 'nobody', trait: 'front' }],
    })
    expect(theirs.clear).toBe(false)
    expect(run({ can, players: { us: { TOP: person('A', []) } } })!.ours.reasons[1]).toMatchObject({ who: [{ id: 'A', name: 'A' }] })
  })

  it('@spec SCOUT-026.S11 without the tenth pick there is no plan, and another pick is another plan', () => {
    expect(run({ us: ['Malphite', 'Vi', 'Ahri', 'Jinx', null], can })).toBeNull()
    expect(run({ them: ['Gnar', null, 'Zed', 'Ashe', 'Lulu'], can })).toBeNull()
    expect(run({ us: ['Fiora', 'Diana', 'Ahri', 'Jinx', 'Leona'], can })!.ours).toMatchObject({ clear: false })
    // The same champion in another role: only a bot with a carry is one to protect.
    const carry = { late: ['Jinx'], protect: ['Leona'], front: ['Malphite'] }
    expect(run({ can: carry })!.ours.plan).toMatchObject({ kind: 'carry', who: { name: 'Jinx' } })
    expect(run({ us: ['Malphite', 'Vi', 'Jinx', 'Ahri', 'Leona'], can: carry })!.ours.plan?.kind).not.toBe('carry')
  })

  it('@spec SCOUT-026.S9 a lane the map calls lost is never ahead, for neither side', () => {
    const general = { Malphite: 0, Gnar: 0 }
    const plan = (side: 'ours' | 'theirs', champion: string, points: number, map?: Record<string, number>) =>
      run({ can: { split: [champion] }, general, matchups: [['TOP', 'Malphite', 'Gnar', points]], ...(map ? { map } : {}) })![side]
    expect(plan('ours', 'Malphite', 3).plan).toMatchObject({ kind: 'side' })
    expect(plan('ours', 'Malphite', 3, { Gnar: 30 })).toMatchObject({ plan: null, reasons: [] })
    expect(plan('theirs', 'Gnar', -3).plan).toMatchObject({ kind: 'side' })
    expect(plan('theirs', 'Gnar', -3, { Malphite: 30 })).toMatchObject({ plan: null, reasons: [] })
  })

  it('@spec SCOUT-026.S9 what the players usually play does not count', () => {
    const usual = { us: { TOP: person('A', record('Ornn', 80, 40)) } }
    expect(run({ can: { ...can, late: ['Ornn'] }, players: usual })!.ours).toMatchObject({ plan: { kind: 'fight' }, reasons: [{ mine: 3 }, {}, {}] })
  })

  it('@spec SCOUT-026.S9 a lane is ahead by strength, matchup and how well each plays the pick', () => {
    const top = (setting: Setting) => run({ can: { split: ['Malphite'] }, ...setting })!.ours
    const matchups: Setting['matchups'] = [['TOP', 'Malphite', 'Gnar', 1.5]]
    const general = { Malphite: 1, Gnar: -0.5 }
    expect(top({ matchups, general })).toMatchObject({ plan: { kind: 'side', who: { name: 'Malphite' } }, reasons: [{ kind: 'split', points: 3, champion: { name: 'Malphite' } }, {}, {}] })
    // Nothing public is known about the lane.
    expect(top({ general: { Malphite: 5 } }).plan).toBeNull()

    const good = { us: { TOP: person('A', [...record('Malphite', 60, 42), ...record('Ornn', 60, 24)]) } }
    const points = (setting: Setting) => (top({ matchups, general, ...setting }).reasons[0] as { points: number }).points
    expect(points({ players: good })).toBeGreaterThan(4)
    // spec: SCOUT-034.S1
    expect(points({ players: good, ownResults: false })).toBe(3)
    // Three games say nothing about how well somebody plays it.
    expect(points({ players: { us: { TOP: person('A', [...record('Malphite', 3, 3), ...record('Ornn', 60, 24)]) } } })).toBe(3)
  })

  it('both teams are seen in the same way', () => {
    const matchups: Setting['matchups'] = [['TOP', 'Malphite', 'Gnar', 2], ['TOP', 'Gnar', 'Malphite', -4]]
    const players = { us: { TOP: person('A', [...record('Malphite', 60, 42), ...record('Ornn', 60, 24)]) } }
    const one = run({ matchups, can, players })!
    const turned = run({ us: THEIRS, them: OURS, matchups, can, players: { them: players.us } })!
    // Only we are warned about what the others do better.
    const calm = ({ reasons, ...plan }: typeof one.ours) => ({ ...plan, reasons: reasons.filter(({ kind }) => kind !== 'care').slice(0, 2) })
    expect(calm(turned.theirs)).toEqual(calm(one.ours))
    expect(calm(turned.ours)).toEqual(calm(one.theirs))
  })
})
