import { expect, test } from 'vitest'
import { fingerprint, isFriend } from '../../src/main/friends'

const STEINBOCK = { name: 'Steinbock', tag: 'EUW' }

test('@spec SET-029.S2 SET-029.S3 a friend is known by one of several accounts, in upper or lower case', () => {
  const friends = [fingerprint(STEINBOCK)]
  expect(isFriend([{ name: 'Gämse', tag: 'EUW' }, { name: 'steinBOCK', tag: 'euw' }], friends)).toBe(true)
  expect(isFriend([{ name: 'Steinbock', tag: 'EUNE' }], friends)).toBe(false)
  expect(isFriend([], friends)).toBe(false)
  expect(isFriend([STEINBOCK])).toBe(false)
})

test('@spec SET-029.S4 a fingerprint does not show the name', () => {
  expect(fingerprint(STEINBOCK)).toMatch(/^[0-9a-f]{16}$/)
})
