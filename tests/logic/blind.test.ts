import { describe, expect, it } from 'vitest'
import { blindOf, blindRates, blindWord } from '../../src/core/blind'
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

  it('@spec SCOUT-035.S1 SCOUT-035.S2 what to expect against the worst and the best of seven champions, and against exactly these', () => {
    const jax = of(wide('Jax'), 'Jax')
    // √6.5 points wide, and the highest of seven lies 1.35218 widths above the middle.
    expect(jax.range!.worst).toBeCloseTo(-3.4474, 3)
    expect(jax.range!.best).toBeCloseTo(3.4474, 3)
    // The same seven, added up in small steps.
    expect(jax.worstOf(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(id))).toBeCloseTo(-3.4474, 2)
    // Of one it is what is known about it, and of two a little below the worse one (Clark 1961).
    expect(jax.worstOf([id('E0')])).toBeCloseTo(-2.1667, 3)
    expect(jax.worstOf([id('E0'), id('E1')])).toBeCloseTo(-2.1741, 3)
    expect(jax.worstOf([id('Jax')])).toBeNull()
    expect(jax.games).toBe(20_000)
  })

  it('@spec SCOUT-035.S1 SCOUT-035.S3 as win rates, on top of how strong it is', () => {
    const jax = of(wide('Jax'), 'Jax')
    expect(blindRates(0, jax, [id('E0')])).toEqual({ usual: 50, blind: 46.6, answer: 53.4, foe: 47.8 })
    // 25 points are 1.0 in log-odds: 73.1%.
    expect(blindRates(25, jax, [])).toEqual({ usual: 73.1, blind: 70.3, answer: 75.7, foe: null })
    const few = of(wide('Jax', 499), 'Jax')
    expect(blindRates(null, jax, [id('E0')])).toEqual({ usual: null, blind: null, answer: null, foe: null })
    expect(blindRates(0, few, [id('E0'), id('Unknown')])).toEqual({ usual: 50, blind: null, answer: null, foe: null })
    // Nothing but chance: it does not matter who picks first.
    const shen = of(Array.from({ length: 20 }, (_, i) => matchup('Shen', `E${i}`, i % 2 ? 1 : -1, 1_000)), 'Shen')
    expect(blindRates(0, shen, [id('E0'), id('E1')])).toEqual({ usual: 50, blind: 50, answer: 50, foe: 50 })
  })

  it('@spec SCOUT-029.S3 under 35% it is a blind pick, from 65% on it waits, as the numbers are shown', () => {
    expect([0, 0.344, 0.345, 0.5, 0.644, 0.645, 1, null].map(blindWord)).toEqual(['blind', 'blind', null, null, null, 'wait', 'wait', null])
  })
})
