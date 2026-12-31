// What the reality check reads of the stored games, and its last result. spec: REAL
import { and, count, eq, gt, inArray, isNull } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { z } from 'zod'
import { COUNTED_QUEUES } from '../core/match'
import { REALITY_NAMES, type PlayedGame, type PlayerNumbers, type RealitySums } from '../core/reality'
import { account, match, matchPlayer, matchRaw, reality } from './schema'

type Db = ReturnType<typeof drizzle>

export interface RealityStore {
  /** The finished ranked games of the own accounts in the sidebar, ticked or not. */
  games(): Promise<string[]>
  /** How many of them there are, and how many were stored after this moment. */
  countGames(after: number): Promise<{ all: number; fresh: number }>
  /** Unpacks these games. One that cannot be read is left out. spec: REAL-001.S8 */
  read(ids: string[], failed: (error: unknown) => void): Promise<PlayedGame[]>
  last(): Promise<KeptResult | null>
  /** In place of the last one. */
  save(result: KeptResult): Promise<void>
}

export interface KeptResult {
  result: RealitySums
  /** How many games there were to read, also those that could not be read. */
  found: number
}

/** Missing or strange counts as not sent. spec: REAL-002.S4 */
const amount = z.number().nonnegative().optional().catch(undefined)
const yesNo = z.boolean().optional().catch(undefined)
const answer = z.object({
  info: z.object({
    participants: z.array(
      z.object({
        participantId: z.number().int(),
        win: yesNo,
        gameEndedInSurrender: yesNo,
        ...{ totalTimeSpentDead: amount, deaths: amount, kills: amount, assists: amount },
        ...{ doubleKills: amount, tripleKills: amount, quadraKills: amount, pentaKills: amount },
        ...{ turretKills: amount, goldEarned: amount, totalMinionsKilled: amount, neutralMinionsKilled: amount },
        ...{ totalDamageDealtToChampions: amount, wardsPlaced: amount, visionWardsBoughtInGame: amount },
        ...{ objectivesStolen: amount, enemyMissingPings: amount },
      }),
    ),
  }),
})
type Participant = z.infer<typeof answer>['info']['participants'][number]

/** spec: REAL-002 */
function numbersOf(player: Participant): PlayerNumbers {
  const { totalMinionsKilled: minions, neutralMinionsKilled: monsters, win, gameEndedInSurrender } = player
  return {
    dead: player.totalTimeSpentDead,
    deaths: player.deaths,
    kills: player.kills,
    assists: player.assists,
    doubles: player.doubleKills,
    triples: player.tripleKills,
    quadras: player.quadraKills,
    pentas: player.pentaKills,
    turrets: player.turretKills,
    gold: player.goldEarned,
    minions: minions === undefined || monsters === undefined ? undefined : minions + monsters,
    damage: player.totalDamageDealtToChampions,
    wards: player.wardsPlaced,
    controlWards: player.visionWardsBoughtInGame,
    stolen: player.objectivesStolen,
    pings: player.enemyMissingPings,
    surrendered: win === undefined || gameEndedInSurrender === undefined ? undefined : Number(gameEndedInSurrender && !win),
  }
}

const total = z.object({ sum: z.number(), most: z.number() })
const kept = z.object({
  at: z.number(),
  groups: z.array(
    z.object({
      games: z.number(),
      since: z.number(),
      time: total,
      players: z.array(z.object({ account: z.string(), numbers: z.array(total.extend({ name: z.enum(REALITY_NAMES), games: z.number() })) })),
    }),
  ),
})

/** `write` tells the other pages that their games are still the same. */
export function createRealityStore(db: Db, write: (change: () => void) => void): RealityStore {
  const shown = and(eq(account.own, true), isNull(account.removedAt))
  const played = db
    .select({ id: matchPlayer.matchId })
    .from(matchPlayer)
    .innerJoin(account, eq(account.id, matchPlayer.accountId))
    .where(shown)
  const counts = and(
    inArray(match.id, played),
    inArray(match.queueId, Object.keys(COUNTED_QUEUES).map(Number)),
    eq(match.outcome, 'finished'),
  )

  return {
    async games() {
      return db.select({ id: match.id }).from(match).where(counts).all().map(({ id }) => id)
    },
    async countGames(after) {
      const number = (condition: typeof counts) => db.select({ n: count() }).from(match).where(condition).get()?.n ?? 0
      return { all: number(counts), fresh: number(and(counts, gt(match.updatedAt, after))) }
    },
    async read(ids, failed) {
      const rows = db
        .select({ id: match.id, startedAt: match.startedAt, seconds: match.seconds, body: matchRaw.body })
        .from(match)
        .innerJoin(matchRaw, eq(matchRaw.matchId, match.id))
        .where(inArray(match.id, ids))
        .all()
      const own = db
        .select({ id: matchPlayer.matchId, number: matchPlayer.number, account: account.id })
        .from(matchPlayer)
        .innerJoin(account, eq(account.id, matchPlayer.accountId))
        .where(and(inArray(matchPlayer.matchId, ids), shown))
        .all()
      return rows.flatMap(({ id, startedAt, seconds, body }) => {
        try {
          const { participants } = answer.parse(JSON.parse(gunzipSync(body).toString('utf8'))).info
          const players = own.filter((row) => row.id === id).map(({ number, account: accountId }) => {
            const player = participants.find(({ participantId }) => participantId === number)
            if (!player) throw new Error('An own player is missing in a stored game')
            return { account: accountId, ...numbersOf(player) }
          })
          return [{ startedAt, seconds, players }]
        } catch (error) {
          failed(error)
          return []
        }
      })
    },
    async last() {
      const row = db.select({ result: reality.result, found: reality.found }).from(reality).get()
      if (!row) return null
      try {
        return { result: kept.parse(JSON.parse(row.result)), found: row.found }
      } catch {
        // Then it is as before the first click, and the next one replaces it.
        return null
      }
    },
    async save({ result, found }) {
      write(() =>
        db.transaction((tx) => {
          tx.delete(reality).run()
          tx.insert(reality).values({ id: randomUUID(), result: JSON.stringify(result), found, updatedAt: result.at }).run()
        }),
      )
    },
  }
}
