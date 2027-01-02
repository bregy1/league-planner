// What the reality check reads of the stored games, and its last result. spec: REAL
import { and, count, eq, gt, inArray, isNull, sum } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { createHash, randomUUID } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { z } from 'zod'
import { NUMBER_NAMES, PLAY_MODES, playMode, type PlayedGame, type PlayerNumbers, type RealitySums } from '../core/reality'
import type { Champion } from '../core/types'
import { account, mastery, match, matchPlayer, matchRaw, reality } from './schema'

type Db = ReturnType<typeof drizzle>

export interface RealityStore {
  /** All finished games of the own accounts in the sidebar, ticked or not, whatever their mode. spec: REAL-002.S8 */
  games(): Promise<string[]>
  /** How many of them there are, and how many were stored after this moment. */
  countGames(after: number): Promise<{ all: number; fresh: number }>
  /** Unpacks these games. One that cannot be read is left out. spec: REAL-001.S8 */
  read(ids: string[], failed: (error: unknown) => void): Promise<PlayedGame[]>
  /** All mastery points of each own account, where they are known. spec: REAL-011 */
  mastery(): Promise<Record<string, number>>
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
const text = z.string().optional().catch(undefined)
const answer = z.object({
  info: z.object({
    participants: z.array(
      z.object({
        participantId: z.number().int(),
        ...{ puuid: text, riotIdGameName: text, riotIdTagline: text },
        win: yesNo,
        gameEndedInSurrender: yesNo,
        ...{ totalTimeSpentDead: amount, deaths: amount, kills: amount, assists: amount },
        ...{ doubleKills: amount, tripleKills: amount, quadraKills: amount, pentaKills: amount },
        ...{ turretKills: amount, goldEarned: amount, totalMinionsKilled: amount, neutralMinionsKilled: amount },
        ...{ totalDamageDealtToChampions: amount, wardsPlaced: amount, visionWardsBoughtInGame: amount },
        ...{ objectivesStolen: amount, enemyMissingPings: amount, onMyWayPings: amount, getBackPings: amount, assistMePings: amount },
        ...{ spell1Casts: amount, spell2Casts: amount, spell3Casts: amount, spell4Casts: amount },
        ...{ summoner1Casts: amount, summoner2Casts: amount, summoner1Id: amount, summoner2Id: amount },
        challenges: z
          .object({ soloKills: amount, outnumberedKills: amount, survivedSingleDigitHpCount: amount, skillshotsDodged: amount, skillshotsHit: amount })
          .optional()
          .catch(undefined),
      }),
    ),
  }),
})
type Participant = z.infer<typeof answer>['info']['participants'][number]

/** On the Rift and in Arena. */
const FLASH = [4, 2202]
/** Null when one of them is not known. */
const together = (...values: (number | undefined)[]) => values.reduce((all, value) => (all === undefined || value === undefined ? undefined : all + value), 0)

/** A bot is nobody. The name is not kept, only what tells it apart from others. spec: REAL-009 */
function fingerprintOf({ puuid, riotIdGameName: name, riotIdTagline: tag }: Participant): string[] {
  if (!name || puuid === 'BOT') return []
  return [createHash('sha256').update(`${name}#${tag ?? ''}`.toLowerCase()).digest('base64url').slice(0, 8)]
}

/** spec: REAL-002 */
function numbersOf(player: Participant): PlayerNumbers {
  const { totalMinionsKilled: minions, neutralMinionsKilled: monsters, win, gameEndedInSurrender, challenges } = player
  const { spell1Casts: q, spell2Casts: w, spell3Casts: e, spell4Casts: r, summoner1Casts: d, summoner2Casts: f } = player
  const flashes = (id: number | undefined, casts: number | undefined) => (id === undefined ? undefined : FLASH.includes(id) ? casts : 0)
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
    minions: together(minions, monsters),
    ...{ q, w, e, r, d, f },
    casts: together(q, w, e, r),
    flash: together(flashes(player.summoner1Id, d), flashes(player.summoner2Id, f)),
    soloKills: challenges?.soloKills,
    outnumbered: challenges?.outnumberedKills,
    narrow: challenges?.survivedSingleDigitHpCount,
    dodged: challenges?.skillshotsDodged,
    hit: challenges?.skillshotsHit,
    damage: player.totalDamageDealtToChampions,
    wards: player.wardsPlaced,
    controlWards: player.visionWardsBoughtInGame,
    stolen: player.objectivesStolen,
    pings: player.enemyMissingPings,
    onMyWay: player.onMyWayPings,
    getBack: player.getBackPings,
    assistMe: player.assistMePings,
    surrendered: win === undefined || gameEndedInSurrender === undefined ? undefined : Number(gameEndedInSurrender && !win),
  }
}

const played = z.object({ games: z.number(), seconds: z.number() })
const champion = z.object({ id: z.number(), name: z.string() })
const moment = z.object({ match: z.string(), champion, mode: z.enum(PLAY_MODES), startedAt: z.number(), score: z.object({ kills: z.number(), deaths: z.number(), assists: z.number() }) })
const best = moment.extend({ value: z.number() }).optional()
const kept = z.object({
  at: z.number(),
  mastery: z.record(z.string(), z.number()),
  groups: z.array(
    z.object({
      games: z.number(),
      since: z.number(),
      modes: z.partialRecord(z.enum(PLAY_MODES), played),
      hours: z.array(z.number()).length(7 * 24),
      days: z.record(z.string(), played),
      night: z.number(),
      people: z.record(z.string(), z.number()),
      players: z.array(
        z.object({
          account: z.string(),
          numbers: z.array(z.object({ name: z.enum(NUMBER_NAMES), sum: z.number(), most: z.number(), games: z.number() })),
          champions: z.array(played.extend({ champion })),
          best: z.object({ time: best, kills: best, damage: best, minions: best, casts: best, deaths: best, pings: best }),
          pentas: z.array(moment),
        }),
      ),
    }),
  ),
})

function readKept(text: string): RealitySums | null {
  try {
    return kept.parse(JSON.parse(text))
  } catch {
    return null
  }
}

/** `write` tells the other pages that their games are still the same. */
export function createRealityStore(db: Db, write: (change: () => void) => void, championNames: () => (id: number, name: string) => Champion): RealityStore {
  const shown = and(eq(account.own, true), isNull(account.removedAt))
  const ofOwn = db
    .select({ id: matchPlayer.matchId })
    .from(matchPlayer)
    .innerJoin(account, eq(account.id, matchPlayer.accountId))
    .where(shown)
  const counts = and(inArray(match.id, ofOwn), eq(match.outcome, 'finished'))
  let last: { row: string; result: RealitySums | null } | undefined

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
        .select({ id: match.id, riotId: match.riotId, queueId: match.queueId, tournament: match.tournament, startedAt: match.startedAt, seconds: match.seconds, body: matchRaw.body })
        .from(match)
        .innerJoin(matchRaw, eq(matchRaw.matchId, match.id))
        .where(inArray(match.id, ids))
        .all()
      const own = db
        .select({
          ...{ id: matchPlayer.matchId, number: matchPlayer.number, account: account.id, win: matchPlayer.win, place: matchPlayer.place },
          ...{ championId: matchPlayer.championId, championName: matchPlayer.championName },
        })
        .from(matchPlayer)
        .innerJoin(account, eq(account.id, matchPlayer.accountId))
        .where(and(inArray(matchPlayer.matchId, ids), shown))
        .all()
      const named = championNames()
      return rows.flatMap(({ id, riotId, queueId, tournament, startedAt, seconds, body }) => {
        try {
          const { participants } = answer.parse(JSON.parse(gunzipSync(body).toString('utf8'))).info
          const mine = own.filter((row) => row.id === id)
          const players = mine.map(({ number, account: accountId, win, championId, championName }) => {
            const player = participants.find(({ participantId }) => participantId === number)
            if (!player) throw new Error('An own player is missing in a stored game')
            return { ...numbersOf(player), account: accountId, win, champion: named(championId, championName) }
          })
          const people = participants.filter(({ participantId }) => !mine.some(({ number }) => number === participantId)).flatMap(fingerprintOf)
          const mode = playMode({ queueId, tournament, place: mine[0]?.place ?? null })
          return [{ id: riotId, mode, startedAt, seconds, people, players }]
        } catch (error) {
          failed(error)
          return []
        }
      })
    },
    async mastery() {
      const rows = db
        .select({ id: mastery.accountId, points: sum(mastery.points).mapWith(Number) })
        .from(mastery)
        .innerJoin(account, eq(account.id, mastery.accountId))
        .where(shown)
        .groupBy(mastery.accountId)
        .all()
      return Object.fromEntries(rows.map(({ id, points }) => [id, points]))
    },
    async last() {
      const row = db.select({ result: reality.result, found: reality.found }).from(reality).get()
      if (!row) return null
      // It holds thousands of fingerprints, and is asked for with every change of anything.
      if (last?.row !== row.result) {
        // One that cannot be read, or of an older version: as before the first click, and the next one replaces it. spec: REAL-001.S10
        last = { row: row.result, result: readKept(row.result) }
      }
      return last.result && { result: last.result, found: row.found }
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
