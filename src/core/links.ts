// The pages of a player at other sites. spec: ACC-016
//
// The app never reads them. The forms for League of Graphs, Porofessor and the multi-search of OP.GG are from general
// knowledge and are NOT verified: both sites refuse programs (A-200).
import { REGIONS, type RegionId } from './regions'

export const SITES = ['opgg', 'leagueOfGraphs', 'porofessor'] as const
export type Site = (typeof SITES)[number]

interface RiotId {
  region: RegionId
  name: string
  tag: string
}

/** The sites use the short name of a region in small letters. */
const short = (id: RegionId) => REGIONS.find((region) => region.id === id)!.name.toLowerCase()

const PAGES: Record<Site, string> = {
  opgg: 'https://op.gg/summoners',
  leagueOfGraphs: 'https://www.leagueofgraphs.com/summoner',
  porofessor: 'https://porofessor.gg/live',
}

/** The parts are encoded, never the whole address (ACC-016.S3). */
export const linkOf = (site: Site, { region, name, tag }: RiotId) =>
  `${PAGES[site]}/${short(region)}/${encodeURIComponent(name)}-${encodeURIComponent(tag)}`

/** All three, one per line. spec: ACC-016.S2 */
export const allLinks = (account: RiotId) => SITES.map((site) => linkOf(site, account)).join('\n')

/**
 * The accounts that fit on one page with several players: all of one region, the one most of them are in. spec: ACC-016.S6
 */
export function ofOneRegion<Account extends RiotId>(accounts: Account[]): Account[] {
  const size = (region: RegionId) => accounts.filter((account) => account.region === region).length
  const most = accounts.toSorted((a, b) => size(b.region) - size(a.region))[0]
  return accounts.filter(({ region }) => region === most?.region)
}

/** Null without a player. */
export function multiSearch(accounts: RiotId[]): string | null {
  const found = ofOneRegion(accounts)
  if (found.length === 0) return null
  const ids = found.map(({ name, tag }) => encodeURIComponent(`${name}#${tag}`)).join(',')
  return `https://www.op.gg/multisearch/${short(found[0]!.region)}?summoners=${ids}`
}

/** For each player of the lineup the account with the most games. */
export function lineupAccounts<Account extends { id: string }>(players: { substitute: boolean; linkAccount: string | null; accounts: Account[] }[]): Account[] {
  return players
    .filter(({ substitute }) => !substitute)
    .flatMap(({ linkAccount, accounts }) => accounts.filter(({ id }) => id === linkAccount))
}
