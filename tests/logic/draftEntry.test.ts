// The entries of a draft as the page shows them, before the app core has answered.
import { describe, expect, it } from 'vitest'
import { adviseDraft, type DraftAdvice, type Place } from '../../src/core/advice'
import { goneBefore, orderOf, takenIn, type Entry, type Fixture, type FixtureGame, type Side } from '../../src/core/fixture'
import { ROLES, type Role } from '../../src/core/match'
import type { Champion } from '../../src/core/types'
import { addUp, championsLike, firstLeft, inOrder, turnOf, withEntered, withEntry, withoutEntry, type Slot } from '../../src/ui/matches/entry'
import { champions, named, NOW, person, record, strengthOf } from './sides'

const id = (name: string) => named(name).id
const pick = (side: Side, name: string): Entry => ({ kind: 'pick', side, champion: id(name) })
const ban = (side: Side, name: string | null): Entry => ({ kind: 'ban', side, champion: name && id(name) ? id(name) : null })
const gameWith = (log: Entry[] = [], change: Partial<FixtureGame> = {}): FixtureGame => ({ number: 1, first: 'us', result: null, log, roles: {}, notes: {}, ...change })
const matchOf = (...games: FixtureGame[]): Fixture => ({
  ...{ id: 'f', team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true, lineup: [] },
  games: games.map((game, i) => ({ ...game, number: i + 1 })),
})
const names = (log: Entry[]) => log.map(({ champion }) => (champion === null ? null : champions.get(champion)!.name))
const enter = (game: FixtureGame, slot: Slot | null, name: string | null) => withEntry(game, slot, name === null ? null : id(name))!.game

describe('whose turn it is', () => {
  it('@spec DRAFT-009.S1 twenty champions typed one after the other follow the order of a draft', () => {
    let game = gameWith()
    for (const step of orderOf('us')) {
      expect(turnOf(game, null)).toEqual(step)
      game = enter(game, null, `Champion ${step.kind} ${step.side} ${step.number}`)
      expect(game.log.at(-1)).toMatchObject({ kind: step.kind, side: step.side })
    }
    expect(turnOf(game, null)).toBeNull()
    expect(withEntry(game, null, id('One more'))).toBeNull()
  })

  it('@spec DRAFT-009.S3 a clicked place comes next, and afterwards the order goes on', () => {
    const slot: Slot = { kind: 'pick', side: 'them' }
    expect(turnOf(gameWith(), slot)).toEqual({ kind: 'pick', side: 'them', number: 1 })
    const game = enter(gameWith(), slot, 'Darius')
    expect(turnOf(game, null)).toEqual({ kind: 'ban', side: 'us', number: 1 })
  })

  it('@spec DRAFT-009.S6 "No ban" takes a place, and is no pick', () => {
    const game = enter(gameWith(), null, null)
    expect(game.log).toEqual([ban('us', null)])
    expect(turnOf(game, null)).toEqual({ kind: 'ban', side: 'them', number: 1 })
    expect(withEntry(game, { kind: 'pick', side: 'us' }, null)).toBeNull()
  })

  it('@spec DRAFT-009.S5 an entry that is taken back leaves its place to the next one, with its number', () => {
    const before = gameWith([pick('us', 'Gnar'), pick('them', 'Jhin'), pick('us', 'Ahri')], { roles: { [id('Gnar')]: 'TOP' } })
    const { game, slot } = withoutEntry(before, 0)!
    expect(names(game.log)).toEqual(['Jhin', 'Ahri'])
    expect(game.roles).toEqual({})
    expect(turnOf(game, slot)).toEqual({ kind: 'pick', side: 'us', number: 1 })
    expect(names(enter(game, slot, 'Ornn').log)).toEqual(['Ornn', 'Jhin', 'Ahri'])
    expect(withoutEntry(before, 9)).toBeNull()
  })

  it('@spec DRAFT-009.S7 the places of a side follow the order of the entries, and one that was taken back stays open', () => {
    expect(inOrder(['Jinx', 'Aatrox'], 0)).toEqual(['Jinx', 'Aatrox', null, null, null])
    // The next one comes after them, so none moves.
    expect(inOrder(['Jinx', 'Aatrox'], 3)).toEqual(['Jinx', 'Aatrox', null, null, null])
    expect(inOrder(['Aatrox', 'Ahri'], 1)).toEqual([null, 'Aatrox', 'Ahri', null, null])
    expect(inOrder([], 1)).toEqual([null, null, null, null, null])
  })

  it('a side never gets a sixth ban or pick', () => {
    const five = gameWith(['A', 'B', 'C', 'D', 'E'].map((name) => pick('us', name)))
    expect(withEntry(five, { kind: 'pick', side: 'us' }, id('F'))).toBeNull()
  })
})

describe('the field', () => {
  const list = ['Gnar', 'Gragas', "Kai'Sa", 'Miss Fortune', 'Missa', 'Dr. Mundo', 'Ahri', 'Sona', 'Nasus'].map(named)
  const found = (text: string) => championsLike(list, text).map(({ name }) => name)

  it('@spec DRAFT-009.S2 finds a champion by part of its name, however it is written', () => {
    expect(found('gna')).toEqual(['Gnar'])
    expect(found('kaisa')).toEqual(["Kai'Sa"])
    expect(found('DRMUN')).toEqual(['Dr. Mundo'])
    expect(found('miss f')).toEqual(['Miss Fortune'])
    // Those that begin with it come first, and the whole name before them.
    expect(found('na')).toEqual(['Nasus', 'Gnar', 'Sona'])
    expect(found('missa')).toEqual(['Missa'])
    expect(found(' ')).toEqual([])
    expect(found('xyz')).toEqual([])
  })

  it('@spec DRAFT-009.S4 Enter takes the first one that is left, and never swaps a whole name for another champion', () => {
    const first = (text: string, ...taken: string[]) => firstLeft(championsLike(list, text), text, new Set(taken.map(id)))?.name ?? null
    expect(first('g')).toBe('Gnar')
    expect(first('g', 'Gnar')).toBe('Gragas')
    expect(first('Gnar', 'Gnar')).toBeNull()
    expect(first('g', 'Gnar', 'Gragas')).toBeNull()
  })
})

describe('the parts of a number', () => {
  const sum = (parts: (number | null)[]) => Math.round(10 * parts.reduce<number>((all, part) => all + (part ?? 0), 0)) / 10 + 0

  it('@spec DRAFT-012.S5 the parts as they are shown add up to the number as it is shown', () => {
    expect(addUp([1.04, 1.04, 1.04], 3.12)).toEqual([1.1, 1, 1])
    expect(addUp([0.26, null, 0.28], 0.54)).toEqual([0.2, null, 0.3])
    expect(addUp([-0.04, 0.02], -0.02)).toEqual([0, 0])
    expect(addUp([null, null], 0)).toEqual([null, null])
    for (let n = 0; n < 200; n++) {
      const parts = Array.from({ length: 7 }, (_, i) => Math.sin(n * 7 + i) * 5)
      const total = parts.reduce((all, part) => all + part, 0)
      const shown = addUp(parts, total)
      expect(sum(shown)).toBe(Math.round(total * 10) / 10 + 0)
      // None is further off than the rounding needs.
      shown.forEach((part, i) => expect(Math.abs(part! - parts[i]!)).toBeLessThan(0.1501))
    }
  })
})

describe('what was entered shows before the app core has answered', () => {
  const us = { TOP: person('A', [...record('Gnar', 40, 28), ...record('Ornn', 20, 8)]), MIDDLE: person('B', [...record('Ahri', 40, 28, 'MIDDLE'), ...record('Syndra', 20, 8, 'MIDDLE')]) }
  const them = { TOP: person('X', [...record('Darius', 30, 20), ...record('Garen', 10, 3)]), MIDDLE: person('Y', [...record('Yone', 30, 20, 'MIDDLE'), ...record('Azir', 10, 3, 'MIDDLE')]) }
  const lanes = ROLES.map((role) => ({ role, us: us[role as 'TOP'] ?? null, them: them[role as 'TOP'] ?? null }))
  const advise = (fixture: Fixture, number = 1) => adviseDraft({ fixture, number, lanes, values: [], strength: strengthOf({}), champions, damage: new Map(), now: NOW, ownResults: true })
  const championOf = (id: number): Champion => champions.get(id)!
  const entered = (known: Fixture, fixture: Fixture, number = 1) => withEntered(advise(known, number), known, fixture, number, championOf)
  const where = (places: Place[]) => Object.fromEntries(places.flatMap(({ role, champion }) => (champion ? [[role, champion.name]] : []))) as Partial<Record<Role, string>>
  const listed = ({ picks, ban, risk }: DraftAdvice) =>
    [...picks.flatMap(({ best, close, options }) => [best, ...close, ...options]), ...ban, ...risk].flatMap((each) => (each ? each.champion.name : []))

  it('without a new entry the advice stays the very same', () => {
    const fixture = matchOf(gameWith([pick('us', 'Gnar')]))
    const advice = advise(fixture)
    expect(withEntered(advice, fixture, { ...fixture, games: fixture.games.map((game) => ({ ...game, result: 'won' as const })) }, 1, championOf)).toBe(advice)
  })

  it('@spec DRAFT-018.S2 who picks early follows an entry at once', () => {
    const known = matchOf(gameWith())
    const row = (role: Role, when: 'early' | 'wait', name: string) => ({ role, when, champion: named(name), chance: when === 'early' ? 0.1 : 0.9 })
    const advice = { ...advise(known), early: [row('MIDDLE', 'early', 'Ahri'), row('TOP', 'wait', 'Gnar')] }
    const after = (...log: Entry[]) => withEntered(advice, known, matchOf(gameWith(log)), 1, championOf).early.map(({ role }) => role)
    expect(after(pick('us', 'Gnar'))).toEqual(['MIDDLE'])
    expect(after(pick('them', 'Yone'))).toEqual(['TOP'])
    // The champion it was about is gone.
    expect(after(ban('them', 'Ahri'))).toEqual(['TOP'])
  })

  it('@spec DRAFT-012.S3 a pick stands at once with whom it fits, and the advice about it is gone', () => {
    const known = matchOf(gameWith())
    expect(listed(advise(known))).toContain('Gnar')
    const advice = entered(known, matchOf(gameWith([pick('us', 'Gnar'), pick('them', 'Yone')])))
    expect(advice.places.us.find(({ role }) => role === 'TOP')).toMatchObject({ champion: { name: 'Gnar' }, pick: 1 })
    expect(where(advice.places.them)).toEqual({ MIDDLE: 'Yone' })
    expect(listed(advice)).not.toContain('Gnar')
    expect(listed(advice)).not.toContain('Yone')
    expect(advice.picks.map(({ role }) => role)).not.toContain('TOP')
    expect(advice.next).toEqual({ kind: 'ban', side: 'us', number: 1 })
  })

  it('@spec DRAFT-009.S4 what is banned is named nowhere as left', () => {
    const advice = entered(matchOf(gameWith()), matchOf(gameWith([ban('us', 'Darius'), ban('them', null)])))
    expect(advice.bans).toEqual({ us: [named('Darius')], them: [null] })
    expect(advice.places.them.flatMap(({ likely }) => likely.map(({ champion }) => champion.name))).not.toContain('Darius')
    expect(listed(advice)).not.toContain('Darius')
  })

  it('@spec DRAFT-009.S4 @spec SYN-010.S7 nor in the remark of what it would bring', () => {
    const known = matchOf(gameWith())
    const { picks, ...rest } = advise(known)
    const advice = { ...rest, picks: picks.map((row) => (row.role === 'TOP' ? { ...row, behind: { champion: named('Ornn'), gaps: ['front' as const], by: 3 } } : row)) }
    const after = (...log: Entry[]) => withEntered(advice, known, matchOf(gameWith(log)), 1, championOf).picks.find(({ role }) => role === 'TOP')!.behind
    expect(after(ban('us', 'Darius'))).toMatchObject({ champion: { name: 'Ornn' } })
    expect(after(ban('us', 'Ornn'))).toBeNull()
  })

  it('@spec DRAFT-010.S2 a role chosen by hand holds, and nobody else moves', () => {
    const log = [pick('us', 'Gnar'), pick('us', 'Ahri')]
    const advice = entered(matchOf(gameWith(log)), matchOf(gameWith(log, { roles: { [id('Gnar')]: 'MIDDLE', [id('Ahri')]: 'TOP' } })))
    expect(where(advice.places.us)).toEqual({ TOP: 'Ahri', MIDDLE: 'Gnar' })
    expect(advice.places.us.find(({ role }) => role === 'TOP')).toMatchObject({ fixed: true, unsure: false })
  })

  it('@spec DRAFT-011.S1 switching fearless off brings the champions of the games before back', () => {
    const games = [gameWith([pick('them', 'Gnar')]), gameWith()]
    const on = matchOf(...games)
    expect(entered(on, on, 2).gone).toEqual([named('Gnar')])
    const off = { ...on, fearless: false }
    expect(entered(on, off, 2).gone).toEqual([])
    expect([...takenIn(off, 2)]).toEqual([])
  })

  it('@spec DRAFT-011.S2 a champion that was only banned is free in the next game', () => {
    expect(goneBefore(matchOf(gameWith([ban('us', 'Gnar'), pick('them', 'Ahri')]), gameWith()), 2)).toEqual([id('Ahri')])
  })

  it('five picks of a side never share a role, also when nobody is known to play them', () => {
    const log = ['P1', 'P2', 'P3', 'P4', 'P5'].map((name) => pick('them', name))
    const { places } = entered(matchOf(gameWith()), matchOf(gameWith(log)))
    expect(Object.values(where(places.them)).toSorted()).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'])
  })
})
