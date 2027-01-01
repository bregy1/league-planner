// Two people change the same at the same time: what stays. spec: TEAM-007.S10
import { expect, it } from 'vitest'
import { mergeText, movedTo } from '../../src/core/preparation'
import { mergeTeam, type PlayerInput, type TeamInput } from '../../src/core/team'

const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({ id: name.toLowerCase(), name, me: false, role: null, substitute: false, captain: false, riotIds: [`${name}#EUW`], ...change })
const team = (players: PlayerInput[], change: Partial<TeamInput> = {}): TeamInput => ({ id: 'lawine', kind: 'enemy', name: 'Lawine', region: 'euw1', players, ...change })
const names = ({ players }: TeamInput) => players.map(({ name }) => name)
const [foe, fog, fox] = [member('Foe', { captain: true }), member('Fog'), member('Fox')]
const before = team([foe, fog, fox])

it('@spec TEAM-007.S10 what nobody touched in the form is as somebody else left it', () => {
  const now = team([{ ...foe, role: 'TOP' }, { ...fog, name: 'Foggy' }, fox], { name: 'Lawine Bern' })
  const typed = team([foe, { ...fog, role: 'JUNGLE' }, { ...fox, substitute: true }])
  expect(mergeTeam(before, typed, now)).toEqual(team([{ ...foe, role: 'TOP' }, { ...fog, name: 'Foggy', role: 'JUNGLE' }, { ...fox, substitute: true }], { name: 'Lawine Bern' }))
  expect(mergeTeam(before, before, now)).toEqual(now)
  expect(mergeTeam(before, typed, before)).toEqual(typed)
  // Of the same field the one that is stored last counts.
  expect(mergeTeam(before, team([{ ...foe, role: 'MIDDLE' }, fog, fox], { name: 'Mine' }), now)).toMatchObject({ name: 'Mine', players: [{ role: 'MIDDLE' }, {}, {}] })
})

it('@spec TEAM-007.S10 players that somebody else added or took out stay that way', () => {
  const fir = member('Fir')
  expect(names(mergeTeam(before, team([foe, { ...fog, role: 'TOP' }, fox]), team([foe, fog, fir])))).toEqual(['Foe', 'Fog', 'Fir'])
  // Changed here, so somebody still needs them.
  expect(names(mergeTeam(before, team([foe, fog, { ...fox, role: 'TOP' }]), team([foe, fog])))).toEqual(['Foe', 'Fog', 'Fox'])
  expect(names(mergeTeam(before, team([foe, fog]), team([{ ...foe, role: 'TOP' }, fog, fox])))).toEqual(['Foe', 'Fog'])
  // Both added the same person, with one account each and one in common.
  const typed = member('Fir', { id: null, riotIds: ['fir#euw', 'FirTwo#EUW'] })
  expect(mergeTeam(before, team([foe, fog, fox, typed]), team([foe, fog, fox, { ...fir, riotIds: ['Fir#EUW', 'FirOld#EUW'] }])).players.slice(3)).toEqual([{ ...typed, id: 'fir', riotIds: ['fir#euw', 'FirTwo#EUW', 'FirOld#EUW'] }])
})

it('@spec TEAM-007.S10 accounts are put together one by one', () => {
  const of = (...riotIds: string[]) => team([{ ...foe, riotIds }])
  const accounts = (was: TeamInput, typed: TeamInput, now: TeamInput) => mergeTeam(was, typed, now).players[0]!.riotIds
  expect(accounts(of('A#1', 'B#1'), of('A#1', 'B#1', 'C#1'), of('a#1', 'D#1'))).toEqual(['A#1', 'C#1', 'D#1'])
  expect(accounts(of('A#1', 'B#1'), of('B#1'), of('A#1', 'B#1', 'D#1'))).toEqual(['B#1', 'D#1'])
  expect(accounts(of('A#1'), of('A#1'), of('D#1'))).toEqual(['D#1'])
})

it('@spec TEAM-007.S10 there is one captain, whoever chose last', () => {
  const captain = ({ players }: TeamInput) => players.filter((each) => each.captain).map(({ name }) => name)
  const chosen = (name: string) => team([foe, fog, fox].map((each) => ({ ...each, captain: each.name === name })))
  expect(captain(mergeTeam(before, before, chosen('Fog')))).toEqual(['Fog'])
  expect(captain(mergeTeam(before, chosen('Fox'), chosen('Fog')))).toEqual(['Fox'])
  expect(captain(mergeTeam(before, chosen(''), before))).toEqual([])
  expect(captain(mergeTeam(before, before, chosen('')))).toEqual([])
  // Somebody new, who has no ID yet.
  expect(captain(mergeTeam(before, team([{ ...foe, captain: false }, fog, fox, member('Fir', { id: null, captain: true })]), chosen('Fog')))).toEqual(['Fir'])
  // The captain of the form was taken out by somebody else.
  expect(captain(mergeTeam(before, before, team([fog, fox])))).toEqual([])
})

it('@spec TEAM-007.S10 the own team keeps "me" as it is here', () => {
  const own = (players: PlayerInput[]) => team(players, { kind: 'own' })
  const me = member('Ada', { me: true, riotIds: [] })
  const now = own([me, { ...fog, riotIds: ['Fog#EUW', 'FogTwo#EUW'] }])
  expect(mergeTeam(own([me, fog]), own([{ ...me, role: 'TOP' }, fog]), now)).toEqual(own([{ ...me, role: 'TOP' }, { ...fog, riotIds: ['Fog#EUW', 'FogTwo#EUW'] }]))
  // The form of a new team, in which nobody has an ID yet, while the shared one comes.
  const [blank, fir] = [member('Me', { id: null, me: true, riotIds: [] }), member('Fir', { id: null })]
  expect(mergeTeam(own([blank]), own([{ ...blank, role: 'TOP' }, fir]), now)).toEqual(own([{ ...me, role: 'TOP' }, fir, now.players[1]!]))
  expect(mergeTeam(own([blank]), own([{ ...blank, name: 'Adi' }]), now).players[0]).toEqual({ ...me, name: 'Adi' })
})

it('@spec TEAM-007.S10 of two texts both changes stay, and at the same place both lines', () => {
  const text = 'They ban Lux.\nFoe plays safe.\nFog roams.'
  const mine = text.replace('safe', 'very safe')
  const theirs = text.replace('ban Lux', 'always ban Lux')
  expect(mergeText(text, mine, text)).toBe(mine)
  expect(mergeText(text, text, theirs)).toBe(theirs)
  expect(mergeText(text, mine, mine)).toBe(mine)
  const both = 'They always ban Lux.\nFoe plays very safe.\nFog roams.'
  expect([mergeText(text, mine, theirs), mergeText(text, theirs, mine)]).toEqual([both, both])
  expect(mergeText(text, text.replace('safe', 'greedy'), mine)).toBe('They ban Lux.\nFoe plays very safe.\nFoe plays greedy.\nFog roams.')
  expect(mergeText('', 'Mine', 'Theirs')).toBe('Theirs\nMine')
  expect(mergeText(text, `${text}\nMine`, `${text}\nTheirs`)).toBe(`${text}\nTheirs\nMine`)
  expect(mergeText(text, `Mine\n${text}`, `Enemy\n${text}`)).toBe(`Enemy\nMine\n${text}`)
  expect(mergeText(text, '', theirs)).toContain('always')
})

it('@spec TEAM-007.S10 the caret stays at its words', () => {
  expect(movedTo('ban Lux. safe', 'always ban Lux. safe', 13)).toBe(20)
  expect(movedTo('ban Lux. safe', 'ban Lux. safe!', 3)).toBe(3)
  expect(movedTo('abc', 'abc', 2)).toBe(2)
})
