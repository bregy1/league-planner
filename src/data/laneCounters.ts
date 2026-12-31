// The leads at 15 minutes: what metabot.gg says about pairs, and minions and experience of the own games. spec: CNTR-019
import { and, eq, inArray, isNotNull, ne, or } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { alias } from 'drizzle-orm/sqlite-core'
import { randomUUID } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import type { StoredLead } from '../core/laneCounters'
import { at15, type Course, type Role } from '../core/match'
import { lanePair, lanePairLoad, matchCourse, matchPlayer } from './schema'

type Db = ReturnType<typeof drizzle>

/** Which page was asked for, and when. `role`: the one the page is about, or the one asked for as long as nobody knows it. */
export type LaneLoad = Omit<typeof lanePairLoad.$inferSelect, 'id' | 'updatedAt'>

export interface LaneStore {
  loads(): Promise<LaneLoad[]>
  /** The pairs with this champion in this role, of its own page and of the pages of others. */
  pairsWith(championId: number, role: Role): Promise<StoredLead[]>
  /** The games of all pairs on the page of a champion together. */
  gamesOf(championId: number): Promise<number>
  /** In place of what is stored about this champion. Without `pairs` those stay. */
  save(load: LaneLoad, pairs: StoredLead[] | null, at: number): Promise<void>
  /** How far the player of each of these games was ahead of the lane opponent on `opponentId`. Without a course a game is missing. */
  ownLeads(ids: string[], opponentId: number): Promise<Map<string, { cs: number; xp: number }>>
}

/** `write` runs a change that touches no games of Riot. */
export function createLaneStore(db: Db, write: (change: () => void) => void): LaneStore {
  return {
    async loads() {
      const { championId, role, askedAt, loadedAt, patch, elo, page, missing } = lanePairLoad
      return db.select({ championId, role, askedAt, loadedAt, patch, elo, page, missing }).from(lanePairLoad).all()
    },

    async pairsWith(championId, role) {
      const either = or(eq(lanePair.championId, championId), eq(lanePair.opponentId, championId))
      const { championId: champion, opponentId, games, gold, cs, xp } = lanePair
      return db.select({ championId: champion, opponentId, games, gold, cs, xp }).from(lanePair).where(and(eq(lanePair.role, role), either)).all()
    },

    async gamesOf(championId) {
      const rows = db.select({ games: lanePair.games }).from(lanePair).where(eq(lanePair.championId, championId)).all()
      return rows.reduce((sum, { games }) => sum + games, 0)
    },

    async save(load, pairs, at) {
      write(() =>
        db.transaction((tx) => {
          // The source has one page for each champion, so there is one row for it, whatever the role.
          tx.delete(lanePairLoad).where(eq(lanePairLoad.championId, load.championId)).run()
          tx.insert(lanePairLoad).values({ ...load, id: randomUUID(), updatedAt: at }).run()
          if (!pairs) return
          tx.delete(lanePair).where(eq(lanePair.championId, load.championId)).run()
          for (const pair of pairs) tx.insert(lanePair).values({ ...pair, role: load.role, id: randomUUID(), updatedAt: at }).run()
        }),
      )
    },

    async ownLeads(ids, opponentId) {
      const other = alias(matchPlayer, 'other')
      const found = new Map<string, { cs: number; xp: number }>()
      if (ids.length === 0) return found
      const rows = db
        .select({ id: matchPlayer.id, number: matchPlayer.number, opponent: other.number, body: matchCourse.body })
        .from(matchPlayer)
        .innerJoin(other, and(eq(other.matchId, matchPlayer.matchId), ne(other.side, matchPlayer.side), eq(other.role, matchPlayer.role), eq(other.championId, opponentId)))
        .innerJoin(matchCourse, eq(matchCourse.matchId, matchPlayer.matchId))
        .where(and(inArray(matchPlayer.id, ids), isNotNull(matchCourse.body)))
        .all()
      for (const { id, number, opponent, body } of rows) {
        const minute = at15(JSON.parse(gunzipSync(body!).toString('utf8')) as Course)
        const [mine, theirs] = [minute.get(number), minute.get(opponent)]
        if (mine && theirs) found.set(id, { cs: mine.cs - theirs.cs, xp: mine.xp - theirs.xp })
      }
      return found
    },
  }
}
