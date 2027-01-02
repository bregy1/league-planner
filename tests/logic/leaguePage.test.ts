import { describe, expect, it } from 'vitest'
import { readLeaguePages } from '../../src/core/leaguePage'
import { people, primeMatchPage, primeTeamPage, SECRET } from '../leaguePages'

const AT = Date.UTC(2027, 0, 16, 19, 0)
const SEVEN = ['Granitkopf#EUW', 'Öde Lawine#Änz', 'Firn#1234', 'Spülstein 9#EUW', 'Murmel#007', 'Gams#EUW', 'Arve#CH1']
const sides = (ours?: string[], theirs?: string[]) =>
  [
    { number: 400, name: 'Steinböcke', ...(ours && { five: ours }) },
    { number: 501, name: 'Gletscherwölfe', ...(theirs && { five: theirs }) },
  ] as Parameters<typeof primeMatchPage>[0]['sides']

describe('a copied page of the Prime League', () => {
  it('@spec IMP-001.S1 IMP-001.S6 a team with its name, number and all members as they stand there', () => {
    const { team, match, isLeague } = readLeaguePages(primeTeamPage({ members: people(...SEVEN) }))
    expect(team).toEqual({ key: '501', name: 'Gletscherwölfe', region: 'euw1', members: people(...SEVEN) })
    expect([match, isLeague]).toEqual([null, true])
  })

  it('@spec IMP-001.S3 a member without a Riot ID is there with the name', () => {
    const { team } = readLeaguePages(primeTeamPage({ name: 'Fels & Eis', members: [{ name: 'Ohne', riotId: null }, ...people('Firn#1234')] }))
    expect(team!.name).toBe('Fels & Eis')
    expect(team!.members).toEqual([{ name: 'Ohne', riotId: null }, { name: 'nick Firn', riotId: 'Firn#1234' }])
  })

  it('@spec IMP-002.S1 IMP-004.S1 a match with its moment, its teams, and the line-ups', () => {
    const { match, team } = readLeaguePages(primeMatchPage({ at: AT, sides: sides(['A1#EUW', 'B1#EUW', 'C1#EUW', 'D1#EUW', 'E1#EUW'], SEVEN.slice(0, 5)) }))
    expect(team).toBeNull()
    expect(match).toMatchObject({ key: '7001', startsAt: AT, bestOf: 3 })
    expect(match!.teams.map(({ key, name, region }) => [key, name, region])).toEqual([['400', 'Steinböcke', 'euw1'], ['501', 'Gletscherwölfe', 'euw1']])
    expect(match!.teams[1].five).toEqual(SEVEN.slice(0, 5))
  })

  it('@spec IMP-004.S3 only one line-up was handed in, or none', () => {
    const [one, none] = [sides(undefined, SEVEN.slice(0, 5)), sides()].map((sides) => readLeaguePages(primeMatchPage({ at: AT, sides })).match!)
    expect(one!.teams.map(({ five }) => five?.length ?? null)).toEqual([null, 5])
    expect(none!.teams.map(({ five, riotIds }) => [five, riotIds.length])).toEqual([[null, 0], [null, 0]])
  })

  it('@spec IMP-006.S1 IMP-006.S2 IMP-006.S3 IMP-006.S5 nothing else of the page is taken', () => {
    const pages = [primeTeamPage({ members: people(...SEVEN) }), primeMatchPage({ at: AT, sides: sides(SEVEN.slice(0, 5), SEVEN.slice(2, 7)) })].map(readLeaguePages)
    const all = JSON.stringify(pages)
    for (const never of [SECRET, 'Signed In', 'My other team', 'Evil', '999', 'http', '<']) expect(all).not.toContain(never)
  })

  it('@spec IMP-007.S1 any other text says nothing', () => {
    for (const text of ['', 'hello', 'Firn#1234, Gams#EUW', '<ul class="content-portrait-grid-l"><li><h3>x</h3></li></ul>', 'https://www.primeleague.gg/de/leagues/teams/501-x', '<'.repeat(50_000)]) {
      expect(readLeaguePages(text)).toMatchObject({ match: null, team: null })
    }
    expect(readLeaguePages('https://www.primeleague.gg/de/x').isLeague).toBe(true)
  })

  it('@spec IMP-007.S2 the list has another form by now: the link to OP.GG still has them, and without it the name stays', () => {
    const changed = primeTeamPage({ members: people('Firn#1234', 'Gams#EUW') }).replace('content-portrait-grid-l">\n', 'new-grid">').replaceAll('mixed content-portrait-grid-l', 'new-grid')
    expect(readLeaguePages(changed).team).toMatchObject({ name: 'Gletscherwölfe', members: [{ riotId: 'Firn#1234' }, { riotId: 'Gams#EUW' }] })
    expect(readLeaguePages(changed.replace('op.gg/multisearch', 'example')).team).toMatchObject({ name: 'Gletscherwölfe', members: [] })
  })

  it('@spec IMP-007.S3 German and English are the same', () => {
    const read = (lang: 'de' | 'en') => [primeTeamPage({ members: people(...SEVEN), lang }), primeMatchPage({ at: AT, sides: sides(SEVEN.slice(0, 5)), lang })].map(readLeaguePages)
    expect(read('en')).toEqual(read('de'))
  })

  it('a match whose opponent is not known yet is no match', () => {
    const page = primeMatchPage({ at: AT, sides: [{ number: 400, name: 'Steinböcke' }, { number: 0, name: '', short: '' }] })
    expect(readLeaguePages(page).match).toBeNull()
  })

  it('a large page is read in no time', () => {
    const filled = primeTeamPage({ members: people(...SEVEN) }).replace('<div id="page-content">', `${'<div class="x"><a href="#">y</a></div>'.repeat(40_000)}<div id="page-content">`)
    const before = performance.now()
    expect(readLeaguePages(filled).team!.members).toHaveLength(7)
    expect(performance.now() - before).toBeLessThan(400)
  })
})
