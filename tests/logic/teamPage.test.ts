// What a pasted page of a team does to the form of a team. spec: IMP-001, IMP-008
import { expect, it } from 'vitest'
import { readCopied, readLeaguePages, type PageOfTeam } from '../../src/core/leaguePage'
import { teamProblem, TEAM_LIMITS, type Team } from '../../src/core/team'
import { draftOf, isOtherTeam, problemOf, inputOf, newDraft, newPlayer, withoutGone, withPage, type Draft } from '../../src/ui/teams/draft'
import { people, primeTeamPage } from '../leaguePages'

const page = (...riotIds: (string | null)[]): PageOfTeam => ({ key: '501', name: 'Gletscherwölfe', region: 'euw1', members: riotIds.map((riotId, i) => ({ name: riotId?.split('#')[0] ?? `Gast ${i}`, riotId })) })
const empty = (): Draft => ({ ...newDraft('enemy', ''), players: [] })
const withThem = (...riotIds: string[]): Draft => ({ ...empty(), id: 'team', name: 'Wölfe', players: riotIds.map((riotId) => newPlayer(riotId.split('#')[0]!, [riotId])) })
const names = ({ players }: Draft) => players.map(({ name }) => name)

it('@spec IMP-001.S1 IMP-001.S3 an empty form gets the name and everybody with a Riot ID, and the others are named', () => {
  const draft = withPage(empty(), page('Ada#EUW', 'Ben#EUW', null), [])
  expect(draft).toMatchObject({ name: 'Gletscherwölfe', region: 'euw1', pages: { prime: '501' } })
  expect(names(draft)).toEqual(['Ada', 'Ben'])
  expect(draft.page).toEqual({ name: 'Gletscherwölfe', added: 2, known: 0, without: ['Gast 2'], over: [] })
})

it('@spec IMP-001.S2 a team that is there gets its new members, and keeps the others with a remark', () => {
  const draft = withPage(withThem('Ada#EUW', 'Ben#EUW'), page('ada#euw', 'Cleo#EUW'), [])
  expect(draft.name).toBe('Wölfe')
  expect(draft.players.map(({ name, mark }) => [name, mark])).toEqual([['Ada', undefined], ['Ben', 'gone'], ['Cleo', 'new']])
  expect(draft.page).toMatchObject({ added: 1, known: 1 })
  expect(names(withoutGone(draft))).toEqual(['Ada', 'Cleo'])
  // Back on the page, the remark goes.
  expect(withPage(draft, page('Ada#EUW', 'Ben#EUW', 'Cleo#EUW'), []).players.map(({ mark }) => mark)).toEqual([undefined, undefined, 'new'])
})

it('@spec IMP-001.S8 the page of another team is known by its number, or by a name and players that have nothing in common', () => {
  const other = (draft: Draft, mine: string[] = []) => isOtherTeam(draft, page('Ada#EUW', 'Ben#EUW'), mine)
  expect(other({ ...withThem('Ada#EUW'), pages: { prime: '7' } })).toBe(true)
  expect(other({ ...withThem('Zoe#EUW'), pages: { prime: '501' } })).toBe(false)
  expect(other(withThem('Zoe#EUW', 'Yan#EUW'))).toBe(true)
  expect(other(withThem('Zoe#EUW', 'ben#euw'))).toBe(false)
  expect(other({ ...withThem('Zoe#EUW'), name: ' gletscherwölfe' })).toBe(false)
  // Nobody is in the form yet.
  expect(other({ ...empty(), name: 'Wölfe' })).toBe(false)
  const own: Draft = { ...withThem('Zoe#EUW'), kind: 'own' }
  own.players.unshift({ ...newPlayer('Me', []), me: true })
  expect([other(own, ['Ada#EUW']), other(own, ['Xaver#EUW'])]).toEqual([false, true])
})

it('@spec IMP-001.S2 a page without any Riot ID says of nobody that they are gone', () => {
  expect(withPage(withThem('Ada#EUW'), page(null, null), []).players[0]!.mark).toBeUndefined()
})

it('@spec IMP-001.S4 in the own team I stay, with all my accounts', () => {
  const own: Draft = { ...withThem('Ben#EUW'), kind: 'own' }
  own.players.unshift({ ...newPlayer('Me', []), me: true })
  const draft = withPage(own, page('Main#EUW', 'Ben#EUW'), ['Main#EUW', 'Smurf#EUW'])
  expect(draft.players.map(({ name, me, mark }) => [name, me, mark])).toEqual([['Me', true, undefined], ['Ben', false, undefined]])
  // Without me in the team my account is a member like the others.
  expect(names(withPage({ ...own, players: own.players.slice(1) }, page('Main#EUW', 'Ben#EUW'), ['Main#EUW']))).toEqual(['Ben', 'Main'])
})

it('@spec IMP-001.S5 more than a team can have: the first ones, and the others are named', () => {
  const ids = Array.from({ length: TEAM_LIMITS.players + 2 }, (_, i) => `P${i}#EUW`)
  const draft = withPage(empty(), page(...ids), [])
  expect(draft.players).toHaveLength(TEAM_LIMITS.players)
  expect(draft.page!.over).toEqual([`P${TEAM_LIMITS.players}`, `P${TEAM_LIMITS.players + 1}`])
})

it('@spec IMP-001.S6 IMP-006.S5 what is stored has the number of the page, and nothing of the form', () => {
  const input = inputOf(withPage(empty(), readLeaguePages(primeTeamPage({ number: 77, members: people('Öko Ñandu#1a2', 'Ben#EUW') })).team!, []))
  expect(input).toEqual({
    ...{ id: null, kind: 'enemy', name: 'Gletscherwölfe', region: 'euw1', pages: { prime: '77' } },
    players: people('Öko Ñandu#1a2', 'Ben#EUW').map(({ name, riotId }) => ({ id: null, name, me: false, role: null, substitute: false, captain: false, riotIds: [riotId] })),
  })
  expect(teamProblem(input)).toBeNull()
})

it('@spec IMP-008.S4 the link of our team is read from the address, and can be taken away', () => {
  const own: Draft = { ...withThem('Ada#EUW'), kind: 'own', pages: { prime: '501', alpine: 'old' } }
  expect(inputOf({ ...own, alpine: 'https://www.alpineleague.gg/team/gletscherwoelfe' }).pages).toEqual({ prime: '501', alpine: 'gletscherwoelfe' })
  expect(inputOf({ ...own, alpine: '' }).pages).toEqual({ prime: '501' })
  expect(problemOf({ ...own, alpine: 'https://www.alpineleague.gg/teams' })).toEqual({ reason: 'alpine' })
  expect(problemOf({ ...own, alpine: '' })).toBeNull()
  // An enemy has no such field, and keeps what the app knows.
  expect(inputOf({ ...withThem('Ada#EUW'), pages: { alpine: 'kraehen' } }).pages).toEqual({ alpine: 'kraehen' })
})

it('a stored team comes into the form with its address, and goes back unchanged', () => {
  const team = { id: 'a', kind: 'own', name: 'Wir', region: 'euw1', pages: { alpine: 'wir' }, players: [] } as unknown as Team
  expect(draftOf(team).alpine).toContain('/team/wir')
  expect(inputOf(draftOf(team)).pages).toEqual({ alpine: 'wir' })
})

it('@spec IMP-007.S1 the marks of a copied page count, and its source as well', () => {
  const html = primeTeamPage({ members: people('Ada#EUW') })
  expect(readCopied(html, 'Ada').team?.members).toHaveLength(1)
  expect(readCopied('', html).team?.members).toHaveLength(1)
  expect(readCopied('<pre>a source, as an editor copies it</pre>', html).team?.members).toHaveLength(1)
  expect(readCopied('', 'Ada#EUW')).toEqual({ match: null, team: null, isLeague: false })
})
