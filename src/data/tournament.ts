// The stored tournament games of a team, read for the part "tournament" of SCR-facts. spec: SCOUT-054
import { and, desc, eq, inArray, notInArray, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { gunzipSync } from 'node:zlib'
import { z } from 'zod'
import { COUNTED_QUEUES } from '../core/match'
import { TOGETHER, type PlayerOfSide, type Seat, type SideOfGame, type TournamentGame } from '../core/tournament'
import { counted } from './counted'
import { match, matchCourse, matchPlayer, matchRaw } from './schema'

type Db = ReturnType<typeof drizzle>

type Player = PlayerOfSide & Seat
export type StoredGame = TournamentGame<Player>

export interface TournamentStore {
  /** `players`: for each player of a team the IDs of all accounts. The newest game first. spec: SCOUT-054.S2 */
  games(players: string[][], failed: (error: unknown) => void): Promise<StoredGame[]>
  /** Everybody in these games, by Riot's name of the game. One that is not stored is not there. spec: MATCH-014 */
  seats(riotIds: string[]): Promise<Map<string, (Seat & { side: number })[]>>
}

const RANKED = Object.keys(COUNTED_QUEUES).map(Number)
const BLUE = 100
const SIDES = [BLUE, 200]

/** Missing or strange counts as not sent. */
const amount = z.number().nonnegative().optional().catch(undefined)
const objective = z.object({ kills: z.number().nonnegative(), first: z.boolean() })
const answer = z.object({
  info: z.object({
    participants: z.array(
      z.object({
        participantId: z.number().int(),
        ...{ totalDamageDealtToChampions: amount, damageDealtToTurrets: amount },
        challenges: z.object({ soloTurretsLategame: amount, dragonTakedowns: amount }).optional().catch(undefined),
      }),
    ),
    teams: z
      .array(
        z.object({
          teamId: z.number(),
          bans: z.array(z.object({ championId: z.number().int() })).catch([]),
          objectives: z.object({ dragon: objective, horde: objective, riftHerald: objective, tower: objective, baron: objective, champion: objective }).optional().catch(undefined),
        }),
      )
      .catch([]),
  }),
})

/** What only Riot's whole answer says about a match. It never changes, so it is read once. */
interface Told {
  players: Map<number, Pick<PlayerOfSide, 'damage' | 'turrets' | 'alone'>>
  sides: Map<number, Pick<SideOfGame, 'objectives' | 'bans'>>
}

function toldIn(body: Buffer): Told {
  const { participants, teams } = answer.parse(JSON.parse(gunzipSync(body).toString('utf8'))).info
  return {
    players: new Map(
      participants.map(({ participantId, totalDamageDealtToChampions, damageDealtToTurrets, challenges }) => [
        participantId,
        {
          damage: totalDamageDealtToChampions ?? null,
          turrets: damageDealtToTurrets ?? null,
          // Riot leaves it out when there were none. The other one is always sent, so without it nobody knows.
          alone: challenges?.soloTurretsLategame ?? (challenges?.dragonTakedowns === undefined ? null : 0),
        },
      ]),
    ),
    sides: new Map(
      teams.map(({ teamId, bans, objectives }) => [
        teamId,
        {
          objectives: objectives
            ? (Object.fromEntries(Object.entries(objectives).map(([name, { kills, first }]) => [name, { taken: kills, first }])) as SideOfGame['objectives'])
            : null,
          // -1 stands for a ban that was not used.
          bans: [...new Set(bans.flatMap(({ championId }) => (championId > 0 ? [championId] : [])))],
        },
      ]),
    ),
  }
}
const NOTHING: Told = { players: new Map(), sides: new Map() }

const SEAT = {
  ...{ id: matchPlayer.id, accountId: matchPlayer.accountId, side: matchPlayer.side, role: matchPlayer.role, championId: matchPlayer.championId },
  ...{ kills: matchPlayer.kills, deaths: matchPlayer.deaths, assists: matchPlayer.assists },
}

/** So many IDs at once, whatever their number. */
const among = (ids: string[]) => sql`(select value from json_each(${JSON.stringify(ids)}))`

/** `mostTries`: after so many, Riot is not asked for the minutes again. */
export function createTournamentStore(db: Db, mostTries: number): TournamentStore {
  const known = new Map<string, Told>()

  /** The side on which enough of them were, by match. */
  function sidesOf(players: string[][]): Map<string, number> {
    const playerOf = new Map(players.flatMap((accounts, i) => accounts.map((account) => [account, i] as const)))
    if (playerOf.size === 0) return new Map()
    const rows = db
      .select({ matchId: matchPlayer.matchId, side: matchPlayer.side, accountId: matchPlayer.accountId })
      .from(matchPlayer)
      .innerJoin(match, eq(match.id, matchPlayer.matchId))
      .where(and(inArray(matchPlayer.accountId, among([...playerOf.keys()])), counted, notInArray(match.queueId, RANKED)))
      .all()
    const there = new Map<string, Set<number>>()
    for (const { matchId, side, accountId } of rows) {
      const key = `${side} ${matchId}`
      there.set(key, (there.get(key) ?? new Set()).add(playerOf.get(accountId!)!))
    }
    return new Map([...there].filter(([, here]) => here.size >= TOGETHER).map(([key]) => [key.slice(key.indexOf(' ') + 1), Number.parseInt(key)]))
  }

  function readMore(ids: string[], failed: (error: unknown) => void): void {
    const missing = ids.filter((id) => !known.has(id))
    if (missing.length === 0) return
    for (const { matchId, body } of db.select({ matchId: matchRaw.matchId, body: matchRaw.body }).from(matchRaw).where(inArray(matchRaw.matchId, among(missing))).all()) {
      try {
        known.set(matchId, toldIn(body))
      } catch (error) {
        failed(error)
        known.set(matchId, NOTHING)
      }
    }
  }

  return {
    async games(players, failed) {
      const sides = sidesOf(players)
      const ids = [...sides.keys()]
      if (ids.length === 0) return []
      readMore(ids, failed)
      const columns = {
        ...SEAT,
        ...{ matchId: matchPlayer.matchId, number: matchPlayer.number, win: matchPlayer.win, vision: matchPlayer.vision, gold: matchPlayer.gold },
      }
      const all = db.select(columns).from(matchPlayer).where(inArray(matchPlayer.matchId, among(ids))).orderBy(matchPlayer.number).all()
      const seats = new Map<string, typeof all>()
      for (const seat of all) {
        const there = seats.get(seat.matchId)
        if (there) there.push(seat)
        else seats.set(seat.matchId, [seat])
      }
      return db
        .select({ id: match.id, riotId: match.riotId, startedAt: match.startedAt, seconds: match.seconds, hasMinutes: sql<number>`${matchCourse.body} is not null`, tries: matchCourse.tries })
        .from(match)
        .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
        .where(inArray(match.id, among(ids)))
        .orderBy(desc(match.startedAt))
        .all()
        .map(({ id, riotId, startedAt, seconds, hasMinutes, tries }): StoredGame => {
          const told = known.get(id) ?? NOTHING
          const own = sides.get(id)!
          const sideOf = (side: number): SideOfGame<Player> => {
            const here = seats.get(id)!.filter((seat) => seat.side === side)
            return {
              win: here[0]?.win ?? false,
              players: here.map(({ number, id, accountId, role, championId, kills, deaths, assists, vision, gold }) => ({
                ...{ id, accountId, role, championId, kills, deaths, assists, vision, gold },
                ...(told.players.get(number) ?? { damage: null, turrets: null, alone: null }),
              })),
              ...(told.sides.get(side) ?? { objectives: null, bans: [] }),
            }
          }
          return {
            ...{ riotId, startedAt, seconds },
            side: own === BLUE ? 'blue' : 'red',
            us: sideOf(own),
            them: sideOf(SIDES.find((side) => side !== own)!),
            minutes: hasMinutes ? 'stored' : (tries ?? 0) < mostTries ? 'open' : 'gone',
          }
        })
    },

    async seats(riotIds) {
      const found = new Map<string, (Seat & { side: number })[]>()
      const rows = db.select({ ...SEAT, riotId: match.riotId }).from(matchPlayer).innerJoin(match, eq(match.id, matchPlayer.matchId)).where(inArray(match.riotId, riotIds)).orderBy(matchPlayer.number).all()
      for (const { riotId, ...seat } of rows) found.set(riotId, [...(found.get(riotId) ?? []), seat])
      return found
    },
  }
}
