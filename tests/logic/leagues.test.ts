// Matches and teams from pasted pages of the Prime League, as the app keeps them. spec: IMP-002 to IMP-006, IMP-010
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { beforeEach, expect, it } from 'vitest'
import type { FixtureInput } from '../../src/core/fixture'
import { momentOf, type PageEntry } from '../../src/core/leagueMatch'
import { readLeaguePages, type PageMatch, type PageOfTeam } from '../../src/core/leaguePage'
import type { PlayerInput, TeamInput } from '../../src/core/team'
import { leagueInputs } from '../../src/main/inputs'
import { people, primeMatchPage, primeTeamPage, SECRET, type FakeSide } from '../leaguePages'
import { createWorld, DAY, KEY, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  return () => world.close()
})

const at = (day: string, time = '20:00') => momentOf(day, time)!
const US = ['Ada#EUW', 'Ben#EUW', 'Cleo#EUW', 'Dara#EUW', 'Emil#EUW', 'Fynn#EUW']
const THEM = ['Gila#EUW', 'Hugo#EUW', 'Ines#EUW', 'Jona#EUW', 'Kaya#EUW', 'Levi#EUW', 'Mara#EUW']
const WE = { number: 501, name: 'Gletscherwölfe' }
const THEY = { number: 602, name: 'Nebelkrähen' }

const player = (riotId: string, change: Partial<PlayerInput> = {}): PlayerInput => ({ id: null, name: riotId.split('#')[0]!, me: false, role: null, substitute: false, riotIds: [riotId], ...change })
const enter = (kind: TeamInput['kind'], name: string, riotIds: string[], more: Partial<TeamInput> = {}) =>
  world.store.teams.save({ id: null, kind, name, region: 'euw1', players: riotIds.map((riotId) => player(riotId)), ...more }, world.now())
const teams = async () => (await world.store.teams.list()).sort((a, b) => a.name.localeCompare(b.name))
const teamCalled = async (name: string) => (await teams()).find((team) => team.name === name)!
const namesOf = async (ids: string[]) => {
  const names = new Map((await teams()).flatMap(({ players }) => players.map(({ id, name }) => [id, name] as const)))
  return ids.map((id) => names.get(id))
}
const names = (riotIds: string[]) => riotIds.map((riotId) => riotId.split('#')[0])
const fixtures = () => world.store.fixtures.list()

function pasted(they: Partial<FakeSide> = {}, we: Partial<FakeSide> = {}, more: { number?: number; at?: number } = {}): PageMatch {
  return readLeaguePages(primeMatchPage({ at: at('2027-01-16'), ...more, sides: [{ ...WE, ...we }, { ...THEY, ...they }] })).match!
}
const teamPage = (riotIds: string[], more = THEY): PageOfTeam => readLeaguePages(primeTeamPage({ ...more, members: people(...riotIds) })).team!
/** What the form sends when nothing was changed in it. */
const entryOf = (match: PageMatch, change: Partial<PageEntry> = {}): PageEntry => {
  const entry = { match, ours: 0 as const, team: null, date: '2027-01-16', startsAt: match.startsAt, withDraft: true, fearless: true, ...change }
  return leagueInputs.saveMatchPage.parse([entry])[0]
}
async function create(match: PageMatch, change: Partial<PageEntry> = {}): Promise<string> {
  const result = await world.leagues.saveMatchPage(entryOf(match, change))
  if (!result.ok) throw new Error(result.reason)
  return result.id
}

it('@spec IMP-002.S1 IMP-002.S2 makes the match and the unknown enemy with the five of its line-up', async () => {
  await enter('own', WE.name, US)
  const match = pasted({ five: THEM.slice(0, 5) })
  expect(await world.leagues.previewMatchPage(match, null)).toEqual({ ours: 0, fixtureId: null, enemy: null })
  const id = await create(match)

  const [fixture, more] = await fixtures()
  const enemy = await teamCalled(THEY.name)
  expect(more).toBeUndefined()
  expect(fixture).toMatchObject({ id, date: '2027-01-16', startsAt: at('2027-01-16'), league: 'prime', team: { id: enemy.id }, withDraft: true, fearless: true, page: { id: 'prime-7001', bestOf: 3 } })
  expect(enemy).toMatchObject({ kind: 'enemy', pages: { prime: '602' } })
  expect(await namesOf(fixture!.lineup)).toEqual(names(THEM.slice(0, 5)))
  // Our side was not handed in yet.
  expect(await world.leagues.getPageNews(id)).toEqual({ league: 'prime', bestOf: 3, movedFrom: null, offers: {}, missing: ['us'] })
  // And it knows our team by its number from now on.
  expect((await teamCalled(WE.name)).pages).toEqual({ prime: '501' })
})

it('@spec IMP-002.S3 IMP-002.S7 asks for the page of a team nobody knows, and then makes it with everybody', async () => {
  await enter('own', WE.name, US)
  const match = pasted()
  expect(await world.leagues.saveMatchPage(entryOf(match))).toEqual({ ok: false, reason: 'team' })
  expect([await fixtures(), (await teams()).length]).toEqual([[], 1])
  await create(match, { team: teamPage(THEM) })
  expect((await teamCalled(THEY.name)).players.map(({ name }) => name)).toEqual(THEM.map((riotId) => `nick ${riotId.split('#')[0]}`))
  expect((await fixtures())[0]!.lineup).toEqual([])
})

it('@spec IMP-002.S4 IMP-004.S6 takes the line-ups that came later into the same match, and no other page', async () => {
  await enter('own', WE.name, US)
  const id = await create(pasted({ five: THEM.slice(0, 5) }))
  const later = pasted({ five: THEM.slice(0, 5) }, { five: US.slice(1) })
  expect(await world.leagues.previewMatchPage(later, null)).toMatchObject({ fixtureId: id })
  const other = pasted({ five: THEM.slice(0, 5) }, { five: US.slice(1) }, { number: 7002, at: at('2027-01-23') })
  expect(await world.leagues.followMatchPage(id, other, null)).toEqual({ ok: false, reason: 'other' })
  expect((await fixtures())[0]!.lineup).toHaveLength(5)

  expect(await world.leagues.followMatchPage(id, later, null)).toEqual({ ok: true, id, left: [], isNew: false })
  expect(await namesOf((await fixtures())[0]!.lineup)).toEqual([...names(THEM.slice(0, 5)), ...names(US.slice(1))])
  // The same from the list of matches: no second one.
  expect(await create(later)).toBe(id)
  expect(await fixtures()).toHaveLength(1)
  expect((await world.leagues.getPageNews(id))!.missing).toEqual([])
})

it('@spec IMP-002.S5 asks once which team is ours', async () => {
  await enter('own', 'Other name', ['Zoe#EUW'])
  const match = pasted({ five: THEM.slice(0, 5) })
  expect(await world.leagues.previewMatchPage(match, null)).toEqual({ ours: null, fixtureId: null, enemy: null })
  expect(await world.leagues.previewMatchPage(match, 0)).toMatchObject({ ours: 0 })
  const id = await create(match)
  expect((await world.leagues.previewMatchPage(pasted({}, {}, { number: 7002 }), null)).ours).toBe(0)
  expect(await world.leagues.followMatchPage(id, match, null)).toMatchObject({ ok: true })
})

it('@spec IMP-002.S8 IMP-010.S4 IMP-010.S5 is the match that was entered by hand, with its draft, results and notes', async () => {
  await enter('own', WE.name, US)
  const teamId = await enter('enemy', THEY.name, THEM)
  const saved = await world.fixtures.saveFixture({ id: null, teamId, date: '2027-01-16', league: 'prime', withDraft: false, fearless: true })
  if (!saved.ok) throw new Error(saved.reason)
  const [before] = await fixtures()
  await world.fixtures.saveGame(saved.id, { ...before!.games[0]!, result: 'won' })
  const id = await create(pasted({ five: THEM.slice(2) }), { withDraft: true, fearless: false })
  expect(id).toBe(saved.id)
  const [fixture, more] = await fixtures()
  expect(more).toBeUndefined()
  expect(fixture).toMatchObject({ startsAt: at('2027-01-16'), withDraft: false, fearless: true, games: [{ result: 'won' }] })
  expect(await namesOf(fixture!.lineup)).toEqual(names(THEM.slice(2)))
})

it('@spec IMP-004.S2 IMP-001.S5 adds whoever is missing to both teams, and names those who do not fit', async () => {
  await enter('own', WE.name, US.slice(0, 5))
  await enter('enemy', 'Called otherwise', [...THEM.slice(0, 3), 'Nora#EUW', 'Otto#EUW', 'Pia#EUW', 'Quin#EUW', 'Ravi#EUW', 'Sina#EUW'])
  const result = await world.leagues.saveMatchPage(entryOf(pasted({ five: THEM.slice(0, 5) }, { five: US.slice(1) })))
  expect(result).toMatchObject({ ok: true, left: ['Kaya'] })
  const enemy = await teamCalled('Called otherwise')
  expect(enemy.players.map(({ name }) => name)).toEqual(['Gila', 'Hugo', 'Ines', 'Nora', 'Otto', 'Pia', 'Quin', 'Ravi', 'Sina', 'Jona'])
  expect((await teamCalled(WE.name)).players.map(({ name }) => name)).toEqual(names(US))
  const [fixture] = await fixtures()
  // One of the five has no place in the team, so only ours is chosen.
  expect(await namesOf(fixture!.lineup)).toEqual(names(US.slice(1)))
})

it('@spec IMP-010.S1 IMP-010.S2 IMP-010.S3 says what the league has, and lets the player decide', async () => {
  await enter('own', WE.name, US)
  const id = await create(pasted({ five: THEM.slice(0, 5) }))
  await world.leagues.followMatchPage(id, pasted({ five: THEM.slice(0, 5) }, {}, { at: at('2027-01-18', '19:00') }), null)
  expect((await fixtures())[0]).toMatchObject({ date: '2027-01-18', startsAt: at('2027-01-18', '19:00') })
  expect(await world.leagues.getPageNews(id)).toMatchObject({ movedFrom: at('2027-01-16'), offers: {} })

  const { team } = (await fixtures())[0]!
  const input: FixtureInput = { id, teamId: team.id!, date: '2027-01-19', startsAt: at('2027-01-19', '19:00'), league: 'prime', withDraft: true, fearless: true }
  await world.fixtures.saveFixture(input)
  expect(await world.leagues.getPageNews(id)).toMatchObject({ movedFrom: null, offers: { when: at('2027-01-18', '19:00') } })
  await world.leagues.answerPage(id, 'when', false)
  expect((await world.leagues.getPageNews(id))!.offers).toEqual({})
  await world.leagues.followMatchPage(id, pasted({ five: THEM.slice(0, 5) }, {}, { at: at('2027-01-20') }), null)
  expect((await fixtures())[0]!.date).toBe('2027-01-19')
  await world.leagues.answerPage(id, 'when', true)
  expect((await fixtures())[0]).toMatchObject({ date: '2027-01-20', startsAt: at('2027-01-20') })

  const lineup = [...(await fixtures())[0]!.lineup.slice(1)]
  await world.fixtures.setFixtureLineup(id, lineup)
  expect((await world.leagues.getPageNews(id))!.offers).toEqual({ them: names(THEM.slice(0, 5)) })
  await world.leagues.answerPage(id, 'them', true)
  expect(await namesOf((await fixtures())[0]!.lineup)).toEqual(names(THEM.slice(0, 5)))
  // After the match day nobody has to know that it was moved.
  world.pass(40 * DAY)
  expect(await world.leagues.getPageNews(id)).toMatchObject({ movedFrom: null, missing: [] })
})

it('@spec IMP-003.S2 IMP-003.S4 MATCH-008.S1 keeps the time of day on another date, and can take it out', async () => {
  await enter('own', WE.name, US)
  const teamId = await enter('enemy', THEY.name, THEM)
  const input: FixtureInput = { id: null, teamId, date: '2027-01-16', league: 'prime', withDraft: true, fearless: true }
  const saved = await world.fixtures.saveFixture({ ...input, startsAt: null })
  if (!saved.ok) throw new Error(saved.reason)
  const change = async (more: Partial<FixtureInput>) => {
    expect(await world.fixtures.saveFixture({ ...input, id: saved.id, ...more })).toEqual(saved)
    const [{ date, startsAt }] = (await fixtures()) as [Awaited<ReturnType<typeof fixtures>>[0]]
    return [date, startsAt]
  }
  expect(await change({})).toEqual(['2027-01-16', undefined])
  expect(await change({ startsAt: at('2027-01-16', '19:30') })).toEqual(['2027-01-16', at('2027-01-16', '19:30')])
  expect(await change({ date: '2027-01-18' })).toEqual(['2027-01-18', at('2027-01-18', '19:30')])
  expect(await change({ date: '2027-01-18', startsAt: null })).toEqual(['2027-01-18', undefined])
})

it('@spec IMP-003.S2 a match without a time is not one whose time was taken out', async () => {
  await enter('own', WE.name, US)
  const teamId = await enter('enemy', THEY.name, THEM)
  const input: FixtureInput = { id: null, teamId, date: '2027-01-16', league: 'prime', withDraft: true, fearless: true, startsAt: null }
  const saved = await world.fixtures.saveFixture(input)
  if (!saved.ok) throw new Error(saved.reason)
  /** As the others get it: 0 takes the time away from them too, and nothing leaves it as they have it. */
  const given = () => world.store.entries.changes(null, world.now()).flatMap((each) => (each.kind === 'match' ? [each.value.startsAt] : []))
  // What "Fearless" sends.
  await world.fixtures.saveFixture({ ...input, id: saved.id, fearless: false })
  expect(given()).toEqual([undefined])
  await world.fixtures.saveFixture({ ...input, id: saved.id, startsAt: at('2027-01-16') })
  for (const fearless of [true, false]) await world.fixtures.saveFixture({ ...input, id: saved.id, fearless })
  expect(given()).toEqual([0])
})

it('makes a deleted match again when its page is pasted again', async () => {
  await enter('own', WE.name, US)
  const match = pasted({ five: THEM.slice(0, 5) })
  const first = await create(match)
  await world.fixtures.removeFixture(first)
  expect(await world.store.leagues.gone()).toEqual(new Set(['prime-7001']))
  const second = await create(match)
  expect(second).not.toBe(first)
  expect(await create(match)).toBe(second)
  expect(await fixtures()).toHaveLength(1)
})

it('says what is wrong instead of storing half a match', async () => {
  await enter('own', WE.name, US)
  expect(await world.leagues.saveMatchPage(entryOf(pasted({ five: THEM.slice(0, 5) }), { date: '' }))).toEqual({ ok: false, reason: 'date' })
  expect(await teams()).toHaveLength(1)
  expect(await world.leagues.getPageNews('nothing')).toBe(null)
  expect(await world.leagues.followMatchPage('nothing', pasted({}, { name: 'Nobody', number: 9 }), null)).toEqual({ ok: false, reason: 'ours' })
  const id = await create(pasted({ five: THEM.slice(0, 5) }))
  await world.store.teams.remove((await teamCalled(THEY.name)).id, world.now())
  // Its enemy is deleted, so the match can only be looked at.
  expect(await world.leagues.followMatchPage(id, pasted(), null)).toEqual({ ok: false, reason: 'gone' })
  expect((await world.leagues.getPageNews(id))!.offers).toEqual({})
})

it('@spec IMP-006.S1 IMP-006.S2 stores nothing of a page but what the form shows', async () => {
  await enter('own', WE.name, US)
  await create(pasted({ five: THEM.slice(0, 5) }), { team: teamPage(THEM) })
  const folder = dirname(world.keyFile)
  await world.store.leagues.look()
  const all = readdirSync(folder).map((name) => readFileSync(join(folder, name)).toString('latin1')).join('')
  expect(all).toContain('Gila')
  for (const private_ of [SECRET, 'Signed In', 'other-team', 'csrf', 'Evil']) expect(all).not.toContain(private_)
})
