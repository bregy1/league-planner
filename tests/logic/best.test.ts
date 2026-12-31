import { expect, it } from 'vitest'
import type { Role } from '../../src/core/match'
import type { Game } from '../../src/core/stats'
import { topChampions } from '../../src/core/team'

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
