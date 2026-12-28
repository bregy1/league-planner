import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { compareTeams, type CompareInput, type ComparePlayer } from '../../src/core/compare'
import type { StoredValue } from '../../src/core/counters'
import { ROLES, type Role } from '../../src/core/match'
import type { Game } from '../../src/core/stats'
import type { Champion } from '../../src/core/types'

const DAY = 24 * 60 * 60 * 1000
const NOW = 1_000 * DAY

const ids = new Map<string, number>()
const champions = new Map<number, Champion>()
function named(name: string): Champion {
  let id = ids.get(name)
  if (id === undefined) {
    ids.set(name, (id = ids.size + 1))
    champions.set(id, { id, name })
  }
  return champions.get(id)!
}

let count = 0
/** `wins` won and the rest lost, on one champion. */
function record(champion: string, games: number, wins: number, role: Role | null = 'TOP', ageDays = 0): Game[] {
  return Array.from({ length: games }, (_, i) => ({
    ...{ id: `g${count++}`, accountId: 'a', queue: 'solo' as const, patch: '16.24', seconds: 1_800, opponent: null },
    ...{ kills: 1, deaths: 1, assists: 1, cs: 100, vision: 10, gold: null },
    champion: named(champion),
    role,
    startedAt: NOW - ageDays * DAY,
    win: i < wins,
  }))
}

const person = (name: string, games: Game[], change: Partial<ComparePlayer> = {}): ComparePlayer => ({
  ...{ id: name, name, me: false, substitute: false, accounts: [], mastery: new Map(), loading: false },
  games,
  ...change,
})

interface Setting {
  them?: ComparePlayer | null
  us?: ComparePlayer | null
  gone?: string[]
  /** Matchup of our champion against theirs, as the page shows it. */
  matchups?: [own: string, enemy: string, points: number][]
  general?: Record<string, number>
}
/** A matchup with so many games is taken as it is. The general strength of the enemy is part of what it changes. */
const value = (own: string, enemy: string, points: number, general: number, role: Role): StoredValue => ({
  ...{ source: 'opgg', role, games: 1e12, patch: '16.24' },
  championId: named(own).id,
  opponentId: named(enemy).id,
  edge: points + general,
})
const strengthOf = (general: Record<string, number>): CompareInput['strength'] => ({
  of: (id) => general[champions.get(id)!.name] ?? null,
  usualRole: () => null,
  common: () => [],
})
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

function mockTeams({ lineup = {}, gone = [] }: { lineup?: Partial<Record<Role, string>>; gone?: string[] } = {}) {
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
        return points === undefined ? [] : [value(own, enemy, points, general[enemy] ?? 0, role)]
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
  expect([whole(fiora.value), fiora.betterOnIt, fiora.harderForUs, whole(fiora.low), whole(fiora.high)]).toEqual([8, 9.1, 1.3, 2, 14])
  const pyke = rowOf(result, 'Pyke').ban!
  expect([whole(pyke.value), whole(pyke.low), whole(pyke.high)]).toEqual([4, -3, 11])
})

it('@spec SCOUT-015.S1 says worth with a range completely above 0, else probably', () => {
  const result = mockTeams()
  expect([rowOf(result, 'Fiora').ban!.verdict, rowOf(result, 'Pyke').ban!.verdict]).toEqual(['worth', 'probably'])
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
    const shown = ordered(answers.map((a) => ({ ...a, name: a.champion.name })))
    const wanted = ordered(row.answers.map((a) => ({ ...a, name: a.champion, few: Boolean(a.few) })))
    expect(shown.map((a) => a.name), row.champion).toEqual(wanted.map((a) => a.name))
    shown.forEach((answer, i) => expect(Math.abs(answer.total - wanted[i]!.total), `${row.champion} answer`).toBeLessThanOrEqual(0.5))
    expect(shown.filter((a) => a.tie).length, row.champion).toBe(wanted.filter((a) => a.tie).length)
  }
  expect(result.bans.map(({ champion }) => champion.name)).toEqual(expected.bans.map(({ champion }) => champion))
  expect(result.answered.map(({ champion }) => champion.name)).toEqual(expected.answered.map(({ champion }) => champion))
})

it('@spec SCOUT-016.S1 the answer is the own estimate plus the matchup, the best first', () => {
  const { answers } = rowOf(mockTeams(), 'Fiora')
  expect(answers[0]).toMatchObject({ champion: { name: 'Gnar' }, own: 54.1, matchup: 1.2, total: 55.3, tie: false })
  for (const { own, matchup, total } of answers) expect(total).toBeCloseTo(own + matchup!, 9)
  // Less than 2 points behind the best one is a tie.
  expect(answers.filter(({ tie }) => tie).map(({ champion }) => champion.name)).toEqual(['Malphite', 'Aatrox'])
})

it('@spec SCOUT-017.S1 shows how an own champion stands against each of theirs', () => {
  const gnar = mockTeams().lanes[0]!.ours.find(({ champion }) => champion.name === 'Gnar')!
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
  const account = (id: string, tier: string, division: string) => ({ id, name: id, tag: 'EUW', region: 'euw1' as const, rank: { tier, division, points: 0 }, notFound: false })
  const accounts = [account('gold', 'GOLD', 'I'), { ...account('none', 'IRON', 'IV'), rank: null }, account('diamond', 'DIAMOND', 'IV'), account('emerald', 'EMERALD', 'I')]
  const them = person('them', record('Fiora', 1, 1), { accounts })
  expect(inTop({ them }).lane.them!.accounts.map(({ id }) => id)).toEqual(['diamond', 'emerald', 'gold', 'none'])
})

it('@spec SCOUT-012.S4 marks what both play, what has few games and what is new', () => {
  const them = person('them', [...record('New', 8, 4, 'TOP', 13), ...record('New', 5, 2, 'TOP', 15), ...record('Old', 8, 4, 'TOP', 1), ...record('Old', 6, 2, 'TOP', 30), ...record('Shared', 9, 5, 'TOP', 20)])
  const us = person('us', [...record('Own', 20, 10), ...record('Shared', 1, 1, 'MIDDLE')])
  const found = inTop({ them, us })
  expect(found.theirs('New')).toMatchObject({ isNew: true, last14Days: 8, few: false, both: false })
  expect(found.theirs('Old')).toMatchObject({ isNew: false, last14Days: 8 })
  expect(found.theirs('Shared')).toMatchObject({ both: true, few: true })
  expect(found.ours('Own').both).toBe(false)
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
  // Average 70. Estimate with 40 games: (28 + 70 - 5 / 256) / 140 = 69.99. The new one: 70 - 5 - 6 as a one-trick = 59.
  const { ban } = inTop({ them: person('them', record('Fiora', 40, 28)) }).theirs('Fiora')
  expect(ban).toEqual({ betterOnIt: 11, harderForUs: 0, value: 11, low: 3, high: 19, verdict: 'worth' })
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
    const result = compareTeams({ lanes: input, gone: new Set(), values: [], strength: strengthOf({ 'Few high': 12.5, Enough: 10.8, 'Few low': 8 }), champions, now: NOW })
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
