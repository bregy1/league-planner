// The pages of the Alpine League: what is read, and what is no answer. spec: IMP-008, IMP-009, ADR-0016
import { expect, it } from 'vitest'
import { ALPINE_URL, createAlpineLeague, mayRead, readMatchPage, readTeamPage, teamPath } from '../../src/sources/alpineLeague'
import { SourceError } from '../../src/sources/http'
import { ALPINE_RULES, alpineMatchPage, alpineMatchPath, alpineTeamPage, type FakeAlpineMatch, type FakeAlpineTeam } from '../leaguePages'

const WE: FakeAlpineTeam = { slug: 'gletscher-woelfe', name: 'Gletscher & Wölfe', riotIds: ['Ada#EUW', 'Ben Zwei#EUW', 'Cléo#CH1', 'Dara#EUW', 'Emil#EUW', 'Fynn#EUW'] }
const THEY: FakeAlpineTeam = { slug: 'nebel-7', name: 'Nebelkrähen', riotIds: ['Gila#EUW', 'Hugo#EUW', 'Ines#EUW', 'Jona#EUW', 'Kaya#EUW'] }
const NEXT: FakeAlpineMatch = { id: '0a1b2c3d-0000-4000-8000-00000000000a', at: Date.UTC(2027, 0, 16, 19), sides: [WE, THEY] }
const LAST: FakeAlpineMatch = { id: '0a1b2c3d-0000-4000-8000-00000000000b', at: Date.UTC(2026, 11, 18, 19), sides: [WE, THEY], isOver: true }
const match = (each: FakeAlpineMatch, html = alpineMatchPage(each)) => readMatchPage(html, alpineMatchPath(each.id), each.id)
const unexpected = expect.objectContaining({ problem: 'unexpected' })

it('@spec IMP-008.S1 lists the matches of a team with their moment', () => {
  expect(readTeamPage(alpineTeamPage(WE, [NEXT, LAST]), teamPath(WE.slug))).toEqual([
    { path: alpineMatchPath(NEXT.id), id: NEXT.id, startsAt: NEXT.at },
    { path: alpineMatchPath(LAST.id), id: LAST.id, startsAt: LAST.at },
  ])
  expect(readTeamPage(alpineTeamPage(WE, []), teamPath(WE.slug))).toEqual([])
})

it('@spec IMP-008.S2 reads both teams of a match with all Riot IDs, and guesses nobody from a display name', () => {
  const [we, they] = [WE, THEY].map(({ slug, name, riotIds }) => ({ key: slug, name, region: 'euw1', riotIds, five: null }))
  expect(match(NEXT)).toEqual({ key: NEXT.id, startsAt: NEXT.at, bestOf: 3, teams: [we, they] })
  expect(match({ ...LAST, best: 5 })).toEqual({ key: LAST.id, startsAt: LAST.at, bestOf: 5, teams: [we, they] })
})

it('@spec IMP-008.S7 says nothing about a match without an opponent', () => {
  expect(match({ ...NEXT, sides: [WE] })).toBe(null)
})

it('@spec IMP-009.S4 takes a page of another form for no answer', () => {
  const team = alpineTeamPage(WE, [NEXT])
  for (const html of ['', '<h1>Maintenance</h1>', team.replace('canonical', 'other'), team.replace('MATCHES', 'Games'), team.replaceAll('h1', 'h2')])
    expect(() => readTeamPage(html, teamPath(WE.slug))).toThrow(SourceError)
  // The page of another match, and one with three teams in it.
  expect(() => match(NEXT, alpineMatchPage(LAST))).toThrow(unexpected)
  expect(() => match(NEXT, alpineMatchPage({ ...NEXT, sides: [WE, THEY] }).replace('</main>', '<a href="/team/third"><span>Third</span></a></main>'))).toThrow(unexpected)
})

it('@spec IMP-009.S3 takes rules that stand somewhere else now for a refusal, and only missing ones for none', async () => {
  const site = (answer: () => Response) => createAlpineLeague(async () => answer(), 'Planner/1.0', (work) => work()).rules()
  const moved = () => {
    throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') })
  }
  await expect(site(moved)).rejects.toMatchObject({ problem: 'rejected' })
  expect((await site(() => new Response('', { status: 404 })))(teamPath(WE.slug))).toBe(true)
  await expect(site(() => new Response('', { status: 503 }))).rejects.toMatchObject({ problem: 'server' })
})

it('@spec IMP-009.S3 follows the rules of the site for programs', () => {
  const page = teamPath(WE.slug)
  expect([page, alpineMatchPath(NEXT.id), '/dashboard', '/auth/login'].map((path) => mayRead(ALPINE_RULES, path))).toEqual([true, true, false, false])
  expect(mayRead('User-agent: *\nDisallow: /', page)).toBe(false)
  expect(mayRead('User-agent: *\r\nDisallow: /team/ # nobody\r\nAllow: /', page)).toBe(false)
  expect(mayRead('User-agent: *\nDisallow: /*/match/', alpineMatchPath(NEXT.id))).toBe(false)
  expect(mayRead('User-agent: *\nDisallow: /team/\nAllow: /team/gletscher', page)).toBe(true)
  // For others only, for several at once, and nothing at all.
  expect(mayRead('User-agent: Bot\nDisallow: /', page)).toBe(true)
  expect(mayRead('User-agent: Bot\nUser-agent: *\nDisallow: /team', page)).toBe(false)
  expect(mayRead('User-agent: *\nDisallow:', page)).toBe(true)
  expect(mayRead('', page)).toBe(true)
  expect(ALPINE_URL).toBe('https://www.alpineleague.gg')
})
