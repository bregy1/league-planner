import { describe, expect, it } from 'vitest'
import { fewestLeft, firstPicks, helpAgainst, leftOf, lossesOf, pairsOf, resultsAgainst, thinOf, type PairRow } from '../../src/core/draft'
import type { Role } from '../../src/core/match'
import type { Lane } from '../../src/core/team'
import { beside, named, person, record, twoTeams, type TwoTeams } from './sides'

const id = (name: string) => named(name).id
const names = ({ champions }: PairRow) => champions.map(({ name }) => name).join(' + ')
const laneOf = (lanes: Lane[], role: Role) => lanes.find((lane) => lane.role === role)!
const estimate = (lanes: Lane[], role: Role, champion: string) => laneOf(lanes, role).ours.find((use) => use.champion.name === champion)!.estimate!
const round = (value: number) => Math.round(value * 10) / 10

describe('pairs', () => {
  const bot: TwoTeams = {
    them: {
      BOTTOM: person('Firn', [...record('Caitlyn', 30, 15, 'BOTTOM'), ...record('Ezreal', 20, 10, 'BOTTOM')]),
      UTILITY: person('Nebel', [...record('Pyke', 30, 15, 'UTILITY'), ...record('Leona', 12, 6, 'UTILITY')]),
    },
    us: {
      BOTTOM: person('Quill', [...record('Jinx', 40, 20, 'BOTTOM'), ...record('Ashe', 40, 20, 'BOTTOM'), ...record('Sivir', 9, 9, 'BOTTOM')]),
      UTILITY: person('Tuck', [...record('Lulu', 40, 20, 'UTILITY'), ...record('Leona', 40, 20, 'UTILITY')]),
    },
    matchups: [
      ['BOTTOM', 'Jinx', 'Caitlyn', 3],
      ['BOTTOM', 'Ashe', 'Caitlyn', 1],
      ['BOTTOM', 'Jinx', 'Ezreal', -6],
      ['BOTTOM', 'Ashe', 'Ezreal', 2],
      ['UTILITY', 'Lulu', 'Pyke', 1],
      ['UTILITY', 'Leona', 'Pyke', -4],
      ['UTILITY', 'Lulu', 'Leona', 0],
    ],
  }

  it('@spec DRAFT-002.S1 own is the mean of both estimates, lane the mean of both matchups, and small differences are a tie', () => {
    const teams = twoTeams(bot)
    const { rows } = pairsOf(teams, 'bot', {})
    // Sivir with 9 games is in no pair.
    expect(rows.map(names)).toEqual(['Jinx + Lulu', 'Ashe + Lulu', 'Jinx + Leona', 'Ashe + Leona'])
    const own = round((estimate(teams.lanes, 'BOTTOM', 'Jinx') + estimate(teams.lanes, 'UTILITY', 'Lulu')) / 2)
    expect(rows[0]).toMatchObject({ own, lane: 2, total: round(own + 2), tie: false, known: true, together: null })
    expect(rows[1]).toMatchObject({ lane: 1, tie: true })
    expect(rows[2]).toMatchObject({ lane: -0.5, tie: false })
  })

  it('@spec DRAFT-002.S2 they stand against the most played that is left, or against the chosen ones', () => {
    const first = pairsOf(twoTeams(bot), 'bot', {})
    expect(first.against.map(({ foe }) => foe?.name)).toEqual(['Caitlyn', 'Pyke'])
    expect(first.against[0]!.choice.map(({ name }) => name)).toEqual(['Caitlyn', 'Ezreal'])

    const chosen = pairsOf(twoTeams(bot), 'bot', { BOTTOM: id('Ezreal') })
    expect(chosen.against.map(({ foe }) => foe?.name)).toEqual(['Ezreal', 'Pyke'])
    expect(names(chosen.rows[0]!)).toBe('Ashe + Lulu')

    // The chosen one is gone, and so is Jinx.
    const later = pairsOf(twoTeams({ ...bot, gone: ['Caitlyn', 'Jinx'] }), 'bot', { BOTTOM: id('Caitlyn') })
    expect(later.against[0]).toMatchObject({ foe: { name: 'Ezreal' }, choice: [{ name: 'Ezreal' }] })
    expect(later.rows.map(names)).toEqual(['Ashe + Lulu', 'Ashe + Leona'])
  })

  it('@spec DRAFT-002.S3 games that the two really played together are counted, and change no total', () => {
    const both = record('Jinx', 31, 19, 'BOTTOM')
    const apart = record('Jinx', 4, 4, 'BOTTOM')
    const jungle = record('Jinx', 3, 3, 'JUNGLE')
    const teams = (support: ReturnType<typeof beside>) =>
      twoTeams({ ...bot, us: { BOTTOM: person('Quill', [...both, ...apart, ...jungle]), UTILITY: person('Tuck', support) } })
    // The four games against each other have different results, and three were in another role.
    const against = beside(apart, 'Lulu', 'UTILITY').map((game) => ({ ...game, win: !game.win }))
    const [row] = pairsOf(teams([...beside(both, 'Lulu', 'UTILITY'), ...against, ...beside(jungle, 'Lulu', 'UTILITY')]), 'bot', {}).rows
    expect(row!.together).toMatchObject({ games: 31, wins: 19 })
    const [alone] = pairsOf(teams([...record('Lulu', 31, 19, 'UTILITY'), ...against, ...record('Lulu', 3, 3, 'UTILITY')]), 'bot', {}).rows
    expect(alone).toMatchObject({ together: null, total: row!.total })
  })

  it('@spec DRAFT-002.S4 jungle and mid, and top and jungle, are answered the same way', () => {
    const us = { TOP: person('A', record('Gnar', 20, 10)), JUNGLE: person('B', record('Vi', 20, 10, 'JUNGLE')), MIDDLE: person('C', record('Ahri', 20, 10, 'MIDDLE')) }
    const teams = twoTeams({ us })
    expect(pairsOf(teams, 'mid', {}).rows.map(names)).toEqual(['Vi + Ahri'])
    const top = pairsOf(teams, 'top', {})
    expect(top.rows.map(names)).toEqual(['Gnar + Vi'])
    // Nobody is there on the other side.
    expect(top).toMatchObject({ against: [{ foe: null, choice: [] }, { foe: null, choice: [] }], rows: [{ lane: 0, known: false }] })
  })

  it('@spec DRAFT-002.S5 nobody can play a champion twice, nor one of the two on the other side', () => {
    const us = {
      BOTTOM: person('Quill', [...record('Ashe', 20, 10, 'BOTTOM'), ...record('Caitlyn', 20, 10, 'BOTTOM')]),
      UTILITY: person('Tuck', [...record('Ashe', 20, 10, 'UTILITY'), ...record('Lulu', 20, 10, 'UTILITY')]),
    }
    expect(pairsOf(twoTeams({ ...bot, us }), 'bot', {}).rows.map(names)).toEqual(['Ashe + Lulu'])
  })
})

describe('help from the other roles', () => {
  const games = [...record('Vi', 11, 8, 'JUNGLE'), ...record('Sejuani', 5, 4, 'JUNGLE'), ...record('Viego', 4, 4, 'JUNGLE')]
  const top = record('Gnar', 6, 6)
  const teams = { us: { JUNGLE: person('B', games), TOP: person('A', top) }, them: { TOP: person('X', record('Darius', 20, 10)) } }
  const met = (gone: string[] = []) => {
    const found = twoTeams({ ...teams, gone })
    const against = [...games, ...top].map((game) => ({ gameId: game.id, championId: id('Darius') }))
    return { ...found, met: resultsAgainst(found.playing, against) }
  }

  it('@spec DRAFT-003.S1 own champions with 5 games against it are listed with their result', () => {
    const rows = helpAgainst(met(), 'TOP', id('Darius'))
    expect(rows.map(({ champion, player, role, games, wins }) => [champion.name, player, role, games, wins])).toEqual([
      ['Vi', 'B', 'JUNGLE', 11, 8],
      ['Sejuani', 'B', 'JUNGLE', 5, 4],
    ])
    expect(helpAgainst(met(), 'TOP', id('Garen'))).toEqual([])
    expect(helpAgainst(met(['Vi']), 'TOP', id('Darius')).map(({ champion }) => champion.name)).toEqual(['Sejuani'])
    // Games in another role do not count.
    const elsewhere = beside(games, 'Vi', 'MIDDLE')
    const roamer = twoTeams({ us: { JUNGLE: person('B', [...games, ...elsewhere]) } })
    expect(resultsAgainst(roamer.playing, elsewhere.map((game) => ({ gameId: game.id, championId: 1 })))).toEqual([])
  })

  it('@spec DRAFT-003.S2 few games are pulled towards one half', () => {
    const many = record('Vi', 40, 26, 'JUNGLE')
    const few = record('Zac', 5, 4, 'JUNGLE')
    const found = twoTeams({ us: { JUNGLE: person('B', [...many, ...few]) } })
    const against = [...many, ...few].map((game) => ({ gameId: game.id, championId: 1 }))
    // 26 of 40 are 65%, 4 of 5 are 80%.
    expect(helpAgainst({ ...found, met: resultsAgainst(found.playing, against) }, 'TOP', 1).map(({ champion }) => champion.name)).toEqual(['Vi', 'Zac'])
  })
})

describe('the first pick', () => {
  const setting: TwoTeams = {
    them: { TOP: person('X', [...record('Darius', 30, 15), ...record('Garen', 10, 5)]) },
    us: { TOP: person('A', [...record('Gnar', 20, 10), ...record('Ornn', 20, 10), ...record('Teemo', 9, 9)]), MIDDLE: person('C', record('Ahri', 30, 20, 'MIDDLE')) },
    matchups: [
      ['TOP', 'Gnar', 'Darius', 2],
      ['TOP', 'Gnar', 'Garen', -4],
      ['TOP', 'Ornn', 'Darius', -2],
      ['TOP', 'Ornn', 'Garen', 1],
    ],
  }

  it('@spec DRAFT-004.S1 the parts are the own average and everything the opponent plays, weighted by games', () => {
    const teams = twoTeams(setting)
    const [first, second] = firstPicks(teams)
    const average = laneOf(teams.lanes, 'TOP').us!.average
    expect(first).toMatchObject({ champion: { name: 'Gnar' }, player: 'A', against: 0.5, known: true, own: round(estimate(teams.lanes, 'TOP', 'Gnar') - average) })
    expect(first!.total).toBe(round(first!.own + 0.5))
    // (30 × -2 + 10 × 1) / 40
    expect(second).toMatchObject({ champion: { name: 'Ornn' }, against: -1.2 })
  })

  it('@spec DRAFT-004.S2 the worst case is named', () => {
    const [first, second] = firstPicks(twoTeams(setting))
    expect(first).toMatchObject({ worst: { champion: { name: 'Garen' }, matchup: -4 }, hard: 1, of: 2 })
    expect(second).toMatchObject({ worst: { champion: { name: 'Darius' }, matchup: -2 }, hard: 1, of: 2 })
    const [unknown] = firstPicks(twoTeams({ ...setting, matchups: [] }))
    expect(unknown).toMatchObject({ worst: null, hard: 0, known: false, against: 0 })
  })

  it('@spec DRAFT-004.S3 without an opponent, or before their games are there, a role is left out', () => {
    expect(firstPicks(twoTeams(setting)).map(({ role }) => role)).toEqual(['TOP', 'TOP'])
    const waiting = person('Y', [], { loading: true, mastery: new Map([[id('Syndra'), 90_000]]) })
    expect(firstPicks(twoTeams({ ...setting, them: { MIDDLE: waiting } }))).toEqual([])
  })
})

describe('where they are thin', () => {
  const them = {
    TOP: person('X', [...record('Darius', 30, 15), ...record('Garen', 10, 5)]),
    MIDDLE: person('Y', record('Yone', 50, 25, 'MIDDLE')),
    BOTTOM: person('Z', [...record('Jhin', 20, 10, 'BOTTOM'), ...record('Ezreal', 20, 10, 'BOTTOM')]),
    UTILITY: person('W', record('Pyke', 12, 6, 'UTILITY')),
  }

  it('@spec DRAFT-005.S1 the one with the fewest champions is first, then the one with the higher share', () => {
    const rows = thinOf(twoTeams({ them, us: { TOP: person('A', record('Gnar', 20, 10)) }, matchups: [['TOP', 'Gnar', 'Darius', 1], ['TOP', 'Gnar', 'Garen', 0.5]] }))
    expect(rows.map(({ player, known, top }) => [player, known, top.champion.name, top.share])).toEqual([
      ['Y', 1, 'Yone', 1],
      ['X', 2, 'Darius', 0.75],
      ['Z', 2, 'Ezreal', 0.5],
      ['W', 1, 'Pyke', 1],
    ])
    expect(rows[1]!.answered).toBe(0.75)
    expect(rows[0]!.answered).toBe(0)
  })

  it('@spec DRAFT-005.S2 somebody with few games is last', () => {
    const rows = thinOf(twoTeams({ them }))
    expect(rows.at(-1)).toMatchObject({ player: 'W', few: true })
    expect(rows.slice(0, -1).every(({ few }) => !few)).toBe(true)
  })
})

describe('what they could ban', () => {
  it('@spec DRAFT-006.S1 the value is the share times what is lost on the other champions', () => {
    const teams = twoTeams({
      them: { TOP: person('X', record('Darius', 30, 15)) },
      us: { TOP: person('A', [...record('Gnar', 30, 20), ...record('Ornn', 10, 5), ...record('Teemo', 5, 0)]) },
      matchups: [['TOP', 'Gnar', 'Darius', 3], ['TOP', 'Ornn', 'Darius', -1], ['TOP', 'Teemo', 'Darius', 0]],
    })
    const [first, second] = lossesOf(teams)
    const strength = (name: string, matchup: number) => estimate(teams.lanes, 'TOP', name) + matchup
    const others = (10 * strength('Ornn', -1) + 5 * strength('Teemo', 0)) / 15
    expect(first).toMatchObject({ champion: { name: 'Gnar' }, player: 'A', planB: { name: 'Ornn' }, value: round((30 / 45) * (strength('Gnar', 3) - others)) })
    expect(first!.share).toBeCloseTo(30 / 45)
    // Teemo with 5 games is no plan B and has no row, but it counts among the others.
    expect(second).toMatchObject({ champion: { name: 'Ornn' }, planB: { name: 'Gnar' } })
    expect(lossesOf(teams)).toHaveLength(2)
  })

  it('@spec DRAFT-006.S2 without another known champion there is no plan B, and the ban hurts more', () => {
    const [only] = lossesOf(twoTeams({ us: { TOP: person('A', [...record('Gnar', 30, 15), ...record('Teemo', 3, 1)]) } }))
    expect(only).toMatchObject({ champion: { name: 'Gnar' }, planB: null })
    expect(only!.value).toBeGreaterThan(0)
    expect(lossesOf(twoTeams({}))).toEqual([])
  })
})

it('@spec DRAFT-007.S1 what is gone is left for neither side', () => {
  const setting: TwoTeams = {
    them: { BOTTOM: person('Z', [...record('Jinx', 20, 10, 'BOTTOM'), ...record('Ezreal', 12, 6, 'BOTTOM'), ...record('Vayne', 2, 1, 'BOTTOM')]) },
    us: { BOTTOM: person('Q', [...record('Jinx', 20, 10, 'BOTTOM'), ...record('Ashe', 20, 10, 'BOTTOM')]), TOP: person('A', [...record('Gnar', 10, 5), ...record('Ornn', 10, 5)]) },
  }
  const left = (gone: string[]) => leftOf(twoTeams({ ...setting, gone }))
  const bot = (gone: string[]) => {
    const { us, them } = left(gone).find(({ role }) => role === 'BOTTOM')!
    return [us!.champions, them!.champions].map((list) => list.map(({ name }) => name))
  }
  expect(bot([])).toEqual([['Ashe', 'Jinx'], ['Jinx', 'Ezreal']])
  expect(bot(['Jinx'])).toEqual([['Ashe'], ['Ezreal']])
  expect(fewestLeft(left(['Jinx']))).toMatchObject({ player: 'Q' })
  expect(left([]).find(({ role }) => role === 'MIDDLE')).toEqual({ role: 'MIDDLE', us: null, them: null })
})
