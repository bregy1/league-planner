import { describe, expect, it } from 'vitest'
import { adviseDraft, matchupsOf, oneKind, pullOf, type AdviceInput, type BanAdvice, type Damage, type DraftAdvice, type Option } from '../../src/core/advice'
import { NEW_CHAMPION, type ComparePlayer } from '../../src/core/compare'
import type { StoredValue } from '../../src/core/counters'
import type { Entry, FixtureGame, Side } from '../../src/core/fixture'
import { ROLES, type Role } from '../../src/core/match'
import type { Held } from '../../src/core/types'
import { champions, named, NOW, person, record, strengthOf, value } from './sides'

const id = (name: string) => named(name).id

type Team = Partial<Record<Role, ComparePlayer>>
/** Matchup of one champion against another: champion, role, enemy, role of the enemy, points. */
type Matchup = [string, Role, string, Role, number]
interface Setting {
  us?: Team
  them?: Team
  matchups?: Matchup[]
  general?: Record<string, number>
  usual?: Record<string, Role>
  /** Of this game, in the order of entry. */
  log?: Entry[]
  /** Champions picked in an earlier game. */
  gone?: string[]
  roles?: Record<string, Role>
  damage?: Record<string, Damage>
  /** What the player of the app does not want. */
  held?: Record<string, Held>
}

const pick = (side: Side, ...names: string[]): Entry[] => names.map((name) => ({ kind: 'pick', side, champion: id(name) }))
const ban = (side: Side, ...names: string[]): Entry[] => names.map((name) => ({ kind: 'ban', side, champion: id(name) }))
const matchupValue = ([own, role, enemy, opponentRole, points]: Matchup): StoredValue => ({ ...value(own, enemy, points, 0, role), opponentRole })

function inputOf({ us = {}, them = {}, matchups = [], general = {}, usual = {}, log = [], gone = [], roles = {}, damage = {}, held }: Setting): AdviceInput {
  const game: FixtureGame = { number: 2, first: 'us', result: null, log, roles: Object.fromEntries(Object.entries(roles).map(([name, role]) => [id(name), role])), notes: {} }
  const before: FixtureGame = { number: 1, first: 'us', result: null, log: pick('them', ...gone), roles: {}, notes: {} }
  return {
    fixture: { id: 'f', team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true, lineup: [], games: [before, game] },
    number: 2,
    lanes: ROLES.map((role) => ({ role, us: us[role] ?? null, them: them[role] ?? null })),
    values: matchups.map(matchupValue),
    strength: { ...strengthOf(general), usualRole: (champion) => usual[champions.get(champion)!.name] ?? null },
    champions,
    damage: new Map(Object.entries(damage).map(([name, each]) => [id(name), each])),
    now: NOW,
    ownResults: true,
    held: held && new Map(Object.entries(held).map(([name, each]) => [id(name), each])),
  }
}
const advise = (setting: Setting) => adviseDraft(inputOf(setting))
const roleOf = (advice: DraftAdvice, role: Role) => advice.picks.find((each) => each.role === role)!
const option = (advice: DraftAdvice, name: string, role: Role = 'TOP') => roleOf(advice, role).options.find(({ champion }) => champion.name === name)!
const place = (advice: DraftAdvice, side: Side, role: Role) => advice.places[side].find((each) => each.role === role)!
const namesOf = (list: { champion: { name: string } }[]) => list.map(({ champion }) => champion.name)
const sum = (option: Option) => option.plays! + option.strong + option.against.reduce((total, enemy) => total + (enemy.value ?? 0), 0)

/** A top lane in which Gnar is far better than the others. */
const top: Setting = {
  us: { TOP: person('A', [...record('Gnar', 40, 28), ...record('Ornn', 20, 8), ...record('Jax', 20, 8)]) },
  them: { TOP: person('X', [...record('Darius', 30, 15), ...record('Garen', 10, 5)]) },
  matchups: [['Gnar', 'TOP', 'Darius', 'TOP', 3], ['Ornn', 'TOP', 'Darius', 'TOP', -1], ['Gnar', 'TOP', 'Garen', 'TOP', 3]],
}

describe('the value of a pick', () => {
  it('@spec DRAFT-012.S5 the parts, one per enemy, add up to the value, and value minus the others is how far ahead', () => {
    const advice = advise({ ...top, general: { Gnar: 1.5, Ornn: -0.5 }, log: pick('them', 'Darius') })
    for (const each of roleOf(advice, 'TOP').options) {
      expect(each.against.map(({ role }) => role)).toEqual(ROLES)
      expect(sum(each)).toBeCloseTo(each.value, 9)
      expect(each.value - each.others).toBeCloseTo(each.ahead, 9)
    }
    expect(option(advice, 'Gnar')).toMatchObject({ strong: 1.5, goodInto: 1, outOf: 1 })
    expect(option(advice, 'Gnar').against[0]).toMatchObject({ picked: { name: 'Darius' }, probably: [] })
    expect(option(advice, 'Gnar').against[0]!.value).toBeCloseTo(3, 6)
    // Nothing is known about Jax against Darius.
    expect(option(advice, 'Jax')).toMatchObject({ outOf: 0, goodInto: 0 })
    expect(option(advice, 'Jax').against[0]!.value).toBeNull()
  })

  it('@spec DRAFT-012.S1 the others are the other champions of the player, weighted by games', () => {
    const advice = advise(top)
    const [gnar, ornn, jax] = ['Gnar', 'Ornn', 'Jax'].map((name) => option(advice, name)) as [Option, Option, Option]
    expect(gnar.others).toBeCloseTo((ornn.value + jax.value) / 2, 9)
    expect(roleOf(advice, 'TOP').best?.champion.name).toBe('Gnar')
    expect(namesOf(roleOf(advice, 'TOP').options)[0]).toBe('Gnar')
  })

  it('@spec DRAFT-012.S1 fewer than 10 other games are filled up with a champion to learn', () => {
    const advice = advise({ us: { TOP: person('A', [...record('Gnar', 40, 20), ...record('Teemo', 4, 2)]) } })
    const [gnar, teemo] = [option(advice, 'Gnar'), option(advice, 'Teemo')]
    expect(gnar.others).toBeCloseTo((4 * teemo.value + 6 * -NEW_CHAMPION) / 10, 9)
  })

  it('@spec DRAFT-012.S3 another pick changes the advice at once', () => {
    const before = advise(top)
    const after = advise({ ...top, log: pick('them', 'Gnar') })
    expect(namesOf(roleOf(after, 'TOP').options)).toEqual(['Jax', 'Ornn'])
    expect(namesOf(roleOf(before, 'TOP').options)).toContain('Gnar')
    expect(after.next).toEqual({ kind: 'ban', side: 'us', number: 1 })
  })

  it('@spec DRAFT-012.S2 champions less than 2 points behind the best are named with it', () => {
    const us = { TOP: person('A', [...record('Gnar', 40, 24), ...record('Ornn', 40, 24), ...record('Jax', 40, 10)]) }
    const role = roleOf(advise({ us, matchups: [['Ornn', 'TOP', 'Darius', 'TOP', -1]], them: { TOP: person('X', record('Darius', 40, 20)) } }), 'TOP')
    expect(namesOf(role.close)).toEqual(['Gnar', 'Ornn'])
  })

  it('@spec DRAFT-012.S4 says when an enemy with an open role plays the champion too', () => {
    const them = { ...top.them, JUNGLE: person('Y', record('Gnar', 20, 10, 'JUNGLE')) }
    expect(roleOf(advise({ ...top, them }), 'TOP').contested).toBe(true)
    expect(roleOf(advise(top), 'TOP').contested).toBe(false)
    const filled = advise({ ...top, them, log: pick('them', 'Vi'), roles: { Vi: 'JUNGLE' } })
    expect(roleOf(filled, 'TOP').contested).toBe(false)
  })
})

describe('champions the player of the app does not want', () => {
  const me = (setting: Setting): Setting => ({ ...setting, us: Object.fromEntries(Object.entries(setting.us!).map(([role, player]) => [role, { ...player, me: role === 'TOP' }])) })
  /** Gnar is far ahead in our top lane, and two more roles of both sides are open. */
  const three: Setting = me({
    ...top,
    us: {
      TOP: person('A', [...record('Gnar', 40, 28), ...record('Ornn', 30, 20), ...record('Jax', 20, 8), ...record('Teemo', 3, 1)]),
      JUNGLE: person('B', [...record('Vi', 30, 18, 'JUNGLE'), ...record('Sejuani', 20, 8, 'JUNGLE')]),
      MIDDLE: person('C', [...record('Gnar', 20, 14, 'MIDDLE'), ...record('Ahri', 20, 9, 'MIDDLE')]),
    },
    them: { ...top.them, JUNGLE: person('Y', [...record('Elise', 20, 10, 'JUNGLE'), ...record('Gnar', 5, 3, 'JUNGLE')]) },
    general: { Gnar: 3, Ornn: 3 },
  })
  const without = (options: Option[]) => options.filter(({ held }) => !held)

  it('@spec DRAFT-022.S1 the next one is named as if it did not exist, and it stands at the end with its status', () => {
    expect(roleOf(advise(three), 'TOP').best!.champion.name).toBe('Gnar')
    for (const status of ['bad', 'parked'] as const) {
      const advice = advise({ ...three, held: { Gnar: status } })
      const row = roleOf(advice, 'TOP')
      expect(row.best!.champion.name).toBe('Ornn')
      expect(namesOf(row.close)).not.toContain('Gnar')
      expect(row.options.map(({ champion, held }) => [champion.name, held])).toEqual([['Ornn', undefined], ['Jax', undefined], ['Teemo', undefined], ['Gnar', status]])
      // Its own numbers stay what they are.
      expect(row.options.at(-1)).toEqual({ ...option(advise(three), 'Gnar'), held: status })
    }
  })

  it('@spec DRAFT-022.S1 everything that is said to this player is what it would be without the champion', () => {
    // A ban takes Gnar from the player as well. Nobody else here plays it, so nothing else differs.
    const alone = { ...three, us: { ...three.us, MIDDLE: person('C', record('Ahri', 20, 9, 'MIDDLE')) }, them: top.them }
    const [held, banned] = [advise({ ...alone, held: { Gnar: 'bad' } }), advise({ ...alone, log: ban('them', 'Gnar') })]
    const said = ({ picks, early, risk, blind, strong }: DraftAdvice) => ({ picks: picks.map((row) => ({ ...row, options: without(row.options) })), early, risk, blind, strong })
    expect(said(held)).toEqual(said(banned))
    expect(namesOf(advise(alone).risk)).toContain('Gnar')
    expect(JSON.stringify(held.early) + JSON.stringify(held.risk) + JSON.stringify(held.blind)).not.toContain('Gnar')
  })

  it('@spec DRAFT-012 DRAFT-022.S1 the values of all other champions, and what is said about the enemy, stay the same', () => {
    const [before, after] = [advise(three), advise({ ...three, held: { Gnar: 'bad' } })]
    const values = (advice: DraftAdvice) => advice.picks.map(({ role, options }) => [role, Object.fromEntries(options.map(({ champion, value }) => [champion.name, value]))])
    expect(values(after)).toEqual(values(before))
    const about = ({ places, ban, comp, damage, lacks }: DraftAdvice) => ({ places, comp, damage, lacks, ban: ban.map(({ kinds: _, ...row }) => row) })
    expect(about(after)).toEqual(about(before))
  })

  it('@spec DRAFT-022.S2 what nobody has chosen changes nothing', () => {
    // Never played lately, so the app parks it, and no choice of the player says so.
    expect(advise({ ...three, held: {} })).toEqual(advise(three))
  })

  it('@spec DRAFT-022.S3 another player of the team keeps the champion', () => {
    const [before, after] = [advise(three), advise({ ...three, held: { Gnar: 'bad' } })]
    expect(roleOf(before, 'MIDDLE').best!.champion.name).toBe('Gnar')
    expect(roleOf(after, 'MIDDLE')).toEqual(roleOf(before, 'MIDDLE'))
    // Without me in the line-up the choice counts for nobody.
    const others = { ...three, us: { ...three.us, TOP: { ...three.us!.TOP!, me: false } } }
    expect(advise({ ...others, held: { Gnar: 'bad' } })).toEqual(advise(others))
  })

  it('@spec DRAFT-022.S4 picked all the same, every number counts it as before', () => {
    const picked = { ...three, log: [...pick('us', 'Gnar'), ...pick('them', 'Darius')], roles: { Gnar: 'TOP' as const } }
    expect(place(advise({ ...picked, held: { Gnar: 'bad' } }), 'us', 'TOP').champion!.name).toBe('Gnar')
    expect(advise({ ...picked, held: { Gnar: 'bad' } })).toEqual(advise(picked))
  })

  it('@spec DRAFT-022.S1 with nothing else left that is known, it says so', () => {
    const only = me({ ...top, us: { TOP: person('A', [...record('Gnar', 40, 28), ...record('Teemo', 3, 1)]) } })
    const row = roleOf(advise({ ...only, held: { Gnar: 'bad' } }), 'TOP')
    expect(row).toMatchObject({ missing: 'held', best: null, close: [], behind: null })
    expect(namesOf(row.options)).toEqual(['Teemo', 'Gnar'])
    expect(roleOf(advise({ ...only, held: { Teemo: 'bad' } }), 'TOP')).toMatchObject({ missing: null })
  })

  it('@spec DRAFT-022 a strong champion of the patch does not name the player for it', () => {
    const input = inputOf({ ...three, held: { Gnar: 'bad' } })
    const strength = { ...input.strength, common: (role: Role) => (role === 'TOP' ? [id('Gnar')] : []), record: () => ({ games: 1_000_000, wins: 540_000 }) }
    const knownBy = (held: AdviceInput['held']) => adviseDraft({ ...input, strength, held }).strong[0]!.knownBy.map(({ player }) => player.name)
    expect(knownBy(undefined)).toEqual(['A', 'C'])
    expect(knownBy(input.held)).toEqual(['C'])
  })
})

describe('no advice instead of bad advice', () => {
  it('@spec DRAFT-013.S1 a champion with 8 games and 40,000 mastery is never advised, however good it looks', () => {
    for (const wins of [0, 4, 8]) {
      for (const points of [1, 4, 30]) {
        const us = { TOP: person('A', [...record('Teemo', 8, wins), ...record('Ornn', 20, 10), ...record('Jax', 20, 10)], { mastery: new Map([[id('Teemo'), 40_000]]) }) }
        const advice = advise({ ...top, us, matchups: [['Teemo', 'TOP', 'Darius', 'TOP', points * 5]] })
        const role = roleOf(advice, 'TOP')
        expect(option(advice, 'Teemo').known).toBe(false)
        expect(role.best?.champion.name).not.toBe('Teemo')
        expect(namesOf(role.close)).not.toContain('Teemo')
        expect(namesOf(advice.risk)).not.toContain('Teemo')
      }
    }
  })

  it('@spec DRAFT-013.S1 three games and 100,000 mastery points make a champion known', () => {
    const known = (games: number, points: number) =>
      option(advise({ us: { TOP: person('A', record('Teemo', games, 1), { mastery: new Map([[id('Teemo'), points]]) }) } }), 'Teemo').known
    expect([known(10, 0), known(9, 99_999), known(3, 100_000), known(2, 900_000)]).toEqual([true, false, true, false])
  })

  it('@spec DRAFT-013 a lead under 2.5 points is not advised, and the one just behind is named', () => {
    const leads = [21, 25, 26].map((wins) => {
      const role = roleOf(advise({ us: { TOP: person('A', [...record('Gnar', 40, wins), ...record('Ornn', 40, 20)]) } }), 'TOP')
      return { ahead: role.options[0]!.ahead, best: role.best?.champion.name ?? null, close: namesOf(role.close) }
    })
    expect(leads.map(({ ahead }) => Number(ahead.toFixed(1)))).toEqual([0.4, 2.1, 2.5])
    expect(leads.map(({ best }) => best)).toEqual([null, null, 'Gnar'])
    expect(leads.map(({ close }) => close)).toEqual([['Gnar', 'Ornn'], ['Gnar', 'Ornn'], ['Gnar']])
  })

  it('@spec DRAFT-013.S2 with one known champion left, it is the only close one', () => {
    const role = roleOf(advise({ us: { TOP: person('A', [...record('Gnar', 20, 10), ...record('Ornn', 5, 2)]) } }), 'TOP')
    expect(namesOf(role.close)).toEqual(['Gnar'])
  })

  it('@spec DRAFT-013.S3 says what is missing', () => {
    const none = advise({ us: { TOP: person('A', []), JUNGLE: person('B', record('Ahri', 20, 10, 'MIDDLE')) } })
    expect(roleOf(none, 'TOP')).toMatchObject({ missing: 'games', best: null, close: [], options: [], noNumbers: false })
    expect(roleOf(none, 'JUNGLE').missing).toBe('games')
    expect(roleOf(none, 'MIDDLE').missing).toBe('player')
    expect(roleOf(advise({ ...top, matchups: [] }), 'TOP')).toMatchObject({ missing: null, noNumbers: true })
    expect(roleOf(advise(top), 'TOP').noNumbers).toBe(false)
    // A number against another role does not replace the one of the lane.
    const them = { ...top.them, JUNGLE: person('Y', record('Vi', 20, 10, 'JUNGLE')) }
    const jungleOnly = roleOf(advise({ ...top, them, matchups: [['Gnar', 'TOP', 'Vi', 'JUNGLE', 3]] }), 'TOP')
    expect(jungleOnly).toMatchObject({ best: { champion: { name: 'Gnar' } }, noNumbers: true })
    // It counts for the one that is advised, not for the others.
    expect(roleOf(advise({ ...top, matchups: [['Ornn', 'TOP', 'Darius', 'TOP', -1]] }), 'TOP').noNumbers).toBe(true)
    // An enemy who plays many champions has no favourite, but what they play is known. spec: DRAFT-015.S3
    const many = ['Darius', 'Ahri', 'Vi', 'Teemo', 'Jax', 'Lux', 'Zed', 'Jinx', 'Leona', 'Thresh', 'Viktor', 'Syndra'].flatMap((name) => record(name, 10, 5))
    const broad = advise({ ...top, matchups: [], them: { TOP: person('X', many) } })
    expect(roleOf(broad, 'TOP').noNumbers).toBe(true)
    expect(option(broad, 'Gnar').against.find(({ role }) => role === 'TOP')).toMatchObject({ probably: [], expected: true, value: null })
    // Without an enemy in the lane no number is missing.
    expect(roleOf(advise({ us: top.us!, them: {} }), 'TOP').noNumbers).toBe(false)
  })

  it('@spec DRAFT-013.S4 only the best known champion is advised, not one behind it', () => {
    // Jax is 2.5 points or more ahead of its others, because it is played so much, but Gnar has the higher value.
    const us = { TOP: person('A', [...record('Gnar', 10, 10), ...record('Jax', 80, 40), ...record('Ornn', 20, 0)]) }
    const role = roleOf(advise({ us }), 'TOP')
    const [gnar, jax] = role.options
    expect([gnar!.champion.name, jax!.champion.name]).toEqual(['Gnar', 'Jax'])
    expect(jax!.ahead).toBeGreaterThan(2.5)
    expect(gnar!.ahead).toBeLessThan(2.5)
    expect(role.best).toBeNull()
    expect(namesOf(role.close)).toEqual(['Gnar', 'Jax'])
  })
})

describe('the matchups', () => {
  it('@spec DRAFT-012 a number counts less the less two roles have to do with each other', () => {
    expect([pullOf('TOP', 'TOP'), pullOf('JUNGLE', 'JUNGLE'), pullOf('BOTTOM', 'UTILITY'), pullOf('UTILITY', 'BOTTOM')]).toEqual([1_000, 1_000, 1_600, 1_600])
    expect([pullOf('TOP', 'JUNGLE'), pullOf('JUNGLE', 'UTILITY'), pullOf('TOP', 'BOTTOM'), pullOf('MIDDLE', 'TOP')]).toEqual([2_600, 2_600, 3_500, 3_500])
    const of = (opponentRole: Role) => matchupsOf([{ ...value('Gnar', 'Vi', 4, 0, 'TOP'), opponentRole, games: 2_600 }])(id('Gnar'), 'TOP')(id('Vi'), opponentRole)
    expect(of('TOP')).toBeCloseTo((4 * 2_600) / 3_600, 9)
    expect(of('JUNGLE')).toBeCloseTo(2, 9)
  })

  it('@spec DRAFT-012 the page of the other champion says the same, seen from there', () => {
    const matchup = matchupsOf([value('Gnar', 'Vi', 4, 0, 'TOP')])
    expect(matchup(id('Vi'), 'TOP')(id('Gnar'), 'TOP')).toBeCloseTo(-4, 6)
    expect(matchup(id('Vi'), 'JUNGLE')(id('Gnar'), 'TOP')).toBeNull()
  })
})

describe('what they probably take', () => {
  const jax = person('X', [...record('Fiora', 40, 20), ...record('Jax', 6, 3), ...record('Garen', 4, 2)])
  const chances = (advice: DraftAdvice) => Object.fromEntries(place(advice, 'them', 'TOP').likely.map(({ champion, chance }) => [champion.name, chance]))

  it('@spec DRAFT-015.S1 SCOUT-018.S1 with a champion gone the others are more likely, and with something else it is all', () => {
    expect(chances(advise({ them: { TOP: jax } }))).toEqual({ Fiora: 40 / 55, Jax: 6 / 55, Garen: 4 / 55 })
    const after = chances(advise({ them: { TOP: jax }, gone: ['Fiora'] }))
    expect(after).toEqual({ Jax: 6 / 15, Garen: 4 / 15 })
    expect(after.Jax! + after.Garen! + 5 / 15).toBeCloseTo(1, 9)
  })

  it('@spec DRAFT-015.S1 newer games count more: half after 30 days', () => {
    const them = { TOP: person('X', [...record('Fiora', 10, 5, 'TOP', 0), ...record('Jax', 10, 5, 'TOP', 30)]) }
    expect(chances(advise({ them }))).toEqual({ Fiora: 10 / 20, Jax: 5 / 20 })
  })

  it('@spec DRAFT-015.S1 takes mastery while the games are missing, and nothing without a player', () => {
    const waiting = person('X', [], { loading: true, mastery: new Map([[id('Fiora'), 300_000], [id('Jax'), 100_000]]) })
    expect(chances(advise({ them: { TOP: waiting } }))).toEqual({ Fiora: 0.75, Jax: 0.25 })
    expect(place(advise({}), 'them', 'TOP')).toMatchObject({ player: null, likely: [] })
  })

  it('@spec DRAFT-012.S5 an open role counts with every champion that is left times its chance, without the one we take', () => {
    const us = { TOP: person('A', record('Gnar', 20, 10)) }
    const them = { TOP: person('X', [...record('Darius', 15, 7), ...record('Gnar', 10, 5)]) }
    const against = option(advise({ us, them, matchups: [['Gnar', 'TOP', 'Darius', 'TOP', 4]] }), 'Gnar').against[0]!
    // Gnar is ours then, so Darius is 15 of 15 games and the 5 for something else.
    expect(against).toMatchObject({ picked: null, probably: [{ name: 'Darius' }] })
    expect(against.value).toBeCloseTo(3, 6)
  })
})

describe('roles', () => {
  const player = (name: string, champion: string, role: Role) => person(name, record(champion, 30, 15, role))
  const them = {
    TOP: player('T', 'Fiora', 'TOP'),
    JUNGLE: player('J', 'Lee Sin', 'JUNGLE'),
    MIDDLE: player('M', 'Sylas', 'MIDDLE'),
    BOTTOM: player('B', 'Jhin', 'BOTTOM'),
    UTILITY: player('U', 'Pyke', 'UTILITY'),
  }
  const given = (advice: DraftAdvice) => Object.fromEntries(advice.places.them.filter(({ champion }) => champion).map(({ role, champion }) => [champion!.name, role]))

  it('@spec DRAFT-010.S1 each picked champion stands with the player who plays it', () => {
    const advice = advise({ them, log: pick('them', 'Jhin', 'Fiora', 'Pyke', 'Sylas', 'Lee Sin') })
    expect(given(advice)).toEqual({ Jhin: 'BOTTOM', Fiora: 'TOP', Pyke: 'UTILITY', Sylas: 'MIDDLE', 'Lee Sin': 'JUNGLE' })
    expect(place(advice, 'them', 'BOTTOM')).toMatchObject({ pick: 1, fixed: false, unsure: false, likely: [], player: { name: 'B' } })
  })

  it('@spec DRAFT-010.S1 a champion nobody plays goes to its usual role', () => {
    expect(given(advise({ usual: { Zed: 'MIDDLE' }, log: pick('them', 'Zed') }))).toEqual({ Zed: 'MIDDLE' })
    expect(given(advise({ them, usual: { Zed: 'JUNGLE' }, log: pick('them', 'Fiora', 'Zed') }))).toEqual({ Fiora: 'TOP', Zed: 'JUNGLE' })
  })

  it('@spec DRAFT-010.S2 a role set by hand stays, and the other champion takes another one', () => {
    const advice = advise({ them, log: pick('them', 'Fiora', 'Sylas'), roles: { Fiora: 'MIDDLE' } })
    expect(given(advice)).toMatchObject({ Fiora: 'MIDDLE' })
    expect(given(advice).Sylas).not.toBe('MIDDLE')
    expect(place(advice, 'them', 'MIDDLE')).toMatchObject({ fixed: true, unsure: false })
  })

  it('@spec DRAFT-010.S3 two ways that are nearly as likely are marked', () => {
    const both = { TOP: player('T', 'Fiora', 'TOP'), MIDDLE: player('M', 'Fiora', 'MIDDLE') }
    const advice = advise({ them: { ...both, BOTTOM: them.BOTTOM }, log: pick('them', 'Fiora', 'Jhin') })
    const unsure = (name: string) => advice.places.them.find(({ champion }) => champion?.name === name)!.unsure
    expect(unsure('Fiora')).toBe(true)
    // Whatever Fiora does, this one is certain.
    expect(unsure('Jhin')).toBe(false)
  })

  it('@spec DRAFT-010.S4 champions nobody has played keep their places while time goes by', () => {
    // Everybody has other games of another age, so that equal chances differ by rounding.
    const players = Object.fromEntries(ROLES.map((role, i) => [role, person(role, [...record('Darius', 7 + 3 * i, 3, role, 2 + i), ...record('Garen', 5 + i, 2, role, 9 + 4 * i)])]))
    const input = inputOf({ them: players, log: pick('them', 'Ahri', 'Lux', 'Zed', 'Gnar') })
    const ways = Array.from({ length: 60 }, (_, i) => JSON.stringify(given(adviseDraft({ ...input, now: NOW + i * 1_000 }))))
    expect(new Set(ways).size).toBe(1)
  })
})

describe('bans and what they could take', () => {
  const setting: Setting = {
    us: { TOP: person('A', [...record('Gnar', 40, 28), ...record('Ornn', 20, 8)]) },
    them: { TOP: person('X', [...record('Fiora', 40, 30), ...record('Jax', 15, 4), ...record('Garen', 5, 5)]), MIDDLE: person('Y', record('Ahri', 30, 15, 'MIDDLE')) },
  }
  const banOf = (list: BanAdvice[], name: string) => list.find(({ champion }) => champion.name === name)!

  it('@spec DRAFT-014.S1 the value is the chance times how far it is ahead, with the next best of the same player', () => {
    const { ban: list } = advise(setting)
    const fiora = banOf(list, 'Fiora')
    expect(fiora).toMatchObject({ role: 'TOP', player: { name: 'X' }, games: 40, wins: 30, planB: { name: 'Jax' } })
    expect(fiora.chance).toBeCloseTo(40 / 65, 9)
    expect(fiora.value / fiora.chance).toBeGreaterThan(2)
    // Garen with 5 games is not known.
    expect(namesOf(list)).not.toContain('Garen')
    expect(list.every(({ value }) => value >= 0.95)).toBe(true)
    expect(list.map(({ value }) => value)).toEqual(list.map(({ value }) => value).toSorted((a, b) => b - a))
  })

  it('@spec DRAFT-014.S1 one champion of two players is one ban, with both values added', () => {
    const them = { TOP: setting.them!.TOP!, JUNGLE: person('Y', [...record('Fiora', 40, 30, 'JUNGLE'), ...record('Vi', 15, 4, 'JUNGLE')]) }
    const alone = banOf(advise(setting).ban, 'Fiora')
    const list = advise({ ...setting, them }).ban.filter(({ champion }) => champion.name === 'Fiora')
    expect(list).toHaveLength(1)
    expect(list[0]!.value).toBeGreaterThan(alone.value)
  })

  it('@spec DRAFT-014.S1 nothing stands out when nobody would miss anything', () => {
    const them = { TOP: person('X', [...record('Fiora', 30, 15), ...record('Jax', 30, 15)]) }
    expect(advise({ them }).ban).toEqual([])
  })

  it('@spec DRAFT-014.S2 the champions of a role they have picked are not suggested any more', () => {
    const advice = advise({ ...setting, log: pick('them', 'Garen') })
    expect(namesOf(advice.ban)).not.toContain('Fiora')
    expect(namesOf(advice.ban)).not.toContain('Garen')
  })

  it('@spec DRAFT-015.S2 shows what we would miss most, only in our open roles', () => {
    const advice = advise(setting)
    expect(advice.risk[0]).toMatchObject({ champion: { name: 'Gnar' }, planB: { name: 'Ornn' } })
    expect(advise({ ...setting, log: pick('us', 'Ornn') }).risk).toEqual([])
  })

  it('@spec DRAFT-001.S3 advice, bans and risks say the same, and name nothing that is taken', () => {
    const log = [...ban('us', 'Jax'), ...pick('them', 'Ahri')]
    const advice = advise({ ...setting, log, gone: ['Ornn'] })
    const taken = ['Jax', 'Ahri', 'Ornn']
    for (const list of [advice.ban, advice.risk, ...advice.picks.map(({ options }) => options)]) for (const name of namesOf(list)) expect(taken).not.toContain(name)
    for (const risk of advice.risk) {
      const mine = option(advice, risk.champion.name, risk.role)
      expect(risk.value).toBeCloseTo(mine.chance * mine.ahead, 9)
    }
    const theirs = new Set(advice.places.them.flatMap(({ likely }) => namesOf(likely)))
    for (const name of namesOf(advice.ban)) expect(theirs).toContain(name)
    expect(advice.bans.us.map((champion) => champion?.name)).toEqual(['Jax'])
    expect(namesOf(advice.gone.map((champion) => ({ champion })))).toEqual(['Ornn'])
  })
})

describe('kind of damage', () => {
  const physical = { physical: 0.9, magic: 0.05, real: 0.05 }
  const damage = { Gnar: physical, Vi: physical, Ahri: { physical: 0.1, magic: 0.9, real: 0 } }

  it('@spec DRAFT-016.S1 is the mean of the picks from two on, and 80% of one kind is said', () => {
    expect(advise({ damage, log: pick('us', 'Gnar') }).damage).toEqual({ us: null, them: null })
    const two = advise({ damage, log: pick('us', 'Gnar', 'Vi') }).damage.us!
    expect(two.physical).toBeCloseTo(0.9, 9)
    expect(oneKind(two)).toBe('physical')
    const mixed = advise({ damage, log: pick('us', 'Gnar', 'Ahri') }).damage.us!
    expect(mixed.magic).toBeCloseTo(0.475, 9)
    expect(oneKind(mixed)).toBeNull()
  })

  it('@spec DRAFT-016.S1 changes no advice', () => {
    const log = pick('us', 'Vi', 'Ahri')
    expect(advise({ ...top, log, damage }).picks).toEqual(advise({ ...top, log }).picks)
  })
})

/** Every number of the advice is one. */
function broken(advice: DraftAdvice): string[] {
  const found: string[] = []
  JSON.stringify(advice, (key, each: unknown) => {
    if (typeof each === 'number' && !Number.isFinite(each)) found.push(key)
    return each
  })
  return found
}

describe('whatever is there', () => {
  it('@spec DRAFT-013.S3 no games, no numbers, no player or everything gone give no broken number', () => {
    const settings: Setting[] = [
      {},
      { us: { TOP: person('A', []) }, them: { TOP: person('X', []) }, log: pick('us', 'Gnar') },
      { ...top, matchups: [] },
      { ...top, gone: ['Gnar', 'Ornn', 'Jax', 'Darius', 'Garen'] },
      { us: { TOP: person('A', [], { loading: true }) }, them: { TOP: person('X', [], { loading: true }) }, log: pick('them', 'Gnar', 'Vi') },
      { ...top, log: pick('them', 'Teemo') },
    ]
    for (const setting of settings) expect(broken(advise(setting))).toEqual([])
  })

  it('@spec DRAFT-012.S3 the order does not depend on the order of the data', () => {
    const us = { TOP: person('A', [...record('Ornn', 20, 10), ...record('Gnar', 20, 10)]) }
    const reversed = { TOP: person('A', us.TOP.games.toReversed()) }
    expect(namesOf(roleOf(advise({ us }), 'TOP').options)).toEqual(['Gnar', 'Ornn'])
    expect(namesOf(roleOf(advise({ us: reversed }), 'TOP').options)).toEqual(['Gnar', 'Ornn'])
  })

  it('@spec DRAFT-012.S3 is there at once for ten players with 40 champions each', () => {
    const pool = Array.from({ length: 170 }, (_, i) => `C${i}`)
    const team = (offset: number) =>
      Object.fromEntries(ROLES.map((role, r) => [role, person(`${offset} ${role}`, pool.slice(offset + r * 17, offset + r * 17 + 40).flatMap((name) => record(name, 5, 2, role)))])) as Team
    const [us, them] = [team(0), team(30)]
    // Some 25,000 numbers: every champion of ours against enemies of all roles.
    const values: StoredValue[] = ROLES.flatMap((role) =>
      (us[role]!.games.filter((_, i) => i % 5 === 0).map(({ champion }) => champion)).flatMap((champion) =>
        ROLES.flatMap((opponentRole, r) =>
          pool.slice(30 + r * 17, 30 + r * 17 + 130).map((enemy): StoredValue => {
            const [championId, opponentId] = [champion.id, id(enemy)]
            return { source: 'opgg', championId, role, opponentId, opponentRole, games: 500, edge: 1, patch: '16.24' }
          }),
        ),
      ),
    )
    const input = { ...inputOf({ us, them }), values }
    // The fastest of many runs: the others also measure whatever else the computer is doing.
    const times = Array.from({ length: 25 }, () => {
      const start = performance.now()
      adviseDraft(input)
      return performance.now() - start
    })
    expect(values.length).toBeGreaterThan(20_000)
    expect(Math.min(...times)).toBeLessThan(100)
  })

})

describe('who picks early', () => {
  /** In the top they have the answer, in the middle they have none. */
  const lanes: Setting = {
    us: { TOP: person('A', record('Gnar', 40, 20)), MIDDLE: person('B', record('Ahri', 40, 20, 'MIDDLE')), JUNGLE: person('C', record('Vi', 40, 20, 'JUNGLE')) },
    them: { TOP: person('X', record('Darius', 40, 20)), MIDDLE: person('Y', record('Yone', 40, 20, 'MIDDLE')) },
    matchups: [['Gnar', 'TOP', 'Darius', 'TOP', -8], ['Ahri', 'MIDDLE', 'Yone', 'MIDDLE', 8]],
  }
  const early = (setting: Setting) => advise(setting).early.map(({ role, when, champion }) => [role, when, champion.name])

  it('@spec DRAFT-018.S1 a role whose champion is hardly countered picks early, one with an answer on the other side waits', () => {
    expect(early(lanes)).toEqual([['MIDDLE', 'early', 'Ahri'], ['TOP', 'wait', 'Gnar']])
    const [ahri, gnar] = advise(lanes).early
    expect(ahri!.chance).toBeLessThan(0.35)
    expect(gnar!.chance).toBeGreaterThan(0.65)
  })

  it('@spec DRAFT-018.S2 once they have picked in a role, ours can answer', () => {
    expect(early({ ...lanes, log: pick('them', 'Darius') })).toEqual([['MIDDLE', 'early', 'Ahri'], ['TOP', 'answer', 'Darius']])
  })

  it('@spec DRAFT-018.S3 without enough numbers nothing is said about the role', () => {
    expect(early(lanes).map(([role]) => role)).not.toContain('JUNGLE')
    expect(early({ ...lanes, matchups: [] })).toEqual([])
  })

  it('@spec DRAFT-018.S4 the advice keeps its order', () => {
    expect(advise(lanes).picks.map(({ role }) => role)).toEqual(ROLES)
  })

  it('@spec DRAFT-018 with a single open role the order says nothing any more', () => {
    const filled = { ...lanes, log: pick('us', 'Vi', 'Ahri', 'Jinx', 'Leona'), roles: { Vi: 'JUNGLE', Ahri: 'MIDDLE', Jinx: 'BOTTOM', Leona: 'UTILITY' } as const }
    expect(early(filled)).toEqual([])
  })
})
