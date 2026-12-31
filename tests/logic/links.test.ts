import { describe, expect, test } from 'vitest'
import { allLinks, lineupAccounts, linkOf, multiSearch, ofOneRegion, SITES } from '../../src/core/links'
import { REGIONS, type RegionId } from '../../src/core/regions'

const player = (name: string, region: RegionId = 'euw1', tag = 'EUW') => ({ name, tag, region })

describe('the pages of a player at other sites', () => {
  test('@spec ACC-016.S1 the address of each site is built from the region and the Riot ID', () => {
    expect(SITES.map((site) => linkOf(site, player('Birke', 'na1', 'NA1')))).toEqual([
      'https://op.gg/summoners/na/Birke-NA1',
      'https://www.leagueofgraphs.com/summoner/na/Birke-NA1',
      'https://porofessor.gg/live/na/Birke-NA1',
    ])
    // Every region has a short name of small letters.
    for (const { id } of REGIONS) expect(linkOf('opgg', player('Birke', id))).toMatch(/^https:\/\/op\.gg\/summoners\/(euw|eune|na|kr|tr|ru|br|lan|las|oce|jp|sg|tw|vn|me)\//)
  })

  test('@spec ACC-016.S2 all three addresses, one per line', () => {
    expect(allLinks(player('Birke')).split('\n')).toEqual(SITES.map((site) => linkOf(site, player('Birke'))))
  })

  test('@spec ACC-016.S3 spaces, accents and signs stay part of the name', () => {
    const address = linkOf('opgg', player('Grüne Föhre/?#%', 'euw1', 'ß 1'))
    expect(address).toBe('https://op.gg/summoners/euw/Gr%C3%BCne%20F%C3%B6hre%2F%3F%23%25-%C3%9F%201')
    expect(decodeURIComponent(new URL(address).pathname)).toBe('/summoners/euw/Grüne Föhre/?#%-ß 1')
  })

  test('@spec ACC-016.S6 one page with the account with the most games of each player of the lineup, of one region', () => {
    const account = (id: string, region: RegionId = 'euw1') => ({ id, ...player(id, region) })
    const players = [
      { substitute: false, linkAccount: 'Föhre 2', accounts: [account('Föhre 1'), account('Föhre 2')] },
      { substitute: false, linkAccount: 'Ulme', accounts: [account('Ulme', 'eun1')] },
      { substitute: false, linkAccount: null, accounts: [] },
      { substitute: false, linkAccount: 'Erle', accounts: [account('Erle')] },
      { substitute: true, linkAccount: 'Ahorn', accounts: [account('Ahorn')] },
    ]
    const lineup = lineupAccounts(players)
    expect(lineup.map(({ id }) => id)).toEqual(['Föhre 2', 'Ulme', 'Erle'])
    expect(ofOneRegion(lineup).map(({ id }) => id)).toEqual(['Föhre 2', 'Erle'])
    expect(multiSearch(lineup)).toBe('https://www.op.gg/multisearch/euw?summoners=F%C3%B6hre%202%23EUW,Erle%23EUW')
    expect(multiSearch([])).toBeNull()
  })
})
