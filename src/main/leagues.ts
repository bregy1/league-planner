// The calls behind everything that comes from the page of a league: a match, its enemy and who plays. For a pasted page, and for what the
// app itself finds at the Alpine League (leagueLook.ts). spec: IMP-002, IMP-004, IMP-008, IMP-010
import type { Fixture, FixtureLeague, Side } from '../core/fixture'
import {
  answered,
  fixtureOfPage,
  followPage,
  missingIn,
  offersOf,
  ourSide,
  pageIdOf,
  saysOf,
  teamOfPage,
  type Followed,
  type KnownTeam,
  type Members,
  type PageEntry,
  type PageNews,
  type PagePart,
  type PagePreview,
  type PageResult,
} from '../core/leagueMatch'
import type { PageMatch, PageOfTeam } from '../core/leaguePage'
import type { RegionId } from '../core/regions'
import { parseRiotId } from '../core/rules'
import { dayOf, isDay, TEAM_LIMITS, type PlayerInput, type TeamInput } from '../core/team'
import type { Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { Clock } from '../sources/limiter'
import { isOwnShown } from './roster'
import { whileStill } from './service'
import type { TeamLoad } from './teamLoad'
import type { Writers } from './writers'

interface Parts {
  store: Store
  teamLoad: Pick<TeamLoad, 'start' | 'stop'>
  writers?: Pick<Writers, 'enters' | 'others'>
  clock: Clock
  /** Other teams, or other days of matches. */
  arrived(): void
  changed(): void
}

interface Person {
  name: string
  riotId: string
}
type Known = KnownTeam & { stored: StoredTeam }

/** What a page of a match is to become. */
interface Wish {
  league: FixtureLeague
  match: PageMatch
  ours: 0 | 1
  /** The page of the enemy as well. */
  team?: PageOfTeam | null
  /** From the form. Missing: the app found the match by itself. */
  entered?: Omit<PageEntry, 'match' | 'ours' | 'team'>
  /** Only this match is meant. */
  into?: string
}
type Taken = PageResult & { isNew?: boolean }

const toInput = ({ id, kind, name, pages, players }: StoredTeam, region: RegionId | null): TeamInput => ({
  ...{ id, kind, name, ...(pages && { pages }) },
  region: region ?? players.flatMap(({ accounts }) => accounts)[0]?.region ?? 'euw1',
  players: players.map(({ id, name, me, role, substitute, captain, accounts }) => ({ id, name, me, role, substitute, captain, riotIds: me ? [] : accounts.map(({ name, tag }) => `${name}#${tag}`) })),
})
/** The page of a match names nobody otherwise. */
const byRiotId = (riotId: string): Person => ({ name: riotId.split('#')[0]!, riotId })
const newPlayer = ({ name, riotId }: Person): PlayerInput => ({
  ...{ id: null, me: false, role: null, substitute: false, captain: false, riotIds: [riotId] },
  name: name.trim().slice(0, TEAM_LIMITS.name) || byRiotId(riotId).name,
})
const isSame = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b)

export function createLeagues({ store, teamLoad, writers, clock, arrived, changed }: Parts) {
  async function teamsNow(): Promise<{ own: Known | undefined; enemies: Known[] }> {
    const shown = (await store.allAccounts()).filter(isOwnShown)
    const all = (await store.teams.list()).map((stored): Known => ({
      ...{ id: stored.id, name: stored.name, pages: stored.pages ?? {}, stored },
      players: stored.players.map(({ id, me, accounts }) => ({ id, accounts: me ? shown : accounts })),
    }))
    return { own: all.find(({ stored }) => stored.kind === 'own'), enemies: all.filter(({ stored }) => stored.kind === 'enemy') }
  }
  /** The names that the match still has, when its enemy was deleted. */
  const membersOf = (own: Known | undefined, enemy: Known | undefined): Members => ({ us: own?.players ?? [], them: enemy?.players ?? [] })

  /** Adds whoever is missing, and notes what the league calls the team. Nobody is removed. Returns who did not fit. spec: IMP-004.S2, IMP-008.S3 */
  async function extend(team: Known, league: FixtureLeague, key: string | null, people: Person[], region: RegionId | null): Promise<string[]> {
    const missing = new Set(missingIn(team, people.map(({ riotId }) => riotId)))
    const wanted = people.filter(({ riotId }) => missing.has(riotId))
    const added = wanted.slice(0, Math.max(0, TEAM_LIMITS.players - team.players.length))
    const isNamed = key === null || team.pages[league] === key
    if (added.length > 0 || !isNamed) {
      const before = toInput(team.stored, region)
      const pages = { ...team.pages, ...(key !== null && { [league]: key }) }
      await store.teams.save({ ...before, players: [...before.players, ...added.map(newPlayer)], pages }, clock.now(), before)
    }
    return wanted.slice(added.length).map(({ name }) => name)
  }

  async function take({ league, match, ours, team = null, entered, into }: Wish): Promise<Taken> {
    const [mine, theirs] = [match.teams[ours], match.teams[ours === 0 ? 1 : 0]]
    const readable = (riotId: string | null): riotId is string => riotId !== null && parseRiotId(riotId) !== null
    const registered = (team?.members ?? []).flatMap(({ name, riotId }) => (readable(riotId) ? { name, riotId } : []))
    const known = new Set(registered.map(({ riotId }) => riotId.toLowerCase()))
    // Who plays comes first, so that all of them fit.
    const listed = theirs.riotIds.filter(readable)
    const people = [...registered, ...listed.filter((riotId) => !known.has(riotId.toLowerCase())).map(byRiotId)]
    const five = new Set((theirs.five ?? []).map((riotId) => riotId.toLowerCase()))
    people.sort((a, b) => Number(five.has(b.riotId.toLowerCase())) - Number(five.has(a.riotId.toLowerCase())))

    const { own, enemies } = await teamsNow()
    const region = theirs.region ?? team?.region ?? null
    const enemy = teamOfPage(enemies, league, { ...theirs, region, riotIds: people.map(({ riotId }) => riotId) })
    const fixtures = await store.fixtures.list()
    const fixture = fixtureOfPage(fixtures, league, match, enemy?.id ?? null)
    if (into !== undefined && fixture?.id !== into) return { ok: false, reason: 'other' }
    if (fixture && writers?.others()[fixture.id]) return { ok: false, reason: 'written' }
    const pageId = pageIdOf(league, match.key)
    const gone = pageId !== null && (await store.leagues.gone()).has(pageId)
    // spec: IMP-008.S5
    if (!fixture && !entered && gone) return { ok: false, reason: 'gone' }
    const date = entered?.date ?? (match.startsAt === null ? '' : dayOf(match.startsAt))
    if (!fixture && !isDay(date)) return { ok: false, reason: 'date' }
    // Without the enemy a match can only be looked at (MATCH-005.S3).
    if (!enemy && (fixture || people.length === 0)) return { ok: false, reason: fixture ? 'gone' : 'team' }

    const left = (team?.members ?? []).flatMap(({ name, riotId }) => (readable(riotId) ? [] : [name]))
    const at = clock.now()
    await whileStill(teamLoad, async () => {
      if (enemy) left.push(...(await extend(enemy, league, theirs.key, people, region)))
      else {
        const players = people.slice(0, TEAM_LIMITS.players)
        left.push(...people.slice(players.length).map(({ name }) => name))
        const pages = theirs.key === null ? {} : { [league]: theirs.key }
        await store.teams.save({ id: null, kind: 'enemy', name: theirs.name.slice(0, TEAM_LIMITS.name), region: region ?? 'euw1', players: players.map(newPlayer), pages }, at)
      }
      // From the Alpine League nobody comes into our own team by itself. spec: A-470
      if (own) left.push(...(await extend(own, league, mine.key, entered || into !== undefined ? mine.riotIds.filter(readable).map(byRiotId) : [], mine.region)))
    })

    const now = await teamsNow()
    const them = enemy ? now.enemies.find(({ id }) => id === enemy.id) : teamOfPage(now.enemies, league, { ...theirs, region, riotIds: people.map(({ riotId }) => riotId) })
    if (!them) return { ok: false, reason: 'gone' }
    const members = membersOf(now.own, them)
    const says = saysOf(league, match, ours)
    let id = fixture?.id
    if (fixture) {
      const followed = followPage(fixture, says, members)
      const before: Followed = { date: fixture.date, startsAt: fixture.startsAt, lineup: fixture.lineup, page: fixture.page! }
      if (!isSame(before, followed)) {
        const byHand = entered !== undefined || into !== undefined
        if (byHand) writers?.enters(fixture.id)
        await store.fixtures.follow(fixture.id, followed, byHand, at)
      }
    } else {
      const startsAt = entered ? entered.startsAt : match.startsAt
      const { lineup, page } = followPage({ date, lineup: [] }, says, members)
      const values = { teamId: them.id, date, startsAt, league, withDraft: entered?.withDraft ?? true, fearless: entered?.fearless ?? true }
      // The same ID in every app that finds it, so that it is one match. One that was deleted keeps its ID for bringing it back. spec: IMP-008.S9
      id = await store.fixtures.add(values, 'us', at, { ...(pageId !== null && !gone && { id: pageId }), lineup, page: { ...page, ...(!entered && { found: true }) } })
    }
    arrived()
    return { ok: true, id: id!, left, isNew: !fixture }
  }

  async function find(id: string): Promise<{ fixture: Fixture; members: Members; nameOf(id: string): string } | null> {
    const fixture = (await store.fixtures.list()).find((each) => each.id === id)
    if (!fixture) return null
    const { own, enemies } = await teamsNow()
    const enemy = enemies.find((each) => each.id === fixture.team.id)
    const names = new Map([own, enemy].flatMap((team) => team?.stored.players.map(({ id, name }) => [id, name] as const) ?? []))
    return { fixture, members: membersOf(own, enemy), nameOf: (id) => names.get(id) ?? '' }
  }

  async function sideOf(league: FixtureLeague, match: PageMatch, chosen: 0 | 1 | null): Promise<0 | 1 | null> {
    return chosen ?? ourSide((await teamsNow()).own, league, match.teams)
  }

  return {
    /** For the look at the Alpine League. */
    take,
    /** Which of both teams is ours. */
    sideOf,

    /** spec: IMP-002 — `chosen`: what the player answered. */
    async previewMatchPage(match: PageMatch, chosen: 0 | 1 | null): Promise<PagePreview> {
      const { own, enemies } = await teamsNow()
      const ours = chosen ?? ourSide(own, 'prime', match.teams)
      const enemy = ours === null ? undefined : teamOfPage(enemies, 'prime', match.teams[ours === 0 ? 1 : 0])
      const fixture = fixtureOfPage(await store.fixtures.list(), 'prime', match, enemy?.id ?? null)
      return { ours, fixtureId: fixture?.id ?? null, enemy: enemy ? { id: enemy.id, name: enemy.name } : null }
    },

    /** Makes the match, with its enemy when that one is new. spec: IMP-002.S1, IMP-002.S2, IMP-002.S7 */
    async saveMatchPage({ match, ours, team, ...entered }: PageEntry): Promise<PageResult> {
      return take({ league: 'prime', match, ours, team, entered })
    },

    /** The page of a match that is in the app. spec: IMP-002.S4, IMP-004.S6 */
    async followMatchPage(fixtureId: string, match: PageMatch, chosen: 0 | 1 | null): Promise<PageResult> {
      const ours = await sideOf('prime', match, chosen)
      return ours === null ? { ok: false, reason: 'ours' } : take({ league: 'prime', match, ours, into: fixtureId })
    },

    /** Null: the match has no page. */
    async getPageNews(fixtureId: string): Promise<PageNews | null> {
      const found = await find(fixtureId)
      if (!found?.fixture.page) return null
      const { fixture, members, nameOf } = found
      const { page, league, date } = fixture
      const isComing = date >= dayOf(clock.now())
      const { when, us, them } = offersOf(fixture, members)
      const named = (ids: string[] | undefined) => ids?.map(nameOf)
      return {
        ...{ league, bestOf: page!.bestOf, movedFrom: isComing ? (page!.movedFrom ?? null) : null },
        // Without the enemy nothing can be taken over. spec: MATCH-008.S2
        offers: fixture.team.id === null ? {} : { ...(when !== undefined && { when }), ...(us && { us: named(us)! }), ...(them && { them: named(them)! }) },
        missing: isComing && league === 'prime' ? (['us', 'them'] satisfies Side[]).filter((side) => !page![side]) : [],
      }
    },

    /** "Take over" or "Keep". spec: IMP-010.S2, IMP-010.S3 */
    async answerPage(fixtureId: string, part: PagePart, take: boolean): Promise<void> {
      const found = await find(fixtureId)
      if (!found?.fixture.page) return
      writers?.enters(fixtureId)
      await store.fixtures.follow(fixtureId, answered(found.fixture, part, take, found.members), true, clock.now())
      if (take) arrived()
      changed()
    },
  }
}

export type Leagues = ReturnType<typeof createLeagues>
