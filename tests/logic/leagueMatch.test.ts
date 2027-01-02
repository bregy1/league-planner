// How a match goes with what its league says about it. spec: IMP-002, IMP-003, IMP-004, IMP-008, IMP-010
import { expect, it } from 'vitest'
import type { Fixture } from '../../src/core/fixture'
import { alpineTeamOf, answered, clockOf, fixtureOfPage, followPage, missingIn, momentOf, offersOf, ourSide, teamOfPage, type FixturePage, type KnownTeam, type PageSays } from '../../src/core/leagueMatch'
import type { PageTeam } from '../../src/core/leaguePage'

const local = (day: number, hours = 20, minutes = 0) => new Date(2027, 0, day, hours, minutes).getTime()
const account = (riotId: string) => ({ region: 'euw1' as const, name: riotId.split('#')[0]!, tag: riotId.split('#')[1]! })
const teamOf = (id: string, name: string, riotIds: string[], pages: KnownTeam['pages'] = {}): KnownTeam => ({ id, name, pages, players: riotIds.map((riotId, i) => ({ id: `${id}${i + 1}`, accounts: [account(riotId)] })) })
const US = ['Ada#EUW', 'Ben#EUW', 'Cleo#EUW', 'Dara#EUW', 'Emil#EUW', 'Fynn#EUW']
const THEM = ['Gila#EUW', 'Hugo#EUW', 'Ines#EUW', 'Jona#EUW', 'Kaya#EUW', 'Levi#EUW', 'Mara#EUW']
const own = teamOf('us', 'Gletscherwölfe', US)
const enemy = teamOf('them', 'Nebelkrähen', THEM)
const members = { us: own.players, them: enemy.players }
const onPage = (name: string, riotIds: string[] = [], key: string | null = null): PageTeam => ({ key, name, region: 'euw1', riotIds, five: null })
const says = (change: Partial<PageSays> = {}): PageSays => ({ id: 'prime-7', startsAt: local(16), bestOf: 3, ...change })
const page = (change: Partial<FixturePage> = {}): FixturePage => ({ ...says(), ...change })
type Followable = Pick<Fixture, 'date' | 'startsAt' | 'lineup' | 'page'>
const match = (change: Partial<Followable> = {}): Followable => ({ date: '2027-01-16', startsAt: local(16), lineup: [], page: page(), ...change })
const ids = (team: string, ...numbers: number[]) => numbers.map((number) => `${team}${number}`)

it('@spec IMP-002.S5 finds our team by its number, by three accounts, and then by its name', () => {
  const [other, third] = [onPage('Somebody', THEM.slice(0, 5), '2'), onPage('Renamed', ['New#EUW', 'Else#EUW'], '1')]
  expect(ourSide({ ...own, pages: { prime: '1' } }, 'prime', [other, third])).toBe(1)
  // The same number at the other league says nothing.
  expect(ourSide({ ...own, pages: { alpine: '1' } }, 'prime', [other, third])).toBe(null)
  expect(ourSide(own, 'prime', [onPage('Renamed', [US[0]!.toUpperCase(), US[1]!, US[4]!], '1'), other])).toBe(0)
  expect(ourSide(own, 'prime', [onPage('Renamed', US.slice(0, 2), '1'), other])).toBe(null)
  expect(ourSide(own, 'prime', [other, onPage(' gletscherwölfe', [], '1')])).toBe(1)
  expect(ourSide({ ...own, name: '' }, 'prime', [onPage(''), other])).toBe(null)
  // Both could be ours, so nobody guesses.
  expect(ourSide(own, 'prime', [onPage('Gletscherwölfe'), onPage('Gletscherwölfe')])).toBe(null)
  expect(ourSide(undefined, 'prime', [other, third])).toBe(null)
})

it('@spec IMP-001.S2 IMP-008.S3 takes another team of the same name for another team, once both have a number', () => {
  const known = { ...enemy, pages: { prime: '7' } }
  expect(teamOfPage([known], 'prime', onPage('Nebelkrähen', [], '8'))).toBeUndefined()
  expect(teamOfPage([known], 'alpine', onPage('Nebelkrähen', [], 'nebel'))).toBe(known)
  expect(teamOfPage([known], 'prime', onPage('Nebelkrähen'))).toBe(known)
  expect(missingIn(enemy, ['gila#euw', 'Nora#EUW'])).toEqual(['Nora#EUW'])
})

it('@spec IMP-002.S4 IMP-002.S8 IMP-008.S8 finds the match by its number, then the nearest one against this team within 14 days', () => {
  const entered = (id: string, date: string, change: Partial<Fixture> = {}) => ({ id, date, team: { id: 'them', name: '' }, league: 'prime', lineup: [], games: [], withDraft: true, fearless: true, ...change }) as Fixture
  const find = (fixtures: Fixture[], key: string | null = '7', teamId: string | null = 'them') => fixtureOfPage(fixtures, 'prime', { key, startsAt: local(16) }, teamId)?.id
  const numbered = entered('numbered', '2027-03-01', { page: page() })
  expect(find([entered('near', '2027-01-16'), numbered])).toBe('numbered')
  expect(find([entered('prime-7', '2027-03-01')])).toBe('prime-7')
  expect(find([entered('far', '2027-01-02'), entered('near', '2027-01-20')])).toBe('near')
  expect(find([entered('far', '2027-01-01')])).toBeUndefined()
  expect(find([entered('far', '2027-01-30')])).toBe('far')
  expect(find([entered('other', '2027-01-16', { league: 'alpine' })])).toBeUndefined()
  expect(find([entered('other', '2027-01-16', { team: { id: 'else', name: '' } })])).toBeUndefined()
  // Another match of the page already, such as the second leg.
  expect(find([entered('other', '2027-01-16', { page: page({ id: 'prime-8' }) })])).toBeUndefined()
  expect(find([entered('near', '2027-01-16')], '7', null)).toBeUndefined()
  // One that is over is only the same when it was on that day.
  const game = { result: 'lost', riotGame: 'EUW1_1' } as Fixture['games'][0]
  expect(find([entered('over', '2027-01-15', { games: [game] }), entered('near', '2027-01-20')])).toBe('near')
  expect(find([entered('over', '2027-01-16', { games: [game] })])).toBe('over')
})

it('@spec IMP-010.S1 moves with the page as long as nobody entered another time', () => {
  const moved = followPage(match(), says({ startsAt: local(18, 19) }), members)
  expect(moved).toMatchObject({ date: '2027-01-18', startsAt: local(18, 19), page: { startsAt: local(18, 19), movedFrom: local(16) } })
  // Moved once more: what everybody knew first is no longer what matters.
  const again = followPage({ ...moved }, says({ startsAt: local(20) }), members)
  expect(again).toMatchObject({ date: '2027-01-20', page: { movedFrom: local(18, 19) } })
  // Nothing new changes nothing, and the remark stays.
  expect(followPage({ ...moved }, says({ startsAt: local(18, 19) }), members)).toEqual(moved)
  // A page that does not name the time takes nothing away.
  expect(followPage({ ...moved }, says({ startsAt: null, bestOf: null }), members)).toEqual(moved)
})

it('@spec IMP-010.S2 IMP-010.S3 shows both times after one was entered by hand, until somebody decides', () => {
  const byHand = match({ date: '2027-01-17', startsAt: local(17) })
  const same = followPage(byHand, says(), members)
  expect(same).toMatchObject({ date: '2027-01-17', startsAt: local(17) })
  expect(offersOf({ ...byHand, ...same }, members)).toEqual({ when: local(16) })

  const kept = answered({ ...byHand, ...same }, 'when', false, members)
  expect(kept).toMatchObject({ date: '2027-01-17', startsAt: local(17) })
  expect(offersOf(kept, members)).toEqual({})
  const news = followPage(kept, says({ startsAt: local(19) }), members)
  expect(news.startsAt).toBe(local(17))
  expect(offersOf(news, members)).toEqual({ when: local(19) })

  const taken = answered(news, 'when', true, members)
  expect(taken).toMatchObject({ date: '2027-01-19', startsAt: local(19) })
  expect(offersOf(taken, members)).toEqual({})
  // From now on it follows again.
  expect(followPage(taken, says({ startsAt: local(21) }), members).date).toBe('2027-01-21')
})

it('@spec IMP-010.S5 takes the time of the page on the day that was entered without one, and asks for another day', () => {
  const before = match({ startsAt: undefined, page: undefined })
  expect(followPage(before, says(), members)).toMatchObject({ date: '2027-01-16', startsAt: local(16) })
  const other = followPage({ ...before, date: '2027-01-14' }, says(), members)
  expect(other).toMatchObject({ date: '2027-01-14', startsAt: undefined })
  expect(offersOf(other, members)).toEqual({ when: local(16) })
})

it('@spec IMP-004.S1 IMP-004.S3 takes each line-up that was handed in, and the other one once it is there', () => {
  const first = followPage(match(), says({ them: THEM.slice(0, 5) }), members)
  expect(first.lineup).toEqual(ids('them', 1, 2, 3, 4, 5))
  const second = followPage(first, says({ us: US.slice(1), them: THEM.slice(0, 5) }), members)
  expect(second.lineup).toEqual([...ids('them', 1, 2, 3, 4, 5), ...ids('us', 2, 3, 4, 5, 6)])
  // Another five a day later.
  expect(followPage(second, says({ them: THEM.slice(2) }), members).lineup).toEqual([...ids('us', 2, 3, 4, 5, 6), ...ids('them', 3, 4, 5, 6, 7)])
})

it('@spec IMP-004.S5 keeps a line-up that was chosen by hand until "Take over"', () => {
  const byHand = match({ lineup: ids('them', 1, 2, 3, 4, 7) })
  const followed = followPage(byHand, says({ them: THEM.slice(0, 5) }), members)
  expect(followed.lineup).toEqual(byHand.lineup)
  expect(offersOf(followed, members)).toEqual({ them: ids('them', 1, 2, 3, 4, 5) })
  const kept = answered(followed, 'them', false, members)
  expect([kept.lineup, offersOf(kept, members)]).toEqual([byHand.lineup, {}])
  expect(answered(followed, 'them', true, members).lineup).toEqual(ids('them', 1, 2, 3, 4, 5))
  // Somebody who is in no team: nobody is left out without a word, so nothing is offered.
  expect(offersOf(followPage(byHand, says({ them: [...THEM.slice(0, 4), 'Nora#EUW'] }), members), members)).toEqual({})
})

it('@spec IMP-003.S3 knows the moment of a day and a time by the clock of this PC, and back', () => {
  expect(momentOf('2027-01-16', '20:05')).toBe(local(16, 20, 5))
  expect(clockOf(local(16, 9, 5))).toBe('09:05')
  for (const none of ['', '24:00', '8', '20:60']) expect(momentOf('2027-01-16', none)).toBe(null)
})

it('@spec IMP-008.S4 reads the link of a team of the Alpine League, and no other text', () => {
  for (const link of ['https://www.alpineleague.gg/team/gletscher-woelfe', ' alpineleague.gg/team/gletscher-woelfe/ ', 'https://www.alpineleague.gg/de/team/gletscher-woelfe?tab=matches#top'])
    expect(alpineTeamOf(link)).toBe('gletscher-woelfe')
  for (const other of ['', 'gletscher-woelfe', 'https://www.alpineleague.gg/teams', 'https://www.alpineleague.gg/team/', 'https://alpineleague.gg.example.com/team/x', 'https://example.com/?u=alpineleague.gg/team/x', 'https://www.alpineleague.gg/team/a b', 'https://www.alpineleague.gg/team/../dashboard'])
    expect(alpineTeamOf(other)).toBe(null)
})
