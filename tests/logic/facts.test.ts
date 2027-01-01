import { describe, expect, it } from 'vitest'
import type { FactKind } from '../../src/core/draft'
import { factsOf, type FactInput } from '../../src/core/facts'
import type { Role } from '../../src/core/match'
import { beside, DAY, named, NOW, person, record, twoTeams, type TwoTeams } from './sides'

const id = (name: string) => named(name).id
const facts = (setting: TwoTeams, more: Partial<FactInput> = {}) => factsOf({ ...twoTeams(setting), bench: [], now: NOW, ...more })
const kinds = (setting: TwoTeams, more?: Partial<FactInput>) => facts(setting, more).map(({ kind }) => kind)
const only = (kind: FactKind, setting: TwoTeams, more?: Partial<FactInput>) => facts(setting, more).filter((fact) => fact.kind === kind)
/** `each` champions with so many games, half of them won. They say nothing about anybody. */
const plain = (each: number, count = 4, role: Role = 'TOP', ageDays = 1) => ['Olaf', 'Shen', 'Sion', 'Urgot'].slice(0, count).flatMap((name) => record(name, each, each / 2, role, ageDays))
const enemy = (games: ReturnType<typeof record>, change = {}): TwoTeams => ({ them: { TOP: person('X', games, change) } })

describe('about them', () => {
  it('@spec DRAFT-008.S1 one champion in half of 30 games', () => {
    const [one] = only('one', enemy([...record('Gnar', 20, 10), ...plain(10, 2)]))
    expect(one).toMatchObject({ about: 'them', players: [{ name: 'X', role: 'TOP' }], champions: [{ name: 'Gnar' }], shares: [0.5] })
    expect(only('one', enemy([...record('Gnar', 19, 10), ...plain(10, 2)]))).toEqual([])
    expect(only('one', enemy(record('Gnar', 29, 15)))).toEqual([])
  })

  it('@spec DRAFT-008.S1 the second sentence says ban, maybe ban, or what answers it', () => {
    // Everybody wins with it and with nothing else.
    const strong = enemy([...record('Gnar', 60, 60), ...record('Olaf', 20, 0), ...record('Shen', 20, 0)])
    expect(only('one', strong)[0]).toMatchObject({ means: 'ban' })
    // The page Draft says "probably" about this one, so the fact does as well. spec: DRAFT-008.S7
    const perhaps = enemy([...record('Gnar', 30, 24), ...record('Olaf', 15, 3), ...record('Shen', 15, 3)])
    expect(twoTeams(perhaps).bans[0]).toMatchObject({ champion: { name: 'Gnar' }, verdict: 'probably' })
    expect(only('one', perhaps)[0]).toMatchObject({ means: 'maybeBan' })
    // A certain ban comes first, also when somebody else plays one champion still more often. spec: DRAFT-008.S1
    const both = only('one', { them: { ...strong.them, MIDDLE: person('Y', [...record('Ahri', 30, 16, 'MIDDLE'), ...record('Lux', 8, 4, 'MIDDLE')]) } })
    expect(both.map(({ players, means }) => [players[0]!.name, means === 'ban'])).toEqual([['X', true], ['Y', false]])
    expect(both[0]!.shares[0]).toBeLessThan(both[1]!.shares[0]!)
    const answered: TwoTeams = { ...enemy([...record('Gnar', 20, 8), ...plain(10, 2)]), us: { TOP: person('A', [...record('Jax', 20, 10), ...record('Zac', 9, 9)]) }, matchups: [['TOP', 'Jax', 'Gnar', 4], ['TOP', 'Zac', 'Gnar', 6]] }
    // Zac would be better, but 9 games are few.
    expect(only('one', answered)[0]).toMatchObject({ means: 'answer', ours: [{ name: 'Jax' }] })
    expect(only('one', enemy([...record('Gnar', 20, 8), ...plain(10, 2)]))[0]).toMatchObject({ means: 'none', ours: [] })
  })

  it('@spec DRAFT-008.S1 a champion that was just started, but only after older games', () => {
    const [fresh] = only('fresh', enemy([...plain(10, 2, 'TOP', 20), ...record('Gnar', 9, 5)]))
    expect(fresh).toMatchObject({ champions: [{ name: 'Gnar' }], numbers: [9, 9] })
    expect(only('fresh', enemy([...plain(9, 2, 'TOP', 20), ...record('Gnar', 9, 5)]))).toEqual([])
    expect(only('fresh', enemy([...plain(10, 2, 'TOP', 20), ...record('Gnar', 7, 5)]))).toEqual([])
    // Played as much as ever: the newest games only reach back 20 days.
    expect(only('fresh', enemy([...plain(14, 3, 'TOP', 7), ...record('Gnar', 28, 14, 'TOP', 7), ...plain(6, 3, 'TOP', 17), ...record('Gnar', 12, 6, 'TOP', 17)]))).toEqual([])
  })

  it('@spec DRAFT-008.S1 hardly known, as soon as all games are there', () => {
    const few = record('Gnar', 29, 15)
    expect(only('unknown', enemy(few))[0]).toMatchObject({ numbers: [29], face: { name: 'Gnar' } })
    expect(only('unknown', enemy([]))[0]).toMatchObject({ numbers: [0], face: null })
    expect(kinds(enemy([...few, ...record('Olaf', 1, 1)]))).not.toContain('unknown')
    // More games follow, nobody has looked yet, or Riot does not find one of the accounts.
    expect(kinds(enemy(few, { loading: true }))).not.toContain('unknown')
    expect(kinds(enemy(few, { lookedAt: null }))).not.toContain('unknown')
    const lost = { id: '1', name: 'X', tag: 'EUW', region: 'euw1', rank: null, notFound: true }
    expect(kinds(enemy(few, { accounts: [lost] }))).not.toContain('unknown')
    // Substitutes too, with a role or without one.
    for (const role of ['TOP', null] as const) expect(only('unknown', {}, { bench: [{ role, player: person('Sub', few) }] })[0]).toMatchObject({ players: [{ name: 'Sub', role }], numbers: [29], who: null })
  })

  it('@spec DRAFT-008.S1 somebody who usually plays another role', () => {
    const [off] = only('offRole', enemy([...record('Gnar', 10, 5), ...record('Ahri', 30, 15, 'MIDDLE'), ...record('Vi', 5, 2, 'JUNGLE')]))
    expect(off).toMatchObject({ roles: ['TOP', 'MIDDLE'], numbers: [10, 45], champions: [{ name: 'Ahri' }] })
    expect(kinds(enemy([...record('Gnar', 20, 10), ...record('Ahri', 20, 10, 'MIDDLE')]))).not.toContain('offRole')
    // With 29 games in all they are hardly known, and that is said instead.
    expect(kinds(enemy([...record('Gnar', 5, 2), ...record('Ahri', 24, 12, 'MIDDLE')]))).toEqual(['unknown'])
  })

  it('@spec DRAFT-008.S1 much won with a champion that is not the main one', () => {
    const others = plain(10, 4)
    // 65% on average. (19 + 65) / 120 = 70%, which is 5 points above it. With 18 wins it is 4.4.
    expect(only('strong', enemy([...record('Gnar', 20, 19), ...others]))[0]).toMatchObject({ champions: [{ name: 'Gnar' }], shares: [0.95, expect.closeTo(0.65, 2)], numbers: [20] })
    expect(only('strong', enemy([...record('Gnar', 20, 18), ...others]))).toEqual([])
    expect(only('strong', enemy([...record('Gnar', 19, 19), ...others]))).toEqual([])
    expect(only('strong', enemy([...record('Gnar', 40, 40), ...others]))).toEqual([])
    // Over many games 57% is much for somebody who wins 42% on average, and nothing for somebody with 57%.
    const often = (won: number) => only('strong', enemy([...record('Gnar', 100, 57), ...['Olaf', 'Shen', 'Sion', 'Urgot'].flatMap((name) => record(name, 30, won))]))
    expect([often(9).length, often(17).length]).toEqual([1, 0])
  })

  it('@spec DRAFT-008.S1 no ranked game for three weeks', () => {
    expect(only('away', enemy(plain(10, 4, 'TOP', 21)))[0]).toMatchObject({ numbers: [21] })
    expect(only('away', enemy(plain(10, 4, 'TOP', 20)))).toEqual([])
    expect(only('away', enemy(plain(10, 4, 'TOP', 21), { loading: true }))).toEqual([])
    // Riot was last asked two days ago, or never for one account. They may have played since.
    expect(only('away', enemy(plain(10, 4, 'TOP', 21), { lookedAt: NOW - DAY }))).toHaveLength(1)
    for (const lookedAt of [NOW - 2 * DAY, null]) expect(only('away', enemy(plain(10, 4, 'TOP', 21), { lookedAt }))).toEqual([])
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
    expect(only('duo', duo(both))[0]).toMatchObject({ players: [{ name: 'Firn', role: 'BOTTOM' }, { name: 'Nebel', role: 'UTILITY' }], champions: [{ name: 'Caitlyn' }], numbers: [10, 10], who: { side: 'them', role: 'BOTTOM', champion: id('Caitlyn') } })
    expect(only('duo', duo(both.slice(1)))).toEqual([])
    expect(only('duo', duo(record('Caitlyn', 10, 5, 'BOTTOM', 31)))).toEqual([])
    expect(only('duo', duo(both, (list) => list.map((game) => ({ ...game, win: !game.win }))))).toEqual([])
  })

  it('@spec DRAFT-008.S1 only the two pairs with the most games together', () => {
    const with3 = (games: number, name: string, role: Role) => ({ first: record('Caitlyn', games, 5, 'BOTTOM'), name, role })
    const others = [with3(10, 'A', 'TOP'), with3(12, 'B', 'JUNGLE'), with3(11, 'C', 'MIDDLE')]
    const them = Object.fromEntries(others.map(({ first, name, role }) => [role, person(name, beside(first, 'Pyke', role))]))
    const found = only('duo', { them: { ...them, BOTTOM: person('Firn', others.flatMap(({ first }) => first)) } })
    expect(found.map(({ players, numbers }) => [players.map(({ name }) => name).toSorted().join(), numbers[0]])).toEqual([['B,Firn', 12], ['C,Firn', 11]])
  })

  it('@spec DRAFT-008.S1 a substitute with 20 games in the role', () => {
    const bench = (games: number) => [{ role: 'TOP' as const, player: person('Sub', [...record('Zac', games - 6, 5), ...record('Amumu', 6, 3), ...record('Ahri', 30, 15, 'MIDDLE')]) }]
    const [sub] = only('bench', enemy(plain(10)), { bench: bench(20) })
    expect(sub).toMatchObject({ players: [{ name: 'Sub', role: 'TOP' }, { name: 'X', role: 'TOP' }], who: null, champions: [{ name: 'Zac' }, { name: 'Amumu' }], shares: [1], roles: ['TOP'] })
    expect(only('bench', {}, { bench: bench(20) })[0]).toMatchObject({ players: [{ name: 'Sub', role: 'TOP' }] })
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
    expect(only('noAnswer', versus(-2))[0]).toMatchObject({ about: 'both', players: [{ name: 'A', role: 'TOP' }, { name: 'X', role: 'TOP' }], champions: [{ name: 'Gnar' }], ours: [{ name: 'Jax' }], who: { side: 'us', role: 'TOP', champion: id('Jax') } })
    expect(only('noAnswer', versus(-1.9))).toEqual([])
    // Nothing is known about the pair, or about our player.
    expect(only('noAnswer', { ...versus(-2), matchups: [] })).toEqual([])
    expect(only('noAnswer', versus(-2, 8))).toEqual([])
    // 30% of the games is enough, less is not. Every such champion is named.
    const against = (gnar: number, garen: number): TwoTeams => ({
      ...enemy([...record('Gnar', gnar, gnar / 2), ...record('Garen', garen, garen / 2), ...plain(10, 4)]),
      us: { TOP: person('A', record('Jax', 20, 10)) },
      matchups: [['TOP', 'Jax', 'Gnar', -3], ['TOP', 'Jax', 'Garen', -3]],
    })
    expect(only('noAnswer', against(30, 30)).map(({ champions }) => champions[0]!.name).toSorted()).toEqual(['Garen', 'Gnar'])
    expect(only('noAnswer', against(28, 28))).toEqual([])
  })

  it('@spec DRAFT-008.S1 a champion we depend on', () => {
    const us = (first: number): TwoTeams => ({ us: { TOP: person('A', [...record('Jax', first, first * 0.6), ...record('Olaf', 20, 10), ...record('Shen', 20, 10), ...record('Sion', 25, 12)]) } })
    expect(only('lose', us(35))[0]).toMatchObject({ about: 'us', players: [{ name: 'A', role: 'TOP' }], champions: [{ name: 'Jax' }], shares: [0.35], means: 'planB', who: { side: 'us', role: 'TOP', champion: id('Jax') } })
    expect(only('lose', us(30))).toEqual([])
    expect(only('lose', { us: { TOP: person('A', record('Jax', 20, 10)) } })[0]).toMatchObject({ means: 'none', ours: [] })
  })

  it('@spec DRAFT-008.S1 our practised pair', () => {
    const pair = (games: number, wins: number): TwoTeams => {
      const both = record('Jinx', games, wins, 'BOTTOM')
      return { us: { BOTTOM: person('Q', both), UTILITY: person('T', beside(both, 'Lulu', 'UTILITY')) } }
    }
    expect(only('practised', pair(20, 11))[0]).toMatchObject({ players: [{ name: 'Q', role: 'BOTTOM' }, { name: 'T', role: 'UTILITY' }], champions: [{ name: 'Jinx' }, { name: 'Lulu' }], numbers: [11, 20], who: { side: 'us', role: 'BOTTOM', champion: id('Jinx') } })
    expect(only('practised', pair(20, 10))).toEqual([])
    expect(only('practised', pair(9, 9))).toEqual([])
    // 60 of 100 say more than 7 of 10, which are 70%.
    const [often, seldom] = [record('Jinx', 100, 62, 'BOTTOM'), record('Ashe', 10, 7, 'BOTTOM')]
    const us = { BOTTOM: person('Q', [...often, ...seldom]), UTILITY: person('T', [...beside(often, 'Lulu', 'UTILITY'), ...beside(seldom, 'Lulu', 'UTILITY')]) }
    expect(only('practised', { us })).toMatchObject([{ champions: [{ name: 'Jinx' }, { name: 'Lulu' }] }])
  })

  it('@spec DRAFT-008.S1 a champion of ours that is safe', () => {
    const pool = ['Gnar', 'Olaf', 'Shen', 'Sion', 'Urgot', 'Garen']
    const safe = (good: number, of: number): TwoTeams => ({
      ...enemy(pool.slice(0, of).flatMap((name) => record(name, 10, 5))),
      us: { TOP: person('A', record('Jax', 20, 11)) },
      matchups: pool.slice(0, good).map((name) => ['TOP', 'Jax', name, 2]),
    })
    expect(only('safe', safe(3, 6))[0]).toMatchObject({ about: 'us', players: [{ name: 'A', role: 'TOP' }, { name: 'X', role: 'TOP' }], numbers: [3, 6, 20], shares: [0.55], who: { side: 'us', role: 'TOP', champion: id('Jax') } })
    expect(only('safe', safe(2, 3))).toEqual([])
    expect(only('safe', { ...safe(3, 6), ...enemy(['Gnar', 'Olaf', 'Shen', 'Sion', 'Urgot', 'Garen', 'Teemo'].flatMap((name) => record(name, 10, 5))) })).toEqual([])
    // Matchups nobody knows are not good ones, whatever the enemy champions are worth in general.
    const guessed: TwoTeams = { ...safe(3, 3), matchups: safe(2, 3).matchups!, general: { Shen: -6 } }
    expect(twoTeams(guessed).lanes[0]!.ours[0]!.against.find(({ champion }) => champion.name === 'Shen')).toMatchObject({ matchup: 6, known: false })
    expect(only('safe', guessed)).toEqual([])
    // Good on the lane, but the player hardly wins with it.
    const weak = safe(3, 6)
    expect(only('safe', { ...weak, us: { TOP: person('A', [...record('Jax', 60, 6), ...record('Ornn', 100, 80)]) } })).toEqual([])
  })

  it('@spec DRAFT-008.S1 what both teams play', () => {
    const [shared] = only('shared', { them: { TOP: person('X', record('Gnar', 10, 5)) }, us: { MIDDLE: person('C', record('Gnar', 10, 5, 'MIDDLE')) } })
    expect(shared).toMatchObject({ about: 'both', champions: [{ name: 'Gnar' }], numbers: [1], who: null })
    expect(only('shared', { them: { TOP: person('X', record('Gnar', 10, 5)) }, us: { MIDDLE: person('C', record('Gnar', 9, 5, 'MIDDLE')) } })).toEqual([])
    expect(only('shared', { them: { TOP: person('X', [...record('Gnar', 9, 5), ...plain(10, 3)]) }, us: { MIDDLE: person('C', record('Gnar', 10, 5, 'MIDDLE')) } })).toEqual([])
  })
})

describe('champions the player of the app is bad at', () => {
  const mine = (...games: ReturnType<typeof record>[]) => person('A', games.flat(), { me: true })
  const all = (setting: TwoTeams) => facts(setting).flatMap(({ champions, ours, face, about }) => [...ours, ...(about === 'us' ? [...champions, ...(face ? [face] : [])] : [])].map(({ name }) => name))

  it('@spec POOL-012.S6 none of them answers a champion of theirs, whichever sentence says it', () => {
    const answered: TwoTeams = {
      ...enemy([...record('Gnar', 20, 8), ...plain(10, 2)]),
      us: { TOP: mine(record('Jax', 20, 12), record('Ornn', 20, 9), record('Zac', 20, 8)) },
      matchups: [['TOP', 'Jax', 'Gnar', 6], ['TOP', 'Ornn', 'Gnar', 4], ['TOP', 'Zac', 'Gnar', 3]],
    }
    expect(only('one', answered)[0]).toMatchObject({ means: 'answer', ours: [{ name: 'Jax' }, { name: 'Ornn' }] })
    expect(only('one', { ...answered, bad: ['Jax'] })[0]).toMatchObject({ means: 'answer', ours: [{ name: 'Ornn' }, { name: 'Zac' }] })
    expect(only('one', { ...answered, bad: ['Jax', 'Ornn', 'Zac'] })[0]).toMatchObject({ means: 'none', ours: [] })
    // The marks are those of the player of the app: somebody else can play it well.
    const other = { ...answered, us: { TOP: { ...answered.us!.TOP!, me: false } } }
    expect(facts({ ...other, bad: ['Jax'] })).toEqual(facts(other))
  })

  it('@spec POOL-012.S6 what only such a champion answers is a gap, and "even" names one of the others', () => {
    const gap: TwoTeams = {
      ...enemy([...record('Gnar', 15, 7), ...plain(10, 3)]),
      us: { TOP: mine(record('Jax', 20, 12), record('Ornn', 20, 9)) },
      matchups: [['TOP', 'Jax', 'Gnar', 5], ['TOP', 'Ornn', 'Gnar', -3]],
    }
    expect(only('noAnswer', gap)).toEqual([])
    expect(only('noAnswer', { ...gap, bad: ['Jax'] })[0]).toMatchObject({ champions: [{ name: 'Gnar' }], ours: [{ name: 'Ornn' }], who: { champion: id('Ornn') } })
    // Nothing is known about anything else they play.
    expect(only('noAnswer', { ...gap, matchups: [['TOP', 'Jax', 'Gnar', -5]], bad: ['Jax'] })).toEqual([])
  })

  it('@spec POOL-012.S6 it is no safe early pick, none to depend on, no plan B, and not what both teams play', () => {
    const pool = ['Gnar', 'Olaf', 'Shen']
    const setting: TwoTeams = {
      them: { TOP: person('X', [...pool, 'Jax'].flatMap((name) => record(name, 10, 5))) },
      us: { TOP: mine(record('Jax', 60, 36), record('Ornn', 30, 17), record('Zac', 30, 15)) },
      matchups: pool.flatMap((name) => (['Jax', 'Ornn'] as const).map((own): [Role, string, string, number] => ['TOP', own, name, own === 'Jax' ? 5 : 3])),
    }
    const named = (bad: string[]) => Object.fromEntries((['safe', 'lose', 'shared'] as const).map((kind) => [kind, only(kind, { ...setting, bad }).map(({ champions, ours }) => [...champions, ...ours].map(({ name }) => name))]))
    expect(named([])).toEqual({ safe: [['Jax']], lose: [['Jax', 'Ornn']], shared: [['Jax']] })
    expect(named(['Jax'])).toMatchObject({ safe: [['Ornn']], shared: [] })
    expect(named(['Ornn'])).toMatchObject({ lose: [['Jax', 'Zac']] })
    for (const bad of ['Jax', 'Ornn']) expect(all({ ...setting, bad: [bad] }), bad).not.toContain(bad)
    // Taken back, everything is as before.
    expect(facts({ ...setting, bad: [] })).toEqual(facts(setting))
  })

  it('@spec POOL-012.S6 it is part of no practised pair, but the same champion of somebody else is', () => {
    const [often, seldom] = [record('Jinx', 40, 28, 'BOTTOM'), record('Ashe', 20, 12, 'BOTTOM')]
    const us = { BOTTOM: mine(often, seldom), UTILITY: person('T', [...beside(often, 'Lulu', 'UTILITY'), ...beside(seldom, 'Lulu', 'UTILITY')]) }
    const pair = (...bad: string[]) => only('practised', { us, bad }).map(({ champions }) => champions.map(({ name }) => name))
    expect(pair()).toEqual([['Jinx', 'Lulu']])
    expect(pair('Jinx')).toEqual([['Ashe', 'Lulu']])
    expect(pair('Lulu')).toEqual([['Jinx', 'Lulu']])
    expect(pair('Jinx', 'Ashe')).toEqual([])
  })
})

it('@spec DRAFT-008.S3 a fact leads to the player it is about, with its champion', () => {
  const [one] = only('one', enemy([...record('Gnar', 20, 8), ...plain(10, 2)]))
  expect(one!.who).toEqual({ side: 'them', role: 'TOP', player: person('X', []).id, champion: id('Gnar') })
  expect(only('unknown', enemy([]))[0]!.who).toMatchObject({ side: 'them', role: 'TOP', champion: null })
  // Of two, the one who plays the champion that is named.
  const games = [...record('Caitlyn', 6, 3, 'BOTTOM', 1), ...record('Jinx', 6, 3, 'BOTTOM', 2)]
  const [duo] = only('duo', { them: { BOTTOM: person('Firn', games), UTILITY: person('Nebel', beside(games, 'Pyke', 'UTILITY')) } })
  expect(duo).toMatchObject({ champions: [{ name: 'Pyke' }], who: { role: 'UTILITY', player: person('Nebel', []).id, champion: id('Pyke') } })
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
