// Which games at Riot belong to a match, and what they fill in. spec: MATCH-009, MATCH-010
import { expect, it } from 'vitest'
import { knowsPickOrder, nextStep, type Entry, type FixtureGame } from '../../src/core/fixture'
import { ROLES, type Match } from '../../src/core/match'
import { dayWindow, playedOf, withPlayed, type Ban, type Owner, type Played } from '../../src/core/results'

const owner = (name: string, puuid: string | null = name): Owner => ({ puuid, name, tag: 'EUW' })
const team = (...names: string[]) => names.map((name) => [owner(name)])
const OURS = team('a', 'b', 'c', 'd', 'e')
const THEIRS = team('v', 'w', 'x', 'y', 'z')

/** Ten players in the order of their roles; the first five on the blue side. Champions are 1 to 10. */
function match(names: string[], change: Partial<Match> = {}, blueWins = true): Match {
  return {
    ...{ id: 'EUW1_100', queueId: 3130, tournament: true, startedAt: 0, seconds: 1_800, patch: '16.24', outcome: 'finished' },
    players: names.map((name, i) => ({
      ...{ number: i + 1, puuid: name, riotId: `${name}#EUW`, side: i < 5 ? 100 : 200, role: ROLES[i % 5]!, championId: i + 1, championName: `C${i + 1}` },
      ...{ win: i < 5 === blueWins, kills: 1, deaths: 1, assists: 1, cs: 1, vision: 1, level: 400, icon: null, place: null },
    })),
    ...change,
  }
}
const ALL = ['a', 'b', 'c', 'd', 'e', 'v', 'w', 'x', 'y', 'z']
const pick = (side: Entry['side'], ...champions: number[]): Entry[] => champions.map((champion) => ({ kind: 'pick', side, champion }))
const played = (number: number, change: Partial<Played> = {}): Played => ({
  ...{ id: `EUW1_${number}`, result: 'won', log: [...pick('us', 1, 2, 3, 4, 5), ...pick('them', 6, 7, 8, 9, 10)], roles: { 1: 'TOP' } },
  ...change,
})
const game = (number: number, change: Partial<FixtureGame> = {}): FixtureGame => ({
  ...{ number, first: number % 2 === 1 ? 'us' : 'them', result: null, log: [], roles: {}, notes: {} },
  ...change,
})

it('@spec MATCH-009.S1 takes the result, the picks with their roles, and the bans in their order', () => {
  const bans: Ban[] = [
    { side: 200, champion: 22, turn: 2 },
    { side: 100, champion: 21, turn: 1 },
    { side: 100, champion: -1, turn: 3 },
  ]
  const found = playedOf(match(ALL, {}, false), bans, OURS, THEIRS)!
  expect(found).toMatchObject({ id: 'EUW1_100', result: 'lost' })
  expect(found.log).toEqual([
    { kind: 'ban', side: 'us', champion: 21 },
    { kind: 'ban', side: 'them', champion: 22 },
    { kind: 'ban', side: 'us', champion: null },
    ...pick('us', 1, 2, 3, 4, 5),
    ...pick('them', 6, 7, 8, 9, 10),
  ])
  expect(found.roles).toMatchObject({ 1: 'TOP', 5: 'UTILITY', 6: 'TOP' })
  // The same game seen from the red side.
  expect(playedOf(match(ALL), [], THEIRS, OURS)).toMatchObject({ result: 'lost', log: [...pick('us', 6, 7, 8, 9, 10), ...pick('them', 1, 2, 3, 4, 5)] })
})

it('@spec MATCH-009.S1 only takes what makes sense: no bans that nobody used, no roles that are missing, no champion twice', () => {
  const unused = [100, 200].flatMap((side) => [1, 2].map((turn): Ban => ({ side, champion: -1, turn })))
  const plain = match(ALL)
  plain.players = plain.players.map((player) => ({ ...player, role: null }))
  expect(playedOf(plain, unused, OURS, THEIRS)).toMatchObject({ roles: {}, log: [...pick('us', 1, 2, 3, 4, 5), ...pick('them', 6, 7, 8, 9, 10)] })
  const twice = match(ALL)
  twice.players[9]!.championId = 1
  expect(playedOf(twice, [], OURS, THEIRS)).toMatchObject({ result: 'won', log: [], roles: {} })
  // A ban that was picked as well cannot be one.
  expect(playedOf(match(ALL), [{ side: 100, champion: 7, turn: 1 }], OURS, THEIRS)!.log).toHaveLength(10)
})

it('@spec MATCH-009.S2 needs three of ours on one side and two of theirs on the other', () => {
  const with_ = (ours: string[], theirs: string[]) => {
    const fill = (names: string[], from: string) => [...names, ...Array.from({ length: 5 - names.length }, (_, i) => `${from}${i}`)]
    return playedOf(match([...fill(ours, 'stranger'), ...fill(theirs, 'other')]), [], OURS, THEIRS)
  }
  expect(with_(['a', 'b', 'c'], ['v', 'w'])).not.toBeNull()
  expect(with_(['a', 'b'], ['v', 'w', 'x', 'y', 'z'])).toBeNull()
  expect(with_(['a', 'b', 'c', 'd', 'e'], ['v'])).toBeNull()
  // Theirs with us in one team is no match against them.
  expect(with_(['a', 'b', 'c', 'v', 'w'], [])).toBeNull()
})

it('@spec MATCH-009.S2 needs everybody of a team with fewer players, and somebody at all', () => {
  const three = match(['a', 'b', '1', '2', '3', 'v', '4', '5', '6', '7'])
  expect(playedOf(three, [], team('a', 'b'), team('v'))).not.toBeNull()
  expect(playedOf(three, [], team('a', 'c'), team('v'))).toBeNull()
  expect(playedOf(three, [], [], team('v'))).toBeNull()
  expect(playedOf(three, [], team('a', 'b'), [[]])).toBeNull()
})

it('@spec MATCH-009.S3 leaves out what was not played to the end', () => {
  expect(playedOf(match(ALL, { outcome: 'remake' }), [], OURS, THEIRS)).toBeNull()
  expect(playedOf(match(ALL, { outcome: 'aborted' }), [], OURS, THEIRS)).toBeNull()
})

it('@spec MATCH-009.S4 knows a player by any account, and by the Riot ID before the account was looked up', () => {
  const several = [[owner('main'), owner('a')], [owner('b', null)], [owner('c')]]
  expect(playedOf(match(ALL), [], several, THEIRS)).not.toBeNull()
})

it('@spec MATCH-009.S5 a match day goes from six in the morning to six in the morning', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2027, 0, day, hour, minute).getTime()
  const { from, to } = dayWindow('2027-01-16')
  expect([from, to]).toEqual([at(16, 6), at(17, 6)])
  const clockChange = dayWindow('2027-03-27')
  expect(clockChange.to).toBe(new Date(2027, 2, 28, 6).getTime())
})

it('@spec MATCH-009.S1 fills the empty game first and adds the others, each side picking first in turn', () => {
  const games = withPlayed([game(1)], [played(102, { result: 'lost' }), played(101)])
  expect(games.map(({ number, first, result, riotGame }) => [number, first, result, riotGame])).toEqual([
    [1, 'us', 'won', 'EUW1_101'],
    [2, 'them', 'lost', 'EUW1_102'],
  ])
  expect(games[1]!.log).toHaveLength(10)
  expect(games[0]!.roles).toEqual({ 1: 'TOP' })
})

it('@spec DRAFT-009.S9 the order of the picks is known when a player entered them, not from Riot', () => {
  const [fromRiot] = withPlayed([game(1)], [played(101)])
  expect(knowsPickOrder(fromRiot!)).toBe(false)
  const entered = game(1, { log: [...pick('us', 1), ...pick('them', 6, 7), ...pick('us', 2, 3), ...pick('them', 8)] })
  expect(knowsPickOrder(entered)).toBe(true)
  // Only its result is from Riot.
  expect(knowsPickOrder(withPlayed([entered], [played(101)])[0]!)).toBe(true)
  expect(knowsPickOrder(game(1))).toBe(true)
})

it('@spec MATCH-009.S7 the draft of a game without bans is complete, one that was entered in part is not', () => {
  const [whole] = withPlayed([game(1)], [played(101)])
  expect(nextStep(whole!)).toBeNull()
  const [part] = withPlayed([game(1, { log: pick('us', 1, 2) })], [played(101)])
  expect(nextStep(part!)).toMatchObject({ kind: 'ban', side: 'us', number: 1 })
})

it('@spec MATCH-010.S1 a draft that was entered gets only the result', () => {
  const log = [...pick('them', 6, 7), ...pick('us', 3, 1)]
  const before = game(1, { log, roles: { 3: 'TOP' }, notes: { ban: 'Ahri' } })
  expect(withPlayed([before], [played(101)])).toEqual([{ ...before, result: 'won', riotGame: 'EUW1_101' }])
})

it('@spec MATCH-010.S2 a result that was entered stays, and the picks are added', () => {
  const [first] = withPlayed([game(1, { result: 'lost' })], [played(101)])
  expect(first).toMatchObject({ result: 'lost', riotGame: 'EUW1_101' })
  expect(first!.log).toHaveLength(10)
})

it('@spec MATCH-010.S3 a draft with other picks was not this game', () => {
  const exercise = game(1, { log: pick('us', 1, 21, 22, 23) })
  expect(withPlayed([exercise, game(2)], [played(101)]).map(({ riotGame }) => riotGame)).toEqual([undefined, 'EUW1_101'])
  expect(withPlayed([exercise], [played(101)])[0]).toEqual(exercise)
  expect(withPlayed([exercise], [played(101)])).toHaveLength(2)
  // Exactly half is enough, and two picks say nothing yet.
  expect(withPlayed([game(1, { log: pick('us', 1, 2, 22, 23) })], [played(101)])).toHaveLength(1)
  expect(withPlayed([game(1, { log: pick('us', 22, 23) })], [played(101)])).toHaveLength(1)
})

it('@spec MATCH-010.S5 half of the picks do not make it the later game while an earlier one is empty', () => {
  const later = (...champions: number[]) => game(2, { log: pick('us', ...champions) })
  const numbers = (log: FixtureGame) => withPlayed([game(1), log], [played(101)]).map(({ riotGame }) => riotGame)
  expect(numbers(later(1, 2, 31, 32))).toEqual(['EUW1_101', undefined])
  expect(numbers(later(1, 2, 3, 32))).toEqual([undefined, 'EUW1_101'])
})

it('@spec MATCH-010.S1 the picks decide, not the order, when a game in between is missing at Riot', () => {
  const second = game(2, { log: pick('us', 31, 32, 33) })
  const found = withPlayed([game(1), second], [played(105, { log: [...pick('us', 31, 32, 33, 34, 35), ...pick('them', 36, 37, 38, 39, 40)] })])
  expect(found.map(({ riotGame }) => riotGame)).toEqual([undefined, 'EUW1_105'])
})

it('@spec MATCH-009.S1 a later game never goes before an earlier one', () => {
  const games = [game(1), game(2, { riotGame: 'EUW1_101', result: 'won' })]
  expect(withPlayed(games, [played(102)]).map(({ riotGame }) => riotGame)).toEqual([undefined, 'EUW1_101', 'EUW1_102'])
  expect(withPlayed(games, [played(99)]).map(({ riotGame }) => riotGame)).toEqual(['EUW1_99', 'EUW1_101'])
})
