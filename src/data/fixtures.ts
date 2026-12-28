// The matches of the own team with their games. spec: MATCH-001 to MATCH-005
import { and, asc, eq, gt, max, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { QUESTIONS } from '../core/draft'
import { FIXTURE_LEAGUES, type Fixture, type FixtureGame, type FixtureInput, type Side } from '../core/fixture'
import { ROLES } from '../core/match'
import { isDay } from '../core/team'
import { fixture, fixtureGame, team } from './schema'

type Db = ReturnType<typeof drizzle>
type Values = Omit<FixtureInput, 'id'>

export interface FixtureStore {
  /** The newest date first, each with its games in their order. */
  list(): Promise<Fixture[]>
  /** With a first game, in which `first` picks first. Returns the ID. */
  add(values: Values, first: Side, at: number): Promise<string>
  change(id: string, values: Values, at: number): Promise<void>
  remove(id: string): Promise<void>
  setLineup(id: string, playerIds: string[], at: number): Promise<void>
  /** At the end. */
  addGame(id: string, first: Side, at: number): Promise<void>
  /** The later ones move up. */
  removeGame(id: string, number: number, at: number): Promise<void>
  saveGame(id: string, game: FixtureGame, at: number): Promise<void>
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
const readNotes = stored<FixtureGame['notes']>(z.partialRecord(z.enum(QUESTIONS), z.string()), {})
const readLineup = stored(z.array(z.string()), [])

function toGame(row: typeof fixtureGame.$inferSelect): FixtureGame {
  return {
    number: row.number,
    first: side.catch('us').parse(row.first),
    result: z.enum(['won', 'lost']).nullable().catch(null).parse(row.result),
    log: readLog(row.log),
    roles: readRoles(row.roles),
    notes: readNotes(row.notes),
  }
}

const emptyGame = { result: null, log: '[]', roles: '{}', notes: '{}' }

/** `write` runs a change that touches no games of Riot. */
export function createFixtureStore(db: Db, write: (change: () => void) => void): FixtureStore {
  const gameOf = (id: string, number: number) => and(eq(fixtureGame.fixtureId, id), eq(fixtureGame.number, number))
  const newGame = (fixtureId: string, number: number, first: Side, at: number) => ({
    ...{ id: randomUUID(), fixtureId, number, first, updatedAt: at },
    ...emptyGame,
  })
  const nameOf = (teamId: string) => db.select({ name: team.name }).from(team).where(eq(team.id, teamId)).get()!.name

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
          lineup: readLineup(row.lineup),
          games: found.length > 0 ? found : [toGame(newGame(row.id, 1, 'us', row.updatedAt))],
        }
      })
    },

    async add(values, first, at) {
      const id = randomUUID()
      write(() =>
        db.transaction((tx) => {
          tx.insert(fixture).values({ ...values, id, teamName: nameOf(values.teamId), lineup: '[]', updatedAt: at }).run()
          tx.insert(fixtureGame).values(newGame(id, 1, first, at)).run()
        }),
      )
      return id
    },

    async change(id, values, at) {
      write(() => db.update(fixture).set({ ...values, teamName: nameOf(values.teamId), updatedAt: at }).where(eq(fixture.id, id)).run())
    },

    async remove(id) {
      write(() =>
        db.transaction((tx) => {
          tx.delete(fixtureGame).where(eq(fixtureGame.fixtureId, id)).run()
          tx.delete(fixture).where(eq(fixture.id, id)).run()
        }),
      )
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
          const later = and(eq(fixtureGame.fixtureId, id), gt(fixtureGame.number, number))
          // One after the other from the front, so that no number is there twice on the way.
          for (const row of tx.select().from(fixtureGame).where(later).orderBy(asc(fixtureGame.number)).all()) {
            tx.update(fixtureGame).set({ number: row.number - 1, updatedAt: at }).where(eq(fixtureGame.id, row.id)).run()
          }
        }),
      )
    },

    async saveGame(id, { number, first, result, log, roles, notes }, at) {
      const values = { first, result, log: JSON.stringify(log), roles: JSON.stringify(roles), notes: JSON.stringify(notes), updatedAt: at }
      // Also a game that was only there because its row could not be found.
      const target = [fixtureGame.fixtureId, fixtureGame.number]
      write(() =>
        db.insert(fixtureGame)
          .values({ id: randomUUID(), fixtureId: id, number, ...values })
          .onConflictDoUpdate({ target, set: values })
          .run(),
      )
    },
  }
}
