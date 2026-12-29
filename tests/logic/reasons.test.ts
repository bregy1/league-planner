import { describe, expect, it } from 'vitest'
import type { Option } from '../../src/core/advice'
import type { Role } from '../../src/core/match'
import { reasonsOf } from '../../src/core/reasons'
import { named } from './sides'

const picked = (name: string, role: Role, value: number | null): Option['against'][number] => ({ role, picked: named(name), probably: [], expected: false, value })
const open = (role: Role, value: number | null = null): Option['against'][number] => ({ role, picked: null, probably: [named('Zed')], expected: true, value })
const kinds = (option: Pick<Option, 'plays' | 'strong' | 'against'>) => reasonsOf(option, 'MIDDLE').map(({ kind }) => kind)
const known = picked('Viktor', 'MIDDLE', 0)

describe('why a champion is recommended', () => {
  it('@spec DRAFT-012.S6 the most important reason comes first, and small ones are left out', () => {
    expect(kinds({ plays: 2, strong: 0.4, against: [picked('Viktor', 'MIDDLE', 3)] })).toEqual(['good', 'plays'])
    expect(kinds({ plays: 4, strong: 1.2, against: [picked('Viktor', 'MIDDLE', 3)] })).toEqual(['plays', 'good', 'strong'])
  })

  it('@spec DRAFT-012.S6 what speaks against it is said as well, and never more than three sentences', () => {
    const option = { plays: 4, strong: 3, against: [picked('Viktor', 'JUNGLE', 2), picked('Darius', 'TOP', -2), open('MIDDLE')] }
    expect(kinds(option)).toEqual(['plays', 'hard', 'blind'])
    expect(kinds({ plays: -3, strong: 5, against: [picked('Viktor', 'MIDDLE', -1.5)] })).toEqual(['strong', 'playsBadly'])
  })

  it('@spec DRAFT-012.S6 names the two picked enemies that count most, not a guess', () => {
    const against = [picked('Darius', 'TOP', 1), picked('Viktor', 'MIDDLE', 3), picked('Lux', 'UTILITY', 2), open('BOTTOM', 9)]
    const [first] = reasonsOf({ plays: 0, strong: 0, against }, 'MIDDLE')
    expect(first).toEqual({ kind: 'good', enemies: [{ champion: named('Viktor'), role: 'MIDDLE' }, { champion: named('Lux'), role: 'UTILITY' }] })
  })

  it('@spec DRAFT-012.S7 it is a blind pick while the opponent of the same role is open', () => {
    expect(kinds({ plays: 2, strong: 0, against: [open('MIDDLE')] })).toEqual(['plays', 'blind'])
    expect(kinds({ plays: 2, strong: 0, against: [known, open('TOP')] })).toEqual(['plays'])
  })

  it('@spec DRAFT-012.S6 many small advantages are called that', () => {
    expect(kinds({ plays: 0.9, strong: 0.8, against: [picked('Viktor', 'MIDDLE', 0.7)] })).toEqual(['small'])
  })

  it('@spec DRAFT-012.S6 speaks of advantages only when there are some', () => {
    expect(kinds({ plays: -3, strong: 0, against: [] })).toEqual(['playsBadly'])
    expect(kinds({ plays: 0, strong: 0, against: [] })).toEqual(['even'])
    expect(kinds({ plays: -0.5, strong: 0.2, against: [open('MIDDLE')] })).toEqual(['blind'])
  })
})
