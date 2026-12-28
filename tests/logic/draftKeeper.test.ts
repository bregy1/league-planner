// Storing what is entered in a match, and keeping what could not be stored.
import { describe, expect, it } from 'vitest'
import { withGame, type Fixture, type FixtureGame } from '../../src/core/fixture'
import { again, enter, forget, inTurn, move, settled, unsaved } from '../../src/ui/matches/keeper'

let count = 0
/** A match of its own for every test, because the keeper lives as long as the app. */
const matchOf = (games = 1): Fixture => {
  let list: FixtureGame[] = []
  for (let i = 0; i < games; i++) list = withGame(list)
  return { ...{ id: `f${++count}`, team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true, lineup: [] }, games: list }
}
const withBan = (fixture: Fixture, number: number, champion: number): Fixture => ({
  ...fixture,
  games: fixture.games.map((game) => (game.number === number ? { ...game, log: [...game.log, { kind: 'ban', side: 'us', champion }] } : game)),
})
/** A disk that can be full. It knows the bans of every game as they were stored last. */
function diskOf() {
  const disk = { full: false, games: new Map<number, (number | null)[]>(), times: 0 }
  const save = (number: number) => async (fixture: Fixture) => {
    disk.times++
    await Promise.resolve()
    if (disk.full) throw new Error('The disk is full')
    disk.games.set(number, fixture.games.find((game) => game.number === number)!.log.map(({ champion }) => champion))
  }
  return { disk, save }
}

describe('storing', () => {
  it('@spec MATCH-005.S4 what could not be stored is kept, in the game it belongs to, and stored with the next try', async () => {
    const { disk, save } = diskOf()
    disk.full = true
    let fixture = withBan(matchOf(2), 1, 122)
    enter(fixture, 'game 1', save(1))
    await settled()
    expect(unsaved.ids()).toContain(fixture.id)
    // Another game, while the first entry waits.
    fixture = withBan(fixture, 2, 266)
    enter(fixture, 'game 2', save(2))
    fixture = withBan(fixture, 2, 86)
    enter(fixture, 'game 2', save(2))
    await settled()
    expect(unsaved.of(fixture.id)).toEqual(fixture)
    expect(disk.games.size).toBe(0)

    disk.full = false
    again(fixture.id)
    await settled()
    expect([...disk.games]).toEqual([[1, [122]], [2, [266, 86]]])
    expect(unsaved.ids()).not.toContain(fixture.id)
    expect(unsaved.of(fixture.id)).toBeNull()
  })

  it('@spec MATCH-005.S4 a later entry in the same game stores the one before as well', async () => {
    const { disk, save } = diskOf()
    disk.full = true
    const first = withBan(matchOf(), 1, 122)
    enter(first, 'game 1', save(1))
    await settled()
    disk.full = false
    enter(withBan(first, 1, 266), 'game 1', save(1))
    await settled()
    expect(disk.games.get(1)).toEqual([122, 266])
    expect(unsaved.ids()).not.toContain(first.id)
  })

  it('@spec MATCH-005.S4 no game is added or removed while something is not stored, so that nothing gets into another game', async () => {
    const { disk, save } = diskOf()
    disk.full = true
    const fixture = withBan(matchOf(2), 2, 122)
    let moved = 0
    const remove = async () => void moved++
    // Also when it fails just before, without anybody having seen it yet.
    enter(fixture, 'game 2', save(2))
    expect(await move(fixture.id, remove)).toBe(false)
    expect(moved).toBe(0)
    disk.full = false
    again(fixture.id)
    expect(await move(fixture.id, remove)).toBe(true)
    expect(moved).toBe(1)
    expect(await move(fixture.id, () => Promise.reject(new Error('no')))).toBe(false)
  })

  it('@spec MATCH-005 entries are stored one after the other, the last one last', async () => {
    const order: string[] = []
    const slow = inTurn(async () => {
      await new Promise((done) => setTimeout(done, 20))
      order.push('first')
    })
    const fast = inTurn(async () => void order.push('second'))
    await Promise.all([slow, fast, settled()])
    expect(order).toEqual(['first', 'second'])
  })

  it('a deleted match keeps nothing, and whoever listens hears of every change', async () => {
    const { disk, save } = diskOf()
    disk.full = true
    let heard = 0
    const stop = unsaved.subscribe(() => heard++)
    const fixture = withBan(matchOf(), 1, 122)
    enter(fixture, 'game 1', save(1))
    await settled()
    expect(heard).toBe(1)
    forget(fixture.id)
    expect(heard).toBe(2)
    expect(unsaved.ids()).not.toContain(fixture.id)
    const before = disk.times
    again(fixture.id)
    await settled()
    expect(disk.times).toBe(before)
    stop()
    // Deleted while it was still on its way.
    enter(fixture, 'game 1', save(1))
    forget(fixture.id)
    await settled()
    expect(unsaved.ids()).not.toContain(fixture.id)
    expect(heard).toBe(2)
  })
})
