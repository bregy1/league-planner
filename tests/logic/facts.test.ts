import { describe, expect, it } from 'vitest'
import type { FactKind } from '../../src/core/draft'
import { factsOf, type FactInput } from '../../src/core/facts'
import type { Role } from '../../src/core/match'
import { beside, DAY, named, NOW, person, record, twoTeams, type TwoTeams } from './sides'

const id = (name: string) => named(name).id
const facts = (setting: TwoTeams, more: Partial<FactInput> = {}) => factsOf({ ...twoTeams(setting), bench: [], looked: true, now: NOW, ...more })
const kinds = (setting: TwoTeams, more?: Partial<FactInput>) => facts(setting, more).map(({ kind }) => kind)
const only = (kind: FactKind, setting: TwoTeams, more?: Partial<FactInput>) => facts(setting, more).filter((fact) => fact.kind === kind)
/** `each` champions with so many games, half of them won. They say nothing about anybody. */
const plain = (each: number, count = 4, role: Role = 'TOP', ageDays = 1) => ['Olaf', 'Shen', 'Sion', 'Urgot'].slice(0, count).flatMap((name) => record(name, each, each / 2, role, ageDays))
const enemy = (games: ReturnType<typeof record>, change = {}): TwoTeams => ({ them: { TOP: person('X', games, change) } })

describe('about them', () => {
  it('@spec DRAFT-008.S1 one champion in half of 30 games', () => {
    const [one] = only('one', enemy([...record('Gnar', 20, 10), ...plain(10, 2)]))
    expect(one).toMatchObject({ about: 'them', players: ['X'], champions: [{ name: 'Gnar' }], shares: [0.5] })
    expect(only('one', enemy([...record('Gnar', 19, 10), ...plain(10, 2)]))).toEqual([])
    expect(only('one', enemy(record('Gnar', 29, 15)))).toEqual([])
  })

  it('@spec DRAFT-008.S3 it leads to the bans if it is one, else to the answers', () => {
    // Everybody wins with it and with nothing else.
    const strong = enemy([...record('Gnar', 60, 42), ...record('Olaf', 20, 6), ...record('Shen', 20, 6)])
    expect(only('one', strong)[0]).toMatchObject({ means: 'ban', to: { ask: 'ban' } })
    const answered: TwoTeams = { ...enemy([...record('Gnar', 20, 8), ...plain(10, 2)]), us: { TOP: person('A', [...record('Jax', 20, 10), ...record('Zac', 9, 9)]) }, matchups: [['TOP', 'Jax', 'Gnar', 4], ['TOP', 'Zac', 'Gnar', 6]] }
    // Zac would be better, but 9 games are few.
    expect(only('one', answered)[0]).toMatchObject({ means: 'answer', ours: [{ name: 'Jax' }], to: { ask: 'counter', foe: { role: 'TOP', champion: id('Gnar') } } })
    expect(only('one', enemy([...record('Gnar', 20, 8), ...plain(10, 2)]))[0]).toMatchObject({ means: 'none', ours: [] })
  })

  it('@spec DRAFT-008.S1 a champion that was just started, but only after older games', () => {
    const [fresh] = only('fresh', enemy([...plain(10, 2, 'TOP', 20), ...record('Gnar', 9, 5)]))
    expect(fresh).toMatchObject({ champions: [{ name: 'Gnar' }], numbers: [9, 9], to: { ask: 'counter' } })
    expect(only('fresh', enemy([...plain(9, 2, 'TOP', 20), ...record('Gnar', 9, 5)]))).toEqual([])
    expect(only('fresh', enemy([...plain(10, 2, 'TOP', 20), ...record('Gnar', 7, 5)]))).toEqual([])
  })

  it('@spec DRAFT-008.S1 hardly known, as soon as all games are there', () => {
    const few = record('Gnar', 29, 15)
    expect(only('unknown', enemy(few))[0]).toMatchObject({ numbers: [29], face: { name: 'Gnar' }, to: { ask: 'thin' } })
    expect(only('unknown', enemy([]))[0]).toMatchObject({ numbers: [0], face: null })
    expect(kinds(enemy([...few, ...record('Olaf', 1, 1)]))).not.toContain('unknown')
    // More games follow, nobody has looked yet, or Riot does not find one of the accounts.
    expect(kinds(enemy(few, { loading: true }))).not.toContain('unknown')
    expect(kinds(enemy(few), { looked: false })).not.toContain('unknown')
    const lost = { id: '1', name: 'X', tag: 'EUW', region: 'euw1', rank: null, notFound: true }
    expect(kinds(enemy(few, { accounts: [lost] }))).not.toContain('unknown')
  })

  it('@spec DRAFT-008.S1 somebody who usually plays another role', () => {
    const [off] = only('offRole', enemy([...record('Gnar', 10, 5), ...record('Ahri', 30, 15, 'MIDDLE'), ...record('Vi', 5, 2, 'JUNGLE')]))
    expect(off).toMatchObject({ roles: ['TOP', 'MIDDLE'], numbers: [10, 45], champions: [{ name: 'Ahri' }] })
    expect(kinds(enemy([...record('Gnar', 20, 10), ...record('Ahri', 20, 10, 'MIDDLE')]))).not.toContain('offRole')
  })

  it('@spec DRAFT-008.S1 much won with a champion that is not the main one', () => {
    const others = plain(10, 4)
    expect(only('strong', enemy([...record('Gnar', 20, 12), ...others]))[0]).toMatchObject({ champions: [{ name: 'Gnar' }], shares: [0.6], numbers: [20] })
    expect(only('strong', enemy([...record('Gnar', 19, 15), ...others]))).toEqual([])
    expect(only('strong', enemy([...record('Gnar', 20, 11), ...others]))).toEqual([])
    expect(only('strong', enemy([...record('Gnar', 40, 30), ...others]))).toEqual([])
  })

  it('@spec DRAFT-008.S1 no ranked game for three weeks', () => {
    expect(only('away', enemy(plain(10, 4, 'TOP', 21)))[0]).toMatchObject({ numbers: [21] })
    expect(only('away', enemy(plain(10, 4, 'TOP', 20)))).toEqual([])
    expect(only('away', enemy(plain(10, 4, 'TOP', 21), { loading: true }))).toEqual([])
  })

  it('@spec DRAFT-008.S1 many champions, none of them often', () => {
    const six = ['Gnar', 'Jax', 'Olaf', 'Shen', 'Sion', 'Urgot']
    const pool = (first: number) => enemy(six.flatMap((name, i) => record(name, i === 0 ? first : 10, 5)))
    expect(only('wide', pool(20))[0]).toMatchObject({ numbers: [6], shares: [20 / 70] })
    expect(only('wide', pool(22))).toEqual([])
    expect(only('wide', enemy(six.slice(1).flatMap((name) => record(name, 10, 5))))).toEqual([])
  })

  it('@spec DRAFT-008.S1 eight of the last ten lost or won', () => {
    const old = plain(10, 4, 'TOP', 15)
    expect(only('lost', enemy([...record('Gnar', 10, 2), ...old]))[0]).toMatchObject({ champions: [{ name: 'Gnar' }], numbers: [8, 10, 8] })
    expect(kinds(enemy([...record('Gnar', 10, 3), ...old]))).not.toContain('lost')
    expect(only('won', enemy([...record('Gnar', 10, 8), ...old]))[0]).toMatchObject({ numbers: [8, 10, 8] })
    // Nine games in 14 days, the tenth is older.
    expect(kinds(enemy([...record('Gnar', 9, 0), ...old]))).not.toContain('lost')
  })

  it('@spec DRAFT-008.S1 early or late games, when the difference is no chance', () => {
    const lasting = (games: number, wins: number, seconds: number) => record('Gnar', games, wins).map((game) => ({ ...game, seconds }))
    const of = (early: [number, number], late: [number, number]) => enemy([...lasting(...early, 1_499), ...lasting(...late, 1_500)])
    expect(only('early', of([40, 28], [40, 14]))[0]).toMatchObject({ shares: [0.7, 0.35] })
    expect(only('late', of([40, 14], [40, 28]))[0]).toMatchObject({ shares: [0.7, 0.35] })
    expect(kinds(of([40, 22], [40, 18]))).not.toContain('early')
    expect(kinds(of([19, 19], [40, 14]))).not.toContain('early')
  })

  it('@spec DRAFT-008.S1 two who play together, with the champion they do it with', () => {
    const both = record('Caitlyn', 10, 5, 'BOTTOM', 30)
    const duo = (games: typeof both, change = (list: typeof both) => list): TwoTeams => ({
      them: { BOTTOM: person('Firn', games), UTILITY: person('Nebel', change(beside(games, 'Pyke', 'UTILITY'))) },
    })
    expect(only('duo', duo(both))[0]).toMatchObject({ players: ['Firn', 'Nebel'], champions: [{ name: 'Caitlyn' }], numbers: [10, 10], to: { ask: 'counter', foe: { role: 'BOTTOM', champion: id('Caitlyn') } } })
    expect(only('duo', duo(both.slice(1)))).toEqual([])
    expect(only('duo', duo(record('Caitlyn', 10, 5, 'BOTTOM', 31)))).toEqual([])
    expect(only('duo', duo(both, (list) => list.map((game) => ({ ...game, win: !game.win }))))).toEqual([])
  })

  it('@spec DRAFT-008.S1 a substitute with 20 games in the role', () => {
    const bench = (games: number) => [{ role: 'TOP' as const, player: person('Sub', [...record('Zac', games - 6, 5), ...record('Amumu', 6, 3), ...record('Ahri', 30, 15, 'MIDDLE')]) }]
    const [sub] = only('bench', enemy(plain(10)), { bench: bench(20) })
    expect(sub).toMatchObject({ players: ['Sub', 'X'], champions: [{ name: 'Zac' }, { name: 'Amumu' }], shares: [1], roles: ['TOP'] })
    expect(only('bench', {}, { bench: bench(20) })[0]).toMatchObject({ players: ['Sub'] })
    expect(only('bench', enemy(plain(10)), { bench: bench(19) })).toEqual([])
  })
})

describe('about us and both', () => {
  const versus = (points: number, games = 20): TwoTeams => ({
    ...enemy([...record('Gnar', 15, 7), ...plain(10, 3)]),
    us: { TOP: person('A', record('Jax', games, games / 2)) },
    matchups: [['TOP', 'Jax', 'Gnar', points]],
  })

  it('@spec DRAFT-008.S1 no good answer to a champion that is played much', () => {
    expect(only('noAnswer', versus(-2))[0]).toMatchObject({ about: 'both', players: ['A', 'X'], champions: [{ name: 'Gnar' }], ours: [{ name: 'Jax' }], to: { ask: 'counter' } })
    expect(only('noAnswer', versus(-1.9))).toEqual([])
    // Nothing is known about the pair, or about our player.
    expect(only('noAnswer', { ...versus(-2), matchups: [] })).toEqual([])
    expect(only('noAnswer', versus(-2, 8))).toEqual([])
  })

  it('@spec DRAFT-008.S1 a champion we depend on', () => {
    const us = (first: number): TwoTeams => ({ us: { TOP: person('A', [...record('Jax', first, first * 0.6), ...record('Olaf', 20, 10), ...record('Shen', 20, 10), ...record('Sion', 25, 12)]) } })
    expect(only('lose', us(35))[0]).toMatchObject({ about: 'us', players: ['A'], champions: [{ name: 'Jax' }], shares: [0.35], means: 'planB', to: { ask: 'lose' } })
    expect(only('lose', us(30))).toEqual([])
    expect(only('lose', { us: { TOP: person('A', record('Jax', 20, 10)) } })[0]).toMatchObject({ means: 'none', ours: [] })
  })

  it('@spec DRAFT-008.S1 our practised pair', () => {
    const pair = (games: number, wins: number): TwoTeams => {
      const both = record('Jinx', games, wins, 'BOTTOM')
      return { us: { BOTTOM: person('Q', both), UTILITY: person('T', beside(both, 'Lulu', 'UTILITY')) } }
    }
    expect(only('practised', pair(20, 11))[0]).toMatchObject({ players: ['Q', 'T'], champions: [{ name: 'Jinx' }, { name: 'Lulu' }], numbers: [11, 20], to: { ask: 'pair', pair: 'bot' } })
    expect(only('practised', pair(20, 10))).toEqual([])
    expect(only('practised', pair(9, 9))).toEqual([])
  })

  it('@spec DRAFT-008.S1 a champion of ours that is safe', () => {
    const pool = ['Gnar', 'Olaf', 'Shen', 'Sion', 'Urgot', 'Garen']
    const safe = (good: number, of: number): TwoTeams => ({
      ...enemy(pool.slice(0, of).flatMap((name) => record(name, 10, 5))),
      us: { TOP: person('A', record('Jax', 20, 11)) },
      matchups: pool.slice(0, good).map((name) => ['TOP', 'Jax', name, 2]),
    })
    expect(only('safe', safe(3, 6))[0]).toMatchObject({ about: 'us', players: ['A', 'X'], numbers: [3, 6, 20], shares: [0.55], to: { ask: 'first' } })
    expect(only('safe', safe(2, 3))).toEqual([])
  })

  it('@spec DRAFT-008.S1 what both teams play', () => {
    const [shared] = only('shared', { them: { TOP: person('X', record('Gnar', 10, 5)) }, us: { MIDDLE: person('C', record('Gnar', 10, 5, 'MIDDLE')) } })
    expect(shared).toMatchObject({ about: 'both', champions: [{ name: 'Gnar' }], numbers: [1], to: { ask: 'left' } })
    expect(only('shared', { them: { TOP: person('X', record('Gnar', 10, 5)) }, us: { MIDDLE: person('C', record('Gnar', 9, 5, 'MIDDLE')) } })).toEqual([])
  })
})

it('@spec DRAFT-008.S1 the most useful is first', () => {
  const setting: TwoTeams = {
    them: { TOP: person('X', [...record('Gnar', 40, 20), ...record('Jax', 10, 5)]), MIDDLE: person('Y', record('Ahri', 3, 1, 'MIDDLE')) },
    us: { TOP: person('A', record('Gnar', 20, 10)) },
  }
  expect(kinds(setting)).toEqual(['one', 'unknown', 'lose', 'won', 'shared'])
})

it('@spec DRAFT-008.S4 without games, or when nothing stands out, there is no fact', () => {
  expect(facts({})).toEqual([])
  expect(facts(enemy([], { loading: true, mastery: new Map([[id('Gnar'), 90_000]]) }))).toEqual([])
  // One game a day, on four champions in turn.
  const steady = plain(10).map((game, i) => ({ ...game, startedAt: NOW - (Math.floor(i / 10) + (i % 10) * 4) * DAY, win: i % 2 === 0 }))
  expect(facts(enemy(steady.toSorted((a, b) => b.startedAt - a.startedAt)))).toEqual([])
})
