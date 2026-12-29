import { describe, expect, it } from 'vitest'
import { ROLES, type Role } from '../../src/core/match'
import { planOf, type PlanReason, type PlanSide, type Who } from '../../src/core/plan'
import type { Trait } from '../../src/core/traits'
import { named } from './sides'

const T: Record<string, Role> = { T: 'TOP', J: 'JUNGLE', M: 'MIDDLE', B: 'BOTTOM', S: 'UTILITY' }
const who = (letter: string): Who => ({ id: letter, name: letter, role: T[letter]! })
/** Who can do what, by the first letter of the role, and how far each lane is ahead. */
const side = (can: Partial<Record<Trait, string>>, lanes: Partial<Record<string, number>> = {}): PlanSide => ({
  can: (trait) => [...(can[trait] ?? '')].map(who),
  lanes: Object.entries(lanes).map(([letter, points]) => ({ who: who(letter), champion: named('Jax'), points: points! })),
})
const turned = (lanes: Partial<Record<string, number>>) => Object.fromEntries(Object.entries(lanes).map(([letter, points]) => [letter, -points!]))
function plan(mine: Partial<Record<Trait, string>>, theirs: Partial<Record<Trait, string>>, lanes: Partial<Record<string, number>> = {}, warn = true) {
  return planOf(side(mine, lanes), side(theirs, turned(lanes)), warn)
}
const says = (reasons: PlanReason[]) => reasons.map((reason) => ('trait' in reason ? `${reason.kind} ${reason.trait}` : reason.kind))
/** They can do everything a little, so that hardly any sign about them holds. */
const all = { fight: 'TJ', front: 'T', catch: 'M', split: 'T', protect: 'S', afar: 'B' }

describe('the table of plans', () => {
  it('@spec SCOUT-026.S1 fight as five', () => {
    const found = plan({ fight: 'TJS', front: 'T' }, { fight: 'J' })
    expect(found).toMatchObject({ clear: true, plan: { kind: 'fight', who: null } })
    expect(found.reasons).toEqual([{ kind: 'fights', mine: 3, theirs: 1 }, { kind: 'can', trait: 'front', who: [who('T')] }, { kind: 'nobody', trait: 'front' }])
    // As many of theirs start one, or nobody stands in front.
    expect(plan({ fight: 'TJ', front: 'T' }, { fight: 'JS', front: 'T', protect: 'S' }).clear).toBe(false)
    expect(plan({ fight: 'TJS' }, all).clear).toBe(false)
  })

  it('@spec SCOUT-026.S1 every other plan of the table holds with its needed signs', () => {
    const kind = (...input: Parameters<typeof plan>) => {
      const { clear, plan: found } = plan(...input)
      return clear ? [found!.kind, found!.who?.name ?? null] : null
    }
    expect(kind({ late: 'B', protect: 'S', front: 'T' }, all)).toEqual(['carry', 'B'])
    // Somebody else who gets strong late is not the carry of this plan.
    expect(kind({ late: 'M', protect: 'S', front: 'T' }, all)).toBeNull()
    expect(kind({ catch: 'MS' }, { ...all, protect: '' })).toEqual(['catch', null])
    expect(kind({ catch: 'MS' }, all)).toBeNull()
    expect(kind({ afar: 'MB' }, { ...all, fight: 'T' })).toEqual(['afar', null])
    expect(kind({ afar: 'MB' }, all)).toBeNull()
    expect(kind({ split: 'T' }, all, { T: 1 })).toEqual(['side', 'T'])
    expect(kind({ split: 'T' }, all, { T: 0.9, M: 1.5 })).toBeNull()
    expect(kind({}, all, { M: 2, J: 1, T: 0 })).toEqual(['lane', 'M'])
    expect(kind({}, all, { M: 2, J: 1.1, T: 0 })).toBeNull()
    expect(kind({}, all, { M: 1.9, J: 0 })).toBeNull()
  })

  it('@spec SCOUT-026.S2 the most signs win, then the order of the table, and the next one is for when it fails', () => {
    // Three signs of the side lane, and four of catching one.
    const lanes = { T: 1.5 }
    expect(plan({ catch: 'JMS', split: 'T' }, {}, lanes)).toMatchObject({ plan: { kind: 'catch' }, otherwise: { kind: 'side', who: { name: 'T' } } })
    // Three signs each.
    const tie = plan({ catch: 'MS', split: 'T' }, {}, lanes)
    expect(tie).toMatchObject({ plan: { kind: 'catch' }, otherwise: { kind: 'side' } })
    expect(plan({ catch: 'MS' }, {}).otherwise).toBeNull()
  })

  it('@spec SCOUT-026.S3 no plan with all needed signs: what comes closest', () => {
    // One sign is missing for the carry, and two for the fight.
    const found = plan({ late: 'B', protect: 'S' }, all)
    expect(found).toMatchObject({ clear: false, plan: { kind: 'carry', who: { name: 'B' } }, otherwise: null })
    expect(says(found.reasons)).toEqual(['can late', 'can protect', 'care fight'])
    // Nothing speaks for any of them, so none is close.
    expect(plan({}, all, {}, false)).toEqual({ clear: false, plan: null, reasons: [], otherwise: null })
    expect(says(plan({}, all).reasons)).toEqual(['care fight'])
  })

  it('@spec SCOUT-026.S3 a plan that nobody of ours can do is not close', () => {
    // Of theirs nobody protects, stands in front or starts fights, but that alone is no plan.
    expect(plan({}, {}).plan).toBeNull()
    expect(plan({ catch: 'M' }, {}).plan).toEqual({ kind: 'catch', who: null })
    expect(plan({ afar: 'M' }, { ...all, fight: 'T' }).plan).toEqual({ kind: 'afar', who: null })
    // A front line and nobody who starts a fight, or gets strong late behind it.
    expect(plan({ protect: 'S', front: 'T' }, all).plan).toBeNull()
    expect(plan({ fight: 'J', front: 'T' }, all).plan).toEqual({ kind: 'fight', who: null })
    // Nobody pushes, and no lane is clearly ahead.
    expect(plan({}, { ...all, fight: 'T' }, { T: 1.5, M: 1.4 }).plan).toBeNull()
    expect(plan({ split: 'T' }, all, { T: 0.5, M: -3 }).plan).toBeNull()
  })

  it('@spec SCOUT-026.S5 what they do better by two players is one of the three reasons', () => {
    const mine = { fight: 'TJS', front: 'T' }
    const found = plan(mine, { afar: 'MB', catch: 'S' })
    expect(says(found.reasons)).toEqual(['fights', 'can front', 'care afar'])
    expect(says(plan(mine, { afar: 'M', catch: 'S' }).reasons)).toEqual(['fights', 'can front', 'nobody front'])
    // The larger lead counts, and the plan of the other team is not warned.
    expect(says(plan(mine, { afar: 'MB', catch: 'JMS' }).reasons)).toContain('care catch')
    expect(says(plan(mine, { afar: 'MB' }, {}, false).reasons)).not.toContain('care afar')
  })

  it('@spec SCOUT-026 a lane is named with its number, and the jungle does not help itself', () => {
    const found = plan({}, all, { M: 3, J: 1 })
    expect(found.reasons).toEqual([
      { kind: 'ahead', who: who('M'), champion: named('Jax'), points: 3 },
      { kind: 'ahead', who: who('J'), champion: named('Jax'), points: 1 },
      { kind: 'care', trait: 'fight' },
    ])
    expect(plan({}, { ...all, fight: 'T' }, { J: 3 }).reasons).toHaveLength(1)
    expect(ROLES).toHaveLength(Object.keys(T).length)
  })
})
