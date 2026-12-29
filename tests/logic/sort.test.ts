import { expect, it } from 'vitest'
import { sortBy } from '../../src/core/sort'

const ROWS = [
  { name: 'Zed', games: 4, gold: null },
  { name: 'Ahri', games: 9, gold: -120 },
  { name: 'Jinx', games: 4, gold: 300 },
  { name: 'Lux', games: 1, gold: null },
]
const names = (rows: typeof ROWS) => rows.map(({ name }) => name).join(' ')

it('@spec SET-013.S1 sorts by a column in both directions and leaves equal rows in their order', () => {
  expect(names(sortBy(ROWS, ({ games }) => games, true))).toBe('Ahri Zed Jinx Lux')
  expect(names(sortBy(ROWS, ({ games }) => games, false))).toBe('Lux Zed Jinx Ahri')
  expect(names(sortBy(ROWS, ({ name }) => name, false))).toBe('Ahri Jinx Lux Zed')
  expect(names(sortBy(ROWS, ({ name }) => name, true))).toBe('Zed Lux Jinx Ahri')
  expect(names(ROWS)).toBe('Zed Ahri Jinx Lux')
})

it('@spec SET-013.S2 what is missing stands last in both directions', () => {
  expect(names(sortBy(ROWS, ({ gold }) => gold, true))).toBe('Jinx Ahri Zed Lux')
  expect(names(sortBy(ROWS, ({ gold }) => gold, false))).toBe('Ahri Jinx Zed Lux')
})
