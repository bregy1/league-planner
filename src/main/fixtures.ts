// The calls behind SCR-matches, and every change on SCR-match. spec: MATCH-001 to MATCH-005, MATCH-007, DRAFT-009, SCOUT-020.S3
import {
  cleanGame,
  fixtureProblem,
  goneBefore,
  isSaneGame,
  togetherOf,
  withFilled,
  withGame,
  type Fixture,
  type FixtureGame,
  type FixtureInput,
  type FixturesPage,
  type SaveFixtureResult,
} from '../core/fixture'
import { clockOf, momentOf } from '../core/leagueMatch'
import { dayOf, isArchived } from '../core/team'
import type { Champion } from '../core/types'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import { logStep } from './log'
import { enemiesInOrder } from './roster'
import type { TeamLoad } from './teamLoad'
import type { Writers } from './writers'

interface Parts {
  store: Store
  /** Another day of a match can mean that a team is to be loaded again. */
  teamLoad: Pick<TeamLoad, 'start'>
  /** Who writes which match, when several could. spec: TEAM-008 */
  writers?: Pick<Writers, 'enters' | 'isMine' | 'others'>
  clock: Clock
  changed(): void
}

export function createFixtures({ store, teamLoad, writers, clock, changed }: Parts) {
  async function find(id: string): Promise<Fixture> {
    const found = (await store.fixtures.list()).find((each) => each.id === id)
    if (!found) throw new Error('Unknown match')
    return found
  }

  /** The days of the matches decide which teams are loaded, and in which order. */
  function matchDaysChanged(): void {
    teamLoad.start()
    changed()
  }

  return {
    /** spec: MATCH-006, MATCH-007 */
    async getFixtures(): Promise<FixturesPage> {
      const fixtures = await store.fixtures.list()
      const teams = await store.teams.list()
      const today = dayOf(clock.now())
      const own = teams.find(({ kind }) => kind === 'own')
      const enemies = enemiesInOrder(teams, today)
      const archived = (team: (typeof enemies)[number]) => Number(isArchived(team.match?.date ?? null, today))
      const names = new Map((await store.champions()).map((champion) => [champion.id, champion]))
      const named = (id: number): Champion => names.get(id) ?? { id, name: `#${id}` }
      const drafted = new Set(fixtures.flatMap(({ games }) => games.flatMap(({ log }) => log.flatMap(({ champion }) => champion ?? []))))
      const together = togetherOf(fixtures)
      const opened = await store.leagues.opened()
      return {
        fixtures,
        own: own ? { id: own.id, name: own.name } : null,
        teams: enemies.toSorted((a, b) => archived(a) - archived(b)).map(({ id, name }) => ({ id, name })),
        champions: [...drafted].map(named).sort((a, b) => a.name.localeCompare(b.name)),
        writtenBy: writers?.others() ?? {},
        fresh: fixtures.filter(({ id, page, date }) => page?.found && date >= today && !opened.has(id)).map(({ id }) => id),
        together: { ...together, picked: together.picked.map((each) => ({ ...each, champion: named(each.champion) })) },
      }
    },

    /** A match is open on the page. spec: IMP-008.S10 */
    async noteOpened(id: string): Promise<void> {
      if ((await store.fixtures.list()).some((each) => each.id === id && each.page?.found)) await store.leagues.noteOpened(id, clock.now())
    },

    /** spec: MATCH-001, MATCH-004 */
    async saveFixture(input: FixtureInput): Promise<SaveFixtureResult> {
      const enemies = (await store.teams.list()).filter(({ kind }) => kind === 'enemy')
      const fixtures = await store.fixtures.list()
      const problem = fixtureProblem(input, { teams: new Set(enemies.map(({ id }) => id)), fixtures: new Set(fixtures.map(({ id }) => id)) })
      if (problem) return { ok: false, reason: problem }
      const { id: known, teamId, date, league, withDraft, fearless } = input
      // spec: IMP-003.S4
      const before = fixtures.find((each) => each.id === known)
      const moved = before?.startsAt !== undefined && before.date !== date ? momentOf(date, clockOf(before.startsAt)) : undefined
      const startsAt = input.startsAt !== undefined ? input.startsAt : moved
      const values = { teamId, date, league, withDraft, fearless, ...(startsAt !== undefined && { startsAt }) }
      let id = known
      if (id !== null) writers?.enters(id)
      if (id === null) id = await store.fixtures.add(values, 'us', clock.now())
      else await store.fixtures.change(id, values, clock.now())
      matchDaysChanged()
      return { ok: true, id }
    },

    /** spec: MATCH-013 */
    async getLive(): Promise<Fixture | null> {
      const id = await store.fixtures.live()
      return id === null ? null : ((await store.fixtures.list()).find((each) => each.id === id) ?? null)
    },

    /**
     * Null closes it: for all when it was set live here or is written here, and otherwise only here. One that was deleted in the
     * meantime changes nothing. spec: MATCH-013.S2, MATCH-013.S4, TEAM-008.S5
     */
    async setLive(id: string | null): Promise<void> {
      if (id !== null && !(await store.fixtures.list()).some((each) => each.id === id)) return
      const live = id === null ? await store.fixtures.live() : null
      if (live !== null && !store.entries.isLiveMine() && !writers?.isMine(live)) await store.fixtures.hideLive()
      else await store.fixtures.setLive(id, clock.now())
      logStep('live', id === null ? 'closed' : 'set')
      changed()
    },

    /** spec: MATCH-005.S2 */
    async removeFixture(id: string): Promise<void> {
      writers?.enters(id)
      if ((await store.fixtures.live()) === id) logStep('live', 'closed')
      await store.fixtures.remove(id, clock.now())
      matchDaysChanged()
    },

    async setFixtureLineup(id: string, playerIds: string[]): Promise<void> {
      writers?.enters(id)
      await store.fixtures.setLineup(id, [...new Set(playerIds)], clock.now())
      // Who plays decides whose champions are asked for. spec: SYN-014.S3
      matchDaysChanged()
    },

    /** spec: MATCH-002.S1 */
    async addGame(fixtureId: string): Promise<void> {
      const { games } = await find(fixtureId)
      writers?.enters(fixtureId)
      await store.fixtures.addGame(fixtureId, withGame(games).at(-1)!.first, clock.now())
      changed()
    },

    /** spec: MATCH-002.S2 */
    async removeGame(fixtureId: string, number: number): Promise<void> {
      const { games } = await find(fixtureId)
      if (games.length < 2 || !games.some((game) => game.number === number)) return
      writers?.enters(fixtureId)
      await store.fixtures.removeGame(fixtureId, number, clock.now())
      changed()
    },

    /** spec: MATCH-003, MATCH-005.S1, DRAFT-009, DRAFT-017 */
    async saveGame(fixtureId: string, game: FixtureGame): Promise<void> {
      const fixture = await find(fixtureId)
      const stored = fixture.games.find(({ number }) => number === game.number)
      if (!stored) throw new Error('Unknown game')
      if (!isSaneGame(game, goneBefore(fixture, game.number), stored)) throw new Error('Impossible game')
      writers?.enters(fixtureId)
      await store.fixtures.saveGame(fixtureId, cleanGame(withFilled(game, stored)), clock.now())
      changed()
    },
  }
}

export type FixtureService = ReturnType<typeof createFixtures>
