import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { compareTeams, round, type CompareInput, type ComparePlayer } from '../../src/core/compare'
import { ROLES, type Role } from '../../src/core/match'
import type { Game } from '../../src/core/stats'
import { champions, DAY, named, NOW, person, record, strengthOf, value } from './sides'

interface Setting {
  them?: ComparePlayer | null
  us?: ComparePlayer | null
  gone?: string[]
  /** Matchup of our champion against theirs, as the page shows it. */
  matchups?: [own: string, enemy: string, points: number][]
  general?: Record<string, number>
}
function inTop({ them = null, us = null, gone = [], matchups = [], general = {} }: Setting) {
  const result = compareTeams({
    lanes: [{ role: 'TOP', them, us, choice: { them: [], us: [] } }],
    gone: new Set(gone.map((name) => named(name).id)),
    values: matchups.map(([own, enemy, points]) => value(own, enemy, points, general[enemy] ?? 0, 'TOP')),
    strength: strengthOf(general),
    champions,
    now: NOW,
  })
  const lane = result.lanes[0]!
  const theirs = (name: string) => lane.theirs.find(({ champion }) => champion.name === name)!
  const ours = (name: string) => lane.ours.find(({ champion }) => champion.name === name)!
  return { ...result, lane, theirs, ours, listed: result.bans.map(({ champion }) => champion.name) }
}

// The invented teams of the mockup.
interface MockChampion {
  name: string
  games: number
  wins: number
  mastery: number
}
interface MockPlayer {
  name: string
  role: Role
  substitute?: boolean
  games: number
  wins: number
  average: number
  champs: MockChampion[]
}
interface MockRow {
  champion: string
  betterOnIt: number
  harderForUs: number
  value: number
  low: number
  high: number
  verdict: string
  answers: { champion: string; own: number; matchup: number; total: number; few: boolean; tie: boolean }[]
}
interface Mock {
  own: { players: MockPlayer[] }
  enemy: { players: MockPlayer[] }
  general: Record<string, number>
  matchup: Record<string, Record<string, number>>
  calculate(choice?: { lineup?: Partial<Record<Role, string>>; gone?: string[] }): { lanes: { role: Role; them: { champs: MockRow[] } }[]; bans: MockRow[]; answered: MockRow[] }
}
const window: { TEAMS?: Mock } = {}
new Function('window', readFileSync('spec/design/mockups/team-data.js', 'utf8'))(window)
const mock = window.TEAMS!

/** The games of the role, and as many games without a role as give the average of the mockup. */
function mockPlayer({ name, role, games, wins, average, champs }: MockPlayer): ComparePlayer {
  const played = champs.flatMap((champ) => record(champ.name, champ.games, champ.wins, role))
  let more = 0
  const winsOf = () => Math.round((average / 100) * (games + more)) - wins
  while (winsOf() < 0 || winsOf() > more || Math.abs((100 * (wins + winsOf())) / (games + more) - average) > 0.005) more++
  return person(name, [...played, ...record('Elsewhere', more, winsOf(), null)], { mastery: new Map(champs.map((champ) => [named(champ.name).id, champ.mastery])) })
}

/**
 * The mockup's matchups are effects of the pair for its ban values, and what the page shows in its tables.
 * The app's table also holds how strong the enemy champion is in general, so it can only be fed to match one of the two.
 */
function mockTeams({ lineup = {}, gone = [], feed = 'pair' }: { lineup?: Partial<Record<Role, string>>; gone?: string[]; feed?: 'pair' | 'shown' } = {}) {
  const starter = (players: MockPlayer[], role: Role) => players.find(({ name }) => name === lineup[role]) ?? players.find((p) => p.role === role && !p.substitute)!
  const lanes = ROLES.map((role) => ({
    role,
    them: mockPlayer({ ...starter(mock.enemy.players, role), role }),
    us: mockPlayer({ ...starter(mock.own.players, role), role }),
    choice: { them: [], us: [] },
  }))
  const general = mock.general
  const values = lanes.flatMap(({ role, them, us }) =>
    [...new Set(us.games.filter((game) => game.role === role).map((game) => game.champion.name))].flatMap((own) =>
      [...new Set(them.games.filter((game) => game.role === role).map((game) => game.champion.name))].flatMap((enemy) => {
        const points = mock.matchup[own]?.[enemy]
        return points === undefined ? [] : [value(own, enemy, points, feed === 'shown' ? (general[enemy] ?? 0) : 0, role)]
      }),
    ),
  )
  return compareTeams({ lanes, gone: new Set(gone.map((name) => named(name).id)), values, strength: strengthOf(general), champions, now: NOW })
}
const rowsOf = (result: ReturnType<typeof mockTeams>) => result.lanes.flatMap(({ theirs }) => theirs)
const rowOf = (result: ReturnType<typeof mockTeams>, name: string) => rowsOf(result).find(({ champion }) => champion.name === name)!
const whole = (value: number) => Math.round(value) + 0

it('@spec SCOUT-014.S1 gives Fiora and Pyke the numbers of the example', () => {
  const result = mockTeams()
  const fiora = rowOf(result, 'Fiora').ban!
  expect([whole(fiora.value), fiora.betterOnIt, fiora.harderForUs, whole(fiora.low), whole(fiora.high)]).toEqual([5, 5.2, 1.2, -1, 11])
  const pyke = rowOf(result, 'Pyke').ban!
  expect([whole(pyke.value), whole(pyke.low), whole(pyke.high)]).toEqual([3, -4, 10])
})

it('@spec SCOUT-015.S1 says worth with a range completely above 0, else probably', () => {
  expect(rowOf(mockTeams(), 'Fiora').ban!.verdict).toBe('probably')
  const { ban } = inTop({ them: person('them', [...record('Fiora', 100, 85), ...record('Jax', 40, 12)]) }).theirs('Fiora')
  expect(ban!.low).toBeGreaterThan(0.5)
  expect(ban!.verdict).toBe('worth')
})

it('@spec SCOUT-015.S1 the range is wider with fewer than 30 games in the role', () => {
  const spread = (games: number) => {
    const { ban, share } = inTop({ them: person('them', [...record('Fiora', games - 10, games - 10), ...record('Jax', 10, 0)]) }).theirs('Fiora')
    return (ban!.high - ban!.low) / 2 / share
  }
  expect(spread(29)).toBeCloseTo(11, 0)
  expect(spread(30)).toBeCloseTo(8, 0)
})

it.each([
  ['as they are', {}],
  ['with a substitute', { lineup: { JUNGLE: 'Murmel' } }],
  ['with champions gone', { gone: ['Fiora', 'Lee Sin', 'Gnar'] }],
])('@spec SCOUT-014.S1 SCOUT-015.S1 calculates the teams of the mockup like the mockup, %s', (_, choice) => {
  const result = mockTeams(choice)
  const expected = mock.calculate(choice)
  for (const row of expected.lanes.flatMap(({ them }) => them.champs)) {
    const { ban, answers } = rowOf(result, row.champion)
    if (row.verdict === 'tooFew') expect(ban, row.champion).toBeNull()
    else {
      for (const part of ['betterOnIt', 'harderForUs', 'value', 'low', 'high'] as const) expect(Math.abs(ban![part] - row[part]), `${row.champion} ${part}`).toBeLessThanOrEqual(0.5)
      expect(ban!.verdict, row.champion).toBe(row.verdict)
    }
    // Equal totals have no order of their own: the mockup keeps the one of its list, the page goes by name.
    const ordered = (list: { name: string; total: number; few: boolean; tie: boolean }[]) =>
      list.toSorted((a, b) => Number(a.few) - Number(b.few) || b.total - a.total || a.name.localeCompare(b.name))
    // The mockup's totals are without how strong their champion is in general; the app's table has it in.
    const general = Math.round(-(mock.general[row.champion] ?? 0) * 10) / 10
    const shown = ordered(answers.map((a) => ({ ...a, name: a.champion.name, total: a.total - general })))
    const wanted = ordered(row.answers.map((a) => ({ ...a, name: a.champion, few: Boolean(a.few) })))
    expect(shown.map((a) => a.name), row.champion).toEqual(wanted.map((a) => a.name))
    shown.forEach((answer, i) => expect(Math.abs(answer.total - wanted[i]!.total), `${row.champion} answer`).toBeLessThanOrEqual(0.5))
    expect(shown.filter((a) => a.tie).length, row.champion).toBe(wanted.filter((a) => a.tie).length)
  }
  expect(result.bans.map(({ champion }) => champion.name)).toEqual(expected.bans.map(({ champion }) => champion))
  expect(result.answered.map(({ champion }) => champion.name)).toEqual(expected.answered.map(({ champion }) => champion))
})

it('@spec SCOUT-016.S1 the answer is the own estimate plus the matchup, the best first', () => {
  const { answers } = rowOf(mockTeams({ feed: 'shown' }), 'Fiora')
  expect(answers[0]).toMatchObject({ champion: { name: 'Aatrox' }, own: 51.6, matchup: 3.5, total: 55.1, tie: false })
  for (const { own, matchup, total } of answers) expect(total).toBeCloseTo(own + matchup!, 9)
  // Less than 2 points behind the best one is a tie.
  expect(answers.filter(({ tie }) => tie).map(({ champion }) => champion.name)).toEqual(['Gnar', 'Malphite'])
})

it('@spec SCOUT-017.S1 shows how an own champion stands against each of theirs', () => {
  const gnar = mockTeams({ feed: 'shown' }).lanes[0]!.ours.find(({ champion }) => champion.name === 'Gnar')!
  const matchups = gnar.against.map(({ matchup }) => matchup!)
  expect(matchups.toSorted((a, b) => b - a)).toEqual([3.4, 2.3, 2.3, 1.2])
  expect(gnar.against.map(({ total }) => total)).toEqual(gnar.against.map(({ total }) => total).toSorted((a, b) => b - a))
  for (const { matchup, total } of gnar.against) expect(total).toBeCloseTo(gnar.estimate! + matchup!, 9)
})

it('@spec SCOUT-018.S1 SCOUT-018.S2 a gone champion is out of shares, bans and answers', () => {
  const result = mockTeams({ gone: ['Fiora'] })
  const top = result.lanes[0]!
  expect(top.theirs.at(-1)).toMatchObject({ champion: { name: 'Fiora' }, gone: true, share: 0, ban: null, answers: [] })
  expect(Math.round(100 * rowOf(result, 'Jax').share)).toBe(55)
  expect(result.bans.some(({ champion }) => champion.name === 'Fiora')).toBe(false)
  const gnarGone = mockTeams({ gone: ['Gnar'] }).lanes[0]!
  expect(gnarGone.theirs.every(({ answers }) => answers.every(({ champion }) => champion.name !== 'Gnar'))).toBe(true)
  expect(gnarGone.ours.find(({ champion }) => champion.name === 'Gnar')!.against).toEqual([])
  expect(mockTeams({ gone: [] })).toEqual(mockTeams())
})

it('@spec SCOUT-020.S1 SCOUT-020.S2 a substitute brings their own champions', () => {
  const jungle = mockTeams({ lineup: { JUNGLE: 'Murmel' } }).lanes[1]!
  const murmel = mock.enemy.players.find(({ name }) => name === 'Murmel')!
  expect(jungle.them!.name).toBe('Murmel')
  expect(jungle.theirs.map(({ champion }) => champion.name).toSorted()).toEqual(murmel.champs.map(({ name }) => name).toSorted())
  const teams = { them: person('them', record('Fiora', 40, 20)), matchups: [] }
  expect(inTop({ ...teams, us: person('sub', record('Teemo', 30, 20)) }).theirs('Fiora').answers.map(({ champion }) => champion.name)).toEqual(['Teemo'])
})

it('@spec SCOUT-012.S1 shows share, games and win rate', () => {
  const them = person('them', [...record('Fiora', 104, 63), ...record('Jax', 31, 14)])
  const fiora = inTop({ them }).theirs('Fiora')
  expect([Math.round(100 * fiora.share), fiora.games, Math.round(fiora.winRate!)]).toEqual([77, 104, 61])
})

it('@spec SCOUT-012.S2 gives all champions, the most played first', () => {
  const them = person('them', ['A', 'B', 'C', 'D', 'E', 'F', 'G'].flatMap((name, i) => record(name, 20 - i, 5)))
  expect(inTop({ them }).lane.theirs.map(({ champion }) => champion.name)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G'])
})

it('@spec SCOUT-012.S3 puts the highest account first', () => {
  const account = (id: string, tier: string, division: string) => ({ id, name: id, tag: 'EUW', region: 'euw1' as const, rank: { tier, division, points: 0 }, level: 400, icon: null, solo: { games: 0, wins: 0 }, notFound: false })
  const accounts = [account('gold', 'GOLD', 'I'), { ...account('none', 'IRON', 'IV'), rank: null }, account('diamond', 'DIAMOND', 'IV'), account('emerald', 'EMERALD', 'I')]
  const them = person('them', record('Fiora', 1, 1), { accounts })
  expect(inTop({ them }).lane.them!.accounts.map(({ id }) => id)).toEqual(['diamond', 'emerald', 'gold', 'none'])
})

it('@spec SCOUT-012.S4 marks what both play, what has few games and what is new', () => {
  const them = person('them', [...record('New', 8, 4, 'TOP', 13), ...record('New', 5, 2, 'TOP', 15), ...record('Old', 8, 4, 'TOP', 1), ...record('Old', 6, 2, 'TOP', 30), ...record('Shared', 9, 5, 'TOP', 20)])
  const us = person('us', [...record('Own', 20, 10), ...record('Shared', 1, 1, 'MIDDLE')])
  const found = inTop({ them, us })
  expect(found.theirs('New')).toMatchObject({ isNew: true, last14Days: 8, few: false, both: null })
  expect(found.theirs('Old')).toMatchObject({ isNew: false, last14Days: 8 })
  expect(found.theirs('Shared')).toMatchObject({ both: 'some', few: true })
  expect(found.ours('Own').both).toBeNull()
})

it('@spec SCOUT-012.S4 nothing is new when only recent games are known, or when it was played as much before', () => {
  // The newest 100 games of somebody who plays five a day reach back 20 days. Two of five were always on A.
  const steady = [...record('A', 28, 14, 'TOP', 7), ...record('B', 42, 21, 'TOP', 7), ...record('A', 12, 6, 'TOP', 17), ...record('B', 18, 9, 'TOP', 17)]
  expect(inTop({ them: person('them', steady) }).lane.theirs.map(({ isNew }) => isNew)).toEqual([false, false])
  // Not one older game is known.
  expect(inTop({ them: person('them', record('A', 20, 10, 'TOP', 7)) }).theirs('A').isNew).toBe(false)
  // Half of all games on it are old, although it is played four times as much as before.
  expect(inTop({ them: person('them', [...record('A', 8, 4, 'TOP', 1), ...record('A', 8, 4, 'TOP', 30), ...record('B', 24, 12, 'TOP', 30)]) }).theirs('A').isNew).toBe(false)
  // The role is new as well.
  expect(inTop({ them: person('them', [...record('A', 20, 10, 'TOP', 7), ...record('Ahri', 10, 5, 'MIDDLE', 30)]) }).theirs('A').isNew).toBe(true)
})

it('@spec SCOUT-012.S5 names the most played champion of another role from 5 games on', () => {
  const them = (games: number) => person('them', [...record('Fiora', 40, 20), ...record('Sylas', games, 3, 'JUNGLE'), ...record('Vi', 1, 0, 'JUNGLE')])
  // Four games on Sylas and one on Vi are five in the role.
  expect(inTop({ them: them(4) }).lane.them!.also).toEqual({ champion: named('Sylas'), role: 'JUNGLE', games: 4 })
  expect(inTop({ them: them(3) }).lane.them!.also).toBeNull()
})

it('@spec SCOUT-012.S7 says when nothing is known in a role', () => {
  const found = inTop({ them: person('them', record('Ahri', 30, 15, 'MIDDLE')) })
  expect(found.lane.them).toMatchObject({ stage: 'nothing', gamesInRole: 0, games: 30, few: true })
  expect([found.lane.us, found.lane.theirs, found.bans, found.answered]).toEqual([null, [], [], []])
  expect(found.lanes.map(({ role }) => role)).toEqual(ROLES)
})

const mastered = new Map(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name, i) => [named(name).id, (7 - i) * 100_000]))

it('@spec SCOUT-013.S1 shows the six champions with the most points while the games are missing', () => {
  const found = inTop({ them: person('them', record('A', 19, 10), { mastery: mastered, loading: true }), us: person('us', record('Own', 20, 10)) })
  expect(found.lane.them).toMatchObject({ stage: 'mastery', few: false })
  expect(found.lane.theirs.map(({ champion }) => champion.name)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
  expect(found.theirs('A').share).toBeCloseTo(7 / 27, 9)
  expect(found.lane.theirs.every(({ ban, answers, few }) => !ban && answers.length === 0 && !few)).toBe(true)
  expect([found.bans, found.answered]).toEqual([[], []])
  const ours = inTop({ us: person('us', record('Own', 1, 1), { mastery: mastered, loading: true }) }).lane.ours
  expect(ours.map(({ estimate, against }) => [estimate, against.length])).toEqual(Array.from({ length: 6 }, () => [null, 0]))
})

it('@spec SCOUT-013.S2 shows the games and ban values from 20 games on', () => {
  const found = inTop({ them: person('them', [...record('A', 15, 12), ...record('B', 5, 1)], { mastery: mastered, loading: true }) })
  expect(found.lane.them!.stage).toBe('games')
  expect(found.theirs('A').ban).not.toBeNull()
})

it('@spec SCOUT-014.S2 counts a new champion for a player with only one', () => {
  // Average 70. Estimate with 40 games: (28 + 140 - 10 / 256) / 240 = 69.98. The new one: 70 - 5 - 3 as a one-trick = 62.
  const { ban } = inTop({ them: person('them', record('Fiora', 40, 28)) }).theirs('Fiora')
  expect(ban).toEqual({ betterOnIt: 8, harderForUs: 0, value: 8, low: 0, high: 16, verdict: 'probably', shared: null })
})


it('@spec SCOUT-014.S3 takes the average of our player without a champion of 10 games', () => {
  const them = person('them', [...record('Fiora', 30, 21), ...record('Jax', 30, 12)])
  const us = person('us', [...record('Teemo', 9, 9), ...record('Garen', 11, 0, 'MIDDLE')])
  const found = inTop({ them, us, matchups: [['Teemo', 'Fiora', 10]] })
  expect(found.theirs('Fiora').ban!.harderForUs).toBe(0)
  expect(found.theirs('Fiora').answers).toMatchObject([{ champion: { name: 'Teemo' }, few: true, tie: false }])
})

it('@spec SCOUT-014.S4 counts only the general strength of the enemy when nothing is known about the pair', () => {
  const them = person('them', record('Fiora', 30, 15))
  const us = person('us', record('Teemo', 30, 15))
  const [without] = inTop({ them, us }).theirs('Fiora').answers
  expect(without).toMatchObject({ matchup: null, known: false, total: without!.own })
  const strong = inTop({ them, us, general: { Fiora: 1.5 } })
  expect(strong.theirs('Fiora').answers[0]).toMatchObject({ matchup: -1.5, known: false })
  expect(strong.ours('Teemo').against[0]).toMatchObject({ matchup: -1.5, known: false })
  const [listed] = inTop({ them, us, general: { Fiora: 1.5 }, matchups: [['Teemo', 'Fiora', 2]] }).theirs('Fiora').answers
  expect(listed).toMatchObject({ matchup: 2, known: true })
  // One own game in it is something, too.
  const met = record('Teemo', 30, 15).map((game, i) => (i === 0 ? { ...game, opponent: named('Fiora') } : game))
  expect(inTop({ them, us: person('us', met) }).theirs('Fiora').answers[0]).toMatchObject({ known: true })
})

it('@spec SCOUT-014.S5 gives no value with fewer than 10 games', () => {
  const found = inTop({ them: person('them', [...record('Fiora', 30, 15), ...record('Jax', 9, 9)]) })
  expect(found.theirs('Jax')).toMatchObject({ ban: null, few: true })
  expect(found.listed).not.toContain('Jax')
})

it('@spec SCOUT-015.S2 a player with few games stands behind one less than 2 points apart, and no further', () => {
  const lane = (role: Role, name: string, games: number) => ({
    role,
    them: person(name, [...record(name, games / 2, games / 4, role), ...record(`${name} other`, games / 2, games / 4, role)]),
    us: null,
    choice: { them: [], us: [] },
  })
  // Three values about 1 apart, the highest and the lowest of players with few games.
  const lanes = [lane('TOP', 'Few high', 28), lane('JUNGLE', 'Enough', 40), lane('MIDDLE', 'Few low', 28)]
  const order = (input: typeof lanes) => {
    const result = compareTeams({ lanes: input, gone: new Set(), values: [], strength: strengthOf({ 'Few high': 11.8, Enough: 9.9, 'Few low': 7.5 }), champions, now: NOW })
    const valueOf = (name: string) => result.lanes.flatMap(({ theirs }) => theirs).find(({ champion }) => champion.name === name)!.ban!.value
    return { names: result.bans.map(({ champion }) => champion.name), values: ['Few high', 'Enough', 'Few low'].map(valueOf) }
  }
  const { names, values } = order(lanes)
  expect(values).toEqual([5.5, 4.5, 3.5])
  expect(names).toEqual(['Enough', 'Few high', 'Few low'])
  expect(order(lanes.toReversed()).names).toEqual(names)
})

it('@spec SCOUT-015.S3 names a much played champion that is not listed, with the reason', () => {
  const them = person('them', [...record('Fiora', 20, 10), ...record('Jax', 20, 10)])
  const us = person('us', record('Teemo', 30, 15))
  const reasons = (matchups: Setting['matchups']) => inTop({ them, us, matchups }).answered.map(({ champion, reason, answer }) => [champion.name, reason, answer?.name ?? null])
  expect(reasons([['Teemo', 'Fiora', 3]])).toContainEqual(['Fiora', 'answer', 'Teemo'])
  expect(reasons([])).toEqual([['Fiora', 'notBetter', null], ['Jax', 'notBetter', null]])
  const few = inTop({ them: person('them', record('Fiora', 9, 5)) })
  expect(few.answered).toMatchObject([{ reason: 'tooFew' }])
  // 35% of the games is much, 34% is not.
  const named35 = (games: number) => inTop({ them: person('them', [...record('Fiora', games, 0), ...record('Jax', 100 - games, 50)]) }).answered.map(({ champion }) => champion.name)
  expect(named35(35)).toContain('Fiora')
  expect(named35(34)).not.toContain('Fiora')
})

it('@spec SCOUT-015.S4 lists nothing when no value reaches 2', () => {
  const found = inTop({ them: person('them', [...record('Fiora', 20, 10), ...record('Jax', 20, 10)]) })
  expect(found.bans).toEqual([])
})

it('@spec SCOUT-016.S2 SCOUT-016.S3 an answer with few games stands last, and the record is complete', () => {
  const them = person('them', record('Fiora', 12, 9, 'TOP', 3), { mastery: new Map([[named('Fiora').id, 5_000]]) })
  const us = person('us', [...record('Weak', 20, 5), ...record('Strong', 5, 5)])
  const found = inTop({ them, us })
  expect(found.theirs('Fiora').answers.map(({ champion, few }) => [champion.name, few])).toEqual([['Weak', false], ['Strong', true]])
  expect(found.theirs('Fiora')).toMatchObject({ games: 12, wins: 9, winRate: 75, last14Days: 12, lastPlayedAt: NOW - 3 * DAY, mastery: 5_000 })
})

it('@spec SCOUT-018.S1 stays without numbers that are none when everything is gone or unplayed', () => {
  const settings: Setting[] = [
    { them: person('them', record('Fiora', 1, 0)), us: person('us', record('Fiora', 1, 1)), gone: ['Fiora'] },
    { them: person('them', record('Fiora', 1, 1)), us: person('us', []) },
    { them: person('them', []), us: person('us', [], { loading: true }) },
    { them: person('them', record('Fiora', 30, 30)), us: person('us', record('Fiora', 30, 0)) },
  ]
  for (const setting of settings) {
    const { lanes, bans, answered } = inTop(setting)
    const broken: string[] = []
    JSON.stringify([lanes, bans, answered], (key, value: unknown) => {
      if (typeof value === 'number' && !Number.isFinite(value)) broken.push(key)
      return value
    })
    expect(broken).toEqual([])
  }
})

/** So much that nothing is left to learn, however few games a champion has. */
const known = (...names: string[]) => new Map(names.map((name) => [named(name).id, 6_000_000]))

/**
 * How much better the main champion is than the other one, when both are won half the time.
 * The estimate of the other one is 50 without the rule, so all of the difference is what it loses.
 */
function oneTrickGap(main: number, other: number) {
  const them = person('them', [...record('Main', main, main / 2), ...record('Other', other, other / 2)], { mastery: known('Main', 'Other') })
  return inTop({ them }).theirs('Main').ban!.betterOnIt
}
/** `points` lost by a champion with `games` games that are won half the time. */
const gapOf = (points: number, games: number) => Math.round((2000 * points) / (games + 200)) / 10

it.each([
  // main games, games of the other champion, points it loses
  [28, 12, 3], // 70% of 40 games: all
  [36, 12, 3], // beyond 70% no more
  [24, 16, 1.35], // 60%: half, and 9 tenths for 16 games
  [20, 20, 0], // 50%: nothing
  [20, 10, 1.25], // 30 games in the role: half, at 67% of them
  [60, 14, 3], // 15 games or fewer: all
  [60, 20, 1.5],
  [60, 26, 0], // from 25 games: nothing
])('@spec SCOUT-014.S1 the one-trick rule is gradual: %i games on the main champion, %i on another', (main, other, points) => {
  expect(oneTrickGap(main, other)).toBe(gapOf(points, other))
})

it.each([
  [20, 5], // no one-trick yet: average - 5
  [30, 6.5], // half of the 3 points
  [40, 8],
])('@spec SCOUT-014.S2 the champion to learn loses as a champion without games does, with %i games in the role', (games, betterOnIt) => {
  const them = person('them', [...record('Main', games, games / 2), ...record('Elsewhere', 40, 20, 'JUNGLE')], { mastery: known('Main') })
  expect(inTop({ them }).theirs('Main').ban!.betterOnIt).toBe(betterOnIt)
})

it('@spec SCOUT-018.S1 a gone champion still makes its player a one-trick', () => {
  const them = person('them', [...record('Main', 100, 50), ...record('B', 10, 5), ...record('C', 26, 13)], { mastery: known('Main', 'B', 'C') })
  expect(inTop({ them, gone: ['Main'] }).theirs('B').ban!.betterOnIt).toBe(-gapOf(3, 10))
})

it('@spec SCOUT-015.S6 says at most probably with less than a quarter of the games', () => {
  const jax = (games: number) => {
    const them = person('them', [...record('Jax', games, games), ...record('Other', 100 - games, 20)])
    return inTop({ them }).theirs('Jax').ban!
  }
  expect(jax(24).low).toBeGreaterThan(0.5)
  expect(jax(24).verdict).toBe('probably')
  expect(jax(25).verdict).toBe('worth')
})

/** Each lane has a player with `main` games on one champion, `wins` of them won, and `rest` games on another, half of them won. */
function twoLanes(...players: { role: Role; champion: string; main: number; wins: number; rest: number }[]) {
  const lanes = players.map(({ role, champion, main, wins, rest }) => ({
    role,
    them: person(role, [...record(champion, main, wins, role), ...record(`Other ${role}`, rest, rest / 2, role)]),
    us: null,
    choice: { them: [], us: [] },
  }))
  const result = compareTeams({ lanes, gone: new Set(), values: [], strength: strengthOf({}), champions, now: NOW })
  const of = (role: Role, champion: string) => result.lanes.find((lane) => lane.role === role)!.theirs.find((each) => each.champion.name === champion)!
  return { ...result, of }
}

it('@spec SCOUT-015.S5 lists a champion of two enemies once, with the values of both', () => {
  const { bans, of, answered } = twoLanes({ role: 'TOP', champion: 'Sett', main: 30, wins: 30, rest: 30 }, { role: 'MIDDLE', champion: 'Sett', main: 60, wins: 58, rest: 25 })
  const [top, mid] = [of('TOP', 'Sett').ban!, of('MIDDLE', 'Sett').ban!]
  expect(mid.value).toBeGreaterThan(top.value)
  const value = Math.round((top.value + mid.value) * 10) / 10
  const half = Math.hypot((top.high - top.low) / 2, (mid.high - mid.low) / 2)
  const sett = bans.filter(({ champion }) => champion.name === 'Sett')
  expect(sett).toHaveLength(1)
  expect(sett[0]).toMatchObject({ roles: ['MIDDLE', 'TOP'], value, verdict: 'worth' })
  expect(sett[0]!.low).toBeCloseTo(value - half, 0)
  expect(sett[0]!.high).toBeCloseTo(value + half, 0)
  expect(answered.map(({ champion }) => champion.name)).not.toContain('Sett')
  // The details of each of the two say the same sum, and where the other one is.
  expect([top.shared, mid.shared]).toEqual([
    { value, verdict: 'worth', roles: ['MIDDLE'] },
    { value, verdict: 'worth', roles: ['TOP'] },
  ])
  expect(of('TOP', 'Other TOP').ban!.shared).toBeNull()
})

it('@spec SCOUT-015.S5 lists it also when each value alone is under 2', () => {
  const player = { champion: 'Sett', main: 30, wins: 19, rest: 30 }
  const { bans, of } = twoLanes({ role: 'TOP', ...player }, { role: 'MIDDLE', ...player })
  const each = of('TOP', 'Sett').ban!
  expect(each.verdict).toBe('little')
  expect(each.value).toBeGreaterThan(0.75)
  expect(bans).toMatchObject([{ roles: ['TOP', 'MIDDLE'], value: 2 * each.value, verdict: 'probably' }])
})

it('@spec SCOUT-015.S2 a champion of two enemies loses a tie only when both have few games', () => {
  const order = (rest: number) =>
    twoLanes(
      { role: 'TOP', champion: 'Sett', main: 14, wins: 13, rest: 14 },
      { role: 'MIDDLE', champion: 'Sett', main: 14, wins: 13, rest },
      { role: 'JUNGLE', champion: 'Vi', main: 20, wins: 20, rest: 20 },
    ).bans
  // Both have few games: Sett is a little higher and stands second. One has 30: by value.
  const [few, enough] = [order(14), order(16)]
  for (const bans of [few, enough]) {
    const [sett, vi] = ['Sett', 'Vi'].map((name) => bans.find(({ champion }) => champion.name === name)!.value)
    expect(sett! - vi!).toBeGreaterThan(0)
    expect(sett! - vi!).toBeLessThan(2)
  }
  expect(few.map(({ champion }) => champion.name)).toEqual(['Vi', 'Sett'])
  expect(enough.map(({ champion }) => champion.name)).toEqual(['Sett', 'Vi'])
})

it('@spec SCOUT-007.S3 says few games under 30 in the role, also while more are to come', () => {
  const few = (games: number, loading: boolean) => inTop({ them: person('them', record('Fiora', games, 1), { loading }) }).lane.them!.few
  expect([few(29, true), few(29, false), few(30, true), few(19, true)]).toEqual([true, true, false, false])
})

it('@spec SCOUT-015.S3 names our answer only if it is known, good and not harder for us than the others', () => {
  const them = person('them', [...record('Fiora', 20, 10), ...record('Jax', 20, 10)])
  const us = person('us', record('Teemo', 30, 15))
  const reason = (setting: Setting) => inTop({ them, us, ...setting }).answered.find(({ champion }) => champion.name === 'Fiora')!.reason
  expect(reason({ matchups: [['Teemo', 'Fiora', 1]] })).toBe('answer')
  // As good against the other champion and better: Fiora stays the harder one.
  expect(reason({ matchups: [['Teemo', 'Fiora', 1], ['Teemo', 'Jax', 3]] })).not.toBe('answer')
  // Good only because their champion is weak in general, and nothing is known about the pair.
  expect(reason({ general: { Fiora: -3 } })).not.toBe('answer')
})

it('@spec SCOUT-014.S4 the general strength of their champion counts once', () => {
  const them = person('them', [...record('Fiora', 30, 15), ...record('Jax', 30, 15)])
  const us = person('us', record('Teemo', 30, 15))
  const strong = inTop({ them, us, general: { Fiora: 3 } })
  const { betterOnIt, harderForUs } = strong.theirs('Fiora').ban!
  expect(betterOnIt).toBeGreaterThan(2)
  expect(harderForUs).toBe(0)
  expect(strong.theirs('Fiora').answers[0]!.matchup).toBe(-3)
})

/**
 * A player who wins 60% on one champion and 45% on the others, which are played in portions of 18 games. `games` in all,
 * `inRole` of them in the role, `main` of those on the one champion. Our player has a good answer to that one only.
 */
function values(games: number, inRole: number, main: number): Map<string, number> {
  const rest = inRole - main
  const others = Array.from({ length: Math.ceil(rest / 18) }, (_, i) => Math.min(18, rest - 18 * i))
  const them = person('them', [
    ...record('Main', main, Math.round(0.6 * main)),
    ...others.flatMap((count, i) => record(`Other ${i}`, count, Math.round(0.45 * count))),
    ...record('Elsewhere', games - inRole, Math.round((games - inRole) / 2), 'JUNGLE'),
  ])
  const us = person('us', record('Teemo', 30, 15))
  const matchups: Setting['matchups'] = [['Teemo', 'Main', 3], ...others.map((_, i): [string, string, number] => ['Teemo', `Other ${i}`, -3])]
  const found = inTop({ them, us, matchups }).lane.theirs
  return new Map(found.flatMap(({ champion, ban }) => (ban ? [[champion.name, ban.value]] : [])))
}

it('@spec SCOUT-014.S1 no single game changes a value by more than 1.5 points', () => {
  let largest = 0
  const step = (from: Map<string, number>, to: Map<string, number>) => {
    for (const [name, value] of from) if (to.has(name)) largest = Math.max(largest, Math.abs(to.get(name)! - value))
  }
  for (const games of [60, 80, 100]) {
    for (let inRole = 15; inRole <= 45; inRole++) {
      for (let main = Math.ceil(0.45 * inRole); main <= 0.75 * inRole; main++) {
        const here = values(games, inRole, main)
        // One game on another champion, and one game more of either kind.
        step(here, values(games, inRole, main + 1))
        step(here, values(games, inRole + 1, main + 1))
        step(here, values(games, inRole + 1, main))
      }
    }
  }
  expect(largest).toBeGreaterThan(0)
  expect(largest).toBeLessThanOrEqual(1.5)
})

it('@spec SCOUT-015.S6 stays at probably when neither of two enemies gives it a quarter of their games', () => {
  // A fifth of the games on Sett for both, and nobody is a one-trick.
  const lanes = (['TOP', 'MIDDLE'] as const).map((role) => ({
    role,
    them: person(role, [...record('Sett', 20, 20, role), ...['A', 'B'].flatMap((name) => record(`${name} ${role}`, 40, 0, role))]),
    us: null,
    choice: { them: [], us: [] },
  }))
  const [sett] = compareTeams({ lanes, gone: new Set(), values: [], strength: strengthOf({}), champions, now: NOW }).bans
  expect(sett!.low).toBeGreaterThan(0.5)
  expect(sett).toMatchObject({ champion: { name: 'Sett' }, verdict: 'probably' })
})

it('@spec SCOUT-015.S5 gives the sum to the details also when it is under 2 and not listed', () => {
  const player = { champion: 'Sett', main: 30, wins: 16, rest: 30 }
  const { bans, of } = twoLanes({ role: 'TOP', ...player }, { role: 'MIDDLE', ...player })
  const { value, shared } = of('TOP', 'Sett').ban!
  expect(value).toBeGreaterThan(0)
  expect(2 * value).toBeLessThan(1.5)
  expect(shared).toEqual({ value: 2 * value, verdict: 'little', roles: ['MIDDLE'] })
  expect(bans).toEqual([])
})

it('@spec SCOUT-012.S9 half of the games and 20 of them, or 200,000 points, make a one-trick, on both sides', () => {
  const marked = (games: number, others: number, mastery = 0) => {
    const player = person('p', [...record('Fiora', games, 0), ...record('Jax', others, 0)], { mastery: new Map([[named('Fiora').id, mastery]]) })
    const found = inTop({ them: player, us: player })
    expect(found.ours('Fiora').oneTrick).toBe(found.theirs('Fiora').oneTrick)
    return found.theirs('Fiora').oneTrick
  }
  expect([marked(20, 20), marked(20, 21), marked(19, 10)]).toEqual([true, false, false])
  expect([marked(5, 5, 200_000), marked(5, 5, 199_999), marked(5, 6, 900_000)]).toEqual([true, false, false])
  const loading = person('l', record('Fiora', 3, 2), { loading: true, mastery: new Map([[named('Fiora').id, 700_000]]) })
  expect(inTop({ them: loading }).theirs('Fiora')).toMatchObject({ mastery: 700_000, oneTrick: false })
})

it('@spec SCOUT-023.S4 says how well a champion is played, around the average of the player', () => {
  const player = person('p', [...record('Fiora', 40, 30), ...record('Jax', 40, 10)], { mastery: known('Fiora', 'Jax') })
  const { ours, theirs, lane } = inTop({ us: player, them: player, general: { Fiora: 1.5 } })
  // Half of all games are won. (30 + 2 * 51.5) / 240 = 55.4, without the average and the strength of Fiora 3.9.
  expect(ours('Fiora').plays).toBe(3.9)
  expect(ours('Jax').plays).toBe(round((100 * (10 + 100)) / 240 - 50))
  // The enemy is a one-trick from half of the games on; at exactly half nothing is taken.
  expect(theirs('Fiora').plays).toBe(3.9)
  expect(lane.ours.every(({ plays }) => plays !== null)).toBe(true)
  const waiting = inTop({ us: person('w', [], { loading: true, mastery: known('Fiora') }) })
  expect(waiting.ours('Fiora')).toMatchObject({ plays: null, oneTrick: false })
})

it('@spec SCOUT-017.S1 counts only the matchups of the lane, not those against other roles', () => {
  const them = person('them', record('Fiora', 30, 15))
  const us = person('us', record('Teemo', 30, 15))
  const rest = { gone: new Set<number>(), strength: strengthOf({}), champions, now: NOW }
  const other = { ...value('Teemo', 'Fiora', 8, 0, 'TOP'), opponentRole: 'JUNGLE' as const }
  const found = compareTeams({ ...rest, lanes: [{ role: 'TOP', them, us, choice: { them: [], us: [] } }], values: [other] })
  expect(found.lanes[0]!.theirs[0]!.answers[0]).toMatchObject({ matchup: null, known: false })
})


/** Mastery points by the name of the champion. */
const points = (of: Record<string, number>) => new Map(Object.entries(of).map(([name, each]) => [named(name).id, each]))
const listed = (list: { champion: { name: string }; mastery: number }[]) => list.map(({ champion, mastery }) => [champion.name, mastery])

it('@spec SCOUT-012.S12 champions without a ranked game in any role are listed from 50,000 mastery points on, the most first', () => {
  const games = [...record('Fiora', 20, 10), ...record('Elise', 1, 1, 'JUNGLE'), ...record('Zed', 1, 0, null)]
  const mastery = points({ Jax: 50_000, Teemo: 49_999, Aatrox: 150_000, Fiora: 300_000, Elise: 200_000, Zed: 90_000, Garen: 50_000 })
  // Somebody the app has no name for.
  mastery.set(999_999, 500_000)
  const found = [['Aatrox', 150_000], ['Garen', 50_000], ['Jax', 50_000]]
  const player = person('p', games, { mastery })
  const { lane } = inTop({ them: player, us: player })
  expect(listed(lane.them!.onlyMastery)).toEqual(found)
  expect(listed(lane.us!.onlyMastery)).toEqual(found)
  // Without a game in the role, or in any at all.
  expect(listed(inTop({ them: person('q', record('Jax', 5, 2, 'MIDDLE'), { mastery }) }).lane.them!.onlyMastery).map(([name]) => name)).toEqual(['Fiora', 'Elise', 'Aatrox', 'Zed', 'Garen'])
  expect(inTop({ them: person('r', [], { mastery }) }).lane.them!.onlyMastery).toHaveLength(6)
})

it('@spec SCOUT-012.S19 both teams play it with more than 10 games or 30,000 mastery points on each side, in any role', () => {
  const both = (theirs: [number, number], ours: [number, number]) => {
    const of = (id: string, [games, mastery]: [number, number], role: 'TOP' | 'MIDDLE') => person(id, [...record('Fiora', 20, 10, role), ...(games > 0 ? record('Jax', games, 1, role) : [])], { mastery: points({ Jax: mastery }) })
    const found = inTop({ them: of('them', theirs, 'TOP'), us: of('us', ours, 'TOP') })
    return [found.lane.theirs, found.lane.ours].map((uses) => uses.find(({ champion }) => champion.name === 'Jax')?.both)
  }
  expect(both([11, 0], [11, 0])).toEqual(['sure', 'sure'])
  expect(both([11, 0], [10, 30_000])).toEqual(['some', 'some'])
  expect(both([11, 0], [1, 30_001])).toEqual(['sure', 'sure'])
  // Mastery alone is enough for the other side, and somebody who never touched it is not.
  expect(both([11, 0], [0, 30_001])).toEqual(['sure', undefined])
  expect(both([11, 0], [0, 30_000])).toEqual([null, undefined])

  // What is in no list of the role: with few points, or played in another one. Only when both really play it.
  const us = person('us', record('Fiora', 20, 10), { mastery: points({ Jax: 40_000, Teemo: 40_000 }) })
  const them = person('them', [...record('Garen', 20, 10), ...record('Jax', 12, 3, 'MIDDLE'), ...record('Teemo', 3, 1)])
  const { lane } = inTop({ them, us })
  expect(lane.us!.elsewhere).toEqual([{ champion: named('Jax'), mastery: 40_000, games: 0, role: null, both: 'sure' }])
  expect(lane.them!.elsewhere).toEqual([{ champion: named('Jax'), mastery: null, games: 12, role: 'MIDDLE', both: 'sure' }])
})

it('@spec SCOUT-012.S18 what was played in another role only, with its games there and the role with the most', () => {
  const games = [...record('Fiora', 20, 10), ...record('Jax', 2, 1, 'MIDDLE'), ...record('Jax', 5, 2, 'JUNGLE'), ...record('Zed', 1, 0, null), ...record('Elise', 1, 1, 'JUNGLE')]
  const mastery = points({ Jax: 250_000, Zed: 300_000, Fiora: 900_000, Aatrox: 800_000, Elise: 30_000 })
  const { lane } = inTop({ them: person('p', games, { mastery }), us: person('p', games, { mastery }) })
  const found = [
    { champion: named('Zed'), mastery: 300_000, games: 1, role: null, both: 'sure' },
    { champion: named('Jax'), mastery: 250_000, games: 7, role: 'JUNGLE', both: 'sure' },
  ]
  expect([lane.them!.elsewhere, lane.us!.elsewhere]).toEqual([found, found])
  // While the games are to come, nobody knows the role.
  expect(inTop({ them: person('q', record('Jax', 3, 1, 'MIDDLE'), { mastery, loading: true }) }).lane.them!.elsewhere).toEqual([])
})

it('@spec SCOUT-012.S12 SCOUT-013.S1 while the games are to come, mastery stands for the played champions, and nothing is said twice', () => {
  const mastery = points({ Jax: 150_000, Fiora: 90_000 })
  const { lane } = inTop({ them: person('p', record('Garen', 3, 1), { mastery, loading: true }) })
  expect(lane.them).toMatchObject({ stage: 'mastery', onlyMastery: [] })
  expect(lane.theirs.map(({ champion }) => champion.name)).toEqual(['Jax', 'Fiora'])
  // From 20 games on they count, also while more are to come.
  expect(listed(inTop({ them: person('p', record('Garen', 20, 10), { mastery, loading: true }) }).lane.them!.onlyMastery)).toEqual([['Jax', 150_000], ['Fiora', 90_000]])
})

it('@spec SCOUT-012.S14 a champion with mastery only changes no number of the comparison', () => {
  const setting = (mastery: Record<string, number>): Setting => ({
    them: person('them', [...record('Fiora', 20, 12), ...record('Jax', 15, 7)], { mastery: points(mastery) }),
    us: person('us', [...record('Garen', 20, 11), ...record('Teemo', 12, 5)], { mastery: points(mastery) }),
    matchups: [['Garen', 'Fiora', 2], ['Aatrox', 'Fiora', 9], ['Garen', 'Aatrox', -9]],
    general: { Aatrox: 5 },
  })
  const [without, having] = [inTop(setting({ Fiora: 80_000 })), inTop(setting({ Fiora: 80_000, Aatrox: 900_000 }))]
  expect(listed(having.lane.them!.onlyMastery)).toEqual([['Aatrox', 900_000]])
  expect(listed(having.lane.us!.onlyMastery)).toEqual([['Aatrox', 900_000], ['Fiora', 80_000]])
  for (const part of ['theirs', 'ours'] as const) expect(having.lane[part]).toEqual(without.lane[part])
  expect([having.bans, having.answered]).toEqual([without.bans, without.answered])
})
