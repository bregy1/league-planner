import { describe, expect, it } from 'vitest'
import {
  cleanGame,
  fixtureProblem,
  goneBefore,
  isSaneGame,
  nextStep,
  orderOf,
  outcomeOf,
  resultAfter,
  scoreOf,
  takenIn,
  togetherOf,
  withGame,
  withoutGame,
  withRole,
  type Entry,
  type FixtureGame,
  type Result,
  type Side,
} from '../../src/core/fixture'
import type { Place } from '../../src/core/advice'
import { ROLES } from '../../src/core/match'

const entry = (kind: Entry['kind'], side: Side, champion: number | null): Entry => ({ kind, side, champion })
const bans = (side: Side, ...ids: (number | null)[]) => ids.map((id) => entry('ban', side, id))
const picks = (side: Side, ...ids: number[]) => ids.map((id) => entry('pick', side, id))
const game = (number: number, log: Entry[] = [], result: Result | null = null, change: Partial<FixtureGame> = {}): FixtureGame => ({
  ...{ number, first: 'us' as const, result, log, roles: {}, notes: {} },
  ...change,
})
const words = (steps: { kind: string; side: string }[]) => steps.map(({ kind, side }) => `${kind} ${side}`)

describe('the order of a draft', () => {
  it('@spec DRAFT-009.S1 twenty steps, beginning with who picks first', () => {
    const [b, t, pb, pt] = ['ban us', 'ban them', 'pick us', 'pick them']
    expect(words(orderOf('us'))).toEqual([b, t, b, t, b, t, pb, pt, pt, pb, pb, pt, t, b, t, b, pt, pb, pb, pt])
    expect(words(orderOf('them')).slice(0, 8)).toEqual([t, b, t, b, t, b, pt, pb])
    expect(orderOf('us').filter(({ kind, side }) => kind === 'pick' && side === 'us').map(({ number }) => number)).toEqual([1, 2, 3, 4, 5])
  })

  it('@spec DRAFT-009.S3 what was entered out of order is skipped, then the order goes on', () => {
    expect(nextStep(game(1))).toEqual({ kind: 'ban', side: 'us', number: 1 })
    // Their first ban was entered before ours.
    const log = bans('them', 1)
    expect(words([nextStep(game(1, log))!, nextStep(game(1, log), 1)!])).toEqual(['ban us', 'ban us'])
    expect(nextStep(game(1, log), 1)!.number).toBe(2)
    expect(nextStep(game(1, [...bans('us', 1, 2, 3, 4, 5), ...bans('them', 6, 7, 8, 9, 10), ...picks('us', 11, 12, 13, 14, 15), ...picks('them', 16, 17, 18, 19, 20)]))).toBeNull()
  })

  it('@spec DRAFT-009.S5 an entry that is taken back is the next one again, and its champion is free', () => {
    const log = [...bans('us', 1), ...bans('them', 2)]
    const before = game(1, log.slice(0, 1))
    expect(nextStep(before)).toEqual({ kind: 'ban', side: 'them', number: 1 })
    expect(takenIn({ fearless: true, games: [before] }, 1)).toEqual(new Set([1]))
  })

  it('@spec DRAFT-009.S6 a ban that is not used counts as a step', () => {
    expect(nextStep(game(1, bans('us', null)))).toEqual({ kind: 'ban', side: 'them', number: 1 })
  })

  it('@spec DRAFT-009.S4 banned, picked and gone champions cannot be entered', () => {
    const fixture = { fearless: true, games: [game(1, picks('us', 1)), game(2, [...bans('them', 2), ...picks('them', 3)])] }
    const taken = takenIn(fixture, 2)
    expect([...taken].sort()).toEqual([1, 2, 3])
    const gone = goneBefore(fixture, 2)
    expect(isSaneGame(game(2, picks('us', 4)), gone)).toBe(true)
    expect(isSaneGame(game(2, picks('us', 1)), gone)).toBe(false)
    expect(isSaneGame(game(2, [...bans('us', 4), ...picks('them', 4)]), gone)).toBe(false)
  })
})

describe('fearless', () => {
  const games = [game(1, [...bans('us', 1), ...picks('us', 2), ...picks('them', 3)]), game(2, picks('us', 4)), game(3)]

  it('@spec DRAFT-011.S1 picks of both sides in earlier games are gone, unless fearless is off', () => {
    expect(goneBefore({ fearless: true, games }, 3)).toEqual([2, 3, 4])
    expect(goneBefore({ fearless: true, games }, 1)).toEqual([])
    expect(goneBefore({ fearless: false, games }, 3)).toEqual([])
  })

  it('@spec DRAFT-011.S2 a champion that was only banned is free in the next game', () => {
    expect(takenIn({ fearless: true, games }, 2).has(1)).toBe(false)
    expect(takenIn({ fearless: true, games }, 1).has(1)).toBe(true)
  })
})

describe('games and results', () => {
  it('@spec MATCH-002.S1 a new game is at the end, and the other side picks first', () => {
    const one = withGame([])
    expect(one).toMatchObject([{ number: 1, first: 'us', result: null, log: [] }])
    const three = withGame(withGame(one))
    expect(three.map(({ number, first }) => [number, first])).toEqual([[1, 'us'], [2, 'them'], [3, 'us']])
  })

  it('@spec MATCH-002.S2 a game can be removed and the later ones move up, but not the only one', () => {
    const games = [game(1, [], 'won'), game(2), game(3, [], 'lost')]
    expect(withoutGame(games, 2).map(({ number, result }) => [number, result])).toEqual([[1, 'won'], [2, 'lost']])
    expect(withoutGame([game(1)], 1)).toEqual([game(1)])
  })

  it('@spec MATCH-003.S1 one game won and one open is 1:0, and the match runs', () => {
    const running = { games: [game(1, [], 'won'), game(2)] }
    expect([scoreOf(running), outcomeOf(running)]).toEqual([{ won: 1, lost: 0 }, null])
    expect(outcomeOf({ games: [game(1, [], 'won')] })).toBe('won')
    expect(outcomeOf({ games: [game(1, [], 'lost'), game(2, [], 'lost'), game(3, [], 'won')] })).toBe('lost')
    expect(outcomeOf({ games: [game(1, [], 'lost'), game(2, [], 'won')] })).toBeNull()
  })

  it('@spec MATCH-003.S2 the same button again takes the result away', () => {
    expect([resultAfter(null, 'won'), resultAfter('won', 'won'), resultAfter('won', 'lost')]).toEqual(['won', null, 'lost'])
  })

  it('@spec MATCH-007.S1 counts the games won and our picks in them', () => {
    const played = (result: Result, ...ours: number[]) => game(1, [...picks('us', ...ours), ...picks('them', 99), ...bans('us', 98)], result)
    const found = togetherOf([{ games: [played('won', 1, 2), played('won', 1), played('lost', 2)] }, { games: [played('won', 3), played('lost', 1)] }])
    expect(found).toMatchObject({ won: 3, games: 5 })
    expect(found.picked).toEqual([
      { champion: 1, games: 3, won: 2 },
      { champion: 2, games: 2, won: 1 },
      { champion: 3, games: 1, won: 1 },
    ])
  })

  it('@spec MATCH-007.S2 a game without a result does not count', () => {
    expect(togetherOf([{ games: [game(1, picks('us', 1))] }])).toEqual({ won: 0, games: 0, picked: [] })
  })
})

describe('input checks', () => {
  const known = { teams: new Set(['t']), fixtures: new Set(['f']) }
  const input = { id: null, teamId: 't', date: '2027-01-16', league: 'alpine' as const, withDraft: true, fearless: true }

  it('@spec MATCH-001.S3 a match needs an enemy team that exists and a day that exists', () => {
    expect(fixtureProblem(input, known)).toBeNull()
    expect(fixtureProblem({ ...input, id: 'f' }, known)).toBeNull()
    expect(fixtureProblem({ ...input, teamId: '' }, known)).toBe('team')
    expect(fixtureProblem({ ...input, id: 'x' }, known)).toBe('gone')
    for (const date of ['', '16.01.2027', '2027-02-30', '2027-13-01', '2027-1-6']) expect(fixtureProblem({ ...input, date }, known)).toBe('date')
  })

  it('@spec DRAFT-009.S4 refuses more than five bans or picks a side, and what is no champion', () => {
    const sane = (change: Partial<FixtureGame>) => isSaneGame(game(1, [], null, change), [])
    expect(sane({ log: [...bans('us', 1, 2, 3, 4, null), ...picks('us', 5, 6, 7, 8, 9)] })).toBe(true)
    expect(sane({ log: bans('us', 1, 2, 3, 4, 5, 6) })).toBe(false)
    expect(sane({ log: picks('them', 1, 2, 3, 4, 5, 6) })).toBe(false)
    expect(sane({ log: [entry('pick', 'us', null)] })).toBe(false)
    expect(sane({ log: picks('us', 1.5) })).toBe(false)
    expect(sane({ first: 'x' as Side })).toBe(false)
    expect(sane({ result: 'even' as Result })).toBe(false)
    expect(sane({ roles: { 1: 'MID' as 'TOP' } })).toBe(false)
  })

  it('@spec DRAFT-017.S1 a note belongs to a question and has at most 500 characters', () => {
    expect(isSaneGame(game(1, [], null, { notes: { ban: 'x'.repeat(500) } }), [])).toBe(true)
    expect(isSaneGame(game(1, [], null, { notes: { ban: 'x'.repeat(501) } }), [])).toBe(false)
    expect(isSaneGame(game(1, [], null, { notes: { other: 'x' } as object }), [])).toBe(false)
  })

  it('@spec MATCH-003.S1 a game that is stored keeps what it has, also if fearless was switched on later', () => {
    const stored = game(2, picks('us', 1))
    expect(isSaneGame({ ...stored, result: 'won' }, [1], stored)).toBe(true)
    expect(isSaneGame(game(2, picks('us', 1, 2)), [1, 2], stored)).toBe(false)
  })

  it('@spec DRAFT-017.S2 drops roles of champions that are not picked any more, and empty notes', () => {
    const cleaned = cleanGame(game(1, [...picks('us', 1), ...bans('us', 2)], null, { roles: { 1: 'TOP', 2: 'MIDDLE' }, notes: { ban: ' ', pair: 'x' } }))
    expect(cleaned).toMatchObject({ roles: { 1: 'TOP' }, notes: { pair: 'x' } })
    expect(cleaned.notes).not.toHaveProperty('ban')
  })

  it('@spec DRAFT-010.S2 a role chosen by hand stays, and who had it takes the other one', () => {
    const places = ROLES.map((role) => ({ role, champion: role === 'TOP' ? { id: 1, name: 'A' } : role === 'MIDDLE' ? { id: 2, name: 'B' } : null })) as Place[]
    expect(withRole(game(1), places, 1, 'MIDDLE').roles).toEqual({ 1: 'MIDDLE', 2: 'TOP' })
    expect(withRole(game(1), places, 1, 'JUNGLE').roles).toEqual({ 1: 'JUNGLE' })
  })
})
