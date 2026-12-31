import { expect, it } from 'vitest'
import { colourStrength } from '../../src/core/stats'

it('@spec STAT-026.S1 the colour of a win rate is at its strongest from 65% up and from 35% down', () => {
  expect(colourStrength(65, 200)).toBeCloseTo(200 / 210)
  expect(colourStrength(35, 200)).toBe(colourStrength(65, 200))
  expect(colourStrength(80, 200)).toBe(colourStrength(65, 200))
  expect(colourStrength(0, 200)).toBe(colourStrength(35, 200))
  expect(colourStrength(64, 200)).toBeLessThan(colourStrength(65, 200))
  // Ten games are worth half of it.
  expect(colourStrength(65, 10)).toBe(0.5)
})

it('@spec STAT-026.S2 few games do not shout louder than many', () => {
  expect(colourStrength(100, 2)).toBeCloseTo(2 / 12)
  expect(colourStrength(60, 80)).toBeCloseTo((10 / 15) * (80 / 90))
  expect(colourStrength(100, 2)).toBeLessThan(colourStrength(60, 80))
})

it('@spec STAT-026.S3 a win rate of 50% has no colour, however many games it is from', () => {
  expect(colourStrength(50, 1_000)).toBe(0)
})
