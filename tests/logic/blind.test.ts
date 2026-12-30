import { describe, expect, it } from 'vitest'
import { blindOf, blindWord } from '../../src/core/blind'
import type { StoredValue } from '../../src/core/counters'
import { named, value } from './sides'

const matchup = (own: string, enemy: string, points: number, games: number, change: Partial<StoredValue> = {}): StoredValue => ({ ...value(own, enemy, points, 0, 'TOP'), games, ...change })
/** Twenty opponents, half of them 3 points better and half 3 points worse, 20000 games in all. Chance alone explains 2.5 of the 9 points². */
const wide = (own: string, games = 1_000) => Array.from({ length: 20 }, (_, i) => matchup(own, `E${i}`, i % 2 ? 3 : -3, games))
const id = (name: string) => named(name).id
const of = (values: StoredValue[], name: string) => blindOf(values)(id(name), 'TOP')

describe('the chance of being countered', () => {
  // The expected numbers were worked out apart from the app, by adding up the bell curve in small steps.
  it('@spec SCOUT-029.S9 in general: at least one of seven champions beats it', () => {
    expect(of(wide('Jax'), 'Jax').general).toBeCloseTo(0.81856, 4)
    // Nothing but chance keeps them apart.
    expect(of(Array.from({ length: 20 }, (_, i) => matchup('Shen', `E${i}`, i % 2 ? 1 : -1, 1_000)), 'Shen').general).toBe(0)
  })

  it('@spec SCOUT-029.S9 against what one opponent knows', () => {
    const jax = of(wide('Jax'), 'Jax')
    expect(jax.against([id('E0')])).toBeCloseTo(0.54936, 4)
    expect(jax.against([id('E1')])).toBeCloseTo(0.00096, 4)
    expect(jax.against([id('E0'), id('E1')])).toBeCloseTo(0.54979, 4)
    // About a champion without a number the spread of all others says something.
    expect(jax.against([id('E0'), id('Unknown')])).toBeCloseTo(0.64687, 4)
    // They cannot take what we have taken, and somebody without a champion counters nothing.
    expect(jax.against([id('Jax'), id('E1')])).toBeCloseTo(0.00096, 4)
    expect(jax.against([id('Jax')])).toBeNull()
    expect(jax.against([])).toBeNull()
  })

  it('@spec SCOUT-029.S9 with fewer than 10000 games there is no general chance, and every champion of the opponent needs a number', () => {
    const few = of(wide('Jax', 499), 'Jax')
    expect(few.general).toBeNull()
    expect(of(wide('Jax', 500), 'Jax').general).not.toBeNull()
    expect(of([matchup('Jax', 'E0', -3, 1_000)], 'Jax').against([id('E0')])).toBeCloseTo(0.32736, 4)
    expect(few.against([id('E0'), id('Unknown')])).toBeNull()
    expect(of([], 'Jax')).toMatchObject({ general: null })
    expect(of([], 'Jax').against([id('E0')])).toBeNull()
  })

  it('takes the number from the page of the opponent, counts both sources once, and leaves other roles out', () => {
    const turned = of([matchup('E0', 'Jax', 3, 1_000)], 'Jax')
    expect(turned.against([id('E0')])).toBeCloseTo(0.32736, 4)
    const both = [...wide('Jax'), ...wide('Jax').map((each) => ({ ...each, source: 'lolalytics' as const }))]
    expect(of(both, 'Jax').general).toBeCloseTo(0.81856, 4)
    const jungle = [...wide('Jax'), matchup('Jax', 'E99', -30, 100_000, { opponentRole: 'JUNGLE' })]
    expect(of(jungle, 'Jax').general).toBeCloseTo(0.81856, 4)
  })

  it('@spec SCOUT-029.S3 under 35% it is a blind pick, from 65% on it waits, as the numbers are shown', () => {
    expect([0, 0.344, 0.345, 0.5, 0.644, 0.645, 1, null].map(blindWord)).toEqual(['blind', 'blind', null, null, null, 'wait', 'wait', null])
  })
})
