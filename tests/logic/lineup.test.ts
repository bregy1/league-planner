import { expect, it } from 'vitest'
import { lineup, type LineupPlayer } from '../../src/core/lineup'
import { ROLES, type Role } from '../../src/core/match'

const player = (id: string, games: Partial<Record<Role, number>> = {}, change: Partial<LineupPlayer> = {}): LineupPlayer => ({ id, role: null, substitute: false, games, ...change })
const places = (players: LineupPlayer[]) => Object.fromEntries([...lineup(players)].map(([id, { role, substitute }]) => [id, substitute ? `sub ${role}` : role]))

it('@spec SCOUT-011.S1 gives everybody the role they play most', () => {
  const players = ROLES.toReversed().map((role) => player(role, { [role]: 50, ...(role === 'TOP' ? {} : { TOP: 10 }) }))
  expect(places(players)).toEqual(Object.fromEntries(ROLES.map((role) => [role, role])))
})

it('@spec SCOUT-011.S2 a chosen role stays whatever the games say', () => {
  expect(places([player('a', { TOP: 90 }, { role: 'UTILITY' }), player('b', { UTILITY: 80, TOP: 5 })])).toEqual({ a: 'UTILITY', b: 'TOP' })
})

it('@spec SCOUT-011.S3 the second support who also plays top is top', () => {
  const players = [player('a', { UTILITY: 100 }), player('b', { UTILITY: 70, TOP: 30 }), player('j', { JUNGLE: 9 }), player('m', { MIDDLE: 9 }), player('c', { BOTTOM: 9 })]
  expect(places(players)).toMatchObject({ a: 'UTILITY', b: 'TOP' })
  // Also when the one with both roles was entered first.
  expect(places(players.toReversed())).toMatchObject({ a: 'UTILITY', b: 'TOP' })
})

it('@spec SCOUT-011.S4 of seven the five who fit best play, the others are substitutes in their role', () => {
  const players = [
    player('weakTop', { TOP: 4, MIDDLE: 3, BOTTOM: 3 }),
    player('top', { TOP: 90, MIDDLE: 10 }),
    player('jungle', { JUNGLE: 100 }),
    player('mid', { MIDDLE: 100 }),
    player('bot', { BOTTOM: 100 }),
    player('support', { UTILITY: 100 }),
    player('weakJungle', { JUNGLE: 5, TOP: 5 }),
  ]
  expect(places(players)).toEqual({ weakTop: 'sub TOP', top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', bot: 'BOTTOM', support: 'UTILITY', weakJungle: 'sub TOP' })
})

it('@spec SCOUT-011.S5 without games there is no role yet', () => {
  expect(places([player('a'), player('b', { TOP: 0 })])).toEqual({ a: null, b: null })
})

it('@spec SCOUT-011.S4 a free role is filled also without a game in it, and a tie goes to the first', () => {
  expect(places([player('a', { MIDDLE: 10 }), player('b', { MIDDLE: 10 })])).toEqual({ a: 'MIDDLE', b: 'TOP' })
  const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => player(id, { MIDDLE: 10 }))
  expect(places(six).f).toBe('sub MIDDLE')
  expect(places(six).a).toBe('MIDDLE')
})

it('@spec SCOUT-004.S3 of two with the same role the first one starts', () => {
  const players = [player('a', { TOP: 1 }, { role: 'MIDDLE' }), player('b', { MIDDLE: 99 }, { role: 'MIDDLE' })]
  expect(places(players)).toEqual({ a: 'MIDDLE', b: 'sub MIDDLE' })
})

it('@spec SCOUT-004.S3 a substitute by choice leaves the role to others', () => {
  const players = [player('a', { TOP: 5 }, { role: 'TOP', substitute: true }), player('b', { TOP: 5 }, { role: 'TOP' }), player('c', { JUNGLE: 5 }, { substitute: true }), player('d', {}, { substitute: true })]
  expect(places(players)).toEqual({ a: 'sub TOP', b: 'TOP', c: 'sub JUNGLE', d: 'sub null' })
})
