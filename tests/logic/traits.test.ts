import { describe, expect, it } from 'vitest'
import { traitsByChampion, traitsOf, type Kit } from '../../src/core/traits'

/** A champion that is not in the table of corrections, and is good at nothing. */
const kit = (change: Partial<Kit>): Kit => ({ championId: 5_000, tags: ['Mobile'], damage: 3, durability: 1, crowdControl: 1, ranged: false, ...change })
const can = (change: Partial<Kit>) => [...(traitsOf(kit(change)) ?? ['unknown'])]

describe('what a champion can do', () => {
  it('@spec SCOUT-028.S1 follows from the tags and ratings of the source', () => {
    expect(can({})).toEqual([])
    expect(can({ tags: ['Initiator', 'Crowd Control'], durability: 3, crowdControl: 3 })).toEqual(['fight', 'front'])
    expect(can({ tags: ['Dive', 'Burst'], crowdControl: 2 })).toEqual(['fight'])
    expect(can({ tags: ['Dive', 'Burst'], crowdControl: 1 })).toEqual([])
    expect(can({ tags: ['Burst', 'Long Range'], crowdControl: 2, ranged: true })).toEqual(['catch', 'afar'])
    expect(can({ tags: ['Burst'], crowdControl: 2 })).toEqual([])
    expect(can({ tags: ['Duelist', 'Mobile'] })).toEqual(['split'])
    // Those go into the fight with the others.
    expect(can({ tags: ['Dive', 'Duelist'] })).toEqual([])
    expect(can({ tags: ['Ally Protection'], damage: 1, ranged: true })).toEqual(['protect'])
    expect(can({ tags: ['Hypercarry', 'Auto-attack'], ranged: true })).toEqual(['late'])
  })

  it('@spec SCOUT-028.S2 nothing is known about a champion without tags, unless it was filled in by hand', () => {
    expect(traitsOf(kit({ tags: [] }))).toBeNull()
    const [zaahen, braum] = [904, 201]
    expect(can({ championId: zaahen, tags: [] })).toEqual(['split'])
    // Without the correction Braum would start fights and protect nobody.
    expect(can({ championId: braum, tags: ['Durable', 'Crowd Control'], durability: 2, crowdControl: 3 })).toEqual(['front', 'protect'])
    expect([...traitsByChampion([kit({ tags: [] }), kit({ championId: 5_001 })]).keys()]).toEqual([5_001])
  })
})
