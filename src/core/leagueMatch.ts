// How a match of ours goes with what its league says about it. As long as it has exactly what the page said last, it follows the page
// by itself. Once it has something else, a person entered that, and both are shown. spec: IMP-002, IMP-004, IMP-008, IMP-010
import { sameTeam, type EntryAccount } from './entry'
import type { Fixture, FixtureLeague, Side } from './fixture'
import type { PageMatch, PageOfTeam, PageTeam } from './leaguePage'
import { ROLES } from './match'
import { daysBetween, dayOf } from './team'
import type { Problem } from './types'

/** What a league calls a team: its number at the Prime League, the end of its address at the Alpine League. */
export type TeamPages = Partial<Record<FixtureLeague, string>>

/** What the page of a match said last, and what became of it. */
export interface FixturePage {
  /** With the league in front, so that no two are the same. Null when the page did not tell. */
  id: string | null
  startsAt: number | null
  bestOf: number | null
  /** The Riot IDs of those who play. Missing: not handed in. */
  us?: string[]
  them?: string[]
  /** What the player did not want to take over. It is not offered again until the page says something new. spec: IMP-010.S3 */
  kept?: { startsAt?: number; us?: string[]; them?: string[] }
  /** When it was to begin before the league moved it. spec: IMP-010.S1 */
  movedFrom?: number
  /** The app made the match from the page by itself. spec: IMP-008.S1 */
  found?: boolean
}

/** What can be taken over from the page. */
export const PAGE_PARTS = ['when', 'us', 'them'] as const
export type PagePart = (typeof PAGE_PARTS)[number]

/** So far apart a match entered by hand and one of a page can be the same. spec: A-464 */
const SAME_MATCH_DAYS = 14

const keyOf = (riotId: string) => riotId.normalize('NFC').toLowerCase()
const isSameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && new Set([...a, ...b]).size === a.length

export const pageIdOf = (league: FixtureLeague, key: string | null) => (key === null ? null : `${league}-${key}`)

// ---- which team is which

/** A team of the app, as far as it is needed to find it on a page. */
export interface KnownTeam {
  id: string
  name: string
  pages: TeamPages
  players: { id: string; accounts: EntryAccount[] }[]
}

const nameKey = (name: string) => name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()

/** By what the league calls it, then by three of the same accounts, then by its name. spec: IMP-001.S2, IMP-008.S3, A-402, A-462 */
export function teamOfPage<T extends KnownTeam>(teams: T[], league: FixtureLeague, { key, name, region, riotIds }: Omit<PageTeam, 'five'>): T | undefined {
  const called = key === null ? undefined : teams.find(({ pages }) => pages[league] === key)
  if (called) return called
  const accounts = riotIds.map((riotId): EntryAccount => {
    const at = riotId.lastIndexOf('#')
    return { region: region ?? 'euw1', name: riotId.slice(0, at), tag: riotId.slice(at + 1) }
  })
  // Two teams of a league can have the same name.
  const open = teams.filter(({ pages }) => key === null || pages[league] === undefined)
  return sameTeam(teams, [{ id: '', accounts }]) ?? open.find((team) => team.name !== '' && nameKey(team.name) === nameKey(name))
}

/** Which of both is ours. Null: nothing says so. spec: IMP-002.S5 */
export function ourSide(own: KnownTeam | undefined, league: FixtureLeague, teams: PageMatch['teams']): 0 | 1 | null {
  if (!own) return null
  const found = teams.flatMap((team, i) => (teamOfPage([own], league, team) ? [i as 0 | 1] : []))
  return found.length === 1 ? found[0]! : null
}

/** Those of the page who are in no account of the team yet. spec: IMP-004.S2, IMP-008.S3 */
export function missingIn(team: Pick<KnownTeam, 'players'>, riotIds: string[]): string[] {
  const known = new Set(team.players.flatMap(({ accounts }) => accounts.map(({ name, tag }) => keyOf(`${name}#${tag}`))))
  return riotIds.filter((riotId) => !known.has(keyOf(riotId)))
}

// ---- which match it is

/** spec: IMP-002.S4, IMP-002.S8, IMP-008.S8 — `teamId`: of the enemy, when it is in the app. */
export function fixtureOfPage(fixtures: Fixture[], league: FixtureLeague, match: Pick<PageMatch, 'key' | 'startsAt'>, teamId: string | null): Fixture | undefined {
  const id = pageIdOf(league, match.key)
  const found = id === null ? undefined : fixtures.find((each) => each.page?.id === id || each.id === id)
  if (found || teamId === null || match.startsAt === null) return found
  const day = dayOf(match.startsAt)
  const away = (each: Fixture) => Math.abs(daysBetween(each.date, day))
  // One that was played on another day is over, and this is the next one.
  const isOver = ({ games }: Fixture) => games.some(({ result, riotGame }) => result !== null || riotGame !== undefined)
  return fixtures
    .filter((each) => each.team.id === teamId && each.league === league && away(each) <= SAME_MATCH_DAYS && (each.page?.id == null || id === null) && (away(each) === 0 || !isOver(each)))
    .sort((a, b) => away(a) - away(b))[0]
}

// ---- what follows the page, and what stays

/** By Riot ID, who of a team it is. */
export type Members = Record<Side, KnownTeam['players']>

/** The players of these Riot IDs. Null when one of them is in no team, so that nobody is left out silently. */
function playersOf(team: KnownTeam['players'], riotIds: string[] | undefined): string[] | null {
  if (!riotIds) return null
  const owners = new Map(team.flatMap(({ id, accounts }) => accounts.map(({ name, tag }) => [keyOf(`${name}#${tag}`), id] as const)))
  const found = riotIds.map((riotId) => owners.get(keyOf(riotId)))
  return found.every((id) => id !== undefined) && new Set(found).size === found.length ? (found as string[]) : null
}
/** Who of this team was chosen for the match. */
const chosenOf = (team: KnownTeam['players'], lineup: string[]) => team.flatMap(({ id }) => (lineup.includes(id) ? id : []))
const withChosen = (lineup: string[], team: KnownTeam['players'], players: string[]) => [...lineup.filter((id) => !team.some((each) => each.id === id)), ...players]

/** What changes in a match through its page. */
export type Followed = Pick<Fixture, 'date' | 'startsAt' | 'lineup'> & { page: FixturePage }

/** What a page says about a match that is seen from our side. */
export type PageSays = Pick<FixturePage, 'id' | 'startsAt' | 'bestOf' | 'us' | 'them'>
export function saysOf(league: FixtureLeague, { key, startsAt, bestOf, teams }: PageMatch, ours: 0 | 1): PageSays {
  const [us, them] = [teams[ours].five, teams[ours === 0 ? 1 : 0].five]
  return { id: pageIdOf(league, key), startsAt, bestOf, ...(us && { us }), ...(them && { them }) }
}

/** The match after a new look at its page. spec: IMP-004.S5, IMP-010 */
export function followPage(fixture: Pick<Fixture, 'date' | 'startsAt' | 'lineup' | 'page'>, says: PageSays, members: Members): Followed {
  const before = fixture.page
  let { date, startsAt, lineup } = fixture
  // What a page does not say any more stays as it was known.
  const page: FixturePage = { ...before, ...says, id: says.id ?? before?.id ?? null, startsAt: says.startsAt ?? before?.startsAt ?? null, bestOf: says.bestOf ?? before?.bestOf ?? null }
  if (page.startsAt !== null && startsAt !== page.startsAt) {
    const day = dayOf(page.startsAt)
    const asSaid = startsAt !== undefined && startsAt === before?.startsAt
    // Nobody entered a time, so the one of the page contradicts nothing. spec: IMP-010.S5
    const isFree = startsAt === undefined && date === day && before?.startsAt == null
    if (asSaid || isFree) {
      if (asSaid) page.movedFrom = startsAt!
      ;[date, startsAt] = [day, page.startsAt]
      if (page.movedFrom === page.startsAt) delete page.movedFrom
    }
  }
  for (const side of ['us', 'them'] as const) {
    const next = playersOf(members[side], page[side])
    if (!next) continue
    const chosen = chosenOf(members[side], lineup)
    if (isSameSet(chosen, next)) continue
    const last = playersOf(members[side], before?.[side])
    if (chosen.length === 0 || (last && isSameSet(chosen, last))) lineup = withChosen(lineup, members[side], next)
  }
  return { date, startsAt, lineup, page }
}

/** What the page says otherwise than the match, where the player decides. spec: IMP-004.S5, IMP-010.S2, IMP-010.S3 */
export interface PageOffers {
  when?: number
  us?: string[]
  them?: string[]
}
export function offersOf({ startsAt, lineup, page }: Pick<Fixture, 'startsAt' | 'lineup' | 'page'>, members: Members): PageOffers {
  const offers: PageOffers = {}
  if (!page) return offers
  if (page.startsAt !== null && startsAt !== page.startsAt && page.kept?.startsAt !== page.startsAt) offers.when = page.startsAt
  for (const side of ['us', 'them'] as const) {
    const players = playersOf(members[side], page[side])
    if (!players || isSameSet(players, chosenOf(members[side], lineup))) continue
    const kept = page.kept?.[side]
    if (!kept || !isSameSet(kept.map(keyOf), page[side]!.map(keyOf))) offers[side] = players
  }
  return offers
}

/** "Take over" or "Keep". spec: IMP-010.S2, IMP-010.S3 */
export function answered(fixture: Pick<Fixture, 'date' | 'startsAt' | 'lineup' | 'page'>, part: PagePart, take: boolean, members: Members): Followed {
  const { date, startsAt, lineup } = fixture
  const page = fixture.page!
  const { movedFrom: _, ...still } = page
  const now: Followed = { date, startsAt, lineup, page }
  const offered = offersOf(fixture, members)
  if (part === 'when') {
    if (offered.when === undefined) return now
    return take ? { ...now, date: dayOf(offered.when), startsAt: offered.when, page: still } : { ...now, page: { ...page, kept: { ...page.kept, startsAt: offered.when } } }
  }
  const players = offered[part]
  if (!players) return now
  return take ? { ...now, lineup: withChosen(lineup, members[part], players) } : { ...now, page: { ...page, kept: { ...page.kept, [part]: page[part]! } } }
}

// ---- when it begins

/** The time of day by the clock of this PC, as "20:00". spec: IMP-003.S3 */
export function clockOf(time: number): string {
  const date = new Date(time)
  return [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':')
}

/** The moment of a day and a time by the clock of this PC. Null without a time, or when it is none. spec: IMP-003.S2 */
export function momentOf(day: string, time: string): number | null {
  const [, hours, minutes] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time) ?? []
  if (hours === undefined) return null
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year!, month! - 1, date, Number(hours), Number(minutes)).getTime()
}

// ---- who of a team plays

/** A whole line-up of a team, and not only somebody who takes the place of a starter. spec: IMP-004, IMP-005 */
export const isWhole = (chosen: number) => chosen >= ROLES.length

// ---- the page of our team at the Alpine League

/** From its address, as it is copied from a browser. Null when it is none. spec: IMP-008.S4 */
export const alpineTeamOf = (text: string): string | null => /^(?:https?:\/\/)?(?:www\.)?alpineleague\.gg\/(?:[a-z]{2}\/)?team\/([\w-]{1,80})\/?(?:[?#]\S*)?$/i.exec(text.trim())?.[1] ?? null
/** To show it, and to open it. */
export const alpineAddress = (team: string) => `https://www.alpineleague.gg/team/${team}`

// ---- what the screens and the app core tell each other about a pasted page

/** What the app knows about a pasted match, before anything is stored. spec: IMP-002 */
export interface PagePreview {
  /** Which of both teams is ours. Null: nothing says so, and the form asks. spec: IMP-002.S5 */
  ours: 0 | 1 | null
  /** It is in the app already. */
  fixtureId: string | null
  /** The other team, when it is in the app. */
  enemy: { id: string; name: string } | null
}

/** A match that is to be made of a page, with what stands in the form. */
export interface PageEntry {
  match: PageMatch
  ours: 0 | 1
  /** The page of the enemy, pasted as well. spec: IMP-002.S7 */
  team: PageOfTeam | null
  date: string
  startsAt: number | null
  withDraft: boolean
  fearless: boolean
}
/**
 * `ours`: nobody knows which team is ours. `team`: the enemy is not in the app, and nobody of it is known. `other`: the page is
 * about another match. `written`: somebody else writes the match right now. `left`: who did not fit into a team.
 */
export type PageResult = { ok: true; id: string; left: string[] } | { ok: false; reason: 'ours' | 'team' | 'date' | 'other' | 'written' | 'gone' }

/** What the league says about a match in the app. */
export interface PageNews {
  league: FixtureLeague
  bestOf: number | null
  /** Before the league moved it. Null once the day of the match is over. spec: IMP-010.S1, A-468 */
  movedFrom: number | null
  /** The players by their names. */
  offers: PageOffers
  /** Whose line-up was not handed in when the page was copied. Empty once the day is over. spec: IMP-004.S3 */
  missing: Side[]
}

/** So long after a look, "Update" asks the league nothing. spec: IMP-009.S6, A-466 */
export const LOOK_AGAIN = 10 * 60_000

/** How the look at the Alpine League is going. spec: IMP-009 */
export interface LeagueStatus {
  /** The end of the address of our team. */
  team: string
  /** When one of us looked at it. Null: nobody yet. */
  lookedAt: number | null
  isLooking: boolean
  /** It does not want to be asked by programs at the moment. spec: IMP-009.S3 */
  off: boolean
  /** What went wrong since the last look that worked. spec: IMP-009.S4 */
  problem: Problem | null
  /** From when on "Update" asks again. spec: IMP-009.S3, IMP-009.S6 */
  nextAt: number
}
