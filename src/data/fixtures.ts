// The matches of the own team with their games. spec: MATCH-001 to MATCH-005, MATCH-009 to MATCH-011
import { and, asc, eq, gt, max, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { FIXTURE_LEAGUES, type Fixture, type FixtureGame, type FixtureInput, type Side } from '../core/fixture'
import type { Followed } from '../core/leagueMatch'
import { ROLES } from '../core/match'
import { isDay } from '../core/team'
import { noteGone, readPage } from './leagues'
import type { Renamed } from './renamed'
import { fixture, fixtureGame, liveMatch, sharedEntry, team } from './schema'

type Db = ReturnType<typeof drizzle>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Values = Omit<FixtureInput, 'id'>
/** Of a match that is made from the page of its league. */
export type FromPage = Pick<Fixture, 'lineup' | 'page'> & { id?: string }

export interface FixtureStore {
  /** The newest date first, each with its games in their order. */
  list(): Promise<Fixture[]>
  /** With a first game, in which `first` picks first. Returns the ID. */
  add(values: Values, first: Side, at: number, from?: FromPage): Promise<string>
  change(id: string, values: Values, at: number): Promise<void>
  /**
   * What its league says by now. `byHand`: a person pasted it, or answered. Otherwise the match stays as old as the last change
   * that somebody made, as with what comes from Riot. spec: IMP-010
   */
  follow(id: string, followed: Followed, byHand: boolean, at: number): Promise<void>
  remove(id: string, at: number): Promise<void>
  /** The live match, or null. spec: MATCH-013 */
  live(): Promise<string | null>
  /** Takes the place of the one before. Null: none is live, for nobody. */
  setLive(id: string | null, at: number): Promise<void>
  /** Closes it here, while it stays live for the others. spec: TEAM-008.S5 */
  hideLive(): Promise<void>
  setLineup(id: string, playerIds: string[], at: number): Promise<void>
  /** At the end. */
  addGame(id: string, first: Side, at: number): Promise<void>
  /** The later ones move up. */
  removeGame(id: string, number: number, at: number): Promise<void>
  saveGame(id: string, game: FixtureGame, at: number): Promise<void>
  /** By match. */
  looks(): Promise<Map<string, Look>>
  /**
   * Stores in one step what a look at Riot found. `fill` gets the games as they are at this moment. Nothing happens when
   * the match has another day or another team by now, or is gone. `isWhole`: false when something is missing, so
   * that the match still counts as not looked for.
   */
  finishLook(looked: Pick<Fixture, 'id' | 'date' | 'team'>, found: string[], isWhole: boolean, fill: (games: FixtureGame[]) => FixtureGame[], at: number): Promise<void>
}

/** What is known about the games of a match at Riot. spec: MATCH-010.S4, MATCH-011 */
export interface Look {
  /** Every game that was filled in, also those that were removed since. */
  taken: string[]
  /** Null: not yet for this day and this team. */
  at: number | null
}

/** A part of a row that cannot be read counts as empty, so that one broken row hides nothing else. */
const stored = <T>(schema: z.ZodType<T>, empty: T) => {
  const checked = schema.catch(empty)
  return (text: string): T => {
    try {
      return checked.parse(JSON.parse(text))
    } catch {
      return empty
    }
  }
}
const champion = z.number().int().positive()
const side = z.enum(['us', 'them'])
const readLog = stored(z.array(z.object({ kind: z.enum(['ban', 'pick']), side, champion: champion.nullable() })), [])
const readRoles = stored<FixtureGame['roles']>(z.record(z.coerce.number<string>().pipe(champion), z.enum(ROLES)), {})
export const readIds = stored(z.array(z.string()), [])

export function toGame(row: typeof fixtureGame.$inferSelect): FixtureGame {
  return {
    number: row.number,
    first: side.catch('us').parse(row.first),
    result: z.enum(['won', 'lost']).nullable().catch(null).parse(row.result),
    log: readLog(row.log),
    roles: readRoles(row.roles),
    ...(z.enum(ROLES).safeParse(row.blindLane).success && { blind: row.blindLane! }),
    ...(row.riotGame !== null && { riotGame: row.riotGame }),
  }
}

const withPage = (text: string | null) => {
  const page = readPage(text)
  return page && { page }
}

const emptyGame = { result: null, log: '[]', roles: '{}', blindLane: null, riotGame: null }
/** What the player can enter in a game. */
export const entered = ({ first, result, log, roles, blind }: FixtureGame) => ({
  ...{ first, result, log: JSON.stringify(log), roles: JSON.stringify(roles), blindLane: blind ?? null },
})

/** Without this only the row here would be gone, which means that it was closed here alone. spec: TEAM-008.S5 */
const closeForAll = (tx: Pick<Tx, 'update'>, at: number) => void tx.update(sharedEntry).set({ removedAt: at }).where(eq(sharedEntry.kind, 'live')).run()

/** With its games. spec: MATCH-005.S2 */
export function removeFixture(tx: Tx, id: string, at: number): void {
  // spec: MATCH-013.S7
  if (tx.delete(liveMatch).where(eq(liveMatch.fixtureId, id)).run().changes > 0) closeForAll(tx, at)
  // spec: IMP-008.S5
  const page = readPage(tx.select({ page: fixture.page }).from(fixture).where(eq(fixture.id, id)).get()?.page ?? null)
  if (page?.id) noteGone(tx, page.id, at)
  tx.delete(fixtureGame).where(eq(fixtureGame.fixtureId, id)).run()
  tx.delete(fixture).where(eq(fixture.id, id)).run()
  // spec: TEAM-007.S4
  tx.update(sharedEntry).set({ removedAt: at }).where(and(eq(sharedEntry.kind, 'match'), eq(sharedEntry.key, id))).run()
}

/** `write` runs a change that touches no games of Riot. */
export function createFixtureStore(db: Db, write: (change: () => void) => void, renamed: Renamed): FixtureStore {
  const gameOf = (id: string, number: number) => and(eq(fixtureGame.fixtureId, id), eq(fixtureGame.number, number))
  const newGame = (fixtureId: string, number: number, first: Side, at: number) => ({
    ...{ id: randomUUID(), fixtureId, number, first, updatedAt: at },
    ...emptyGame,
  })
  const teamOf = (teamId: string) => db.select({ name: team.name }).from(team).where(eq(team.id, teamId)).get()
  /** Also for a form that was opened before the team got the ID it has for all. */
  function withTeam<T extends { teamId: string }>(values: T): T & { teamName: string } {
    const teamId = renamed.current(values.teamId, (id) => teamOf(id) !== undefined)
    return { ...values, teamId, teamName: teamOf(teamId)!.name }
  }

  return {
    async list() {
      const rows = db
        .select({ row: fixture, teamName: team.name })
        .from(fixture)
        .leftJoin(team, eq(team.id, fixture.teamId))
        .orderBy(sql`${fixture.date} desc, ${fixture}.rowid desc`)
        .all()
      const games = db.select().from(fixtureGame).orderBy(asc(fixtureGame.number)).all()

      return rows.flatMap(({ row, teamName }) => {
        // Without a day it cannot be placed or shown.
        if (!isDay(row.date)) return []
        const found = games.filter(({ fixtureId }) => fixtureId === row.id).map(toGame)
        return {
          id: row.id,
          team: { id: row.teamId, name: teamName ?? row.teamName },
          date: row.date,
          league: z.enum(FIXTURE_LEAGUES).catch('alpine').parse(row.league),
          withDraft: row.withDraft,
          fearless: row.fearless,
          lineup: readIds(row.lineup),
          ...(row.startsAt && { startsAt: row.startsAt }),
          ...withPage(row.page),
          games: found.length > 0 ? found : [toGame(newGame(row.id, 1, 'us', row.updatedAt))],
        }
      })
    },

    async add(values, first, at, from) {
      const id = from?.id ?? randomUUID()
      write(() =>
        db.transaction((tx) => {
          const page = from?.page && { page: JSON.stringify(from.page) }
          tx.insert(fixture).values({ ...withTeam(values), id, lineup: JSON.stringify(from?.lineup ?? []), ...page, updatedAt: at }).run()
          tx.insert(fixtureGame).values(newGame(id, 1, first, at)).run()
        }),
      )
      return id
    },

    async change(id, typed, at) {
      const values = withTeam(typed)
      // spec: MATCH-011.S4
      const row = db.select().from(fixture).where(eq(fixture.id, id)).get()
      const isSame = row?.date === values.date && row.teamId === values.teamId
      // Who enters another day knows about it. spec: A-468
      const { movedFrom, ...page } = readPage(row?.page ?? null) ?? { id: null }
      const isRead = movedFrom !== undefined && (row!.date !== values.date || (values.startsAt !== undefined && values.startsAt !== row!.startsAt))
      // 0 says that it was taken out, so that nobody gives it back. Where none was known there is none to take out. spec: IMP-003.S2
      const change = { ...values, ...(values.startsAt === null && { startsAt: row?.startsAt == null ? null : 0 }), updatedAt: at, ...(!isSame && { lookedAt: null }), ...(isRead && { page: JSON.stringify(page) }) }
      write(() => db.update(fixture).set(change).where(eq(fixture.id, id)).run())
    },

    async follow(id, { date, startsAt, lineup, page }, byHand, at) {
      const row = db.select({ date: fixture.date }).from(fixture).where(eq(fixture.id, id)).get()
      if (!row) return
      const values = { date, ...(startsAt !== undefined && { startsAt }), lineup: JSON.stringify(lineup), page: JSON.stringify(page) }
      // spec: MATCH-011.S4
      const change = { ...values, ...(byHand && { updatedAt: at }), ...(row.date !== date && { lookedAt: null }) }
      write(() => db.update(fixture).set(change).where(eq(fixture.id, id)).run())
    },

    async live() {
      return db.select({ id: liveMatch.fixtureId }).from(liveMatch).get()?.id ?? null
    },

    async setLive(id, at) {
      write(() => {
        if (id === null) {
          db.delete(liveMatch).run()
          return closeForAll(db, at)
        }
        const values = { fixtureId: id, updatedAt: at }
        db.insert(liveMatch).values({ id: 'live', ...values }).onConflictDoUpdate({ target: liveMatch.id, set: values }).run()
      })
    },

    async hideLive() {
      write(() => void db.delete(liveMatch).run())
    },

    async remove(id, at) {
      write(() => db.transaction((tx) => removeFixture(tx, id, at)))
    },

    async setLineup(id, playerIds, at) {
      write(() => db.update(fixture).set({ lineup: JSON.stringify(playerIds), updatedAt: at }).where(eq(fixture.id, id)).run())
    },

    async addGame(id, first, at) {
      write(() =>
        db.transaction((tx) => {
          const last = tx.select({ number: max(fixtureGame.number) }).from(fixtureGame).where(eq(fixtureGame.fixtureId, id)).get()
          tx.insert(fixtureGame).values(newGame(id, (last?.number ?? 0) + 1, first, at)).run()
        }),
      )
    },

    async removeGame(id, number, at) {
      write(() =>
        db.transaction((tx) => {
          tx.delete(fixtureGame).where(gameOf(id, number)).run()
          // Without a later game nothing else would say that the match was changed. spec: TEAM-007.S2
          tx.update(fixture).set({ updatedAt: at }).where(eq(fixture.id, id)).run()
          const later = and(eq(fixtureGame.fixtureId, id), gt(fixtureGame.number, number))
          // One after the other from the front, so that no number is there twice on the way.
          for (const row of tx.select().from(fixtureGame).where(later).orderBy(asc(fixtureGame.number)).all()) {
            tx.update(fixtureGame).set({ number: row.number - 1, updatedAt: at }).where(eq(fixtureGame.id, row.id)).run()
          }
        }),
      )
    },

    async saveGame(id, game, at) {
      const { number } = game
      const values = { ...entered(game), updatedAt: at }
      // Also a game that was only there because its row could not be found.
      const target = [fixtureGame.fixtureId, fixtureGame.number]
      write(() =>
        db.insert(fixtureGame)
          .values({ id: randomUUID(), fixtureId: id, number, ...values })
          .onConflictDoUpdate({ target, set: values })
          .run(),
      )
    },

    async looks() {
      const rows = db.select({ id: fixture.id, taken: fixture.riotGames, at: fixture.lookedAt }).from(fixture).all()
      return new Map(rows.map(({ id, taken, at }) => [id, { taken: readIds(taken), at }]))
    },

    async finishLook({ id, date, team: { id: teamId } }, found, isWhole, fill, at) {
      write(() =>
        db.transaction((tx) => {
          const same = and(eq(fixture.id, id), eq(fixture.date, date), eq(fixture.teamId, teamId ?? ''))
          const row = tx.select({ taken: fixture.riotGames, updatedAt: fixture.updatedAt }).from(fixture).where(same).get()
          if (!row) return
          const games = tx.select().from(fixtureGame).where(eq(fixtureGame.fixtureId, id)).orderBy(asc(fixtureGame.number)).all()
          const before = games.map(toGame)
          // What comes from Riot is no change by hand, so the match stays as old as the last one of those. spec: TEAM-007.S11
          const updatedAt = Math.max(row.updatedAt, ...games.map((game) => game.updatedAt))
          for (const game of fill(before)) {
            if (before.includes(game)) continue
            const values = { ...entered(game), riotGame: game.riotGame ?? null, updatedAt }
            const target = [fixtureGame.fixtureId, fixtureGame.number]
            tx.insert(fixtureGame).values({ id: randomUUID(), fixtureId: id, number: game.number, ...values }).onConflictDoUpdate({ target, set: values }).run()
          }
          const taken = readIds(row.taken)
          const news = [...new Set(found)].filter((game) => !taken.includes(game))
          tx.update(fixture)
            .set({ riotGames: JSON.stringify([...taken, ...news]), ...(isWhole && { lookedAt: at }) })
            .where(eq(fixture.id, id))
            .run()
        }),
      )
    },
  }
}
