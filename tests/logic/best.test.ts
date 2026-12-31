import { expect, it } from 'vitest'
import type { Role } from '../../src/core/match'
import { bestChampions, type Game } from '../../src/core/stats'
import { topChampions } from '../../src/core/team'
import type { Group } from '../../src/core/types'

const group = (name: string, wins: number, games: number) => ({ key: name, champion: { id: name.length, name }, games, wins, losses: games - wins, winRate: (100 * wins) / games }) as Group
const names = (groups: Group[]) => bestChampions(groups).map(({ key }) => key)

it('@spec STAT-027.S1 many games with 60% stand above few with 80%', () => {
  // Together 50%: 8 of 10 is pulled to 55.0, 60 of 100 to 56.7.
  expect(names([group('few', 8, 10), group('many', 60, 100), group('rest', 32, 90)])).toEqual(['many', 'few'])
  // With as many games the higher rate stands first.
  expect(names([group('a', 55, 100), group('b', 58, 100), group('rest', 37, 100)])).toEqual(['b', 'a'])
})

it('@spec STAT-027.S2 below 10 games or below the average a champion is not named, and never more than five', () => {
  expect(names([group('nine', 9, 9), group('ten', 10, 10), group('rest', 31, 81)])).toEqual(['ten'])
  expect(names([group('one', 50, 100)])).toEqual([])
  expect(names([])).toEqual([])
  const seven = [70, 69, 68, 67, 66, 65, 64].map((wins) => group(`c${wins}`, wins, 100))
  expect(names([...seven, group('rest', 100, 400)])).toEqual(['c70', 'c69', 'c68', 'c67', 'c66'])
})

it('@spec SCOUT-032.S7 three champions stand on a card, and up to five when each is played often in the role', () => {
  const played = (role: Role, ...counts: number[]) => counts.flatMap((count, id) => Array.from({ length: count }, () => ({ champion: { id, name: `C${id}` }, role }) as Game))
  const shown = (games: Game[]) => topChampions(games, 'MIDDLE').map((each) => each.games)
  expect(shown(played('MIDDLE', 90, 5, 4, 29, 3))).toEqual([90, 29, 5])
  expect(shown(played('MIDDLE', 90, 80, 70, 30, 29))).toEqual([90, 80, 70, 30])
  expect(shown(played('MIDDLE', 90, 80, 70, 60, 50, 40))).toEqual([90, 80, 70, 60, 50])
  expect(shown(played('MIDDLE', 2, 1))).toEqual([2, 1])
  // Games in another role make nobody a main of this one.
  expect(shown([...played('MIDDLE', 90, 80, 70, 10), ...played('TOP', 0, 0, 0, 60)])).toEqual([90, 80, 70])
})
